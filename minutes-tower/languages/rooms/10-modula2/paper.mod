MODULE paper;
(* Modula-2: a jigsaw puzzle. A knob taken from one piece is given to its neighbour. *)
FROM STextIO IMPORT WriteChar, WriteLn;

VAR x, y: INTEGER;

  MODULE Knob;                       (* a local module that hides the shape *)
  EXPORT InKnob;
  TYPE Columns = SET OF [0..11];
  VAR shape: ARRAY [1..3] OF Columns;

  PROCEDURE InKnob (along, depth: INTEGER): BOOLEAN;
  BEGIN
    RETURN (depth >= 1) AND (depth <= 3) AND (along IN shape[depth])
  END InKnob;

  BEGIN
    shape[1] := Columns{5, 6};       (* the neck *)
    shape[2] := Columns{3..8};       (* the head *)
    shape[3] := Columns{4..7}
  END Knob;

  PROCEDURE Tile (x, y: INTEGER): CHAR;
  VAR col, row, line, d: INTEGER;    (* col, row: the piece that owns this tile *)
  BEGIN
    col := x DIV 12;
    row := y DIV 12;
    line := (y + 6) DIV 12;          (* the nearest horizontal cut *)
    d := y - 12 * line;
    IF ODD(col + line) THEN
      IF InKnob(x MOD 12, d + 1) THEN row := (line + 1) MOD 2 END
    ELSE
      IF InKnob(x MOD 12, -d) THEN row := line MOD 2 END
    END;
    line := (x + 6) DIV 12;          (* the nearest vertical cut *)
    d := x - 12 * line;
    IF ODD(line + y DIV 12) THEN
      IF InKnob(y MOD 12, -d) THEN col := line MOD 2 END
    ELSE
      IF InKnob(y MOD 12, d + 1) THEN col := (line + 1) MOD 2 END
    END;
    IF NOT ODD(col + row) THEN RETURN '0' END;
    IF (x MOD 12 >= 5) AND (x MOD 12 <= 6) AND (y MOD 12 >= 5) AND (y MOD 12 <= 6) THEN
      RETURN '3'                     (* a button in the middle of the piece *)
    END;
    IF col = 1 THEN RETURN '2' ELSE RETURN '1' END
  END Tile;

BEGIN
  FOR y := 0 TO 23 DO
    FOR x := 0 TO 23 DO WriteChar(Tile(x, y)) END;
    WriteLn
  END
END paper.
