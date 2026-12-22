divert(-1)
# m4: a square is a border around a smaller square, which is a border around...
define(`rep', `ifelse($1, 0, , `$2`'rep(decr($1), $2)')')

# line(y, size, colours from the outside in...)
define(`line', `ifelse(eval($1 == 0 || $1 == $2 - 1), 1, `rep($2, $3)',
  `$3`'line(decr($1), eval($2 - 2), shift(shift(shift($@))))`'$3')')

define(`plum', `line($1, 12, 0, 1, 0, 2, 0, 3)')
define(`sage', `line($1, 12, 0, 2, 0, 1, 0, 3)')

# the two kinds of square take turns, and the second column drops by half
define(`row', `plum(eval($1 % 12))`'sage(eval(($1 + 6) % 12))')
define(`wall', `ifelse($1, 24, , `row($1)
wall(incr($1))')')
divert(0)dnl
wall(0)dnl
