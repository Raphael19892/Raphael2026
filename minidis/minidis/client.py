"""A tiny blocking client — enough for apps to talk to minidis (or real Redis).

    c = Client(port=6380)
    c.call("INCR", "likes")   # -> 1
"""
from __future__ import annotations

import socket
import threading

from .resp import encode_command


class ServerError(Exception):
    pass


class Client:
    def __init__(self, host: str = "127.0.0.1", port: int = 6380) -> None:
        self.sock = socket.create_connection((host, port))
        self.buf = b""
        self.lock = threading.Lock()   # safe to share between threads

    def call(self, *args):
        with self.lock:
            self.sock.sendall(encode_command([str(a) if not isinstance(a, bytes) else a for a in args]))
            return self._reply()

    def _fill(self) -> None:
        chunk = self.sock.recv(65536)
        if not chunk:
            raise ConnectionError("server closed the connection")
        self.buf += chunk

    def _line(self) -> bytes:
        while b"\r\n" not in self.buf:
            self._fill()
        line, self.buf = self.buf.split(b"\r\n", 1)
        return line

    def _reply(self):
        line = self._line()
        t, rest = line[:1], line[1:]
        if t == b"+":
            return rest.decode()
        if t == b"-":
            raise ServerError(rest.decode())
        if t == b":":
            return int(rest)
        if t == b"$":
            n = int(rest)
            if n < 0:
                return None
            while len(self.buf) < n + 2:
                self._fill()
            data, self.buf = self.buf[:n], self.buf[n + 2:]
            return data.decode(errors="replace")
        if t == b"*":
            n = int(rest)
            return None if n < 0 else [self._reply() for _ in range(n)]
        raise ServerError(f"bad reply: {line!r}")

    def close(self) -> None:
        self.sock.close()
