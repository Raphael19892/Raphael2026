; Dragon scales, for the dragon on LLVM's badge.
; One scale is a constant table; the wall is that table repeated, every other row shifted
; by half a scale, so each tip hangs between the two scales below it.

@scale = private constant [6 x [12 x i8]] [
  [12 x i8] c"100000000001",
  [12 x i8] c"120003300021",
  [12 x i8] c"012000000210",
  [12 x i8] c"012200002210",
  [12 x i8] c"001122221100",
  [12 x i8] c"000011110000"
]

declare i32 @putchar(i32)

define i8 @tile(i32 %x, i32 %y) {
  %band = udiv i32 %y, 6
  %row = urem i32 %y, 6
  %odd = and i32 %band, 1
  %shift = mul i32 %odd, 6
  %moved = add i32 %x, %shift
  %col = urem i32 %moved, 12
  %cell = getelementptr inbounds [6 x [12 x i8]], ptr @scale, i32 0, i32 %row, i32 %col
  %c = load i8, ptr %cell
  ret i8 %c
}

define i32 @main() {
entry:
  br label %rows
rows:
  %y = phi i32 [ 0, %entry ], [ %ny, %endrow ]
  br label %cols
cols:
  %x = phi i32 [ 0, %rows ], [ %nx, %cols ]
  %c = call i8 @tile(i32 %x, i32 %y)
  %wide = zext i8 %c to i32
  %p = call i32 @putchar(i32 %wide)
  %nx = add i32 %x, 1
  %morex = icmp ult i32 %nx, 24
  br i1 %morex, label %cols, label %endrow
endrow:
  %nl = call i32 @putchar(i32 10)
  %ny = add i32 %y, 1
  %morey = icmp ult i32 %ny, 24
  br i1 %morey, label %rows, label %end
end:
  ret i32 0
}
