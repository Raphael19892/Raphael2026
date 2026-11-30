"""End-to-end tests: a real minidis process, driven by the official redis-py client."""
import os
import socket
import subprocess
import sys
import threading
import time

import pytest
import redis

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))


def free_port():
    with socket.socket() as s:
        s.bind(("127.0.0.1", 0))
        return s.getsockname()[1]


class ServerProc:
    def __init__(self, aof=None, extra=()):
        self.port = free_port()
        cmd = [sys.executable, "-m", "minidis", "--port", str(self.port)]
        if aof:
            cmd += ["--aof", str(aof)]
        cmd += list(extra)
        self.p = subprocess.Popen(cmd, cwd=ROOT, stdout=subprocess.PIPE, stderr=subprocess.STDOUT)
        deadline = time.time() + 5
        while time.time() < deadline:
            try:
                socket.create_connection(("127.0.0.1", self.port), timeout=0.2).close()
                return
            except OSError:
                time.sleep(0.05)
        self.stop()
        raise RuntimeError("server did not start")

    def client(self, **kw):
        return redis.Redis(port=self.port, decode_responses=True, **kw)

    def stop(self, kill=False):
        if self.p.poll() is None:
            self.p.kill() if kill else self.p.terminate()
            self.p.wait(5)


@pytest.fixture(scope="module")
def server():
    s = ServerProc()
    yield s
    s.stop()


@pytest.fixture
def r(server):
    c = server.client()
    c.flushall()
    yield c
    c.close()


# ---------------------------------------------------------------- strings
def test_strings(r):
    assert r.ping()
    assert r.set("a", "1") and r.get("a") == "1"
    assert r.get("missing") is None
    assert r.set("a", "2", nx=True) is None and r.get("a") == "1"
    assert r.set("b", "x", xx=True) is None and not r.exists("b")
    assert r.set("a", "3", get=True) == "1"
    assert r.append("a", "45") == 3 and r.get("a") == "345"
    assert r.strlen("a") == 3
    r.mset({"k1": "v1", "k2": "v2"})
    assert r.mget("k1", "k2", "nope") == ["v1", "v2", None]
    assert r.getdel("k1") == "v1" and not r.exists("k1")
    assert r.set("unicode", "שלום") and r.get("unicode") == "שלום"


def test_counters(r):
    assert r.incr("n") == 1
    assert r.incrby("n", 41) == 42
    assert r.decr("n") == 41
    assert r.incrbyfloat("f", 1.5) == 1.5
    r.set("s", "abc")
    with pytest.raises(redis.ResponseError, match="not an integer"):
        r.incr("s")


def test_binary_safe(server):
    c = redis.Redis(port=server.port)
    blob = bytes(range(256)) * 40
    c.set(b"bin\x00key", blob)
    assert c.get(b"bin\x00key") == blob


# ---------------------------------------------------------------- keys / expiry
def test_keys_and_types(r):
    r.set("user:1", "a"); r.set("user:2", "b"); r.rpush("q", 1); r.hset("h", "f", 1)
    assert sorted(r.keys("user:*")) == ["user:1", "user:2"]
    assert r.type("q") == "list" and r.type("h") == "hash" and r.type("x") == "none"
    assert r.delete("user:1", "user:2", "nope") == 2
    assert r.rename("q", "q2") and r.lrange("q2", 0, -1) == ["1"]
    assert r.dbsize() == 2


def test_wrongtype(r):
    r.set("s", "x")
    with pytest.raises(redis.ResponseError, match="WRONGTYPE"):
        r.lpush("s", "y")


def test_expiry(r):
    r.set("t", "v", px=150)
    assert 0 < r.pttl("t") <= 150
    assert r.ttl("nope") == -2
    r.set("p", "v")
    assert r.ttl("p") == -1
    assert r.expire("p", 100) and r.ttl("p") == 100
    assert r.persist("p") and r.ttl("p") == -1
    time.sleep(0.25)
    assert r.get("t") is None and not r.exists("t")


