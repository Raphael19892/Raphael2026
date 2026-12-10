/* Self-test: runs the assembly CRC routine (crc8.S) over the shared test
 * vectors and sends each result over the UART, then stops. The simulation
 * harness captures the bytes and tools/verify.py compares them. */
#ifndef F_CPU
#define F_CPU 16000000UL
#endif
#include <avr/io.h>
#include <avr/pgmspace.h>
#include <avr/sleep.h>

#include "crc_vectors.h"
#include "thermolink.h"

static void uart_put(uint8_t b) {
    while (!(UCSR0A & _BV(UDRE0))) {
    }
    UDR0 = b;
}

int main(void) {
    UCSR0A = _BV(U2X0);
    UBRR0 = 51;
    UCSR0B = _BV(TXEN0);
    UCSR0C = _BV(UCSZ01) | _BV(UCSZ00);

    uint8_t buf[64];
    const uint8_t *p = crc_vectors;
    for (uint8_t n = 0; n < CRC_VECTOR_COUNT; n++) {
        uint8_t len = pgm_read_byte(p++);
        for (uint8_t i = 0; i < len; i++) buf[i] = pgm_read_byte(p++);
        uart_put(crc8_update(0, buf, len));
    }
    while (!(UCSR0A & _BV(TXC0))) {   /* let the last byte leave the shifter */
    }
    for (;;) {
    }
}
