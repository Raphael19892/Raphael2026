// Groovy, baby: round seventies flowers, painted with closures.
def N = 24

// Shortest signed step on wrapping paper.
def wrap = { int d -> ((d % N + N + 12) % N) - 12 }

// Only one quarter of the flower is drawn, from the eye outwards; abs() folds out the rest.
def quarter = ['33....',
               '3.211.',
               '.22111',
               '.11211',
               '.11111',
               '..111.']

// One flower: a closure from offset to colour, with its two tones swapped on request.
def flower = { swap ->
    { dx, dy ->
        def (ax, ay) = [Math.abs(dx), Math.abs(dy)]
        if (ax > 5 || ay > 5) return '.'
        def c = quarter[ay][ax]
        swap && c in ['1', '2'] ? (c == '1' ? '2' : '1') : c
    }
}

def plants = [
    [at: [6, 6],   paint: flower(false)],
    [at: [18, 18], paint: flower(true)],
]

// Small four-leaf sprigs fill the two empty corners.
def sprig = { dx, dy -> Math.abs(dx) == Math.abs(dy) && Math.abs(dx) in 1..2 }
def sprigs = [[18, 6], [6, 18]]

def colourAt = { x, y ->
    for (plant in plants) {
        def (cx, cy) = plant.at
        def c = plant.paint(wrap(x - cx), wrap(y - cy))
        if (c != '.') return c
    }
    for (p in sprigs) {
        def (dx, dy) = [wrap(x - p[0]), wrap(y - p[1])]
        if (sprig(dx, dy)) return 1
        if (dx == 0 && dy == 0) return 3
    }
    0
}

(0..<N).each { y ->
    println((0..<N).collect { x -> colourAt(x, y) }.join())
}
