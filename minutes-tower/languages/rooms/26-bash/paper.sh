#!/usr/bin/env bash
# Sea shells, for the Bourne-Again SHell. Nothing but parameter expansion:
# half a scallop is mirrored, then the whole strip is rotated for the half drop.

# left half of each row; the sixth letter is the middle rib
half=(
    ...oo.
    .ooooo
    o-oo-o
    oo-o-o
    ooo-o-
    .oo-o-
    ..oo--
    ...oo-
    ..oooo
    ......
    ......
    ......
)

mirror() {                        # abcdef -> abcdefedcba
    local s=$1 back= i
    for ((i = ${#s} - 2; i >= 0; i--)); do back+=${s:i:1}; done
    printf '%s' "$s$back"
}

rows=()
for y in "${!half[@]}"; do
    row="$(mirror "${half[y]}")............."    # shell, then 13 of sand
    # a small pearl in the open water beside the shell
    case $y in
        3 | 5) row="${row:0:17}o${row:18}" ;;
        4)     row="${row:0:16}owo${row:19}" ;;
    esac
    rows+=("${row:0:24}")
done

# letters become the four colours
paint() {
    local s=${1//./0}
    s=${s//o/1}
    s=${s//-/2}
    echo "${s//w/3}"
}

for row in "${rows[@]}"; do paint "$row"; done
for row in "${rows[@]}"; do paint "${row:12}${row:0:12}"; done   # the same, half a tile aside
