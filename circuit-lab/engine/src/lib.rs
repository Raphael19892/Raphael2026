//! Circuit Lab engine: a small transient circuit simulator.
//!
//! Modified nodal analysis (MNA) with
//! * trapezoidal companion models for capacitors and inductors,
//! * Newton-Raphson with SPICE-style junction limiting (`pnjlim`) for
//!   diodes, LEDs and bipolar transistors (Ebers-Moll transport model),
//! * automatic step halving when Newton does not converge.
//!
//! It is compiled to WebAssembly for the browser and exposes a tiny C ABI:
//! the page writes the netlist as records of 8 f64 into `input_buffer`,
//! calls `build`, then `run` every frame and reads `volts_ptr` /
//! `currents_ptr` straight out of linear memory. No allocator crate, no
//! bindings generator, no dependencies.
//!
//! Netlist record: `[kind, a, b, c, p0, p1, p2, p3]`, node 0 is ground.
//!
//! | kind | element    | nodes            | params                                   |
//! |------|------------|------------------|------------------------------------------|
//! | 0    | resistor   | a, b             | p0 = ohms                                |
//! | 1    | capacitor  | a, b             | p0 = farads                              |
//! | 2    | inductor   | a, b             | p0 = henries                             |
//! | 3    | V source   | a = +, b = -     | p0 amplitude, p1 Hz, p2 offset, p3 wave (0 dc, 1 sine, 2 square) |
//! | 4    | diode      | a = anode, b     | p0 = Is, p1 = emission coefficient n     |
//! | 5    | switch     | a, b             | p0 = 1 closed / 0 open                   |
//! | 6    | BJT        | a = C, b = B, c = E | p0 = beta, p1 = Is, p2 = +1 NPN / -1 PNP |
//! | 7    | I source   | a -> b inside    | p0 = amps (flows from a through the source to b) |

use std::cell::RefCell;

pub const VT: f64 = 0.025852; // thermal voltage at 27 C
const GMIN: f64 = 1e-12;
const MAX_NEWTON: usize = 80;
const R_ON: f64 = 0.01;
const R_OFF: f64 = 1e9;
const BETA_R: f64 = 1.0;
const CJE: f64 = 20e-12; // base-emitter junction capacitance
const CJC: f64 = 8e-12; // base-collector junction capacitance
const CJD: f64 = 20e-12; // diode / LED junction capacitance
const MAX_HALVINGS: u32 = 14;

#[derive(Clone, Copy, PartialEq, Eq, Debug)]
pub enum Kind {
    R,
    C,
    L,
    V,
    D,
    Sw,
    Bjt,
    I,
}

#[derive(Clone, Debug)]
pub struct Elem {
    pub kind: Kind,
    pub a: usize,
    pub b: usize,
    pub c: usize,
    pub p: [f64; 4],
    v_prev: f64, // C, L: voltage at the last accepted step
    i_prev: f64, // C, L: current at the last accepted step
    vj: [f64; 2], // junction voltages used for linearisation
    br: usize,    // branch row of a voltage source
    pub i: [f64; 2],
}

impl Elem {
    pub fn new(kind: Kind, a: usize, b: usize, c: usize, p: [f64; 4]) -> Self {
        Elem { kind, a, b, c, p, v_prev: 0.0, i_prev: 0.0, vj: [0.0; 2], br: 0, i: [0.0; 2] }
    }
}

pub struct Sim {
    pub nodes: usize, // including ground
    pub elems: Vec<Elem>,
    nv: usize, // number of voltage sources (extra MNA rows)
    pub v: Vec<f64>,
    pub cur: Vec<f64>,
    a: Vec<f64>,
    rhs: Vec<f64>,
    pub t: f64,
    pub status: i32,
}

/// Source waveform value at time t.
pub fn source_value(p: &[f64; 4], t: f64) -> f64 {
    match p[3] as i32 {
        1 => p[2] + p[0] * (2.0 * std::f64::consts::PI * p[1] * t).sin(),
        2 => {
            let ph = (t * p[1]).fract();
            p[2] + if ph < 0.5 { p[0] } else { 0.0 }
        }
        _ => p[0],
    }
}

