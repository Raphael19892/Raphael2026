// A trellis of sharp signs, woven with LINQ.
using System;
using System.Linq;

const int N = 24;

// One sharp: two upright strings (1) and two slanted beams (2) that weave through them.
string[] sharp =
{
    "...1...1...",
    "...1...1.22",
    "...1..2222.",
    "...22222...",
    ".222...1...",
    "...1...1...",
    "...1...1.22",
    "...1..2222.",
    "...22222...",
    ".222...1...",
    "...1...1...",
};

// Half-drop repeat: the same sign again, half a tile across and half a tile down.
var stamps =
    from corner in new[] { (x: 0, y: 0), (x: 12, y: 12) }
    from row in sharp.Select((text, y) => (text, y))
    from ch in row.text.Select((c, x) => (c, x))
    where ch.c != '.'
    select (key: (x: (corner.x + ch.x) % N, y: (corner.y + row.y) % N), ink: ch.c);

var paint = stamps.ToDictionary(p => p.key, p => p.ink);

// Little knots where the lattice crosses between the signs.
int Wrap(int v) => ((v % N) + N) % N;
var knots =
    (from c in new[] { (x: 17, y: 5), (x: 5, y: 17) }
     from dx in Enumerable.Range(-2, 5)
     from dy in Enumerable.Range(-2, 5)
     let d = Math.Abs(dx) + Math.Abs(dy)
     where d == 0 || d == 2
     select (key: (Wrap(c.x + dx), Wrap(c.y + dy)), ink: d == 0 ? '3' : '2'))
    .ToDictionary(k => k.key, k => k.ink);

var picture =
    from y in Enumerable.Range(0, N)
    select string.Concat(
        from x in Enumerable.Range(0, N)
        select paint.TryGetValue((x, y), out var c) ? c
             : knots.TryGetValue((x, y), out var k) ? k : '0');

Console.WriteLine(string.Join("\n", picture));
