// "Scala" is Italian for staircase: flights of stairs climbing across the wall.
object Paper extends App {
  val Size = 24
  val Step = 4                                  // each step is 4 wide and 4 high

  def wrap(n: Int): Int = ((n % Size) + Size) % Size

  // Every tile of one flight, named by where it sits.
  val flights: Map[(Int, Int), Char] = (for {
    flight <- 0 until 2                         // two flights, half a paper apart
    step   <- 0 until Size / Step
    left    = step * Step
    top     = flight * 12 - step * Step
    part   <- Seq(
                (for (i <- 0 until Step; j <- 1 to 2) yield (i, j, '2')),   // the stone below
                (for (j <- 0 to Step) yield (0, j, '1')),                   // riser
                (for (i <- 0 until Step) yield (i, 0, '1'))                 // tread
              ).flatten
    (dx, dy, ink) = part
  } yield (wrap(left + dx), wrap(top + dy)) -> ink).toMap

  // A little ball hopping down every other step.
  val balls: Map[(Int, Int), Char] = (for {
    (x, y) <- Seq((6, 5), (18, 17))
    dx     <- -1 to 1
    dy     <- -1 to 1
    if dx * dy == 0                             // round off the corners
  } yield (x + dx, y + dy) -> '3').toMap

  val paper = flights ++ balls

  for (y <- 0 until Size)
    println((for (x <- 0 until Size) yield paper.getOrElse((x, y), '0')).mkString)
}
