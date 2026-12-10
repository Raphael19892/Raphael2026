"""ThermoLink reference model: the single source of truth for the physics,
the conversion maths and the wire protocol. Every other language is checked
against what this file computes.

Standard library only.
"""
import math
import struct

# ---------------------------------------------------------------- circuit
VCC = 5.0            # supply and ADC reference (AVCC), volts
R_TOP = 10_000.0     # fixed resistor from VCC to the sense node, ohms
R25 = 10_000.0       # NTC resistance at 25 C
BETA = 3950.0        # NTC beta constant, K
T0 = 298.15          # 25 C in kelvin
R_FILT = 1_000.0     # anti-alias filter resistor
C_FILT = 100e-9      # anti-alias filter capacitor
R_ADC = 100e6        # ADC pin leakage (also in the SPICE netlist)

# ---------------------------------------------------------------- firmware
ADC_BITS = 10
OVERSAMPLE = 16                  # samples summed per reading -> 14-bit value
TABLE_STEP = 256                 # oversampled counts between table entries
TABLE_LEN = 65                   # covers 0 .. 64*256 = 16384
T_MIN_C, T_MAX_C = -55.0, 150.0  # table clamp
ALARM_ON, ALARM_OFF = 6000, 5700 # centi-degrees, with hysteresis
FAN_START, FAN_FULL = 3000, 7000 # centi-degrees: fan PWM 0 -> 255
FAULT_LOW, FAULT_HIGH = 8 * OVERSAMPLE, 1015 * OVERSAMPLE

# ---------------------------------------------------------------- protocol
SYNC = 0xA5
PACKET_LEN = 8   # sync, seq, temp(int16 LE), raw(uint16 LE), flags, crc8
FLAG_ALARM, FLAG_FAULT = 0x01, 0x02


def r_ntc(tc: float) -> float:
    """NTC resistance at tc degrees Celsius (beta model)."""
    return R25 * math.exp(BETA * (1.0 / (tc + 273.15) - 1.0 / T0))


def temp_from_r(r: float) -> float:
    """Inverse of r_ntc: degrees Celsius for a resistance."""
    return 1.0 / (1.0 / T0 + math.log(r / R25) / BETA) - 273.15


def v_node(tc: float) -> float:
    """Divider output (no load)."""
    r = r_ntc(tc)
    return VCC * r / (R_TOP + r)


def v_adc(tc: float) -> float:
    """Voltage at the ADC pin in DC, including the filter resistor and the
    pin leakage (Thevenin divider into R_FILT + R_ADC)."""
    r = r_ntc(tc)
    v_th, r_th = VCC * r / (R_TOP + r), R_TOP * r / (R_TOP + r)
    return v_th * R_ADC / (r_th + R_FILT + R_ADC)


def cutoff_hz(tc: float) -> float:
    """-3 dB frequency of the filter as the ADC sees it: the divider's
    Thevenin resistance adds to R_FILT."""
    r = r_ntc(tc)
    r_th = R_TOP * r / (R_TOP + r) + R_FILT
    return 1.0 / (2.0 * math.pi * r_th * C_FILT)


def adc_code(v: float) -> int:
    """ATmega328P conversion (datasheet: ADC = Vin * 1024 / Vref)."""
    return max(0, min(1023, int(v * 1024.0 / VCC)))


# ---------------------------------------------------------------- conversion table
def build_table() -> list[int]:
    """Temperature (centi-degrees) at each oversampled table point. Each entry
    is evaluated at the centre of its ADC code, since the ADC truncates."""
    table = []
    for i in range(TABLE_LEN):
        code = i * TABLE_STEP / OVERSAMPLE + 0.5
        v = code * VCC / 1024.0
        if v <= 0.0:
            t = T_MAX_C
        elif v >= VCC:
            t = T_MIN_C
        else:
            t = temp_from_r(R_TOP * v / (VCC - v))
        table.append(round(max(T_MIN_C, min(T_MAX_C, t)) * 100))
    return table


def fw_temp(raw: int, table: list[int]) -> int:
    """Bit-exact replica of the firmware's lookup + linear interpolation."""
    i, frac = raw >> 8, raw & 0xFF
    if i >= TABLE_LEN - 1:
        return table[-1]
    a, b = table[i], table[i + 1]
    return a + (((b - a) * frac) >> 8)  # arithmetic shift, as avr-gcc does


def fan_duty(temp_centi: int) -> int:
    if temp_centi <= FAN_START:
        return 0
    if temp_centi >= FAN_FULL:
        return 255
    return (temp_centi - FAN_START) * 255 // (FAN_FULL - FAN_START)


# ---------------------------------------------------------------- CRC + packets
def crc8(data: bytes, crc: int = 0) -> int:
    """CRC-8/SMBUS: polynomial 0x07, init 0x00, no reflection, no final xor."""
    for byte in data:
        crc ^= byte
        for _ in range(8):
            crc = ((crc << 1) ^ 0x07) & 0xFF if crc & 0x80 else (crc << 1) & 0xFF
    return crc


def encode(seq: int, temp_centi: int, raw: int, flags: int) -> bytes:
    body = struct.pack("<BhHB", seq & 0xFF, temp_centi, raw, flags)
    return bytes([SYNC]) + body + bytes([crc8(body)])


def decode_stream(data: bytes):
    """Yield (packet dict) for every valid packet, and count CRC failures,
    resynchronising on the sync byte like every other decoder does."""
    i, bad = 0, 0
    out = []
    while i + PACKET_LEN <= len(data):
        if data[i] != SYNC:
            i += 1
            continue
        body, crc = data[i + 1:i + 7], data[i + 7]
        if crc8(body) != crc:
            bad += 1
            i += 1
            continue
        seq, temp, raw, flags = struct.unpack("<BhHB", body)
        out.append({"seq": seq, "temp_centi": temp, "raw": raw, "flags": flags})
        i += PACKET_LEN
    return out, bad
