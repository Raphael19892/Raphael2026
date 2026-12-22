# Raku's mascot is Camelia the butterfly. Draw one wing; flip makes the other.
my @half = <
    ...3..
    ....3.
    111..2
    1311.2
    111112
    .11112
    ..1112
    .111.2
    .11...
>;

my @butterfly = @half.map({ $_ ~ .flip.substr(1) })>>.trans('.' => '0')>>.comb>>.Array;

# a wrapping wall, addressed by (row, column)
my @wall = [ 0 xx 24 ] xx 24;

sub stamp(@art, Int $left, Int $top) {
    for ^@art X ^@art[0] -> ($y, $x) {
        @wall[($top + $y) % 24; ($left + $x) % 24] = @art[$y][$x] if @art[$y][$x] ne '0';
    }
}

# half drop: one butterfly, and another half a tile away in both directions
stamp(@butterfly, $_, $_ + 1) for 0, 12;

# little diamond flowers where the butterflies are heading
my @flower = <00100 01210 12321 01210 00100>>>.comb>>.Array;
stamp(@flower, |$_) for (15, 3), (3, 15);

.join.put for @wall;
