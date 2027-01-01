"""Build the website copy of the game into docs/, which GitHub Pages serves.

    python3 publish.py

Changing docs/ on main changes the live game, so run this only for a release the
owner has approved. The address, storage key and worker name must stay the same
between releases: saved progress belongs to the address.
"""

from hashlib import sha256
from pathlib import Path
import json
import shutil
import subprocess
import sys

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


subprocess.run([sys.executable, str(root / "build.py")], check=True)
game = (root / "Showdown.html").read_text(encoding="utf8")
game = swap(game, '<link rel="icon" href="data:,">', APP)
game = swap(game, "img-src data:;", "img-src data: 'self'; manifest-src 'self';")
worker = (root / "offline/worker.js").read_text(encoding="utf8")
worker = swap(worker, "BUILD_DIGEST", sha256(game.encode()).hexdigest())
worker = swap(worker, "GAME_DOCUMENT", json.dumps(game))

shutil.rmtree(site, ignore_errors=True)
site.mkdir()
(site / ".nojekyll").touch()  # Serve the files exactly as they are.
(site / "index.html").write_text(
    swap((root / "site/index.html").read_text(encoding="utf8"), "<!-- APP -->", APP), encoding="utf8")
(site / "worker.js").write_text(worker, encoding="utf8")
shutil.copy(root / "site/app.webmanifest", site)
shutil.copy(root / "offline/icon.png", site)
