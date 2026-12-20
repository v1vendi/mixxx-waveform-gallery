#!/usr/bin/env python3
"""Serves the site on 127.0.0.1 like GitHub Pages, and saves PNGs PUT to
/thumbs/<name>.png or /shots/<dir>/<name>.png: only to regenerate the images,
the site itself needs no server.

    python3 tools/capture_server.py [--port 8818]
"""

import argparse
import re
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path

SITE = Path(__file__).resolve().parent.parent
WRITABLE = re.compile(r"^/(thumbs|shots/[a-z]+)/[a-z0-9-]+\.png$")


class Handler(SimpleHTTPRequestHandler):
    def do_PUT(self):
        if not WRITABLE.match(self.path):
            self.send_error(403)
            return
        length = int(self.headers.get("Content-Length", 0))
        data = self.rfile.read(length)
        if not data.startswith(b"\x89PNG"):
            self.send_error(400)
            return
        target = SITE / self.path.lstrip("/")
        target.parent.mkdir(parents=True, exist_ok=True)
        target.write_bytes(data)
        self.send_response(204)
        self.end_headers()


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--port", type=int, default=8818)
    args = parser.parse_args()
    server = ThreadingHTTPServer(
        ("127.0.0.1", args.port), partial(Handler, directory=str(SITE))
    )
    print(f"http://127.0.0.1:{args.port}/")
    server.serve_forever()


if __name__ == "__main__":
    main()
