# AWK: little auks. One bird is drawn; its neighbour looks the other way.
BEGIN {
    # K = black coat, w = white belly, o = beak and feet
    split("....KKK.... ..K.KKKK... ooKKKKKK... ...wwKKKK.. ..wwwKKKK.. ..wwwKKKKK. " \
          "..wwwwKKKK. ..wwwwKKKKK ...wwwKKKKK ....wwKKK.K .....o.o... ....oo.oo..", auk)
    colour["K"] = 1; colour["w"] = 2; colour["o"] = 3

    for (row = 1; row <= 12; row++) {
        n = split(auk[row], c, "")
        for (i = 1; i <= n; i++) {
            if (!(c[i] in colour)) continue
            wall[row - 1, i - 1] = colour[c[i]]               # facing left
            wall[(row + 11) % 24, 23 - i] = colour[c[i]]      # facing right, half a drop down
        }
    }
    for (y = 0; y < 24; y++) {
        line = ""
        for (x = 0; x < 24; x++) line = line (wall[y, x] + 0)
        print line
    }
}
