"""One python, sixty apartments long: under one window, over the next, from tail to tongue."""
from math import atan2, hypot, pi

# A quarter of one diamond: rows from the spine to the flank, columns from its heart outwards.
SCALES = ("4223",
          "2233")

HEAD = ("32222333330000000",
        "22442332233000000",
        "22442332233300440",
        "32222332222244000",
        "00000333333000440")

FERN = ("00011000",
        "01111110",
        "11011011",
        "10011001")


def spine(u, v):
    """Measure one bend: how far along the snake, and how far from its spine, is this spot?"""
    if v > 12:                                  # the lower half is the upper half, turned round
        along, away = spine(-u, 24 - v)
        return -along, away
    if u >= 4:                                  # lying flat above the window
        return 8 + u, abs(v - 2)
    if v >= 6:                                  # climbing between two windows
        return 12 - v, abs(u)
    return 6 + 12 * atan2(6 - v, 4 - u) / pi, abs(4 - hypot(4 - u, 6 - v))


def tile(x, y):
    nose = (x - 947) % 960
    if y < 5 and nose < 17:
        return HEAD[y][nose]
    if x > 946 and y > 12:                      # the tail begins just before the ring closes
        x -= 960
    bend = min(max((x + 8) // 16, 1), 59)
    u, v = x + 0.5 - 16 * bend, y + 0.5
    along, away = spine(u, v if bend % 2 else 24 - v)
    tail = x < 12 and 24 - v > 2.6 + x / 6
    if away < 2 and not tail:
        return SCALES[int(away)][int(abs((along + 4) % 8 - 4))]
    window, column = divmod(x, 16)
    depth = 23 - y if window % 2 else y         # a fern grows on the side the snake leaves free
    if depth < 4 <= column < 12 and 0 <= window < 59:
        return FERN[depth][column - 4]
    return "0"


for y in range(24):
    print("".join(tile(x, y) for x in range(960)))
