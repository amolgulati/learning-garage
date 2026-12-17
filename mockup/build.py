"""Build the standalone game and its offline setup ZIP using only Python 3."""

from pathlib import Path
from base64 import b64encode
import json
from zipfile import ZipFile, ZIP_DEFLATED

root = Path(__file__).resolve().parent


def read(name):
    return (root / "src" / name).read_text(encoding="utf8")


def assets(pattern):
    return json.dumps(
        {p.stem: b64encode(p.read_bytes()).decode() for p in sorted(root.glob(pattern))}
    )


code = "\n".join(read(name + ".js") for name in ("art", "arena", "sound", "lesson", "count", "race", "game"))
html = (
    read("shell.html")
    .replace("/* IMAGES */", assets("art/*.webp"))
    .replace("/* SPEECH */", assets("audio/*.mp3"))
    .replace("/* CODE */", code)
)
(root / "Showdown.html").write_text(html, encoding="utf8")

# The same archive unzips on a Mac or runs directly as a loopback installer
# under a local Python interpreter on an iPad.
with ZipFile(root / "GarageCounting.zip", "w", ZIP_DEFLATED) as bundle:
    bundle.write(root / "Showdown.html", "Showdown.html")
    bundle.write(root / "offline/__main__.py", "__main__.py")
    bundle.write(root / "offline/Read-me.txt", "Read-me.txt")
    for filename in ("app.webmanifest", "icon.png", "setup.html", "worker.js"):
        bundle.write(root / "offline" / filename, "offline/" + filename)
