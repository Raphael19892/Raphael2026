"""The keyspace: values, types and expiry.

Value types map onto Python structures:
    string -> bytes          list -> collections.deque
    hash   -> dict            set  -> set
    zset   -> ZSet (dict + sorted list, kept in step)

Expiry works like Redis: a key is deleted lazily the moment someone touches
it after its deadline, and an active cycle samples keys with a TTL ten times
a second so that untouched expired keys don't leak memory.
"""
from __future__ import annotations

import random
import time
from bisect import bisect_left, insort
from collections import deque


def now_ms() -> int:
    return time.time_ns() // 1_000_000


class WrongType(Exception):
    pass


class ZSet:
    __slots__ = ("scores", "order")

    def __init__(self) -> None:
        self.scores: dict[bytes, float] = {}
        self.order: list[tuple[float, bytes]] = []

    def __len__(self) -> int:
        return len(self.scores)

    def add(self, member: bytes, score: float) -> bool:
        """Insert or update; returns True if the member is new."""
        old = self.scores.get(member)
        if old is not None:
            if old == score:
                return False
            del self.order[bisect_left(self.order, (old, member))]
        self.scores[member] = score
        insort(self.order, (score, member))
        return old is None

    def remove(self, member: bytes) -> bool:
        old = self.scores.pop(member, None)
        if old is None:
            return False
        del self.order[bisect_left(self.order, (old, member))]
        return True

    def rank(self, member: bytes) -> int | None:
        s = self.scores.get(member)
        return None if s is None else bisect_left(self.order, (s, member))


TYPE_NAMES = {bytes: "string", deque: "list", dict: "hash", set: "set", ZSet: "zset"}


class Database:
    def __init__(self) -> None:
        self.data: dict[bytes, object] = {}
        self.expires: dict[bytes, int] = {}
        self.expired_keys = 0

    # --- access -------------------------------------------------------
    def _alive(self, key: bytes) -> bool:
        dl = self.expires.get(key)
        if dl is not None and dl <= now_ms():
            self.delete(key)
            self.expired_keys += 1
            return False
        return key in self.data

    def exists(self, key: bytes) -> bool:
        return self._alive(key)

    def get(self, key: bytes, typ: type | None = None):
        if not self._alive(key):
            return None
        v = self.data[key]
        if typ is not None and type(v) is not typ:
            raise WrongType()
        return v

    def get_or_create(self, key: bytes, typ: type):
        v = self.get(key, typ)
        if v is None:
            v = typ()
            self.data[key] = v
        return v

    def set(self, key: bytes, value, keep_ttl: bool = False) -> None:
        self.data[key] = value
        if not keep_ttl:
            self.expires.pop(key, None)

    def delete(self, key: bytes) -> bool:
        self.expires.pop(key, None)
        return self.data.pop(key, None) is not None

    def drop_if_empty(self, key: bytes) -> None:
        v = self.data.get(key)
        if v is not None and not isinstance(v, bytes) and len(v) == 0:
            self.delete(key)

    def type_of(self, key: bytes) -> str:
        v = self.get(key)
        return "none" if v is None else TYPE_NAMES[type(v)]

    def keys(self):
        t = now_ms()
        return [k for k in list(self.data) if not (k in self.expires and self.expires[k] <= t)]

    def size(self) -> int:
        return len(self.data)

    def flush(self) -> None:
        self.data.clear()
        self.expires.clear()

    # --- expiry -------------------------------------------------------
    def set_expire_at(self, key: bytes, deadline_ms: int) -> bool:
        if not self._alive(key):
            return False
        if deadline_ms <= now_ms():
            self.delete(key)
            self.expired_keys += 1
        else:
            self.expires[key] = deadline_ms
        return True

    def ttl_ms(self, key: bytes) -> int:
        if not self._alive(key):
            return -2
        dl = self.expires.get(key)
        return -1 if dl is None else max(0, dl - now_ms())

    def persist(self, key: bytes) -> bool:
        return self._alive(key) and self.expires.pop(key, None) is not None

    def active_expire_cycle(self, sample: int = 20, budget_ms: float = 5.0) -> int:
        """Redis' adaptive sampling: test random keys with a TTL and repeat
        while more than a quarter of the sample turned out to be expired."""
        removed = 0
        start = time.perf_counter()
        while self.expires:
            keys = random.sample(list(self.expires), min(sample, len(self.expires)))
            t = now_ms()
            hit = 0
            for k in keys:
                if self.expires.get(k, t + 1) <= t:
                    self.delete(k)
                    hit += 1
            removed += hit
            self.expired_keys += hit
            if hit <= len(keys) // 4 or (time.perf_counter() - start) * 1000 > budget_ms:
                break
        return removed
