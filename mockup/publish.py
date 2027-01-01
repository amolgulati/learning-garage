"""Build the website copy of the game into docs/, which GitHub Pages serves.

    python3 publish.py

Changing docs/ on main changes the live game, so run this only for a release the
owner has approved. The address and worker name must stay the same between
releases: saved progress belongs to the address. Keep the storage key too, unless
older copies can't read the new save. edition.py has the rule for that. Never go back to a lower
edition. Fix forward, because an older game won't write over a newer save.
"""

from hashlib import sha256
from pathlib import Path
import json
import re
import subprocess
import sys

from edition import EDITION

root = Path(__file__).resolve().parent
site = root.parent / "docs"

# Lets a player add the icon from the title screen as well as the first page.
APP = """<meta name="theme-color" content="#11204b">
<meta name="apple-mobile-web-app-capable" content="yes">
<meta name="apple-mobile-web-app-title" content="Garage">
<link rel="apple-touch-icon" href="./icon.png">
<link rel="icon" href="./icon.png">
<link rel="manifest" href="./app.webmanifest">"""


def swap(text, old, new):
    if text.count(old) != 1:
        raise SystemExit(f"Expected exactly one {old!r}")
    return text.replace(old, new)


published = site / "worker.js"
if published.exists():
    found = re.search(r"const edition = (\d+);", published.read_text(encoding="utf8"))
    if found and int(found[1]) > int(EDITION):
        raise SystemExit(f"docs/ already holds edition {found[1]}. Never publish a lower one.")

subprocess.run([sys.executable, str(root / "build.py")], check=True)
game = (root / "Showdown.html").read_text(encoding="utf8")
game = swap(game, '<link rel="icon" href="data:,">', APP)
game = swap(game, "img-src data:;", "img-src data: 'self'; manifest-src 'self';")
worker = (root / "offline/worker.js").read_text(encoding="utf8")
worker = swap(worker, "BUILD_DIGEST", sha256(game.encode()).hexdigest())
worker = swap(worker, "GAME_DOCUMENT", json.dumps(game))

files = {
    ".nojekyll": b"",  # Serve the files exactly as they are.
    "index.html": swap(
        (root / "site/index.html").read_text(encoding="utf8"), "<!-- APP -->", APP).encode(),
    "worker.js": worker.encode(),
    "app.webmanifest": (root / "site/app.webmanifest").read_bytes(),
    "icon.png": (root / "offline/icon.png").read_bytes(),
}
site.mkdir(exist_ok=True)
unknown = {p.name for p in site.iterdir()} - set(files)
if unknown:
    raise SystemExit(f"docs/ holds files this script didn't make: {sorted(unknown)}")
for name, data in files.items():
    (site / name).write_bytes(data)