def test_active_expiry_reclaims_untouched_keys(r):
    pipe = r.pipeline(transaction=False)
    for i in range(500):
        pipe.set(f"tmp:{i}", "x", px=100)
    pipe.execute()
    assert r.dbsize() == 500
    time.sleep(1.0)  # never read them; the background cycle must collect them
    assert r.dbsize() == 0


# ---------------------------------------------------------------- lists / hashes / sets / zsets
def test_lists(r):
    assert r.rpush("l", "a", "b", "c") == 3
    assert r.lpush("l", "z") == 4
    assert r.lrange("l", 0, -1) == ["z", "a", "b", "c"]
    assert r.lrange("l", -2, -1) == ["b", "c"]
    assert r.lindex("l", -1) == "c"
    assert r.lpop("l") == "z" and r.rpop("l") == "c"
    assert r.lpop("l", 5) == ["a", "b"]
    assert not r.exists("l")  # empty containers disappear, as in Redis


def test_hashes(r):
    assert r.hset("h", mapping={"name": "Dana", "age": "31"}) == 2
    assert r.hget("h", "name") == "Dana"
    assert r.hgetall("h") == {"name": "Dana", "age": "31"}
    assert r.hincrby("h", "age", 1) == 32
    assert r.hmget("h", "name", "x") == ["Dana", None]
    assert r.hdel("h", "name", "x") == 1 and r.hlen("h") == 1
    assert r.hexists("h", "age") and not r.hexists("h", "name")


def test_sets(r):
    assert r.sadd("s1", "a", "b", "c") == 3 and r.sadd("s1", "a") == 0
    r.sadd("s2", "b", "c", "d")
    assert r.sinter("s1", "s2") == {"b", "c"}
    assert r.sunion("s1", "s2") == {"a", "b", "c", "d"}
    assert r.sdiff("s1", "s2") == {"a"}
    assert r.sismember("s1", "a") and r.scard("s1") == 3
    assert r.srem("s1", "a", "zz") == 1


def test_sorted_sets_leaderboard(r):
    r.zadd("board", {"dana": 50, "yossi": 80, "noa": 65})
    assert r.zrevrange("board", 0, 1, withscores=True) == [("yossi", 80.0), ("noa", 65.0)]
    assert r.zincrby("board", 40, "dana") == 90.0
    assert r.zrevrank("board", "dana") == 0 and r.zrank("board", "dana") == 2
    assert r.zscore("board", "noa") == 65.0
    assert r.zrangebyscore("board", 60, "(90") == ["noa", "yossi"]
    assert r.zadd("board", {"noa": 1}, nx=True) == 0 and r.zscore("board", "noa") == 65.0
    assert r.zpopmin("board") == [("noa", 65.0)]
    assert r.zcard("board") == 2


# ---------------------------------------------------------------- protocol-level
def test_pipelining_10k(r):
    pipe = r.pipeline(transaction=False)
    for i in range(10_000):
        pipe.incr("c")
    res = pipe.execute()
    assert res[-1] == 10_000 and res[0] == 1


def test_errors_keep_connection_usable(r):
    with pytest.raises(redis.ResponseError, match="unknown command"):
        r.execute_command("NOSUCHCMD", "x")
    with pytest.raises(redis.ResponseError, match="wrong number of arguments"):
        r.execute_command("GET")
    assert r.ping()


def test_inline_protocol(server):
    with socket.create_connection(("127.0.0.1", server.port)) as s:
        s.sendall(b'SET greeting "hello world"\r\nGET greeting\r\n')
        time.sleep(0.1)
        assert s.recv(1000) == b"+OK\r\n$11\r\nhello world\r\n"


def test_fragmented_request(server):
    """A command split across many TCP packets must still parse."""
    with socket.create_connection(("127.0.0.1", server.port)) as s:
        msg = b"*3\r\n$3\r\nSET\r\n$4\r\nfrag\r\n$5\r\nhello\r\n"
        for i in range(len(msg)):
            s.sendall(msg[i:i + 1])
            time.sleep(0.002)
        time.sleep(0.05)
        assert s.recv(100) == b"+OK\r\n"


