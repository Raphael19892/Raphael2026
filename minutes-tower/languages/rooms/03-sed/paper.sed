# sed, the stream editor, lets three streams run down the wall.
# Each input line is one wave: its height column by column (0 = crest, 3 = trough).

# the same water flows on: a third of a wave further on every line
2s/^\(.\{4\}\)\(.*\)/\2\1/
3s/^\(.\{8\}\)\(.*\)/\2\1/

# twice across the wall
s/.*/&&/
h

# y/// turns heights into one row of tiles: 1 is the water, 2 its shadow
y/0123/1000/
p
g
y/0123/0100/
p
g
y/0123/2010/
p
g
y/0123/0201/
p
g
y/0123/0020/
p
g
y/0123/0002/
p

# two quiet rows, where drops of spray jump off the crest
g
y/0123/0000/
s/./3/5
s/./3/17
p
s/3/0/g
p
