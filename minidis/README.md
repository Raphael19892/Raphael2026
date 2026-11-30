# minidis

שרת מסד נתונים בזיכרון, תואם Redis, כתוב בפייתון בלבד (ספרייה סטנדרטית, בלי תלויות).

A Redis-compatible in-memory data server in pure Python (standard library only).
The official `redis-cli`, `redis-benchmark` and `redis-py` client talk to it unchanged.

## הרצה

```bash
python3 -m minidis --port 6380                       # בזיכרון בלבד
python3 -m minidis --port 6380 --aof data.aof        # עם שמירה לדיסק
redis-cli -p 6380 set hello world
```

**בטלפון (Termux) או בלי redis-cli:** שרת ומסוף באותו חלון, רק פייתון נדרש:

```bash
python -m minidis.play
```

## מה יש בפנים

| חלק | קובץ | מה הוא עושה |
|---|---|---|
| פרוטוקול | `minidis/resp.py` | מפענח RESP2 בהדרגה (pipelining, חבילות TCP חלקיות, פקודות inline) |
| מאגר | `minidis/db.py` | מחרוזות, רשימות, hash, sets, sorted sets; תפוגה עצלה + מחזור דגימה אקטיבי כמו ב-Redis |
| פקודות | `minidis/commands.py` | כ-90 פקודות, כולל SET עם EX/PX/NX/XX/GET, ZADD, BLPOP, PUB/SUB |
| שרת | `minidis/server.py` | asyncio בתהליכון אחד (כל פקודה אטומית בלי נעילות), pub/sub, תורים חוסמים, AOF |

**שמירה לדיסק (AOF):** כל פקודת כתיבה נרשמת לקובץ לפני שהלקוח מקבל אישור. זמני תפוגה נרשמים כחותמת זמן מוחלטת, כך שאחרי קריסה והפעלה מחדש התפוגה ממשיכה נכון. מדיניות fsync: `always` / `everysec` / `no`. `BGREWRITEAOF` דוחס את הקובץ, ויש דחיסה אוטומטית. זנב קטוע אחרי קריסה מתוקן אוטומטית.

## בדיקות

```bash
pip install redis pytest
python3 -m pytest tests
```

22 בדיקות מקצה לקצה מול תהליך שרת אמיתי, עם הלקוח הרשמי `redis-py`: כל סוגי הנתונים, תפוגה, pipelining של 10,000 פקודות, 20 לקוחות במקביל, pub/sub, תור עבודות חוסם, הישרדות אחרי `kill -9`, דחיסת AOF ותיקון קובץ פגום.

## ביצועים

`redis-benchmark`, 50 לקוחות, על מכונה עם 4 ליבות:

| | minidis (Python) | Redis 7 (C) |
|---|---|---|
| SET | ~21K פקודות/שנייה | ~92K |
| GET | ~27K | ~124K |
| GET, pipeline 16 | ~171K | ~1.1M |

Redis המקורי מהיר פי 4–7, כצפוי משפת C. ההבדל הארכיטקטוני (תהליכון אחד, פרסור הדרגתי, AOF) זהה.

## מה חסר לעומת Redis

טרנזקציות (MULTI/EXEC), סקריפטים ב-Lua, רפליקציה, cluster, streams, RESP3, וקובץ snapshot (RDB).
