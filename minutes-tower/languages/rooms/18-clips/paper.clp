; Rockets and stars. Facts describe half a rocket; rules finish the job:
; one mirrors it, one launches the half-drop copy, one paints the wall.
(deftemplate part (slot row) (multislot cells))
(deftemplate dot (slot x) (slot y) (slot c))

(deffacts rocket                       ; left half, last cell is the middle column
  (part (row 0)  (cells 0 0 0 0 1))
  (part (row 1)  (cells 0 0 0 1 1))
  (part (row 2)  (cells 0 0 1 1 1))
  (part (row 3)  (cells 0 0 1 1 3))
  (part (row 4)  (cells 0 0 1 3 3))
  (part (row 5)  (cells 0 0 1 1 3))
  (part (row 6)  (cells 0 0 1 1 1))
  (part (row 7)  (cells 0 2 1 1 1))
  (part (row 8)  (cells 2 2 1 1 1))
  (part (row 9)  (cells 2 2 0 2 2))
  (part (row 10) (cells 0 0 0 3 3))
  (part (row 11) (cells 0 0 0 0 3)))

(deffacts sky
  (star 18 6) (star 6 18))

(defrule unpack-and-mirror
  (part (row ?y) (cells $?before ?c&~0 $?))
  =>
  (bind ?i (length$ ?before))
  (assert (dot (x (+ 2 ?i)) (y (+ 1 ?y)) (c ?c))
          (dot (x (- 10 ?i)) (y (+ 1 ?y)) (c ?c))))

(defrule twinkle
  (star ?x ?y)
  =>
  (assert (dot (x ?x) (y ?y) (c 3)))
  (foreach ?d (create$ 1 2)
    (assert (dot (x (+ ?x ?d)) (y ?y) (c 2)) (dot (x (- ?x ?d)) (y ?y) (c 2))
            (dot (x ?x) (y (+ ?y ?d)) (c 2)) (dot (x ?x) (y (- ?y ?d)) (c 2)))))

(defrule half-drop
  (dot (x ?x&:(< ?x 11)) (y ?y) (c ?c))       ; only rocket tiles are that far left
  =>
  (assert (dot (x (+ ?x 12)) (y (+ ?y 12)) (c ?c))))

(defrule print-wall
  (declare (salience -10))
  =>
  (loop-for-count (?y 0 23)
    (loop-for-count (?x 0 23)
      (bind ?c 0)
      (do-for-fact ((?d dot)) (and (= (mod ?d:x 24) ?x) (= (mod ?d:y 24) ?y))
        (bind ?c ?d:c))
      (printout t ?c))
    (printout t crlf)))

(reset)
(run)
(exit)
