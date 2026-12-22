-- One ribbon for every letter of the Fibonacci word, an endless text that never settles into a
-- repeating pattern. Haskell is lazy: it reads only as much of the text as one floor needs.
module Main (main) where

-- Every A grows into AB and every B into A, so the word can be written in terms of itself.
word :: String
word = "AB" ++ drop 2 (concatMap grow word)
  where
    grow 'A' = "AB"
    grow _   = "A"

-- A letter and the one after it choose the ribbon: two white hems, a stitched middle, a shadow.
ribbon :: Char -> Char -> String
ribbon 'A' 'A' = wide 30 "33" "22222d2222" "3322"
ribbon 'A' _   = wide 30 "33" "1111pp1111" "3322"
ribbon _   _   = wide 16 "444" "" "22"

-- Behind every ribbon there is as much wall as you care to ask for.
wide :: Int -> String -> String -> String -> String
wide n left middle right = take n (left ++ middle ++ right ++ repeat '0')

strip :: String
strip = concat (zipWith ribbon word (tail word))

-- Each row starts one tile further along the same strip, and that alone makes the slant.
-- The first 39 ribbons fill 960 tiles exactly, so the ring closes without a seam.
row :: Int -> String
row y = map stitch (take 960 (drop y strip))
  where
    stitch 'd' = if threadOnTop then '1' else '2'
    stitch 'p' = if threadOnTop then '3' else '1'
    stitch c   = c
    threadOnTop = y `mod` 8 < 6

main :: IO ()
main = mapM_ (putStrLn . row) [0 .. 23]
