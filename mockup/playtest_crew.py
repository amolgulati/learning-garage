"""Offline reward checks. Run build.py first, then one input at a time with Playwright."""

import argparse
import socket
import subprocess
import sys
from pathlib import Path
from tempfile import TemporaryDirectory
from zipfile import ZIP_DEFLATED, ZipFile

from edition import EDITION


ROOT = Path(__file__).resolve().parent
PACKAGE = ROOT / f"GarageCounting{EDITION}.zip"
ORIGIN = "http://127.0.0.1:8765"
ADDRESS = f"{ORIGIN}/counting-{EDITION}/"
SECOND = f"{ORIGIN}/counting-crew-test/"
SAVED = "JSON.parse(localStorage.getItem(saveKey)).crew"
PRIZES = [("rex", "Rex Rocket"), ("dino", "Chomper"), ("nova", "Nova Star"),
          ("star", "Star Jet"), ("cinder", "Cinder"), ("lavat", "Lava Crusher"),
          ("volt", "Night Volt"), ("thunder", "Thunder")]


def collection_after(won):
    result = {"won": won, "racer": "hero", "ride": "truck"}
    for i, (item, _) in enumerate(PRIZES[:won]):
        result["ride" if i % 2 else "racer"] = item
    return result


def second_edition(path):
    # Same game bytes, separate installer address, manifest and worker scope.
    with ZipFile(PACKAGE) as source, ZipFile(path, "w", ZIP_DEFLATED) as copy:
        for name in source.namelist():
            data = source.read(name)
            if name in ("__main__.py", "Read-me.txt", "offline/setup.html", "offline/app.webmanifest"):
                data = (ROOT / "offline" / Path(name).name).read_bytes().replace(b"EDITION", b"crew-test")
            copy.writestr(name, data)


def restrict_requests(context, errors, setup=False):
    # Include failed requests and worker traffic. Browser update checks can only reach loopback.
    files = ("", "worker.js", "app.webmanifest", "icon.png") if setup else ("", "worker.js")
    allowed = {base + name for base in (ADDRESS, SECOND) for name in files}

    def permitted(url):
        return url in allowed or url == "data:," or url.startswith("data:image/webp")

    def watch(request):
        extra = not setup and request.url in (ADDRESS, SECOND) and not request.is_navigation_request()
        if extra or not permitted(request.url):
            errors.append("Unexpected request " + request.url[:140])

    context.on("request", watch)
    context.route("**/*", lambda route: route.continue_() if permitted(route.request.url) else route.abort())


def install(page, package, address):
    helper = subprocess.Popen([sys.executable, str(package)], stdout=subprocess.PIPE, text=True)
    try:
        assert address in helper.stdout.readline(), "Installer failed to start"
        page.goto(address)
        page.get_by_role("heading", name="Ready offline").wait_for(timeout=25000)
    finally:
        helper.terminate()
        helper.wait(timeout=5)
    with socket.socket() as probe:
        assert probe.connect_ex(("127.0.0.1", 8765)) != 0, "Setup helper still running"


def open_offline(page, args, address=ADDRESS, reload=False):
    # WebKit refuses even installed navigation in offline mode. Both helpers are
    # stopped, the proxy is dead, and only an exact worker response qualifies.
    if args.engine == "webkit":
        page.context.set_offline(False)
    response = page.reload() if reload else page.goto(address)
    page.context.set_offline(True)
    assert response.url == address and response.from_service_worker
    assert response.headers["x-garage-source"] == "installed"
    assert response.body() == (ROOT / "Showdown.html").read_bytes()
    assert page.evaluate("!navigator.onLine")
    wait(page, "start")
    page.evaluate("""() => {
        window.spoken = [];
        window.prizeText = {};
        window.exits = [];
        const done = dayDone;
        dayDone = () => {
            exits.push({clip: entryClip, elapsed: clock() - start, duration});
            done();
        };
        const play = AudioBufferSourceNode.prototype.start;
        AudioBufferSourceNode.prototype.start = function(...args) {
            const id = Object.keys(clips).find(key => clips[key] === this.buffer);
            if (id) spoken.push(id);
            return play.apply(this, args);
        };
        const paint = CanvasRenderingContext2D.prototype.fillText;
        CanvasRenderingContext2D.prototype.fillText = function(text, ...args) {
            if (state === 'mystery' || state === 'reveal') prizeText[state] = text;
            return paint.call(this, text, ...args);
        };
    }""")


