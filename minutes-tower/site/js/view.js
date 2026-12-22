// The camera. It always looks straight ahead and never tilts: the picture is framed by sliding the lens, like an
// architect's camera, so the tower stays upright all the way from the open sea to a single window sill.
import { cell, WIN_Y, WIN_H } from './tower.js';

const lerp = (a, b, t) => a + (b - a) * t, ease = t => t * t * t * (t * (6 * t - 15) + 10);
export const EYE = 9.5;                                    // height of the horizon in the wide view

export class View {
  constructor(camera) { this.cam = camera; this.w = this.h = 1; this.near = { x: 0, y: .2, tile: 20 }; this.far = { x: 0, base: -.6, unit: 10 }; }
  // near: where the window centre sits (-1..1) and how many pixels one tile takes; far: where the foot of the tower sits and pixels per unit
  layout(w, h, near, far) { this.w = w; this.h = h; this.near = near; this.far = far; }
  apply(t, i) {
    const { cam, w, h } = this, c = cell(i), wy = c.y + (WIN_Y + WIN_H / 2) * c.u, tf = .2493, tn = .42;
    const df = h / 2 / (this.far.unit * tf), dF = df - c.r, dN = h / 2 * c.u / (this.near.tile * tn);
    const shF = -EYE / (df * tf) - this.far.base, pF = (wy - EYE) / (dF * tf) - shF;
    const e = ease(t), d = Math.exp(lerp(Math.log(dF), Math.log(dN), e)), tan = lerp(tf, tn, e), y = lerp(EYE, wy + 1.2 * c.u, ease(Math.min(1, t * 1.15)));
    const py = lerp(pF, this.near.y, e), px = lerp(this.far.x, this.near.x, e);
    cam.fov = Math.atan(tan) * 360 / Math.PI; cam.aspect = w / h; cam.near = Math.max(.02, d * .12); cam.far = 2600; cam.position.set(0, y, c.r + d); cam.updateProjectionMatrix();
    const sx = -px, sy = (wy - y) / (d * tan) - py; cam.projectionMatrix.elements[8] = sx; cam.projectionMatrix.elements[9] = sy; cam.projectionMatrixInverse.copy(cam.projectionMatrix).invert(); cam.updateMatrixWorld();
    this.shift = [sx, sy]; this.tan = tan; this.d = d; this.pxPerTile = h / 2 * c.u / (d * tan); return this;
  }
}