/// SPICE junction voltage limiting: keeps exp() from exploding between
/// Newton iterations while still converging to the same solution.
fn pnjlim(vnew: f64, vold: f64, nvt: f64, vcrit: f64) -> f64 {
    if vnew > vcrit && (vnew - vold).abs() > 2.0 * nvt {
        if vold > 0.0 {
            let arg = 1.0 + (vnew - vold) / nvt;
            if arg > 0.0 {
                vold + nvt * arg.ln()
            } else {
                vcrit
            }
        } else {
            nvt * (vnew / nvt).ln()
        }
    } else {
        vnew
    }
}

fn vcrit(nvt: f64, is: f64) -> f64 {
    nvt * (nvt / (std::f64::consts::SQRT_2 * is)).ln()
}

/// Capacitor companion model: conductance g and the history current ieq
/// (injected into node a), so that i(a->b) = g * v - ieq.
/// p1 = 0: trapezoidal (accurate, used for the user's capacitors).
/// p1 = 1: backward Euler (L-stable, used for stiff junction capacitances,
/// which would otherwise ring from step to step).
fn cap_companion(e: &Elem, dt: f64) -> (f64, f64) {
    if e.p[1] > 0.5 {
        let g = e.p[0] / dt;
        (g, g * e.v_prev)
    } else {
        let g = 2.0 * e.p[0] / dt;
        (g, g * e.v_prev + e.i_prev)
    }
}

fn sexp(x: f64) -> f64 {
    x.min(80.0).exp()
}

impl Sim {
    pub fn new(nodes: usize, mut elems: Vec<Elem>) -> Self {
        // Junction capacitances. Without them a regenerative circuit (a
        // multivibrator, a latch) has a fold in its per-step equations and
        // Newton cannot follow the switching edge; with them the edge takes
        // nanoseconds, which step halving resolves. Appended after the
        // user's elements so their indices are unchanged.
        let extra: Vec<Elem> = elems
            .iter()
            .flat_map(|e| match e.kind {
                Kind::Bjt => vec![Elem::new(Kind::C, e.b, e.c, 0, [CJE, 1., 0., 0.]), Elem::new(Kind::C, e.b, e.a, 0, [CJC, 1., 0., 0.])],
                Kind::D => vec![Elem::new(Kind::C, e.a, e.b, 0, [CJD, 1., 0., 0.])],
                _ => vec![],
            })
            .collect();
        elems.extend(extra);
        let mut nv = 0;
        for e in elems.iter_mut() {
            if e.kind == Kind::V {
                e.br = nv;
                nv += 1;
            }
        }
        let n = nodes - 1 + nv;
        let ne = elems.len();
        Sim {
            nodes,
            elems,
            nv,
            v: vec![0.0; nodes],
            cur: vec![0.0; 2 * ne],
            a: vec![0.0; n * n],
            rhs: vec![0.0; n],
            t: 0.0,
            status: 0,
        }
    }

    fn size(&self) -> usize {
        self.nodes - 1 + self.nv
    }

    /// Advance `steps` steps of `dt`. Returns 0 ok, 1 did not converge, 2 singular.
    pub fn run(&mut self, dt: f64, steps: u32) -> i32 {
        for _ in 0..steps {
            let s = self.step_adaptive(dt, 0);
            if s != 0 {
                self.status = s;
                return s;
            }
        }
        self.status = 0;
        0
    }

