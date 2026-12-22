// Mars and its two moons: D's standard library is named Phobos, after one of them.
// The other is Deimos. The whole paper is one lazy pipeline of ranges.
import std.algorithm : map, each;
import std.range : iota, chunks;
import std.array : array;
import std.stdio : writeln;

enum N = 24;

// Shortest signed distance on a wrapping paper.
int wrap(int d) { return (d % N + N + N / 2) % N - N / 2; }

// Squared distance from tile (x, y) to a point given in half tiles.
int dist(int x, int y, int cx, int cy)
{
    immutable dx = wrap(x - cx), dy = wrap(y - cy);
    return dx * dx + dy * dy;
}

char tile(int x, int y, int px, int py)
{
    // The planet: lit from the upper left, with a crescent of shade and three craters.
    if (dist(x, y, px, py) <= 18)
    {
        if (dist(x, y, px - 2, py - 1) == 0 || dist(x, y, px + 1, py + 1) == 0
            || dist(x, y, px - 1, py + 2) == 0) return '2';
        return dist(x, y, px - 2, py - 2) > 30 ? '2' : '1';
    }
    // Phobos, the bigger and nearer moon.
    if (dist(x, y, px + 7, py - 6) <= 5) return '3';
    if (dist(x, y, px - 7, py + 6) <= 1) return '2';   // Deimos, small and far
    return '.';
}

void main()
{
    // Two planets in a half-drop repeat, and a few faint stars between them.
    iota(N * N)
        .map!((i) {
            immutable x = i % N, y = i / N;
            foreach (p; [[6, 6], [18, 18]])
            {
                immutable c = tile(x, y, p[0], p[1]);
                if (c != '.') return c;
            }
            immutable star = [[18, 6], [6, 18]];
            foreach (s; star)
                if (dist(x, y, s[0], s[1]) == 1) return '2';
                else if (dist(x, y, s[0], s[1]) == 0) return '3';
            return '0';
        })
        .array
        .chunks(N)
        .each!writeln;
}
