\\ Ulam's spiral: walk 1, 2, 3, ... in a square spiral on the Gaussian integers.
\\ The walk is a thin thread; every prime number on it gets a bead.
wall = matrix(24, 24);
paint(z, c) = wall[(imag(z) % 24) + 1, (real(z) % 24) + 1] = c;
bead(n) = if (isprime(n), 3, 2);

spiral(start) =
{
  my(z = start, d = 1, n = 1, side = 1);
  paint(z, 1);                        \\ the start, at number 1
  while (n < 36,
    for (turn = 1, 2,
      for (s = 1, side,
        if (n < 36,
          paint(z + d, 2);               \\ thread between two numbers
          z += 2*d; n++;
          paint(z, bead(n))));
      d *= -I);
    side++);
}

foreach ([4 + 6*I, 16 + 18*I], c, spiral(c));
\\ a small diamond in each gap
{
  foreach ([17 + 5*I, 5 + 17*I], c,
    paint(c, 3); for (k = 0, 3, paint(c + 2*I^k, 1); paint(c + I^k, 1)));
}

for (y = 1, 24, print(concat(apply(v -> Str(v), Vec(wall[y, ])))));
quit
