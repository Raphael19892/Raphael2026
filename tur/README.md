# טור אורח חיים בצורת הדף

`index.html` מעמד כל סימן מתוך `data/` (צריך שרת: `python3 -m http.server`).

עדכון הטקסט מוויקיטקסט, מתוך `tools/`: `python3 dl.py && python3 build.py`, ואז `node check.js` (מול שרת בפורט 8123) מוודא שאף מילה לא אבדה.

הטקסט: ויקיטקסט, CC BY-SA 4.0. הגופנים: SIL OFL, הרישיונות ב־`fonts/`.

ביאורים: קובץ לכל סימן ב־`biur/`, שיעורים ב־`tools/lessons.txt`, ואז `python3 tools/extra.py`.