def wait(page, state):
    page.wait_for_function("expected => state === expected", arg=state)


def settle(page):
    page.wait_for_function("() => !pending.length")
    page.evaluate("saving")


def shot(page, args, name):
    if args.screens:
        page.screenshot(path=args.screens / (name + ".png"))


def center(button):
    box = button.bounding_box()
    return box["x"] + box["width"] / 2, box["y"] + box["height"] / 2


def press(page, args, x, y):
    (page.mouse.click if args.desktop else page.touchscreen.tap)(x, y)


def choose(page, args, label):
    button = page.get_by_role("button", name=label, exact=True)
    if args.input == "keys":
        button.focus()
        page.keyboard.press("Enter")
    elif args.desktop:
        button.click()
    else:
        button.tap()
    settle(page)


def stop_clock(page, state, kept):
    wait(page, state)
    snapshot = f"[turn?.subject, turn?.word, {{...progress.mission, seconds: 0}}, entryClip, {kept}]"
    before = page.evaluate(snapshot)
    page.evaluate("""() => {
        const at = audio.currentTime;
        Object.defineProperty(audio, 'currentTime', {get: () => at});
    }""")
    resume = page.locator("#resume")
    resume.wait_for()
    page.keyboard.press("ArrowLeft")
    page.keyboard.press("Space")
    assert page.evaluate("audio.state === 'running'")
    assert page.locator("button:visible").count() == 1
    resume.click()
    wait(page, state)
    assert page.evaluate(snapshot) == before, "Recovery changed progress"
    assert not resume.is_visible()
    if state != "race":
        assert page.evaluate("voice.buffer === clips[entryClip]")


def only_wakes(page, selector, snapshot, key=None):
    for moment in ("pointerup", "click", None) if not key else ("keyup", None):
        before = page.evaluate(snapshot)
        button = page.locator(selector)
        if key:
            button.focus()
        page.evaluate("""moment => {
            window.sound = 'suspended';
            Object.defineProperty(audio, 'state', {configurable: true, get: () => sound});
            audio.resume = async () => {};
            if (moment) window.addEventListener(moment, () => { sound = 'running'; }, {capture: true, once: true});
        }""", moment)
        if key:
            page.keyboard.press(key)
        else:
            page.mouse.click(*center(button))
        page.evaluate("sound = 'running'")
        page.wait_for_timeout(120)
        page.evaluate("() => { delete audio.state; delete audio.resume; }")
        assert page.evaluate(snapshot) == before, "Wake gesture changed progress"


def tab_key(args):
    # Safari on a Mac reaches buttons with Option and Tab, unless its settings say otherwise.
    return "Alt+Tab" if args.engine == "webkit" else "Tab"


def spaced(page):
    assert page.locator("button:visible").evaluate_all("""buttons => {
        const boxes = buttons.map(b => b.getBoundingClientRect());
        return boxes.every((a, i) => a.left >= 0 && a.top >= 0 && a.right <= innerWidth
            && a.bottom <= innerHeight && boxes.slice(i + 1).every(b =>
                a.right <= b.left || b.right <= a.left || a.bottom <= b.top || b.bottom <= a.top));
    }""")


