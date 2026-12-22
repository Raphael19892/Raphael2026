// Time, sun and moon. Everything the scene shows is a function of the visitor's own clock.
const RAD = Math.PI / 180, DAY = 1440;
export const pad = n => String(n).padStart(2, '0');
export const hhmm = m => `${pad(Math.floor(m / 60))}:${pad(m % 60)}`;

// We never ask where the visitor is. The time zone gives a rough longitude, and the latitude is a
// mild 32 degrees north, so dawn and dusk land within a few minutes to half an hour of the real ones.
function place(date) {
  const y = date.getFullYear();
  const std = Math.min(-new Date(y, 0, 1).getTimezoneOffset(), -new Date(y, 6, 1).getTimezoneOffset());
  return { lat: 32, lon: std / 4 + (std === 120 ? 4.8 : 0) };
}

const days2000 = date => date / 864e5 - 10957.5;

function horizontal(ra, dec, d, { lat, lon }) {
  const st = (280.16 + 360.9856235 * d + lon) * RAD, H = st - ra, p = lat * RAD;
  const alt = Math.asin(Math.sin(p) * Math.sin(dec) + Math.cos(p) * Math.cos(dec) * Math.cos(H));
  return { alt: alt / RAD, dec: dec / RAD, H: Math.atan2(Math.sin(H), Math.cos(H)) / RAD };
}
const toEq = (l, b) => {
  const e = 23.4397 * RAD;
  return { ra: Math.atan2(Math.sin(l) * Math.cos(e) - Math.tan(b) * Math.sin(e), Math.cos(l)),
           dec: Math.asin(Math.sin(b) * Math.cos(e) + Math.cos(b) * Math.sin(e) * Math.sin(l)) };
};
const sunLon = d => {
  const M = (357.5291 + .98560028 * d) * RAD;
  return M + (1.9148 * Math.sin(M) + .02 * Math.sin(2 * M) + 102.9372 + 180) * RAD;
};

export function sun(date) {
  const d = days2000(date), { ra, dec } = toEq(sunLon(d), 0);
  return horizontal(ra, dec, d, place(date));
}
export function moon(date) {
  const d = days2000(date);
  const L = (218.316 + 13.176396 * d) * RAD, M = (134.963 + 13.064993 * d) * RAD, F = (93.272 + 13.22935 * d) * RAD;
  const l = L + 6.289 * RAD * Math.sin(M), b = 5.128 * RAD * Math.sin(F), { ra, dec } = toEq(l, b);
  const el = ((l - sunLon(d)) / RAD % 360 + 360) % 360;            // 0 new, 90 first quarter, 180 full
  return { ...horizontal(ra, dec, d, place(date)), phase: el };
}

// The clock that drives the page. `offset` and `rate` let "a day in a minute" run the same machinery.
export class Clock {
  constructor(fixed) { this.fixed = fixed; this.t0 = performance.now(); this.lapse = null; }
  now() {
    if (this.lapse) return new Date(this.lapse.from + Math.min(1, (performance.now() - this.lapse.start) / this.lapse.ms) * 864e5);
    return this.fixed ? new Date(+this.fixed + performance.now() - this.t0) : new Date();
  }
  read() {
    const d = this.now(), s = d.getSeconds() + d.getMilliseconds() / 1000;
    return { date: d, minute: d.getHours() * 60 + d.getMinutes(), second: s, exact: (d.getHours() * 60 + d.getMinutes() + s / 60) % DAY };
  }
}
