"""The network server: asyncio event loop, pipelining, pub/sub, blocking pops
and append-only-file persistence.

Like Redis, everything runs on a single thread. Commands execute one at a
time, so every command is atomic without any locks; concurrency comes from
the event loop multiplexing thousands of sockets.
"""
from __future__ import annotations

import asyncio
import fnmatch
import itertools
import logging
import os
import sys
import time
from collections import defaultdict, deque

from . import __version__
from .commands import COMMANDS, Reply, WRONGTYPE
from .db import Database, WrongType, ZSet, now_ms
from .resp import NULL_ARRAY, Error, Parser, ProtocolError, encode, encode_command, format_float

log = logging.getLogger("minidis")

BLOCKED = object()      # handler parked the client (BLPOP with nothing to pop)


class Multi(list):
    """Several top-level replies for one command (SUBSCRIBE a b c)."""


# ======================================================================
# Append-only file
# ======================================================================
class AOF:
    """Every write command is appended in RESP form. On start-up the file is
    replayed to rebuild the dataset. fsync policy mirrors Redis:
    always (before replying), everysec (background, default) or no."""

    def __init__(self, path: str, fsync: str = "everysec") -> None:
        self.path, self.fsync = path, fsync
        self.pending: list[bytes] = []
        self.f = open(path, "ab")
        self.size = self.f.tell()
        self.base_size = self.size
        self.last_fsync = time.monotonic()

    def append(self, args) -> None:
        self.pending.append(encode_command(args))

    def write_pending(self) -> None:
        if not self.pending:
            return
        data = b"".join(self.pending)
        self.pending.clear()
        self.f.write(data)
        self.f.flush()
        self.size += len(data)
        if self.fsync == "always":
            os.fsync(self.f.fileno())

    def fsync_now(self) -> None:
        self.write_pending()
        if self.fsync != "no":
            os.fsync(self.f.fileno())
        self.last_fsync = time.monotonic()

    def load(self, server: "Server") -> int:
        with open(self.path, "rb") as fh:
            data = fh.read()
        if not data:
            return 0
        parser = Parser()
        parser.feed(data)
        n = 0
        server.loading = True
        try:
            for argv in parser:
                reply = server.execute(None, argv)
                if isinstance(reply, Error):
                    log.warning("AOF replay: %r -> %s", argv[:3], reply)
                n += 1
        finally:
            server.loading = False
        if parser.pos < len(parser.buf):
            # A crash mid-write leaves a torn last command: drop it, as redis-check-aof would.
            good = parser.pos
            log.warning("AOF has a truncated tail (%d bytes); truncating to last good command", len(data) - good)
            self.f.close()
            with open(self.path, "r+b") as fh:
                fh.truncate(good)
            self.f = open(self.path, "ab")
            self.size = good
        return n

    def rewrite(self, db: Database) -> tuple[int, int]:
        """Compact the log to the minimal command set that recreates the data."""
        self.write_pending()
        before = self.size
        tmp = self.path + ".rewrite"
        with open(tmp, "wb") as out:
            for key in db.keys():
                v = db.data[key]
                if isinstance(v, bytes):
                    out.write(encode_command([b"SET", key, v]))
                elif isinstance(v, deque):
                    items = list(v)
                    for i in range(0, len(items), 64):
                        out.write(encode_command([b"RPUSH", key, *items[i : i + 64]]))
                elif isinstance(v, dict):
                    flat = [x for kv in v.items() for x in kv]
                    for i in range(0, len(flat), 128):
                        out.write(encode_command([b"HSET", key, *flat[i : i + 128]]))
                elif isinstance(v, set):
                    items = list(v)
                    for i in range(0, len(items), 64):
                        out.write(encode_command([b"SADD", key, *items[i : i + 64]]))
                elif isinstance(v, ZSet):
                    for s, m in v.order:
                        out.write(encode_command([b"ZADD", key, format_float(s), m]))
                if key in db.expires:
                    out.write(encode_command([b"PEXPIREAT", key, db.expires[key]]))
            out.flush()
            os.fsync(out.fileno())
        self.f.close()
        os.replace(tmp, self.path)
        self.f = open(self.path, "ab")
        self.size = self.base_size = self.f.tell()
        return before, self.size

    def close(self) -> None:
        try:
            self.fsync_now()
        finally:
            self.f.close()