    /// One step of `dt`; on a Newton failure, retry as two half steps. At the
    /// deepest level (~6 ns from a 100 us step) the step is accepted anyway and
    /// reported as status 1. That is expected at the edge of a regenerative
    /// circuit (multivibrator, latch): the switching takes ~C/gm, tens of
    /// picoseconds, and the per-step equations have a fold with no nearby
    /// root, so Newton cycles. Taking one tiny step across it moves the state
    /// onto the new branch, where the next step converges normally.
    fn step_adaptive(&mut self, dt: f64, depth: u32) -> i32 {
        let force = depth >= MAX_HALVINGS;
        match self.step(dt, force) {
            0 => 0,
            2 => 2,
            s if force => s,
            _ => {
                let a = self.step_adaptive(dt / 2.0, depth + 1);
                if a == 2 {
                    return 2;
                }
                let b = self.step_adaptive(dt / 2.0, depth + 1);
                if b == 2 {
                    return 2;
                }
                a.max(b)
            }
        }
    }

    fn step(&mut self, dt: f64, force: bool) -> i32 {
        let n = self.size();
        let t1 = self.t + dt;
        let nonlinear = self.elems.iter().any(|e| matches!(e.kind, Kind::D | Kind::Bjt));
        let saved_v = self.v.clone();
        let saved_vj: Vec<[f64; 2]> = self.elems.iter().map(|e| e.vj).collect();
        let mut x = vec![0.0; n];
        let mut status = 0;
        for it in 0..MAX_NEWTON {
            self.stamp(dt, t1);
            if !solve(&mut self.a, &mut self.rhs, n, &mut x) {
                self.v = saved_v;
                return 2;
            }
            self.v[1..].copy_from_slice(&x[..self.nodes - 1]);
            if !nonlinear {
                break;
            }
            let delta = self.update_junctions();
            if it > 0 && delta < 1e-6 {
                break;
            }
            if it == MAX_NEWTON - 1 {
                if !force {
                    // roll back: the caller retries with smaller steps
                    self.v = saved_v;
                    for (e, vj) in self.elems.iter_mut().zip(saved_vj) {
                        e.vj = vj;
                    }
                    return 1;
                }
                status = 1;
            }
        }
        self.accept(dt, &x);
        self.t = t1;
        status
    }

    /// Recompute junction voltages from the latest solution, with limiting.
    /// Returns the largest change.
    fn update_junctions(&mut self) -> f64 {
        let v = &self.v;
        let mut worst: f64 = 0.0;
        for e in self.elems.iter_mut() {
            match e.kind {
                Kind::D => {
                    let nvt = e.p[1] * VT;
                    let new = pnjlim(v[e.a] - v[e.b], e.vj[0], nvt, vcrit(nvt, e.p[0]));
                    worst = worst.max((new - e.vj[0]).abs());
                    e.vj[0] = new;
                }
                Kind::Bjt => {
                    let pol = e.p[2];
                    let vc = vcrit(VT, e.p[1]);
                    let vbe = pnjlim(pol * (v[e.b] - v[e.c]), e.vj[0], VT, vc);
                    let vbc = pnjlim(pol * (v[e.b] - v[e.a]), e.vj[1], VT, vc);
                    worst = worst.max((vbe - e.vj[0]).abs()).max((vbc - e.vj[1]).abs());
                    e.vj = [vbe, vbc];
                }
                _ => {}
            }
        }
        worst
    }

