/* ThermoLink sensor node firmware for the ATmega328P (Arduino Uno / Nano).
 *
 * Wiring (see spice/frontend.cir):
 *   5V -- 10k -- A0-node -- NTC 10k B3950 -- GND,  node -- 1k -- A0, A0 -- 100nF -- GND
 *   D6 (OC0A)  fan / LED PWM, duty rises from 30 C to 70 C
 *   D13 (PB5)  over-temperature alarm, on at 60 C, off below 57 C
 *   TX (PD1)   packets at 38400 8N1, every SAMPLE_PERIOD_MS
 */
#ifndef F_CPU
#define F_CPU 16000000UL
#endif
#ifndef SAMPLE_PERIOD_MS
#define SAMPLE_PERIOD_MS 100
#endif

#include <avr/io.h>
#include <avr/pgmspace.h>
#include <util/delay.h>

#include "ntc_table.h"
#include "thermolink.h"

/* ------------------------------------------------------------ UART */
static void uart_init(void) {
    UCSR0A = _BV(U2X0);                    /* double speed: 16 MHz / (8 * 52) = 38461 baud (+0.2%) */
    UBRR0 = 51;
    UCSR0B = _BV(TXEN0);
    UCSR0C = _BV(UCSZ01) | _BV(UCSZ00);    /* 8 data bits, no parity, 1 stop bit */
}

static void uart_put(uint8_t b) {
    while (!(UCSR0A & _BV(UDRE0))) {
    }
    UDR0 = b;
}

/* ------------------------------------------------------------ ADC */
static void adc_init(void) {
    ADMUX = _BV(REFS0);                                  /* AVCC reference, channel ADC0 */
    ADCSRA = _BV(ADEN) | _BV(ADPS2) | _BV(ADPS1) | _BV(ADPS0); /* 16 MHz / 128 = 125 kHz */
    DIDR0 = _BV(ADC0D);                                  /* disable the digital input buffer */
}

static uint16_t adc_read(void) {
    ADCSRA |= _BV(ADSC);
    while (ADCSRA & _BV(ADSC)) {
    }
    return ADC;
}

/* 16 samples summed: a 14-bit value (0..16368) */
static uint16_t adc_oversample(void) {
    uint16_t sum = 0;
    for (uint8_t i = 0; i < TL_OVERSAMPLE; i++) sum += adc_read();
    return sum;
}

/* ------------------------------------------------------------ conversion */
/* Table lookup + linear interpolation, bit-exact with tools/model.py fw_temp(). */
static int16_t raw_to_centi(uint16_t raw) {
    uint8_t i = (uint8_t)(raw >> 8);
    uint8_t frac = (uint8_t)(raw & 0xFF);
    if (i >= NTC_TABLE_LEN - 1) return (int16_t)pgm_read_word(&ntc_table[NTC_TABLE_LEN - 1]);
    int16_t a = (int16_t)pgm_read_word(&ntc_table[i]);
    int16_t b = (int16_t)pgm_read_word(&ntc_table[i + 1]);
    return (int16_t)(a + (int16_t)(((int32_t)(b - a) * frac) >> 8));
}

/* ------------------------------------------------------------ outputs */
static void outputs_init(void) {
    DDRB |= _BV(PB5);                         /* alarm LED */
    DDRD |= _BV(PD6);                         /* fan PWM (OC0A) */
    TCCR0A = _BV(WGM01) | _BV(WGM00);         /* fast PWM, output disconnected until needed */
    TCCR0B = _BV(CS01) | _BV(CS00);           /* clk/64: 976 Hz */
}

static uint8_t fan_duty(int16_t t) {
    if (t <= TL_FAN_START) return 0;
    if (t >= TL_FAN_FULL) return 255;
    return (uint8_t)(((int32_t)(t - TL_FAN_START) * 255) / (TL_FAN_FULL - TL_FAN_START));
}

static void fan_set(uint8_t duty) {
    OCR0A = duty;
    if (duty == 0) {                          /* fast PWM never reaches 0%: disconnect instead */
        TCCR0A &= (uint8_t)~_BV(COM0A1);
        PORTD &= (uint8_t)~_BV(PD6);
    } else {
        TCCR0A |= _BV(COM0A1);
    }
}

/* ------------------------------------------------------------ main loop */
int main(void) {
    uart_init();
    adc_init();
    outputs_init();

    uint8_t seq = 0, alarm = 0;
    uint8_t pkt[TL_PACKET_LEN];

    for (;;) {
        uint16_t raw = adc_oversample();
        int16_t t = raw_to_centi(raw);

        uint8_t flags = 0;
        if (raw < TL_FAULT_LOW || raw > TL_FAULT_HIGH) {
            flags |= TL_FLAG_FAULT;
        } else {
            if (!alarm && t >= TL_ALARM_ON) alarm = 1;
            else if (alarm && t < TL_ALARM_OFF) alarm = 0;
        }
        if (alarm) flags |= TL_FLAG_ALARM;

        if (alarm) PORTB |= _BV(PB5);
        else PORTB &= (uint8_t)~_BV(PB5);
        fan_set((flags & TL_FLAG_FAULT) ? 255 : fan_duty(t));   /* fail safe: full fan on fault */

        pkt[0] = TL_SYNC;
        pkt[1] = seq++;
        pkt[2] = (uint8_t)t;
        pkt[3] = (uint8_t)((uint16_t)t >> 8);
        pkt[4] = (uint8_t)raw;
        pkt[5] = (uint8_t)(raw >> 8);
        pkt[6] = flags;
        pkt[7] = crc8_update(0, &pkt[1], 6);
        for (uint8_t i = 0; i < TL_PACKET_LEN; i++) uart_put(pkt[i]);

        _delay_ms(SAMPLE_PERIOD_MS);
    }
}
