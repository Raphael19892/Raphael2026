-- A wall of windows, so it is drawn with window functions: every roof line is a running total.
WITH RECURSIVE
  counter(n) AS (SELECT 0 UNION ALL SELECT n + 1 FROM counter WHERE n < 959),

  -- One city block is 96 columns: at column x the roof climbs up, or drops, by so many tiles.
  step(city, x, up) AS (VALUES
    ('near', 0, 21), ('near', 1, -5), ('near', 2, -2), ('near', 3,-12), ('near', 5,  1),
    ('near', 6,  1), ('near',10, -1), ('near',11, -1), ('near',13,  7), ('near',15,  2),
    ('near',17, -2), ('near',19, -5), ('near',21, -1), ('near',27,  1), ('near',29,  9),
    ('near',30,  2), ('near',31,  2), ('near',33, -2), ('near',34, -2), ('near',35,-10),
    ('near',38,  1), ('near',42, -2), ('near',45,  6), ('near',48,  4), ('near',51, -8),
    ('near',54, -1), ('near',58,  1), ('near',61, 12), ('near',62,  2), ('near',66, -2),
    ('near',67,-14), ('near',69,  1), ('near',70,  1), ('near',74, -1), ('near',77,  7),
    ('near',79, -3), ('near',81,  3), ('near',83, -6), ('near',85, -1), ('near',91,  1),
    ('near',93, 10), ('near',94,  2), ('near',95,  5),
    ('far', 10, 14), ('far', 12,  5), ('far', 14,  3), ('far', 18, -3), ('far', 20, -5),
    ('far', 22,-14), ('far', 43, 16), ('far', 46,  4), ('far', 56,-20), ('far', 75, 18),
    ('far', 77,  4), ('far', 83, -4), ('far', 85,-18)),

  -- PARTITION BY starts every block again from street level.
  skyline AS (
    SELECT c.city, n AS x,
           coalesce(SUM(up) OVER (PARTITION BY c.city, n / 96 ORDER BY n), 0) AS roof
    FROM counter
    CROSS JOIN (SELECT DISTINCT city FROM step) AS c
    LEFT JOIN step ON step.city = c.city AND step.x = n % 96),

  tile AS (
    SELECT near.x, floor.n AS height, CASE
        WHEN floor.n > max(near.roof, far.roof) THEN 0                             -- sky
        WHEN floor.n > near.roof THEN 1                                            -- far city
        WHEN floor.n <= 2 AND near.x % 16 IN (7, 8) THEN 4                         -- doors
        WHEN floor.n > 20 THEN 4                                                   -- beacons
        WHEN floor.n % 3 = 2 AND near.x % 16 IN (1, 4, 11, 14) THEN 3              -- lamps
        ELSE 2 END AS colour
    FROM skyline near JOIN skyline far USING (x) JOIN counter floor ON floor.n BETWEEN 1 AND 24
    WHERE near.city = 'near' AND far.city = 'far')

SELECT group_concat(colour, '' ORDER BY x) FROM tile GROUP BY height ORDER BY height DESC;
