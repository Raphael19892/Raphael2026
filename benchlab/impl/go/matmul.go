// Parallel matrix multiply: rows split across CPU cores. Usage: matmul N
package main

import (
	"fmt"
	"os"
	"runtime"
	"strconv"
	"sync"
	"time"
)

func main() {
	if len(os.Args) != 2 {
		fmt.Fprintln(os.Stderr, "usage: matmul N")
		os.Exit(1)
	}
	n, err := strconv.Atoi(os.Args[1])
	if err != nil || n <= 0 {
		fmt.Fprintln(os.Stderr, "N must be a positive integer")
		os.Exit(1)
	}
	a, b, c := make([]float64, n*n), make([]float64, n*n), make([]float64, n*n)
	for k := 0; k < n*n; k++ {
		a[k] = float64(k%7) / 7.0
		b[k] = float64(k%5) / 5.0
	}
	workers := runtime.NumCPU()
	t0 := time.Now()
	var wg sync.WaitGroup
	for w := 0; w < workers; w++ {
		wg.Add(1)
		go func(w int) {
			defer wg.Done()
			for i := w; i < n; i += workers {
				row := c[i*n : (i+1)*n]
				for k := 0; k < n; k++ {
					aik := a[i*n+k]
					brow := b[k*n : (k+1)*n]
					for j := range row {
						row[j] += aik * brow[j]
					}
				}
			}
		}(w)
	}
	wg.Wait()
	secs := time.Since(t0).Seconds()
	sum := 0.0
	for _, v := range c {
		sum += v
	}
	fmt.Printf("%.9f %.17g\n", secs, sum)
}
