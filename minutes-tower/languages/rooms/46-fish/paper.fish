# Fish, swimming both ways, with bubbles. Everything is a pipeline of strings.
set fish_art \
    .....222.... \
    2...11111... \
    22.1121111.. \
    .2211211131. \
    .2211211111. \
    22.1121111.. \
    2...11111... \
    .....222....

set bubble .2. 2.3 .2.

# Turn a row around, so the fish looks the other way.
function mirror
    for row in $argv
        set -l chars (string split '' -- $row)
        string join '' -- $chars[-1..1]
    end
end

# The paper is a list of 576 tiles, all blank to begin with.
set -g paper (string split '' -- (string repeat -n 576 0))

# stamp X Y ROW... : print a shape onto the paper, wrapping at the edges.
function stamp -a left top
    set -l y $top
    for row in $argv[3..]
        set -l x $left
        for c in (string split '' -- $row)
            if test $c != .
                set -g paper[(math "($y % 24) * 24 + $x % 24 + 1")] $c
            end
            set x (math $x + 1)
        end
        set y (math $y + 1)
    end
end

# half-drop repeat: one fish going right, the next one going left
stamp 1 2 $fish_art
stamp 13 14 (mirror $fish_art)

for spot in "17 6" "20 1" "5 18" "2 13"
    stamp (string split ' ' -- $spot) $bubble
end

string join '' -- $paper | string match -ar '.{24}'