# ======================================================================
# Clients
# ======================================================================
class Conn:
    _ids = itertools.count(1)

    def __init__(self, writer: asyncio.StreamWriter) -> None:
        self.id = next(Conn._ids)
        self.writer = writer
        self.name: bytes | None = None
        self.closing = False
        self.channels: set[bytes] = set()
        self.patterns: set[bytes] = set()
        self.unblocked = asyncio.Event()
        self.block: dict | None = None
        self.created = time.time()
        self.cmds = 0
        peer = writer.get_extra_info("peername")
        self.addr = f"{peer[0]}:{peer[1]}" if isinstance(peer, tuple) else str(peer)

    @property
    def in_pubsub(self) -> bool:
        return bool(self.channels or self.patterns)

    def send(self, reply) -> None:
        out: list[bytes] = []
        encode(reply, out)
        self.writer.write(b"".join(out))

    def describe(self) -> str:
        name = (self.name or b"").decode(errors="replace")
        return (f"id={self.id} addr={self.addr} name={name} age={int(time.time() - self.created)} "
                f"sub={len(self.channels)} psub={len(self.patterns)} cmds={self.cmds}")


class Ctx:
    __slots__ = ("db", "server", "conn", "log")

    def __init__(self, server, conn):
        self.db, self.server, self.conn = server.db, server, conn
        self.log = server.log_write


class _ReplayConn:
    """Stand-in connection used while replaying the AOF."""
    in_pubsub = False
    id = 0
    name = None
    closing = False


