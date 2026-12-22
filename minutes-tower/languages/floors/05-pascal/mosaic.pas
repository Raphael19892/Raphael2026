{ Five o'clock. The language is named after Blaise Pascal, and so is this triangle:
  every number is the sum of its two neighbours above. Glaze only the odd numbers
  and triangles appear inside triangles. Here it hangs upside down, like a pennant. }
program Pennants;

const
  Width  = 960;
  Height = 24;
  Rows   = 8;

type
  Glaze = 0..4;

var
  wall: array[0..Height - 1, 0..Width - 1] of Glaze;
  pascal: array[0..Rows - 1, -1..Rows] of integer;   { with a border of zeros }
  i, k, x, y: integer;

procedure Triangle(centre, top, size: integer; colour: Glaze);
var
  x, y: integer;
begin
  for y := 0 to size - 1 do
    for x := centre - size + y to centre + size - 1 - y do
      wall[top + y, (x + Width) mod Width] := colour
end;

procedure Pennant(centre, size: integer; colour: Glaze);
var
  n, k: integer;
begin
  Triangle(centre, 0, Rows * size, 2);                        { dark cloth }
  for n := 0 to Rows - 1 do
    for k := 0 to n do
      if odd(pascal[n, k]) then                               { bright lace }
        Triangle(centre + (2 * k - n) * size, (Rows - 1 - n) * size, size, colour)
end;

begin
  pascal[0, 0] := 1;
  for i := 1 to Rows - 1 do
    for k := 0 to i do
      pascal[i, k] := pascal[i - 1, k - 1] + pascal[i - 1, k];

  for i := 0 to 9 do
  begin
    Pennant(96 * i, 3, 3);
    Pennant(96 * i + 40, 2, 1);
    Pennant(96 * i + 64, 1, 4)
  end;

  for y := 0 to Height - 1 do
  begin
    for x := 0 to Width - 1 do
      write(wall[y, x]);
    writeln
  end
end.