    fn stamp(&mut self, dt: f64, t1: f64) {
        let n = self.size();
        let nn = self.nodes - 1;
        self.a.iter_mut().for_each(|x| *x = 0.0);
        self.rhs.iter_mut().for_each(|x| *x = 0.0);
        let mut m = Mna { a: &mut self.a, rhs: &mut self.rhs, n };
        for k in 1..self.nodes {
            m.add(k, k, GMIN);
        }
        for e in &self.elems {
            let (ea, eb) = (e.a, e.b);
            match e.kind {
                Kind::R => m.cond(ea, eb, 1.0 / e.p[0].max(1e-6)),
                Kind::Sw => m.cond(ea, eb, 1.0 / if e.p[0] > 0.5 { R_ON } else { R_OFF }),
                Kind::C => {
                    let (g, ieq) = cap_companion(e, dt);
                    m.cond(ea, eb, g);
                    m.inj(ea, ieq);
                    m.inj(eb, -ieq);
                }
                Kind::L => {
                    let g = dt / (2.0 * e.p[0].max(1e-12));
                    m.cond(ea, eb, g);
                    let ieq = e.i_prev + g * e.v_prev;
                    m.inj(ea, -ieq);
                    m.inj(eb, ieq);
                }
                Kind::I => {
                    m.inj(ea, -e.p[0]);
                    m.inj(eb, e.p[0]);
                }
                Kind::V => {
                    let k = nn + e.br; // 0-based row
                    if ea > 0 {
                        m.a[(ea - 1) * n + k] += 1.0;
                        m.a[k * n + ea - 1] += 1.0;
                    }
                    if eb > 0 {
                        m.a[(eb - 1) * n + k] -= 1.0;
                        m.a[k * n + eb - 1] -= 1.0;
                    }
                    m.rhs[k] = source_value(&e.p, t1);
                }
                Kind::D => {
                    let (is, nvt) = (e.p[0], e.p[1] * VT);
                    let vd = e.vj[0];
                    let ex = sexp(vd / nvt);
                    let id = is * (ex - 1.0) + GMIN * vd;
                    let gd = is / nvt * ex + GMIN;
                    m.cond(ea, eb, gd);
                    let ieq = id - gd * vd;
                    m.inj(ea, -ieq);
                    m.inj(eb, ieq);
                }
                Kind::Bjt => {
                    let (c, b, em) = (e.a, e.b, e.c);
                    let (bf, is, pol) = (e.p[0], e.p[1], e.p[2]);
                    let [vbe, vbc] = e.vj;
                    let (ebe, ebc) = (sexp(vbe / VT), sexp(vbc / VT));
                    let (i_f, i_r) = (is * (ebe - 1.0), is * (ebc - 1.0));
                    let (gbe, gbc) = (is / VT * ebe, is / VT * ebc);
                    // Currents into the device in the normalised (NPN) frame.
                    let ic = i_f - i_r - i_r / BETA_R;
                    let ib = i_f / bf + i_r / BETA_R + GMIN * (vbe + vbc);
                    let jc = [gbe, -gbc - gbc / BETA_R]; // d/d(vbe, vbc)
                    let jb = [gbe / bf + GMIN, gbc / BETA_R + GMIN];
                    let (vbe_a, vbc_a) = (pol * vbe, pol * vbc);
                    let kc = pol * ic - jc[0] * vbe_a - jc[1] * vbc_a;
                    let kb = pol * ib - jb[0] * vbe_a - jb[1] * vbc_a;
                    let je = [-(jc[0] + jb[0]), -(jc[1] + jb[1])];
                    let ke = -(kc + kb);
                    for (row, j, k) in [(c, jc, kc), (b, jb, kb), (em, je, ke)] {
                        // I_row = j0 * (vb - ve) + j1 * (vb - vc) + k
                        m.add(row, b, j[0] + j[1]);
                        m.add(row, em, -j[0]);
                        m.add(row, c, -j[1]);
                        m.inj(row, -k);
                    }
                }
            }
        }
    }

