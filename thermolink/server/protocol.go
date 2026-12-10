package main

// ThermoLink wire protocol: CRC-8/SMBUS and a streaming packet decoder.
// Packet (8 bytes): A5 | seq | temp int16 LE | raw uint16 LE | flags | crc8(bytes 1..6).
// Resynchronises byte by byte, exactly like tools/model.py and the Rust decoder.

import "encoding/binary"

const (
	Sync      = 0xA5
	PacketLen = 8
	FlagAlarm = 0x01
	FlagFault = 0x02
)

// CRC8 computes CRC-8/SMBUS: polynomial 0x07, init 0x00, MSB first.
func CRC8(data []byte) byte {
	var crc byte
	for _, b := range data {
		crc ^= b
		for i := 0; i < 8; i++ {
			if crc&0x80 != 0 {
				crc = crc<<1 ^ 0x07
			} else {
				crc <<= 1
			}
		}
	}
	return crc
}

type Packet struct {
	Seq       uint8
	TempCenti int16
	Raw       uint16
	Flags     uint8
}

func (p Packet) Encode() []byte {
	b := make([]byte, PacketLen)
	b[0] = Sync
	b[1] = p.Seq
	binary.LittleEndian.PutUint16(b[2:], uint16(p.TempCenti))
	binary.LittleEndian.PutUint16(b[4:], p.Raw)
	b[6] = p.Flags
	b[7] = CRC8(b[1:7])
	return b
}

// Decoder accepts bytes in any chunk sizes.
type Decoder struct {
	buf          []byte
	CRCErrors    uint64
	SkippedBytes uint64
}

func (d *Decoder) Push(data []byte) []Packet {
	d.buf = append(d.buf, data...)
	var out []Packet
	i := 0
	for i+PacketLen <= len(d.buf) {
		p := d.buf[i : i+PacketLen]
		if p[0] != Sync {
			d.SkippedBytes++
			i++
			continue
		}
		if CRC8(p[1:7]) != p[7] {
			d.CRCErrors++
			i++
			continue
		}
		out = append(out, Packet{
			Seq:       p[1],
			TempCenti: int16(binary.LittleEndian.Uint16(p[2:])),
			Raw:       binary.LittleEndian.Uint16(p[4:]),
			Flags:     p[6],
		})
		i += PacketLen
	}
	d.buf = append(d.buf[:0], d.buf[i:]...)
	return out
}
