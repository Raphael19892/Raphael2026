! One o'clock. Two waves of different length run around the tower and interfere.
! The light line is their sum; it turns warm where the two waves meet.
! Below lie twelve punch cards of 80 columns, the paper Fortran was first written on.
program waves
  implicit none
  integer, parameter :: w = 960, h = 24, card = 80
  real, parameter    :: pi = acos(-1.0), middle = 9.5, swing = 9.0
  integer :: wall(w, 0:h-1) = 0, x, y
  real    :: turn(w), long(w), short(w), total(w), charge = 0.0

  turn  = [(2 * pi * (x - 0.5) / w, x = 1, w)]
  long  = middle - swing * sin(10 * turn + 0.3)
  short = middle - swing * sin(15 * turn + 0.3)
  total = (long + short) / 2

  do y = 0, 19
    where (long  < y .and. y < short) wall(:, y) = 1
    where (short < y .and. y < long)  wall(:, y) = 2
    where (abs(y - total) < 1) wall(:, y) = merge(4, 3, abs(long - short) < 1.5)
  end do

  wall(:, 20:) = 2                          ! the cards,
  wall(card::card, 20:)  = 0                ! a gap after each one
  wall(1::card, 20:21)   = 0                ! and the famous cut corner
  wall(2::card, 20)      = 0

  do x = 1, w, 2                            ! the higher the wave above, the denser the holes
    charge = charge + 0.12 + 0.05 * (18 - total(x))
    if (charge < 1) cycle
    charge = charge - 1
    if (mod(x, card) > 3 .and. mod(x, card) < 78) wall(x, 21:22) = 3
  end do

  print '(960i1)', wall
end program waves
