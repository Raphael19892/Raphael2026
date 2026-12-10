// CRC-8/SMBUS (polynomial 0x07, init 0x00, MSB first) and the ThermoLink
// packet codec for the browser. Same algorithm as model.py, crc8.S, crc8.v,
// lib.rs and protocol.go; checked against spec/crc_vectors.txt.
(function (g) {
  function crc8(bytes) {
    let crc = 0;
    for (const b of bytes) {
      crc ^= b;
      for (let i = 0; i < 8; i++) crc = crc & 0x80 ? ((crc << 1) ^ 0x07) & 0xff : (crc << 1) & 0xff;
    }
    return crc;
  }

  function encode(p) {
    const b = new Uint8Array(8);
    const t = p.temp_centi & 0xffff;
    b[0] = 0xa5; b[1] = p.seq & 0xff;
    b[2] = t & 0xff; b[3] = t >> 8;
    b[4] = p.raw & 0xff; b[5] = (p.raw >> 8) & 0xff;
    b[6] = p.flags & 0xff;
    b[7] = crc8(b.subarray(1, 7));
    return b;
  }

  // Streaming decoder with byte-wise resync, like every other decoder here.
  function Decoder() { this.buf = []; this.crcErrors = 0; }
  Decoder.prototype.push = function (bytes) {
    for (const b of bytes) this.buf.push(b);
    const out = [];
    let i = 0;
    while (i + 8 <= this.buf.length) {
      const p = this.buf.slice(i, i + 8);
      if (p[0] !== 0xa5) { i++; continue; }
      if (crc8(p.slice(1, 7)) !== p[7]) { this.crcErrors++; i++; continue; }
      let t = p[2] | (p[3] << 8);
      if (t & 0x8000) t -= 0x10000;
      out.push({ seq: p[1], temp_centi: t, raw: p[4] | (p[5] << 8), flags: p[6] });
      i += 8;
    }
    this.buf.splice(0, i);
    return out;
  };

  const api = { crc8, encode, Decoder };
  if (typeof module !== 'undefined') module.exports = api; else g.TL_CRC = api;
})(this);
