/* ThermoLink hardware-in-the-loop simulation on simavr.
 *
 * Runs the real firmware ELF on a simulated ATmega328P at 16 MHz, feeds
 * its ADC0 pin with the voltages ngspice computed for the analog front end,
 * captures every byte the chip sends on its UART, and samples the alarm
 * pin and the fan PWM register.
 *
 *   harness sweep FIRMWARE.elf FRONTEND.csv UART.bin LOG.csv
 *       For each row of FRONTEND.csv (temp_c, ..., adc_mv, ...): set ADC0,
 *       run until two complete packets were sent after the change, log the
 *       second one together with PB5 and OCR0A.
 *
 *   harness run FIRMWARE.elf MILLISECONDS UART.bin
 *       Run for a fixed simulated time and capture the UART output.
 */
#include <simavr/avr_adc.h>
#include <simavr/avr_uart.h>
#include <simavr/sim_avr.h>
#include <simavr/sim_elf.h>
#include <simavr/sim_irq.h>

#include <stdint.h>
#include <stdio.h>
#include <stdlib.h>
#include <string.h>

#define F_CPU 16000000u
#define PKT_LEN 8
#define ADDR_PORTB 0x25 /* data-space addresses (I/O address + 0x20) */
#define ADDR_OCR0A 0x47

static FILE *uart_out;
static uint8_t uart_log[1 << 16];
static size_t uart_count;

static void on_uart_byte(struct avr_irq_t *irq, uint32_t value, void *param) {
    (void)irq;
    (void)param;
    if (uart_count < sizeof uart_log) uart_log[uart_count] = (uint8_t)value;
    uart_count++;
    fputc((int)(value & 0xFF), uart_out);
}

static avr_t *boot(const char *elf_path) {
    static elf_firmware_t fw; /* simavr keeps pointers into it */
    memset(&fw, 0, sizeof fw);
    if (elf_read_firmware(elf_path, &fw) != 0) {
        fprintf(stderr, "harness: cannot read %s\n", elf_path);
        exit(1);
    }
    avr_t *avr = avr_make_mcu_by_name("atmega328p");
    if (!avr) {
        fprintf(stderr, "harness: atmega328p not supported by this simavr\n");
        exit(1);
    }
    avr_init(avr);
    avr_load_firmware(avr, &fw);
    avr->frequency = F_CPU;
    avr->vcc = avr->avcc = avr->aref = 5000; /* millivolts */
    avr->log = LOG_ERROR;

    /* keep simavr from echoing UART text on the console */
    uint32_t flags = 0;
    avr_ioctl(avr, AVR_IOCTL_UART_GET_FLAGS('0'), &flags);
    flags &= ~AVR_UART_FLAG_STDIO;
    avr_ioctl(avr, AVR_IOCTL_UART_SET_FLAGS('0'), &flags);
    avr_irq_register_notify(avr_io_getirq(avr, AVR_IOCTL_UART_GETIRQ('0'), UART_IRQ_OUTPUT), on_uart_byte, NULL);
    return avr;
}

/* Run until `done(avr)` or the cycle budget is spent. Returns 0 on timeout. */
static int run_until(avr_t *avr, avr_cycle_count_t budget, int (*done)(void *), void *arg) {
    avr_cycle_count_t end = avr->cycle + budget;
    while (avr->cycle < end) {
        int state = avr_run(avr);
        if (state == cpu_Done || state == cpu_Crashed) {
            fprintf(stderr, "harness: CPU stopped (state %d) at cycle %llu\n", state,
                    (unsigned long long)avr->cycle);
            return 0;
        }
        if (done && done(arg)) return 1;
    }
    return done ? 0 : 1;
}

static int reached(void *arg) { return uart_count >= *(size_t *)arg; }

static FILE *open_or_die(const char *path, const char *mode) {
    FILE *f = fopen(path, mode);
    if (!f) {
        perror(path);
        exit(1);
    }
    return f;
}

static int cmd_sweep(const char *elf, const char *csv_path, const char *uart_path, const char *log_path) {
    uart_out = open_or_die(uart_path, "wb");
    FILE *csv = open_or_die(csv_path, "r");
    FILE *log = open_or_die(log_path, "w");
    avr_t *avr = boot(elf);
    avr_irq_t *adc0 = avr_io_getirq(avr, AVR_IOCTL_ADC_GETIRQ, ADC_IRQ_ADC0);

    fprintf(log, "temp_c,adc_mv,seq,temp_centi,raw,flags,crc,pb5,ocr0a,cycle\n");
    char line[512];
    if (!fgets(line, sizeof line, csv)) return 1; /* header */
    int rows = 0;
    while (fgets(line, sizeof line, csv)) {
        /* temp_c,v_node,v_adc,v_adc_model,adc_mv,expected_code */
        char *cols[8] = {0};
        int n = 0;
        for (char *tok = strtok(line, ",\n"); tok && n < 8; tok = strtok(NULL, ",\n")) cols[n++] = tok;
        if (n < 5) continue;
        double temp = atof(cols[0]);
        uint32_t mv = (uint32_t)atoi(cols[4]);

        avr_raise_irq(adc0, mv);
        size_t aligned = (uart_count + PKT_LEN - 1) / PKT_LEN * PKT_LEN;
        size_t want = aligned + 2 * PKT_LEN;
        /* 0.5 s of simulated time is plenty for two 100 ms packets */
        if (!run_until(avr, F_CPU / 2, reached, &want)) {
            fprintf(stderr, "harness: no packet at %.1f C\n", temp);
            return 1;
        }
        const uint8_t *p = &uart_log[want - PKT_LEN];
        int16_t t = (int16_t)(p[2] | (p[3] << 8));
        uint16_t raw = (uint16_t)(p[4] | (p[5] << 8));
        fprintf(log, "%g,%u,%u,%d,%u,%u,%u,%u,%u,%llu\n", temp, mv, p[1], t, raw, p[6], p[7],
                (avr->data[ADDR_PORTB] >> 5) & 1, avr->data[ADDR_OCR0A], (unsigned long long)avr->cycle);
        rows++;
    }
    fclose(log);
    fclose(csv);
    fclose(uart_out);
    fprintf(stderr, "harness: %d temperature steps, %zu UART bytes, %.2f s simulated\n", rows, uart_count,
            (double)avr->cycle / F_CPU);
    return 0;
}

static int cmd_run(const char *elf, const char *ms, const char *uart_path) {
    uart_out = open_or_die(uart_path, "wb");
    avr_t *avr = boot(elf);
    run_until(avr, (avr_cycle_count_t)F_CPU / 1000 * (avr_cycle_count_t)atoi(ms), NULL, NULL);
    fclose(uart_out);
    fprintf(stderr, "harness: %zu UART bytes in %s ms\n", uart_count, ms);
    return 0;
}

int main(int argc, char **argv) {
    if (argc == 6 && strcmp(argv[1], "sweep") == 0) return cmd_sweep(argv[2], argv[3], argv[4], argv[5]);
    if (argc == 5 && strcmp(argv[1], "run") == 0) return cmd_run(argv[2], argv[3], argv[4]);
    fprintf(stderr,
            "usage: harness sweep FIRMWARE.elf FRONTEND.csv UART.bin LOG.csv\n"
            "       harness run FIRMWARE.elf MILLISECONDS UART.bin\n");
    return 2;
}
