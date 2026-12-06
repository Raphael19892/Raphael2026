// Fig 2 · CPU vs GPU, drawn as two machines racing to fill the same 8 × 8 tray.
// Left, the CPU: two big heads (two cores), each with its own motor and its own
// stroke, twice as fast as the GPU's. Right, the GPU: one bar drives 16 small
// plungers (16 lanes) that strike together. Two tasks: 64 independent pixels
// (the GPU wins), and a chain of 64 steps where each needs the one before
// (only one worker can act at a time, so the faster stroke wins: the CPU).
// Build: node build.mjs [--light]
import { writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import * as k from "../../.claude/skills/anatomy/kit/iso-kit.mjs";
import { kitScript } from "../../.claude/skills/anatomy/scripts/inline-kit.mjs";

const HERE = dirname(fileURLToPath(import.meta.url));
const theme = process.argv.includes("--light") ? "light" : "dark";
const WIDTH = 640;
const HEIGHT = 400;

// ---- The model ----
const N = 8;
const PITCH = 12;
const AT0 = -((N - 1) / 2) * PITCH;
const col = (i) => AT0 + PITCH * i;
const LIGHT = (() => { const l = [-0.55, -0.45, 0.7]; const n = Math.hypot(...l); return l.map((c) => c / n); })();
function shade(i, j) {
  const u = (i - (N - 1) / 2) / (N / 2), v = (j - (N - 1) / 2) / (N / 2);
  const r2 = u * u + v * v;
  if (r2 >= 1) return 0.07;
  const nz = Math.sqrt(1 - r2);
  return 0.18 + 0.82 * Math.max(0, u * LIGHT[0] + v * LIGHT[1] + nz * LIGHT[2]);
}
const PIXEL_VALUES = Array.from({ length: N * N }, (_, c) => +shade(c % N, Math.floor(c / N)).toFixed(3));
// Timings in seconds. One CPU stroke is twice as fast as one GPU stroke.
const T = { cpuMove: 0.15, cpuSlide: 0.05, cpuStrike: 0.11, gpuMove: 0.15, gpuStrike: 0.35, park: 0.6 };

// ---- World layout ----
const CX = { cpu: -100, gpu: 100 };
const PLATE = { x: -192, y: -102, w: 384, d: 204, r: 10 };
const PLATE_H = 10, FOOT_H = 5;
const TRAY_TOP = 4;
const WELL_R = 4.2;
const RAIL_DX = 74;
const RAIL_TOP = 4;
const BEAM_Z = 50, BEAM_TOP = 60;
const TIP_REST = 16, STROKE = TIP_REST - TRAY_TOP;
const CPU_REACH = 18; // the CPU plunger hangs this far in front of its gantry's centre line
const CPU_PARK = -76, GPU_PARK = -74;
const CPU_PARK_X = [-30, 66];
const GPU_ROWS = [-6, 6]; // the two rows of plungers, relative to the gantry
const COLLAR_R = 3.2, COLLAR_TOP = 65;
const BAR_Z = 77, BAR_H = 5;
const POST_DX = 66, POST_R = 1.9, POST_TOP = 94;
const DIAL_DX = 77, DIAL_R = 5, DIAL_TOP = BEAM_TOP + 3.5;

const P = k.fitProjection(
  [...k.boxCorners(PLATE, -PLATE_H - FOOT_H, 0), ...k.boxCorners({ x: PLATE.x + 20, y: -92, w: PLATE.w - 40, d: 150, r: 0 }, 0, POST_TOP + 2)],
  WIDTH, HEIGHT, { pad: 16, azimuth: 60 },
);
const at = (p) => k.iso(p, P);
const S = (paths, style) => k.solidSvg(paths, style);
const L = (d, style) => k.lineSvg(d, style);
const D = (pts, style) => k.dotsSvg(pts, style);
const depth2 = ([x, y]) => k.depthOf([x, y, 0], P);
const byDepth = (pts) => [...pts].sort((a, b) => depth2(a) - depth2(b));

// ---- Base ----
function base() {
  const out = [`<path class="iso-halo" d="${k.haloOf(PLATE, -PLATE_H - FOOT_H, PLATE_H, P)}"/>`];
  for (const [x, y] of byDepth([...k.corners(PLATE, 24), [0, PLATE.y + 24], [0, PLATE.y + PLATE.d - 24]])) {
    out.push(S(k.cylinder(x, y, 7.4, -PLATE_H - FOOT_H, 1.6, P, 28), { tone: "lo" }));
    out.push(S(k.cylinder(x, y, 5.6, -PLATE_H - FOOT_H + 1.6, FOOT_H - 1.6, P, 28), { tone: "mid" }));
  }
  out.push(S(k.slabOf(PLATE, -PLATE_H, PLATE_H, P, 8, 1.6), { tone: "mid", inner: L(k.sideSeam(PLATE, -PLATE_H + 3.2, P, 8), { tone: "faint" }) }));
  out.push(L(k.planOutline(k.insetPlan(PLATE, 5), 0, P), { tone: "lo" }));
  // A groove down the middle parts the two stations.
  out.push(L(k.planOutline({ x: -1.2, y: PLATE.y + 5, w: 2.4, d: PLATE.d - 10, r: 1.2 }, 0, P, 3), { tone: "faint" }));
  const screws = k.corners(PLATE, 10);
  out.push(L(screws.map(([x, y]) => k.ring(x, y, 2.2, 0, P, 16)).join(""), { tone: "lo" }));
  out.push(D(screws.map(([x, y]) => at([x, y, 0])), { size: 0.5 }));
  return out.join("");
}

function labelPlate(cx, text) {
  const plan = { x: cx - 26, y: 78, w: 52, d: 16, r: 1.8 };
  return [
    S(k.slabOf(plan, 0, 0.8, P, 4, 0.3), { tone: "lo" }),
    L(k.planOutline(k.insetPlan(plan, 1.4), 0.8, P, 4), { tone: "faint" }),
    k.faceTextSvg(k.topMatrix([cx, plan.y + 11], 0.8, P, "x"), text, { size: 9, tone: "mid", anchor: "middle" }),
    D([at([plan.x + 3.4, plan.y + 8, 0.8]), at([plan.x + plan.w - 3.4, plan.y + 8, 0.8])], { size: 0.45 }),
  ].join("");
}

function tray(cx, station) {
  const plan = { x: cx - 54, y: -54, w: 108, d: 108, r: 4 };
  const out = [S(k.slabOf(plan, 0, TRAY_TOP, P, 6, 0.8), { tone: "mid" })];
  out.push(L(k.planOutline(k.insetPlan(plan, 2.6), TRAY_TOP, P, 6), { tone: "faint" }));
  out.push(D(k.corners(plan, 3.2).map(([x, y]) => at([x, y, TRAY_TOP])), { size: 0.42 }));
  const wells = [], seats = [], fills = [];
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
    const x = cx + col(i), y = col(j);
    wells.push(k.ring(x, y, WELL_R, TRAY_TOP, P, 24));
    seats.push(k.ring(x, y, WELL_R - 1.1, TRAY_TOP, P, 20));
    fills.push(`<path class="cg-px" data-st="${station}" data-px="${j * N + i}" d="${k.ring(x, y, WELL_R - 1.1, TRAY_TOP, P, 20)}Z"/>`);
  }
  out.push(L(seats.join(""), { tone: "faint" }), `<g>${fills.join("")}</g>`, L(wells.join(""), { tone: "lo" }));
  return out.join("");
}

