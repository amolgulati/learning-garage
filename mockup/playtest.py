"""Optional local acceptance test. Run build.py first. Requires Python Playwright."""

import argparse
from pathlib import Path
from playwright.sync_api import sync_playwright

parser = argparse.ArgumentParser()
parser.add_argument("--engine", choices=["webkit", "chromium"], default="webkit")
parser.add_argument("--executable")
parser.add_argument("--url", default=Path(__file__).with_name("Showdown.html").resolve().as_uri())
parser.add_argument("--screens", type=Path)
parser.add_argument("--desktop", action="store_true")
parser.add_argument("--width", type=int, default=1180)
parser.add_argument("--height", type=int, default=820)
args = parser.parse_args()

with sync_playwright() as pw:
    engine = getattr(pw, args.engine)
    browser = engine.launch(executable_path=args.executable)
    page = browser.new_page(
        viewport=dict(width=args.width, height=args.height),
        has_touch=not args.desktop,
        is_mobile=not args.desktop,
    )
    errors = []
    requests = []
    page.on("pageerror", lambda error: errors.append(str(error)))
    page.on(
        "console",
        lambda msg: errors.append(msg.text[:140]) if msg.type in ["warning", "error"] else None,
    )
    page.on("request", lambda req: requests.append(req.url[:140]))
    # Prohibit network access even at startup for a file-based run.
    if args.url.startswith("file:"):
        page.route("http://**/*", lambda route: route.abort())
        page.route("https://**/*", lambda route: route.abort())
    page.goto(args.url)
    page.context.set_offline(True)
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

    def reward(label):
        wait("open")
        page.wait_for_timeout(1660)
        shot("Open")
        wait("ready")
        page.wait_for_timeout(600)
        assert page.evaluate("state==='ready'"), "Launched without player action"
        shot("Launch")
        choose("Launch")
        wait("race")
        for seconds, name in [(2.47, "Jump"), (3.18, "Smash")]:
            page.wait_for_function("s => clock()-start >= s", arg=seconds)
            shot(name)
        wait("end")
        assert page.evaluate("crashed&&landed&&talking")
        shot("Finish")
        choose("Replay")
        wait("ask")
        print("Completed", label, flush=True)

    wait("start")
    shot("Start")
    choose("Start")
    wait("ask")
    assert page.evaluate("audio.state==='running' && Object.keys(clips).length===10")
    assert page.evaluate("voice.buffer===clips.ask")
    shot("Question")
    choose("Hear the directions again")
    wait("repeating")
    assert page.evaluate("voice.buffer===clips.ask")
    wait("ask")
    choose("sun")
    reward("independent")
    choose("sock")
    wait("blend")
    assert page.evaluate("voice.buffer===clips.slow")
    page.wait_for_timeout(805)
    shot("Blend")
    wait("retry")
    choose("Hear the directions again")
    wait("repeating")
    assert page.evaluate("voice.buffer===clips.ask")
    wait("retry")
    choose("sock")
    wait("guide")
    assert page.get_by_role("button", name="sock").is_disabled()
    shot("Guide")
    choose("sun")
    reward("guided")
    choose("sock")
    wait("retry")
    choose("sun")
    wait("ready")
    assert requests == [args.url], requests
    assert not errors, errors
    browser.close()
    print("PASS. Completed retry, only the initial document requested, clean console.")
