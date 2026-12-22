# Bells made of bell curves. R draws each one straight from the normal density:
# dnorm() of x squared is a flat-topped bell curve, outer() turns its heights into a solid bell.
x     <- -5:5
curve <- dnorm(x^2, sd = 10) / dnorm(0, sd = 10)     # 1 in the middle, nothing at the edges
top   <- 9 - round(7 * curve)                        # first tile of metal in each column

bell <- outer(1:12, seq_along(x), function(row, col) as.integer(row >= top[col] & row <= 9))
bell[9, ] <- 2L                                      # the lip
bell[1, 5:7] <- c(2L, 2L, 2L)                        # the loop it hangs from
bell[cbind(c(10, 10, 10, 11), c(5, 6, 7, 6))] <- 3L  # the clapper
bell[cbind(c(4, 5, 6, 7), c(4, 4, 4, 4))] <- 0L      # a gleam on the metal

tile <- matrix(0L, 24, 24)
tile[1:12, 1:11] <- bell
# rings of sound in the open corner: every tile at distance 1 or 3 from the centre
away <- outer(1:12, 1:12, function(row, col) abs(row - 6) + abs(col - 6))
tile[1:12, 13:24][away == 1] <- 1L
tile[1:12, 13:24][away == 3] <- 2L

# half drop: the same tile shifted by twelve both ways, with modular indices
shift <- (0:23 - 12) %% 24 + 1
tile  <- tile + tile[shift, shift]

writeLines(apply(tile, 1, paste, collapse = ""))
