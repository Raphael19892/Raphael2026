// The event loop, drawn: one long ribbon loops the loop around every window.
// One lap is a list of points; the third number says if the stretch that starts there runs on top.
const LAP = [
  [-6, 22, 0], [3, 22, 1], [8, 22, 1], [11, 21, 1], [14, 18, 0], [18, 14, 0], [18, 7, 1],
  [13, 2, 1], [3, 2, 0], [-2, 7, 0], [-2, 14, 1], [2, 18, 1], [5, 21, 0], [8, 22, 0], [10, 22, 0],
];
const WIDTH = 960, HEIGHT = 24, WINDOW = 16;

// Color of the ribbon at a distance from its middle: outer edge, inner edge, shadow.
const FRONT = [3, 1, 2], BACK = [1, 2, 2];
const paint = (offset, lap) => (lap % 2 ? BACK : FRONT)[Math.floor(offset) + 1];

function* stretches(x) {
  const here = Math.floor(x / WINDOW);
  for (let lap = here - 2; lap <= here + 2; lap++)
    for (let i = 1; i < LAP.length; i++) {
      const [ax, ay, over] = LAP[i - 1], [bx, by] = LAP[i];
      yield { ax: ax + lap * WINDOW, ay, dx: bx - ax, dy: by - ay, over, lap: lap + 60 };
    }
}

const tile = (x, y) => {
  let top = { height: -1, distance: 9, color: 0 };
  for (const { ax, ay, dx, dy, over, lap } of stretches(x)) {
    const px = x + 0.5 - ax, py = y + 0.5 - ay;
    const along = Math.min(1, Math.max(0, (px * dx + py * dy) / (dx * dx + dy * dy)));
    const gx = px - along * dx, gy = py - along * dy;
    const distance = Math.hypot(gx, gy), offset = distance * Math.sign(gx * dy - gy * dx);
    if (distance > 1 && !(offset > 0 && offset <= 2 && along > 0 && along < 1)) continue;
    const height = over - (distance > 1 ? 0.5 : 0);
    if (height > top.height || (height === top.height && distance < top.distance))
      top = { height, distance, color: paint(offset, lap) };
  }
  return top.color;
};

// Events wait in the pillars: three, two, one, none, and the queue fills up again.
const waiting = (x, y) => {
  const pillar = Math.round((x + 0.5) / WINDOW), slot = Math.floor((y - 7) / 3);
  const inside = Math.abs(x + 0.5 - pillar * WINDOW) < 1 && y >= 7 && (y - 7) % 3 < 2;
  return inside && slot < 3 - (pillar % 4);
};

// One row per turn of the event loop, and each turn schedules the next.
const turn = y => {
  if (y === HEIGHT) return;
  console.log(Array.from({ length: WIDTH }, (_, x) => (waiting(x, y) ? 4 : tile(x, y))).join(""));
  setImmediate(turn, y + 1);
};
turn(0);
