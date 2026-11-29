# Snake 🐍 (Rust)

משחק סנייק לטרמינל, כתוב ב-Rust עם [crossterm](https://crates.io/crates/crossterm).

## הרצה

```sh
cd snake
cargo run --release
```

## שליטה

| מקש | פעולה |
|-----|-------|
| חיצים / WASD | תזוזה |
| r | משחק חדש (אחרי Game Over) |
| q / Esc | יציאה |

הנחש מאיץ ככל שהניקוד עולה.

## בדיקות

```sh
cargo test
```

לוגיקת המשחק נמצאת ב-`src/game.rs` (ללא I/O, ולכן קל לבדוק אותה), והציור והקלט ב-`src/main.rs`.