    fn accept(&mut self, dt: f64, x: &[f64]) {
        let nn = self.nodes - 1;
        let v = &self.v;
        for (idx, e) in self.elems.iter_mut().enumerate() {
            let vab = v[e.a] - v[e.b];
            e.i = match e.kind {
                Kind::R => [vab / e.p[0].max(1e-6), 0.0],
                Kind::Sw => [vab / if e.p[0] > 0.5 { R_ON } else { R_OFF }, 0.0],
                Kind::C => {
                    let (g, ieq) = cap_companion(e, dt);
                    let i = g * vab - ieq;
                    e.v_prev = vab;
                    e.i_prev = i;
                    [i, 0.0]
                }
                Kind::L => {
                    let g = dt / (2.0 * e.p[0].max(1e-12));
                    let i = e.i_prev + g * (vab + e.v_prev);
                    e.v_prev = vab;
                    e.i_prev = i;
                    [i, 0.0]
                }
                Kind::V => [-x[nn + e.br], 0.0], // out of the + terminal into the circuit
                Kind::I => [e.p[0], 0.0],
                Kind::D => {
                    let nvt = e.p[1] * VT;
                    [e.p[0] * (sexp(vab / nvt) - 1.0), 0.0]
                }
                Kind::Bjt => {
                    let pol = e.p[2];
                    let (is, bf) = (e.p[1], e.p[0]);
                    let vbe = pol * (v[e.b] - v[e.c]);
                    let vbc = pol * (v[e.b] - v[e.a]);
                    let (i_f, i_r) = (is * (sexp(vbe / VT) - 1.0), is * (sexp(vbc / VT) - 1.0));
                    [pol * (i_f - i_r - i_r / BETA_R), pol * (i_f / bf + i_r / BETA_R)]
                }
            };
            self.cur[2 * idx] = e.i[0];
            self.cur[2 * idx + 1] = e.i[1];
        }
    }
}

/// The MNA matrix and right-hand side being assembled; node 0 (ground) is dropped.
struct Mna<'m> {
    a: &'m mut [f64],
    rhs: &'m mut [f64],
    n: usize,
}

impl Mna<'_> {
    fn add(&mut self, i: usize, j: usize, val: f64) {
        if i > 0 && j > 0 {
            self.a[(i - 1) * self.n + (j - 1)] += val;
        }
    }
    /// Current `val` injected into node i.
    fn inj(&mut self, i: usize, val: f64) {
        if i > 0 {
            self.rhs[i - 1] += val;
        }
    }
    fn cond(&mut self, i: usize, j: usize, g: f64) {
        self.add(i, i, g);
        self.add(j, j, g);
        self.add(i, j, -g);
        self.add(j, i, -g);
    }
}

/// Dense Gaussian elimination with partial pivoting. `a` is n*n row-major and
/// is destroyed. Returns false if the matrix is singular.
fn solve(a: &mut [f64], b: &mut [f64], n: usize, x: &mut [f64]) -> bool {
    for col in 0..n {
        let mut piv = col;
        let mut best = a[col * n + col].abs();
        for r in col + 1..n {
            let v = a[r * n + col].abs();
            if v > best {
                best = v;
                piv = r;
            }
        }
        if best < 1e-18 {
            return false;
        }
        if piv != col {
            for k in 0..n {
                a.swap(col * n + k, piv * n + k);
            }
            b.swap(col, piv);
        }
        let d = a[col * n + col];
        for r in col + 1..n {
            let f = a[r * n + col] / d;
            if f != 0.0 {
                for k in col..n {
                    a[r * n + k] -= f * a[col * n + k];
                }
                b[r] -= f * b[col];
            }
        }
    }
    for r in (0..n).rev() {
        let mut s = b[r];
        for k in r + 1..n {
            s -= a[r * n + k] * x[k];
        }
        x[r] = s / a[r * n + r];
    }
    x.iter().all(|v| v.is_finite())
}

/// Build a Sim from flat records (see the module docs).
pub fn from_records(nodes: usize, rec: &[f64]) -> Sim {
    let elems = rec
        .chunks_exact(8)
        .map(|r| {
            let kind = match r[0] as i32 {
                0 => Kind::R,
                1 => Kind::C,
                2 => Kind::L,
                3 => Kind::V,
                4 => Kind::D,
                5 => Kind::Sw,
                6 => Kind::Bjt,
                _ => Kind::I,
            };
            let node = |f: f64| (f.max(0.0) as usize).min(nodes - 1);
            Elem::new(kind, node(r[1]), node(r[2]), node(r[3]), [r[4], r[5], r[6], r[7]])
        })
        .collect();
    Sim::new(nodes.max(1), elems)
}

