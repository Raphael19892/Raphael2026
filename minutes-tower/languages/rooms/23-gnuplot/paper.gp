# Two families of waves cross and make a lattice. The wall is one function
# of (x, y), sampled on a 24 by 24 grid and written with "plot with table".
A = 3.6
w = 2*pi/24
wave(x, s)  = s * A * cos(w*x)
slope(x)    = A * w * sin(w*x)
wrap(d)     = d - 12*floor(d/12.0 + 0.5)                    # repeat every 12 rows
dist(x,y,s) = abs(wrap(y - wave(x, s))) / sqrt(1 + slope(x)**2)

# over and under: which strand is on top swaps from crossing to crossing
on(x,y,s)   = dist(x,y,s) < 0.72
first(x)    = int(floor(x/12.0)) % 2 == 0
strand(x,y) = on(x,y,1) && (first(x) || !on(x,y,-1)) ? 1 : on(x,y,-1) ? 2 : 0

# a little flower in the middle of the wide meshes, a seed in the narrow ones
mx(x)       = abs(x - 12*floor(x/12.0 + 0.5))
eye(x,y)    = abs(wrap(y)) + mx(x)
seed(x,y)   = abs(wrap(y - 6)) + mx(x)
flower(x,y) = eye(x,y) == 0 ? 3 : eye(x,y) == 2 ? 1 : seed(x,y) == 0 ? 3 : 0

tile(x,y)   = strand(x,y) ? strand(x,y) : flower(x,y)
n(v)        = int(v + 0.5)                                  # samples back to whole tiles

set samples 24
set isosamples 24
set urange [0:23]
set vrange [0:23]
set table $wall
plot '++' using 1:2:(tile(n($1), n($2))) with table
unset table

line = ""
do for [i=1:|$wall|] {
  if (words($wall[i]) == 3) {
    line = line . sprintf("%d", int(word($wall[i], 3)))
    if (strlen(line) == 24) {
      set print "-"
      print line
      line = ""
    }
  }
}
