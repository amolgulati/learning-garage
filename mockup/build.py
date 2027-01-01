"""Build the standalone game and its offline setup ZIP using only Python 3."""

from pathlib import Path
from base64 import b64encode
import json
import re
from zipfile import ZipFile, ZIP_DEFLATED

from edition import EDITION

root = Path(__file__).resolve().parent


def read(name):
    return (root / "src" / name).read_text(encoding="utf8")


def assets(pattern):
    return json.dumps(
        {p.stem: b64encode(p.read_bytes()).decode() for p in sorted(root.glob(pattern))}
    )


# A missing voice would otherwise leave a silent question.
spoken = set(re.findall(r"^  (\w+): [\d.]+,$", read("sound.js"), re.M))
recorded = {p.stem for p in root.glob("audio/*.mp3")}
if not spoken or spoken != recorded:
    raise SystemExit(f"Speech files don't match sound.js: {sorted(spoken ^ recorded)}")

code = "\n".join(read(name + ".js") for name in (
    "art", "arena", "sound", "lesson", "buildWord", "count", "garage", "race", "showdown", "game"
))
if (root / "src" / "missionStandIn.js").exists():
    code += "\n" + read("missionStandIn.js")
html = (
    read("shell.html")
    .replace("/* IMAGES */", assets("art/*.webp"))
    .replace("/* SPEECH */", assets("audio/*.mp3"))
    .replace("/* CODE */", code)
)
(root / "Showdown.html").write_text(html, encoding="utf8")


def packaged(name):
    return (root / "offline" / name).read_text(encoding="utf8").replace("EDITION", EDITION)


# The same archive unzips on a Mac or runs directly as a loopback installer
# under a local Python interpreter on an iPad.
with ZipFile(root / f"GarageCounting{EDITION}.zip", "w", ZIP_DEFLATED) as bundle:
    bundle.write(root / "Showdown.html", "Showdown.html")
    bundle.write(root / "offline/icon.png", "offline/icon.png")
    for filename in ("__main__.py", "Read-me.txt"):
        bundle.writestr(filename, packaged(filename), ZIP_DEFLATED)
    for filename in ("app.webmanifest", "setup.html", "worker.js"):
        bundle.writestr("offline/" + filename, packaged(filename), ZIP_DEFLATED)
