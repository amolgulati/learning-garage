"""Optional local acceptance test. Run build.py first. Requires Python Playwright."""

import argparse
import socket
import subprocess
import sys
from tempfile import TemporaryDirectory
from zipfile import ZipFile
from pathlib import Path
from playwright.sync_api import sync_playwright

parser = argparse.ArgumentParser()
parser.add_argument("--engine", choices=["webkit", "chromium"], default="webkit")
parser.add_argument("--executable")
parser.add_argument("--url", default=Path(__file__).with_name("Showdown.html").resolve().as_uri())
parser.add_argument("--screens", type=Path)
parser.add_argument(
    "--installed", action="store_true", help="Install the ZIP and exercise the saved Safari URL"
)
parser.add_argument("--desktop", action="store_true")
parser.add_argument("--width", type=int, default=1180)
parser.add_argument("--height", type=int, default=820)
args = parser.parse_args()


def test_game(page, url, installed=False):
    errors = []
    requests = []
    page.on("pageerror", lambda error: errors.append(str(error)))
    page.on(
        "console",
        lambda msg: errors.append(msg.text[:140]) if msg.type in ["warning", "error"] else None,
    )
    page.on("request", lambda req: requests.append(req.url[:140]))
    response = page.goto(url)
    if installed:
        assert response.from_service_worker
        assert response.headers["x-garage-source"] == "installed"
        assert response.body() == game.read_bytes()
    page.context.set_offline(True)
    assert page.evaluate("!navigator.onLine")
    # Collect actual Web Audio source starts. Effects have no matching speech buffer.
    page.evaluate("""() => {
        const start = AudioBufferSourceNode.prototype.start;
        window.spoken = [];
        AudioBufferSourceNode.prototype.start = function(...args) {
            const key = Object.keys(clips).find(k => clips[k] === this.buffer);
            if (key) window.spoken.push(key);
            return start.apply(this,args);
        }
    }""")
    page.set_default_timeout(12000)

    def wait(state):
        page.wait_for_function("expected => state === expected", arg=state)
        print("Reached", state, flush=True)

    def choose(label):
        control = page.get_by_role("button", name=label, exact=True)
        assert control.is_enabled()
        (control.click if args.desktop else control.tap)()

    def shot(name):
        if args.screens:
            page.screenshot(path=args.screens / (name + ".png"))

    def reward(word):
        wait("open")
        page.wait_for_timeout(1660)
        shot(word + "Open")
        wait("ready")
        page.wait_for_timeout(600)
        assert page.evaluate("state==='ready'"), "Launched without player action"
        shot(word + "Launch")
        choose("Launch")
        wait("race")
        for seconds, name in [(2.47, "Jump"), (3.18, "Smash")]:
            page.wait_for_function("s => clock()-start >= s", arg=seconds)
            shot(word + name)
        wait("end")
        assert page.evaluate("crashed&&landed&&talking")
        shot(word + "Finish")
        if word == "sun":
            choose("Next")
            wait("bridge")
            assert page.evaluate(
                "voice.buffer===clips.bridge && !document.querySelector('button:not([hidden])')"
            )
            page.wait_for_timeout(1940)
            shot("Robot")
        else:
            choose("Replay")
            wait("intro")
        wait("ask")
        print("Completed", word, flush=True)

    def replay(prompt, after="ask"):
        before = page.evaluate("spoken.length")
        choose("Hear the directions again")
        if after != "guide":
            wait("repeating")
        assert page.evaluate("spoken")[before:] == [prompt]
        wait(after)
        assert page.evaluate("spoken")[before:] == [prompt]

    def model(word, choice, guided=False):
        before = page.evaluate("spoken.length")
        choose(choice)
        wait("blend")
        page.wait_for_timeout(805)
        shot(word + "Blend")
        wait("guide" if guided else "retry")
        lead = "hint" if guided or choice == "Help me blend" else "help"
        slow, prompt, guide, other = (
            ("slow", "ask", "guide", "sock")
            if word == "sun"
            else ("slowRun", "yourTurn", "runGuide", "rest")
        )
        assert page.evaluate("spoken")[before:] == [lead, slow, word, guide if guided else "again"]
        assert page.get_by_role("button", name=other).is_disabled() == guided
        if guided:
            shot(word + "Guide")
            replay(prompt, "guide")
            assert page.get_by_role("button", name=other).is_disabled()

    wait("start")
    shot("Start")
    choose("Start")
    wait("ask")
    assert page.evaluate("audio.state==='running' && Object.keys(clips).length===16")
    assert page.evaluate("voice.buffer===clips.ask")
    shot("sunQuestion")
    replay("ask")
    choose("sun")
    reward("sun")
    assert page.evaluate("voice.buffer===clips.yourTurn")
    shot("runQuestion")
    replay("yourTurn")
    assert page.evaluate("spoken") == [
        "intro",
        "ask",
        "ask",
        "success",
        "goo",
        "bridge",
        "yourTurn",
        "yourTurn",
    ]
    choose("run")
    reward("run")

    wait("offer")
    assert page.evaluate("voice.buffer===clips.bulb")
    model("sun", "sock")
    replay("ask", "retry")
    model("sun", "Help me blend")
    model("sun", "sock", True)
    choose("sun")
    reward("sun")
    model("run", "Help me blend")
    replay("yourTurn", "retry")
    model("run", "rest", True)
    choose("run")
    reward("run")

    model("sun", "sock")
    choose("sun")
    wait("ready")
    assert requests == [url], requests
    assert page.evaluate("Object.keys(clips).every(k=>spoken.includes(k))")
    assert page.evaluate("spoken.slice(0,3).join(',')==='intro,ask,ask'")
    assert page.evaluate("spoken.filter(k=>k==='goo').length === 4")
    assert not errors, errors

    print("PASS. Completed retry, only the initial document requested, clean console.")


