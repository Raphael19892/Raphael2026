"""A real app on top of minidis: a ❤️ like button website.

    python -m minidis.likes

Then open http://127.0.0.1:8000 in the phone's browser.
Every click runs INCR likes on the database; the numbers survive restarts
because minidis writes them to likes.aof.
"""
from __future__ import annotations

import json
import os
import socket
import time
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer

from .client import Client
from .play import _start_server

PAGE = """<!doctype html>
<html lang="he" dir="rtl"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>לייקים</title>
<style>
  body { margin:0; min-height:100vh; display:flex; flex-direction:column; align-items:center; justify-content:center; gap:18px;
         font-family:system-ui,sans-serif; background:#fff4f6; color:#2a1a1f; text-align:center; padding:16px; box-sizing:border-box; }
  @media (prefers-color-scheme: dark) { body { background:#1b1115; color:#f6e8ec; } }
  h1 { margin:0; font-size:22px; font-weight:600; }
  #heart { font-size:120px; line-height:1; border:0; background:none; cursor:pointer; transition:transform .1s; padding:0; }
  #heart:active { transform:scale(.85); }
  #n { font-size:64px; font-weight:800; font-variant-numeric:tabular-nums; }
  .small { opacity:.7; font-size:15px; max-width:32ch; line-height:1.5; }
  .pop { animation:pop .35s ease-out; }
  @keyframes pop { 50% { transform:scale(1.25); } }
</style></head><body>
  <h1>לחצו על הלב</h1>
  <button id="heart" aria-label="לייק">❤️</button>
  <div id="n">…</div>
  <div class="small">כל לחיצה נשמרת במסד הנתונים minidis שרץ בטלפון.<br>
  סגרו הכול ופתחו מחדש: המספר יישאר.<br>
  ביקורים בדף: <b id="v">…</b></div>
<script>
  const n = document.getElementById('n'), v = document.getElementById('v'), h = document.getElementById('heart');
  function show(d) { n.textContent = d.likes; v.textContent = d.visits; }
  h.onclick = async () => {
    h.classList.remove('pop'); void h.offsetWidth; h.classList.add('pop');
    show(await (await fetch('/like', { method: 'POST' })).json());
  };
  fetch('/visit', { method: 'POST' }).then(r => r.json()).then(show);
  setInterval(async () => show(await (await fetch('/stats')).json()), 2000);
</script></body></html>"""


def main() -> None:
    db_port = int(os.environ.get("MINIDIS_PORT", "6381"))
    web_port = int(os.environ.get("WEB_PORT", "8000"))
    srv = _start_server(db_port, os.environ.get("MINIDIS_AOF", "likes.aof"))
    db = Client(port=srv.port)

    def stats():
        return {"likes": int(db.call("GET", "likes") or 0), "visits": int(db.call("GET", "visits") or 0)}

    class Handler(BaseHTTPRequestHandler):
        def _send(self, code, body, ctype):
            data = body.encode() if isinstance(body, str) else body
            self.send_response(code)
            self.send_header("Content-Type", ctype)
            self.send_header("Content-Length", str(len(data)))
            self.send_header("Cache-Control", "no-store")
            self.end_headers()
            self.wfile.write(data)

        def do_GET(self):
            if self.path == "/":
                self._send(200, PAGE, "text/html; charset=utf-8")
            elif self.path == "/stats":
                self._send(200, json.dumps(stats()), "application/json")
            else:
                self._send(404, "not found", "text/plain")

        def do_POST(self):
            if self.path == "/like":
                db.call("INCR", "likes")
                print(f"{time.strftime('%H:%M:%S')}  ❤️  INCR likes  -> {db.call('GET', 'likes')}")
            elif self.path == "/visit":
                db.call("INCR", "visits")
            else:
                return self._send(404, "not found", "text/plain")
            self._send(200, json.dumps(stats()), "application/json")

        def log_message(self, *a):  # keep the terminal readable
            pass

    try:
        web = ThreadingHTTPServer(("0.0.0.0", web_port), Handler)
    except OSError as e:
        print(f"Port {web_port} is busy ({e}). Try: WEB_PORT=8080 python -m minidis.likes")
        return
    lan = ""
    try:
        s = socket.socket(socket.AF_INET, socket.SOCK_DGRAM)
        s.connect(("10.255.255.255", 1))
        lan = s.getsockname()[0]
        s.close()
    except OSError:
        pass
    print("\n  ❤️  The like button is running!\n")
    print(f"  Open in this phone's browser:   http://127.0.0.1:{web_port}")
    if lan and not lan.startswith("127."):
        print(f"  Other devices on the same WiFi: http://{lan}:{web_port}")
    s0 = stats()
    print(f"\n  Saved so far: {s0['likes']} likes, {s0['visits']} visits.  Ctrl+C to stop.\n")
    try:
        web.serve_forever()
    except KeyboardInterrupt:
        pass
    finally:
        web.server_close()
        if srv.aof:
            srv.aof.fsync_now()
        print("\n  Stopped. Your likes are saved in likes.aof")


if __name__ == "__main__":
    main()
