<CsoundSynthesizer>
<CsOptions>
-n
</CsOptions>
<CsInstruments>
; The score is a piano roll: every note paints a run of tiles.
; p4 = row, p5 = first column, p6 = length, p7 = colour
sr = 1000
ksmps = 10
nchnls = 1
giWall ftgen 1, 0, -576, -2, 0

instr 1                             ; play one bar of tiles, twice (half-drop)
  iDrop = 0
  while iDrop < 24 do
    iX = 0
    while iX < p6 do
      iRow = (p4 + iDrop) % 24
      iCol = (p5 + iX + iDrop) % 24
      tableiw p7, iRow * 24 + iCol, giWall
      iX += 1
    od
    iDrop += 12
  od
endin

instr 2                             ; write the wall out, line by line
  iRow = 0
  while iRow < 24 do
    iCol = 0
    while iCol < 24 do
      fprints "$FILE", "%d", table:i(iRow * 24 + iCol, giWall)
      iCol += 1
    od
    fprints "$FILE", "%n"
    iRow += 1
  od
endin
</CsInstruments>
<CsScore>
; two quavers joined by a beam
i1 0 .01   1   3  9  1
i1 0 .01   2   3  9  1
i1 0 .01   3   3  1  1
i1 0 .01   3  11  1  1
i1 0 .01   4   3  1  1
i1 0 .01   4  11  1  1
i1 0 .01   5   3  1  1
i1 0 .01   5  11  1  1
i1 0 .01   6   3  1  1
i1 0 .01   6  11  1  1
i1 0 .01   7   1  3  1
i1 0 .01   7   9  3  1
i1 0 .01   8   0  4  1
i1 0 .01   8   8  4  1
i1 0 .01   9   1  2  1
i1 0 .01   9   9  2  1
; a small single note in the second voice
i1 0 .01   1  18  1  2
i1 0 .01   2  18  2  2
i1 0 .01   3  18  1  2
i1 0 .01   3  20  1  2
i1 0 .01   4  18  1  2
i1 0 .01   5  18  1  2
i1 0 .01   6  16  3  2
i1 0 .01   7  15  4  2
i1 0 .01   8  16  2  2
; grace dots
i1 0 .01  11  15  1  3
i1 0 .01   5   7  1  3
i2 .1 .01
</CsScore>
</CsoundSynthesizer>