def garage(page, args, won):
    def focused():
        return page.evaluate("document.activeElement.getAttribute('aria-label')")

    def arrow(key, name):
        page.keyboard.press(key)
        settle(page)
        assert focused() == name, (key, focused())

    def marked(racer, ride):
        assert page.locator("button[aria-pressed=true]:visible").evaluate_all(
            "buttons => buttons.map(b => b.getAttribute('aria-label'))") == [racer, ride]

    wait(page, "start")
    spaced(page)
    if won == 0:
        shot(page, args, "GarageTitle")
        assert page.evaluate("!audio")
    before = page.evaluate("chosen")
    assert before["won"] == won
    count = page.evaluate("spoken.length")
    choose(page, args, "Garage")
    wait(page, "garage")
    assert page.evaluate("start => spoken.slice(start)", count) == ["pick"]
    assert page.evaluate("voice.buffer === clips.pick")
    spaced(page)
    shot(page, args, f"Garage{won}")
    names = ["Captain", "Big Blue"] + [name for _, name in PRIZES]
    labels = [name if i < won + 2 else ("Locked ride" if i % 2 else "Locked racer")
              for i, name in enumerate(names)]
    cards = page.locator("button[id^=bay]:visible")
    assert cards.evaluate_all("bs => bs.map(b => b.getAttribute('aria-label'))") == labels[::2] + labels[1::2]
    assert cards.evaluate_all("bs => bs.filter(b => b.disabled).length") == 8 - won
    if won == 8:
        marked("Captain", "Thunder")
        choose(page, args, "Night Volt")
        choose(page, args, "Star Jet")
        marked("Night Volt", "Star Jet")
        assert page.evaluate(SAVED) == {"won": 8, "racer": "volt", "ride": "star"}
    else:
        # Tab crosses the disabled end of the first row. Neither a real tap nor
        # trying to focus a locked card and pressing Enter can select it.
        last = won // 2
        marked(names[won], names[won + 1])
        cards.nth(last).focus()
        page.keyboard.press(tab_key(args))
        assert focused() == "Big Blue"
        for i in (last + 1, last + 6):
            locked = cards.nth(i)
            assert locked.is_disabled()
            press(page, args, *center(locked))
            settle(page)
            assert page.evaluate("chosen") == before
            cards.nth(last).focus()
            locked.evaluate("b => b.focus()")
            assert focused() == names[won]
            page.keyboard.press("Enter")
            settle(page)
            assert page.evaluate("chosen") == before
        arrow("ArrowRight", "Big Blue")
        arrow("ArrowLeft", names[won])
        arrow("ArrowDown", names[won + 1])
        arrow("ArrowUp", names[won])
        if won == 2:
            only_wakes(page, "#bay0", "[state, chosen]", "Enter")
            if args.input == "drag":
                page.mouse.move(*center(cards.nth(1)))
                page.mouse.down()
                page.mouse.move(*center(cards.nth(0)), steps=4)
                page.mouse.up()
                settle(page)
                assert page.evaluate("chosen") == before
            if args.input == "keys":
                cards.nth(1).focus()
                arrow("ArrowLeft", "Captain")
                page.keyboard.press("Enter")
                settle(page)
                arrow("ArrowDown", "Big Blue")
                page.keyboard.press("Enter")
                settle(page)
            else:
                choose(page, args, "Captain")
                choose(page, args, "Big Blue")
            marked("Captain", "Big Blue")
            assert page.evaluate(SAVED) == page.evaluate("chosen") == {**collection_after(0), "won": 2}
            assert page.evaluate("voice.buffer === clips.pick")
            stop_clock(page, "garage", f"[chosen, {SAVED}]")
            marked("Captain", "Big Blue")
            choose(page, args, "Rex Rocket")
            choose(page, args, "Chomper")
            marked("Rex Rocket", "Chomper")
            assert page.evaluate(SAVED) == before
            assert page.evaluate("spoken.slice(-1)") == ["pick"]
    choose(page, args, "Home")
    wait(page, "start")


def spot(page, name):
    return page.evaluate("""name => {
        const box = canvas.getBoundingClientRect(), [x, y] = bounds[name];
        return [box.x + x * box.width / W, box.y + y * box.height / H];
    }""", name)


