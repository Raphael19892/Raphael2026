// Pipes all the way: F# hands every value down the line with |>.
let size = 24
let period = 12
let wrap n v = ((v % n) + n) % n

type Part =
    | Joint of int * int      // offset from the middle of a crossing
    | Collar                  // the thick ring where a pipe screws into a joint
    | Pipe of int             // offset across a pipe
    | Air

let locate (x, y) =
    let du, dv = x % period - 6, y % period - 6
    match abs du, abs dv with
    | a, b when a <= 1 && b <= 1 -> Joint(a, b)
    | 3, b | b, 3 when b <= 2 -> Collar
    | _, b when b <= 1 -> Pipe dv
    | a, _ when a <= 1 -> Pipe du
    | _ -> Air

// Every other joint carries a red valve.
let valve (x, y) = (x / period + y / period) % 2 = 1

let paint (x, y) =
    match locate (x, y) with
    | Joint(a, b) when valve (x, y) && a + b <= 1 -> 3
    | Joint(0, 0) -> 1
    | Joint _ -> 2
    | Collar -> 1
    | Pipe 0 -> 2                                            // the value flowing inside
    | Pipe _ -> 1
    | Air -> 0

[ 0 .. size - 1 ]
|> List.map (fun y ->
    [ 0 .. size - 1 ]
    |> List.map (fun x -> paint (x, y) |> string)
    |> String.concat "")
|> List.iter (printfn "%s")
