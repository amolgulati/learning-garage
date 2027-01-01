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
lengths = json.loads((root / "audio/lengths.json").read_text())
marks = json.loads((root / "audio/marks.json").read_text())
recorded = {p.stem for p in root.glob("audio/*.mp3")}
teaching = read("bank.js").split("  math: [")[0]
words = {w for part in re.findall(r"words: '([^']+)'\.split\(' '\)", teaching) for w in part.split()}
scenes = {s for part in re.findall(r"words: '([^']+)'\.split\('\|'\)", teaching) for s in part.split("|")}
sentences = {"r_" + s.replace(" ", "-") for s in scenes}
needed = {f"{kind}_{w}" for w in words for kind in "ws"} | sentences
needed |= {f"w_{w}" for w in "the is on in a has it".split()} | {"readAsk", "readModel", "readTogether", "tapWord"}
wrong = set(lengths) ^ recorded | needed - recorded | (words | sentences) - set(marks)
if wrong:
    raise SystemExit(f"Speech files don't match: {sorted(wrong)}")
missing = {w for w in words | {p for s in scenes for p in s.split()[::2]} if not (root / "art" / f"{w}.webp").exists()}
if missing:
    raise SystemExit(f"Words without a picture: {sorted(missing)}")

code = "\n".join(read(name + ".js") for name in (
    "art", "arena", "sound", "bank", "learner", "lesson", "buildWord", "sentence", "count", "garage", "race",
    "showdown", "mission", "report", "smash", "game"
))
html = (
    read("shell.html")
    .replace("/* EDITION */", str(int(EDITION)))
    .replace("/* IMAGES */", assets("art/*.webp"))
    .replace("/* SPEECH */", assets("audio/*.mp3"))
    .replace("/* LENGTHS */", json.dumps(lengths, sort_keys=True))
    .replace("/* MARKS */", json.dumps(marks, sort_keys=True))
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