def drag_to(page, start, end, steps=5):
    page.mouse.move(*start)
    page.mouse.down()
    page.mouse.move(*end, steps=steps)
    page.mouse.up()
    settle(page)


def play(page, args):
    # Give this test profile one more mission when today's allowance is used up.
    wait(page, "start")
    if page.evaluate("dayFinished()"):
        page.evaluate("() => { progress.mission.allowed++; enter('start'); }")
    page.evaluate("() => { window.prizeText = {}; exits.length = spoken.length = 0; }")
    choose(page, args, "Play")
    wait(page, "scene")
    assert page.evaluate("entryClip") in ("hello", "welcomeBack")
    assert page.evaluate("Object.keys(clips).length === Object.keys(speech).length")


def solve_turn(page, args):
    # Either subject can open the day. Follow the actual plan, including multi-row words.
    while True:
        page.wait_for_function("""() => state === 'ready' ||
            (['ask', 'block', 'question', 'offer'].includes(state) && !controls.speaker.hidden)""",
            timeout=35000)
        if page.evaluate("state === 'ready'"):
            return
        if page.evaluate("currentPlan.subject === 'reading'"):
            target = page.evaluate("""() => turn.targets.find(id => turn.row
                ? turn.row[id] === spelling(turn.word)[turn.space] : choices[id] === turn.word)""")
            if args.input == "drag":
                drag_to(page, spot(page, "tire"), spot(page, target))
            elif args.input == "keys":
                page.keyboard.press({"left": "ArrowLeft", "right": "ArrowRight", "middle": "ArrowUp"}[target])
                settle(page)
                assert page.evaluate("aim") == target
                page.keyboard.press("Space")
            else:
                press(page, args, *spot(page, target))
        else:
            answer, first, here = page.evaluate("[currentPlan.answer, turn.from, position]")
            target = f"stop{answer - first + 1}"
            if args.input == "keys":
                for _ in range(answer - here):
                    page.keyboard.press("ArrowRight")
                    settle(page)
            elif args.input == "drag":
                x, y = spot(page, "driver")
                drag_to(page, (x, y), (spot(page, target)[0], y))
            else:
                press(page, args, *spot(page, target))
                settle(page)
            assert page.evaluate("position") == answer
            if args.input == "keys":
                page.keyboard.press("Space")
            else:
                choose(page, args, "Stomp")
        settle(page)
        page.wait_for_function("() => controls.speaker.hidden")


def short_launch(page, args):
    play(page, args)
    solve_turn(page, args)
    assert page.evaluate("spoken.slice(0, 2)") == ["hello", "gooStart"]
    subject = page.evaluate("turn.subject")
    page.evaluate("() => { missionLast = false; spoken.length = 0; }")
    choose(page, args, "Launch")
    wait(page, "race")
    assert page.evaluate("ordinary && (landing + brake) / shortRate > 1.8 && (landing + brake) / shortRate < 2.2")
    stop_clock(page, "race", "[turn.word, ordinary]")
    page.wait_for_function("() => clock() - start >= 1")
    shot(page, args, "Jump")
    page.wait_for_function("() => clock() - start >= 1.6")
    shot(page, args, "Landing")
    page.wait_for_function("() => state !== 'race' && !!currentPlan")
    assert page.evaluate("!crashed && landed && !talking && !spoken.includes('goo') && !chosen.won")
    assert page.evaluate("currentPlan.subject") != subject
    assert page.evaluate("controls.mainAction.hidden && controls.home.hidden")


