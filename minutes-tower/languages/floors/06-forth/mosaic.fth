\ Star trails: the telescope stands still all night while the sky turns above it.
\ Forth was born to steer such a telescope, on Kitt Peak, around 1970.

960 constant wide     24 constant high
96 constant apart                       \ one pole star every six apartments
6 15 * constant sweep                   \ shutter open six hours, 15 degrees an hour

variable dx   variable dy   variable row   variable pole

: aim ( x y -- )                        \ measure one tile from its pole star
  row !  33 + apart /mod  pole !  apart 2/ - dx !
  row @  pole @ 1 and 17 * 3 +  - dy ! ;        \ the poles hang high and low in turn

: distance ( -- r )  dx @ dup *  dy @ dup * +  s>f fsqrt fround f>s ;
: bearing ( -- degrees )  dy @ s>f  dx @ s>f  fatan2  pi f/  1e f+  180e f*  f>s ;

\ What shines at each distance from the pole: 0 is dark, 1 to 3 are colours.
: sky ( -- addr u )  s" 000001003300200110033002001003330020011003002" ;
: shine ( r -- tile )  sky rot tuck > if  + c@ [char] 0 -  else  2drop 0  then ;

\ Three stars share a ring. The golden angle, 137, scatters the hours they rose.
: exposed? ( r -- flag )  2 7 */ 137 *  pole @ 85 * +  bearing +  120 mod  sweep < ;
: trail ( -- tile )  distance dup shine  swap exposed? and ;

: sparkle? ( dx dy -- flag )            \ four thin points
  abs swap abs  2dup max 4 <  -rot * 2 <  and ;

: gaze ( -- tile )
  dx @  dy @  sparkle? if  4 distance 0= +  exit then              \ gold, pale heart
  apart 2/ dx @ abs -  row @ 12 -  2dup swap 3 2 */ swap sparkle?  \ a single star, slimmer
  if  or 0= 3 swap -  else  2drop trail  then ;                    \ pale, gold heart

: star ( tile -- )  [char] 0 + emit ;   \ the first word in every Forth lesson
: night ( -- )  high 0 do  wide 0 do  i j aim gaze star  loop cr  loop ;

night bye
