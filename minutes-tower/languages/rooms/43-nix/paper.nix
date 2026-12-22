# "Nix" is Latin for snow. Two snowflakes, each grown from one eighth of itself.
let
  inherit (builtins) genList concatStringsSep elem any;
  size = 24;
  abs = n: if n < 0 then -n else n;
  # shortest signed step on wrapping paper
  wrap = d: let m = d + size + 12; in m - (m / size) * size - 12;
  join = f: concatStringsSep "" (genList f size);

  # A crystal is described only for 0 <= short <= long: symmetry does the rest.
  crystals = {
    fern = {
      at = { x = 6; y = 6; };
      arms = [ "1,0" "2,0" "3,0" "4,0" "5,0" "4,1" "5,2" "1,1" "2,2" ];
      tips = [ "5,0" ];
      heart = [ "0,0" ];
      ink = "1";
    };
    star = {
      at = { x = 18; y = 18; };
      arms = [ "2,0" "3,0" "4,0" "5,1" "1,1" "2,2" "3,3" "4,4" "4,1" ];
      tips = [ "4,4" ];
      heart = [ "0,0" "1,0" ];
      ink = "2";
    };
  };

  # small flurries in the two empty corners
  flurries = [ { x = 18; y = 6; } { x = 6; y = 18; } ];

  flake = x: y: { at, arms, tips, heart, ink }:
    let
      dx = abs (wrap (x - at.x));
      dy = abs (wrap (y - at.y));
      key = if dx >= dy then "${toString dx},${toString dy}"
            else "${toString dy},${toString dx}";
    in
      if elem key heart || elem key tips then "3"
      else if elem key arms then ink
      else null;

  flurry = x: y: p:
    let d = abs (wrap (x - p.x)) + abs (wrap (y - p.y));
    in d == 1;

  tile = x: y:
    let
      hits = builtins.filter (c: c != null)
        (map (flake x y) (builtins.attrValues crystals));
    in
      if hits != [ ] then builtins.head hits
      else if any (flurry x y) flurries then "2"
      else "0";
in
  join (y: join (x: tile x y) + "\n")
