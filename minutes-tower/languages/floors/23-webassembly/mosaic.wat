;; A floor of spider webs, woven as plain text straight into memory: 24 rows of 960 digits.
;; Assembly, the grandmother on floor 0, would still know every instruction here.
(module
  (memory (export "memory") 1)
  ;; Sixteen knots of a ring around its hub, x and y in hundredths. The even ones hang on spokes,
  ;; the odd ones between them, where the thread sags inward.
  (data (i32.const 24000) "\64\00\4b\1f\46\46\1f\4b\00\64\e1\4b\ba\46\b5\1f")
  (data (i32.const 24016) "\9c\00\b5\e1\ba\ba\e1\b5\00\9c\1f\b5\46\ba\4b\e1")
  (data (i32.const 24100) "404404" "042240" "444444" "044440" "404404" "400004") ;; a spider

  ;; One tile. The floor is a ring, so x wraps; rows outside the floor are skipped.
  (func $dot (param $x f64) (param $y f64) (param $tone i32) (local $row i32)
    (local.set $row (i32.trunc_f64_s (f64.nearest (local.get $y))))
    (if (i32.lt_u (local.get $row) (i32.const 24)) (then
      (i32.store8 (i32.add (i32.mul (local.get $row) (i32.const 960)) (i32.rem_u
          (i32.trunc_f64_s (f64.nearest (f64.add (local.get $x) (f64.const 960)))) (i32.const 960)))
        (local.get $tone)))))

  ;; A straight thread from (x, y) to (u, v), with a drop of dew at its start.
  (func $thread (param $x f64) (param $y f64) (param $u f64) (param $v f64)
      (param $tone i32) (param $dew i32) (local $i f64) (local $n f64)
    (local.set $u (f64.sub (local.get $u) (local.get $x)))
    (local.set $v (f64.sub (local.get $v) (local.get $y)))
    (local.set $n (f64.ceil (f64.max (f64.abs (local.get $u)) (f64.abs (local.get $v)))))
    (loop $step
      (call $dot
        (f64.add (local.get $x) (f64.div (f64.mul (local.get $u) (local.get $i)) (local.get $n)))
        (f64.add (local.get $y) (f64.div (f64.mul (local.get $v) (local.get $i)) (local.get $n)))
        (select (local.get $tone) (local.get $dew) (f64.gt (local.get $i) (f64.const 0))))
      (br_if $step (f64.le (local.tee $i (f64.add (local.get $i) (f64.const 1))) (local.get $n)))))

  ;; Where knot k of a ring of radius r hangs; the hub sits at (x, 10).
  (func $knot (param $k i32) (param $x f64) (param $r f64) (result f64 f64)
    (local.set $r (f64.div (local.get $r) (f64.const 100)))
    (local.set $k (i32.shl (i32.and (local.get $k) (i32.const 15)) (i32.const 1)))
    (f64.add (local.get $x) (f64.mul (local.get $r)
      (f64.convert_i32_s (i32.load8_s offset=24000 (local.get $k)))))
    (f64.add (f64.const 10) (f64.mul (local.get $r)
      (f64.convert_i32_s (i32.load8_s offset=24001 (local.get $k))))))

  (func $ring (param $x f64) (param $r f64) (param $tone i32) (param $dew i32) (local $k i32)
    (loop $next
      (call $thread (call $knot (local.get $k) (local.get $x) (local.get $r))
        (call $knot (i32.add (local.get $k) (i32.const 1)) (local.get $x) (local.get $r))
        (local.get $tone)
        (select (local.get $tone) (local.get $dew) (i32.and (local.get $k) (i32.const 1))))
      (br_if $next (i32.lt_u (local.tee $k (i32.add (local.get $k) (i32.const 1))) (i32.const 17)))))

  (func (export "weave") (local $n i32) (local $x f64) (local $y f64) (local $k i32)
    (memory.fill (i32.const 0) (i32.const 48) (i32.const 23040))
    (loop $web ;; thirty webs, one on every second pillar
      (local.set $x (f64.convert_i32_u (i32.shl (local.get $n) (i32.const 5))))
      (call $ring (local.get $x) (f64.const 3) (i32.const 50) (i32.const 50))
      (local.set $k (i32.const 0))
      (loop $spoke
        (call $thread (local.get $x) (f64.const 10)
          (call $knot (local.get $k) (local.get $x) (f64.const 19)) (i32.const 49) (i32.const 49))
        (br_if $spoke (i32.lt_u (local.tee $k (i32.add (local.get $k) (i32.const 2))) (i32.const 16))))
      (call $ring (local.get $x) (f64.const 4) (i32.const 51) (i32.const 51))
      (call $ring (local.get $x) (f64.const 8) (i32.const 51) (i32.const 52))
      (call $ring (local.get $x) (f64.const 12) (i32.const 51) (i32.const 51))
      (call $ring (local.get $x) (f64.const 16) (i32.const 51) (i32.const 52))
      ;; Where two webs meet a spider lets itself down, a little lower or higher each time.
      (local.set $x (f64.add (local.get $x) (f64.const 16)))
      (local.set $y (f64.add (f64.const 13) (f64.abs (f64.sub
        (f64.convert_i32_u (i32.rem_u (local.get $n) (i32.const 6))) (f64.const 3)))))
      (call $thread (local.get $x) (f64.const 10) (local.get $x) (local.get $y) (i32.const 51)
        (i32.const 52))
      (local.set $k (i32.const 0))
      (loop $legs
        (memory.copy (i32.add (i32.mul (i32.add (i32.trunc_f64_u (local.get $y)) (local.get $k))
            (i32.const 960)) (i32.add (i32.shl (local.get $n) (i32.const 5)) (i32.const 13)))
          (i32.add (i32.const 24100) (i32.mul (local.get $k) (i32.const 6))) (i32.const 6))
        (br_if $legs (i32.lt_u (local.tee $k (i32.add (local.get $k) (i32.const 1))) (i32.const 6))))
      (br_if $web (i32.lt_u (local.tee $n (i32.add (local.get $n) (i32.const 1))) (i32.const 30)))))
)
