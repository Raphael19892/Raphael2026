// A Greek key drawn by a clocked machine, with a square-wave clock beneath it.
module paper;
  reg        clk = 0;
  reg  [1:0] wall [0:575];
  reg  [4:0] x, y;
  reg  [2:0] leg;              // which straight stroke of the key
  reg  [2:0] left;             // tiles still to go in this stroke
  integer    unit, i, col, row;

  always #1 clk = ~clk;

  // one key: up 6, right 6, down 4, left 3, up 2
  function [2:0] length_of(input [2:0] n);
    case (n) 0: length_of = 6; 1: length_of = 6; 2: length_of = 4;
             3: length_of = 3; default: length_of = 2; endcase
  endfunction

  task light(input integer cx, input integer cy, input [1:0] c);
    wall[((cy + 48) % 24) * 24 + (cx + 48) % 24] = c;
  endtask

  task key(input integer x0, input integer y0);
    begin
      x = 0; y = 6; leg = 0; left = length_of(0);
      light(x0 + x, y0 + y, 1);
      while (leg < 5) begin
        @(posedge clk);
        case (leg) 0, 4: y = y - 1;  1: x = x + 1;  2: y = y + 1;  3: x = x - 1; endcase
        light(x0 + x, y0 + y, 1);
        left = left - 1;
        if (left == 0) begin leg = leg + 1; left = length_of(leg); end
      end
      for (i = 1; i < 8; i = i + 1) light(x0 + i, y0 + 6, 1);   // the running base line
    end
  endtask

  // a clock signal of period 4: high, edge, low, edge
  task wave(input integer y0, input integer shift);
    for (i = 0; i < 24; i = i + 1) begin
      @(posedge clk);
      col = (i + shift) % 24;
      if (i % 4 < 2) light(col, y0, 2); else light(col, y0 + 2, 2);
      if (i % 2 == 0) light(col, y0 + 1, 2);
    end
  endtask

  initial begin
    for (i = 0; i < 576; i = i + 1) wall[i] = 0;
    for (unit = 0; unit < 3; unit = unit + 1) key(8 * unit, 0);
    wave(8, 0);
    for (unit = 0; unit < 3; unit = unit + 1) key(8 * unit + 4, 12);
    wave(20, 2);
    for (unit = 0; unit < 3; unit = unit + 1) begin
      light(8 * unit + 3, 2, 3);
      light(8 * unit + 7, 14, 3);
    end
    for (row = 0; row < 24; row = row + 1) begin
      for (col = 0; col < 24; col = col + 1) $write("%0d", wall[row * 24 + col]);
      $write("\n");
    end
    $finish(0);
  end
endmodule
