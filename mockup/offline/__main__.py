"""One-time on-device installer. Run 'python3 GarageCountingEDITION.zip' from its containing folder."""

import hashlib
import json
import sys
import time
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from zipfile import ZipFile

HOST, PORT = "127.0.0.1", 8765
ADDRESS = f"{HOST}:{PORT}"
# build.py fills in the edition. An installed copy keeps answering at its own address.
ROOT = "/counting-EDITION/"


def read_package():
    # The ZIP is both the Python entry point and the entire set of setup files.
    with ZipFile(sys.argv[0]) as package:
        game = package.read("Showdown.html")
        digest = hashlib.sha256(game).hexdigest().encode()
        setup = package.read("offline/setup.html").replace(b"BUILD_DIGEST", digest)
        worker = (
            package.read("offline/worker.js")
            .replace(b"GAME_DOCUMENT", json.dumps(game.decode("utf-8")).encode())
            .replace(b"BUILD_DIGEST", digest)
        )
        return {
            ROOT: ("text/html; charset=utf-8", setup),
            ROOT + "worker.js": ("text/javascript; charset=utf-8", worker),
            ROOT
            + "app.webmanifest": (
                "application/manifest+json",
                package.read("offline/app.webmanifest"),
            ),
            ROOT + "icon.png": ("image/png", package.read("offline/icon.png")),
        }


class Setup(BaseHTTPRequestHandler):
    def log_message(self, *args):
        pass

    def do_GET(self):
        if self.headers.get("Host") != ADDRESS:
            self.send_error(403)
            return
        if self.path == "/":
            self.send_response(302)
            self.send_header("Location", ROOT)
            self.end_headers()
            return
        if self.path not in files:
            self.send_error(404)
            return
        mime, data = files[self.path]
        self.send_response(200)
        self.send_header("Content-Type", mime)
        self.send_header("Cache-Control", "no-store")
        self.send_header("X-Content-Type-Options", "nosniff")
        self.send_header("Cross-Origin-Resource-Policy", "same-origin")
        self.send_header("Content-Length", str(len(data)))
        self.end_headers()
        self.wfile.write(data)


if __name__ == "__main__":
    files = read_package()
    try:
        server = ThreadingHTTPServer((HOST, PORT), Setup)
    except OSError:
        sys.exit("Setup cannot open port 8765. Close any earlier Garage setup and try again.")
    with server:
        print(f"Open http://{ADDRESS}{ROOT} in Safari on this device.", flush=True)
        print(
            "Keep this window visible during setup. Stop with Control-C or wait 10 minutes.",
            flush=True,
        )
        server.timeout = 1
        until = time.monotonic() + 600
        try:
            while time.monotonic() < until:
                server.handle_request()
        except KeyboardInterrupt:
            pass
    print("Local setup stopped.")
