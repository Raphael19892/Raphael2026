;;; paper.el --- teapots, edited into a buffer  -*- lexical-binding: t -*-
;; The wall is an Emacs buffer; each teapot is yanked in as a rectangle.
(require 'rect)

(defconst teapot
  '("......33......"
    "....222222...."
    "...11111111..."
    "1..111111111.."
    "11.1111111111."
    ".111111111..11"
    "..13131313..11"
    "..111111111111"
    "..11111111111."
    "...11111111..."
    "....222222....")
  "A teapot, spout to the left, handle to the right.")

(defun paper-paste (rows column line)
  "Overwrite the wall with ROWS at COLUMN, LINE, wrapping round both edges."
  (let ((dy 0))
    (dolist (row rows)
      (dotimes (dx (length row))
        (let ((char (aref row dx)))
          (unless (eq char ?.)
            (goto-char (point-min))
            (forward-line (mod (+ line dy) 24))
            (move-to-column (mod (+ column dx) 24))
            (delete-char 1)
            (insert char))))
      (setq dy (1+ dy)))))

(with-temp-buffer
  (insert-rectangle (make-list 24 (make-string 24 ?0)))
  (dolist (corner '((0 . 0) (12 . 12)))          ; the half-drop
    (let ((x (car corner)) (y (cdr corner)))
      (paper-paste teapot x (1+ y))
      (paper-paste '(".2" "2." ".2") (+ x 17) (+ y 3))))   ; a curl of steam
  (princ (buffer-string))
  (terpri))
;;; paper.el ends here
