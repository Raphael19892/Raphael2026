// Every shape has its proper hole, and the compiler checks that none is forgotten.
type Shape = "circle" | "square" | "triangle" | "diamond";
type Ink = 0 | 1 | 2 | 3;

function never(x: never): never {
  throw new Error(`unknown shape ${x}`);
}

// Is (dx, dy), measured from the centre, inside the shape of size n?
function contains(shape: Shape, n: number, dx: number, dy: number): boolean {
  const [ax, ay] = [Math.abs(dx), Math.abs(dy)];
  switch (shape) {
    case "circle":
      return ax * ax + ay * ay <= n * n + n * 0.8;
    case "square":
      return Math.max(ax, ay) <= n;
    case "triangle":
      return ay <= n && ax <= Math.ceil((dy + n) / 2);
    case "diamond":
      return ax + ay <= n;
    default:
      return never(shape);
  }
}

// two by two on the wall, each shape in a cell of its own
const shapes: readonly Shape[][] = [["circle", "square"], ["triangle", "diamond"]];

function paint(x: number, y: number): Ink {
  const shape = shapes[Math.floor(y / 12)][Math.floor(x / 12)];
  const [dx, dy] = [(x % 12) - 5, (y % 12) - 5];
  // the outline is the hole, the solid heart is the peg that fits it
  if (contains(shape, 2, dx, dy)) return dx === 0 && dy === 0 ? 3 : 1;
  const hole = contains(shape, 5, dx, dy) && !contains(shape, 4, dx, dy);
  return hole ? 2 : 0;
}

const line = (y: number) => Array.from({ length: 24 }, (_, x) => paint(x, y)).join("");
console.log(Array.from({ length: 24 }, (_, y) => line(y)).join("\n"));
