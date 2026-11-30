"""RESP2 — the Redis wire protocol.

Requests arrive as arrays of bulk strings:  *2\r\n$3\r\nGET\r\n$3\r\nkey\r\n
or as "inline" commands typed by hand:        GET key\r\n

The parser is incremental: feed() it whatever bytes the socket produced and
iterate to get every *complete* command. A partial command stays buffered
until the rest arrives, which is what makes pipelining work.
"""
from __future__ import annotations


class ProtocolError(Exception):
    pass


class Simple(str):
    """A simple-string reply: +OK"""


class Error(str):
    """An error reply: -ERR something"""


class _NullArray:
    """The *-1 reply (e.g. BLPOP timeout); distinct from an empty list."""


NULL_ARRAY = _NullArray()
OK = Simple("OK")
PONG = Simple("PONG")
QUEUED = Simple("QUEUED")

MAX_BULK = 512 * 1024 * 1024
MAX_INLINE = 64 * 1024


class Parser:
    def __init__(self) -> None:
        self.buf = bytearray()
        self.pos = 0

    def feed(self, data: bytes) -> None:
        if self.pos:
            del self.buf[: self.pos]
            self.pos = 0
        self.buf += data

    def __iter__(self):
        while True:
            cmd = self._parse_one()
            if cmd is None:
                return
            if cmd:  # skip empty inline lines
                yield cmd

    def _line(self, start: int) -> tuple[bytes, int] | None:
        end = self.buf.find(b"\r\n", start)
        if end < 0:
            if len(self.buf) - start > MAX_INLINE:
                raise ProtocolError("too big inline request")
            return None
        return bytes(self.buf[start:end]), end + 2

    def _parse_one(self) -> list[bytes] | None:
        if self.pos >= len(self.buf):
            return None
        if self.buf[self.pos] != ord("*"):
            got = self._line(self.pos)
            if got is None:
                return None
            line, self.pos = got
            return _split_inline(line)

        got = self._line(self.pos + 1)
        if got is None:
            return None
        head, p = got
        try:
            n = int(head)
        except ValueError:
            raise ProtocolError("invalid multibulk length")
        if n > 1024 * 1024:
            raise ProtocolError("invalid multibulk length")
        args: list[bytes] = []
        for _ in range(max(n, 0)):
            if p >= len(self.buf):
                return None
            if self.buf[p] != ord("$"):
                raise ProtocolError(f"expected '$', got '{chr(self.buf[p])}'")
            got = self._line(p + 1)
            if got is None:
                return None
            head, p = got
            try:
                ln = int(head)
            except ValueError:
                raise ProtocolError("invalid bulk length")
            if ln < 0 or ln > MAX_BULK:
                raise ProtocolError("invalid bulk length")
            if len(self.buf) < p + ln + 2:
                return None
            args.append(bytes(self.buf[p : p + ln]))
            p += ln + 2
        self.pos = p
        return args


def _split_inline(line: bytes) -> list[bytes]:
    """Split an inline command, honouring "double" and 'single' quotes."""
    out, cur, i, q = [], bytearray(), 0, None
    in_tok = False
    while i < len(line):
        c = line[i : i + 1]
        if q:
            if c == b"\\" and q == b'"' and i + 1 < len(line):
                i += 1
                cur += {b"n": b"\n", b"r": b"\r", b"t": b"\t"}.get(line[i : i + 1], line[i : i + 1])
            elif c == q:
                q = None
            else:
                cur += c
        elif c in (b'"', b"'"):
            q, in_tok = c, True
        elif c in (b" ", b"\t"):
            if in_tok:
                out.append(bytes(cur))
                cur, in_tok = bytearray(), False
        else:
            cur += c
            in_tok = True
        i += 1
    if q:
        raise ProtocolError("unbalanced quotes in request")
    if in_tok:
        out.append(bytes(cur))
    return out


def encode(value, out: list[bytes]) -> None:
    """Append the RESP encoding of a Python reply value to `out`."""
    if value is None:
        out.append(b"$-1\r\n")
    elif isinstance(value, Error):
        out.append(b"-" + value.encode() + b"\r\n")
    elif isinstance(value, Simple):
        out.append(b"+" + value.encode() + b"\r\n")
    elif isinstance(value, bool):
        out.append(b":1\r\n" if value else b":0\r\n")
    elif isinstance(value, int):
        out.append(b":%d\r\n" % value)
    elif isinstance(value, (bytes, bytearray)):
        out.append(b"$%d\r\n" % len(value))
        out.append(bytes(value))
        out.append(b"\r\n")
    elif isinstance(value, str):
        encode(value.encode(), out)
    elif isinstance(value, float):
        encode(format_float(value), out)
    elif value is NULL_ARRAY:
        out.append(b"*-1\r\n")
    elif isinstance(value, (list, tuple)):
        out.append(b"*%d\r\n" % len(value))
        for v in value:
            encode(v, out)
    else:  # pragma: no cover - programming error
        raise TypeError(f"cannot encode {type(value)!r}")


def encode_command(args) -> bytes:
    out: list[bytes] = []
    encode([a if isinstance(a, bytes) else str(a).encode() for a in args], out)
    return b"".join(out)


def format_float(x: float) -> bytes:
    if x == float("inf"):
        return b"inf"
    if x == float("-inf"):
        return b"-inf"
    if x == int(x) and abs(x) < 1e17:
        return b"%d" % int(x)
    return repr(x).encode()
