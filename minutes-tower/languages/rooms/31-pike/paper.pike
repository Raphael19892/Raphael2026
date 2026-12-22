// Pike swimming among reeds. A pike is a long river fish: flat snout, fins far back.

constant fish = ({        // dots are water, facing left
  "........222....",
  ".....111111...1",
  "..131111111..11",
  ".1111.11.111111",
  "...2222222...11",
  ".....22222....1",
  "........22.....",
});

constant reeds = ({       // two cattails and their blades
  ".11....",
  ".11.11.",
  ".11.11.",
  ".2..11.",
  ".2...2.",
  ".2...2.",
  "2.2.2..",
  ".22.2..",
  "..222..",
  "..22...",
});

array(array(int)) tile = map(allocate(24), lambda(int y) { return allocate(24); });

// paint a picture with its corner at (left, top), wrapping around the edges
void paint(array(string) picture, int left, int top)
{
  foreach (picture; int y; string row)
    foreach (row / 1; int x; string c)
      if (c != ".")
        tile[(top + y) % 24][(left + x) % 24] = (int)c;
}

int main()
{
  foreach (({ 0, 12 }), int drop) {          // half drop
    paint(fish, drop, drop + 2);
    paint(reeds, drop + 16, drop + 1);
  }
  foreach (tile, array(int) row)
    write("%{%d%}\n", row);
  return 0;
}
