"""Optional test of the website copy in docs/. Run publish.py first. Requires Python Playwright.

    python3 playtest_site.py                 Serve docs/ locally: first visit, play, reload, update, offline
    python3 playtest_site.py --url ADDRESS   The same on the live site, without the update steps
"""

import argparse
import json
from hashlib import sha256
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from tempfile import TemporaryDirectory
from threading import Thread

from playwright.sync_api import sync_playwright

parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
parser.add_argument("--engine", choices=["webkit", "chromium"], default="webkit")
parser.add_argument("--executable")
parser.add_argument("--url", help="Test this address instead of a local copy")
parser.add_argument("--screens", type=Path)
args = parser.parse_args()

docs = Path(__file__).resolve().parent.parent / "docs"
BASE = "/learning-garage/"
TYPES = {".html": "text/html; charset=utf-8", ".js": "application/javascript; charset=utf-8",
         ".webmanifest": "application/manifest+json", ".png": "image/png"}
fetched = []  # Each time a browser downloaded the worker
files = {p.name: p.read_bytes() for p in docs.iterdir()}


class Pages(BaseHTTPRequestHandler):
    """Answers like GitHub Pages, including its ten-minute browser cache."""

    def log_message(self, *_):
        pass

    def do_GET(self):
        name = self.path.removeprefix(BASE) or "index.html"
        found = self.path.startswith(BASE) and name in files
        data = files[name] if found else b""
        self.send_response(200 if found else 404)
        self.send_header("Content-Type", TYPES.get(Path(name).suffix, "text/plain"))
        self.send_header("Cache-Control", "max-age=600")
        self.send_header("Content-Length", str(len(data)))
        self.end_headers()
        try:
            self.wfile.write(data)
            if name == "worker.js":
                fetched.append(name)
        except (BrokenPipeError, ConnectionResetError):
            pass


def release(title, digest=None):
    """Publish a changed game, as the next edition would."""
    worker = (docs / "worker.js").read_text(encoding="utf8")
    first, rest = worker.split("const game = ", 1)
    game, end = json.JSONDecoder().raw_decode(rest)
    old = sha256(game.encode()).hexdigest()
    changed = game.replace("<title>", f"<title>{title} ", 1)
    assert changed != game and worker.count(old) == 1
    rest = json.dumps(changed) + rest[end:].replace(old, digest or sha256(changed.encode()).hexdigest())
    files["worker.js"] = (first + "const game = " + rest).encode()


def started(page):
    page.wait_for_function("() => typeof state !== 'undefined' && state === 'start'")


def reopen(page):
    page.evaluate("saving")
    page.reload()
    started(page)


def update(page):
    """One opening looks for a new version in the background. The next one plays it."""
    asked = len(fetched)
    reopen(page)
    while len(fetched) == asked:
        page.wait_for_timeout(100)
    page.wait_for_timeout(3000)
    reopen(page)


server = None
if args.url:
    url = args.url
else:
    server = ThreadingHTTPServer(("127.0.0.1", 0), Pages)
    Thread(target=server.serve_forever, daemon=True).start()
    url = f"http://127.0.0.1:{server.server_port}{BASE}"

errors, outside = [], []
with TemporaryDirectory(prefix="garage-site-") as profile, sync_playwright() as pw:
    engine = getattr(pw, args.engine)
    opts = dict(viewport={"width": 1180, "height": 820}, has_touch=True, is_mobile=True,
                executable_path=args.executable)

    def launch(**more):
        context = engine.launch_persistent_context(profile, **opts, **more)
        context.on("request", lambda r: None if r.url.startswith((url, "data:", "blob:")) else outside.append(r.url[:140]))
        page = context.pages[0]
        page.set_default_timeout(30000)
        page.on("pageerror", lambda error: errors.append(str(error)))
        return context, page

    context, page = launch()
    page.goto(url)
    page.get_by_role("heading", name="Ready to play").wait_for(timeout=180000)
    if args.screens:
        page.screenshot(path=args.screens / "first-visit.png")
    page.get_by_role("button", name="Play").tap()
    started(page)
    assert page.locator("link[rel=apple-touch-icon], link[rel=manifest]").count() == 2
    if args.screens:
        page.screenshot(path=args.screens / "title.png")
    print("PASS first visit", flush=True)

    # Win a prize, then leave halfway through a turn in the next mission.
    page.evaluate("() => { missionDone(); return saving; }")
    reopen(page)
    assert page.evaluate("chosen.won") == 1
    page.evaluate("() => { progress.ahead++; return saveProgress(); }")
    reopen(page)
    page.tap("#mainAction")
    while not page.evaluate("!!currentPlan && inLesson() && !controls.clue.hidden"):
        if page.evaluate("state === 'scene' && !controls.skip.hidden"):
            page.tap("#skip")
        page.wait_for_timeout(200)
    page.tap("#clue")
    page.wait_for_function("() => turn.result.help")
    plan = page.evaluate("currentPlan")
    reopen(page)

    def kept():
        assert page.evaluate("chosen.won") == 1
        assert page.evaluate("progress.mission.pending.plan") == plan
        assert page.evaluate("progress.mission.pending.result.help")

    kept()
    print("PASS play and reload", flush=True)

    if server:
        release("Next edition")
        update(page)
        assert page.title().startswith("Next edition"), page.title()
        kept()
        # A damaged release must leave the working game in place.
        release("Broken edition", "0" * 64)
        update(page)
        assert page.title().startswith("Next edition"), page.title()
        kept()
        print("PASS update keeps progress, damaged update ignored", flush=True)
        server.shutdown()
        server.server_close()
    context.close()

    # A fresh browser with the same saved data and no network.
    context, page = launch(proxy={"server": "http://127.0.0.1:1"}, offline=args.engine == "chromium")
    page.goto(url)
    started(page)
    kept()
    context.close()
    print("PASS offline", flush=True)
assert not errors, errors
assert not outside, outside
