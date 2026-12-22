# The game of Nim: heaps of 1, 3 and 5 matches, waiting for the first move.

const
  side = 24
  heaps = [1, 3, 5]
  match = ["33", "12", "12", "12"]   # head on top, then lit and shaded wood

type Board = array[side, array[side, char]]

template put(board: var Board; x, y: int; ink: char) =
  board[(y + side) mod side][(x + side) mod side] = ink

template halfDrop(x, y: untyped; body: untyped) =
  ## run the body at the origin and again half a tile away
  for shift in [0, side div 2]:
    let
      x {.inject.} = shift
      y {.inject.} = shift
    body

func build(): Board =
  for row in result.mitems:
    for cell in row.mitems: cell = '0'
  halfDrop(left, top):
    for row, count in heaps:
      for k in 0 ..< count:
        let x = left + 5 - count + 2 * k + (k - count div 2)
        for dy, slice in match:
          for dx, ink in slice:
            result.put(x + dx, top + 5 * row + dy, ink)

const paper = build()         # the whole wall is computed at compile time

for row in paper:
  var line = ""
  for c in row: line.add c
  echo line
