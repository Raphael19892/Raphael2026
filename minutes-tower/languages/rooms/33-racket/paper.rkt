#lang racket/base
;; Rackets and balls. A picture is a function from a tile to a colour (or #f),
;; so pictures are moved, repeated and laid over each other by composing functions.
(require racket/math)

(define ((oval cx cy rx ry) x y)
  (<= (+ (sqr (/ (- x cx) rx)) (sqr (/ (- y cy) ry))) 1))

(define outer-rim (oval 4 4 4.3 4.6))
(define inner-rim (oval 4 4 3.1 3.5))

(define (racket x y)
  (cond [(inner-rim x y) (and (even? (+ x y)) 2)]   ; the strings
        [(outer-rim x y) 1]                         ; the frame
        [(and (= y 9) (<= 3 x 5)) 1]                ; the throat
        [(and (<= 10 y 12) (<= 3 x 5)) (if (= x 4) 3 1)]        ; the taped grip
        [else #f]))

(define (ball x y)                                  ; a yellow ball with its curved seam
  (and ((oval 2 2 2.3 2.3) x y)
       (if (member (list x y) '((3 1) (2 2) (1 3))) 0 3)))

;; move a picture, wrapping round the 24 by 24 tile
(define ((move picture dx dy) x y)
  (picture (modulo (- x dx) 24) (modulo (- y dy) 24)))

(define ((over . pictures) x y)
  (for/or ([p (in-list pictures)]) (p x y)))

(define motif (over (move racket 1 0) (move ball 15 3)))
(define wallpaper (over motif (move motif 12 12)))   ; half drop

(for ([y 24])
  (for ([x 24])
    (write (or (wallpaper x y) 0)))
  (newline))