function rails(cx, front) {
  const out = [];
  for (const rx of [cx - RAIL_DX, cx + RAIL_DX]) {
    if (!front) {
      out.push(S(k.slabOf({ x: rx - 3, y: -90, w: 6, d: 180, r: 1 }, 0, RAIL_TOP, P, 3, 0.4), { tone: "mid" }));
      out.push(D([-80, -40, 0, 40, 80].map((y) => at([rx, y, RAIL_TOP])), { size: 0.4, tone: "lo" }));
    }
    const y = front ? 90 : -96;
    out.push(S(k.slabOf({ x: rx - 6, y, w: 12, d: 6, r: 1.2 }, 0, 9, P, 3, 0.5), { tone: "mid" }));
    out.push(D([at([rx - 3, y + 3, 9]), at([rx + 3, y + 3, 9])], { size: 0.45 }));
  }
  return out.join("");
}

function truckAndUpright(rx, depth) {
  const plan = { x: rx - 8, y: -depth / 2, w: 16, d: depth, r: 2 };
  return [
    S(k.slabOf(plan, RAIL_TOP, 10, P, 4, 0.6), { tone: "mid", inner: L(k.sideSeam(plan, RAIL_TOP + 3, P, 4), { tone: "faint" }) }),
    D(k.corners(plan, 2.6).map(([x, y]) => at([x, y, RAIL_TOP + 10])), { size: 0.45 }),
    S(k.slabOf({ x: rx - 6, y: -6, w: 12, d: 12, r: 1.6 }, RAIL_TOP + 10, BEAM_Z - RAIL_TOP - 10, P, 3, 0.5), { tone: "mid" }),
  ].join("");
}

