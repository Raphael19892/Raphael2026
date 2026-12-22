;;;; Two o'clock. In Lisp everything is a list, and a list is written in parentheses.
;;;; A list may hold a list that holds a list: here each pair embraces the windows
;;;; between its two brackets, and the deeper it lies, the brighter its glaze.

(defparameter *wall* (make-array '(24 960) :initial-element 0))
(defparameter *glaze* #(2 1 1 3 3 3 4))
(defparameter *sentence* '(3 5 7 5  3 5 7 5  3 5 7 5)) ; windows in each outer list

(defun paren (edge depth openp)
  "A bracket as tall as the floor: a full belly, thin tips that bend toward the window."
  (dotimes (y 24)
    (let* ((bend  (expt (/ (- y 23/2) 23/2) 2)) ; 0 at the belly, 1 at both tips
           (belly (if (zerop depth) 1 0))
           (outer (+ belly (* (- 4 belly) bend)))
           (inner (+ 3 (* 3 bend))))
      (dotimes (i 7)
        (when (<= outer (+ i 1/2) inner)
          (setf (aref *wall* y (mod (+ edge (if openp i (lognot i))) 960))
                (aref *glaze* depth)))))))

(defun nest (left right &optional (depth 0))
  "Open a parenthesis, do the same again inside it, close the parenthesis."
  (when (< left right)
    (paren left depth t)
    (nest (+ left 8) (- right 8) (1+ depth))
    (paren right depth nil)))

(let ((x 0))
  (dolist (windows *sentence*)
    (nest x (incf x (* 16 windows)))))

(dotimes (y 24)
  (dotimes (x 960) (princ (aref *wall* y x)))
  (terpri))