def pumps(page, args, recover):
    wait(page, "pump")
    assert page.evaluate("turn === powerUp && turn.pumps === 0")
    ride = page.locator("#ride")
    x, y = center(ride)
    small = ride.bounding_box()["width"]
    if recover:
        for _ in range(2):
            press(page, args, x, y)
        page.wait_for_function("() => entryClip === 'two'")
        stop_clock(page, "pump", "[turn.pumps, turn.spoken]")
        for key in (None, "Space"):
            only_wakes(page, "#ride", "[state, turn.pumps, turn.spoken]", key)
        assert page.evaluate("turn.pumps === 2")
    for _ in range(7):
        if args.input == "keys":
            page.keyboard.press("Space")
        else:
            press(page, args, x, y)
    settle(page)
    assert page.evaluate("state === 'pump' && turn.pumps === 5")
    assert ride.bounding_box()["width"] > small
    page.wait_for_function("() => entryClip === 'five'")
    press(page, args, x, y)
    # A finger held across the transition must not launch on release.
    page.mouse.move(x, y)
    page.mouse.down()
    wait(page, "pull")
    page.mouse.up()
    settle(page)
    assert page.evaluate("state === 'pull' && turn.pumps === 5")
    counts = ["one", "two", "three", "four", "five"]
    if recover:
        counts.insert(2, "two")
    assert page.evaluate("spoken") == ["pump", *counts, "pull"]
    shot(page, args, "ReducedPull" if recover else "Pull")


def pull(page, args):
    x, y = center(page.locator("#ride"))
    if args.input == "drag":
        for dx, dy in [(-25, 0), (110, 0), (-60, 110), (-110, 0)]:
            page.mouse.move(x, y)
            page.mouse.down()
            page.mouse.move(x + dx, y + dy, steps=4)
            assert page.evaluate("pointer.drag.armed") == (dx == -110)
            page.mouse.up()
            settle(page)
            if dx != -110:
                assert page.evaluate("state === 'pull' && turn.pumps === 5 && !turn.back")
    elif args.input == "keys":
        page.keyboard.press("Space")
    else:
        press(page, args, x, y)
    wait(page, "race")
    assert page.evaluate("!ordinary")


def unlock(page, args, won, recover=False):
    item, name = PRIZES[won - 1]
    wait(page, "mystery")
    assert page.evaluate(SAVED) == page.evaluate("chosen") == collection_after(won)
    prompt = "whoJoins" if won % 2 else "whatRide"
    assert page.evaluate("entryClip") == prompt
    if recover:
        stop_clock(page, "mystery", f"[chosen, {SAVED}]")
    for _ in range(3):
        press(page, args, args.width / 2, args.height * 0.4)
    page.keyboard.press("Space")
    page.wait_for_function("() => prizeText.mystery")
    assert page.evaluate("prizeText.mystery") == "?"
    shot(page, args, item + "Mystery")
    wait(page, "reveal")
    if recover:
        stop_clock(page, "reveal", f"[chosen, {SAVED}]")
    page.wait_for_function("name => prizeText.reveal === name", arg=name)
    assert page.evaluate("entryClip") == item
    assert page.evaluate("prizeText.reveal") == page.locator("#status").text_content() == name
    assert page.evaluate(SAVED) == page.evaluate("chosen") == collection_after(won)
    expected = [prompt, prompt, item, item] if recover else [prompt, item]
    assert page.evaluate("spoken")[-len(expected):] == expected
    shot(page, args, item + "Reveal")


def mission(page, args, recover=False):
    if recover:
        play(page, args)
    solve_turn(page, args)
    page.evaluate("() => { missionLast = true; spoken.length = 0; }")
    choose(page, args, "Launch")
    pumps(page, args, recover)
    pull(page, args)
    if recover:
        stop_clock(page, "race", "ordinary")
    for seconds, name in [(2.47, "BigJump"), (3.18, "Smash")]:
        page.wait_for_function("s => clock() - start >= s", arg=seconds)
        shot(page, args, "Reduced" + name if recover else name)
    page.wait_for_function("() => talking")
    assert page.evaluate("!ordinary && crashed && landed && voice.buffer === clips.goo")
    assert page.evaluate("landing + 0.32 + clips.goo.duration < 6.45")
    assert page.evaluate("raceEnd >= landing + 0.32 + clips.goo.duration")
    assert page.evaluate("spoken.slice(-2)") == ["pull", "goo"]
    unlock(page, args, 2 if recover else 1, recover)
    free_smash(page, args, recover)


