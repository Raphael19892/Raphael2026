;; Hy's mascot is Cuddles the cuttlefish. Macros help her swim twice per tile.

(defmacro mirrored [#* halves]
  "Each string is a left half; the macro writes out the whole row at compile time."
  `[~@(lfor h halves (+ h (cut h -2 None -1)))])

(defmacro half-drop [x y #* body]
  `(for [shift [0 12]]
     (setv ~x shift ~y shift)
     ~@body))

(setv cuttlefish (mirrored
  ".....#"
  "....##"
  "..o###"
  ".oo###"
  "..o###"
  ".oo###"
  "..#..#"
  "..#.@#"
  "..####"
  "..#.#."
  ".#..#."
  ".#.#.."))

(setv inks {"." 0  "#" 1  "o" 2  "@" 3}
      wall (lfor _ (range 24) (* [0] 24)))

(defn put [x y ink]
  (setv (get wall (% y 24) (% x 24)) ink))

(half-drop left top
  (for [[dy row] (enumerate cuttlefish)
        [dx ch] (enumerate row)]
    (when (!= ch ".")
      (put (+ left dx) (+ top dy) (get inks ch))))
  ;; bubbles drifting up beside her
  (for [[x y] [[17 8] [18 8] [17 9] [18 9] [15 4] [19 2] [20 2] [19 3] [20 3]]]
    (put (+ left x) (+ top y) 2)))

(for [row wall]
  (print (.join "" (map str row))))
