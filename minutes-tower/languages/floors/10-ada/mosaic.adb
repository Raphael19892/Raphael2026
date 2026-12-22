--  "The Analytical Engine weaves algebraical patterns just as the Jacquard loom
--  weaves flowers and leaves." Ada Lovelace, 1843. Here is that loom.
with Ada.Text_IO; use Ada.Text_IO;

procedure Mosaic is

   --  Five threads: ground, pale, green, white, coral. No other mark is legal on a card.
   type Thread is ('.', 'o', '#', '*', '+');
   Spool : constant array (Thread) of Character := "01234";

   type Row    is range 0 .. 23;
   type Column is mod 64;                 --  four apartments, then the cloth repeats
   type Card   is array (Column range 0 .. 15) of Thread;

   --  Punched cards, one for each row: a quarter of the flower and the vine beside it.
   Cards : constant array (Row) of Card :=
     ("#...##..##......",
      "*#.#**#.#o##....",
      "**#**o#..##o#...",
      "+*#*o#....##o#..",
      "+*#oo#.....##o#.",
      "+*#..........o#.",
      "*##..........##.",
      "##...........##.",
      "#.............##",
      "#.............#*",
      "#.#..........#**",
      "#o#..........**+",
      "##...........**+",
      "#............#**",
      "#.............#*",
      "#.#...........##",
      "#o#...........##",
      "##............##",
      "#.............##",
      "#.............##",
      "#...##.++.##..##",
      "##..#o#++#o#.##.",
      ".##..##..##.##..",
      "..###########...");

   function Woven (R : Row; C : Column) return Thread is
     (case C is
         when  0 .. 15 => Cards (R) (C),
         when 16 .. 31 => Cards (Row'Last - R) (31 - C),    --  the same card, turned around
         when others   => Woven (R, Column'Last - C));      --  and then seen in a mirror

begin
   for R in Row loop
      for Repeat in 1 .. 15 loop
         for C in Column loop
            Put (Spool (Woven (R, C)));
         end loop;
      end loop;
      New_Line;
   end loop;
end Mosaic;
