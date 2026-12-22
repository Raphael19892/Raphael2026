# Language programs: what each one must do

The Tower of Minutes is a clock in the shape of a round tower: 24 floors (hours) with 60
apartments each (minutes). Eighty-four programming languages build it.

* **24 floors**: one language per hour, in order of birth. Its program prints the ceramic
  mosaic that covers the outside wall of its whole floor.
* **60 rooms**: one language per minute, in order of birth. Its program prints the wallpaper
  inside every apartment of that minute.

So each of the 1,440 apartments is a meeting of two languages, and no pair repeats.
The visitor sees the picture, reads one plain Hebrew sentence about it, and can open the source.
The picture is therefore the point. Then the code: short, idiomatic, something a fan of that
language would smile at.

## Folder

`languages/floors/HH-slug/` or `languages/rooms/MM-slug/`, holding exactly three files:

* the source, `mosaic.<ext>` or `paper.<ext>` (one file; 15 to 70 lines; at most 100 columns wide;
  comments in English, few and useful; ASCII only);
* `run.sh`: compiles into `$OUT` (an empty temp folder) and runs. Nothing may be written to the
  source folder. stdout is the picture and nothing else;
* `meta.json`: `{"name": "Fortran", "year": 1957, "file": "mosaic.f90", "he": "..."}`.

`he` is one plain Hebrew sentence of at most 110 characters for someone who has never programmed:
what is drawn, and what it has to do with this language. The language is feminine in Hebrew
(שפה): "Pascal ציירה את המשולש של פסקל, ...". No jargon, no niqqud, no long dash, no exclamation mark.

## Floor mosaic

* 24 lines of 960 digits, each 0 to 4. Deterministic, no input, no network, no clock. Under 20 s.
* The line is seen exactly as printed, wrapped once around the outside of the tower.
* Every 16 columns are one apartment. A window with coloured shutters hides columns 3 to 12 and
  rows 5 to 19 of each 16 by 24 block. What stays visible: a band of 5 rows above the windows,
  a band of 4 rows below them, and pillars 6 columns wide between them.
  Compose for that. Either let small things live inside the bands and pillars, or make shapes
  large enough to read through the windows as they pass behind them.
* Digits: 0 wall colour (45% to 70% of the tiles), 1 main pattern, 2 deep shade, 3 light,
  4 a rare accent (under 6%).
* It is looked at from two distances. From afar one tile is about one pixel, so there must be a
  clear rhythm along the floor (something the size of 1 to 6 apartments), not noise. Close up a
  tile is large, so the drawing around each window must be crisp and deliberate.
* Do not draw letters, digits or logos.

## Room wallpaper

* 24 lines of 24 digits, each 0 to 3. It repeats in both directions, so it must tile seamlessly.
* 0 is the paper (50% to 75%), 1 the main motif, 2 a second tone, 3 a small accent (under 8%).
* It is real wallpaper: calm, regular, pretty at small size, clear at large size, because a person
  stands in front of it. One motif, well placed (a half-drop repeat usually looks best).
* The motif comes from the language: its name, its birthplace, its history or its favourite trick.

## Check and look

    python3 tools/run_languages.py floors 5        # or: rooms 12
    python3 tools/preview.py floor 5               # or: room 12  -> prints the path of a PNG

Open the PNG with the Read tool and judge it as a designer would: is it handsome, is it
recognisable, would two neighbouring floors look different? Fix and look again.