function beamOf(cx, half, depth, dots) {
  const plan = { x: cx - half, y: -depth / 2, w: half * 2, d: depth, r: 2.4 };
  return S(k.slabOf(plan, BEAM_Z, BEAM_TOP - BEAM_Z, P, 4, 0.8), { tone: "mid", inner: L(k.sideSeam(plan, BEAM_Z + 3, P, 4), { tone: "faint" }) })
    + D(dots.map((p) => at(p)), { size: 0.42, tone: "mid" });
}

// ---- CPU station: two big heads, each its own machine ----
function cpuHeadBody(cx) {
  // built at x = cx; slides along the beam front
  const out = [];
  const plate = { x: cx - 7, y: 9, w: 14, d: 3, r: 0.8 };
  out.push(S(k.slabOf(plate, 36, BEAM_TOP - 36, P, 2, 0.3), { tone: "mid" }));
  out.push(S(k.slabOf({ x: cx - 2.5, y: 12, w: 5, d: 3.4, r: 0.6 }, 39, 7, P, 2), { tone: "mid", crease: "none" }));
  out.push(S(k.cylinder(cx, CPU_REACH, 4.2, 34, 14, P, 28, 0.5), { tone: "mid", inner: L(k.sideArc(cx, CPU_REACH, 4.2, 37, P, 20) + k.sideArc(cx, CPU_REACH, 4.2, 45, P, 20), { tone: "faint" }) }));
  // Motor box on top: the core's own control, much bigger than a GPU lane.
  const box = { x: cx - 6.5, y: 0.5, w: 13, d: 12, r: 1.4 };
  out.push(S(k.slabOf(box, BEAM_TOP, 12, P, 3, 0.6), { tone: "hi", crease: "lo", inner: L(k.sideSeam(box, BEAM_TOP + 3, P, 3), { tone: "faint" }) }));
  out.push(L(k.planOutline(k.insetPlan(box, 1.6), BEAM_TOP + 12, P, 3), { tone: "faint" }));
  out.push(D(k.corners(box, 2).map(([x, y]) => at([x, y, BEAM_TOP + 12])), { size: 0.42 }));
  out.push(S(k.cylinder(cx, 6.5, 2.8, BEAM_TOP + 12, 3.2, P, 24, 0.3), { tone: "mid" }));
  out.push(L(k.knurl(cx, 6.5, 2.8, BEAM_TOP + 12, BEAM_TOP + 15.2, 22, P, 0.3), { tone: "lo" }));
  out.push(L(k.lineOnTop([cx, 6.5], [cx + 2.2, 6.5 - 1], BEAM_TOP + 15.2, P), { tone: "hi", free: "end" }));
  return out.join("");
}
function cpuPlunger(cx) {
  return S(k.cylinder(cx, CPU_REACH, 2.4, TIP_REST, 2.4, P, 20), { tone: "hi", lit: true })
    + S(k.cylinder(cx, CPU_REACH, 1.2, TIP_REST + 2.4, 47 - TIP_REST - 2.4, P, 16), { tone: "hi", crease: "none", lit: true });
}

