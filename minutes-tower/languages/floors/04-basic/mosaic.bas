10 REM Four o'clock. The most famous line of BASIC draws an endless maze:
20 REM     10 PRINT CHR$(205.5+RND(1)); : GOTO 10
30 REM On a Commodore 64 sign 205 is a stroke falling to the right, 206 a rising one.
40 REM Here every sign is 8 by 8 tiles, and a slow wave leans the dice left and right.
50 DIM MAZE(120, 3), ROOM(120, 3)
60 DICE = 219
70 FOR R = 0 TO 2 : FOR C = 0 TO 119
80   DICE = MOD(DICE * 75 + 74, 65537)
90   MAZE(C, R) = INT(205.5 + 0.42 * SIN(C * PI / 10) + DICE / 65537)
100 NEXT C : NEXT R

110 REM Four strokes around a corner can close a room. Somebody is awake in there.
120 FOR R = 1 TO 2 : FOR C = 0 TO 119
130   B = MOD(C + 119, 120)
140   UPPER = (MAZE(B, R - 1) - MAZE(C, R - 1))
150   LOWER = (MAZE(C, R) - MAZE(B, R))
160   IF UPPER = 1 AND LOWER = 1 LET ROOM(C, R) = 1
170 NEXT C : NEXT R

200 FOR Y = 0 TO 23
210   FOR X = 4 TO 963
220     V = Y - 1 : GOSUB 400 : ABOVE = STROKE
230     V = Y : GOSUB 400
240     T = STROKE
250     IF T = 0 AND ABOVE > 0 LET T = 2
260     IF T = 0 AND ROOM(MOD(C + RIGHT, 120), R + DOWN) = 1 LET T = 4
270     PRINT CHR$(48 + T);
280   NEXT X
290   PRINT
300 NEXT Y
310 END

400 REM Which stroke covers tile X, V?  1 falling, 3 rising, 0 none
410 STROKE = 0
420 IF V < 0 RETURN
430 C = MOD(INT(X / 8), 120) : R = INT(V / 8)
440 RISING = MAZE(C, R) - 205
450 IF RISING = 1 THEN D = MOD(X, 8) + MOD(V, 8) - 7 ELSE D = MOD(X, 8) - MOD(V, 8) ENDIF
460 IF D >= -1 AND D <= 1 LET STROKE = 1 + 2 * RISING
470 RIGHT = 0 : IF D > 0 LET RIGHT = 1
480 DOWN = RIGHT : IF RISING = 0 LET DOWN = 1 - RIGHT
490 RETURN
