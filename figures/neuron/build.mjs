// Fig 3 · How a neuron fires, drawn as a bench instrument.
// Three input plungers (synapses on the dendrites) each send a pulse along a
// floor channel to the soma. The pulses push a slider up a height gauge whose
// scale is the membrane potential in mV. If the slider reaches the threshold
// (−55 mV) its arm closes the contact on the axon hillock: the neuron fires,
// the slider shoots to +40 mV and falls back past rest (−80 mV), and a lit bead
// runs down the axon, jumping from gap to gap (nodes of Ranvier) between the
// myelin sleeves. At the terminal it releases neurotransmitter beads across the
// synaptic cleft onto the receptors of the next cell.
// Build: node build.mjs [--light]
import { writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import * as k from "../../.claude/skills/anatomy/kit/iso-kit.mjs";
import { kitScript } from "../../.claude/skills/anatomy/scripts/inline-kit.mjs";

const HERE = dirname(fileURLToPath(import.meta.url));
const theme = process.argv.includes("--light") ? "light" : "dark";
const WIDTH = 640;
const HEIGHT = 340;

// ---- The model (true values; time is slowed so 1 ms of real time takes about 0.4 s) ----
const M = {
  rest: -70, threshold: -55, peak: 40, undershoot: -80,
  step: 7,          // one input, mV (scaled up: a real synapse adds about 0.5–1 mV, and hundreds are summed)
  leak: 1.3,        // s, how fast the potential drifts back to rest
  rise: 0.22, fall: 0.38, recover: 1.1, refractory: 0.9, // s, shape of the spike on screen
  travel: 1.5,      // s, from the hillock to the terminal
  release: 0.7,     // s, beads crossing the cleft
  dendrite: 0.55,   // s, a pulse running along a floor channel
};
const zOf = (v) => 14 + (v + 90) * 0.6; // mV to world height on the gauge
const THR_Z = zOf(M.threshold);

// ---- World layout ----
const PLATE = { x: -204, y: -58, w: 408, d: 116, r: 10 };
const PLATE_H = 10, FOOT_H = 5;
const STATIONS = [
  { y: -34, sign: 1 },
  { y: 0, sign: 1 },
  { y: 34, sign: -1 },
];
const SX = -166;
const CAP_REST = 44, PRESS = 7, COLLAR_TOP = 31;
const SOMA = { x: -116, y: -26, w: 66, d: 52, r: 4 };
const SOMA_H = 8;
const BEAM = { x: -96, y: -6, w: 12, d: 12, r: 1 };
const BEAM_TOP = 104;
const SLIDER = { x: -101, y: 6, w: 22, d: 8, r: 1.4 };
const SLIDER_H = 8;
const ARM = { x: -79, y: 8, w: 19.5, d: 4, r: 1 };
const HILL = [-60, 0];
const HILL_BLOCK = { x: -64, y: -4.5, w: 8, d: 9, r: 1.2 };
const ROD_FROM = -56, ROD_TO = 150;
const SLEEVES = [-46, -8, 30, 68, 106];
const SLEEVE_L = 30;
const NODES = [-51, -12, 26, 64, 102, 140];
const BOUTON = [160, 0];
const BOUTON_R = 10, BOUTON_Z = 22, BOUTON_TOP = 46;
const PAD = { x: 178, y: -18, w: 20, d: 36, r: 3 };
const PAD_TOP = 30;
const RECEPTORS = [[188, -10], [188, 0], [188, 10]];

const P = k.fitProjection(
  [...k.boxCorners(PLATE, -PLATE_H - FOOT_H, 0), [BEAM.x, BEAM.y, BEAM_TOP + 4], [SX, -34, CAP_REST + 6]],
  WIDTH, HEIGHT, { pad: 12, azimuth: 58 },
);
const at = (p) => k.iso(p, P);
const S = (paths, style) => k.solidSvg(paths, style);
const L = (d, style) => k.lineSvg(d, style);
const D = (points, style) => k.dotsSvg(points, style);
const seg3 = (a, b) => k.segment(a, b, P);
const VIEW = k.towardViewer(P);

// A vertical helix (a coil spring standing up), split into the half behind the rod and the half in front.
function helix(cx, cy, r, z0, z1, turns) {
  const n = Math.round(turns * 24);
  const back = [], front = [];
  let run = [], side = null;
  for (let i = 0; i <= n; i++) {
    const a = (i / n) * turns * Math.PI * 2;
    const p = at([cx + r * Math.cos(a), cy + r * Math.sin(a), z0 + (z1 - z0) * (i / n)]);
    const f = Math.cos(a) * VIEW[0] + Math.sin(a) * VIEW[1] > 0;
    if (side !== null && f !== side) { (side ? front : back).push(run); run = [run[run.length - 1]]; }
    run.push(p); side = f;
  }
  (side ? front : back).push(run);
  const d = (runs) => runs.filter((r2) => r2.length > 1).map((r2) => k.pathOf(r2)).join("");
  return { back: d(back), front: d(front) };
}

function plate() {
  const out = [`<path class="iso-halo" d="${k.haloOf(PLATE, -PLATE_H - FOOT_H, PLATE_H, P)}"/>`];
  const feet = k.corners(PLATE, 24).sort((a, b) => k.depthOf([...a, 0], P) - k.depthOf([...b, 0], P));
  for (const [x, y] of feet) {
    out.push(S(k.cylinder(x, y, 7, -PLATE_H - FOOT_H, 1.6, P, 28), { tone: "lo" }));
    out.push(S(k.cylinder(x, y, 5.4, -PLATE_H - FOOT_H + 1.6, FOOT_H - 1.6, P, 28), { tone: "mid" }));
  }
  out.push(S(k.slabOf(PLATE, -PLATE_H, PLATE_H, P, 8, 1.6), { tone: "mid" }));
  out.push(L(k.planOutline(k.insetPlan(PLATE, 5), 0, P), { tone: "lo" }));
  const screws = k.corners(PLATE, 10);
  out.push(L(screws.map(([x, y]) => k.ring(x, y, 2.2, 0, P, 16)).join(""), { tone: "lo" }));
  out.push(D(screws.map(([x, y]) => at([x, y, 0])), { size: 0.5 }));
  // ruler strip along the front edge: the axon's length
  const strip = { x: -40, y: PLATE.y + PLATE.d - 13, w: 196, d: 6, r: 1 };
  out.push(S(k.slabOf(strip, 0, 0.6, P, 3), { tone: "lo", crease: "none" }));
  const ticks = k.topTicks(strip.x + 4, strip.x + strip.w - 4, 4, 5, strip.y + 0.8, 0.6, [1.8, 3.4], P);
  out.push(L(ticks.minor, { tone: "lo" }), L(ticks.major, { tone: "mid" }));
  out.push(D([at([strip.x + 2, strip.y + 3, 0.6]), at([strip.x + strip.w - 2, strip.y + 3, 0.6])], { size: 0.45 }));
  // label plate with three rule lines (printed text)
  const label = { x: -196, y: 30, w: 22, d: 20, r: 1.5 };
  out.push(S(k.slabOf(label, 0, 0.8, P, 3), { tone: "lo", crease: "none" }));
  for (let i = 0; i < 3; i++) out.push(L(k.lineOnTop([label.x + 4, label.y + 5 + i * 5], [label.x + label.w - 4 - i * 3, label.y + 5 + i * 5], 0.8, P), { tone: "faint", free: true }));
  out.push(D([at([label.x + 2, label.y + 2, 0.8]), at([label.x + label.w - 2, label.y + label.d - 2, 0.8])], { size: 0.4 }));
  return out.join("");
}

// floor channels from each station to the soma: the dendrites
const CHANNEL = STATIONS.map(({ y }) => [[SX + 9, y, 0.3], [SX + 30, y, 0.3], [SOMA.x - 14, y * 0.45, 0.3], [SOMA.x, y * 0.45, 0.3]]);
function channels() {
  return CHANNEL.map((pts) => k.wireSvg(at(pts[0]), at(pts[pts.length - 1]), { via: pts.slice(1, -1).map(at), tone: "lo", size: 1.1 })).join("");
}

function stationBase(st) {
  const out = [];
  out.push(S(k.cylinder(SX, st.y, 9, 0, 3, P, 32, 0.5), { tone: "mid" }));
  out.push(L(k.ring(SX, st.y, 7, 3, P, 32), { tone: "faint" }));
  out.push(D([[SX - 6, st.y], [SX + 6, st.y], [SX, st.y - 6]].map(([x, y]) => at([x, y, 3])), { size: 0.4 }));
  out.push(k.faceTextSvg(k.topMatrix([SX + 4.2, st.y + 4.5], 3, P, "x"), st.sign > 0 ? "+" : "−", { size: 8, tone: "hi", anchor: "middle" }));
  out.push(S(k.cylinder(SX, st.y, 3, 3, COLLAR_TOP - 3 - 3, P, 24), { tone: "mid", crease: "none" }));
  out.push(L(k.sideArc(SX, st.y, 3, 14, P, 12), { tone: "faint" }));
  out.push(S(k.cylinder(SX, st.y, 4.6, COLLAR_TOP - 3, 3, P, 28, 0.4), { tone: "mid" }));
  return out.join("");
}
function stationTop(i, press) {
  const st = STATIONS[i];
  const cap = CAP_REST - press;
  const coil = helix(SX, st.y, 3.4, COLLAR_TOP, cap, 5);
  let s = L(coil.back, { tone: "lo" });
  s += S(k.cylinder(SX, st.y, 1.2, COLLAR_TOP, cap - COLLAR_TOP, P, 14), { tone: "hi", crease: "none" });
  s += L(coil.front, { tone: "mid" });
  s += S(k.cylinder(SX, st.y, 5.4, cap, 4, P, 32, 0.6), { tone: "hi", crease: "lo" });
  s += L(k.knurl(SX, st.y, 5.4, cap + 0.6, cap + 3.4, 40, P, 0.3), { tone: "lo" });
  s += D([at([SX, st.y, cap + 4])], { size: 0.6, tone: "mid" });
  return s;
}

function soma() {
  const out = [];
  out.push(`<path class="iso-halo" d="${k.haloOf(k.insetPlan(SOMA, 2), 0, 0.2, P)}" style="filter:blur(3px)"/>`);
  out.push(S(k.slabOf(SOMA, 0, SOMA_H, P, 4, 0.8), { tone: "mid" }));
  out.push(L(k.planOutline(k.insetPlan(SOMA, 3.5), SOMA_H, P, 4), { tone: "faint" }));
  out.push(D(k.corners(SOMA, 5).map(([x, y]) => at([x, y, SOMA_H])), { size: 0.45 }));
  // the gauge beam
  out.push(S(k.slabOf({ ...BEAM, x: BEAM.x - 3, y: BEAM.y - 3, w: BEAM.w + 6, d: BEAM.d + 6, r: 2 }, SOMA_H, 4, P, 3, 0.5), { tone: "mid" }));
  out.push(S(k.slabOf(BEAM, SOMA_H + 4, BEAM_TOP - SOMA_H - 4, P, 3, 0.4), { tone: "mid" }));
  out.push(S(k.slabOf({ ...BEAM, x: BEAM.x - 1.5, y: BEAM.y - 1.5, w: BEAM.w + 3, d: BEAM.d + 3, r: 1.5 }, BEAM_TOP, 3, P, 3, 0.4), { tone: "mid" }));
  out.push(D([at([BEAM.x + 6, 0, BEAM_TOP + 3])], { size: 0.5 }));
  // scale on the +x face: a tick every 5 mV, major every 10, from −90 to +40
  const fx = BEAM.x + BEAM.w;
  const minor = [], major = [];
  for (let v = -90; v <= 40; v += 5) {
    const z = zOf(v), big = v % 10 === 0;
    (big ? major : minor).push(seg3([fx, BEAM.y + BEAM.d - 1.2, z], [fx, BEAM.y + BEAM.d - 1.2 - (big ? 5 : 3), z]));
  }
  const spine = BEAM.y + BEAM.d - 1.2;
  out.push(L(seg3([fx, spine, SOMA_H + 4], [fx, spine, BEAM_TOP]), { tone: "lo" }));
  out.push(L(minor.join(""), { tone: "lo" }), L(major.join(""), { tone: "mid" }));
  out.push(L(seg3([fx, BEAM.y, zOf(M.rest)], [fx, BEAM.y + BEAM.d, zOf(M.rest)]), { tone: "mid" }));
  out.push(L(seg3([fx, BEAM.y, THR_Z], [fx, BEAM.y + BEAM.d, THR_Z]), { tone: "hi" }));
  out.push(k.faceTextSvg(k.sideMatrix([fx, BEAM.y + 1.5], THR_Z + 1.2, P, "right"), "−55", { size: 3, tone: "hi" }));
  out.push(k.faceTextSvg(k.sideMatrix([fx, BEAM.y + 1.5], zOf(M.rest) + 1.2, P, "right"), "−70", { size: 3, tone: "mid" }));
  out.push(k.faceTextSvg(k.sideMatrix([fx, BEAM.y + 1.5], zOf(0) + 1.2, P, "right"), "0", { size: 3, tone: "mid" }));
  out.push(k.faceTextSvg(k.sideMatrix([fx, BEAM.y + 1.5], zOf(40) + 1.2, P, "right"), "+40", { size: 3, tone: "mid" }));
  out.push(k.faceTextSvg(k.sideMatrix([fx, BEAM.y + 1.5], BEAM_TOP - 3, P, "right"), "mV", { size: 3, tone: "lo" }));
  return out.join("");
}

function sliderBody() {
  const z = zOf(M.rest);
  let s = `<path class="iso-halo" d="${k.haloOf(k.insetPlan(SLIDER, 1), z - 1, 0.1, P)}" style="filter:blur(3px)"/>`;
  s += S(k.slabOf(SLIDER, z, SLIDER_H, P, 3, 0.6), { tone: "hi", lit: true });
  s += L(k.planOutline(k.insetPlan(SLIDER, 1.6), z + SLIDER_H, P, 3), { tone: "faint" });
  s += D([at([SLIDER.x + 3, SLIDER.y + 4, z + SLIDER_H]), at([SLIDER.x + SLIDER.w - 3, SLIDER.y + 4, z + SLIDER_H])], { size: 0.45 });
  // thumb screw on the front face
  s += S(k.cylinder(SLIDER.x + 6, SLIDER.y + SLIDER.d + 2, 2.4, z + 1.2, 5.4, P, 20), { tone: "mid" });
  s += L(k.knurl(SLIDER.x + 6, SLIDER.y + SLIDER.d + 2, 2.4, z + 1.2, z + 6.6, 18, P, 0.2), { tone: "lo" });
  return s;
}
function sliderArm() {
  const z = zOf(M.rest) + 2.5;
  let s = S(k.slabOf(ARM, z, 3, P, 3, 0.3), { tone: "hi", lit: true });
  s += D([at([ARM.x + 3, ARM.y + 2, z + 3])], { size: 0.4 });
  // contact pin at the tip
  s += S(k.cylinder(ARM.x + ARM.w - 1.6, ARM.y + 1.2, 1.1, z + 3, 1.6, P, 14), { tone: "hi", lit: true });
  return s;
}

function hillock() {
  const [x, y] = HILL;
  let s = S(k.cylinder(x, y, 4, SOMA_H, 1.4, P, 24), { tone: "mid" });
  s += S(k.cylinder(x, y, 2, SOMA_H + 1.4, THR_Z - 3 - SOMA_H - 1.4, P, 20), { tone: "mid", crease: "none" });
  s += S(k.slabOf(HILL_BLOCK, THR_Z - 3, 6, P, 3, 0.4), { tone: "mid" });
  s += D([at([HILL_BLOCK.x + 2, HILL_BLOCK.y + 2, THR_Z + 3])], { size: 0.4 });
  return s;
}
// the contact leaf on the hillock's front face, which the arm's pin closes; drawn twice, rest and lit
const LEAF = { x: -61.4, y: 4.5, w: 2.8, d: 3.5, r: 0.6 };
const leaf = (lit) => S(k.slabOf(LEAF, THR_Z - 1, 2, P, 2), { tone: lit ? "hi" : "mid", lit });

function axonBack() {
  const out = [];
  for (const x of [-27, 47, 121]) {
    out.push(S(k.cylinder(x, 0, 4.5, 0, 1.4, P, 24), { tone: "lo" }));
    out.push(S(k.cylinder(x, 0, 1.8, 1.4, 30 - 1.4, P, 18), { tone: "mid", crease: "none" }));
    out.push(D([at([x + 3, 0, 1.4]), at([x - 3, 0, 1.4])], { size: 0.35 }));
  }
  return out.join("");
}
function rodPiece(x0, x1) {
  return S(k.slabOf({ x: x0, y: -1.6, w: x1 - x0, d: 3.2, r: 0.8 }, THR_Z - 1.5, 3, P, 2), { tone: "mid", crease: "none" });
}
function sleeve(x) {
  const plan = { x, y: -5.5, w: SLEEVE_L, d: 11, r: 5 };
  let s = S(k.slabOf(plan, THR_Z - 5.5, 11, P, 8, 1.4), { tone: "hi", crease: "lo" });
  s += L(k.planOutline(k.insetPlan(plan, 2.6), THR_Z + 5.5, P, 8), { tone: "faint" });
  return s;
}
function axon() {
  const out = [];
  let x = ROD_FROM;
  for (const sx of SLEEVES) { out.push(rodPiece(x, sx + 2)); out.push(sleeve(sx)); x = sx + SLEEVE_L - 2; }
  out.push(rodPiece(x, ROD_TO));
  return out.join("");
}
function terminal() {
  const [x, y] = BOUTON;
  let s = `<path class="iso-halo" d="${k.haloOf({ x: x - 10, y: y - 10, w: 20, d: 20, r: 10 }, 0, 0.2, P)}" style="filter:blur(3px)"/>`;
  s += S(k.cylinder(x, y, 6, 0, 2, P, 28), { tone: "lo" });
  s += S(k.cylinder(x, y, 2.4, 2, BOUTON_Z - 2, P, 18), { tone: "mid", crease: "none" });
  s += S(k.cylinder(x, y, BOUTON_R, BOUTON_Z, BOUTON_TOP - BOUTON_Z, P, 40, 1), { tone: "mid" });
  s += L(k.sideArc(x, y, BOUTON_R, BOUTON_Z + 8, P, 30), { tone: "faint" });
  s += L(k.ring(x, y, BOUTON_R - 2, BOUTON_TOP, P, 40), { tone: "lo" });
  return s;
}
// vesicles resting on the bouton's top face
const VES = Array.from({ length: 7 }, (_, i) => { const a = i / 7 * Math.PI * 2 + 0.3, r = i % 2 ? 4.5 : 2.6; return [BOUTON[0] + Math.cos(a) * r, BOUTON[1] + Math.sin(a) * r, BOUTON_TOP]; });
function pad() {
  let s = `<path class="iso-halo" d="${k.haloOf(PAD, 0, 0.2, P)}" style="filter:blur(3px)"/>`;
  s += S(k.slabOf(PAD, 0, PAD_TOP, P, 4, 0.8), { tone: "mid" });
  s += L(k.planOutline(k.insetPlan(PAD, 3), PAD_TOP, P, 4), { tone: "faint" });
  s += D(k.corners(PAD, 3.5).map(([x, y]) => at([x, y, PAD_TOP])), { size: 0.4 });
  const top = k.insetPlan(PAD, 5);
  s += S(k.slabOf(top, PAD_TOP, 0.8, P, 3), { tone: "lo", crease: "none" });
  return s;
}
const receptor = (lit) => RECEPTORS.map(([x, y]) => S(k.cylinder(x, y, 2.4, PAD_TOP + 0.8, 3.4, P, 18, 0.3), { tone: "hi", lit })).join("");

// ---- assemble, back to front ----
const stationOrder = [0, 1, 2];
const svg = k.figureSvg({
  width: WIDTH, height: HEIGHT,
  label: "תא עצב כמכשיר: שלושה בוכנות קלט שולחות פולסים לגוף התא, שמרימים מחוון על סרגל מתח. בסף של מינוס 55 מיליוולט המחוון סוגר מגע, ואור קופץ לאורך האקסון בין שרוולי המיאלין, ומשחרר כדורים אל התא הבא.",
  body: [
    plate(),
    channels(),
    `<g data-part="pulses"></g>`,
    ...stationOrder.map((i) => stationBase(STATIONS[i]) + `<g data-part="station" data-i="${i}">${stationTop(i, 0)}</g>`),
    soma(),
    `<g data-part="slider">${sliderBody()}</g>`,
    hillock(),
    `<g data-part="leaf">${leaf(false)}</g><g data-part="leaf-lit" opacity="0">${leaf(true)}</g>`,
    `<g data-part="arm">${sliderArm()}</g>`,
    axonBack(),
    axon(),
    `<g data-part="nodes"></g>`,
    terminal(),
    `<g data-part="vesicles"></g>`,
    pad(),
    `<g data-part="receptors">${receptor(false)}</g><g data-part="receptors-lit" opacity="0">${receptor(true)}</g>`,
    `<g data-part="bead"></g>`,
  ],
});

const live = `
const P = ${JSON.stringify(P)};
const M = ${JSON.stringify(M)};
const STATIONS = ${JSON.stringify(STATIONS)};
const SX = ${SX}, CAP_REST = ${CAP_REST}, COLLAR_TOP = ${COLLAR_TOP}, PRESS = ${PRESS};
const CHANNEL = ${JSON.stringify(CHANNEL)};
const NODES = ${JSON.stringify(NODES)}, THR_Z = ${THR_Z};
const VES = ${JSON.stringify(VES)}, PAD_TOP = ${PAD_TOP}, RECEPTORS = ${JSON.stringify(RECEPTORS)};
const VIEW = towardViewer(P);
const zOf = (v) => 14 + (v + 90) * 0.6;
const at = (p) => iso(p, P);
${helix.toString().replace(/k\./g, "")}
${stationTop.toString().replace(/k\./g, "").replace(/\bS\(/g, "solidSvg(").replace(/\bL\(/g, "lineSvg(").replace(/\bD\(/g, "dotsSvg(")}
const stage = document.querySelector(".iso-stage");
const svg = stage.querySelector("svg");
const $ = (s) => svg.querySelector(s);
const slider = $('[data-part="slider"]'), arm = $('[data-part="arm"]');
const leafLit = $('[data-part="leaf-lit"]'), recLit = $('[data-part="receptors-lit"]');
const pulsesG = $('[data-part="pulses"]'), nodesG = $('[data-part="nodes"]'), vesG = $('[data-part="vesicles"]'), beadG = $('[data-part="bead"]');
const stationsG = [...svg.querySelectorAll('[data-part="station"]')];
const readout = document.querySelector("[data-readout]");
const still = matchMedia("(prefers-reduced-motion: reduce)");
const ease = (x) => x * x * (3 - 2 * x);
const clamp = (x, a, b) => Math.min(b, Math.max(a, x));
const along = (pts, u) => { const p = pts.map(at); let L = 0; const s = []; for (let i = 1; i < p.length; i++) { const d = Math.hypot(p[i][0] - p[i-1][0], p[i][1] - p[i-1][1]); s.push(d); L += d; } let r = u * L; for (let i = 0; i < s.length; i++) { if (r <= s[i]) { const f = r / s[i]; return [p[i][0] + (p[i+1][0] - p[i][0]) * f, p[i][1] + (p[i+1][1] - p[i][1]) * f]; } r -= s[i]; } return p[p.length - 1]; };

let V = M.rest, spikeT = -1, spikeFrom = M.threshold, fired = 0;
let pulses = [], press = [0, 0, 0], beads = [], releases = [];
let clock = 0, tourAt = 0, touring = !still.matches, idle = 0, frame = 0, last = 0, visible = false, nextE = 0;
const TOUR = [[0.0, 0], [0.7, 1], [2.6, 0], [3.1, 1], [3.6, 0], [7.4, 0], [7.9, 2], [8.4, 1], [8.9, 0], [9.4, 1], [13.5, -1]];
let tourIx = 0;

function input(i) {
  press[i] = 1;
  pulses.push({ i, t: 0 });
}
function inRefractory() { return spikeT >= 0 && spikeT < M.refractory; }
function step(dt) {
  for (let i = 0; i < 3; i++) press[i] = Math.max(0, press[i] - dt / 0.35);
  for (const p of pulses) p.t += dt / M.dendrite;
  for (const p of pulses.filter((p) => p.t >= 1)) { if (!(spikeT >= 0 && spikeT < M.rise + M.fall)) V += STATIONS[p.i].sign * M.step; }
  pulses = pulses.filter((p) => p.t < 1);
  if (spikeT >= 0) {
    spikeT += dt;
    const a = M.rise, b = a + M.fall, c = b + M.recover;
    if (spikeT < a) V = spikeFrom + (M.peak - spikeFrom) * ease(spikeT / a);
    else if (spikeT < b) V = M.peak + (M.undershoot - M.peak) * ease((spikeT - a) / M.fall);
    else if (spikeT < c && V < M.rest - 0.05) V = M.rest + (V - M.rest) * Math.exp(-dt / (M.recover / 3));
    else if (spikeT >= c) spikeT = -1;
    if (spikeT >= b) V += (M.rest - V) * (1 - Math.exp(-dt / M.leak)) * 0.5;
  } else {
    V += (M.rest - V) * (1 - Math.exp(-dt / M.leak));
    if (V >= M.threshold) { spikeT = 0; spikeFrom = V; fired++; beads.push({ t: 0 }); }
  }
  if (spikeT >= 0 && spikeT < M.rise + M.fall) {} else if (inRefractory()) {}
  for (const b of beads) b.t += dt / M.travel;
  for (const b of beads.filter((b) => b.t >= 1)) releases.push({ t: 0 });
  beads = beads.filter((b) => b.t < 1);
  for (const r of releases) r.t += dt / M.release;
  releases = releases.filter((r) => r.t < 1.6);
}
function nodeAt(u) {
  // the bead waits at each node and jumps to the next one: saltatory conduction
  const n = NODES.length - 1, f = u * n, i = Math.min(n - 1, Math.floor(f)), g = f - i;
  const hop = clamp((g - 0.35) / 0.65, 0, 1), e = ease(hop);
  const x = NODES[i] + (NODES[i + 1] - NODES[i]) * e;
  const z = THR_Z + 8 + Math.sin(e * Math.PI) * 9;
  return { x, z, i: hop > 0.5 ? i + 1 : i, glow: 1 - Math.sin(e * Math.PI) * 0.4 };
}
function draw() {
  const dz = zOf(V) - zOf(M.rest);
  const tr = translateAlong(P, [0, 0, dz]);
  slider.setAttribute("transform", tr); arm.setAttribute("transform", tr);
  const touching = Math.abs(zOf(V) + 2.5 + 3 + 0.8 - THR_Z) < 2.2 || (spikeT >= 0 && spikeT < 0.12);
  leafLit.setAttribute("opacity", touching ? "1" : "0");
  stationsG.forEach((g, i) => { const p = ease(Math.min(1, press[i] * 2)) * PRESS; const key = p.toFixed(1); if (g.dataset.p !== key) { g.dataset.p = key; g.innerHTML = stationTop(i, p); } });
  pulsesG.innerHTML = pulses.map((p) => { const [x, y] = along(CHANNEL[p.i], ease(p.t)); return '<circle class="nv-glow" cx="' + x.toFixed(1) + '" cy="' + y.toFixed(1) + '" r="4.2"/><circle class="nv-dot" cx="' + x.toFixed(1) + '" cy="' + y.toFixed(1) + '" r="1.9"/>'; }).join("");
  let bead = "", nodes = "";
  for (const b of beads) {
    const n = nodeAt(b.t);
    const [x, y] = at([n.x, 0, n.z]);
    bead += '<circle class="nv-glow" cx="' + x.toFixed(1) + '" cy="' + y.toFixed(1) + '" r="' + (6 * n.glow).toFixed(1) + '"/><circle class="nv-dot" cx="' + x.toFixed(1) + '" cy="' + y.toFixed(1) + '" r="2.6"/>';
    const [nx, ny] = at([NODES[n.i], 0, THR_Z]);
    nodes += '<circle class="nv-glow" cx="' + nx.toFixed(1) + '" cy="' + ny.toFixed(1) + '" r="5"/>';
  }
  let ves = "", rec = 0;
  for (const r of releases) {
    VES.forEach((v, j) => {
      const u = clamp(r.t * 1.25 - j * 0.04, 0, 1); if (u <= 0 || u >= 1) return;
      const tgt = RECEPTORS[j % 3];
      const p = [v[0] + (tgt[0] - v[0]) * u, v[1] + (tgt[1] - v[1]) * u, v[2] + (PAD_TOP + 4.2 - v[2]) * u + Math.sin(u * Math.PI) * 8];
      const [x, y] = at(p); ves += '<circle class="nv-dot" cx="' + x.toFixed(1) + '" cy="' + y.toFixed(1) + '" r="1.5"/>';
    });
    rec = Math.max(rec, clamp((r.t - 0.65) / 0.15, 0, 1) * clamp((1.6 - r.t) / 0.6, 0, 1));
  }
  const resting = releases.length === 0;
  vesG.innerHTML = (resting ? VES : VES.map((v) => v)).map((v) => { const [x, y] = at(v); return '<circle class="nv-ves" cx="' + x.toFixed(1) + '" cy="' + y.toFixed(1) + '" r="1.5" opacity="' + (resting ? 1 : 0.35) + '"/>'; }).join("") + ves;
  beadG.innerHTML = bead; nodesG.innerHTML = nodes;
  recLit.setAttribute("opacity", rec.toFixed(2));
  const mv = Math.round(V);
  const state = spikeT >= 0 && spikeT < M.rise + M.fall ? "ירייה" : spikeT >= 0 ? "התאוששות" : V >= M.rest + 1 ? "מתקרב לסף" : V <= M.rest - 1 ? "מעוכב" : "מנוחה";
  const text = "\\u2066" + (mv > 0 ? "+" : mv < 0 ? "\\u2212" : "") + Math.abs(mv) + " mV\\u2069 · " + state + " · יריות: " + fired;
  if (readout.textContent !== text) readout.textContent = text;
  stage.setAttribute("aria-valuenow", String(mv));
  stage.setAttribute("aria-valuetext", text);
}
function tick(now) {
  const dt = last ? Math.min((now - last) / 1000, 1 / 30) : 1 / 60;
  last = now;
  if (touring) {
    clock += dt;
    while (tourIx < TOUR.length && clock >= TOUR[tourIx][0]) { const i = TOUR[tourIx][1]; if (i >= 0) input(i); else { clock = 0; tourIx = -1; } tourIx++; }
  }
  step(dt);
  draw();
  const busy = touring || pulses.length || beads.length || releases.length || spikeT >= 0 || Math.abs(V - M.rest) > 0.05 || press.some((p) => p > 0);
  frame = visible && busy ? requestAnimationFrame(tick) : 0;
}
const run = () => { if (!frame && visible) { last = 0; frame = requestAnimationFrame(tick); } };
const user = (i) => {
  touring = false; clearTimeout(idle);
  idle = setTimeout(() => { if (!still.matches) { touring = true; clock = 0; tourIx = 0; run(); } }, 6000);
  input(i); run();
};
new IntersectionObserver((e) => { visible = e[e.length - 1].isIntersecting; if (visible) run(); }, { rootMargin: "120px 0px" }).observe(stage);
stage.addEventListener("click", () => { user(nextE); nextE = 1 - nextE; });
stage.addEventListener("keydown", (e) => {
  if (e.key === "ArrowUp" || e.key === "+" || e.key === " " || e.key === "Enter") { e.preventDefault(); user(nextE); nextE = 1 - nextE; }
  if (e.key === "ArrowDown" || e.key === "-") { e.preventDefault(); user(2); }
});
document.querySelectorAll("[data-in]").forEach((b) => b.addEventListener("click", (e) => { e.stopPropagation(); if (b.dataset.in === "i") user(2); else { user(nextE); nextE = 1 - nextE; } }));
if (still.matches) { V = -61; }
draw();
`;

const EXTRA_CSS = `<style>
.nv-glow{fill:var(--anatomy-strong);opacity:.22}
.nv-dot{fill:var(--anatomy-strong)}
.nv-ves{fill:var(--anatomy-text)}
.nv-btns{display:flex;gap:8px;justify-content:center;padding:0 0 14px}
.nv-btns button{font:inherit;font-size:13px;color:var(--anatomy-strong);background:transparent;border:1px solid var(--anatomy-muted);border-radius:999px;padding:6px 14px;cursor:pointer}
.nv-btns button:hover{border-color:var(--anatomy-strong)}
.nv-btns button:focus-visible{outline:2px solid var(--anatomy-strong);outline-offset:2px}
.iso-figure{direction:rtl}
.iso-svg text{direction:ltr;unicode-bidi:isolate}
</style>`;

const body = EXTRA_CSS + k.plateHtml({
  fig: "איור 3",
  title: "איך תא עצב יורה",
  hint: "לחיצה: קלט מעורר · חץ למטה: קלט מעכב",
  readout: "−70 mV · מנוחה · יריות: 0",
  keys: [
    { mark: "lit", label: "המחוון והזרוע: מתח הממברנה, במיליוולט" },
    { mark: "raised", label: "שרוולי המיאלין: בידוד, והאות קופץ ביניהם" },
    { mark: "flat", label: "שלוש בוכנות קלט: שתיים מעוררות (+) ואחת מעכבת (−)" },
  ],
  caption:
    "כל בוכנה היא סינפסה על הדנדריטים. הפולס שלה רץ בתעלה לגוף התא ומרים את המחוון, או מוריד אותו אם היא מעכבת, וכשאין קלט המתח דולף חזרה למנוחה, −70 mV. רק אם כמה פולסים מגיעים מספיק קרוב בזמן, המחוון מגיע לסף, −55 mV. הזרוע סוגרת אז את המגע בגבעת האקסון, והתא יורה: המתח קופץ ל-+40 mV וצונח ל-−80 mV לפני שהוא חוזר. האות לא זוחל לאורך האקסון אלא קופץ מרווח לרווח בין שרוולי המיאלין (צמתי רנווייה), עד כ-120 מטר בשנייה. בקצה הוא משחרר מוליכים עצביים אל הקולטנים של התא הבא. הזמן מואט פי כמה מאות: ירייה אמיתית נמשכת כמילישנייה. כל קלט כאן מוסיף 7 mV; סינפסה אמיתית מוסיפה פחות מ-1 mV, ותא סוכם מאות קלטים.",
  body: `<div class="iso-stage" tabindex="0" role="slider" aria-label="תא עצב: לחיצה או חץ למעלה שולחים קלט מעורר, חץ למטה קלט מעכב" aria-valuemin="-80" aria-valuemax="40" aria-valuenow="-70">${svg}</div><div class="nv-btns"><button type="button" data-in="e">+ קלט מעורר</button><button type="button" data-in="i">− קלט מעכב</button></div>`,
});

const name = theme === "light" ? "neuron-light.html" : "neuron.html";
writeFileSync(join(HERE, name), k.pageHtml({ title: "איך תא עצב יורה", theme, body, script: kitScript() + live }).replace('<html lang="en">', '<html lang="he">'));
console.log("wrote", name);
