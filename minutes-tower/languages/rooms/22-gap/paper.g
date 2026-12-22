# A rosette from the dihedral group of the square. Only one eighth of it is
# written down: the orbit of each seed under the group gives all the rest.
quarterTurn := [[0, -1], [1, 0]];
mirror      := [[1, 0], [0, -1]];
D8 := Group(quarterTurn, mirror);

wall := List([1 .. 24], i -> ListWithIdenticalEntries(24, 0));
Bloom := function(centre, seeds, colour)
  local seed, p;
  for seed in seeds do
    for p in Orbit(D8, seed, OnPoints) do
      wall[(centre[2] + p[2]) mod 24 + 1][(centre[1] + p[1]) mod 24 + 1] := colour;
    od;
  od;
end;

for c in [[6, 6], [18, 18]] do
  Bloom(c, [[0, 0]], 3);
  Bloom(c, [[1, 0], [1, 1]], 2);
  Bloom(c, [[3, 0], [4, 0], [5, 0], [4, 1]], 1);       # four round petals
  Bloom(c, [[3, 3], [4, 4], [4, 3]], 1);               # four between them
  Bloom(c, [[5, 2], [6, 0]], 2);
od;
for c in [[18, 6], [6, 18]] do                         # small buds in the gaps
  Bloom(c, [[0, 0]], 3);
  Bloom(c, [[1, 1], [2, 2]], 2);
od;

for row in wall do
  Print(Concatenation(List(row, String)), "\n");
od;
QUIT;