function cpuGantry() {
  const cx = CX.cpu;
  const heads = [0, 1].map((h) => [
    `<g data-cpu-head="${h}">`,
    `<g data-cpu-rod="${h}">${cpuPlunger(cx)}</g>`,
    cpuHeadBody(cx),
    `</g>`,
  ].join(""));
  return [
    `<path class="iso-halo" d="${k.haloOf({ x: cx - 82, y: -12, w: 164, d: 24, r: 3 }, RAIL_TOP, 0.1, P)}" style="filter:blur(4px)"/>`,
    truckAndUpright(cx - RAIL_DX, 24),
    truckAndUpright(cx + RAIL_DX, 24),
    beamOf(cx, 84, 18, [-78, 78].flatMap((dx) => [[cx + dx, -5, BEAM_TOP], [cx + dx, 5, BEAM_TOP]])),
    // a ruler on the beam top the heads read their place from
    S(k.slabOf({ x: cx - 70, y: -7, w: 140, d: 4, r: 0.6 }, BEAM_TOP, 0.5, P, 2), { tone: "lo", crease: "none" }),
    (() => { const t = k.topTicks(cx - 66, cx + 66, 3, 4, -7, BEAM_TOP + 0.5, [1.4, 2.6], P, "x"); return L(t.minor, { tone: "lo" }) + L(t.major, { tone: "mid" }); })(),
    ...heads,
  ].join("");
}

// ---- GPU station: one bar, sixteen small plungers ----
function aboveCollar(x, y) {
  const pts = [];
  for (let s = 0; s < 48; s++) { const a = (s / 48) * Math.PI * 2; pts.push(at([x + Math.cos(a) * (COLLAR_R - 0.3), y + Math.sin(a) * (COLLAR_R - 0.3), COLLAR_TOP])); }
  let left = 0, right = 0;
  pts.forEach((p, i) => { if (p[0] < pts[left][0]) left = i; if (p[0] > pts[right][0]) right = i; });
  const walk = (step) => { const list = []; for (let i = left; ; i = (i + step + pts.length) % pts.length) { list.push(pts[i]); if (i === right) break; } return list; };
  const mean = (list) => list.reduce((s, p) => s + p[1], 0) / list.length;
  const a = walk(1), b = walk(-1);
  const arc = mean(a) > mean(b) ? a : b;
  const poly = [...arc, [arc[arc.length - 1][0], -2000], [arc[0][0], -2000]];
  return "M" + poly.map((p) => p[0].toFixed(2) + " " + p[1].toFixed(2)).join("L") + "Z";
}
const gpuLanes = (cx) => GPU_ROWS.map((y) => byDepth(Array.from({ length: N }, (_, i) => [cx + col(i), y])));

