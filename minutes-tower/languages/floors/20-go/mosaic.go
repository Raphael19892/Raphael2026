// Go shares its name with the board game, so this floor is a game in progress.
// Every window is an eye: each group keeps two of them open, and that is why it lives.
package main

import "fmt"

// The position: x dark, o light, capitals were just played, dots are empty crossings.
// Every apartment has two columns of crossings, one on its pillar and one behind its window.
var position = [3]string{
	".xxx.O.oooo..xxxx..ooo..",
	"x.x.x.o.o.o.x.x.x.o.o.o.",
	"xxxx...ooo.X.xxx.ooooo.x",
}

type apartment struct {
	number int
	tiles  [24][16]byte
}

// tile looks up the nearest crossing and paints the stone on it, or the lines of the board.
func tile(x, y int) byte {
	column := (x + 4) / 8
	stone := position[y/8][column%24]
	dx, dy := x-column*8, y-[3]int{3, 12, 20}[y/8]
	fromCenter := dx*dx + dy*dy
	fromGleam := (dx+1)*(dx+1) + (dy+1)*(dy+1)
	switch {
	case stone == '.' || fromCenter > 10:
		if dx == 0 || dy == 0 {
			return '1'
		}
		return '0'
	case stone < 'a' && fromCenter <= 1:
		return '4'
	case stone|' ' == 'x' && fromGleam > 1:
		return '2'
	case stone|' ' == 'o' && fromGleam <= 10:
		return '3'
	}
	return '1' // the gleam on a dark stone, the shaded edge of a light one
}

func paint(number int) (a apartment) {
	a.number = number
	for y := range a.tiles {
		for x := range a.tiles[y] {
			a.tiles[y][x] = tile(number*16+x, y)
		}
	}
	return a
}

func main() {
	// Sixty painters work at once. They finish in any order; the number on the door sorts them out.
	done := make(chan apartment)
	for number := range 60 {
		go func() { done <- paint(number) }()
	}
	var wall [24][960]byte
	for range 60 {
		a := <-done
		for y, row := range a.tiles {
			copy(wall[y][a.number*16:], row[:])
		}
	}
	for _, row := range wall {
		fmt.Println(string(row[:]))
	}
}
