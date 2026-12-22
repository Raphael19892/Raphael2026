// A sonnet is a love poem, so the wall grows roses.
local rose = [
  '...111...',
  '.1122211.',
  '.1211121.',
  '121222121',
  '121231121',
  '121211121',
  '.1122221.',
  '.1111111.',
  '...111...',
];

// a leaf, and its mirror for the other side
local leaf = ['..2.', '.222', '222.', '22..'];
local mirror(art) = [std.join('', std.reverse(std.stringChars(row))) for row in art];

local stamp(art, left, top) = {
  [((top + y) % 24) + ':' + ((left + x) % 24)]: art[y][x]
  for y in std.range(0, std.length(art) - 1)
  for x in std.range(0, std.length(art[0]) - 1)
  if art[y][x] != '.'
};

local bud = ['.1.', '131', '.1.'];

// one bouquet: two leaves peeping out from behind a rose
local bouquet(shift) =
  stamp(leaf, shift + 0, shift + 7) +
  stamp(mirror(leaf), shift + 7, shift + 7) +
  stamp(rose, shift + 1, shift + 0);

local wall = bouquet(0) + bouquet(12) + stamp(bud, 17, 5) + stamp(bud, 5, 17);

std.join('\n', [
  std.join('', [std.get(wall, y + ':' + x, '0') for x in std.range(0, 23)])
  for y in std.range(0, 23)
])
