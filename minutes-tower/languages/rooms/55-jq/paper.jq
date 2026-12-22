# Cherries picked from a branch: one long filter does the picking.
# r red fruit, w shine, s stem and leaf
[ "........sss.",
  "......ssssss",
  ".....s.ssss.",
  "....ss.s....",
  "....s...s...",
  "...s....s...",
  ".rrr....s...",
  "rwrrr..rrr..",
  "rrrrr.rwrrr.",
  "rrrrr.rrrrr.",
  ".rrr..rrrrr.",
  ".......rrr.." ]
| . as $sprig
| [ range(24) as $y
    | [ range(24) as $x
        | ($x % 12) as $u | ($y % 12) as $v
        | if (($x / 12 | floor) == ($y / 12 | floor))
          then $sprig[$v][$u:$u + 1] | {"r": 1, "w": 3, "s": 2}[.] // 0
          # the other quarters hold a small five-petal blossom
          else [($u - 6 | fabs), ($v - 5 | fabs)] as [$dx, $dy]
               | if $dx + $dy == 0 then 3
                 elif $dx + $dy == 1 then 0
                 elif $dx + $dy == 2 and $dx != $dy then 2
                 elif $dx == 1 and $dy == 1 then 2
                 else 0 end
          end ]
    | join("") ]
| .[]
