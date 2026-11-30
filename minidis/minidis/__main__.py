"""Command-line entry point:  python -m minidis --port 6380 --aof data.aof"""
import argparse
import asyncio
import logging

from .server import Server


def main() -> None:
    ap = argparse.ArgumentParser(prog="minidis", description="Redis-compatible in-memory data server")
    ap.add_argument("--host", default="127.0.0.1", help="address to bind (default 127.0.0.1)")
    ap.add_argument("--port", type=int, default=6380, help="TCP port (default 6380)")
    ap.add_argument("--aof", metavar="PATH", help="append-only file for persistence (off if omitted)")
    ap.add_argument("--appendfsync", choices=["always", "everysec", "no"], default="everysec")
    ap.add_argument("--auto-rewrite-mb", type=float, default=64,
                    help="compact the AOF once it passes this size and doubles (0 disables)")
    ap.add_argument("-v", "--verbose", action="store_true")
    a = ap.parse_args()
    logging.basicConfig(level=logging.DEBUG if a.verbose else logging.INFO,
                        format="%(asctime)s %(levelname)s %(message)s")
    server = Server(a.host, a.port, a.aof, a.appendfsync, a.auto_rewrite_mb)

    async def run():
        try:
            await server.serve_forever()
        finally:
            await server.stop()

    try:
        asyncio.run(run())
    except KeyboardInterrupt:
        logging.info("shutting down")


if __name__ == "__main__":
    main()
