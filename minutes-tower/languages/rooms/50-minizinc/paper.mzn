% Seven square tiles packed into a 12 by 12 box, not one cell wasted.
% The solver finds the places; the drawing leaves a thin line between neighbours.
include "diffn.mzn";

int: side = 12;
set of int: Tiles = 1..7;
array[Tiles] of int: size = [6, 6, 6, 3, 3, 3, 3];

array[Tiles] of var 0..side-1: x;
array[Tiles] of var 0..side-1: y;

constraint forall(t in Tiles)(x[t] + size[t] <= side /\ y[t] + size[t] <= side);
constraint diffn(x, y, size, size);

% the big tiles claim three corners; the small twins are asked for in reading order
constraint x[1] = 0 /\ y[1] = 0 /\ x[2] = 6 /\ y[2] = 6 /\ x[3] = 6 /\ y[3] = 0;
constraint forall(t in 4..6)(y[t] * side + x[t] < y[t+1] * side + x[t+1]);

solve :: int_search(x ++ y, input_order, indomain_min) satisfy;

% colour of cell (i, j) inside tile t; the last row and column of a tile stay empty
function int: ink(int: t, int: i, int: j, int: s) =
  if i = s - 1 \/ j = s - 1 then 0
  elseif s = 6 then (if i = 2 /\ j = 2 then 3 elseif abs(i - 2) + abs(j - 2) = 2 then 2
                     else 1 endif)
  else 2
  endif;

function int: cell(int: px, int: py) =
  if (px div side) != (py div side) then
    % the free quarters carry one small waiting tile
    (if (px mod side) in 4..6 /\ (py mod side) in 4..6 then
       (if (px mod side) = 5 /\ (py mod side) = 5 then 3 else 2 endif)
     else 0 endif)
  else
    sum(t in Tiles)(
      let { int: i = (px mod side) - fix(x[t]), int: j = (py mod side) - fix(y[t]) } in
      if i in 0..size[t]-1 /\ j in 0..size[t]-1 then ink(t, i, j, size[t]) else 0 endif)
  endif;

output [ show(cell(px, py)) ++ (if px = 23 then "\n" else "" endif) | py, px in 0..23 ];
