# Feathers, because Tcl is said "tickle". In Tcl everything is a list:
# the tile is a list of rows, and lset tickles it one barb at a time.
set tile [lrepeat 24 [lrepeat 24 0]]

# half width of the vane, step by step from the bare quill to the fine tip
set vane {0 0 0 0 0 3 2 5 5 5 5 5 5 5 5 3 3 3 3 1 1}

proc dab {x y ink} {
    global tile
    lset tile [expr {$y % 24}] [expr {$x % 24}] $ink
}

# A feather leaning to the upper right inside an 11 by 11 box.
# a runs along the quill, b runs across it.
proc feather {left top} {
    global vane
    for {set y 0} {$y < 11} {incr y} {
        for {set x 0} {$x < 11} {incr x} {
            set a [expr {$x + 10 - $y}]
            set b [expr {$x - 10 + $y}]
            set w [lindex $vane $a]
            if {$b == 0 && $a < 17} {
                dab [expr {$left + $x}] [expr {$top + $y}] 3
            } elseif {abs($b) <= $w && $w > 0} {
                # barbs leave the quill slanting to the tip, so the bars are chevrons
                set bar [expr {($a - abs($b)) % 6 < 4 ? 1 : 2}]
                dab [expr {$left + $x}] [expr {$top + $y}] $bar
            }
        }
    }
}

# half drop: the same feather again, twelve across and twelve down,
# with a little floating fluff in the two open corners
foreach shift {0 12} {
    feather $shift $shift
    foreach {dx dy} {5 4  4 5  6 5  5 6} {
        dab [expr {$shift + 12 + $dx}] [expr {$shift + $dy}] 1
    }
}

puts [join [lmap row $tile {join $row ""}] \n]