# ======================================================================
# Server
# ======================================================================
class Server:
    def __init__(self, host: str = "127.0.0.1", port: int = 6380, aof_path: str | None = None,
                 fsync: str = "everysec", auto_rewrite_mb: float = 64) -> None:
        self.host, self.port = host, port
        self.db = Database()
        self.aof = AOF(aof_path, fsync) if aof_path else None
        self.auto_rewrite = int(auto_rewrite_mb * 1024 * 1024)
        self.clients: set[Conn] = set()
        self.channels: dict[bytes, set[Conn]] = defaultdict(set)
        self.patterns: dict[bytes, set[Conn]] = defaultdict(set)
        self.waiters: dict[bytes, deque] = defaultdict(deque)
        self.ready: list[bytes] = []
        self.loading = False
        self.started = time.time()
        self.total_cmds = 0
        self.total_conns = 0
        self.dirty = 0
        self._ops_window = deque(maxlen=20)
        self._server: asyncio.base_events.Server | None = None
        self._tasks: list[asyncio.Task] = []
        self._replay_conn = _ReplayConn()

    # --- lifecycle ------------------------------------------------------
    async def start(self) -> None:
        if self.aof:
            t0 = time.perf_counter()
            n = self.aof.load(self)
            if n:
                log.info("Loaded %d commands from %s in %.1f ms (%d keys)",
                         n, self.aof.path, (time.perf_counter() - t0) * 1000, self.db.size())
        self._server = await asyncio.start_server(self._client, self.host, self.port)
        self.port = self._server.sockets[0].getsockname()[1]
        self._tasks = [asyncio.create_task(self._cron())]
        log.info("minidis %s ready on %s:%d", __version__, self.host, self.port)

    async def serve_forever(self) -> None:
        await self.start()
        async with self._server:
            await self._server.serve_forever()

    async def stop(self) -> None:
        for t in self._tasks:
            t.cancel()
        if self._server:
            self._server.close()
            await self._server.wait_closed()
        for c in list(self.clients):
            c.writer.close()
        if self.aof:
            self.aof.close()

    async def _cron(self) -> None:
        """Background housekeeping, 10 Hz: active expiry, fsync, AOF compaction, stats."""
        last_cmds = 0
        while True:
            await asyncio.sleep(0.1)
            self.db.active_expire_cycle()
            self._ops_window.append(self.total_cmds - last_cmds)
            last_cmds = self.total_cmds
            if self.aof:
                if self.aof.fsync == "everysec" and time.monotonic() - self.aof.last_fsync >= 1:
                    self.aof.fsync_now()
                if self.auto_rewrite and self.aof.size > max(self.auto_rewrite, 2 * self.aof.base_size):
                    before, after = self.aof.rewrite(self.db)
                    log.info("Auto-rewrote AOF: %d -> %d bytes", before, after)
            self._expire_waiters()

    # --- command execution ---------------------------------------------
    def log_write(self, *args) -> None:
        if self.loading:
            return
        self.dirty += 1
        if self.aof:
            self.aof.append(args)

    def execute(self, conn, argv: list[bytes]):
        name = argv[0].lower()
        cmd = COMMANDS.get(name)
        if cmd is None:
            args = " ".join(f"'{a.decode(errors='replace')}'" for a in argv[1:4])
            return Error(f"ERR unknown command '{argv[0].decode(errors='replace')}', with args beginning with: {args}")
        if (cmd.arity > 0 and len(argv) != cmd.arity) or (cmd.arity < 0 and len(argv) < -cmd.arity):
            return Error(f"ERR wrong number of arguments for '{cmd.name}' command")
        conn = conn or self._replay_conn
        if conn.in_pubsub and not cmd.pubsub_ok:
            return Error(f"ERR Can't execute '{cmd.name}': only (P)SUBSCRIBE / (P)UNSUBSCRIBE / PING / QUIT are allowed in this context")
        self.total_cmds += 1
        try:
            reply = cmd.fn(Ctx(self, conn), argv)
        except Reply as r:
            reply = r.err
        except WrongType:
            reply = WRONGTYPE
        except Exception as e:  # keep the server alive whatever a handler does
            log.exception("command %r failed", argv[:2])
            reply = Error(f"ERR internal error: {e}")
        if self.ready:
            self._serve_ready()
        return reply

    # --- networking -----------------------------------------------------
    async def _client(self, reader: asyncio.StreamReader, writer: asyncio.StreamWriter) -> None:
        conn = Conn(writer)
        self.clients.add(conn)
        self.total_conns += 1
        parser = Parser()
        try:
            while not conn.closing:
                data = await reader.read(1 << 16)
                if not data:
                    break
                parser.feed(data)
                out: list[bytes] = []
                try:
                    for argv in parser:
                        conn.cmds += 1
                        reply = self.execute(conn, argv)
                        if reply is BLOCKED:
                            # Flush what we have, then wait until a push or the timeout answers.
                            if self.aof:
                                self.aof.write_pending()
                            if out:
                                writer.write(b"".join(out))
                                out = []
                            await conn.unblocked.wait()
                            conn.unblocked.clear()
                            continue
                        if isinstance(reply, Multi):
                            for r in reply:
                                encode(r, out)
                        else:
                            encode(reply, out)
                        if conn.closing:
                            break
                except ProtocolError as e:
                    encode(Error(f"ERR Protocol error: {e}"), out)
                    conn.closing = True
                # Durability before acknowledgement: the log is written before replies go out.
                if self.aof:
                    self.aof.write_pending()
                if out:
                    writer.write(b"".join(out))
                    await writer.drain()
        except (ConnectionResetError, BrokenPipeError):
            pass
        finally:
            self._drop_client(conn)
            try:
                writer.close()
                await writer.wait_closed()
            except Exception:
                pass

    def _drop_client(self, conn: Conn) -> None:
        self.clients.discard(conn)
        for ch in conn.channels:
            self.channels[ch].discard(conn)
            if not self.channels[ch]:
                del self.channels[ch]
        for p in conn.patterns:
            self.patterns[p].discard(conn)
            if not self.patterns[p]:
                del self.patterns[p]
        if conn.block:
            for k in conn.block["keys"]:
                try:
                    self.waiters[k].remove(conn)
                except ValueError:
                    pass
            conn.block = None

    # --- blocking list pops (job queues) --------------------------------
    def block(self, conn, keys, left, timeout):
        if self.loading or isinstance(conn, _ReplayConn):
            return NULL_ARRAY
        deadline = time.monotonic() + timeout if timeout > 0 else None
        conn.block = {"keys": keys, "left": left, "deadline": deadline}
        for k in keys:
            self.waiters[k].append(conn)
        return BLOCKED

    def wake_blocked(self, key: bytes) -> None:
        if self.waiters.get(key):
            self.ready.append(key)

    def _serve_ready(self) -> None:
        while self.ready:
            key = self.ready.pop(0)
            q = self.waiters.get(key)
            while q:
                lst = self.db.data.get(key)
                if not isinstance(lst, deque) or not lst:
                    break
                conn = q.popleft()
                b = conn.block
                if b is None:
                    continue
                v = lst.popleft() if b["left"] else lst.pop()
                self.db.drop_if_empty(key)
                self.log_write(b"LPOP" if b["left"] else b"RPOP", key, 1)
                for k in b["keys"]:
                    if k != key:
                        try:
                            self.waiters[k].remove(conn)
                        except ValueError:
                            pass
                conn.block = None
                conn.send([key, v])
                conn.unblocked.set()
            if q is not None and not q:
                self.waiters.pop(key, None)

    def _expire_waiters(self) -> None:
        now = time.monotonic()
        for conn in list(self.clients):
            b = conn.block
            if b and b["deadline"] is not None and b["deadline"] <= now:
                for k in b["keys"]:
                    try:
                        self.waiters[k].remove(conn)
                    except ValueError:
                        pass
                conn.block = None
                conn.send(NULL_ARRAY)
                conn.unblocked.set()

    # --- pub/sub ---------------------------------------------------------
    def publish(self, channel: bytes, message: bytes) -> int:
        n = 0
        for c in list(self.channels.get(channel, ())):
            c.send([b"message", channel, message])
            n += 1
        ch = channel.decode("latin-1")
        for pat, subs in list(self.patterns.items()):
            if fnmatch.fnmatchcase(ch, pat.decode("latin-1")):
                for c in list(subs):
                    c.send([b"pmessage", pat, channel, message])
                    n += 1
        return n

    def subscribe(self, conn, names, pattern):
        if isinstance(conn, _ReplayConn):
            return Error("ERR not allowed")
        mine, table, kind = (conn.patterns, self.patterns, b"psubscribe") if pattern else (conn.channels, self.channels, b"subscribe")
        out = Multi()
        for n in names:
            mine.add(n)
            table[n].add(conn)
            out.append([kind, n, len(conn.channels) + len(conn.patterns)])
        return out

    def unsubscribe(self, conn, names, pattern):
        mine, table, kind = (conn.patterns, self.patterns, b"punsubscribe") if pattern else (conn.channels, self.channels, b"unsubscribe")
        names = list(names) or sorted(mine)
        out = Multi()
        if not names:
            out.append([kind, None, len(conn.channels) + len(conn.patterns)])
        for n in names:
            mine.discard(n)
            if n in table:
                table[n].discard(conn)
                if not table[n]:
                    del table[n]
            out.append([kind, n, len(conn.channels) + len(conn.patterns)])
        return out

    # --- introspection ---------------------------------------------------
    def config_view(self) -> dict[str, str]:
        return {
            "port": str(self.port),
            "bind": self.host,
            "appendonly": "yes" if self.aof else "no",
            "appendfsync": self.aof.fsync if self.aof else "everysec",
            "save": "",
            "databases": "1",
        }

    def info_text(self) -> str:
        ops = sum(self._ops_window) / (len(self._ops_window) * 0.1) if self._ops_window else 0
        by_type: dict[str, int] = defaultdict(int)
        for k in self.db.data:
            by_type[self.db.type_of(k)] += 1
        lines = [
            "# Server",
            f"redis_version:7.0.0-minidis-{__version__}",
            "minidis:1",
            f"python_version:{sys.version.split()[0]}",
            f"process_id:{os.getpid()}",
            f"tcp_port:{self.port}",
            f"uptime_in_seconds:{int(time.time() - self.started)}",
            "",
            "# Clients",
            f"connected_clients:{len(self.clients)}",
            f"blocked_clients:{sum(1 for c in self.clients if c.block)}",
            f"pubsub_channels:{len(self.channels)}",
            f"pubsub_patterns:{len(self.patterns)}",
            "",
            "# Persistence",
            f"aof_enabled:{1 if self.aof else 0}",
            f"aof_fsync:{self.aof.fsync if self.aof else '-'}",
            f"aof_current_size:{self.aof.size if self.aof else 0}",
            f"changes_since_start:{self.dirty}",
            "",
            "# Stats",
            f"total_connections_received:{self.total_conns}",
            f"total_commands_processed:{self.total_cmds}",
            f"instantaneous_ops_per_sec:{int(ops)}",
            f"expired_keys:{self.db.expired_keys}",
            "",
            "# Keyspace",
            f"db0:keys={self.db.size()},expires={len(self.db.expires)}," + ",".join(f"{t}={n}" for t, n in sorted(by_type.items())),
        ]
        return "\r\n".join(lines) + "\r\n"
