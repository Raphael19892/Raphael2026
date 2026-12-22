# Make: every row is a target, and it may only be built after the row above it.
# The picture: towers of toy blocks, three, two, one, and a flag on top.

A := 111
B := 222
top  := 0000$(A)0000
mid  := 00$(B)0$(B)00
base := $(A)0$(A)0$(A)

s0  := 00000233300
s1  := $(top)
s2  := $(top)
s3  := $(top)
s4  := 00000000000
s5  := $(mid)
s6  := $(mid)
s7  := $(mid)
s8  := 00000000000
s9  := $(base)
s10 := $(base)
s11 := $(base)

LOW  := 0 1 2 3 4 5 6 7 8 9 10 11
HIGH := 12 13 14 15 16 17 18 19 20 21 22 23
NONE := 000000000000

# half-drop: the upper rows build on the left, the lower rows on the right
$(foreach n,$(LOW),$(eval row$n: ; @echo $(s$n)0$(NONE)))
$(foreach j,$(join $(HIGH),$(addprefix :,$(LOW))),\
  $(eval n := $(firstword $(subst :, ,$j)))\
  $(eval k := $(lastword $(subst :, ,$j)))\
  $(eval row$n: ; @echo $(NONE)$(s$k)0))

# the order of building: row1 after row0, row2 after row1, ...
ALL := $(LOW) $(HIGH)
$(foreach p,$(join $(addprefix row,$(wordlist 2,24,$(ALL))),$(addprefix :row,$(ALL))),\
  $(eval $(subst :,: ,$p)))

.DEFAULT_GOAL := row23
