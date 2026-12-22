(* Camels under the sun. A layer is a function from a tile to a colour, 0 meaning empty;
   layers are shifted and stacked with plain function composition. *)

let sprite rows x y =
  match List.nth_opt rows y with
  | Some row when x < String.length row && row.[x] <> '.' ->
      Char.code row.[x] - Char.code '0'
  | _ -> 0

let camel = sprite
  [ ".11.........";
    "1311........";
    "1111...11...";
    "..11..1111..";
    "..11.122221.";
    "..1111222211";
    "...111111112";
    "...111111112";
    "...1.1..1.1.";
    "...1.1..1.1.";
    "..11.1.11.1." ]

let sun = sprite [ "..3.."; ".333."; "33333"; ".333."; "..3.." ]
let dune = sprite [ "...222......"; ".22...22...."; "2.......222." ]

let wrap n = ((n mod 24) + 24) mod 24
let shift dx dy layer x y = layer (wrap (x - dx)) (wrap (y - dy))
let over top bottom x y = match top x y with 0 -> bottom x y | c -> c
let half_drop layer = over layer (shift 12 12 layer)

let scene =
  camel |> shift 0 0
  |> over (shift 15 2 sun)
  |> over (shift 12 8 dune)
  |> half_drop

let () =
  for y = 0 to 23 do
    print_endline (String.concat "" (List.init 24 (fun x -> string_of_int (scene x y))))
  done
