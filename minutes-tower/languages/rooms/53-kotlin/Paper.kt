// Kotlin is named after an island near Saint Petersburg: here are its lighthouses.

const val SIDE = 24

// The left half of the picture; the right half is its mirror.
val lighthouse = """
    .....#
    ....##
    ....#o
    ooo.#o
    ...###
    ....##
    ....~~
    ....##
    ...~~~
    ..####
    .#####
""".trimIndent().lines().map { it + it.reversed().drop(1) }

val wave = listOf(".~~...~~.", "~..~.~..~")

class Wall {
    private val cells = Array(SIDE) { CharArray(SIDE) { '0' } }

    private val Char.ink get() = when (this) { '#' -> '1'; '~' -> '2'; 'o' -> '3'; else -> null }

    fun stamp(sprite: List<String>, left: Int, top: Int) {
        for ((dy, row) in sprite.withIndex())
            for ((dx, ch) in row.withIndex())
                ch.ink?.let { cells[(top + dy) % SIDE][(left + dx) % SIDE] = it }
    }

    override fun toString() = cells.joinToString("\n") { String(it) }
}

fun main() = println(Wall().apply {
    for (shift in listOf(0, SIDE / 2)) {
        stamp(lighthouse, shift, shift)
        stamp(wave, shift + 1, shift + 11)
        stamp(wave, shift + 13, shift + 4)
        stamp(wave, shift + 13, shift + 8)
    }
})