function gpuGantry() {
  const cx = CX.gpu;
  const [back, front] = gpuLanes(cx);
  const lower = ([x, y]) => S(k.cylinder(x, y, 2, TIP_REST, 2.2, P, 18), { tone: "hi", lit: true }) + S(k.cylinder(x, y, 1, TIP_REST + 2.2, BEAM_Z + 6 - TIP_REST - 2.2, P, 14), { tone: "hi", crease: "none", lit: true });
  const bush = ([x, y]) => S(k.cylinder(x, y, 2.8, 40, BEAM_Z - 40, P, 20), { tone: "mid" });
  const collar = ([x, y]) => S(k.cylinder(x, y, COLLAR_R, BEAM_TOP, COLLAR_TOP - BEAM_TOP, P, 20, 0.3), { tone: "mid" }) + L(k.ring(x, y, 1.5, COLLAR_TOP, P, 14), { tone: "faint" });
  const upper = ([x, y]) => S(k.cylinder(x, y, 1, COLLAR_TOP - STROKE - 1, BAR_Z - 2 - (COLLAR_TOP - STROKE - 1), P, 14), { tone: "hi", crease: "none", lit: true }) + S(k.cylinder(x, y, 1.8, BAR_Z - 2, 2, P, 16), { tone: "hi", lit: true });
  const clips = [...back, ...front].map(([x, y]) => aboveCollar(x, y)).join("");
  const bar = { x: cx - 58, y: -9, w: 116, d: 18, r: 1.6 };
  const barSvg = [
    ...[-1, 1].map((s) => S(k.cylinder(cx + s * POST_DX, 0, 4, BAR_Z - 1, BAR_H + 2, P, 24, 0.4), { tone: "mid" })),
    S(k.slabOf(bar, BAR_Z, BAR_H, P, 3, 0.6), { tone: "hi", lit: true }),
    D([...back, ...front].map(([x, y]) => at([x, y, BAR_Z + BAR_H])), { size: 0.4, tone: "mid" }),
    ...[-1, 1].map((s) => L(k.ring(cx + s * POST_DX, 0, POST_R + 0.6, BAR_Z + BAR_H + 1, P, 14), { tone: "faint" })),
  ].join("");
  const [dx, dy] = [cx + DIAL_DX, 0];
  const ticks = k.radialTicks(dx, dy, DIAL_R - 1.3, 32, 4, DIAL_TOP, [0.7, 1.4], P);
  return {
    clips,
    svg: [
      `<path class="iso-halo" d="${k.haloOf({ x: cx - 82, y: -15, w: 164, d: 30, r: 3 }, RAIL_TOP, 0.1, P)}" style="filter:blur(4px)"/>`,
      truckAndUpright(cx - RAIL_DX, 30),
      `<g data-gpu-move="low">${back.map(lower).join("")}</g>`,
      back.map(bush).join(""),
      `<g data-gpu-move="low">${front.map(lower).join("")}</g>`,
      front.map(bush).join(""),
      truckAndUpright(cx + RAIL_DX, 30),
      beamOf(cx, 84, 26, [...Array.from({ length: N + 1 }, (_, i) => [cx + col(0) - PITCH / 2 + PITCH * i, 11, BEAM_TOP]), ...[-78, 78].flatMap((d) => [[cx + d, -8, BEAM_TOP], [cx + d, 8, BEAM_TOP]])]),
      back.map(collar).join(""),
      `<g clip-path="url(#cg-collars)"><g data-gpu-move="up">${back.map(upper).join("")}</g></g>`,
      front.map(collar).join(""),
      `<g clip-path="url(#cg-collars)"><g data-gpu-move="up">${front.map(upper).join("")}</g></g>`,
      [-1, 1].map((s) => S(k.cylinder(cx + s * POST_DX, 0, 3.2, BEAM_TOP, 1.5, P, 20), { tone: "mid" })).join(""),
      `<g data-part="posts-low"></g>`,
      `<g data-gpu-move="bar">${barSvg}</g>`,
      `<g data-part="posts-high"></g>`,
      [-1, 1].map((s) => S(k.cylinder(cx + s * POST_DX, 0, 2.6, POST_TOP, 1.6, P, 18, 0.3), { tone: "mid" }) + D([at([cx + s * POST_DX, 0, POST_TOP + 1.6])], { size: 0.42 })).join(""),
      S(k.cylinder(dx, dy, DIAL_R, BEAM_TOP, DIAL_TOP - BEAM_TOP, P, 40, 0.4), { tone: "hi", crease: "lo" }),
      L(k.knurl(dx, dy, DIAL_R, DIAL_TOP - 1.5, DIAL_TOP, 40, P, 0.3), { tone: "lo" }),
      L(k.ring(dx, dy, DIAL_R - 1, DIAL_TOP, P, 40), { tone: "lo" }),
      L(ticks.minor, { tone: "lo" }), L(ticks.major, { tone: "mid" }),
      L(k.ring(dx, dy, 0.8, DIAL_TOP, P, 12), { tone: "mid" }),
      `<path data-part="needle" class="iso-line" data-tone="hi" data-free="start" d="" style="stroke-width:0.8"/>`,
    ].join(""),
  };
}

const gpu = gpuGantry();
const svg = k.figureSvg({
  width: WIDTH,
  height: HEIGHT,
  label:
    "Two machines on one bench race to fill the same 8 by 8 tray of wells with a shaded ball. On the left, the CPU: two big heads, each with its own motor, that move and strike on their own, twice as fast as the right machine. On the right, the GPU: one bar that drives sixteen small plungers, which all strike together. Click to switch between a task of 64 independent pixels, which the GPU wins, and a chain of 64 steps where each needs the one before, which the CPU wins.",
  body: [
    `<defs><clipPath id="cg-collars"><path d="${gpu.clips}"/></clipPath></defs>`,
    base(),
    // CPU station, everything; then the GPU station, which is nearer the viewer.
    labelPlate(CX.cpu, "CPU"),
    tray(CX.cpu, "cpu"),
    rails(CX.cpu, false),
    `<g data-part="cpu-gantry">${cpuGantry()}</g>`,
    rails(CX.cpu, true),
    labelPlate(CX.gpu, "GPU"),
    tray(CX.gpu, "gpu"),
    rails(CX.gpu, false),
    `<g data-part="gpu-gantry">${gpu.svg}</g>`,
    rails(CX.gpu, true),
  ],
});