def after_prize(page):
    page.wait_for_function("() => state === 'smash'", timeout=20000)
    assert page.evaluate("spoken.slice(-3)") == ["gooBye", "saved", "smash"]
    assert page.evaluate("voice.buffer === clips.smash && !exits.length && dayFinished()")
    assert page.locator("button[id^=blob]:visible").count() == 8
    assert page.locator("#home").is_visible()
    assert page.locator("button:visible").count() == 9
    spaced(page)


def back_to_title(page):
    wait(page, "scene")
    assert page.evaluate("entryClip === 'allDone' && voice.buffer === clips.allDone")
    wait(page, "start")
    assert page.evaluate("exits.length === 1 && spoken.filter(s => s === 'allDone').length === 1")
    assert page.evaluate("dayFinished() && !turn")
    assert page.locator("#mainAction").get_attribute("aria-label") == "Garage"


def interrupted_sweep(page, args):
    # The second finger lands on a different, unpopped blob.
    for cause in ("second", "resize", "blur", "lostpointercapture", "pointercancel"):
        page.mouse.move(*spot(page, "blob3"))
        page.mouse.down()
        assert page.evaluate("!!pointer?.drag")
        if cause == "second":
            x, y = spot(page, "blob4")
            page.locator("#blob4").dispatch_event("pointerdown", dict(
                pointerId=801, pointerType="touch", isPrimary=False, clientX=x, clientY=y))
            page.evaluate("window.dispatchEvent(new PointerEvent('pointerup', {pointerId: 801}))")
        elif cause == "resize":
            page.set_viewport_size({"width": args.width - 20, "height": args.height})
            page.wait_for_function("() => !pointer")
        elif cause == "blur":
            page.evaluate("window.dispatchEvent(new Event('blur'))")
        else:
            page.evaluate("""cause => canvas.dispatchEvent(new PointerEvent(cause,
                {pointerId: pointer.id, bubbles: true}))""", cause)
        page.mouse.move(*spot(page, "blob4"))
        page.mouse.up()
        settle(page)
        assert page.evaluate("!pointer && turn.popped.size === 2 && controls.blob1.hidden && controls.blob2.hidden"), cause
        if cause == "resize":
            page.set_viewport_size({"width": args.width, "height": args.height})
            page.wait_for_function("() => Math.abs(H - W * innerHeight / innerWidth) < 1")


def free_smash(page, args, recover):
    after_prize(page)
    shot(page, args, "ReducedSlime" if recover else "Slime")
    if args.input == "keys":
        page.locator("#home").focus()
        page.keyboard.press(tab_key(args))
        assert page.evaluate("document.activeElement === controls.blob1")
        page.keyboard.press("Enter")
        settle(page)
        page.locator("#home").focus()
        page.keyboard.down("Space")
        page.keyboard.down("Space")
        page.keyboard.up("Space")
        settle(page)
    elif args.input == "drag":
        page.mouse.move(*spot(page, "blob1"))
        page.mouse.down()
        page.mouse.move(*spot(page, "blob2"), steps=5)
        settle(page)
        assert page.evaluate("!!pointer?.drag && turn.popped.size === 2")
        if recover:
            page.evaluate("""() => canvas.dispatchEvent(new PointerEvent('pointercancel',
                {pointerId: pointer.id, bubbles: true}))""")
            page.mouse.move(*spot(page, "blob3"))
        page.mouse.up()
        settle(page)
    else:
        for n in (1, 1, 2):
            press(page, args, *spot(page, f"blob{n}"))
        settle(page)
    assert page.evaluate("turn.popped.size === 2 && controls.blob1.hidden && controls.blob2.hidden")
    if recover:
        interrupted_sweep(page, args)
        stop_clock(page, "smash", "[...turn.popped]")
        for key in (None, "Enter", "Space"):
            only_wakes(page, "#blob3", "[state, ...turn.popped]", key)
    if args.input == "drag":
        drag_to(page, spot(page, "blob3"), spot(page, "blob4"))
        # One long move in reverse, with no intermediate pointer events.
        drag_to(page, spot(page, "blob8"), spot(page, "blob5"), steps=1)
    else:
        for n in range(3, 9):
            if args.input == "keys":
                page.keyboard.press("Space")
            else:
                choose(page, args, f"Pop slime {n}")
        settle(page)
    page.wait_for_function("() => entryClip === 'clean'")
    assert page.evaluate("turn.popped.size === 8 && voice.buffer === clips.clean && !exits.length")
    assert page.locator("#home").is_visible() and page.locator("button:visible").count() == 1
    assert page.evaluate("spoken.filter(s => s === 'clean').length") == 1
    if recover:
        assert page.evaluate("quiet && !turn.bursts.size")
        stop_clock(page, "smash", "[...turn.popped]")
        choose(page, args, "Home")
    else:
        page.wait_for_function("() => clock() - start >= 0.6")
        shot(page, args, "Clean")
    back_to_title(page)
    assert page.evaluate("exits[0].clip") == "clean"
    if not recover:
        assert page.evaluate("exits[0].elapsed >= exits[0].duration")