def test_concurrent_clients_atomic_incr(server):
    server.client().delete("shared")

    def worker():
        c = server.client()
        for _ in range(500):
            c.incr("shared")

    ts = [threading.Thread(target=worker) for _ in range(20)]
    [t.start() for t in ts]
    [t.join() for t in ts]
    assert int(server.client().get("shared")) == 20 * 500


# ---------------------------------------------------------------- pub/sub + queues
def test_pubsub(server):
    sub = server.client().pubsub()
    sub.subscribe("news")
    sub.psubscribe("alerts:*")
    time.sleep(0.05)
    pub = server.client()
    assert pub.publish("news", "hello") == 1
    assert pub.publish("alerts:db", "down") == 1
    assert pub.publish("nobody", "x") == 0
    got = []
    deadline = time.time() + 2
    while len(got) < 2 and time.time() < deadline:
        m = sub.get_message(ignore_subscribe_messages=True, timeout=0.2)
        if m:
            got.append((m["type"], m["channel"], m["data"]))
    assert got == [("message", "news", "hello"), ("pmessage", "alerts:db", "down")]
    sub.close()


def test_blocking_pop_job_queue(server):
    c = server.client()
    c.delete("jobs")
    result = {}

    def consumer():
        result["v"] = server.client().blpop(["jobs"], timeout=3)

    t = threading.Thread(target=consumer)
    t.start()
    time.sleep(0.2)
    c.rpush("jobs", "send-email")
    t.join(4)
    assert result["v"] == ("jobs", "send-email")
    assert c.llen("jobs") == 0
    t0 = time.time()
    assert c.blpop(["empty"], timeout=0.3) is None
    assert 0.25 <= time.time() - t0 < 1.5


# ---------------------------------------------------------------- persistence
def test_aof_survives_crash(tmp_path):
    aof = tmp_path / "data.aof"
    s = ServerProc(aof, ["--appendfsync", "always"])
    c = s.client()
    c.set("name", "minidis")
    c.rpush("list", "a", "b", "c"); c.lpop("list")
    c.hset("h", mapping={"x": "1"}); c.hincrby("h", "x", 5)
    c.zadd("z", {"m": 3}); c.incr("n"); c.incr("n")
    c.set("short", "v", px=100)
    c.set("long", "v", ex=1000)
    s.stop(kill=True)  # SIGKILL: no graceful shutdown
    time.sleep(0.2)
    s2 = ServerProc(aof)
    c2 = s2.client()
    assert c2.get("name") == "minidis"
    assert c2.lrange("list", 0, -1) == ["b", "c"]
    assert c2.hget("h", "x") == "6"
    assert c2.zscore("z", "m") == 3.0
    assert c2.get("n") == "2"
    assert c2.get("short") is None          # expired while we were down
    assert 990 < c2.ttl("long") <= 1000     # absolute deadline was preserved
    s2.stop()


def test_aof_rewrite_compacts(tmp_path):
    aof = tmp_path / "data.aof"
    s = ServerProc(aof)
    c = s.client()
    pipe = c.pipeline(transaction=False)
    for i in range(5000):
        pipe.incr("counter")
    pipe.execute()
    before = os.path.getsize(aof)
    msg = c.execute_command("BGREWRITEAOF")
    after = os.path.getsize(aof)
    assert after < before / 50, (before, after, msg)
    s.stop()
    s2 = ServerProc(aof)
    assert s2.client().get("counter") == "5000"
    s2.stop()


def test_truncated_aof_tail_is_repaired(tmp_path):
    aof = tmp_path / "data.aof"
    aof.write_bytes(b"*3\r\n$3\r\nSET\r\n$1\r\nk\r\n$1\r\nv\r\n*3\r\n$3\r\nSET\r\n$1\r\nj\r\n$5\r\nhal")
    s = ServerProc(aof)
    c = s.client()
    assert c.get("k") == "v" and c.get("j") is None
    s.stop()


def test_info(r):
    r.set("a", 1)
    info = r.info()
    assert info["connected_clients"] >= 1
    assert info["db0"]["keys"] == 1
