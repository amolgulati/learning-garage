"""Pack a single offline file using Python 3, with no install or network."""

from pathlib import Path
from base64 import b64encode
import json

root = Path(__file__).resolve().parent


def read(name):
    return (root / "src" / name).read_text(encoding="utf8")


def assets(pattern):
    return json.dumps(
        {p.stem: b64encode(p.read_bytes()).decode() for p in sorted(root.glob(pattern))}
    )


code = "\n".join(read(name + ".js") for name in ("art", "arena", "sound", "lesson", "race", "game"))
html = (
    read("shell.html")
    .replace("/* IMAGES */", assets("art/*.webp"))
    .replace("/* SPEECH */", assets("audio/*.mp3"))
    .replace("/* CODE */", code)
)
(root / "Showdown.html").write_text(html, encoding="utf8")
