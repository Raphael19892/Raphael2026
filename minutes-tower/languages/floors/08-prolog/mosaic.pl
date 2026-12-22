% A patchwork riddle: sew 15 patches so that no two that touch are cut from the same cloth.
% Prolog is told the rule, not the method: it tries, gets stuck, steps back and tries again.
:- initialization(main, main).

% The middle of every patch. The panel is 96 tiles wide and its two ends meet.
middles([1-4, 1-20, 5-12, 16-21, 20-5, 29-13, 35-21, 38-4, 45-11, 57-22, 58-3, 62-11,
         72-18, 74-2, 84-15]).

% A tile belongs to the patch with the nearest middle.
:- table patch/3.
patch(X, Y, P) :-
    middles(Ms),
    aggregate_all(min(D, I),
                  ( nth1(I, Ms, MX-MY),
                    D is 3 * ((X - MX + 48) mod 96 - 48) ** 2 + 4 * (Y - MY) ** 2 ),
                  min(_, P)).

beside(X, Y, X1, Y) :- X1 is (X + 1) mod 96.
beside(X, Y, X, Y1) :- Y < 23, Y1 is Y + 1.

seam(X, Y, P, Q) :- beside(X, Y, X1, Y1), patch(X, Y, P), patch(X1, Y1, Q), P \== Q.

:- table touching/2.
touching(P, Q) :- between(0, 95, X), between(0, 23, Y), seam(X, Y, P, Q).
touching(P, Q) :- touching(Q, P).

% The whole riddle: pick a cloth, make sure no neighbour wears it, sew on.
sew([], Quilt, Quilt).
sew([P|Ps], Sewn, Quilt) :-
    member(Cloth, [plain, gingham, dotted, striped]),
    \+ ( member(Q-Cloth, Sewn), touching(P, Q) ),
    sew(Ps, [P-Cloth|Sewn], Quilt).

cloth(plain,   _, _, 0).
cloth(gingham, X, Y, C) :- C is (X // 2 + Y // 2) mod 2.
cloth(dotted,  X, Y, C) :- ( X mod 2 =:= 1, (X + Y) mod 4 =:= 2 -> C = 4 ; C = 3 ).
cloth(striped, X, _, C) :- C is 2 - X /\ 2.

tile(X, Y, _, 2) :- seam(X, Y, _, _), !.
tile(X, Y, Quilt, C) :- patch(X, Y, P), memberchk(P-Cloth, Quilt), cloth(Cloth, X, Y, C).

main :-
    numlist(1, 15, Patches),
    once(sew(Patches, [], Quilt)),
    forall(between(0, 23, Y),
           ( forall(between(0, 959, I), ( X is I mod 96, tile(X, Y, Quilt, C), write(C) )),
             nl )).
