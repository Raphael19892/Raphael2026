// Fig 1 · How a GPU works, drawn as a pixel press.
// One press bar (one instruction) drives eight plungers (eight lanes). Each stroke
// shades a whole row of the 8 × 8 tray (the framebuffer), every lane running the same
// program on its own pixel. Build: node build.mjs [--light]
import { writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import * as k from "../../.claude/skills/anatomy/kit/iso-kit.mjs";
import { kitScript } from "../../.claude/skills/anatomy/scripts/inline-kit.mjs";

const HERE = dirname(fileURLToPath(import.meta.url));
const theme = process.argv.includes("--light") ? "light" : "dark";

const WIDTH = 600;
const HEIGHT = 380;

// ---- The model: the same program, run by every lane on its own pixel ----
const N = 8; // lanes per stroke, and pixels per row
const PITCH = 16;
const at0 = -((N - 1) / 2) * PITCH; // first well centre
const laneX = (i) => at0 + PITCH * i;
const rowY = (j) => at0 + PITCH * j;
// The shader: Lambert light on a ball. u, v run -1..1 across the tray.
const LIGHT = (() => {
  const l = [-0.55, -0.45, 0.7];
  const n = Math.hypot(...l);
  return l.map((c) => c / n);
})();
function shade(i, j) {
  const u = (i - (N - 1) / 2) / (N / 2);
  const v = (j - (N - 1) / 2) / (N / 2);
  const r2 = u * u + v * v;
  if (r2 >= 1) return 0.07; // background: the lane still ran, and wrote "empty"
  const nz = Math.sqrt(1 - r2);
  const lambert = Math.max(0, u * LIGHT[0] + v * LIGHT[1] + nz * LIGHT[2]);
  return 0.18 + 0.82 * lambert;
}
const PIXEL_VALUES = Array.from({ length: N }, (_, j) => Array.from({ length: N }, (_, i) => +shade(i, j).toFixed(3)));

// ---- World layout (z up, about 1 unit = 1 px of the real thing) ----
const PLATE = { x: -124, y: -102, w: 248, d: 204, r: 9 };
const PLATE_H = 10;
const FOOT_H = 5;
const TRAY = { x: -70, y: -70, w: 140, d: 140, r: 5 };
const TRAY_TOP = 4;
const WELL_R = 5.4;
const RAIL_X = [-92, 92];
const RAIL = (cx) => ({ x: cx - 3, y: -94, w: 6, d: 188, r: 1 });
const RAIL_TOP = 4;
const TRUCK = (cx) => ({ x: cx - 8, y: -12, w: 16, d: 24, r: 2 });
const TRUCK_TOP = 14;
const UPRIGHT = (cx) => ({ x: cx - 6, y: -6, w: 12, d: 12, r: 1.6 });
const BEAM = { x: -104, y: -9, w: 208, d: 18, r: 2.4 };
const BEAM_Z = 50;
const BEAM_TOP = 60;
const COLLAR_R = 3.6;
const COLLAR_TOP = 66;
const BUSH_Z = 40;
const ROD_R = 1.3;
const TIP_R = 2.6;
const TIP_H = 2.4;
const TIP_REST = 16; // tip underside at rest
const STROKE = TIP_REST - TRAY_TOP; // 12: the tip lands on the well
const BAR = { x: -82, y: -4.5, w: 164, d: 9, r: 1.6 };
const BAR_Z = 78; // bar underside at rest
const BAR_H = 6;
const POST_X = [-76, 76];
const POST_R = 2;
const POST_TOP = 96;
const DIAL = [92, 0];
const DIAL_R = 6.6;
const DIAL_Z = BEAM_TOP;
const DIAL_TOP = DIAL_Z + 4;
const PARK_Y = -82; // past the back row, so the finished tray can be seen

const P = k.fitProjection(
  [...k.boxCorners(PLATE, -PLATE_H - FOOT_H, 0), ...k.boxCorners({ x: -104, y: PARK_Y - 12, w: 208, d: rowY(N - 1) - PARK_Y + 24, r: 0 }, 0, POST_TOP + 2)],
  WIDTH,
  HEIGHT,
  { pad: 18, azimuth: 58 },
);

const at = (point) => k.iso(point, P);
const S = (paths, style) => k.solidSvg(paths, style);
const L = (d, style) => k.lineSvg(d, style);
const D = (points, style) => k.dotsSvg(points, style);
const depth2 = ([x, y]) => k.depthOf([x, y, 0], P);
const byDepth = (points) => [...points].sort((a, b) => depth2(a) - depth2(b));

// ---- Static base ----
function base() {
  const out = [`<path class="iso-halo" d="${k.haloOf(PLATE, -PLATE_H - FOOT_H, PLATE_H, P)}"/>`];
  for (const [x, y] of byDepth(k.corners(PLATE, 22))) {
    out.push(S(k.cylinder(x, y, 7.4, -PLATE_H - FOOT_H, 1.6, P, 28), { tone: "lo" }));
    out.push(S(k.cylinder(x, y, 5.6, -PLATE_H - FOOT_H + 1.6, FOOT_H - 1.6, P, 28), { tone: "mid" }));
  }
  out.push(S(k.slabOf(PLATE, -PLATE_H, PLATE_H, P, 8, 1.6), { tone: "mid", inner: L(k.sideSeam(PLATE, -PLATE_H + 3.2, P, 8), { tone: "faint" }) }));
  out.push(L(k.planOutline(k.insetPlan(PLATE, 5), 0, P), { tone: "lo" }));
  const screws = k.corners(PLATE, 10);
  out.push(L(screws.map(([x, y]) => k.ring(x, y, 2.2, 0, P, 16)).join(""), { tone: "lo" }));
  out.push(D(screws.map(([x, y]) => at([x, y, 0])), { size: 0.5 }));

  // Row ruler beside the left rail: one major tick per row boundary.
  const strip = { x: -84, y: -68, w: 7, d: 136, r: 1 };
  out.push(S(k.slabOf(strip, 0, 0.6, P, 3), { tone: "lo", crease: "none" }));
  const ticks = k.topTicks(-64, 64, 4, 4, strip.x + strip.w, 0.6, [-2, -3.8], P, "y");
  out.push(L(ticks.minor, { tone: "lo" }), L(ticks.major, { tone: "mid" }));
  out.push(D([at([strip.x + 3.5, strip.y + 2, 0.6]), at([strip.x + 3.5, strip.y + strip.d - 2, 0.6])], { size: 0.45 }));

  // Label plate on the front: three rule lines stand for printed text.
  const label = { x: 26, y: 80, w: 52, d: 14, r: 1.6 };
  out.push(S(k.slabOf(label, 0, 0.8, P, 4, 0.3), { tone: "lo" }));
  out.push(L(k.planOutline(k.insetPlan(label, 1.6), 0.8, P, 4), { tone: "faint" }));
  out.push(L(k.lineOnTop([label.x + 7, label.y + 4.4], [label.x + 38, label.y + 4.4], 0.8, P), { tone: "lo", free: true }));
  out.push(L(k.lineOnTop([label.x + 7, label.y + 7.2], [label.x + 30, label.y + 7.2], 0.8, P), { tone: "lo", free: true }));
  out.push(L(k.lineOnTop([label.x + 7, label.y + 10], [label.x + 42, label.y + 10], 0.8, P), { tone: "lo", free: true }));
  out.push(D([at([label.x + 3.4, label.y + 7, 0.8]), at([label.x + label.w - 3.4, label.y + 7, 0.8])], { size: 0.45 }));
  return out.join("");
}

// ---- The tray: the framebuffer, one well per pixel ----
function tray() {
  const out = [];
  out.push(S(k.slabOf(TRAY, 0, TRAY_TOP, P, 6, 0.8), { tone: "mid" }));
  out.push(L(k.planOutline(k.insetPlan(TRAY, 3), TRAY_TOP, P, 6), { tone: "faint" }));
  out.push(D(k.corners(TRAY, 4).map(([x, y]) => at([x, y, TRAY_TOP])), { size: 0.45 }));
  const wells = [];
  const seats = [];
  const fills = [];
  for (let j = 0; j < N; j++) {
    for (let i = 0; i < N; i++) {
      const x = laneX(i), y = rowY(j);
      wells.push(k.ring(x, y, WELL_R, TRAY_TOP, P, 28));
      seats.push(k.ring(x, y, WELL_R - 1.4, TRAY_TOP, P, 24));
      fills.push(`<path class="gp-px" data-px="${j * N + i}" d="${k.ring(x, y, WELL_R - 1.4, TRAY_TOP, P, 24)}Z"/>`);
    }
  }
  out.push(L(seats.join(""), { tone: "faint" }));
  out.push(`<g class="gp-pixels">${fills.join("")}</g>`);
  out.push(L(wells.join(""), { tone: "lo" }));
  return out.join("");
}

function rails(front) {
  const out = [];
  for (const cx of RAIL_X) {
    if (!front) {
      out.push(S(k.slabOf(RAIL(cx), 0, RAIL_TOP, P, 3, 0.4), { tone: "mid" }));
      out.push(D([-84, -42, 0, 42, 84].map((y) => at([cx, y, RAIL_TOP])), { size: 0.4, tone: "lo" }));
    }
    const y = front ? 94 : -100;
    out.push(S(k.slabOf({ x: cx - 6, y, w: 12, d: 6, r: 1.2 }, 0, 9, P, 3, 0.5), { tone: "mid" }));
    out.push(D([at([cx - 3, y + 3, 9]), at([cx + 3, y + 3, 9])], { size: 0.45 }));
  }
  return out.join("");
}

// ---- The gantry, built at y = 0 and moved along y ----
function truck(cx) {
  const out = [];
  const plan = TRUCK(cx);
  out.push(S(k.slabOf(plan, RAIL_TOP, TRUCK_TOP - RAIL_TOP, P, 4, 0.6), { tone: "mid", inner: L(k.sideSeam(plan, RAIL_TOP + 3, P, 4), { tone: "faint" }) }));
  out.push(D(k.corners(plan, 2.6).map(([x, y]) => at([x, y, TRUCK_TOP])), { size: 0.45 }));
  // The upright.
  out.push(S(k.slabOf(UPRIGHT(cx), TRUCK_TOP, BEAM_Z - TRUCK_TOP, P, 3, 0.5), { tone: "mid" }));
  if (cx < 0) {
    // Index tab pointing at the row ruler.
    out.push(S(k.slabOf({ x: cx + 8, y: -1.2, w: 5, d: 2.4, r: 0.6 }, 5.2, 1.2, P, 2), { tone: "hi", crease: "lo" }));
  }
  return out.join("");
}

function lowerPlunger(x) {
  const out = [];
  out.push(S(k.cylinder(x, 0, TIP_R, TIP_REST, TIP_H, P, 20), { tone: "hi", lit: true }));
  out.push(S(k.cylinder(x, 0, ROD_R, TIP_REST + TIP_H, BEAM_Z + 8 - TIP_REST - TIP_H, P, 16), { tone: "hi", crease: "none", lit: true }));
  return out.join("");
}

function bushing(x) {
  const out = [];
  out.push(S(k.cylinder(x, 0, 3.4, BUSH_Z, BEAM_Z - BUSH_Z, P, 24), { tone: "mid", inner: L(k.sideArc(x, 0, 3.4, BUSH_Z + 3, P, 16), { tone: "faint" }) }));
  return out.join("");
}

function beam() {
  const out = [];
  out.push(S(k.slabOf(BEAM, BEAM_Z, BEAM_TOP - BEAM_Z, P, 4, 0.8), { tone: "mid", inner: L(k.sideSeam(BEAM, BEAM_Z + 3, P, 4), { tone: "faint" }) }));
  // Screws between the collars, along the front edge of the beam's top.
  const xs = [];
  for (let i = 0; i <= N; i++) xs.push(laneX(0) - PITCH / 2 + PITCH * i);
  out.push(D(xs.map((x) => at([x, 6, BEAM_TOP])), { size: 0.42, tone: "mid" }));
  out.push(D([-98, 98].flatMap((x) => [at([x, -5, BEAM_TOP]), at([x, 5, BEAM_TOP])]), { size: 0.45 }));
  return out.join("");
}

function collar(x) {
  return S(k.cylinder(x, 0, COLLAR_R, BEAM_TOP, COLLAR_TOP - BEAM_TOP, P, 24, 0.4), { tone: "mid" }) + L(k.ring(x, 0, ROD_R + 0.5, COLLAR_TOP, P, 16), { tone: "faint" });
}

function upperPlunger(x) {
  const out = [];
  out.push(S(k.cylinder(x, 0, ROD_R, COLLAR_TOP - STROKE - 1, BAR_Z - 2.2 - (COLLAR_TOP - STROKE - 1), P, 16), { tone: "hi", crease: "none", lit: true }));
  out.push(S(k.cylinder(x, 0, 2.3, BAR_Z - 2.2, 2.2, P, 20), { tone: "hi", lit: true }));
  return out.join("");
}

// The part of the screen above the front arc of a collar's top face: an upper rod is
// visible only there, so it slides into the collar instead of through it.
function aboveCollar(x) {
  const pts = [];
  for (let s = 0; s <= 48; s++) {
    const a = (s / 48) * Math.PI * 2;
    pts.push(at([x + Math.cos(a) * (COLLAR_R - 0.3), Math.sin(a) * (COLLAR_R - 0.3), COLLAR_TOP]));
  }
  let left = 0, right = 0;
  pts.forEach((p, i) => { if (p[0] < pts[left][0]) left = i; if (p[0] > pts[right][0]) right = i; });
  // walk from left to right along the lower (front) arc
  const arc = [];
  const forward = [];
  for (let i = left; ; i = (i + 1) % pts.length) { forward.push(pts[i]); if (i === right) break; }
  const backward = [];
  for (let i = left; ; i = (i - 1 + pts.length) % pts.length) { backward.push(pts[i]); if (i === right) break; }
  const mean = (list) => list.reduce((sum, p) => sum + p[1], 0) / list.length;
  arc.push(...(mean(forward) > mean(backward) ? forward : backward));
  const top = -2000;
  const poly = [...arc, [arc[arc.length - 1][0], top], [arc[0][0], top]];
  return "M" + poly.map((p) => p[0].toFixed(2) + " " + p[1].toFixed(2)).join("L") + "Z";
}

function bar() {
  const out = [];
  for (const x of POST_X) out.push(S(k.cylinder(x, 0, 4.2, BAR_Z - 1, BAR_H + 2, P, 24, 0.4), { tone: "mid" }));
  out.push(S(k.slabOf(BAR, BAR_Z, BAR_H, P, 3, 0.6), { tone: "hi", lit: true }));
  for (const x of POST_X) {
    out.push(S(k.cylinder(x, 0, 4.2, BAR_Z + BAR_H - 0.01, 1, P, 24, 0.4), { tone: "mid" }));
    out.push(L(k.ring(x, 0, POST_R + 0.6, BAR_Z + BAR_H + 1, P, 16), { tone: "faint" }));
  }
  out.push(D(Array.from({ length: N }, (_, i) => at([laneX(i), 0, BAR_Z + BAR_H])), { size: 0.45, tone: "mid" }));
  return out.join("");
}

const post = (x, z0, z1) => (z1 - z0 > 0.05 ? k.solidSvg(k.cylinder(x, 0, POST_R, z0, z1 - z0, P, 18), { tone: "mid", crease: "none" }) : "");
const postsLow = (press) => POST_X.map((x) => post(x, BEAM_TOP, BAR_Z - 1 - press)).join("");
const postsHigh = (press) => POST_X.map((x) => post(x, BAR_Z + BAR_H + 1 - press, POST_TOP)).join("");

function postFeet() {
  return POST_X.map((x) => S(k.cylinder(x, 0, 3.4, BEAM_TOP, 1.6, P, 24), { tone: "mid" })).join("");
}
function postCaps() {
  return POST_X.map((x) => S(k.cylinder(x, 0, 2.8, POST_TOP, 1.8, P, 20, 0.3), { tone: "mid" }) + D([at([x, 0, POST_TOP + 1.8])], { size: 0.45 })).join("");
}

function dial() {
  const [x, y] = DIAL;
  const out = [];
  out.push(S(k.cylinder(x, y, DIAL_R, DIAL_Z, DIAL_TOP - DIAL_Z, P, 48, 0.5), { tone: "hi", crease: "lo" }));
  out.push(L(k.knurl(x, y, DIAL_R, DIAL_TOP - 1.8, DIAL_TOP, 48, P, 0.3), { tone: "lo" }));
  out.push(L(k.ring(x, y, DIAL_R - 1.2, DIAL_TOP, P, 48), { tone: "lo" }));
  const ticks = k.radialTicks(x, y, DIAL_R - 1.6, 32, 4, DIAL_TOP, [0.8, 1.7], P);
  out.push(L(ticks.minor, { tone: "lo" }), L(ticks.major, { tone: "mid" }));
  out.push(L(k.ring(x, y, 0.9, DIAL_TOP, P, 12), { tone: "mid" }));
  return out.join("");
}

const needleAt = (turn) => {
  const angle = turn * Math.PI * 2;
  return k.lineOnTop([DIAL[0] - Math.sin(angle) * 1.6, DIAL[1] + Math.cos(angle) * 1.6], [DIAL[0] + Math.sin(angle) * (DIAL_R - 2.2), DIAL[1] - Math.cos(angle) * (DIAL_R - 2.2)], DIAL_TOP + 0.1, P);
};

const xsByDepth = byDepth(Array.from({ length: N }, (_, i) => [laneX(i), 0])).map(([x]) => x);
const clips = xsByDepth.map((x) => aboveCollar(x)).join("");

function gantry() {
  const lift = k.translateAlong(P, [0, 0, 0]);
  return [
    `<path class="iso-halo" d="${k.haloOf({ x: -100, y: -12, w: 200, d: 24, r: 3 }, RAIL_TOP, 0.1, P)}" style="filter:blur(4px)"/>`,
    truck(RAIL_X[0]),
    `<g data-part="lower" transform="${lift}">${xsByDepth.map(lowerPlunger).join("")}</g>`,
    xsByDepth.map(bushing).join(""),
    truck(RAIL_X[1]),
    beam(),
    xsByDepth.map(collar).join(""),
    postFeet(),
    `<g clip-path="url(#gp-collars)"><g data-part="upper" transform="${lift}">${xsByDepth.map(upperPlunger).join("")}</g></g>`,
    `<g data-part="posts-low">${postsLow(0)}</g>`,
    `<g data-part="bar" transform="${lift}">${bar()}</g>`,
    `<g data-part="posts-high">${postsHigh(0)}</g>`,
    postCaps(),
    dial(),
    `<path data-part="needle" class="iso-line" data-tone="hi" data-free="start" d="${needleAt(0)}" style="stroke-width:0.9"/>`,
  ].join("");
}

const svg = k.figureSvg({
  width: WIDTH,
  height: HEIGHT,
  label:
    "A pixel press. A gantry rides two rails over an 8 by 8 tray of wells. On the gantry one press bar drives eight plungers at once; each stroke drops all eight into one row of wells and shades each well with its own value, so row by row a lit ball appears in the tray. A small dial on the gantry counts the strokes: eight strokes fill all 64 wells.",
  body: [
    `<defs><clipPath id="gp-collars">${`<path d="${clips}"/>`}</clipPath></defs>`,
    base(),
    tray(),
    rails(false),
    `<g data-part="gantry" transform="${k.translateAlong(P, [0, rowY(0), 0])}">${gantry()}</g>`,
    rails(true),
  ],
});

const CSS = `
.gp-px{fill:var(--anatomy-hi);opacity:0;transition:opacity .45s var(--anatomy-ease,ease)}
@media (prefers-reduced-motion:reduce){.gp-px{transition:none}}
`;

const live = `
const P = ${JSON.stringify(P)};
const N = ${N}, PITCH = ${PITCH}, AT0 = ${at0}, STROKE = ${STROKE};
const PIXEL_VALUES = ${JSON.stringify(PIXEL_VALUES)};
const PARK_Y = ${PARK_Y};
const DIAL = ${JSON.stringify(DIAL)}, DIAL_R = ${DIAL_R}, DIAL_TOP = ${DIAL_TOP};
const POST_X = ${JSON.stringify(POST_X)}, POST_R = ${POST_R}, POST_TOP = ${POST_TOP}, BEAM_TOP = ${BEAM_TOP}, BAR_Z = ${BAR_Z}, BAR_H = ${BAR_H};
const style = document.createElement("style"); style.textContent = ${JSON.stringify(CSS)}; document.head.appendChild(style);
const stage = document.querySelector(".iso-stage");
const svg = stage.querySelector("svg");
const part = (name) => svg.querySelector('[data-part="' + name + '"]');
const gantry = part("gantry"), lower = part("lower"), upper = part("upper"), bar = part("bar");
const postsLow = part("posts-low"), postsHigh = part("posts-high"), needle = part("needle");
const pixels = [...svg.querySelectorAll(".gp-px")];
const readout = document.querySelector("[data-readout]");
const still = matchMedia("(prefers-reduced-motion: reduce)");
const rowY = (j) => AT0 + PITCH * j;
// A pixel's value is its brightness: white light on a dark plate, or less ink on paper.
const ink = document.body.dataset.theme === "light" ? (v) => 0.06 + (1 - v) * 0.86 : (v) => v;
const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
const ease = (t) => t * t * (3 - 2 * t);
const needleAt = ${needleAt.toString().replace("k.lineOnTop", "lineOnTop")};
const post = (x, z0, z1) => (z1 - z0 > 0.05 ? solidSvg(cylinder(x, 0, POST_R, z0, z1 - z0, P, 18), { tone: "mid", crease: "none" }) : "");

const filled = new Array(N).fill(false);
let y = rowY(0), row = 0, pressRow = 0, queuedRow = -1, parked = false, issues = 0, shownIssues = 0;
let press = 0, pressT = -1, stamped = false, pending = false;
let touring = !still.matches, waitUntil = 0, idleTimer = 0;
let frame = 0, last = 0, clock = 0, visible = false;
const DOWN = 0.42, HOLD = 0.16, UP = 0.42;

function stamp(j) {
  filled[j] = true;
  for (let i = 0; i < N; i++) pixels[j * N + i].style.opacity = ink(PIXEL_VALUES[j][i]).toFixed(3);
}
function clearTray() {
  filled.fill(false);
  pixels.forEach((p) => (p.style.opacity = "0"));
  issues = 0;
}
function say() {
  const px = filled.filter(Boolean).length * N;
  const text = (parked ? "parked" : "row " + (row + 1) + " of " + N) + " · " + px + " / " + N * N + " px · " + issues + (issues === 1 ? " stroke" : " strokes") + " (1 lane: " + px + ")";
  if (readout.textContent !== text) readout.textContent = text;
  if (!parked) stage.setAttribute("aria-valuenow", String(row + 1));
  stage.setAttribute("aria-valuetext", text);
}
function draw() {
  gantry.setAttribute("transform", translateAlong(P, [0, y, 0]));
  const t = translateAlong(P, [0, 0, -press * STROKE]);
  lower.setAttribute("transform", t);
  upper.setAttribute("transform", t);
  bar.setAttribute("transform", t);
  const d = press * STROKE;
  postsLow.innerHTML = POST_X.map((x) => post(x, BEAM_TOP, BAR_Z - 1 - d)).join("");
  postsHigh.innerHTML = POST_X.map((x) => post(x, BAR_Z + BAR_H + 1 - d, POST_TOP)).join("");
  needle.setAttribute("d", needleAt(shownIssues / N));
  say();
}
function tick(now) {
  const dt = last ? Math.min((now - last) / 1000, 1 / 30) : 1 / 60;
  last = now;
  clock += dt;
  const calm = still.matches;
  // Tour: visit the next unfilled row and press it; when the tray is full, rest, clear, repeat.
  if (touring && pressT < 0 && !pending && clock >= waitUntil) {
    const next = filled.indexOf(false);
    if (next < 0 && !parked) { parked = true; waitUntil = clock + 3.2; }
    else if (next < 0) { clearTray(); parked = false; row = 0; waitUntil = clock + 1.1; }
    else if (row !== next) { row = next; }
    else if (Math.abs(y - rowY(row)) < 0.4) { pending = true; }
  }
  const target = parked ? PARK_Y : rowY(row);
  y = calm ? target : y + (target - y) * (1 - Math.exp(-dt / 0.22));
  if (Math.abs(target - y) < 0.02) y = target;
  if (pending && Math.abs(y - target) < 0.4 && pressT < 0) { pending = false; pressT = 0; stamped = false; pressRow = row; }
  if (pressT >= 0) {
    pressT += calm ? DOWN + HOLD + UP : dt;
    const t = pressT;
    press = t < DOWN ? ease(t / DOWN) : t < DOWN + HOLD ? 1 : t < DOWN + HOLD + UP ? 1 - ease((t - DOWN - HOLD) / UP) : 0;
    if (!stamped && t >= DOWN) { stamped = true; issues += 1; stamp(pressRow); }
    if (t >= DOWN + HOLD + UP) { pressT = -1; press = 0; if (queuedRow >= 0) { row = queuedRow; queuedRow = -1; } if (touring) waitUntil = clock + 0.25; }
  }
  shownIssues = calm ? issues : shownIssues + (issues - shownIssues) * (1 - Math.exp(-dt / 0.18));
  if (Math.abs(issues - shownIssues) < 0.001) shownIssues = issues;
  draw();
  const settled = !touring && pressT < 0 && !pending && y === target && shownIssues === issues;
  frame = visible && !settled ? requestAnimationFrame(tick) : 0;
}
const run = () => { if (!frame && visible) { last = 0; frame = requestAnimationFrame(tick); } };
const hold = () => {
  touring = false;
  clearTimeout(idleTimer);
  idleTimer = setTimeout(() => { if (!still.matches) { touring = true; waitUntil = clock + 0.3; run(); } }, 4200);
  run();
};
const goRow = (j) => {
  const to = clamp(j, 0, N - 1);
  parked = false;
  if (pressT >= 0) queuedRow = to; // the gantry stays put until the stroke is over
  else row = to;
  hold();
};
const issue = () => { parked = false; pending = true; hold(); }; // a strike asked for mid-stroke waits for the stroke to end
new IntersectionObserver((entries) => { visible = entries[entries.length - 1].isIntersecting; if (visible) run(); }, { rootMargin: "120px 0px" }).observe(stage);
// The pointer picks a row: the point on the tray's top under the pointer, solved for world x and y
// (the screen directions of x and y are not at right angles, so both are needed).
const ax = axisVector(P, [1, 0, 0]), ay = axisVector(P, [0, 1, 0]);
const centre = iso([0, 0, ${TRAY_TOP}], P);
const det = ax[0] * ay[1] - ax[1] * ay[0];
function rowAt(event) {
  const box = svg.getBoundingClientRect();
  const vb = svg.viewBox.baseVal;
  const dx = vb.x + ((event.clientX - box.left) / box.width) * vb.width - centre[0];
  const dy = vb.y + ((event.clientY - box.top) / box.height) * vb.height - centre[1];
  const worldY = (ax[0] * dy - ax[1] * dx) / det;
  return clamp(Math.round((worldY - AT0) / PITCH), 0, N - 1);
}
stage.addEventListener("pointermove", (event) => {
  if (event.pointerType !== "mouse") return; // touch and pen pick with a tap
  const j = rowAt(event);
  if (j !== row || touring || parked) goRow(j);
});
stage.addEventListener("click", (event) => { goRow(rowAt(event)); issue(); });
stage.addEventListener("keydown", (event) => {
  if (event.key === "ArrowDown" || event.key === "ArrowRight") goRow(row + 1);
  else if (event.key === "ArrowUp" || event.key === "ArrowLeft") goRow(row - 1);
  else if (event.key === "Home") goRow(0);
  else if (event.key === "End") goRow(N - 1);
  else if (event.key === " " || event.key === "Enter") issue();
  else if (event.key === "Escape" || event.key === "c") { pressT = -1; press = 0; pending = false; queuedRow = -1; clearTray(); hold(); draw(); }
  else return;
  event.preventDefault();
});
if (still.matches) { for (let j = 0; j < N; j++) stamp(j); issues = N; shownIssues = N; parked = true; y = PARK_Y; }
draw();
`;

const body = k.plateHtml({
  fig: "Fig 1",
  title: "How a GPU works",
  hint: "Click or tap a row to strike it",
  readout: `row 1 of ${N} · 0 / ${N * N} px · 0 strokes (1 lane: 0)`,
  keys: [
    { mark: "lit", label: "Press bar and 8 plungers: one instruction, 8 lanes" },
    { mark: "raised", label: "8 × 8 tray: the framebuffer, one well per pixel" },
    { mark: "flat", label: "Dial: strokes issued, one turn per 8" },
  ],
  caption:
    "One press bar drives eight plungers, so each stroke is one instruction carried out by eight lanes at once. Every lane runs the same program, light falling on a ball, on its own pixel, so 64 pixels take 8 strokes where a single lane would need 64. A GPU works this way at scale: an NVIDIA warp runs one instruction across 32 lanes, and an RTX 4090 has 128 multiprocessors of 128 lanes each, 16,384 in all.",
  body: `<div class="iso-stage" tabindex="0" role="slider" aria-label="Pixel press: arrow keys pick a row, Space strikes, Escape clears the tray" aria-valuemin="1" aria-valuemax="${N}" aria-valuenow="1">${svg}</div>`,
});

const file = theme === "light" ? "gpu-press-light.html" : "gpu-press.html";
writeFileSync(join(HERE, file), k.pageHtml({ title: "How a GPU works", theme, body, script: kitScript() + live }));
console.log("wrote", file);
