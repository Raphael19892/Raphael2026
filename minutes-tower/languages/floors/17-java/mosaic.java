import java.util.ArrayList;
import java.util.Arrays;
import java.util.List;

/** Coffee for the whole floor. Every cup and every curl is an object that draws itself. */
class CoffeeBreak {
    public static void main(String[] args) {
        Wall wall = new Wall();
        List<Drawable> breakfast = new ArrayList<>();
        for (int guest = 0; guest < 60; guest++) {
            boolean odd = guest % 2 == 1;
            breakfast.add(new Curl(16 * guest, odd));
            breakfast.add(new Cup(16 * guest, odd, odd ? '4' : '3', odd ? '3' : '4'));
        }
        breakfast.forEach(thing -> thing.drawOn(wall));
        System.out.print(wall);
    }
}

interface Drawable {
    void drawOn(Wall wall);
}

/** The wall knows only how to be painted; its lowest row is the table top. */
class Wall {
    private final char[][] tiles = new char[24][960];

    Wall() {
        for (char[] row : tiles) Arrays.fill(row, '0');
        Arrays.fill(tiles[23], '2');
    }

    /** Paints sixteen tiles centred on a pillar, or their mirror image; a blank paints nothing. */
    void stamp(int pillar, int y, boolean mirrored, String row) {
        for (int i = 0; i < row.length(); i++) {
            int x = pillar - 8 + (mirrored ? 15 - i : i);
            if (row.charAt(i) != ' ') tiles[y][Math.floorMod(x, 960)] = row.charAt(i);
        }
    }

    @Override public String toString() {
        StringBuilder all = new StringBuilder();
        for (char[] row : tiles) all.append(row).append('\n');
        return all.toString();
    }
}

record Cup(int pillar, boolean mirrored, char glaze, char spot) implements Drawable {
    private static final String[] SHAPE = {
        "   22222222", "  ############", "  ####**####  #", "   ###**######", " 111######111"};

    public void drawOn(Wall wall) {
        for (int i = 0; i < SHAPE.length; i++)
            wall.stamp(pillar, 19 + i, mirrored, SHAPE[i].replace('#', glaze).replace('*', spot));
    }
}

/** Two wisps climb side by side between the windows and curl away from each other at the top. */
record Curl(int pillar, boolean mirrored) implements Drawable {
    private static final String[] TOP = {
        "   3333    11", "  333333  1  1", "  33  333 1 11", "  333  33 1", "   33  33 1"};

    public void drawOn(Wall wall) {
        for (int y = 0; y < TOP.length; y++) wall.stamp(pillar, y, mirrored, TOP[y]);
        for (int y = 5; y < 19; y++) {
            int sway = (int) Math.round(1.3 * Math.cos((y - 5) * 2 * Math.PI / 7));
            wall.stamp(pillar, y, mirrored, " ".repeat(6 + sway) + "33 1");
        }
    }
}
