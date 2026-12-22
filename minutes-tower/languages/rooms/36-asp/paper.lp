% Four queens wallpaper. We only state the rules; the solver finds where the queens go.

#const n = 4.          % board of n by n squares, each square 6 by 6 tiles
#const s = 6.

file(0..n-1).
rank(0..n-1).

% One queen in every file, never two on a rank or a diagonal.
1 { queen(X,Y) : rank(Y) } 1 :- file(X).
:- queen(X1,Y), queen(X2,Y), X1 < X2.
:- queen(X1,Y1), queen(X2,Y2), X1 < X2, X2-X1 = |Y2-Y1|.

% The crown, drawn as facts: column, row, colour.
crown(0,0,3;  2,0,3;  4,0,3).
crown(0,1,1;  2,1,1;  4,1,1).
crown(0,2,1;  1,2,1;  2,2,1;  3,2,1;  4,2,1).
crown(1,3,1;  2,3,3;  3,3,1).
crown(0,4,1;  1,4,1;  2,4,1;  3,4,1;  4,4,1).

% A queen stamps her crown inside her square.
ink(X*s+DX, Y*s+DY, C) :- queen(X,Y), crown(DX,DY,C).

% Every other square of the board is shaded with a light weave of dots.
dot(X,Y) :- X = 0..n*s-1, Y = 0..n*s-1, (X/s + Y/s) \ 2 = 1,
            X \ 2 = 0, Y \ 2 = 0.

% A crown wins over the board, and a clear margin of one tile surrounds it.
near(X+I, Y+J) :- ink(X,Y,_), I = -1..1, J = -1..1.

inked(X,Y) :- ink(X,Y,_).
shaded(X,Y) :- dot(X,Y), not near(X,Y).

pixel(X,Y,C) :- ink(X,Y,C).
pixel(X,Y,2) :- shaded(X,Y).
pixel(X,Y,0) :- X = 0..n*s-1, Y = 0..n*s-1, not inked(X,Y), not shaded(X,Y).

% One atom for every tile of the paper, numbered so that they sort into reading order.
at(1000+Y*n*s+X, C) :- pixel(X,Y,C).

#show at/2.