// ------------------------------------------------------------------ C ABI for wasm
thread_local! {
    static SIM: RefCell<Sim> = RefCell::new(Sim::new(1, Vec::new()));
    static INPUT: RefCell<Vec<f64>> = const { RefCell::new(Vec::new()) };
}

/// Reserve `len` f64 for the netlist and return where to write them.
#[no_mangle]
pub extern "C" fn input_buffer(len: u32) -> *mut f64 {
    INPUT.with(|b| {
        let mut b = b.borrow_mut();
        b.clear();
        b.resize(len as usize, 0.0);
        b.as_mut_ptr()
    })
}

/// Build the circuit from `elems` records in the input buffer; resets time and state.
#[no_mangle]
pub extern "C" fn build(nodes: u32, elems: u32) -> i32 {
    let rec = INPUT.with(|b| b.borrow()[..(elems as usize * 8)].to_vec());
    SIM.with(|s| *s.borrow_mut() = from_records(nodes as usize, &rec));
    0
}

/// Change parameter `k` (0..3) of element `i` without resetting the state.
#[no_mangle]
pub extern "C" fn set_param(i: u32, k: u32, v: f64) {
    SIM.with(|s| {
        if let Some(e) = s.borrow_mut().elems.get_mut(i as usize) {
            if k < 4 {
                e.p[k as usize] = v;
            }
        }
    });
}

/// Simulate `steps` steps of `dt` seconds. 0 ok, 1 no convergence, 2 singular (short / loop of sources).
#[no_mangle]
pub extern "C" fn run(dt: f64, steps: u32) -> i32 {
    SIM.with(|s| s.borrow_mut().run(dt, steps))
}

#[no_mangle]
pub extern "C" fn volts_ptr() -> *const f64 {
    SIM.with(|s| s.borrow().v.as_ptr())
}

/// Two values per element: the current through it (BJT: collector, base).
#[no_mangle]
pub extern "C" fn currents_ptr() -> *const f64 {
    SIM.with(|s| s.borrow().cur.as_ptr())
}

#[no_mangle]
pub extern "C" fn sim_time() -> f64 {
    SIM.with(|s| s.borrow().t)
}

#[cfg(test)]
mod tests {
    use super::*;

    fn rec(k: f64, a: usize, b: usize, c: usize, p: [f64; 4]) -> [f64; 8] {
        [k, a as f64, b as f64, c as f64, p[0], p[1], p[2], p[3]]
    }
    fn sim(nodes: usize, parts: &[[f64; 8]]) -> Sim {
        from_records(nodes, &parts.concat())
    }
    const IS_D: f64 = 1e-14;

    /// KCL residual F(v) (current leaving each node) with every device
    /// linearised exactly at v, plus the stamped matrix at that point.
    fn residual(s: &mut Sim, v: &[f64]) -> (Vec<f64>, Vec<f64>) {
        s.v.copy_from_slice(v);
        for e in s.elems.iter_mut() {
            match e.kind {
                Kind::D => e.vj = [v[e.a] - v[e.b], 0.0],
                Kind::Bjt => e.vj = [e.p[2] * (v[e.b] - v[e.c]), e.p[2] * (v[e.b] - v[e.a])],
                _ => {}
            }
        }
        s.stamp(1e-3, 0.0);
        let n = s.size();
        let f = (0..n).map(|r| (0..n).map(|c| s.a[r * n + c] * v[c + 1]).sum::<f64>() - s.rhs[r]).collect();
        (f, s.a.clone())
    }

