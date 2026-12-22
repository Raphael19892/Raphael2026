-- Swallows in flight. VHDL describes hardware, so every row of the tile is its own
-- wired signal: 24 drivers, all working at once.
library ieee;
use ieee.std_logic_1164.all;
use std.textio.all;
entity paper is end entity;

architecture wires of paper is
  subtype tile_row is std_logic_vector(0 to 23);
  type plane is array (0 to 23) of tile_row;
  type half_bird is array (0 to 10) of std_logic_vector(0 to 5);
  -- left half of the swallow; the sixth column is the spine
  constant BODY_BITS : half_bird := ("000001", "000011", "000011", "001111", "011111",
                                     "111011", "110011", "100001", "000000", "000000", "000000");
  constant TIP_BITS  : half_bird := (8 => "000010", 9 => "000100", 10 => "001000",
                                     others => "000000");
  constant THROAT    : half_bird := (2 => "000001", others => "000000");
  -- one row of a swallow, mirrored about its spine and shifted 12 across for every 12 down
  function fly(half : half_bird; y : natural) return tile_row is
    variable r : tile_row := (others => '0');
    variable sy : natural := y mod 12;
  begin
    if sy <= 10 then
      for x in 0 to 5 loop
        r((x + 12 * (y / 12)) mod 24) := half(sy)(x);
        r((10 - x + 12 * (y / 12)) mod 24) := half(sy)(x);
      end loop;
    end if;
    return r;
  end function;
  -- a younger swallow, smaller and farther off, in the open sky between the big ones
  function chick(y : natural) return tile_row is
    type small is array (0 to 6) of std_logic_vector(0 to 4);
    constant HALF : small := ("00001", "00011", "01111", "11111", "11011", "10001", "00010");
    variable r : tile_row := (others => '0');
    variable sy : integer := (y mod 12) - 2;
  begin
    if sy >= 0 and sy <= 6 then
      for x in 0 to 4 loop
        r((13 + x + 12 * (y / 12)) mod 24) := HALF(sy)(x);
        r((21 - x + 12 * (y / 12)) mod 24) := HALF(sy)(x);
      end loop;
    end if;
    return r;
  end function;
  signal ink, shade, light : plane;
begin
  wires_for_rows : for y in 0 to 23 generate
    ink(y)   <= fly(BODY_BITS, y);
    shade(y) <= fly(TIP_BITS, y) or chick(y);
    light(y) <= fly(THROAT, y);
  end generate;

  print : process
    variable l : line;
  begin
    wait for 1 ns;
    for y in 0 to 23 loop
      for x in 0 to 23 loop
        if light(y)(x) = '1' then write(l, character'('3'));
        elsif shade(y)(x) = '1' then write(l, character'('2'));
        elsif ink(y)(x) = '1' then write(l, character'('1'));
        else write(l, character'('0')); end if;
      end loop;
      writeline(output, l);
    end loop;
    wait;
  end process;
end architecture;
