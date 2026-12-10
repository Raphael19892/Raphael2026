/* ThermoLink protocol and firmware constants.
 * Must agree with tools/model.py (checked by `make verify`). */
#ifndef THERMOLINK_H
#define THERMOLINK_H

#include <stdint.h>

/* wire protocol: A5 | seq | temp int16 LE | raw uint16 LE | flags | crc8 */
#define TL_SYNC        0xA5
#define TL_PACKET_LEN  8
#define TL_FLAG_ALARM  0x01
#define TL_FLAG_FAULT  0x02

/* measurement */
#define TL_OVERSAMPLE  16      /* 10-bit samples summed -> 14-bit raw value */
#define TL_FAULT_LOW   (8 * TL_OVERSAMPLE)     /* sensor shorted   */
#define TL_FAULT_HIGH  (1015 * TL_OVERSAMPLE)  /* sensor open      */

/* control, in centi-degrees C */
#define TL_ALARM_ON    6000
#define TL_ALARM_OFF   5700
#define TL_FAN_START   3000
#define TL_FAN_FULL    7000

/* CRC-8/SMBUS (poly 0x07, init 0) over `len` bytes; implemented in crc8.S */
uint8_t crc8_update(uint8_t crc, const uint8_t *data, uint8_t len);

#endif