const CSS = `
.cg-px{fill:var(--anatomy-hi);opacity:0;transition:opacity .3s var(--anatomy-ease,ease)}
@media (prefers-reduced-motion:reduce){.cg-px{transition:none}}
`;

const live = `
const P = ${JSON.stringify(P)};
const N = ${N}, PITCH = ${PITCH}, AT0 = ${AT0}, STROKE = ${STROKE};
const VALUES = ${JSON.stringify(PIXEL_VALUES)};
const T = ${JSON.stringify(T)};
const CX = ${JSON.stringify(CX)}, CPU_REACH = ${CPU_REACH}, CPU_PARK = ${CPU_PARK}, GPU_PARK = ${GPU_PARK}, CPU_PARK_X = ${JSON.stringify(CPU_PARK_X)};
const POST_DX = ${POST_DX}, POST_R = ${POST_R}, POST_TOP = ${POST_TOP}, BEAM_TOP = ${BEAM_TOP}, BAR_Z = ${BAR_Z}, BAR_H = ${BAR_H};
const DIAL = [${CX.gpu + DIAL_DX}, 0], DIAL_R = ${DIAL_R}, DIAL_TOP = ${DIAL_TOP};
const style = document.createElement("style"); style.textContent = ${JSON.stringify(CSS)}; document.head.appendChild(style);
const stage = document.querySelector(".iso-stage");
const svg = stage.querySelector("svg");
const q = (s) => svg.querySelector(s), qa = (s) => [...svg.querySelectorAll(s)];
const cpuGantry = q('[data-part="cpu-gantry"]'), gpuGantry = q('[data-part="gpu-gantry"]');
const heads = [0, 1].map((h) => q('[data-cpu-head="' + h + '"]')), rods = [0, 1].map((h) => q('[data-cpu-rod="' + h + '"]'));
const gpuLow = qa('[data-gpu-move="low"]'), gpuUp = qa('[data-gpu-move="up"]'), gpuBar = q('[data-gpu-move="bar"]');
const postsLow = q('[data-part="posts-low"]'), postsHigh = q('[data-part="posts-high"]'), needle = q('[data-part="needle"]');
const px = { cpu: qa('.cg-px[data-st="cpu"]'), gpu: qa('.cg-px[data-st="gpu"]') };
const readout = document.querySelector("[data-readout]");
const still = matchMedia("(prefers-reduced-motion: reduce)");
const ink = document.body.dataset.theme === "light" ? (v) => 0.06 + (1 - v) * 0.86 : (v) => v;
const ease = (t) => t * t * (3 - 2 * t);
const col = (i) => AT0 + PITCH * i;
const post = (x, z0, z1) => (z1 - z0 > 0.05 ? solidSvg(cylinder(x, 0, POST_R, z0, z1 - z0, P, 16), { tone: "mid", crease: "none" }) : "");
const needleAt = (turn) => { const a = turn * Math.PI * 2; return lineOnTop([DIAL[0] - Math.sin(a) * 1.2, Math.cos(a) * 1.2], [DIAL[0] + Math.sin(a) * (DIAL_R - 1.8), -Math.cos(a) * (DIAL_R - 1.8)], DIAL_TOP + 0.1, P); };

// Each machine runs a list of steps. A step may move the gantry (gy), slide the CPU heads (hx),
// strike (press: which heads, or the whole GPU bar) and fill wells at the bottom of the stroke.
const TASKS = ["independent", "chain"];
function cpuSteps(task) {
  const steps = [];
  for (let j = 0; j < N; j++) {
    steps.push({ d: T.cpuMove, gy: col(j) - CPU_REACH });
    if (task === "independent") {
      // two cores, two halves of the row, at the same time
      for (let i = 0; i < N / 2; i++) {
        steps.push({ d: T.cpuSlide, hx: [col(i), col(i + N / 2)] });
        steps.push({ d: T.cpuStrike, press: [1, 1], fill: [j * N + i, j * N + i + N / 2] });
      }
    } else {
      // each step needs the one before: one core works, the other waits
      for (let i = 0; i < N; i++) {
        steps.push({ d: T.cpuSlide, hx: [col(i), CPU_PARK_X[1]] });
        steps.push({ d: T.cpuStrike, press: [1, 0], fill: [j * N + i] });
      }
    }
  }
  return steps;
}
function gpuSteps(task) {
  const steps = [];
  for (let p = 0; p < N / 2; p++) {
    steps.push({ d: T.gpuMove, gy: (col(2 * p) + col(2 * p + 1)) / 2 });
    const cells = [];
    for (let r = 0; r < 2; r++) for (let i = 0; i < N; i++) cells.push((2 * p + r) * N + i);
    if (task === "independent") steps.push({ d: T.gpuStrike, press: 1, fill: cells });
    else for (const c of cells) steps.push({ d: T.gpuStrike, press: 1, fill: [c] }); // all 16 strike; one result is kept
  }
  return steps;
}
function plan(steps, start) {
  let t = 0, state = { ...start };
  const out = [];
  for (const s of steps) {
    out.push({ ...s, t0: t, from: { ...state } });
    if (s.gy !== undefined) state.gy = s.gy;
    if (s.hx) state.hx = s.hx;
    t += s.d;
  }
  return { steps: out, done: t, end: state };
}
const START = { cpu: { gy: CPU_PARK, hx: CPU_PARK_X }, gpu: { gy: GPU_PARK } };
let task = 0, race, t = 0, frame = 0, last = 0, visible = false, touring = !still.matches, idleTimer = 0;
const shown = { cpu: new Array(N * N).fill(false), gpu: new Array(N * N).fill(false) };
function newRace(which) {
  task = which;
  const name = TASKS[task];
  const cpu = plan(cpuSteps(name), START.cpu), gpu = plan(gpuSteps(name), START.gpu);
  // when both are done, each parks so the trays can be seen
  for (const [m, park] of [[cpu, { gy: CPU_PARK, hx: CPU_PARK_X }], [gpu, { gy: GPU_PARK }]]) {
    const wait = Math.max(cpu.done, gpu.done) - m.done + 0.2;
    m.steps.push({ d: wait, t0: m.done, from: { ...m.end } });
    m.steps.push({ d: T.park, t0: m.done + wait, from: { ...m.end }, ...park });
  }
  for (const m of [cpu, gpu]) {
    m.fillAt = new Array(N * N).fill(Infinity);
    for (const s of m.steps) if (s.fill) for (const c of s.fill) m.fillAt[c] = s.t0 + s.d / 2;
  }
  const end = Math.max(cpu.done, gpu.done) + 0.2 + T.park;
  race = { cpu, gpu, end, hold: end + 3.2 };
  t = 0;
}
function poseOf(m, time) {
  let s = m.steps[m.steps.length - 1];
  for (const step of m.steps) if (time < step.t0 + step.d) { s = step; break; }
  const u = Math.min(1, Math.max(0, (time - s.t0) / s.d));
  const e = ease(u);
  const gy = s.gy !== undefined ? s.from.gy + (s.gy - s.from.gy) * e : s.from.gy;
  const hx = s.hx ? s.hx.map((x, h) => s.from.hx[h] + (x - s.from.hx[h]) * e) : s.from.hx;
  const bump = u < 0.5 ? ease(u / 0.5) : 1 - ease((u - 0.5) / 0.5);
  const press = s.press === undefined ? (s.from.hx ? [0, 0] : 0) : Array.isArray(s.press) ? s.press.map((p) => p * bump) : bump;
  return { gy, hx, press };
}
const strokesBy = (m, time) => m.steps.filter((s) => s.press !== undefined && s.t0 + s.d / 2 <= time).length;
const countBy = (m, time) => m.fillAt.filter((f) => f <= time).length;
function paint(station, m, time) {
  for (let c = 0; c < N * N; c++) {
    const on = m.fillAt[c] <= time;
    if (on !== shown[station][c]) { shown[station][c] = on; px[station][c].style.opacity = on ? ink(VALUES[c]).toFixed(3) : "0"; }
  }
}
function draw() {
  const cpu = poseOf(race.cpu, t), gpu = poseOf(race.gpu, t);
  cpuGantry.setAttribute("transform", translateAlong(P, [0, cpu.gy, 0]));
  for (let h = 0; h < 2; h++) {
    heads[h].setAttribute("transform", translateAlong(P, [cpu.hx[h], 0, 0]));
    rods[h].setAttribute("transform", translateAlong(P, [0, 0, -cpu.press[h] * STROKE]));
  }
  gpuGantry.setAttribute("transform", translateAlong(P, [0, gpu.gy, 0]));
  const down = translateAlong(P, [0, 0, -gpu.press * STROKE]);
  for (const g of [...gpuLow, ...gpuUp, gpuBar]) g.setAttribute("transform", down);
  const d = gpu.press * STROKE;
  postsLow.innerHTML = [-1, 1].map((s) => post(CX.gpu + s * POST_DX, BEAM_TOP + 1.5, BAR_Z - 1 - d)).join("");
  postsHigh.innerHTML = [-1, 1].map((s) => post(CX.gpu + s * POST_DX, BAR_Z + BAR_H + 1 - d, POST_TOP)).join("");
  needle.setAttribute("d", needleAt(strokesBy(race.gpu, t) / N));
  paint("cpu", race.cpu, t);
  paint("gpu", race.gpu, t);
  const fmt = (m) => { const n = countBy(m, t); return n === N * N ? m.done.toFixed(1) + " s" : n + "/64"; };
  const text = (task === 0 ? "Pixels" : "Chain") + " · CPU " + fmt(race.cpu) + " · GPU " + fmt(race.gpu);
  if (readout.textContent !== text) readout.textContent = text;
  stage.setAttribute("aria-valuetext", text);
}
function tick(now) {
  const dt = last ? Math.min((now - last) / 1000, 1 / 30) : 1 / 60;
  last = now;
  t += dt;
  if (t >= race.hold) {
    if (touring) newRace((task + 1) % TASKS.length);
    else t = race.end;
  }
  draw();
  frame = visible && (touring || t < race.end) ? requestAnimationFrame(tick) : 0;
}
const run = () => { if (!frame && visible) { last = 0; frame = requestAnimationFrame(tick); } };
function choose(which) {
  newRace(which);
  touring = false;
  clearTimeout(idleTimer);
  idleTimer = setTimeout(() => { if (!still.matches) { touring = true; run(); } }, 9000);
  if (still.matches) t = race.end;
  draw();
  run();
}
new IntersectionObserver((entries) => { visible = entries[entries.length - 1].isIntersecting; if (visible) run(); }, { rootMargin: "120px 0px" }).observe(stage);
stage.addEventListener("click", () => choose((task + 1) % TASKS.length));
stage.addEventListener("keydown", (event) => {
  if (event.key === "1") choose(0);
  else if (event.key === "2") choose(1);
  else if (event.key === " " || event.key === "Enter") choose((task + 1) % TASKS.length);
  else if (event.key === "r") choose(task);
  else return;
  event.preventDefault();
});
newRace(0);
if (still.matches) t = race.end;
draw();
`;

