<?php
// Little elephants, for PHP's mascot. They walk in pairs of rows, and strrev()
// turns the second one round so the herd faces both ways.

$elephant = [               // facing left, trunk down
    '...111111...',
    '..11222111..',
    '.1122222111.',
    '131222221111',
    '111122211112',
    '11.111111112',
    '1..111111111',
    '1..11...11..',
    '1..11...11..',
    '11.11...11..',
];

$tile = array_fill(0, 24, str_repeat('0', 24));

function stamp(array &$tile, array $art, int $left, int $top): void
{
    foreach ($art as $y => $row) {
        foreach (str_split($row) as $x => $c) {
            if ($c !== '.') {
                $tile[($top + $y) % 24][($left + $x) % 24] = $c;
            }
        }
    }
}

stamp($tile, $elephant, 0, 1);
stamp($tile, array_map('strrev', $elephant), 12, 13);

// a little flower for them in each open corner
$flower = ['.1.', '131', '.1.', '.2.', '22.'];
stamp($tile, $flower, 16, 4);
stamp($tile, $flower, 5, 16);

echo implode("\n", $tile), "\n";
