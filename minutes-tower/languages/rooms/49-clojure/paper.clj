;; Yin and yang, two halves of one circle, computed cell by cell.
(def radius 5.6)

(defn inside? [x y [cx cy] r]
  (<= (+ (* (- x cx) (- x cx)) (* (- y cy) (- y cy))) (* r r)))

(defn yin-yang
  "Colour at offset [x y] from the centre of the circle, or nil outside it."
  [x y]
  (when (inside? x y [0 0] radius)
    (condp apply [x y]
      (fn [x y] (inside? x y [0 -2.8] 1.0)) 3
      (fn [x y] (inside? x y [0 2.8] 1.0)) 3
      (fn [x y] (inside? x y [0 -2.8] 2.9)) 1
      (fn [x y] (inside? x y [0 2.8] 2.9)) 2
      (fn [x _] (neg? x)) 1
      2)))

(defn disc
  "A persistent map of cells for one circle, turned by the function turn."
  [[left top] turn]
  (into {}
        (for [i (range 12), j (range 12)
              :let [colour (apply yin-yang (turn (- i 5.5) (- j 5.5)))]
              :when colour]
          [[(mod (+ left i) 24) (mod (+ top j) 24)] colour])))

(defn pearl [[x y]]
  (into {} (for [i [0 1], j [0 1]] [[(+ x i) (+ y j)] (if (= i j) 1 2)])))

(def wallpaper
  (merge (disc [0 0] (fn [x y] [x y]))
         (disc [12 12] (fn [x y] [(- x) (- y)]))
         (pearl [17 5])
         (pearl [5 17])))

(->> (for [y (range 24)]
       (->> (range 24)
            (map #(get wallpaper [% y] 0))
            (apply str)))
     (run! println))
