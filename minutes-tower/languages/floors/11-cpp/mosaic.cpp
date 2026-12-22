// Plus signs, of course. They interlock over the whole wall without leaving a single hole.
// The compiler lays every tile. When the program starts, there is nothing left to do but print.
#include <array>
#include <cstdio>
#include <functional>

constexpr int wide = 960, high = 24, arm = 3;           // the arms of a plus are 3 tiles thick
using Wall = std::array<std::array<char, wide + 1>, high>;

struct Point { int x, y; };

constexpr int mod(int a, int n) { return (a % n + n) % n; }

// The middle of the plus that covers a square: the square itself or one of its four neighbours.
// Exactly one of the five always fits, which is why pluses tile a wall. If not, no compiling.
constexpr Point middle(Point p) {
    constexpr std::plus add;
    constexpr Point steps[] = {{0, 0}, {1, 0}, {-1, 0}, {0, 1}, {0, -1}};
    for (auto [dx, dy] : steps)
        if (Point m{add(p.x, dx), add(p.y, dy)}; mod(2 * m.x - m.y, 5) == 0) return m;
    throw "a hole in the wall";
}

constexpr char tile(int x, int y) {
    const Point m = middle({x / arm, y / arm});
    if (mod((3 * m.x + m.y) / 5, 2)) return '0';        // all four neighbours of a plus stay bare
    const int dx = x - m.x * arm - 1, dy = y - m.y * arm - 1;
    if (dx == 0 && dy == 0) return '4';                               // every plus has a heart
    const bool sign = dx * dy == 0 && -4 < dx + dy && dx + dy < 4;    // and a thin + inside
    const bool pale = mod((m.x + 7 * m.y) / 10, 4) == 0;              // one plus in four
    return pale ? (sign ? '2' : '1') : (sign ? '3' : '2');
}

constexpr Wall weave() {
    Wall wall{};
    for (int y = 0; y < high; y++)
        for (int x = 0; x < wide; x++) wall[y][x] = tile(x, y);
    return wall;
}

constexpr int bare(const Wall& wall) {
    int count = 0;
    for (const auto& row : wall)
        for (char c : row) count += c == '0';
    return count;
}

constexpr Wall wall = weave();
static_assert(bare(wall) * 2 == wide * high, "coloured and bare pluses must share the wall evenly");

int main() {
    for (const auto& row : wall) std::puts(row.data());
}
