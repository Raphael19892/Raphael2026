/* A tartan. Every hex digit below is one coloured thread, and XOR and AND do the weaving. */
#include <stdint.h>
#include <stdio.h>

enum { WIDE = 960, HIGH = 24 };

/* Half a sett fits in one machine word: sixteen threads, four bits each. */
static const uint64_t sett[2] = { 0x2222300000000034, 0x2222300000001333 };

/* Threads 16 to 31 mirror the first sixteen: XOR with all ones counts backwards. */
static unsigned thread(uint64_t half, unsigned i)
{
    i ^= -(i >> 4 & 1);
    return half >> 4 * (~i & 15) & 7;
}

/* Adding without a plus sign: XOR is the sum, AND is the carry. */
static unsigned add(unsigned a, unsigned b)
{
    return b ? add(a ^ b, (a & b) << 1) : a;
}

int main(void)
{
    for (unsigned y = 0; y < HIGH; y++) {
        for (unsigned x = 0; x < WIDE; x++) {
            unsigned warp = thread(sett[x >> 5 & 1], x);    /* hangs down the wall */
            unsigned weft = thread(sett[0], y + 13);        /* runs around the tower */
            unsigned over = -(add(x, y) >> 1 & 1);          /* twill: two over, two under */
            putchar('0' + (weft ^ ((warp ^ weft) & over))); /* choose one without an if */
        }
        putchar('\n');
    }
    return 0;
}
