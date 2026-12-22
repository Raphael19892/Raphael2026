// A Selbu rose, the eight-pointed star of Nordic knitting, stitched by GObject classes.
public abstract class Motif : Object {
    public abstract int stitch (int x, int y);
}

public class SelbuRose : Motif {
    // One quarter of the star, from the centre outwards; the other three are mirrors.
    private const string[] QUARTER = { ".###..", "#..##.", "##.###", "###..#", ".##...", "..#..." };

    public override int stitch (int x, int y) {
        int u = x < 6 ? 5 - x : x - 6;
        int v = y < 6 ? 5 - y : y - 6;
        if (u == 0 && v == 0) return 3;
        return QUARTER[v][u] == '#' ? 1 : 0;
    }
}

public class Snowflake : Motif {
    public override int stitch (int x, int y) {
        int dx = (2 * x - 11).abs () / 2;
        int dy = (2 * y - 11).abs () / 2;
        if (dx + dy == 0) return 1;
        if (dx + dy == 3 || (dx == 0 && dy == 1) || (dy == 0 && dx == 1)) return 2;
        return 0;
    }
}

public class Knitting : Object {
    public Motif star { get; construct; }
    public Motif flake { get; construct; }

    public Knitting (Motif star, Motif flake) {
        Object (star: star, flake: flake);
    }

    public string row (int y) {
        var line = new StringBuilder ();
        for (int x = 0; x < 24; x++) {
            Motif m = (x / 12 == y / 12) ? star : flake;
            line.append (m.stitch (x % 12, y % 12).to_string ());
        }
        return line.str;
    }
}

void main () {
    var knit = new Knitting (new SelbuRose (), new Snowflake ());
    for (int y = 0; y < 24; y++) print ("%s\n", knit.row (y));
}
