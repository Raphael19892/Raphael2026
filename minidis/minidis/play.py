"""One-window mode for phones (Termux) and quick tries:

    python -m minidis.play

Starts the server in a background thread and opens a redis-cli-like prompt
in the same terminal, so nothing else (redis-cli, a second session) is needed.
"""
from __future__ import annotations

import asyncio
import os
import socket
import sys
import threading
import time

from .resp import encode_command
from .server import Server


def _start_server(port: int, aof: str) -> Server:
    srv = Server("127.0.0.1", port, aof)
    ready = threading.Event()
    err: list[BaseException] = []

    def run():
        async def main():
            try:
                await srv.start()
            except BaseException as e:  # port busy, etc.
                err.append(e)
                ready.set()
                return
            ready.set()
            await asyncio.Event().wait()
        asyncio.run(main())

    threading.Thread(target=run, daemon=True).start()
    ready.wait(10)
    if err:
        raise err[0]
    return srv


class _Reader:
    def __init__(self, sock: socket.socket) -> None:
        self.sock, self.buf = sock, b""

    def _line(self) -> bytes:
        while b"\r\n" not in self.buf:
            chunk = self.sock.recv(65536)
            if not chunk:
                raise ConnectionError("server closed the connection")
            self.buf += chunk
        line, self.buf = self.buf.split(b"\r\n", 1)
        return line

    def _exact(self, n: int) -> bytes:
        while len(self.buf) < n + 2:
            chunk = self.sock.recv(65536)
            if not chunk:
                raise ConnectionError("server closed the connection")
            self.buf += chunk
        data, self.buf = self.buf[:n], self.buf[n + 2:]
        return data

    def reply(self):
        line = self._line()
        t, rest = line[:1], line[1:].decode(errors="replace")
        if t == b"+":
            return ("status", rest)
        if t == b"-":
            return ("error", rest)
        if t == b":":
            return ("int", int(rest))
        if t == b"$":
            n = int(rest)
            return ("nil", None) if n < 0 else ("bulk", self._exact(n).decode(errors="replace"))
        if t == b"*":
            n = int(rest)
            return ("nil", None) if n < 0 else ("array", [self.reply() for _ in range(n)])
        return ("status", line.decode(errors="replace"))


def _fmt(r, indent: int = 0) -> list[str]:
    kind, v = r
    if kind == "status":
        return [v]
    if kind == "error":
        return [f"(error) {v}"]
    if kind == "int":
        return [f"(integer) {v}"]
    if kind == "nil":
        return ["(nil)"]
    if kind == "bulk":
        return v.split("\r\n") if "\r\n" in v else ['"' + v.replace('"', '\\"') + '"']
    if not v:
        return ["(empty array)"]
    out = []
    for i, item in enumerate(v, 1):
        sub = _fmt(item)
        pre = f"{i}) "
        out.append(pre + sub[0])
        out += [" " * len(pre) + s for s in sub[1:]]
    return out


def _split(line: str) -> list[str] | None:
    import shlex
    try:
        return shlex.split(line)
    except ValueError:
        return None


HELP = """\
Try these (Enter after each):
  SET name Raphael          save text
  GET name                  read it back
  INCR likes                a counter
  SET code 4821 EX 20       disappears after 20 seconds
  TTL code                  seconds left
  RPUSH tasks email bills   a list
  LPOP tasks                take the first item
  ZADD board 50 Dana 80 Yossi
  ZREVRANGE board 0 -1 WITHSCORES
  KEYS *                    everything stored
Type 'exit' to quit. Data is saved to minidis.aof and comes back next time."""


def main() -> None:
    port = int(os.environ.get("MINIDIS_PORT", "6380"))
    aof = os.environ.get("MINIDIS_AOF", "minidis.aof")
    try:
        srv = _start_server(port, aof)
    except OSError as e:
        print(f"Could not start on port {port}: {e}\nTry: MINIDIS_PORT=6390 python -m minidis.play")
        sys.exit(1)
    print(f"minidis is running on 127.0.0.1:{srv.port}  (data file: {aof}, {srv.db.size()} keys loaded)")
    print("Type HELP for examples.\n")
    sock = socket.create_connection(("127.0.0.1", srv.port))
    rd = _Reader(sock)
    interactive = sys.stdin.isatty()
    while True:
        try:
            line = input("minidis> " if interactive else "")
        except (EOFError, KeyboardInterrupt):
            print()
            break
        line = line.strip()
        # Forgive pasted examples: drop a copied "minidis>" prompt and our own banner lines.
        while line.lower().startswith("minidis>"):
            line = line[len("minidis>"):].strip()
        if not line or line.lower().startswith(("minidis is running", "type help")):
            continue
        if not interactive:
            print(f"minidis> {line}")
        if line.lower() in ("exit", "quit"):
            break
        if line.lower() == "help":
            print(HELP)
            continue
        args = _split(line)
        if not args:
            print("(error) unbalanced quotes")
            continue
        sock.sendall(encode_command(args))
        for out in _fmt(rd.reply()):
            print(out)
    sock.close()
    if srv.aof:
        srv.aof.fsync_now()
    time.sleep(0.05)
    print("bye — your data is in", aof)


if __name__ == "__main__":
    main()
