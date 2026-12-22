;; Scheme: a square spiral is one loop that calls itself and never grows.
(define wall (make-vector 576 0))

(define (paint! x y c)
  (vector-set! wall (+ (* 24 (modulo y 24)) (modulo x 24)) c))

;; walk the sides, turning right each time: (dx, dy) -> (-dy, dx)
(define (spiral! x y dx dy sides c mirror)
  (unless (null? sides)
    (let walk ((n (car sides)) (x x) (y y))
      (paint! (mirror x) y c)
      (if (zero? n)
          (spiral! x y (- dy) dx (cdr sides) c mirror)   ; tail call
          (walk (- n 1) (+ x dx) (+ y dy))))))

(define sides '(10 10 10 8 8 6 6 4 4 2))

(spiral! 0 0 1 0 sides 1 values)
(spiral! 12 12 1 0 sides 2 (lambda (x) (- 34 x)))   ; its mirror twin

;; a small diamond rests in each empty corner
(for-each
 (lambda (cx cy)
   (for-each (lambda (d) (paint! (+ cx (car d)) (+ cy (cdr d)) (if (equal? d '(0 . 0)) 3 2)))
             '((0 . 0) (0 . -2) (2 . 0) (0 . 2) (-2 . 0))))
 '(17 5) '(5 17))

(do ((i 0 (+ i 1))) ((= i 576))
  (display (vector-ref wall i))
  (when (= 23 (modulo i 24)) (newline)))
