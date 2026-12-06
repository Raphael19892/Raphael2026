// Fig 4 · The whole nervous system, following one event: a finger touches a hot plate.
// The machine: a "head" (cortex in four lobes on a platform, cerebellum drum,
// brainstem, thalamus junction box) on a spinal column of vertebrae, wired by
// two floor cables (sensory and motor nerves) to a hand station: a finger arm
// on a muscle actuator over a hot plate, and a second plunger over the plate's
// switch. A lit bead carries the signal. The spinal cord pulls the finger away
// by reflex before the brain knows; then the signal climbs to the thalamus and
// cortex, lights pain, fear and memory, the frontal lobe decides, the
// cerebellum times the movement, and the command comes down to switch the plate off.
// Build: node build.mjs [--light]
import { writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import * as k from "../../.claude/skills/anatomy/kit/iso-kit.mjs";
import { kitScript } from "../../.claude/skills/anatomy/scripts/inline-kit.mjs";

const HERE = dirname(fileURLToPath(import.meta.url));
const theme = process.argv.includes("--light") ? "light" : "dark";
const WIDTH = 640, HEIGHT = 420;

// ---- The model: one event, real times in ms (approximate, typical adult values) ----
// Pain/touch fibres conduct at roughly 20 m/s, so ~0.5 m from finger to spinal cord is ~25 ms;
// a withdrawal reflex moves the hand at ~50 ms, before the cortex registers anything.
// A deliberate reaction to touch takes ~250–300 ms.
const STAGES = [
  // [from ms, to ms, path id or null, region lit, Hebrew label]
  [0, 25, "sens", "pad", "נגיעה: חיישני העור בקצה האצבע יורים, והאות רץ בעצב התחושה"],
  [25, 30, null, "spine", "חוט השדרה: נוירון מקשר מחבר מיד את התחושה לתנועה"],
  [30, 50, "reflex", "muscle", "רפלקס: פקודה חוזרת לשריר, והיד מתרוממת. המוח עוד לא יודע כלום"],
  [50, 75, "up", "stem", "האות עולה בחוט השדרה לגזע המוח"],
  [75, 85, null, "thal", "התלמוס: תחנת הממסר שמחלקת את המידע לקליפה"],
  [85, 105, "toPar", "par", "האונה הקודקודית: עכשיו מרגישים כאב, ויודעים איפה"],
  [105, 125, "toAmy", "amy", "האמיגדלה: אזעקת פחד. ההיפוקמפוס שומר את הזיכרון: חם!"],
  [125, 140, "toFr", "fr", "האונה המצחית מקבלת את המידע"],
  [140, 210, null, "fr", "האונה המצחית מחליטה: לכבות את הפלטה"],
  [210, 235, "toCb", "cb", "המוח הקטן מתזמן ומכוונן את התנועה"],
  [235, 265, "down", "spine", "הפקודה יורדת בחוט השדרה"],
  [265, 290, "motor", "press", "עצב התנועה מפעיל את השריר, והאצבע לוחצת על המתג"],
  [290, 330, null, "off", "הפלטה כבויה. כל זה לקח בערך שליש שנייה"],
];
const TOTAL = 330;
const SLOW = 28; // display seconds per real second (1 ms shows as 28 ms)

// ---- World layout ----
const PLATE = { x: -156, y: -96, w: 300, d: 166, r: 10 };
const PLATE_H = 10, FOOT_H = 5;
const C = [-34, 4]; // spinal column axis
const VERT = 10, V_PITCH = 10, V_R = 8, DISC_R = 6.4;
const SPINE_TOP = 10 + VERT * V_PITCH; // 100
const SACRUM = { x: -52, y: -14, w: 36, d: 36, r: 4 };
const PORT = { x: C[0] + 7, y: C[1] - 7, w: 6, d: 14, r: 1.4 };
const PORT_Z = 20;
const CB = [-96, 24], CB_R = 15, CB_Z0 = 102, CB_Z1 = 124;
const TH = { x: C[0] - 12, y: C[1] - 10, w: 26, d: 24, r: 4 };
const TH_Z0 = 124, TH_Z1 = 132;
const DECK = { x: -146, y: -88, w: 126, d: 96, r: 8 };
const DECK_Z0 = 132, DECK_Z1 = 136;
const LOBES = {
  occ: { plan: { x: -144, y: -86, w: 26, d: 62, r: 6 }, h: 22 },
  par: { plan: { x: -116, y: -86, w: 40, d: 62, r: 6 }, h: 26 },
  fr: { plan: { x: -74, y: -86, w: 52, d: 62, r: 6 }, h: 24 },
  tem: { plan: { x: -122, y: -21, w: 66, d: 27, r: 6 }, h: 13 },
};
const DRAWER = { x: -110, y: 6, w: 18, d: 2.2, r: 0.6 };
const AMY = [-66, -2];
// hand station
const HEAT = { x: 62, y: 8, w: 56, d: 46, r: 5 };
const HEAT_H = 10;
const ACT = [48, 24];
const ARM = { x: 41, y: 18, w: 42, d: 12, r: 2.4 };
const ARM_REST = 16, LIFT = 16;
const TIP = [77, 24];
const SW = [106, 44];
const SWP = [128, 44]; // switch plunger post
const SWP_ARM_Z = 40;

const P = k.fitProjection(
  [...k.boxCorners(PLATE, -PLATE_H - FOOT_H, 0), ...k.boxCorners(DECK, DECK_Z1, DECK_Z1 + 26)],
  WIDTH, HEIGHT, { pad: 10, azimuth: 58 },
);
const at = (p) => k.iso(p, P);
const S = (paths, style) => k.solidSvg(paths, style);
const L = (d, style) => k.lineSvg(d, style);
const D = (points, style) => k.dotsSvg(points, style);
const seg3 = (a, b) => k.segment(a, b, P);
const byDepth = (list, key) => [...list].sort((a, b) => k.depthOf(key(a), P) - k.depthOf(key(b), P));
// a lit copy of a part, faded in and out by the live script
const litOf = (id, svg) => `<g data-lit="${id}" opacity="0">${svg}</g>`;

function plate() {
  const out = [`<path class="iso-halo" d="${k.haloOf(PLATE, -PLATE_H - FOOT_H, PLATE_H, P)}"/>`];
  for (const [x, y] of byDepth(k.corners(PLATE, 26), ([x, y]) => [x, y, 0])) {
    out.push(S(k.cylinder(x, y, 7, -PLATE_H - FOOT_H, 1.6, P, 28), { tone: "lo" }));
    out.push(S(k.cylinder(x, y, 5.4, -PLATE_H - FOOT_H + 1.6, FOOT_H - 1.6, P, 28), { tone: "mid" }));
  }
  out.push(S(k.slabOf(PLATE, -PLATE_H, PLATE_H, P, 8, 1.6), { tone: "mid" }));
  out.push(L(k.planOutline(k.insetPlan(PLATE, 5), 0, P), { tone: "lo" }));
  const screws = k.corners(PLATE, 11);
  out.push(L(screws.map(([x, y]) => k.ring(x, y, 2.2, 0, P, 16)).join(""), { tone: "lo" }));
  out.push(D(screws.map(([x, y]) => at([x, y, 0])), { size: 0.5 }));
  // ruler strip along the front edge (the nerve's length, in cm-like ticks)
  const strip = { x: -100, y: PLATE.y + PLATE.d - 14, w: 230, d: 6, r: 1 };
  out.push(S(k.slabOf(strip, 0, 0.6, P, 3), { tone: "lo", crease: "none" }));
  const ticks = k.topTicks(strip.x + 4, strip.x + strip.w - 4, 5, 5, strip.y + 0.8, 0.6, [1.8, 3.4], P);
  out.push(L(ticks.minor, { tone: "lo" }), L(ticks.major, { tone: "mid" }));
  out.push(D([at([strip.x + 2, strip.y + 3, 0.6]), at([strip.x + strip.w - 2, strip.y + 3, 0.6])], { size: 0.45 }));
  // label plate with rule lines (printed text)
  const label = { x: -146, y: 34, w: 30, d: 24, r: 1.5 };
  out.push(S(k.slabOf(label, 0, 0.8, P, 3), { tone: "lo", crease: "none" }));
  for (let i = 0; i < 3; i++) out.push(L(k.lineOnTop([label.x + 4, label.y + 6 + i * 6], [label.x + label.w - 4 - i * 5, label.y + 6 + i * 6], 0.8, P), { tone: "faint", free: true }));
  out.push(D([at([label.x + 2, label.y + 2, 0.8]), at([label.x + label.w - 2, label.y + label.d - 2, 0.8])], { size: 0.4 }));
  return out.join("");
}

// ---- nerves: two floor cables from the spinal port to the hand station ----
const NERVE = {
  sens: [[PORT.x + PORT.w, C[1] - 4, PORT_Z + 2], [C[0] + 22, C[1] - 4, 0.4], [30, C[1] - 4, 0.4], [36, 10, 0.4], [ACT[0] - 7, ACT[1] - 2, 0.4]],
  mot: [[PORT.x + PORT.w, C[1] + 3, PORT_Z + 2], [C[0] + 22, C[1] + 3, 0.4], [26, C[1] + 3, 0.4], [32, 16, 0.4], [ACT[0] - 6.5, ACT[1] + 3, 0.4]],
  branch: [[26, C[1] + 3, 0.4], [24, 40, 0.4], [40, 62, 0.4], [SWP[0] - 4, 62, 0.4], [SWP[0], SWP[1] + 5.5, 0.4]],
};
function nerves() {
  const w = (pts, tone) => k.wireSvg(at(pts[0]), at(pts[pts.length - 1]), { via: pts.slice(1, -1).map(at), tone, size: 1.1 });
  return w(NERVE.sens, "lo") + w(NERVE.mot, "mid") + k.wireSvg(at(NERVE.branch[0]), at(NERVE.branch[4]), { via: NERVE.branch.slice(1, -1).map(at), tone: "mid", size: 1.1, ends: "to" });
}

// ---- spinal column ----
function spine() {
  const out = [];
  out.push(`<path class="iso-halo" d="${k.haloOf(SACRUM, 0, 0.2, P)}" style="filter:blur(3px)"/>`);
  out.push(S(k.slabOf(SACRUM, 0, 10, P, 4, 0.8), { tone: "mid" }));
  out.push(L(k.planOutline(k.insetPlan(SACRUM, 3.5), 10, P, 4), { tone: "faint" }));
  out.push(D(k.corners(SACRUM, 5).map(([x, y]) => at([x, y, 10])), { size: 0.45 }));
  for (let i = 0; i < VERT; i++) {
    const z = 10 + i * V_PITCH;
    // spinous process, pointing back (away from the viewer), drawn first
    out.push(S(k.slabOf({ x: C[0] - 17, y: C[1] - 2, w: 10, d: 4, r: 1.2 }, z + 1.5, 4, P, 2, 0.3), { tone: "lo" }));
    out.push(S(k.slabOf({ x: C[0] - 2, y: C[1] - 17, w: 4, d: 10, r: 1.2 }, z + 1.5, 3, P, 2, 0.3), { tone: "lo" }));
    out.push(S(k.cylinder(C[0], C[1], V_R, z, 7, P, 36, 0.8), { tone: "mid" }));
    out.push(S(k.cylinder(C[0], C[1], DISC_R, z + 7, 3, P, 32), { tone: "lo", crease: "none" }));
  }
  // the cord's lit path on the front of the column, drawn by the live script over a faint rule
  return out.join("");
}
const spineLit = () => {
  let s = "";
  for (let i = 0; i < VERT; i++) s += S(k.cylinder(C[0], C[1], DISC_R, 10 + i * V_PITCH + 7, 3, P, 32), { tone: "hi", lit: true, crease: "none" });
  return s;
};
function port() {
  let s = S(k.slabOf(PORT, PORT_Z - 4, 8, P, 2, 0.4), { tone: "mid" });
  s += D([at([PORT.x + PORT.w, C[1] - 4, PORT_Z + 2]), at([PORT.x + PORT.w, C[1] + 3, PORT_Z + 2])], { size: 0.8, tone: "mid" });
  return s;
}

// ---- head ----
function cerebellum() {
  const [x, y] = CB;
  let s = `<path class="iso-halo" d="${k.haloOf({ x: x - CB_R, y: y - CB_R, w: CB_R * 2, d: CB_R * 2, r: CB_R }, CB_Z0 - 1, 0.1, P)}" style="filter:blur(4px)"/>`;
  s += S(k.slabOf({ x: x + 4, y: y - 10, w: C[0] - x - 8, d: 8, r: 2 }, CB_Z0 + 10, 6, P, 2, 0.4), { tone: "lo" });
  s += S(k.cylinder(x, y, CB_R, CB_Z0, CB_Z1 - CB_Z0, P, 48, 1), { tone: "mid" });
  return s;
}
const cbRibs = () => { const [x, y] = CB; let d = ""; for (let z = CB_Z0 + 2; z < CB_Z1 - 1; z += 2) d += k.sideArc(x, y, CB_R, z, P, 32); return L(d, { tone: "lo" }) + L(k.ring(x, y, CB_R - 3, CB_Z1, P, 40), { tone: "faint" }); };
const cbLit = () => S(k.cylinder(CB[0], CB[1], CB_R, CB_Z0, CB_Z1 - CB_Z0, P, 48, 1), { tone: "hi", lit: true });
function stem() {
  let s = S(k.cylinder(C[0], C[1], 5.6, SPINE_TOP, 7, P, 28), { tone: "mid", crease: "none" });
  s += S(k.cylinder(C[0], C[1], 7.4, SPINE_TOP + 7, TH_Z0 - SPINE_TOP - 7, P, 32, 0.6), { tone: "mid" });
  s += L(k.sideArc(C[0], C[1], 7.4, SPINE_TOP + 10, P, 16), { tone: "faint" });
  return s;
}
const stemLit = () => S(k.cylinder(C[0], C[1], 7.4, SPINE_TOP + 7, TH_Z0 - SPINE_TOP - 7, P, 32, 0.6), { tone: "hi", lit: true });
function thalamus() {
  let s = S(k.slabOf(TH, TH_Z0, TH_Z1 - TH_Z0, P, 3, 0.6), { tone: "mid" });
  s += D(k.corners(TH, 3).map(([x, y]) => at([x, y, TH_Z1])), { size: 0.4 });
  return s;
}
const thLit = () => S(k.slabOf(TH, TH_Z0, TH_Z1 - TH_Z0, P, 3, 0.6), { tone: "hi", lit: true });
function deck() {
  let s = `<path class="iso-halo" d="${k.haloOf(k.insetPlan(DECK, 4), DECK_Z0 - 1, 0.1, P)}" style="filter:blur(4px)"/>`;
  s += S(k.slabOf(DECK, DECK_Z0, DECK_Z1 - DECK_Z0, P, 6, 0.5), { tone: "lo" });
  s += D(k.corners(DECK, 4).map(([x, y]) => at([x, y, DECK_Z1])), { size: 0.45 });
  return s;
}
function lobeSolid(id, lit) {
  const { plan, h } = LOBES[id];
  return S(k.slabOf(plan, DECK_Z1, h, P, 6, 1.4), lit ? { tone: "hi", lit: true } : { tone: "mid" });
}
// gyri: wavy grooves across the top, from inset edge to inset edge
function gyri(id) {
  const { plan, h } = LOBES[id];
  const z = DECK_Z1 + h, inset = k.insetPlan(plan, 3.2);
  let d = k.planOutline(inset, z, P, 6);
  const along = plan.w > plan.d; // grooves run across the shorter side
  const n = Math.max(2, Math.round((along ? plan.w : plan.d) / 8) - 1);
  for (let i = 1; i <= n; i++) {
    const pts = [];
    for (let j = 0; j <= 24; j++) {
      const u = j / 24;
      if (along) { const y = inset.y + 0.5 + (inset.d - 1) * u; const x = plan.x + (plan.w * i) / (n + 1) + Math.sin(u * Math.PI * 4 + i) * 1.6 * Math.sin(u * Math.PI); pts.push([x, y]); }
      else { const x = inset.x + 0.5 + (inset.w - 1) * u; const y = plan.y + (plan.d * i) / (n + 1) + Math.sin(u * Math.PI * 3 + i) * 2.4 * Math.sin(u * Math.PI); pts.push([x, y]); }
    }
    d += k.onTop(pts, z, P);
  }
  return L(d, { tone: "lo" });
}
const drawer = (dy) => {
  const z = DECK_Z1 + 3;
  let s = S(k.slabOf({ ...DRAWER, y: DRAWER.y + dy - 2.2 }, z, 6, P, 2, 0.3), { tone: "hi" });
  s += S(k.slabOf({ x: DRAWER.x + 6, y: DRAWER.y + dy, w: 6, d: 1.6, r: 0.6 }, z + 2.2, 1.6, P, 2), { tone: "mid" });
  return s;
};
const amy = (lit) => S(k.cylinder(AMY[0], AMY[1], 3.2, DECK_Z1 + LOBES.tem.h, 2.4, P, 24, 0.6), lit ? { tone: "hi", lit: true } : { tone: "mid" });

// ---- hand station ----
function heater() {
  let s = `<path class="iso-halo" d="${k.haloOf(HEAT, 0, 0.2, P)}" style="filter:blur(3px)"/>`;
  s += S(k.slabOf(HEAT, 0, HEAT_H, P, 4, 0.8), { tone: "mid" });
  // heating coil: concentric rounded grooves on the top
  let d = "";
  for (let i = 0; i < 4; i++) d += k.planOutline(k.insetPlan({ ...HEAT, w: 40, d: 40, x: HEAT.x + 3, y: HEAT.y + 4 }, 3 + i * 4.5), HEAT_H, P, 6);
  s += L(d, { tone: "lo" });
  s += D(k.corners(HEAT, 3.5).map(([x, y]) => at([x, y, HEAT_H])), { size: 0.4 });
  // switch boss
  s += S(k.cylinder(SW[0], SW[1], 6, HEAT_H, 1.2, P, 28), { tone: "lo" });
  return s;
}
const hotLit = () => {
  let d = "";
  for (let i = 0; i < 4; i++) d += k.planOutline(k.insetPlan({ ...HEAT, w: 40, d: 40, x: HEAT.x + 3, y: HEAT.y + 4 }, 3 + i * 4.5), HEAT_H, P, 6);
  return L(d, { tone: "lit" });
};
const switchCap = (down) => S(k.cylinder(SW[0], SW[1], 4, HEAT_H + 1.2, 3.4 - down, P, 24, 0.5), { tone: "hi" });
function actuatorBody() {
  const [x, y] = ACT;
  let s = S(k.cylinder(x, y, 7, 0, 2, P, 28), { tone: "lo" });
  s += S(k.cylinder(x, y, 5, 2, 24, P, 32, 0.6), { tone: "mid" });
  s += L(k.sideArc(x, y, 5, 10, P, 16) + k.sideArc(x, y, 5, 18, P, 16), { tone: "faint" });
  s += S(k.cylinder(x, y, 3.2, 26, 3, P, 24, 0.4), { tone: "mid" });
  return s;
}
const muscleLit = () => S(k.cylinder(ACT[0], ACT[1], 5, 2, 24, P, 32, 0.6), { tone: "hi", lit: true });
function armAt(lift) {
  const z = ARM_REST + lift;
  let s = S(k.cylinder(ACT[0], ACT[1], 1.6, 29, z - 29, P, 14), { tone: "hi", crease: "none" });
  s += S(k.slabOf(ARM, z, 4, P, 3, 0.5), { tone: "hi" });
  s += L(k.planOutline(k.insetPlan(ARM, 2), z + 4, P, 3), { tone: "faint" });
  s += D([at([ACT[0], ACT[1], z + 4])], { size: 0.7, tone: "mid" });
  // fingertip with its skin sensor, under the arm's far end
  s += S(k.cylinder(TIP[0], TIP[1], 4.4, z - 6, 6, P, 28, 0.6), { tone: "hi" });
  return s;
}
const padLit = (lift) => S(k.cylinder(TIP[0], TIP[1], 4.4, ARM_REST + lift - 6, 6, P, 28, 0.6), { tone: "hi", lit: true });
function plungerPost() {
  const [x, y] = SWP;
  let s = S(k.cylinder(x, y, 6, 0, 2, P, 28), { tone: "lo" });
  s += S(k.cylinder(x, y, 2.4, 2, SWP_ARM_Z + 6 - 2, P, 20), { tone: "mid", crease: "none" });
  s += S(k.slabOf({ x: SW[0] - 4, y: y - 3, w: x - SW[0] + 7, d: 6, r: 1.6 }, SWP_ARM_Z, 6, P, 3, 0.4), { tone: "mid" });
  s += S(k.cylinder(SW[0], SW[1], 4, SWP_ARM_Z - 6, 6, P, 24, 0.4), { tone: "mid" });
  s += L(k.knurl(SW[0], SW[1], 4, SWP_ARM_Z - 5, SWP_ARM_Z - 1, 24, P, 0.2), { tone: "lo" });
  return s;
}
const plungerAt = (ext) => {
  const top = SWP_ARM_Z - 6, bottom = HEAT_H + 1.2 + 3.4 + 3 - ext;
  let s = S(k.cylinder(SW[0], SW[1], 1.3, bottom, top - bottom, P, 14), { tone: "hi", crease: "none" });
  s += S(k.cylinder(SW[0], SW[1], 3, bottom - 2.4, 2.4, P, 20, 0.4), { tone: "hi" });
  return s;
};

// ---- signal paths (world polylines) ----
const lobeTop = (id, fx, fy) => { const { plan, h } = LOBES[id]; return [plan.x + plan.w * fx, plan.y + plan.d * fy, DECK_Z1 + h + 1]; };
const FRONT = [C[0] + V_R * 0.53, C[1] + V_R * 0.85]; // the column's face toward the viewer
const PATHS = {
  sens: [[TIP[0], TIP[1], ARM_REST - 4], [ACT[0] - 7, ACT[1] - 2, 0.4], ...NERVE.sens.slice().reverse().slice(1)],
  reflex: [[PORT.x + PORT.w, C[1], PORT_Z + 2], ...NERVE.mot.slice(1), [ACT[0], ACT[1], 26]],
  up: [[PORT.x + 1, C[1], PORT_Z + 2], [FRONT[0], FRONT[1], PORT_Z + 2], [FRONT[0], FRONT[1], SPINE_TOP], [C[0] + 4, C[1] + 6, TH_Z0 - 2]],
  toPar: [[TH.x + TH.w / 2, TH.y + TH.d, TH_Z1], [TH.x - 6, TH.y + TH.d + 2, DECK_Z1 + 2], lobeTop("par", 0.5, 0.55)],
  toAmy: [lobeTop("par", 0.5, 0.55), [AMY[0], AMY[1] - 6, DECK_Z1 + LOBES.tem.h + 3], [AMY[0], AMY[1], DECK_Z1 + LOBES.tem.h + 3], [DRAWER.x + DRAWER.w / 2, DRAWER.y - 2, DECK_Z1 + LOBES.tem.h + 1]],
  toFr: [lobeTop("par", 0.5, 0.55), lobeTop("fr", 0.45, 0.5)],
  toCb: [lobeTop("fr", 0.45, 0.5), lobeTop("occ", 0.5, 0.2), [CB[0], CB[1], CB_Z1 + 1], lobeTop("occ", 0.5, 0.8), lobeTop("fr", 0.3, 0.6)],
  down: [lobeTop("fr", 0.3, 0.6), [C[0] + 4, C[1] + 6, TH_Z0 - 2], [FRONT[0], FRONT[1], SPINE_TOP], [FRONT[0], FRONT[1], PORT_Z + 2], [PORT.x + 1, C[1], PORT_Z + 2]],
  motor: [[PORT.x + PORT.w, C[1] + 3, PORT_Z + 2], ...NERVE.mot.slice(1, 3), ...NERVE.branch.slice(1), [SWP[0], SWP[1], SWP_ARM_Z + 6]],
};

// ---- assemble, back to front ----
const lobeOrder = byDepth(["occ", "par", "fr"], (id) => { const p = LOBES[id].plan; return [p.x + p.w / 2, p.y + p.d / 2, 0]; });
const svg = k.figureSvg({
  width: WIDTH, height: HEIGHT,
  label: "מערכת העצבים כמכונה: אצבע נוגעת בפלטה חמה. האות רץ בעצב לחוט השדרה, שמרים את היד ברפלקס, ואז עולה דרך גזע המוח והתלמוס לקליפת המוח: האונה הקודקודית מרגישה כאב, האמיגדלה מזהירה, ההיפוקמפוס שומר זיכרון, האונה המצחית מחליטה, המוח הקטן מתזמן, והפקודה יורדת לכבות את הפלטה.",
  body: [
    plate(),
    nerves(),
    cerebellum(), litOf("cb", cbLit()), cbRibs(),
    spine(), litOf("spine", spineLit()),
    port(),
    stem(), litOf("stem", stemLit()),
    thalamus(), litOf("thal", thLit()),
    deck(),
    ...lobeOrder.map((id) => lobeSolid(id, false) + litOf(id, lobeSolid(id, true)) + gyri(id)),
    lobeSolid("tem", false), litOf("tem", lobeSolid("tem", true)), gyri("tem"),
    `<g data-part="drawer">${drawer(0)}</g>`,
    amy(false), litOf("amy", amy(true)),
    actuatorBody(), litOf("muscle", muscleLit()),
    heater(), litOf("hot", hotLit()),
    `<g data-part="switch">${switchCap(0)}</g>`,
    `<g data-part="arm">${armAt(0)}</g>`, `<g data-part="pad" data-lit="pad" opacity="0">${padLit(0)}</g>`,
    plungerPost(),
    `<g data-part="plunger">${plungerAt(0)}</g>`,
    `<g data-part="bead"></g>`,
  ],
});

const live = `
const P = ${JSON.stringify(P)};
const STAGES = ${JSON.stringify(STAGES)};
const TOTAL = ${TOTAL}, SLOW = ${SLOW};
const PATHS = ${JSON.stringify(PATHS)};
const LOBES = ${JSON.stringify(LOBES)}, DRAWER = ${JSON.stringify(DRAWER)}, DECK_Z1 = ${DECK_Z1};
const ACT = ${JSON.stringify(ACT)}, ARM = ${JSON.stringify(ARM)}, ARM_REST = ${ARM_REST}, LIFT = ${LIFT}, TIP = ${JSON.stringify(TIP)};
const SW = ${JSON.stringify(SW)}, SWP_ARM_Z = ${SWP_ARM_Z}, HEAT_H = ${HEAT_H};
const at = (p) => iso(p, P);
const S = (paths, style) => solidSvg(paths, style);
const L = (d, style) => lineSvg(d, style);
const D = (points, style) => dotsSvg(points, style);
${[drawer, switchCap, armAt, padLit, plungerAt].map((f) => "const " + f.name + " = " + f.toString().replace(/\bk\./g, "")).join(";\n")};
const stage = document.querySelector(".iso-stage");
const svg = stage.querySelector("svg");
const $ = (s) => svg.querySelector(s);
const lits = {}; svg.querySelectorAll("[data-lit]").forEach((g) => (lits[g.dataset.lit] = g));
const armG = $('[data-part="arm"]'), padG = $('[data-part="pad"]'), drawerG = $('[data-part="drawer"]'), swG = $('[data-part="switch"]'), plG = $('[data-part="plunger"]'), beadG = $('[data-part="bead"]');
const readout = document.querySelector("[data-readout]");
const cap = document.querySelector("[data-stage-text]");
const still = matchMedia("(prefers-reduced-motion: reduce)");
const ease = (x) => x * x * (3 - 2 * x);
const clamp = (x, a, b) => Math.min(b, Math.max(a, x));
const along = (pts, u) => { const p = pts.map(at); let len = 0; const s = []; for (let i = 1; i < p.length; i++) { const d = Math.hypot(p[i][0] - p[i-1][0], p[i][1] - p[i-1][1]); s.push(d); len += d; } let r = u * len; for (let i = 0; i < s.length; i++) { if (r <= s[i]) { const f = s[i] ? r / s[i] : 0; return [p[i][0] + (p[i+1][0] - p[i][0]) * f, p[i][1] + (p[i+1][1] - p[i][1]) * f]; } r -= s[i]; } return p[p.length - 1]; };
// lit level of each region at time ms: rises when its stage starts, fades after
const window_ = (ms, a, b, hold = 60) => clamp((ms - a) / 6, 0, 1) * clamp(1 - (ms - b - hold) / 40, 0, 1);
let ms = -1, frame = 0, last = 0, visible = false, idle = 0, rest = 0, touring = !still.matches;
const memo = {};
const setLit = (id, v) => { const g = lits[id]; if (!g) return; const t = v.toFixed(2); if (memo[id] !== t) { memo[id] = t; g.setAttribute("opacity", t); } };
const setHtml = (g, key, html) => { if (g.dataset.k !== key) { g.dataset.k = key; g.innerHTML = html(); } };
function draw() {
  const t = ms < 0 ? 0 : ms;
  const on = ms >= 0;
  // heater hot until the switch is pressed
  setLit("hot", on && t < 290 ? 1 : on ? clamp(1 - (t - 290) / 30, 0, 1) : 1);
  setLit("pad", on ? window_(t, 0, 25, 20) : 0);
  setLit("spine", on ? Math.max(window_(t, 25, 75, 0), window_(t, 235, 265, 0)) : 0);
  setLit("muscle", on ? Math.max(window_(t, 45, 60, 20), window_(t, 280, 290, 20)) : 0);
  setLit("stem", on ? window_(t, 55, 80, 10) : 0);
  setLit("thal", on ? window_(t, 75, 90, 15) : 0);
  setLit("par", on ? window_(t, 100, 140, 40) : 0);
  setLit("amy", on ? window_(t, 110, 130, 80) : 0);
  setLit("tem", on ? 0.35 * window_(t, 110, 130, 60) : 0);
  setLit("fr", on ? window_(t, 135, 235, 10) * (t > 140 && t < 210 ? 0.75 + 0.25 * Math.cos((t - 140) / 9) : 1) : 0);
  setLit("cb", on ? window_(t, 215, 235, 20) : 0);
  setLit("occ", 0);
  // reflex lift at ~50 ms, slow return after the plate is off
  const lift = on ? LIFT * ease(clamp((t - 45) / 15, 0, 1)) * (1 - ease(clamp((t - 300) / 30, 0, 1)) * 0.6) : 0;
  const lk = lift.toFixed(1);
  setHtml(armG, lk, () => armAt(lift)); setHtml(padG, lk, () => padLit(lift));
  const dy = on ? 4.5 * ease(clamp((t - 118) / 10, 0, 1)) : 0;
  setHtml(drawerG, dy.toFixed(1), () => drawer(dy));
  const ext = on ? 6.1 * ease(clamp((t - 280) / 8, 0, 1)) * (1 - ease(clamp((t - 300) / 15, 0, 1))) : 0;
  setHtml(plG, ext.toFixed(1), () => plungerAt(ext));
  const down = ext > 5 ? 1.6 : on && t > 288 ? 1.2 : 0;
  setHtml(swG, String(down), () => switchCap(down));
  // the bead
  let b = "";
  if (on) for (const [a, z, id] of STAGES) {
    if (!id || t < a || t > z) continue;
    const [x, y] = along(PATHS[id], ease((t - a) / (z - a)));
    b += '<circle class="ns-glow" cx="' + x.toFixed(1) + '" cy="' + y.toFixed(1) + '" r="6"/><circle class="ns-dot" cx="' + x.toFixed(1) + '" cy="' + y.toFixed(1) + '" r="2.5"/>';
  }
  beadG.innerHTML = b;
  const st = on ? STAGES.find(([a, z]) => t >= a && t < z) || STAGES[STAGES.length - 1] : null;
  const text = on ? "\\u2066" + Math.round(t) + " ms\\u2069 · " + st[4] : "הפלטה חמה. לחצו כדי שהאצבע תיגע בה";
  if (cap && cap.textContent !== text) cap.textContent = text;
  const r = on ? "\\u2066" + Math.round(t) + " ms\\u2069" + (t >= 50 ? " · רפלקס ✓" : "") + (t >= 105 ? " · כאב ✓" : "") + (t >= 290 ? " · כבוי ✓" : "") : "\\u20660 ms\\u2069";
  if (readout.textContent !== r) readout.textContent = r;
  stage.setAttribute("aria-valuetext", text);
}
function tick(now) {
  const dt = last ? Math.min((now - last) / 1000, 1 / 30) : 1 / 60;
  last = now;
  if (ms >= 0) {
    ms += dt * 1000 / SLOW;
    if (ms > TOTAL + 20) { ms = TOTAL + 20; rest += dt; if (touring && rest > 2.4) { ms = -1; rest = 0; } }
  } else if (touring) { rest += dt; if (rest > 1.4) { ms = 0; rest = 0; } }
  draw();
  const busy = touring || (ms >= 0 && ms < TOTAL + 20);
  frame = visible && busy ? requestAnimationFrame(tick) : 0;
}
const run = () => { if (!frame && visible) { last = 0; frame = requestAnimationFrame(tick); } };
const start = () => {
  touring = false; clearTimeout(idle);
  idle = setTimeout(() => { if (!still.matches) { touring = true; run(); } }, 9000);
  if (still.matches) { ms = TOTAL; draw(); return; }
  ms = 0; rest = 0; run();
};
new IntersectionObserver((e) => { visible = e[e.length - 1].isIntersecting; if (visible) run(); }, { rootMargin: "120px 0px" }).observe(stage);
stage.addEventListener("click", start);
stage.addEventListener("keydown", (e) => { if (e.key === " " || e.key === "Enter") { e.preventDefault(); start(); } });
const btn = document.querySelector("[data-touch]"); if (btn) btn.addEventListener("click", (e) => { e.stopPropagation(); start(); });
if (still.matches) { ms = 120; touring = false; }
draw();
`;

const EXTRA_CSS = `<style>
.ns-glow{fill:var(--anatomy-strong);opacity:.22}
.ns-dot{fill:var(--anatomy-strong)}
.ns-bar{display:flex;flex-direction:column;align-items:center;gap:10px;padding:0 18px 16px}
.ns-step{min-height:3.2em;margin:0;text-align:center;color:var(--anatomy-strong);font-size:14px;line-height:1.6;max-width:46ch}
.ns-bar button{font:inherit;font-size:13px;color:var(--anatomy-strong);background:transparent;border:1px solid var(--anatomy-muted);border-radius:999px;padding:6px 16px;cursor:pointer}
.ns-bar button:hover{border-color:var(--anatomy-strong)}
.ns-bar button:focus-visible{outline:2px solid var(--anatomy-strong);outline-offset:2px}
.iso-figure{direction:rtl}
.iso-svg text{direction:ltr;unicode-bidi:isolate}
</style>`;

const body = EXTRA_CSS + k.plateHtml({
  fig: "איור 4",
  title: "מערכת העצבים: מגע אחד, מההתחלה עד הסוף",
  hint: "לחצו או הקישו רווח: האצבע נוגעת",
  readout: "⁦0 ms⁩",
  keys: [
    { mark: "lit", label: "החלק שנדלק: איפה האות נמצא עכשיו" },
    { mark: "raised", label: "ארבע האונות: מצחית, קודקודית, עורפית, ורקתית (נמוכה, מלפנים)" },
    { mark: "flat", label: "שני כבלים: עצב תחושה ועצב תנועה" },
  ],
  caption:
    "מימין למטה, תחנת היד: אצבע על זרוע של שריר, מעל פלטה חמה. משמאל, חוט השדרה (חוליות ודיסקים), ומעליו גזע המוח, התלמוס (תיבת הממסר), המוח הקטן (התוף המחורץ מאחור) וקליפת המוח בארבע אונות. כשהאצבע נוגעת, האות רץ בעצב התחושה לחוט השדרה, ושם נוירון מקשר מחזיר מיד פקודה לשריר: היד מתרוממת אחרי כ-50 אלפיות שנייה, לפני שהמוח יודע משהו. במקביל האות עולה לתלמוס ולאונה הקודקודית, ורק אז מרגישים כאב. האמיגדלה מזהירה, ההיפוקמפוס (המגירה באונה הרקתית) שומר את הזיכרון, האונה המצחית מחליטה, המוח הקטן מתזמן, והפקודה יורדת לכבות את הפלטה, אחרי כשליש שנייה. הזמנים משוערים לאדם בוגר, והזמן מואט פי 28. במוח האמיתי המבנים העמוקים נמצאים בתוך המוח, וכאן הם מוצגים בחוץ כדי שיהיה אפשר לראות אותם.",
  body: `<div class="iso-stage" tabindex="0" role="button" aria-label="מערכת העצבים: לחיצה או רווח מפעילים את המגע">${svg}</div><div class="ns-bar"><p class="ns-step" data-stage-text aria-live="polite">הפלטה חמה. לחצו כדי שהאצבע תיגע בה</p><button type="button" data-touch>▶ לגעת בפלטה</button></div>`,
});

const name = theme === "light" ? "nervous-system-light.html" : "nervous-system.html";
writeFileSync(join(HERE, name), k.pageHtml({ title: "מערכת העצבים", theme, body, script: kitScript() + live }).replace('<html lang="en">', '<html lang="he">'));
console.log("wrote", name);