    #[test]
    fn jacobian_matches_finite_differences() {
        for pol in [1.0, -1.0] {
            // current sources only (no branch rows): every row is a node
            let mut s = sim(5, &[
                rec(0., 1, 0, 0, [1e3; 4]), rec(0., 2, 0, 0, [1e4; 4]), rec(0., 3, 0, 0, [470.; 4]), rec(0., 4, 0, 0, [2e3; 4]),
                rec(6., 1, 2, 3, [80., 1e-14, pol, 0.]),
                rec(4., 4, 1, 0, [1e-18, 2., 0., 0.]),
            ]);
            let v0 = [0.0, 0.3 * pol, 0.68 * pol, 0.05 * pol, 2.1 * pol];
            let (f0, a) = residual(&mut s, &v0);
            let n = 4;
            for c in 0..n {
                let mut v = v0;
                let h = 1e-7;
                v[c + 1] += h;
                let (f1, _) = residual(&mut s, &v);
                for r in 0..n {
                    let fd = (f1[r] - f0[r]) / h;
                    let an = a[r * n + c];
                    assert!((fd - an).abs() <= 1e-4 * an.abs().max(1e-6), "pol={pol} d F{r} / d v{c}: fd={fd:e} stamped={an:e}");
                }
            }
        }
    }

    #[test]
    fn rc_charging_matches_exponential() {
        // 5 V -> 1k -> node 2 -> 1 uF -> gnd; tau = 1 ms
        let mut s = sim(3, &[rec(3., 1, 0, 0, [5., 0., 0., 0.]), rec(0., 1, 2, 0, [1e3; 4]), rec(1., 2, 0, 0, [1e-6; 4])]);
        assert_eq!(s.run(1e-6, 1000), 0);
        let expect = 5.0 * (1.0 - (-1.0f64).exp());
        assert!((s.v[2] - expect).abs() < 2e-3, "vc={} expect={}", s.v[2], expect);
    }

    #[test]
    fn lc_rings_at_resonance() {
        // 1 V step into 1 ohm + 1 mH + 1 uF: f0 = 5033 Hz
        let mut s = sim(4, &[
            rec(3., 1, 0, 0, [1., 0., 0., 0.]),
            rec(0., 1, 2, 0, [1.; 4]),
            rec(2., 2, 3, 0, [1e-3; 4]),
            rec(1., 3, 0, 0, [1e-6; 4]),
        ]);
        let dt = 1e-7;
        let (mut prev, mut crossings) = (-1.0, Vec::new());
        for i in 0..20000 {
            s.run(dt, 1);
            let y = s.v[3] - 1.0;
            if prev < 0.0 && y >= 0.0 && i > 0 {
                crossings.push(i as f64 * dt);
            }
            prev = y;
        }
        let period = (crossings[3] - crossings[1]) / 2.0;
        let f0 = 1.0 / (2.0 * std::f64::consts::PI * (1e-3f64 * 1e-6).sqrt());
        let fd = (f0 * f0 - (1.0 / (2.0 * 1e-3) / (2.0 * std::f64::consts::PI)).powi(2)).sqrt();
        assert!((1.0 / period - fd).abs() / fd < 0.005, "f={} expect {}", 1.0 / period, fd);
    }

    #[test]
    fn diode_operating_point_satisfies_kcl() {
        let mut s = sim(3, &[rec(3., 1, 0, 0, [5., 0., 0., 0.]), rec(0., 1, 2, 0, [1e3; 4]), rec(4., 2, 0, 0, [IS_D, 1., 0., 0.])]);
        assert_eq!(s.run(1e-6, 200), 0);
        let vd = s.v[2];
        let ir = (5.0 - vd) / 1e3;
        let id = IS_D * ((vd / VT).exp() - 1.0);
        assert!((0.65..0.75).contains(&vd), "vd={vd}");
        assert!((ir - id).abs() / ir < 1e-5, "ir={ir} id={id}");
    }

    #[test]
    fn red_led_drops_about_two_volts() {
        let mut s = sim(3, &[rec(3., 1, 0, 0, [9., 0., 0., 0.]), rec(0., 1, 2, 0, [470.; 4]), rec(4., 2, 0, 0, [1e-20, 1.9, 0., 0.])]);
        assert_eq!(s.run(1e-6, 200), 0);
        assert!((1.8..2.3).contains(&s.v[2]), "vled={}", s.v[2]);
    }

