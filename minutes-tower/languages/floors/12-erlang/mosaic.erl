#!/usr/bin/env escript
%% Sixty processes stand in a ring, one per apartment, like callers on one telephone line.
%% A single call goes round: whoever holds it adds a strip of sixteen columns and passes it on.

main(_) ->
    Exchange = self(),
    Join = fun(N, Next) -> spawn(fun() -> flat(N, Next) end) end,
    First = lists:foldr(Join, Exchange, lists:seq(0, 59)),
    First ! {call, []},
    receive
        {call, Strips} ->
            io:put_chars([[[lists:nth(Y, S) || S <- lists:reverse(Strips)], $\n]
                          || Y <- lists:seq(1, 24)])
    end.

flat(N, Next) ->
    receive
        {call, Strips} -> Next ! {call, [strip(N) | Strips]}
    end.

strip(N) -> [[tile(N * 16 + X, Y) || X <- lists:seq(0, 15)] || Y <- lists:seq(0, 23)].

%% The nearest thing wins: birds, then the pole, the wires, the hills, and last the sky.
tile(X, Y) ->
    Span = X rem 64,
    Away = min(Span, 63 - Span),
    Layers = [bird(canary, Span - 29, Y - 8), bird(robin, Away - 14, Y - 6)]
        ++ [bird(swift, Span - S, Y) || S <- seats(X div 64)]
        ++ [pole(Away, Y), wire(Away, Y), hill(Away, Y)],
    hd([T || T <- Layers, T =/= $0] ++ "0").

pole(0, Y) when Y < 20 -> $2;
pole(A, 1) when A < 8 -> $2;
pole(A, 3) when A < 5 -> $2;
pole(A, 7) when A < 3 -> $2;
pole(A, 0) when A =:= 3; A =:= 7 -> $4;
pole(4, 2) -> $4;
pole(2, 6) -> $4;
pole(_, _) -> $0.

%% Three wires hang between two poles; the lowest is the loosest.
wire(Away, Y) ->
    Hang = fun({Arm, Top, Sag}) when Away >= Arm ->
                   round(Top + Sag * (1 - math:pow((31 - Away) / (31 - Arm), 2)));
              (_) -> none end,
    case lists:member(Y, lists:map(Hang, [{8, 1, 2}, {5, 3, 2}, {3, 7, 6.6}])) of
        true -> $2;
        false -> $0
    end.

hill(Away, Y) ->
    case Y - round(20.1 - 2.4 * math:cos(Away * math:pi() / 32)) of
        Depth when Depth < 0 -> $0;
        2 -> $3;
        _ -> $1
    end.

seats(Span) -> lists:nth(Span rem 5 + 1, [[23, 36], [30], [21, 28, 37], [26, 33], [35]]).

bird(Kind, X, Y) when X >= 0, Y >= 0 ->
    try lists:nth(X + 1, lists:nth(Y + 1, feathers(Kind))) catch _:_ -> $0 end;
bird(_, _, _) -> $0.

feathers(swift)  -> ["000220", "202214", "022440"];
feathers(robin)  -> ["0220", "2214", "2244", "2244", "0240", "0000", "2000"];
feathers(canary) -> ["000440", "004424", "044441", "044411",
                     "422411", "044110", "000000", "400000"].
