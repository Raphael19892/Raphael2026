// Haxe: a honeycomb of hexagons, with honey in some of the cells.
class Paper {
    static inline var SIZE = 24;

    static function wrap(v:Int, n:Int):Int
        return ((v % n) + n) % n;

    // The wax walls. Rows of cells repeat every 6 tiles, shifted by half a cell each time.
    static function wall(x:Int, y:Int):Bool {
        var shift = wrap(Std.int(y / 6), 2) * 4;
        return switch [wrap(x - shift, 8), y % 6] {
            case [3 | 4 | 5, 0]: true;
            case [1 | 2 | 6 | 7, 1]: true;
            case [0, row] if (row >= 2): true;
            default: false;
        }
    }

    // Honey, as a picture of one full cell, seen from its top left wall.
    // Honey, as a picture of one full cell, seen from its top left wall.
    static var honey = [
        "........",
        "...222..",
        ".2322222",
        ".3222222",
        ".2222222",
        ".2222222",
        "..22222.",
    ];

    static function tile(x:Int, y:Int):String {
        if (wall(x, y))
            return "1";
        for (cell in [{x: 0, y: 0}, {x: 8, y: 12}]) {
            var dx = wrap(x - cell.x, SIZE), dy = wrap(y - cell.y, SIZE);
            if (dy < honey.length && dx < 8 && honey[dy].charAt(dx) != ".")
                return honey[dy].charAt(dx);
        }
        return "0";
    }

    static function main() {
        for (y in 0...SIZE)
            Sys.println([for (x in 0...SIZE) tile(x, y)].join(""));
    }
}