    #[test]
    fn npn_active_gain_and_saturation() {
        // Active: Rb = 1M from 5 V, Rc = 1k; Ic / Ib should be beta.
        let parts = |rb: f64| {
            vec![
                rec(3., 1, 0, 0, [5., 0., 0., 0.]),
                rec(0., 1, 2, 0, [rb; 4]),
                rec(0., 1, 3, 0, [1e3; 4]),
                rec(6., 3, 2, 0, [100., 1e-14, 1., 0.]),
            ]
        };
        let mut s = sim(4, &parts(1e6));
        assert_eq!(s.run(1e-6, 200), 0);
        let (ic, ib) = (s.elems[3].i[0], s.elems[3].i[1]);
        assert!((ic / ib - 100.0).abs() < 2.0, "gain={}", ic / ib);
        // Saturated: Rb = 4.7k, Vce must collapse.
        let mut s = sim(4, &parts(4.7e3));
        assert_eq!(s.run(1e-6, 200), 0);
        assert!(s.v[3] < 0.2, "vce={}", s.v[3]);
    }

    #[test]
    fn pnp_mirrors_npn() {
        // PNP high-side: emitter at 5 V, base pulled to ground via 1M, collector to ground via 1k.
        let mut s = sim(4, &[
            rec(3., 1, 0, 0, [5., 0., 0., 0.]),
            rec(0., 2, 0, 0, [1e6; 4]),
            rec(0., 3, 0, 0, [1e3; 4]),
            rec(6., 3, 2, 1, [100., 1e-14, -1., 0.]),
        ]);
        assert_eq!(s.run(1e-6, 200), 0);
        let (ic, ib) = (s.elems[3].i[0], s.elems[3].i[1]);
        assert!(ic < 0.0 && ib < 0.0, "currents flow out of a PNP's C and B: ic={ic} ib={ib}");
        assert!((ic / ib - 100.0).abs() < 2.0, "gain={}", ic / ib);
    }

    #[test]
    fn half_wave_rectifier_peak() {
        let mut s = sim(3, &[rec(3., 1, 0, 0, [10., 50., 0., 1.]), rec(4., 1, 2, 0, [IS_D, 1., 0., 0.]), rec(0., 2, 0, 0, [1e3; 4])]);
        let mut peak: f64 = 0.0;
        let mut low: f64 = 0.0;
        for _ in 0..4000 {
            assert_eq!(s.run(1e-5, 1), 0);
            peak = peak.max(s.v[2]);
            low = low.min(s.v[2]);
        }
        assert!((9.2..9.5).contains(&peak), "peak={peak}");
        assert!(low > -1e-3, "reverse leak {low}");
    }

    #[test]
    fn current_source_and_switch() {
        // 1 mA into 1k -> 1 V
        let mut s = sim(2, &[rec(7., 0, 1, 0, [1e-3; 4]), rec(0., 1, 0, 0, [1e3; 4])]);
        s.run(1e-6, 1);
        assert!((s.v[1] - 1.0).abs() < 1e-6, "v={}", s.v[1]);
        // 1 V through a switch into 1k: closed -> ~1 V, open -> ~0
        let mut s = sim(3, &[rec(3., 1, 0, 0, [1., 0., 0., 0.]), rec(5., 1, 2, 0, [1., 0., 0., 0.]), rec(0., 2, 0, 0, [1e3; 4])]);
        s.run(1e-6, 1);
        assert!((s.v[2] - 1.0).abs() < 1e-4, "v={}", s.v[2]);
        s.elems[1].p[0] = 0.0;
        s.run(1e-6, 1);
        assert!(s.v[2].abs() < 1e-5, "v={}", s.v[2]);
    }

    #[test]
    fn parallel_sources_are_singular() {
        let mut s = sim(2, &[rec(3., 1, 0, 0, [5., 0., 0., 0.]), rec(3., 1, 0, 0, [3., 0., 0., 0.])]);
        assert_eq!(s.run(1e-6, 1), 2);
    }
}
