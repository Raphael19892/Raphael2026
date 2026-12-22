// The sign of Rust is a gear, so this floor is one gear train that runs around the whole tower.
// A large wheel turns around every second window; smaller ones carry the motion past the others.
use std::f64::consts::PI;

// Tones from the middle outward: each ring ends at a radius, the last one carries the teeth.
type Rings = &'static [(f64, u8)];
const WHEEL: Rings = &[(6.3, 0), (7.3, 2), (8.3, 3), (99.0, 1)];
const MIDDLE: Rings = &[(2.6, 2), (3.6, 1), (99.0, 3)];
const SMALL: Rings = &[(1.3, 4), (2.4, 2), (99.0, 3)];

#[derive(Clone, Copy)]
struct Gear {
    x: f64,
    y: f64,
    teeth: f64,
    turn: f64,
    rings: Rings,
}

// Radius per tooth, times two. This size makes a train that rises and falls by 18 degrees
// come back to the same height every 32 tiles.
fn module() -> f64 {
    32.0 / (25.0 * (PI / 10.0).cos())
}

impl Gear {
    /// The next gear of the train, set at an angle and turned until its teeth fall into the gaps.
    fn drive(&self, teeth: f64, angle: f64, rings: Rings) -> Gear {
        let reach = (self.teeth + teeth) * module() / 2.0;
        let turn = angle + PI - ((self.turn - angle) * self.teeth + PI) / teeth;
        let (x, y) = (self.x + reach * angle.cos(), self.y + reach * angle.sin());
        Gear { x, y, teeth, turn, rings }
    }

    /// Tone at a point, or None where the gear is not.
    fn tone(&self, x: f64, y: f64) -> Option<u8> {
        let (dx, dy) = (x - self.x, y - self.y);
        let radius = dx.hypot(dy);
        let height = radius / module() - self.teeth / 2.0; // -1 between the teeth, 0.9 at the tip
        let step = ((dy.atan2(dx) - self.turn) * self.teeth / (2.0 * PI)).rem_euclid(1.0);
        let tooth = (step - 0.5).abs() > 0.27 + 0.07 * height;
        if height > 0.9 || (height > -1.0 && !tooth) {
            return None;
        }
        self.rings.iter().find(|ring| radius < ring.0).map(|ring| ring.1)
    }
}

fn main() {
    let mut train = vec![Gear { x: 8.0, y: 12.0, teeth: 16.0, turn: 0.0, rings: WHEEL }];
    for pair in 0..30 {
        let up = if pair % 2 == 0 { -PI / 10.0 } else { PI / 10.0 };
        let wheel = train[train.len() - 1];
        let middle = wheel.drive(9.0, up, MIDDLE);
        train.extend([wheel.drive(7.0, -1.8 * up, SMALL), middle, middle.drive(16.0, -up, WHEEL)]);
    }
    for y in 0..24 {
        let tone = |x| train.iter().find_map(|gear| gear.tone(x as f64 + 0.5, y as f64 + 0.5));
        let row: String = (0..960).map(|x| char::from(b'0' + tone(x).unwrap_or(0))).collect();
        println!("{row}");
    }
}
