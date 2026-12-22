# Solve, sort the tile atoms into reading order and fold them into rows of 24.
clingo paper.lp --outf=1 --warn=none 2>/dev/null | tr ' ' '\n' | grep '^at(' | sort \
  | sed 's/.*,//; s/[^0-9]//g' | tr -d '\n' | fold -w 24; echo