ADDRESS = "http://127.0.0.1:8765/reading/"
game = Path(__file__).resolve().with_name("Showdown.html")
package = game.with_name("GarageReading.zip")


def first_visit(context):
    page = context.pages[0]
    if args.installed:
        helper = subprocess.Popen([sys.executable, str(package)], stdout=subprocess.PIPE, text=True)
        try:
            assert ADDRESS in helper.stdout.readline(), "Installer failed to start"
            page.goto(ADDRESS)
            page.get_by_role("heading", name="Ready offline").wait_for(timeout=25000)
            if args.screens:
                page.screenshot(path=args.screens / "Setup.png")
            # Don't rely on visiting or caching the play screen before quitting.
        finally:
            helper.terminate()
            helper.wait(timeout=5)
        with socket.socket() as probe:
            assert probe.connect_ex(("127.0.0.1", 8765)) != 0, "Setup server is still running"
    else:
        page.goto(args.url)
        page.get_by_role("button", name="Start").wait_for()
    context.set_offline(True)
    context.close()


with TemporaryDirectory(prefix="garage-test-") as profile, sync_playwright() as pw:
    engine = getattr(pw, args.engine)
    opts = dict(
        executable_path=args.executable,
        viewport={"width": args.width, "height": args.height},
        has_touch=not args.desktop,
        is_mobile=not args.desktop,
    )
    url = ADDRESS if args.installed else args.url
    if args.installed:
        with ZipFile(package) as bundle:
            assert bundle.read("Showdown.html") == game.read_bytes()
    # A new process with the same disk profile, no open tabs and no live server.
    if args.installed or url.startswith("file:"):
        first_visit(engine.launch_persistent_context(profile, **opts))
        # WebKit's emulated offline switch rejects even local file and worker
        # navigations. Block network at startup and enable offline emulation after navigation.
        opts["proxy"] = {"server": "http://127.0.0.1:1"}
        opts["offline"] = args.engine == "chromium"
        print("Reopening offline", flush=True)
    context = engine.launch_persistent_context(profile, **opts)

    def block_network(route):
        if route.request.url == url:
            return route.continue_()
        return route.abort()

    context.route("http://**/*", block_network)
    context.route("https://**/*", block_network)
    try:
        test_game(context.pages[0], url, args.installed)
    finally:
        context.close()