const body = k.plateHtml({
  fig: "Fig 2",
  title: "CPU vs GPU",
  hint: "Tap to switch task",
  readout: "Pixels · CPU 0/64 · GPU 0/64",
  keys: [
    { mark: "lit", label: "Plungers: CPU 2 big ones, fast; GPU 16 small ones, half as fast, struck together" },
    { mark: "raised", label: "Two identical 8 × 8 trays, the same ball to draw" },
    { mark: "flat", label: "Dial: GPU strokes, one turn per 8" },
  ],
  caption:
    "Left, a CPU: two big heads, two cores, each with its own motor that moves and strikes on its own, and twice as fast. Right, a GPU: one bar drives sixteen small plungers, sixteen lanes that strike together. For 64 independent pixels the GPU finishes in about a third of the CPU's time. For a chain of 64 steps, where each needs the result of the one before, only one worker can act at a time: one CPU core does it all, every GPU stroke keeps one result out of sixteen, and the CPU's faster stroke wins by about two times. Real chips stretch the same trade much further: a desktop CPU has 8 to 24 fast cores, a large GPU over 16,000 slower lanes. Times are the model's own.",
  body: `<div class="iso-stage" tabindex="0" role="group" aria-label="CPU and GPU race: press 1 for independent pixels, 2 for a chain of steps, R to restart">${svg}</div>`,
});

const file = theme === "light" ? "cpu-vs-gpu-light.html" : "cpu-vs-gpu.html";
writeFileSync(join(HERE, file), k.pageHtml({ title: "CPU vs GPU", theme, body, script: kitScript() + live }));
console.log("wrote", file);
