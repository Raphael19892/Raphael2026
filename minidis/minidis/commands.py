"""Command implementations.

Every handler receives `ctx` (database, server, connection, AOF logger) and
`argv` (the raw command, argv[0] is the name) and returns a Python value that
resp.encode() turns into a reply. Handlers that change data call ctx.log()
with the *deterministic* form of the change (relative TTLs become absolute
timestamps) so that replaying the append-only file reproduces the state.
"""
from __future__ import annotations

import fnmatch
import math
import os
import time
from collections import deque

from .db import WrongType, ZSet, now_ms
from .resp import OK, PONG, Error, Simple, format_float

COMMANDS: dict[bytes, "Command"] = {}

WRONGTYPE = Error("WRONGTYPE Operation against a key holding the wrong kind of value")
NOT_INT = Error("ERR value is not an integer or out of range")
NOT_FLOAT = Error("ERR value is not a valid float")
SYNTAX = Error("ERR syntax error")


class Command:
    __slots__ = ("name", "fn", "arity", "write", "pubsub_ok")

    def __init__(self, name, fn, arity, write, pubsub_ok):
        self.name, self.fn, self.arity, self.write, self.pubsub_ok = name, fn, arity, write, pubsub_ok


def command(name: str, arity: int, write: bool = False, pubsub_ok: bool = False):
    """arity > 0: exact argc; arity < 0: at least -arity (Redis convention)."""
    def deco(fn):
        COMMANDS[name.encode()] = Command(name, fn, arity, write, pubsub_ok)
        return fn
    return deco


class Reply(Exception):
    """Raise to short-circuit a handler with an error reply."""
    def __init__(self, err: Error):
        self.err = err


def to_int(b: bytes) -> int:
    try:
        if not b or b != b.strip() or (len(b) > 1 and b.lstrip(b"-")[:1] == b"0"):
            raise ValueError
        v = int(b)
    except ValueError:
        raise Reply(NOT_INT)
    if not -(2**63) <= v < 2**63:
        raise Reply(NOT_INT)
    return v


def to_float(b: bytes) -> float:
    s = b.lower()
    if s in (b"+inf", b"inf"):
        return math.inf
    if s == b"-inf":
        return -math.inf
    try:
        v = float(b)
    except ValueError:
        raise Reply(NOT_FLOAT)
    if math.isnan(v):
        raise Reply(NOT_FLOAT)
    return v


def get_typed(ctx, key, typ):
    try:
        return ctx.db.get(key, typ)
    except WrongType:
        raise Reply(WRONGTYPE)


def get_or_create(ctx, key, typ):
    try:
        return ctx.db.get_or_create(key, typ)
    except WrongType:
        raise Reply(WRONGTYPE)


# ======================================================================
# connection / server
# ======================================================================
@command("ping", -1, pubsub_ok=True)
def ping(ctx, argv):
    if len(argv) > 2:
        return Error("ERR wrong number of arguments for 'ping' command")
    if ctx.conn.in_pubsub:
        return [b"pong", argv[1] if len(argv) > 1 else b""]
    return argv[1] if len(argv) > 1 else PONG


@command("echo", 2)
def echo(ctx, argv):
    return argv[1]


@command("quit", 1, pubsub_ok=True)
def quit_(ctx, argv):
    ctx.conn.closing = True
    return OK


@command("select", 2)
def select(ctx, argv):
    return OK if argv[1] == b"0" else Error("ERR DB index is out of range")


@command("client", -2)
def client(ctx, argv):
    sub = argv[1].lower()
    if sub == b"setname" and len(argv) == 3:
        ctx.conn.name = argv[2]
        return OK
    if sub == b"getname":
        return ctx.conn.name
    if sub == b"id":
        return ctx.conn.id
    if sub == b"setinfo":
        return OK
    if sub == b"list":
        return "\n".join(c.describe() for c in ctx.server.clients) + "\n"
    return Error(f"ERR unknown subcommand '{argv[1].decode(errors='replace')}'")


@command("command", -1)
def command_(ctx, argv):
    if len(argv) > 1 and argv[1].lower() == b"count":
        return len(COMMANDS)
    return []  # redis-cli asks for COMMAND DOCS for hints; an empty answer is fine


@command("config", -2)
def config(ctx, argv):
    if argv[1].lower() == b"get" and len(argv) >= 3:
        settings = ctx.server.config_view()
        out = []
        for pat in argv[2:]:
            for k, v in settings.items():
                if fnmatch.fnmatchcase(k, pat.decode(errors="replace").lower()):
                    out += [k, v]
        return out
    if argv[1].lower() == b"set":
        return OK
    return Error("ERR unknown CONFIG subcommand")