def remaining_prizes(page, args):
    # The first two prizes came from real launches. Drive just the later finishes.
    for won in range(3, 9):
        play(page, args)
        page.evaluate("missionDone()")
        unlock(page, args, won)
        if won == 3:
            open_offline(page, args, reload=True)  # Reload in the middle of the name.
            assert page.evaluate(SAVED) == page.evaluate("chosen") == collection_after(won)
        elif won == 8:
            after_prize(page)
            # The last pop and two house presses are waiting on the same audio tick.
            page.evaluate("""() => {
                for (const id of blobs) controls[id].click();
                controls.home.click();
                controls.home.click();
            }""")
            back_to_title(page)
            assert page.evaluate("spoken.slice(-2)") == ["clean", "allDone"]
        else:
            choose(page, args, "Home")
            wait(page, "start")
        assert page.evaluate("dayFinished()")
    play(page, args)
    assert page.evaluate("""async () => {
        const done = missionFinished;
        let calls = 0;
        missionFinished = () => { calls++; done(); };
        await missionDone();
        return calls === 1 && state === 'scene' && entryClip === 'gooBye';
    }""")
    after_prize(page)
    choose(page, args, "Home")
    back_to_title(page)
    assert page.evaluate("exits[0].clip === 'smash' && !spoken.includes('clean')")
    assert page.evaluate(SAVED) == page.evaluate("chosen") == collection_after(8)
    assert page.evaluate("chooseItem('hero') && !chooseItem('hero') && !chooseItem('unknown')")
    page.evaluate("saving")
    changed = {**collection_after(8), "racer": "hero"}
    assert page.evaluate(SAVED) == changed
    open_offline(page, args, SECOND)
    assert page.evaluate(SAVED) == page.evaluate("chosen") == changed


def damaged_storage(page):
    def read(raw):
        return page.evaluate("""raw => {
            try { return crewFrom(JSON.parse(raw)); } catch { return crewFrom(null); }
        }""", raw)

    for raw in ['{', 'null', '[]', '"text"', '{"won":"8"}', '{"won":-1,"racer":"rex"}']:
        assert read(raw) == collection_after(0)
    assert read('{"won":2.1,"racer":"nova","ride":"dino"}') == {**collection_after(2), "racer": "hero"}
    assert read('{"won":2.9,"racer":"nova","ride":"dino"}') == collection_after(3)
    assert read('{"won":3,"racer":"nova","ride":"unknown"}') == {**collection_after(3), "ride": "truck"}
    assert read('{"won":1e100,"racer":"volt","ride":"thunder"}') == collection_after(8)
    assert read('{"won":8,"racer":"truck","ride":"hero"}') == {**collection_after(0), "won": 8}
    assert read('{}') == collection_after(0)


