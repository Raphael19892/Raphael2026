#!/usr/bin/env bash
# בונה את rega.apk מתוך קבצי האתר וקוד ה-Java (בלי Gradle).
# דרישות (אובונטו): apt-get install android-sdk-build-tools android-sdk-platform-23 dalvik-exchange apksigner zipalign openjdk-17-jdk-headless
# שימוש: ./build.sh  ->  ../dist/rega.apk
# חתימה: משתנה KEYSTORE (ברירת מחדל: android/release.keystore, נוצר אוטומטית אם חסר. לא נשמר ב-git).
# שימו לב: APK שנחתם במפתח אחר לא יותקן מעל הגרסה הקיימת. לפני החלפת מפתח: גיבוי בהגדרות של רגע.
set -euo pipefail
HERE="$(cd "$(dirname "$0")" && pwd)"
WEB="$(cd "$HERE/.." && pwd)"
SDK=/usr/lib/android-sdk
JAR="$SDK/platforms/android-23/android.jar"
OUT="$HERE/build"
DIST="$WEB/dist"
KEYSTORE="${KEYSTORE:-$HERE/release.keystore}"
KS_PASS="${KS_PASS:-rega-local-key}"
ALIAS=rega

rm -rf "$OUT"
mkdir -p "$OUT/assets/www" "$OUT/classes" "$DIST"

# 1) האפליקציה עצמה (אותם קבצים כמו באתר)
cp -r "$WEB/css" "$WEB/js" "$WEB/fonts" "$WEB/icons" "$OUT/assets/www/"
python3 - "$WEB/index.html" "$OUT/assets/www/index.html" <<'PY'
import re, sys
s = open(sys.argv[1], encoding='utf-8').read()
s = re.sub(r'\s*<link rel="manifest"[^>]*>', '', s)
open(sys.argv[2], 'w', encoding='utf-8').write(s)
PY

# 2) משאבים + מניפסט. resources.arsc חייב להישמר לא דחוס (דרישה מאנדרואיד 11 ומעלה).
aapt package -f -0 arsc -M "$HERE/AndroidManifest.xml" -S "$HERE/res" -A "$OUT/assets" -I "$JAR" \
  -F "$OUT/unsigned.apk" --min-sdk-version 24 --target-sdk-version 34

# 3) Java -> dex. מקמפלים מול android.jar כדי לתפוס שימוש ב-API שלא קיים בטלפון.
if ! javac -nowarn -Xlint:-options -encoding UTF-8 -source 8 -target 8 -bootclasspath "$JAR" \
  -d "$OUT/classes" $(find "$HERE/src" -name '*.java') 2> "$OUT/javac.log"; then
  grep -v '^Picked up' "$OUT/javac.log" >&2
  exit 1
fi
dalvik-exchange --dex --min-sdk-version=24 --output="$OUT/classes.dex" "$OUT/classes"
(cd "$OUT" && aapt add unsigned.apk classes.dex >/dev/null)

# 4) יישור וחתימה
zipalign -f -p 4 "$OUT/unsigned.apk" "$OUT/aligned.apk"
if [ ! -f "$KEYSTORE" ]; then
  keytool -genkeypair -keystore "$KEYSTORE" -storepass "$KS_PASS" -keypass "$KS_PASS" -alias "$ALIAS" \
    -keyalg RSA -keysize 2048 -validity 10000 -dname "CN=Rega, O=Rega, C=IL" 2>&1 | grep -v "^Picked up" || true
fi
run() { if ! "$@" > "$OUT/step.log" 2>&1; then grep -v '^Picked up' "$OUT/step.log" >&2; exit 1; fi; }
run apksigner sign --ks "$KEYSTORE" --ks-pass "pass:$KS_PASS" --ks-key-alias "$ALIAS" --out "$DIST/rega.apk" "$OUT/aligned.apk"
run apksigner verify --min-sdk-version 24 "$DIST/rega.apk"
rm -f "$DIST/rega.apk.idsig"
echo "APK: $DIST/rega.apk ($(du -h "$DIST/rega.apk" | cut -f1))"