@command("dbsize", 1)
def dbsize(ctx, argv):
    return ctx.db.size()


@command("flushall", -1, write=True)
def flushall(ctx, argv):
    ctx.db.flush()
    ctx.log(b"FLUSHALL")
    return OK


COMMANDS[b"flushdb"] = Command("flushdb", flushall, -1, True, False)


@command("info", -1)
def info(ctx, argv):
    return ctx.server.info_text()


@command("time", 1)
def time_(ctx, argv):
    ns = time.time_ns()
    return [str(ns // 1_000_000_000).encode(), str(ns // 1000 % 1_000_000).encode()]


@command("bgrewriteaof", 1)
def bgrewriteaof(ctx, argv):
    if not ctx.server.aof:
        return Error("ERR append only file is disabled")
    before, after = ctx.server.aof.rewrite(ctx.db)
    return Simple(f"Rewrote append only file: {before} -> {after} bytes")


# ======================================================================
# keys
# ======================================================================
@command("del", -2, write=True)
def del_(ctx, argv):
    gone = [k for k in argv[1:] if ctx.db.exists(k) and ctx.db.delete(k)]
    if gone:
        ctx.log(b"DEL", *gone)
    return len(gone)


COMMANDS[b"unlink"] = Command("unlink", del_, -2, True, False)


@command("exists", -2)
def exists(ctx, argv):
    return sum(1 for k in argv[1:] if ctx.db.exists(k))


@command("type", 2)
def type_(ctx, argv):
    return Simple(ctx.db.type_of(argv[1]))


@command("keys", 2)
def keys(ctx, argv):
    pat = argv[1].decode("latin-1")
    if pat == "*":
        return ctx.db.keys()
    return [k for k in ctx.db.keys() if fnmatch.fnmatchcase(k.decode("latin-1"), pat)]


@command("scan", -2)
def scan(ctx, argv):
    cursor = to_int(argv[1])
    pat, count = None, 10
    i = 2
    while i < len(argv):
        opt = argv[i].lower()
        if opt == b"match" and i + 1 < len(argv):
            pat = argv[i + 1].decode("latin-1")
        elif opt == b"count" and i + 1 < len(argv):
            count = max(1, to_int(argv[i + 1]))
        else:
            return SYNTAX
        i += 2
    ks = sorted(ctx.db.keys())
    chunk = ks[cursor : cursor + count]
    nxt = cursor + count if cursor + count < len(ks) else 0
    if pat:
        chunk = [k for k in chunk if fnmatch.fnmatchcase(k.decode("latin-1"), pat)]
    return [str(nxt).encode(), chunk]


@command("rename", 3, write=True)
def rename(ctx, argv):
    src, dst = argv[1], argv[2]
    v = ctx.db.get(src)
    if v is None:
        return Error("ERR no such key")
    ttl = ctx.db.expires.get(src)
    ctx.db.delete(src)
    ctx.db.set(dst, v)
    if ttl:
        ctx.db.expires[dst] = ttl
    ctx.log(b"RENAME", src, dst)
    return OK


def _expire(ctx, key, deadline):
    ok = ctx.db.set_expire_at(key, deadline)
    if ok:
        ctx.log(b"PEXPIREAT", key, deadline)
    return int(ok)


@command("expire", 3, write=True)
def expire(ctx, argv):
    return _expire(ctx, argv[1], now_ms() + to_int(argv[2]) * 1000)


@command("pexpire", 3, write=True)
def pexpire(ctx, argv):
    return _expire(ctx, argv[1], now_ms() + to_int(argv[2]))


@command("expireat", 3, write=True)
def expireat(ctx, argv):
    return _expire(ctx, argv[1], to_int(argv[2]) * 1000)


@command("pexpireat", 3, write=True)
def pexpireat(ctx, argv):
    return _expire(ctx, argv[1], to_int(argv[2]))


@command("ttl", 2)
def ttl(ctx, argv):
    ms = ctx.db.ttl_ms(argv[1])
    return ms if ms < 0 else (ms + 500) // 1000


@command("pttl", 2)
def pttl(ctx, argv):
    return ctx.db.ttl_ms(argv[1])


@command("persist", 2, write=True)
def persist(ctx, argv):
    ok = ctx.db.persist(argv[1])
    if ok:
        ctx.log(b"PERSIST", argv[1])
    return int(ok)


# ======================================================================
# strings
# ======================================================================
@command("get", 2)
def get(ctx, argv):
    return get_typed(ctx, argv[1], bytes)


@command("set", -3, write=True)
def set_(ctx, argv):
    key, val = argv[1], argv[2]
    nx = xx = keep = want_get = False
    deadline = None
    i = 3
    while i < len(argv):
        opt = argv[i].upper()
        if opt in (b"EX", b"PX", b"EXAT", b"PXAT") and i + 1 < len(argv) and deadline is None and not keep:
            n = to_int(argv[i + 1])
            if n <= 0:
                return Error("ERR invalid expire time in 'set' command")
            deadline = {b"EX": now_ms() + n * 1000, b"PX": now_ms() + n, b"EXAT": n * 1000, b"PXAT": n}[opt]
            i += 2
            continue
        if opt == b"NX" and not xx:
            nx = True
        elif opt == b"XX" and not nx:
            xx = True
        elif opt == b"KEEPTTL" and deadline is None:
            keep = True
        elif opt == b"GET":
            want_get = True
        else:
            return SYNTAX
        i += 1
    old = get_typed(ctx, key, bytes) if want_get else None
    present = ctx.db.exists(key)
    if (nx and present) or (xx and not present):
        return old if want_get else None
    ctx.db.set(key, val, keep_ttl=keep)
    if deadline is not None:
        ctx.db.set_expire_at(key, deadline)
        ctx.log(b"SET", key, val, b"PXAT", deadline)
    else:
        ctx.log(b"SET", key, val, *([b"KEEPTTL"] if keep else []))
    return old if want_get else OK


@command("setex", 4, write=True)
def setex(ctx, argv):
    return set_(ctx, [b"SET", argv[1], argv[3], b"EX", argv[2]])


@command("setnx", 3, write=True)
def setnx(ctx, argv):
    return int(set_(ctx, [b"SET", argv[1], argv[2], b"NX"]) is OK)


@command("getdel", 2, write=True)
def getdel(ctx, argv):
    v = get_typed(ctx, argv[1], bytes)
    if v is not None:
        ctx.db.delete(argv[1])
        ctx.log(b"DEL", argv[1])
    return v


@command("mget", -2)
def mget(ctx, argv):
    out = []
    for k in argv[1:]:
        v = ctx.db.get(k)
        out.append(v if isinstance(v, bytes) else None)
    return out


@command("mset", -3, write=True)
def mset(ctx, argv):
    if len(argv) % 2 == 0:
        return Error("ERR wrong number of arguments for 'mset' command")
    for i in range(1, len(argv), 2):
        ctx.db.set(argv[i], argv[i + 1])
    ctx.log(*argv)
    return OK


@command("append", 3, write=True)
def append(ctx, argv):
    cur = get_typed(ctx, argv[1], bytes) or b""
    new = cur + argv[2]
    ctx.db.set(argv[1], new, keep_ttl=True)
    ctx.log(b"APPEND", argv[1], argv[2])
    return len(new)


@command("strlen", 2)
def strlen(ctx, argv):
    v = get_typed(ctx, argv[1], bytes)
    return len(v) if v else 0


def _incr(ctx, key, by):
    cur = get_typed(ctx, key, bytes)
    n = 0 if cur is None else to_int(cur)
    n += by
    if not -(2**63) <= n < 2**63:
        raise Reply(Error("ERR increment or decrement would overflow"))
    ctx.db.set(key, str(n).encode(), keep_ttl=True)
    ctx.log(b"INCRBY", key, by)
    return n


@command("incr", 2, write=True)
def incr(ctx, argv):
    return _incr(ctx, argv[1], 1)


@command("decr", 2, write=True)
def decr(ctx, argv):
    return _incr(ctx, argv[1], -1)


@command("incrby", 3, write=True)
def incrby(ctx, argv):
    return _incr(ctx, argv[1], to_int(argv[2]))


@command("decrby", 3, write=True)
def decrby(ctx, argv):
    return _incr(ctx, argv[1], -to_int(argv[2]))


@command("incrbyfloat", 3, write=True)
def incrbyfloat(ctx, argv):
    cur = get_typed(ctx, argv[1], bytes)
    n = (0.0 if cur is None else to_float(cur)) + to_float(argv[2])
    if math.isinf(n) or math.isnan(n):
        return Error("ERR increment would produce NaN or Infinity")
    out = format_float(n)
    ctx.db.set(argv[1], out, keep_ttl=True)
    ctx.log(b"SET", argv[1], out, b"KEEPTTL")
    return out


# ======================================================================
# lists
# ======================================================================
def _push(ctx, argv, left):
    lst = get_or_create(ctx, argv[1], deque)
    for v in argv[2:]:
        (lst.appendleft if left else lst.append)(v)
    ctx.log(*argv)
    ctx.server.wake_blocked(argv[1])
    return len(lst)


@command("lpush", -3, write=True)
def lpush(ctx, argv):
    return _push(ctx, argv, True)


@command("rpush", -3, write=True)
def rpush(ctx, argv):
    return _push(ctx, argv, False)


def _pop(ctx, argv, left):
    lst = get_typed(ctx, argv[1], deque)
    count = to_int(argv[2]) if len(argv) > 2 else None
    if count is not None and count < 0:
        return Error("ERR value is out of range, must be positive")
    if lst is None:
        return None if count is None else None
    n = 1 if count is None else min(count, len(lst))
    items = [lst.popleft() if left else lst.pop() for _ in range(n)]
    ctx.db.drop_if_empty(argv[1])
    if items:
        ctx.log(b"LPOP" if left else b"RPOP", argv[1], len(items))
    return items[0] if count is None else items


@command("lpop", -2, write=True)
def lpop(ctx, argv):
    return _pop(ctx, argv, True)


@command("rpop", -2, write=True)
def rpop(ctx, argv):
    return _pop(ctx, argv, False)


@command("llen", 2)
def llen(ctx, argv):
    lst = get_typed(ctx, argv[1], deque)
    return len(lst) if lst else 0


def _range(n, start, stop):
    if start < 0:
        start += n
    if stop < 0:
        stop += n
    start = max(start, 0)
    stop = min(stop, n - 1)
    return start, stop


@command("lrange", 4)
def lrange(ctx, argv):
    lst = get_typed(ctx, argv[1], deque)
    if not lst:
        return []
    a, b = _range(len(lst), to_int(argv[2]), to_int(argv[3]))
    if a > b:
        return []
    if a < len(lst) // 2:
        return [lst[i] for i in range(a, b + 1)]
    return list(lst)[a : b + 1]


@command("lindex", 3)
def lindex(ctx, argv):
    lst = get_typed(ctx, argv[1], deque)
    i = to_int(argv[2])
    if not lst:
        return None
    if i < 0:
        i += len(lst)
    return lst[i] if 0 <= i < len(lst) else None


@command("blpop", -3)
def blpop(ctx, argv):
    return _blocking_pop(ctx, argv, True)


@command("brpop", -3)
def brpop(ctx, argv):
    return _blocking_pop(ctx, argv, False)


def _blocking_pop(ctx, argv, left):
    timeout = to_float(argv[-1])
    if timeout < 0:
        return Error("ERR timeout is negative")
    keys = argv[1:-1]
    for k in keys:
        lst = get_typed(ctx, k, deque)
        if lst:
            v = lst.popleft() if left else lst.pop()
            ctx.db.drop_if_empty(k)
            ctx.log(b"LPOP" if left else b"RPOP", k, 1)
            return [k, v]
    # Nothing ready: park the client; the server replies when data arrives.
    return ctx.server.block(ctx.conn, keys, left, timeout)


# ======================================================================
# hashes
# ======================================================================
@command("hset", -4, write=True)
def hset(ctx, argv):
    if len(argv) % 2 != 0:
        return Error("ERR wrong number of arguments for 'hset' command")
    h = get_or_create(ctx, argv[1], dict)
    new = 0
    for i in range(2, len(argv), 2):
        new += argv[i] not in h
        h[argv[i]] = argv[i + 1]
    ctx.log(b"HSET", *argv[1:])
    return new


COMMANDS[b"hmset"] = Command("hmset", lambda c, a: (hset(c, a), OK)[1], -4, True, False)


@command("hget", 3)
def hget(ctx, argv):
    h = get_typed(ctx, argv[1], dict)
    return h.get(argv[2]) if h else None


@command("hmget", -3)
def hmget(ctx, argv):
    h = get_typed(ctx, argv[1], dict) or {}
    return [h.get(f) for f in argv[2:]]


@command("hgetall", 2)
def hgetall(ctx, argv):
    h = get_typed(ctx, argv[1], dict) or {}
    return [x for kv in h.items() for x in kv]


@command("hdel", -3, write=True)
def hdel(ctx, argv):
    h = get_typed(ctx, argv[1], dict)
    if not h:
        return 0
    gone = [f for f in argv[2:] if h.pop(f, None) is not None]
    ctx.db.drop_if_empty(argv[1])
    if gone:
        ctx.log(b"HDEL", argv[1], *gone)
    return len(gone)


@command("hlen", 2)
def hlen(ctx, argv):
    return len(get_typed(ctx, argv[1], dict) or {})


@command("hexists", 3)
def hexists(ctx, argv):
    return int(argv[2] in (get_typed(ctx, argv[1], dict) or {}))


@command("hkeys", 2)
def hkeys(ctx, argv):
    return list(get_typed(ctx, argv[1], dict) or {})


@command("hvals", 2)
def hvals(ctx, argv):
    return list((get_typed(ctx, argv[1], dict) or {}).values())


@command("hincrby", 4, write=True)
def hincrby(ctx, argv):
    by = to_int(argv[3])
    h = get_or_create(ctx, argv[1], dict)
    cur = h.get(argv[2])
    try:
        base = 0 if cur is None else to_int(cur)
    except Reply:
        raise Reply(Error("ERR hash value is not an integer"))
    n = base + by
    h[argv[2]] = str(n).encode()
    ctx.log(b"HSET", argv[1], argv[2], h[argv[2]])
    return n


# ======================================================================
# sets
# ======================================================================
@command("sadd", -3, write=True)
def sadd(ctx, argv):
    s = get_or_create(ctx, argv[1], set)
    before = len(s)
    s.update(argv[2:])
    ctx.log(*argv)
    return len(s) - before


@command("srem", -3, write=True)
def srem(ctx, argv):
    s = get_typed(ctx, argv[1], set)
    if not s:
        return 0
    gone = [m for m in argv[2:] if m in s]
    s.difference_update(gone)
    ctx.db.drop_if_empty(argv[1])
    if gone:
        ctx.log(b"SREM", argv[1], *gone)
    return len(gone)


@command("smembers", 2)
def smembers(ctx, argv):
    return sorted(get_typed(ctx, argv[1], set) or ())


@command("sismember", 3)
def sismember(ctx, argv):
    return int(argv[2] in (get_typed(ctx, argv[1], set) or ()))


@command("scard", 2)
def scard(ctx, argv):
    return len(get_typed(ctx, argv[1], set) or ())


@command("spop", -2, write=True)
def spop(ctx, argv):
    s = get_typed(ctx, argv[1], set)
    count = to_int(argv[2]) if len(argv) > 2 else None
    if not s:
        return None if count is None else []
    picked = [s.pop() for _ in range(1 if count is None else min(count, len(s)))]
    ctx.db.drop_if_empty(argv[1])
    ctx.log(b"SREM", argv[1], *picked)
    return picked[0] if count is None else picked


def _sets(ctx, keys):
    return [get_typed(ctx, k, set) or set() for k in keys]


@command("sinter", -2)
def sinter(ctx, argv):
    ss = _sets(ctx, argv[1:])
    return sorted(set.intersection(*ss)) if ss else []


@command("sunion", -2)
def sunion(ctx, argv):
    return sorted(set().union(*_sets(ctx, argv[1:])))


@command("sdiff", -2)
def sdiff(ctx, argv):
    ss = _sets(ctx, argv[1:])
    return sorted(ss[0].difference(*ss[1:]))


# ======================================================================
# sorted sets (leaderboards, priority queues, sliding windows)
# ======================================================================
@command("zadd", -4, write=True)
def zadd(ctx, argv):
    i, nx, xx, ch, incr_ = 2, False, False, False, False
    while i < len(argv):
        o = argv[i].upper()
        if o == b"NX":
            nx = True
        elif o == b"XX":
            xx = True
        elif o == b"CH":
            ch = True
        elif o == b"INCR":
            incr_ = True
        else:
            break
        i += 1
    rest = argv[i:]
    if not rest or len(rest) % 2 or (nx and xx) or (incr_ and len(rest) != 2):
        return SYNTAX
    pairs = [(to_float(rest[j]), rest[j + 1]) for j in range(0, len(rest), 2)]
    z = get_or_create(ctx, argv[1], ZSet)
    added = changed = 0
    result = None
    for score, m in pairs:
        old = z.scores.get(m)
        if (nx and old is not None) or (xx and old is None):
            continue
        if incr_:
            score = (old or 0.0) + score
            result = score
        if z.add(m, score):
            added += 1
        elif old != score:
            changed += 1
        ctx.log(b"ZADD", argv[1], format_float(score), m)
    ctx.db.drop_if_empty(argv[1])
    if incr_:
        return None if result is None else format_float(result)
    return added + changed if ch else added


@command("zincrby", 4, write=True)
def zincrby(ctx, argv):
    return zadd(ctx, [b"ZADD", argv[1], b"INCR", argv[2], argv[3]])


@command("zscore", 3)
def zscore(ctx, argv):
    z = get_typed(ctx, argv[1], ZSet)
    s = z.scores.get(argv[2]) if z else None
    return None if s is None else format_float(s)


@command("zcard", 2)
def zcard(ctx, argv):
    z = get_typed(ctx, argv[1], ZSet)
    return len(z) if z else 0


@command("zrem", -3, write=True)
def zrem(ctx, argv):
    z = get_typed(ctx, argv[1], ZSet)
    if not z:
        return 0
    gone = [m for m in argv[2:] if z.remove(m)]
    ctx.db.drop_if_empty(argv[1])
    if gone:
        ctx.log(b"ZREM", argv[1], *gone)
    return len(gone)


def _zrange(ctx, argv, rev):
    z = get_typed(ctx, argv[1], ZSet)
    withscores = any(a.upper() == b"WITHSCORES" for a in argv[4:])
    if not z:
        return []
    n = len(z)
    a, b = _range(n, to_int(argv[2]), to_int(argv[3]))
    if a > b:
        return []
    items = z.order[n - 1 - b : n - a][::-1] if rev else z.order[a : b + 1]
    out = []
    for s, m in items:
        out.append(m)
        if withscores:
            out.append(format_float(s))
    return out


@command("zrange", -4)
def zrange(ctx, argv):
    if any(a.upper() == b"REV" for a in argv[4:]):
        return _zrange(ctx, argv, True)
    return _zrange(ctx, argv, False)


@command("zrevrange", -4)
def zrevrange(ctx, argv):
    return _zrange(ctx, argv, True)


@command("zrank", 3)
def zrank(ctx, argv):
    z = get_typed(ctx, argv[1], ZSet)
    return z.rank(argv[2]) if z else None


@command("zrevrank", 3)
def zrevrank(ctx, argv):
    z = get_typed(ctx, argv[1], ZSet)
    r = z.rank(argv[2]) if z else None
    return None if r is None else len(z) - 1 - r


@command("zrangebyscore", -4)
def zrangebyscore(ctx, argv):
    z = get_typed(ctx, argv[1], ZSet)
    if not z:
        return []

    def bound(b):
        return (to_float(b[1:]), True) if b.startswith(b"(") else (to_float(b), False)

    (lo, lo_x), (hi, hi_x) = bound(argv[2]), bound(argv[3])
    withscores = any(a.upper() == b"WITHSCORES" for a in argv[4:])
    out = []
    for s, m in z.order:
        if s < lo or (lo_x and s == lo):
            continue
        if s > hi or (hi_x and s == hi):
            break
        out.append(m)
        if withscores:
            out.append(format_float(s))
    return out


@command("zpopmin", -2, write=True)
def zpopmin(ctx, argv):
    z = get_typed(ctx, argv[1], ZSet)
    count = to_int(argv[2]) if len(argv) > 2 else 1
    if not z:
        return []
    out = []
    for s, m in z.order[:count]:
        out += [m, format_float(s)]
    for m in out[::2]:
        z.remove(m)
    ctx.db.drop_if_empty(argv[1])
    if out:
        ctx.log(b"ZREM", argv[1], *out[::2])
    return out


# ======================================================================
# pub/sub
# ======================================================================
@command("publish", 3)
def publish(ctx, argv):
    return ctx.server.publish(argv[1], argv[2])


@command("subscribe", -2, pubsub_ok=True)
def subscribe(ctx, argv):
    return ctx.server.subscribe(ctx.conn, argv[1:], pattern=False)


@command("psubscribe", -2, pubsub_ok=True)
def psubscribe(ctx, argv):
    return ctx.server.subscribe(ctx.conn, argv[1:], pattern=True)


@command("unsubscribe", -1, pubsub_ok=True)
def unsubscribe(ctx, argv):
    return ctx.server.unsubscribe(ctx.conn, argv[1:], pattern=False)


@command("punsubscribe", -1, pubsub_ok=True)
def punsubscribe(ctx, argv):
    return ctx.server.unsubscribe(ctx.conn, argv[1:], pattern=True)