def blocked_storage(context, args):
    for fault in ("property", "getItem", "setItem"):
        page = context.new_page()
        page.add_init_script("""(() => {
            const denied = () => { throw Error('Storage unavailable'); };
            const fault = 'FAULT';
            if (fault === 'setItem') Storage.prototype.getItem = () => null;
            if (fault === 'property') Object.defineProperty(window, 'localStorage', {get: denied});
            else Storage.prototype[fault] = denied;
        })()""".replace("FAULT", fault))
        open_offline(page, args)
        for won in (1, 2):
            play(page, args)
            page.evaluate("missionDone()")
            wait(page, "mystery")
            assert page.evaluate("chosen") == collection_after(won)
            choose(page, args, "Home")
            wait(page, "start")
        page.close()


def run(engine, args, folder):
    with ZipFile(PACKAGE) as package:
        assert package.read("Showdown.html") == (ROOT / "Showdown.html").read_bytes()
    second = folder / "CrewTest.zip"
    second_edition(second)
    profile = folder / "profile"
    options = dict(executable_path=args.executable, viewport={"width": args.width, "height": args.height},
                   has_touch=not args.desktop, is_mobile=not args.desktop)
    errors = []
    setup = engine.launch_persistent_context(profile, **options)
    try:
        restrict_requests(setup, errors, setup=True)
        install(setup.pages[0], PACKAGE, ADDRESS)
        install(setup.pages[0], second, SECOND)
        setup.set_offline(True)
    finally:
        setup.close()
    assert not errors, errors

    # Cold launch with both installers gone.
    context = engine.launch_persistent_context(profile, **options, proxy={"server": "http://127.0.0.1:1"},
                                               offline=args.engine == "chromium")
    try:
        restrict_requests(context, errors)
        context.set_default_timeout(15000)
        context.on("console", lambda msg: errors.append(msg.text[:140]) if msg.type in ("error", "warning") else None)
        context.on("weberror", lambda event: errors.append(str(event.error)))
        page = context.pages[0]
        open_offline(page, args)
        garage(page, args, 0)
        short_launch(page, args)
        mission(page, args)
        print("PASS. Short launch, next turn, showdown, unlock, smash and return to title.", flush=True)
        page.emulate_media(reduced_motion="reduce")
        open_offline(page, args, reload=True)
        assert page.evaluate("quiet && chosen.won === 1 && dayFinished()")
        mission(page, args, recover=True)
        garage(page, args, 2)
        remaining_prizes(page, args)
        print("PASS. Recovery, eight unlocks, ninth finish, offline reload and second edition.", flush=True)
        garage(page, args, 8)
        print("PASS. Garage choices, locked cards, keyboard navigation and sound recovery.", flush=True)
        damaged_storage(page)
        blocked_storage(context, args)
        # The title needs no clock, so one tap after the sound stopped both wakes it and opens the garage.
        page.evaluate("() => audio.suspend()")
        page.wait_for_function("() => audio.state === 'suspended'")
        choose(page, args, "Garage")
        wait(page, "garage")
        page.wait_for_function("() => audio.state === 'running' && !onResume")
    finally:
        context.close()
    assert not errors, errors
    print("PASS. Damaged saves, blocked storage and no outside requests.")


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--engine", choices=["webkit", "chromium"], default="webkit")
    parser.add_argument("--executable")
    parser.add_argument("--desktop", action="store_true")
    parser.add_argument("--width", type=int, default=1180)
    parser.add_argument("--height", type=int, default=820)
    parser.add_argument("--input", choices=["tap", "drag", "keys"], default="tap")
    parser.add_argument("--screens", type=Path)
    args = parser.parse_args()
    from playwright.sync_api import sync_playwright

    with TemporaryDirectory(prefix="garage-crew-") as folder, sync_playwright() as pw:
        run(getattr(pw, args.engine), args, Path(folder))


if __name__ == "__main__":
    main()
