(* Dominoes. Pattern matching says where the pips go, and the four
   stones form a chain: the end of each one matches the next. *)
datatype place = Lo | Mid | Hi

fun pips 1 = [(Mid, Mid)]
  | pips 2 = [(Hi, Lo), (Lo, Hi)]
  | pips 3 = (Mid, Mid) :: pips 2
  | pips 4 = [(Lo, Lo), (Hi, Hi)] @ pips 2
  | pips 5 = (Mid, Mid) :: pips 4
  | pips _ = [(Lo, Mid), (Hi, Mid)] @ pips 4

val at = fn Lo => 1 | Mid => 3 | Hi => 5

(* colour of (u, v) on a stone 15 wide and 7 tall *)
fun stone (body, a, b) (u, v) =
  if u > 14 orelse v > 6 then NONE
  else if (u = 0 orelse u = 14) andalso (v = 0 orelse v = 6) then NONE
  else case Int.compare (u, 7) of
         EQUAL => SOME (if v = 0 orelse v = 6 then body else 3)
       | side =>
           let val (n, u') = if side = LESS then (a, u) else (b, u - 8)
               fun here (p, q) = at p = u' andalso at q = v
           in SOME (if List.exists here (pips n) then 0 else body) end

(* two stones, half a tile apart: the 5 sits under the 5, the 3 under the 3 *)
val chain = [ ((1, 3, 5), 1, 2), ((2, 5, 3), 13, 14) ]

fun tile (i, j) =
  let fun look (s, x, y) = stone s ((i - x) mod 24, (j - y) mod 24)
  in case List.mapPartial look chain of c :: _ => c | [] => 0 end

fun row j = String.concat (List.tabulate (24, fn i => Int.toString (tile (i, j))))
val () = List.app (fn j => print (row j ^ "\n")) (List.tabulate (24, fn j => j))
