; CRC-8/SMBUS in AVR assembly (polynomial 0x07, init 0x00, MSB first).
;
;   uint8_t crc8_update(uint8_t crc, const uint8_t *data, uint8_t len);
;
; avr-gcc calling convention: crc in r24, data in r23:r22, len in r20,
; result in r24. Uses only call-clobbered registers (r18, r19, r25, Z).
; Cost: about 9 + 8 * 5 cycles per byte, no lookup table (zero flash for data).

        .text
        .global crc8_update
        .type   crc8_update, @function
crc8_update:
        movw    r30, r22        ; Z <- data pointer
        ldi     r25, 0x07       ; the polynomial
        tst     r20
        breq    done            ; len == 0: nothing to do
next_byte:
        ld      r18, Z+         ; fetch byte, advance pointer
        eor     r24, r18        ; crc ^= byte
        ldi     r19, 8          ; 8 bits per byte
next_bit:
        lsl     r24             ; crc <<= 1, carry <- old MSB
        brcc    no_xor
        eor     r24, r25        ; MSB was set: crc ^= 0x07
no_xor:
        dec     r19
        brne    next_bit
        dec     r20
        brne    next_byte
done:
        ret
        .size   crc8_update, . - crc8_update
