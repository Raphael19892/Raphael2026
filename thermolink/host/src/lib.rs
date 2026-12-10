//! ThermoLink wire protocol: CRC-8/SMBUS and a streaming packet decoder.
//!
//! Packet (8 bytes): `A5 | seq | temp i16 LE | raw u16 LE | flags | crc8`,
//! the CRC covering bytes 1..=6. The decoder resynchronises byte by byte
//! after garbage or a failed CRC, exactly like tools/model.py.

pub const SYNC: u8 = 0xA5;
pub const PACKET_LEN: usize = 8;
pub const FLAG_ALARM: u8 = 0x01;
pub const FLAG_FAULT: u8 = 0x02;

/// CRC-8/SMBUS: polynomial 0x07, init 0x00, MSB first, no final xor.
pub fn crc8(data: &[u8]) -> u8 {
    data.iter().fold(0u8, |crc, &b| {
        (0..8).fold(crc ^ b, |c, _| if c & 0x80 != 0 { (c << 1) ^ 0x07 } else { c << 1 })
    })
}

#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub struct Packet {
    pub seq: u8,
    pub temp_centi: i16,
    pub raw: u16,
    pub flags: u8,
}

impl Packet {
    pub fn temp_c(&self) -> f64 {
        f64::from(self.temp_centi) / 100.0
    }
    pub fn alarm(&self) -> bool {
        self.flags & FLAG_ALARM != 0
    }
    pub fn fault(&self) -> bool {
        self.flags & FLAG_FAULT != 0
    }

    pub fn encode(&self) -> [u8; PACKET_LEN] {
        let t = self.temp_centi.to_le_bytes();
        let r = self.raw.to_le_bytes();
        let mut p = [SYNC, self.seq, t[0], t[1], r[0], r[1], self.flags, 0];
        p[7] = crc8(&p[1..7]);
        p
    }

    pub fn to_json(&self) -> String {
        format!(
            "{{\"seq\":{},\"temp_centi\":{},\"temp_c\":{:.2},\"raw\":{},\"flags\":{},\"alarm\":{},\"fault\":{}}}",
            self.seq,
            self.temp_centi,
            self.temp_c(),
            self.raw,
            self.flags,
            self.alarm(),
            self.fault()
        )
    }
}

/// Streaming decoder: feed it bytes in any chunk sizes.
#[derive(Default)]
pub struct Decoder {
    buf: Vec<u8>,
    pub crc_errors: u64,
    pub skipped_bytes: u64,
}

impl Decoder {
    pub fn new() -> Self {
        Self::default()
    }

    pub fn push(&mut self, bytes: &[u8], out: &mut Vec<Packet>) {
        self.buf.extend_from_slice(bytes);
        let mut i = 0;
        while i + PACKET_LEN <= self.buf.len() {
            let p = &self.buf[i..i + PACKET_LEN];
            if p[0] != SYNC {
                self.skipped_bytes += 1;
                i += 1;
                continue;
            }
            if crc8(&p[1..7]) != p[7] {
                self.crc_errors += 1;
                i += 1;
                continue;
            }
            out.push(Packet {
                seq: p[1],
                temp_centi: i16::from_le_bytes([p[2], p[3]]),
                raw: u16::from_le_bytes([p[4], p[5]]),
                flags: p[6],
            });
            i += PACKET_LEN;
        }
        self.buf.drain(..i);
    }
}

/// Running statistics over decoded packets.
#[derive(Default, Debug)]
pub struct Stats {
    pub packets: u64,
    pub lost: u64,
    pub alarms: u64,
    pub faults: u64,
    pub min: Option<f64>,
    pub max: Option<f64>,
    sum: f64,
    last_seq: Option<u8>,
}

impl Stats {
    pub fn add(&mut self, p: &Packet) {
        if let Some(last) = self.last_seq {
            // A gap of half the sequence space or more is a source restart
            // (MCU reset, looped capture), not lost packets.
            let gap = p.seq.wrapping_sub(last).wrapping_sub(1);
            if gap < 128 {
                self.lost += u64::from(gap);
            }
        }
        self.last_seq = Some(p.seq);
        self.packets += 1;
        self.alarms += u64::from(p.alarm());
        self.faults += u64::from(p.fault());
        if !p.fault() {
            let t = p.temp_c();
            self.min = Some(self.min.map_or(t, |m| m.min(t)));
            self.max = Some(self.max.map_or(t, |m| m.max(t)));
            self.sum += t;
        }
    }

    pub fn mean(&self) -> Option<f64> {
        let n = self.packets - self.faults;
        (n > 0).then(|| self.sum / n as f64)
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    const VECTORS: &str = include_str!("../../spec/crc_vectors.txt");

    fn hex(s: &str) -> u8 {
        u8::from_str_radix(s, 16).expect("hex byte")
    }

    #[test]
    fn crc_matches_shared_vectors() {
        let mut n = 0;
        for line in VECTORS.lines().filter(|l| !l.starts_with('#') && !l.trim().is_empty()) {
            let f: Vec<&str> = line.split_whitespace().collect();
            let data: Vec<u8> = f[2..].iter().map(|s| hex(s)).collect();
            assert_eq!(data.len(), hex(f[0]) as usize);
            assert_eq!(crc8(&data), hex(f[1]), "vector {line}");
            n += 1;
        }
        assert!(n >= 50);
        assert_eq!(crc8(b"123456789"), 0xF4);
    }

    #[test]
    fn roundtrip_in_odd_chunks() {
        let pkts: Vec<Packet> = (0u16..50)
            .map(|i| Packet { seq: i as u8, temp_centi: (i32::from(i) * 137 - 3000) as i16, raw: i * 300, flags: (i % 4) as u8 })
            .collect();
        let stream: Vec<u8> = pkts.iter().flat_map(|p| p.encode()).collect();
        let mut d = Decoder::new();
        let mut out = Vec::new();
        for chunk in stream.chunks(3) {
            d.push(chunk, &mut out);
        }
        assert_eq!(out, pkts);
        assert_eq!(d.crc_errors, 0);
    }

    #[test]
    fn resyncs_after_garbage_and_rejects_corruption() {
        let a = Packet { seq: 1, temp_centi: 2500, raw: 8000, flags: 0 }.encode();
        let mut b = Packet { seq: 2, temp_centi: 2600, raw: 7900, flags: 0 }.encode();
        let c = Packet { seq: 3, temp_centi: 2700, raw: 7800, flags: 1 }.encode();
        b[3] ^= 0x10; // corrupt packet 2
        let mut stream = vec![0x00, 0xA5, 0x13];
        stream.extend_from_slice(&a);
        stream.extend_from_slice(&b);
        stream.extend_from_slice(&c);
        let mut d = Decoder::new();
        let mut out = Vec::new();
        d.push(&stream, &mut out);
        assert_eq!(out.iter().map(|p| p.seq).collect::<Vec<_>>(), vec![1, 3]);
        assert!(d.crc_errors >= 1);
    }

    #[test]
    fn stats_count_lost_packets() {
        let mut s = Stats::default();
        for seq in [250u8, 251, 254, 255, 0, 3] {
            s.add(&Packet { seq, temp_centi: 2000, raw: 0, flags: 0 });
        }
        assert_eq!(s.lost, 2 + 2);
        assert_eq!(s.mean(), Some(20.0));
    }
}
