% An octave is eight notes, so every flower has eight petals.
% Octave thinks in whole matrices: one corner of a flower is drawn, the rest is mirrored.

% top left quarter, 6 by 6; the last row and column are the flower's axes
Q = [0 0 0 0 1 1
     0 2 2 0 1 1
     0 2 2 2 0 1
     0 0 2 2 0 1
     1 1 0 0 3 3
     1 1 1 1 3 0];

F = [Q, fliplr(Q(:, 1:5))];              % left and right
F = [F; flipud(F(1:5, :))];              % top and bottom

tile = zeros(24);
tile(1:11, 1:11) = F;

% a chord of four dots rests in the open corner
tile(sub2ind([24 24], [5 6 6 7], [18 17 19 18])) = [1 1 1 1];

% half drop: the whole thing again, moved twelve down and twelve across
tile += circshift(tile, [12 12]);

printf([repmat('%d', 1, 24) '\n'], tile.');
