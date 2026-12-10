# ThermoLink wire protocol

UART, 38400 baud, 8N1, one packet every 100 ms. All multi-byte fields are little-endian.

| Byte | Field        | Type    | Meaning |
|------|--------------|---------|---------|
| 0    | sync         | `0xA5`  | start of packet |
| 1    | seq          | uint8   | increments per packet, wraps at 256 |
| 2–3  | temp_centi   | int16   | temperature in hundredths of °C (2504 = 25.04 °C) |
| 4–5  | raw          | uint16  | sum of 16 ADC samples (14-bit, 0..16368) |
| 6    | flags        | uint8   | bit 0 alarm, bit 1 sensor fault, others 0 |
| 7    | crc          | uint8   | CRC-8 over bytes 1..6 |

**CRC-8/SMBUS:** polynomial `0x07`, initial value `0x00`, MSB first, no reflection,
no final XOR. Check value: `crc8("123456789") = 0xF4`.
`spec/crc_vectors.txt` holds 52 vectors (`LEN CRC BYTES…`, hex) that every
implementation is tested against.

**Receiving.** A decoder looks for `0xA5`, reads 8 bytes and checks the CRC. On
a mismatch it drops **one** byte and searches again, so a `0xA5` inside a
payload can never lock it onto the wrong boundary for more than one frame.
Python, C, Verilog, Rust, Go and JavaScript decoders all behave this way.

**Lost packets** are counted from gaps in `seq`. A gap of 128 or more is
treated as a restart of the source (a reset, or a looping replay), not as loss.

**Flags.**
- *Alarm* turns on at 60.00 °C and off below 57.00 °C (hysteresis).
- *Fault* is set when `raw < 128` (sensor shorted) or `raw > 16240` (sensor
  open). On a fault the alarm is cleared and the fan runs at full speed.
