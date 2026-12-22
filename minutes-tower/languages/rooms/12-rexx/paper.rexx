/* Crowns for the king: only the left half of a crown is written down.  */
/* REVERSE() makes the other half, string rotation makes the half-drop. */
half.1  = '000003'
half.2  = '000001'
half.3  = '300011'
half.4  = '100011'
half.5  = '110111'
half.6  = '111111'
half.7  = '111111'
half.8  = '131113'
half.9  = '111111'
half.10 = '222222'
half.0  = 10

line. = copies('0', 24)
do i = 1 to half.0
  parse var half.i left 6 middle
  crown = left || middle || reverse(left)
  y = i                                    /* one empty row above     */
  line.y = overlay(crown, line.y, 1)
end

/* a little diamond of pearls under every crown */
line.12 = overlay('2', line.12, 6)

/* half-drop: row y also gets row y+12, turned round by 12 columns */
do y = 0 to 23
  other = (y + 12) // 24
  turned = substr(line.other || line.other, 13, 24)
  say bitor_digits(line.y, turned)
end
exit

bitor_digits: procedure
  parse arg a, b
  out = ''
  do x = 1 to length(a)
    out = out || max(substr(a, x, 1), substr(b, x, 1))
  end
  return out
