"""Optional local acceptance test. Run build.py first. Requires Python Playwright."""

import argparse
import socket
import subprocess
import sys
import time
from itertools import combinations, permutations
from tempfile import TemporaryDirectory
from zipfile import ZipFile
from pathlib import Path
from playwright.sync_api import sync_playwright

from edition import EDITION

parser = argparse.ArgumentParser()
parser.add_argument("--engine", choices=["webkit", "chromium"], default="webkit")
parser.add_argument("--executable")
parser.add_argument("--url", default=Path(__file__).with_name("Showdown.html").resolve().as_uri())
parser.add_argument("--screens", type=Path)
parser.add_argument(
    "--installed", action="store_true", help="Install the ZIP and exercise the saved Safari URL"
)
parser.add_argument("--input", choices=["tap", "drag", "keys"], default="tap",
                    help="How to answer on the two-miss paths and build words")
parser.add_argument("--desktop", action="store_true")
parser.add_argument("--width", type=int, default=1180)
parser.add_argument("--height", type=int, default=820)
parser.add_argument("--math", action="store_true", help="Start the rotation with Count")
parser.add_argument(
    "--recovery", action="store_true", help="Exercise stopped sound and failed loading instead"
)
args = parser.parse_args()

PRIZES = [("rex", "Rex Rocket"), ("dino", "Chomper"), ("nova", "Nova Star"),
          ("star", "Star Jet"), ("cinder", "Cinder"), ("lavat", "Lava Crusher"),
          ("volt", "Night Volt"), ("thunder", "Thunder")]


def collection_after(won):
    result = {"won": won, "racer": "hero", "ride": "truck"}
    for i, (item, _) in enumerate(PRIZES[:won]):
        result["ride" if i % 2 else "racer"] = item
    return result


# Exercise the shared reward without adding an activity to the packaged game.
ADD_MATH_TURN = """() => {
    window.standIn = {
        subject: 'math', begin() { ready(); }, controls() {}, draw() { race(0); },
        still() { return false; }, advance() {}, activate() {}, keys() {}, drag() {},
    };
    turns.math.push(standIn);
}"""


def test_game(page, url, installed=False):
    errors = []
    requests = []
    page.on("pageerror", lambda error: errors.append(str(error)))
    page.on(
        "console",
        lambda msg: errors.append(msg.text[:140]) if msg.type in ["warning", "error"] else None,
    )
    page.on("request", lambda req: requests.append(req.url[:140]))
    # What the player can see: every numeral and dot painted on the canvas, in page coordinates.
    page.add_init_script("""
        window.painted = [];
        const spot = (ctx, x, y) => {
            const p = ctx.getTransform().transformPoint(new DOMPoint(x, y));
            const box = ctx.canvas.getBoundingClientRect();
            return [box.x + p.x * box.width / ctx.canvas.width, box.y + p.y * box.height / ctx.canvas.height];
        };
        const fill = CanvasRenderingContext2D.prototype.fillText;
        CanvasRenderingContext2D.prototype.fillText = function(text, x, y) {
            painted.push({text: String(text), at: spot(this, x, y), alpha: this.globalAlpha});
            return fill.apply(this, arguments);
        };
        // Filled circles count only once they are really filled.
        let circle = null;
        const {ellipse, beginPath} = CanvasRenderingContext2D.prototype;
        const fillPath = CanvasRenderingContext2D.prototype.fill;
        CanvasRenderingContext2D.prototype.beginPath = function() {
            circle = null;
            return beginPath.apply(this, arguments);
        };
        CanvasRenderingContext2D.prototype.ellipse = function(x, y) {
            circle = spot(this, x, y);
            return ellipse.apply(this, arguments);
        };
        CanvasRenderingContext2D.prototype.fill = function() {
            if (circle) painted.push({dot: this.fillStyle, at: circle});
            return fillPath.apply(this, arguments);
        };
    """)
    page.emulate_media(reduced_motion="reduce" if args.math else "no-preference")
    response = page.goto(url)
    if installed:
        assert response.from_service_worker
        assert response.headers["x-garage-source"] == "installed"
        assert response.body() == game.read_bytes()
    page.context.set_offline(True)
    assert page.evaluate("!navigator.onLine")
    # Collect actual Web Audio source starts. Effects have no matching speech buffer.
    page.evaluate("""() => {
        const startSource = AudioBufferSourceNode.prototype.start;
        window.spoken = [];
        window.activityName = () => turn === sun ? 'sun' : turn === run ? 'run'
            : turn.targets === blocks ? 'build-' + turn.word
            : turn === turns.math[0] ? 'counting' : turn === window.standIn ? 'stand-in' : 'unknown';
        const space = letterSpace, block = letterBlock;
        window.highlights = [];
        window.wobbles = [];
        letterSpace = function(x, y, letter, current, lit) {
            if (state === 'blend' && lit && highlights.at(-1) !== letter) highlights.push(letter);
            const box = canvas.getBoundingClientRect();
            painted.push({slot: letter, current, lit, x: box.x + (x-59)*box.width/W,
                y: box.y + (y-59)*box.height/H, width: 118*box.width/W, height: 118*box.height/H});
            return space(...arguments);
        };
        letterBlock = function(id, letter, lit, wobble) {
            if (wobble && wobbles.at(-1) !== id) wobbles.push(id);
            painted.push({block: id, letter, lit, wobble});
            return block(...arguments);
        };
        const drawSprite = sprite;
        sprite = function(name, x, y, width, ...args) {
            if (['wheel', 'truck', 'bot', 'sun', 'run'].includes(name)) {
                const box = canvas.getBoundingClientRect();
                painted.push({sprite: name, x: box.x + (x-width/2)*box.width/W,
                    y: box.y + (y-width*art[name].height/art[name].width/2)*box.height/H,
                    width: width*box.width/W,
                    height: width*art[name].height/art[name].width*box.height/H});
            }
            return drawSprite(name, x, y, width, ...args);
        };
        const drawWord = word;
        word = function(text, ...args) {
            if (state === 'end') painted.push({finish: text});
            if (text === 'STOMP') painted.push({action: text});
            return drawWord(text, ...args);
        };
        AudioBufferSourceNode.prototype.start = function(...args) {
            const key = Object.keys(clips).find(k => clips[k] === this.buffer);
            if (key) window.spoken.push(key);
            // enter() updates start only after starting the new clip.
            if (key === 'bulb' && turn.targets === blocks) window.offerDelay = clock() - start;
            return startSource.apply(this,args);
        }
    }""")
    page.set_default_timeout(12000)
    current = None
    finished = []
    automatic = False
    turn_count = 0
    expected = []

    def expect(*clips):
        expected.extend(clips)
        assert page.evaluate("spoken") == expected

    def wait(state):
        page.wait_for_function("expected => state === expected", arg=state)
        if state != "start":
            assert page.evaluate("activityName()") == current, f"Turn changed at {state}"
        print("Reached", state, flush=True)

    def settle():
        page.wait_for_function("() => !pending.length")

    def choose(label):
        control = page.get_by_role("button", name=label, exact=True)
        assert control.is_enabled()
        (control.click if args.desktop else control.tap)()
        settle()

    def shot(name):
        if args.screens:
            page.screenshot(path=args.screens / (name + ".png"))

    def repaint():
        return page.evaluate("""() => new Promise(done => {
            requestAnimationFrame(() => {
                painted.length = 0;
                lastStill = '';
                requestAnimationFrame(() => requestAnimationFrame(() => done([...painted])));
            });
        })""")

    def center(box):
        return box["x"] + box["width"]/2, box["y"] + box["height"]/2

    def layout(sprite, ids, drawn, extra=None):
        boxes = {name: page.locator("#" + name).bounding_box() for name in ids}
        boxes[sprite] = next(p for p in drawn if p.get("sprite") == sprite)
        if extra:
            boxes.update(extra)
        for name, box in boxes.items():
            assert box and 0 <= box["x"] < box["x"] + box["width"] <= args.width, name
            assert 0 <= box["y"] < box["y"] + box["height"] <= args.height, name
        for a, b in combinations(boxes, 2):
            u, v = boxes[a], boxes[b]
            assert (u["x"] + u["width"] < v["x"] or v["x"] + v["width"] < u["x"]
                    or u["y"] + u["height"] < v["y"] or v["y"] + v["height"] < u["y"]), (a, b)
        return boxes

    def sprite_center(name):
        return center(next(p for p in repaint() if p.get("sprite") == name))

    def interrupted_drags(sprite):
        # Use real pointer capture. Inject interruptions Playwright can't generate with mouse.up().
        snapshot = "[state, spoken.length, retry, mistakes, position, turn.space, turn.misses, turn.row]"
        before = page.evaluate(snapshot)
        building = current.startswith("build-")
        x, y = sprite_center(sprite)
        cases = ["short", "pointercancel", "second", "blur", "resize"]
        if sprite == "wheel":
            cases.extend(["left", "right", "up", "down"])
        for case in cases:
            page.mouse.move(x, y)
            page.mouse.down()
            assert page.evaluate("!!pointer?.drag")
            if case == "short":
                page.mouse.move(x+3, y-4)
            elif case in ("up", "down"):
                page.mouse.move(x if building else x + 4, y + (-90 if case == "up" else 60))
                if building:
                    assert page.evaluate("!!pull && aim === 'middle'"), case
                    page.mouse.move(x, y)
                else:
                    # A vertical drag points at neither picture, so releasing it throws nothing.
                    assert page.evaluate("!!pull && !aim"), case
            elif case in ("left", "right"):
                dx = -150 if case == "left" else 150
                for drift in (15, 30):
                    page.mouse.move(x + dx, y + drift)
                    assert page.evaluate("aim") == case, (dx, drift)
                page.mouse.move(x, y)  # Release at the sling without throwing.
            else:
                page.mouse.move(x+160, y-85)
                settle()
                assert page.evaluate("aim === 'right'" if sprite == "wheel" else "position === 2")
                if case == "second":
                    page.evaluate("""() => {
                        const target = controls.left.hidden ? controls.stomp : controls.right;
                        const opts = {pointerId: 801, isPrimary: false, pointerType: 'touch', bubbles: true};
                        for (const type of ['pointerdown', 'pointerup'])
                            target.dispatchEvent(new PointerEvent(type, opts));
                        target.dispatchEvent(new MouseEvent('click', {bubbles: true, detail: 1}));
                    }""")
                elif case == "pointercancel":
                    page.evaluate("""canvas.dispatchEvent(new PointerEvent('pointercancel',
                        {pointerId: pointer.id, bubbles: true}))""")
                elif case == "resize":
                    page.set_viewport_size({"width": args.width - 20, "height": args.height})
                    page.wait_for_function("() => !pointer")
                else:
                    page.evaluate("window.dispatchEvent(new Event('blur'))")
            page.mouse.up()
            if case == "resize":
                page.set_viewport_size({"width": args.width, "height": args.height})
                repaint()
            settle()
            assert page.evaluate("!pointer && !pull && !aim")
            assert page.evaluate(snapshot) == before, case

    def throw(label, method, pull_back=False):
        button = page.get_by_role("button", name=label, exact=True)
        side = button.get_attribute("id")
        before = page.evaluate("spoken.length")
        if method == "drag":
            x, y = sprite_center("wheel")
            tx, ty = center(button.bounding_box())
            page.mouse.move(x, y)
            page.mouse.down()
            if pull_back:
                page.mouse.move(x - (tx-x)*0.32, y+65, steps=5)
            else:
                page.mouse.move(tx, ty, steps=5)
            assert page.evaluate("aim") == side
            dots = [p["at"] for p in repaint() if p.get("dot") == "#fff896"]
            assert len(dots) >= 6
            box = button.bounding_box()
            assert all(abs(px-tx) > box["width"]/2 or abs(py-ty) > box["height"]/2 for px, py in dots)
            page.mouse.up()
            settle()
        elif method == "keys":
            page.locator("#speaker").focus()
            page.keyboard.press({"left": "ArrowLeft", "middle": "ArrowUp", "right": "ArrowRight"}[side])
            settle()
            assert page.evaluate("aim") == side
            if pull_back:
                page.locator("#speaker").focus()
            elif page.evaluate("state !== 'guide'"):
                # Moving focus alone must not override the arrow selection.
                page.locator("#right" if side == "left" else "#left").focus()
            page.keyboard.press("Space")
            settle()
        elif method == "enter":
            button.focus()
            page.keyboard.press("Enter")
            settle()
        else:
            choose(label)
        if args.math and current.startswith("build-"):
            assert page.evaluate("n => ['placing', 'miss'].includes(state) && "
                                 "spoken.length === n + Number(state === 'miss')", before)
        elif args.math:
            assert page.evaluate("state !== 'throwing' && spoken.length") == before + 1
        else:
            assert page.evaluate("state === 'throwing' && spoken.length") == before
            assert page.evaluate("!document.querySelector('button:not([hidden])')")
            page.keyboard.press("ArrowRight")
            page.keyboard.press("Space")

    def start_turn(name, button="Next"):
        nonlocal current, automatic, turn_count
        current = name
        turn_count = turn_count + 1 if button == "Next" else 1
        if automatic:
            assert button == "Next"
            automatic = False
        else:
            choose(button)
        if name == "counting":
            wait("arriving")
            assert page.evaluate("voice.buffer === clips.join")
        elif name == "stand-in":
            wait("ready")
        elif name.startswith("build-"):
            wait("build")
            assert not page.locator("button:visible").count()
            wait("nameWord")
            wait("block")
            expect("build", name.split("-")[1], "first")
        else:
            wait("intro" if name == "sun" else "bridge")
            assert page.evaluate("!document.querySelector('button:not([hidden])')")
            if name == "run":
                assert page.evaluate("voice.buffer===clips.bridge")
                page.wait_for_timeout(1940)
                shot("Robot")
            wait("ask")
            assert page.evaluate("!retry && !guideAfterModel")
            for label in [name, "sock" if name == "sun" else "rest"]:
                assert page.get_by_role("button", name=label, exact=True).is_enabled()
            assert page.evaluate("voice.buffer===clips.ask" if name == "sun" else "voice.buffer===clips.yourTurn")
            layout("wheel", ["left", "right", "speaker", "clue"], repaint())
            shot(name + "Question")

    def power_up():
        page.wait_for_function("state === 'pump' && turn === powerUp")
        x, y = center(page.locator("#ride").bounding_box())
        press = page.mouse.click if args.desktop else page.touchscreen.tap
        for _ in range(7):
            if args.input == "keys":
                page.keyboard.press("Space")
            else:
                press(x, y)
        settle()
        assert page.evaluate("turn.pumps === 5 && state === 'pump'")
        page.wait_for_function("entryClip === 'five'")
        press(x, y)
        settle()
        page.wait_for_function("state === 'pull'")
        expect("pump", "one", "two", "three", "four", "five", "pull")
        shot(current + "Pull")
        if args.input == "drag":
            for dx in (-25, -110):
                page.mouse.move(x, y)
                page.mouse.down()
                page.mouse.move(x + dx, y, steps=4)
                assert page.evaluate("pointer.drag.armed") == (dx == -110)
                page.mouse.up()
                settle()
                if dx == -25:
                    assert page.evaluate("state === 'pull' && turn.pumps === 5")
        elif args.input == "keys":
            page.keyboard.press("Space")
        else:
            press(x, y)

    def stunt():
        nonlocal automatic
        automatic = turn_count % 4 == 0
        assert page.evaluate("missionLast") == automatic
        choose("Launch")
        if automatic:
            power_up()
        wait("race")
        assert page.evaluate("ordinary") != automatic
        moments = [(2.47, "Jump"), (3.18, "Smash")] if automatic else [(1, "Jump"), (1.6, "Landing")]
        for seconds, name in moments:
            page.wait_for_function("s => clock()-start >= s", arg=seconds)
            shot(current + name)
        finished.append(page.evaluate("activityName()"))
        if automatic:
            page.wait_for_function("talking")
            assert page.evaluate("crashed && landed && talking && spoken.at(-1) === 'goo'")
            expect("goo")
            won = len(finished) // 4
            item, name = PRIZES[won - 1]
            page.wait_for_function("state === 'mystery'")
            assert page.evaluate("chosen") == collection_after(won)
            expect("whoJoins" if won % 2 else "whatRide")
            assert {p["text"] for p in repaint() if "text" in p} == {"?"}
            shot(item + "Mystery")
            page.wait_for_function("state === 'reveal'")
            expect(item)
            assert {p["text"] for p in repaint() if "text" in p} == {name}
            shot(item + "Reveal")
            return  # The stand-in starts the next turn after the name.
        wait("end")
        assert page.evaluate("!crashed && landed && !talking")
        expect()
        labels = page.locator("button:visible").evaluate_all("els => els.map(el => el.getAttribute('aria-label'))")
        assert sorted(labels) == ["Home", "Next"], labels
        assert {p["finish"] for p in repaint() if "finish" in p} == {"NEXT"}
        shot(current + "Finish")
        print("Completed", current, flush=True)

    def reward(word, method="tap"):
        throw(word, method)
        wait("open")
        page.wait_for_timeout(1660)
        shot(word + "Open")
        wait("ready")
        page.wait_for_timeout(600)
        assert page.evaluate("state==='ready'"), "Launched without player action"
        shot(word + "Launch")
        expect("success")
        stunt()

    def replay(prompt, after="ask"):
        before = page.evaluate("spoken.length")
        choose("Hear the directions again")
        if after != "guide":
            wait("repeating")
        assert page.evaluate("spoken")[before:] == [prompt]
        wait(after)
        assert page.evaluate("spoken")[before:] == [prompt]

    def model(word, choice, guided=False, method="tap"):
        before = page.evaluate("spoken.length")
        if choice == "Help me blend":
            choose(choice)
        else:
            throw(choice, method, pull_back=guided)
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
            wrong = page.get_by_role("button", name=other)
            assert wrong.is_disabled()
            x, y = sprite_center("wheel")
            page.mouse.move(x, y)
            page.mouse.down()
            page.mouse.move(*center(wrong.bounding_box()))
            assert page.evaluate("!aim")
            page.mouse.up()
            settle()
            assert page.evaluate("state === 'guide' && !pull")

    def build_word(word):
        sets = ["nsr", "rus", "sun"] if word == "sun" else ["nrs", "usr", "sun"]
        slow = "slow" if word == "sun" else "slowRun"
        ids = ["left", "middle", "right"]
        start_turn("build-" + word)
        page.evaluate("highlights.length = 0")
        # Each Read start tries all three paths, at different positions in the two words.
        misses = [2, 0, 1] if word == "sun" else [1, 2, 0]
        if args.math:
            misses = [0, 0, 0]

        def check_row(attempts):
            assert page.evaluate("[turn.space, turn.row, turn.misses, positions]") == [i, row, attempts, order]
            drawn = repaint()
            assert {p["block"]: p["letter"] for p in drawn if "block" in p} == row
            assert {p["block"] for p in drawn if p.get("block") and p["lit"]} == (
                {correct} if attempts == 2 else set())
            for side, letter in row.items():
                button = page.get_by_role("button", name=letter, exact=True)
                assert button.get_attribute("id") == side
                assert button.is_disabled() == (attempts == 2 and side != correct)
            spaces = [p for p in drawn if "slot" in p][:3]
            assert [p["slot"] for p in spaces] == list(word[:i]) + [""] * (3-i)
            assert [p["current"] for p in spaces] == [j == i for j in range(3)]
            assert not any(p["lit"] for p in spaces)
            extra = {name: next(p for p in drawn if p.get("sprite") == name) for name in ("bot", word)}
            extra.update({f"space{j}": p for j, p in enumerate(spaces)})
            boxes = layout("wheel", [*ids, "speaker", "clue"], drawn, extra)
            assert center(boxes["left"])[0] < center(boxes["middle"])[0] < center(boxes["right"])[0]
            assert all(center(boxes[side])[1] < center(boxes["wheel"])[1] for side in ids)

        order = page.evaluate("positions")
        for i, prompt in enumerate(["first", "next", "last"]):
            if i:
                wait("block")
                expect(prompt)
            row = page.evaluate("turn.row")
            assert sorted(row.values()) == sorted(sets[i])
            assert list(row.values()).count(word[i]) == 1
            correct = next(side for side in ids if row[side] == word[i])
            wrong = [letter for letter in row.values() if letter != word[i]]
            check_row(0)
            shot(current + prompt)
            if not args.math and word == "sun" and i == 0:
                if args.input == "drag":
                    interrupted_drags("wheel")
                if args.input == "tap":
                    page.wait_for_function("() => state === 'offer'", timeout=30000)
                    assert page.evaluate("offerDelay >= Math.max(8, clips.first.duration + 5)")
                    expect("bulb")
                if args.input == "keys":
                    for key, side in [("ArrowLeft", "left"), ("ArrowRight", "middle"),
                                      ("ArrowRight", "right"), ("ArrowLeft", "middle")]:
                        page.keyboard.press(key)
                        settle()
                        assert page.evaluate("aim") == side
                choose("Stretch the word")
                wait("stretch")
                wait("retry")
                expect(slow)
                check_row(0)

            for attempt in range(misses[i]):
                page.evaluate("wobbles.length = 0")
                throw(wrong[attempt], args.input, pull_back=bool(attempt))
                wait("miss")
                assert not page.locator("button:visible").count()
                assert page.evaluate("[turn.space, turn.row, turn.misses, positions]") == [i, row, attempt+1, order]
                wait("guide" if attempt else "retry")
                if attempt:
                    expect(slow, "bright")
                else:
                    expect(slow)
                assert page.evaluate("wobbles") == [next(k for k in ids if row[k] == wrong[attempt])]
                check_row(attempt + 1)
                if attempt:
                    shot(current + "Guide")
                    x, y = sprite_center("wheel")
                    page.mouse.move(x, y)
                    page.mouse.down()
                    page.mouse.move(*center(page.get_by_role("button", name=wrong[0], exact=True).bounding_box()))
                    assert page.evaluate("!aim")
                    page.mouse.up()
                    settle()
                    wait("guide")
                elif misses[i] == 2:
                    choose("Stretch the word")
                    wait("retry")
                    expect(slow)
                    check_row(1)

            if not args.math and (word == "sun" or misses[i] == 2):
                choose("Hear the directions again")
                wait("repeatQuestion")
                wait("repeatWord")
                wait("guide" if misses[i] == 2 else "retry")
                expect(prompt, word)
                check_row(misses[i])
            throw(word[i], args.input, pull_back=i == 1)
            wait("placing")
            assert not page.locator("button:visible").count()
        wait("blend")
        shot(current + "Blend")
        wait("natural")
        assert page.evaluate("highlights") == list(word)
        wait("built")
        spaces = [p for p in repaint() if "slot" in p][:3]
        assert [p["slot"] for p in spaces if p["lit"]] == list(word)
        wait("ready")
        expect(slow, word, "built")
        assert page.evaluate("turn.space === 3 && !controls.mainAction.hidden")
        supported = any(misses)
        assert page.evaluate("turn.result") == {
            "first": not supported, "help": supported, "guided": 2 in misses, "modeled": False}
        stunt()

    def check_count_round(guided=False):
        def check_road():
            drawn = repaint()
            ids = [f"stop{n}" for n in range(1, 8)]
            boxes = layout("truck", [*ids, "stomp", "speaker", "clue"], drawn)
            assert any(p.get("action") == "STOMP" for p in drawn)
            for a, b in zip(ids, ids[1:]):
                assert boxes[a]["x"] + boxes[a]["width"] < boxes[b]["x"]
            assert abs(center(boxes["truck"])[0] - center(boxes["stop1"])[0]) < 2
            for n, name in enumerate(ids, 1):
                x, y = center(boxes[name])
                marks = [p for p in drawn if p.get("text") == str(n)]
                assert marks, f"{n} is not visible"
                for p in marks:
                    assert p["alpha"] == 1 and abs(p["at"][0] - x) < 2 and abs(p["at"][1] - y) < 2, p
                assert page.get_by_role("button", name=str(n), exact=True).is_enabled()

        def drive_to(n, method):
            before = page.evaluate("[state, mistakes, spoken.length]")
            stop = page.locator(f"#stop{n}")
            tx, _ = center(stop.bounding_box())
            if method == "keys":
                page.locator("#stop1").focus()
                diff = n - page.evaluate("position")
                for _ in range(abs(diff)):
                    page.keyboard.press("ArrowRight" if diff > 0 else "ArrowLeft")
                settle()
            elif method == "drag":
                x, y = sprite_center("truck")
                page.mouse.move(x, y)
                page.mouse.down()
                page.mouse.move(tx, y, steps=12)
                page.mouse.up()
                settle()
            else:
                choose(str(n))
            assert page.evaluate("[state, mistakes, spoken.length]") == before
            assert page.evaluate("position") == n and stop.get_attribute("aria-pressed") == "true"
            assert abs(sprite_center("truck")[0] - tx) < 2

        def answer(n):
            method = args.input if guided else "tap"
            drive_to(n, method)
            assert page.locator("#stomp").is_enabled()
            if method == "keys":
                page.locator("#speaker").focus()
                page.keyboard.press("Space")
                settle()
            else:
                choose("Stomp")

        def check_equation():
            drawn = repaint()
            row = sorted({(p["at"][0], p["text"]) for p in drawn if p.get("text", "") in list("325+=")})
            assert [text for _, text in row] == list("3+2=5"), row
            blue, gold = page.evaluate("[blueDot, goldDot]")
            frame = [p for p in drawn if p.get("dot") in (blue, gold)]
            for p in [*frame, *(p for p in drawn if "text" in p)]:
                x, y = p["at"]
                assert 0 < x < args.width and 0 < y < args.height, "Drawn off the screen"
            spots = {(round(p["at"][0]), round(p["at"][1]), p["dot"]) for p in frame}
            # Three blue and two gold on the trucks, then 3, 2 and 3 + 2 under the numbers.
            assert sorted(color for *_, color in spots) == sorted([blue] * 9 + [gold] * 6), spots

        def count_trucks(help_first=False):
            assert page.evaluate("marked.size === 0 && mistakes === 0 && !pointNext && !offered && modelIndex === -1")
            assert page.evaluate("position === 1")
            assert not page.locator("button:visible").count()
            shot("Arriving")
            wait("counting")
            assert page.evaluate("voice.buffer === clips.touch")
            if help_first:
                # The idle offer follows the audio clock, which can lag wall time on a busy runner.
                page.wait_for_function("() => clock() - start >= 8 || offered", timeout=30000)
                page.wait_for_function("() => spoken.at(-1) === 'bulb'")
                assert page.evaluate("state === 'counting' && marked.size === 0")
                choose("Help me count")
                assert page.evaluate("pointNext && !marked.size && spoken.at(-1) === 'light'")
                shot("CountHint")
            choose("Hear the directions again")
            assert page.evaluate("spoken.at(-1) === 'touch' && !marked.size")
            truck = page.locator("#truck4")
            box = truck.bounding_box()
            choose("Truck 4")
            assert truck.is_disabled()
            # Actual pointer/touch events at the same position, even after disable.
            press = page.mouse.click if args.desktop else page.touchscreen.tap
            for _ in range(3):
                press(box["x"] + box["width"]/2, box["y"] + box["height"]/2)
            assert page.evaluate("marked.size === 1 && marked.has('truck4')")
            for n in [2, 5, 1]:
                choose("Truck " + str(n))
            assert page.evaluate("marked.size === 4 && state === 'counting' && controls.stop5.hidden && controls.stomp.hidden")
            shot("FourMarks")
            choose("Truck 3")
            wait("total")
            assert page.evaluate("marked.size === 5 && spoken.at(-1) === 'howMany'")
            shot("Total")
            check_road()
            if help_first:
                interrupted_drags("truck")
                drive_to(7, "drag")  # Cross 5 without submitting.
                for n in range(7, 0, -1):
                    drive_to(n, "tap")
                assert page.evaluate("state === 'total' && !mistakes && position === 1")

        def count_again(label, guided=False):
            before = page.evaluate("spoken.length")
            if label == "Help me count":
                choose(label)
            else:
                answer(int(label))
            wait("recount")
            assert not page.locator("button:visible").count()
            wait("modelCount")
            shot("OneAtATime")
            wait("showFive" if guided else "tryAgain")
            assert page.evaluate("spoken")[before:] == [
                "recount", "one", "two", "three", "four", "five",
                "pickFive" if guided else "howMany",
            ]
            choose("Hear the directions again")
            assert page.evaluate("spoken")[before+7:] == ["howMany"]
            assert page.locator("#stomp").is_disabled() == guided
            if guided:
                for n in [1, 2, 3, 4, 6, 7]:
                    drive_to(n, args.input)
                    assert page.locator("#stomp").is_disabled()
                    page.keyboard.press("Space")
                    settle()
                    assert page.evaluate("state === 'showFive' && mistakes === 2")
                drive_to(2, args.input)
            shot("Guided" if guided else "Retry")

        def win():
            before = page.evaluate("spoken.length")
            answer(5)
            wait("firstGroup")
            wait("secondGroup")
            wait("allTrucks")
            wait("ready")
            page.wait_for_timeout(650)
            assert page.evaluate("state === 'ready' && marked.size === 5")
            assert page.locator("#status").text_content() == "3 + 2 = 5"
            check_equation()
            assert page.evaluate("spoken")[before:] == ["firstGroup", "secondGroup", "allTrucks"]
            shot("Equation")
            expect("firstGroup", "secondGroup", "allTrucks")
            stunt()

        count_trucks(help_first=guided)
        if guided:
            expect("join", "touch", "bulb", "light", "touch", "howMany")
            recount = ["recount", "one", "two", "three", "four", "five"]
            count_again("Help me count")
            assert page.evaluate("mistakes === 0")
            count_again("3")
            assert page.evaluate("mistakes === 1")
            count_again("Help me count")
            assert page.evaluate("mistakes === 1")
            count_again("2", guided=True)
            assert page.evaluate("mistakes === 2")
            # Each demonstration ends with the question and a neutral speaker replay.
            retry_clips = recount + ["howMany", "howMany"]
            expect(*(retry_clips * 3), *recount, "pickFive", "howMany")
        else:
            expect("join", "touch", "touch", "howMany")
        win()

    wait("start")
    shot("Start")
    # Exercise all six shuffle outcomes deterministically, including all three answer positions.
    for letters in ("nsr", "rus", "sun", "nrs", "usr"):
        rows = page.evaluate("""letters => {
            const random = Math.random;
            const results = [];
            try {
                for (const a of [0.1, 0.5, 0.9]) for (const b of [0.1, 0.9]) {
                    const samples = [a, b];
                    Math.random = () => samples.shift();
                    const {left, middle, right} = shuffledBlocks(letters);
                    results.push(left + middle + right);
                }
            } finally { Math.random = random; }
            return results;
        }""", letters)
        assert sorted(rows) == sorted("".join(row) for row in permutations(letters))
    if args.math:
        start_turn("counting", "Count")
        check_count_round()
        start_turn("sun")
    else:
        start_turn("sun", "Read")
    assert page.evaluate("audio.state==='running' && Object.keys(clips).length===48")
    if not args.math:
        interrupted_drags("wheel")
    replay("ask")
    expect("intro", "ask", "ask")
    reward("sun")
    start_turn("counting")
    check_count_round(guided=True)
    start_turn("run")
    replay("yourTurn")
    expect("bridge", "yourTurn", "yourTurn")
    reward("run")
    start_turn("counting")
    check_count_round()
    build_word("sun")
    start_turn("counting")
    check_count_round()
    build_word("run")
    cycle = ["sun", "counting", "run", "counting", "build-sun", "counting", "build-run", "counting"]

    if args.math:
        assert finished == ["counting", *cycle[:-1]]
        start_turn("counting")
        check_count_round()
        assert finished == ["counting", *cycle]
        assert page.evaluate("spoken.filter(k=>k==='goo').length === 2")
        choose("Home")
        wait("start")
        assert page.get_by_role("button", name="Read", exact=True).is_visible()
        start_turn("sun", "Read")
        expect("intro", "ask")
    else:
        start_turn("counting")
        check_count_round()
        assert finished == cycle
        start_turn("sun")
        page.evaluate(ADD_MATH_TURN)
        wait("offer")
        assert page.evaluate("voice.buffer===clips.bulb")
        model("sun", "sock", method=args.input)
        replay("ask", "retry")
        model("sun", "Help me blend")
        model("sun", "sock", True, args.input)
        expect("intro", "ask", "bulb", "help", "slow", "sun", "again", "ask",
               "hint", "slow", "sun", "again", "hint", "slow", "sun", "guide", "ask")
        reward("sun", args.input)
        start_turn("counting")
        check_count_round()
        start_turn("run")
        model("run", "Help me blend")
        replay("yourTurn", "retry")
        model("run", "rest", True)
        expect("bridge", "yourTurn", "hint", "slowRun", "run", "again", "yourTurn",
               "hint", "slowRun", "run", "runGuide", "yourTurn")
        reward("run")
        start_turn("stand-in")
        stunt()
        assert finished[8:] == ["sun", "counting", "run", "stand-in"]
        assert page.evaluate("positions.reading === 2 && positions.math === 0")
        # The showdown advances automatically. Go Home after the next short stunt.
        build_word("sun")
        assert finished[12:] == ["build-sun"]
        choose("Home")
        wait("start")
        start_turn("sun", "Read")
        model("sun", "sock")
        throw("sun", "enter")
        wait("ready")
        expect("intro", "ask", "help", "slow", "sun", "again", "success")
        assert page.evaluate("new Set(spoken).size === 43")
        assert page.evaluate("spoken.slice(0,3).join(',')==='intro,ask,ask'")
        assert page.evaluate("spoken.filter(k=>k==='goo').length === 3")
        # Also exercise run with two actual misses, separately from the hint-first path.
        stunt()
        start_turn("counting")
        check_count_round()
        start_turn("run")
        model("run", "rest", method=args.input)
        model("run", "rest", True, args.input)
        expect("bridge", "yourTurn", "help", "slowRun", "run", "again",
               "hint", "slowRun", "run", "runGuide", "yourTurn")
        reward("run", args.input)
        assert finished[13:] == ["sun", "counting", "run"]
        assert page.evaluate("spoken.filter(k=>k==='goo').length === 3")

    assert page.evaluate("Object.keys(clips).length === 48 && audio.state === 'running'")
    # Dr. Goo finishes speaking before the unlock.
    assert page.evaluate("landing + 0.32 + clips.goo.duration < 6.45")
    assert requests == [url], requests
    assert not errors, errors
    print("PASS. Alternated turns, verified speech and rewards, no extra requests.", finished)


def test_recovery(page):
    """Stop the sound clock and break loading. One tap must carry on from the same step."""
    broken = """<script>
        const fault = 'FAULT';
        const denied = () => { throw Error('Storage unavailable'); };
        if (fault === 'property') Object.defineProperty(window, 'localStorage', {get: denied});
        if (fault === 'getItem' || fault === 'setItem') Storage.prototype[fault] = denied;
        if (fault === 'image') HTMLImageElement.prototype.decode = () => Promise.reject(Error('test'));
        if (fault === 'speech') {
            const decode = BaseAudioContext.prototype.decodeAudioData;
            let once = true;
            BaseAudioContext.prototype.decodeAudioData = function(...args) {
                if (once) { once = false; return Promise.reject(Error('test')); }
                return decode.apply(this, args);
            };
        }
    </script>"""
    document = game.read_text(encoding="utf8")
    faults = []

    def serve(route):
        # A slow reload leaves the failed page on screen for a few more frames.
        time.sleep(0.4)
        fault = faults.pop() if faults else ""
        head = "<!doctype html>\n" + broken.replace("FAULT", fault) if fault else ""
        route.fulfill(content_type="text/html; charset=utf-8", body=head + document)

    # Each fault lasts for one load, so a reload gets the untouched game.
    page.route(RECOVERY, serve)
    page.set_default_timeout(20000)
    errors = []
    page.on("pageerror", lambda error: errors.append(str(error)))

    def wait(state):
        page.wait_for_function("expected => state === expected", arg=state)

    def tap(selector):
        (page.click if args.desktop else page.tap)(selector)
        if selector != "#resume":
            page.wait_for_function("() => !pending.length")

    def load(fault=""):
        if fault:
            faults.append(fault)
        page.goto(RECOVERY)

    def stop_clock(state, kept, resume_state=None):
        wait(state)
        snapshot = f"[turn.subject, turn.word, positions, entryClip, {kept}]"
        before = page.evaluate(snapshot)
        # The context still says it is running, as Safari can.
        page.evaluate("""() => {
            const at = audio.currentTime;
            Object.defineProperty(audio, 'currentTime', {get: () => at});
        }""")
        if state == "total":
            page.keyboard.press("Space")
            page.keyboard.press("ArrowRight")
            page.locator("#stomp").click()
        page.locator("#resume").wait_for()
        page.keyboard.press("ArrowLeft")
        page.keyboard.press("Space")
        assert page.evaluate("audio.state") == "running"
        assert page.locator("button:visible").count() == 1
        tap("#resume")
        wait(resume_state or state)
        after = page.evaluate(snapshot)
        if resume_state:
            assert after[3] == "ask" and before[3] is None
            before[3] = "ask"
        assert after == before, "Recovery changed the attempt or order"
        if state != "race":
            assert page.evaluate("voice.buffer === clips[entryClip]")
        assert not page.locator("#resume").is_visible()
        print("Recovered", state, flush=True)

    load("image")
    page.locator("#resume").wait_for()
    tap("#resume")
    wait("start")
    print("Recovered pictures", flush=True)

    def retry_speech(button, opening):
        load("speech")
        wait("start")
        # Give math a second slot so a skipped slot is observable on either start.
        page.evaluate(ADD_MATH_TURN)
        tap(button)
        page.locator("#resume").wait_for()
        assert page.evaluate("state === 'warming'")
        before = page.evaluate("positions")
        tap("#resume")
        wait(opening)
        assert page.evaluate("positions") == before
        assert page.evaluate("Object.keys(clips).length === Object.keys(speech).length")
        print("Recovered speech", opening, flush=True)

    def only_wakes(selector, key=None, drag=None):
        # The sound comes back before release, between release and click, or after the click.
        for moment in ("pointerup", "click", None) if not key else ("keyup", None):
            snapshot = """[state === 'offer' ? 'ask' : state, turn.word, retry, mistakes, marked.size,
                           position, aim, turn.space, turn.row, turn.misses, turn.pumps]"""
            before = page.evaluate(snapshot)
            if key:
                page.locator(selector).focus()
            page.evaluate("""moment => {
                window.sound = 'suspended';
                Object.defineProperty(audio, 'state', {configurable: true, get: () => sound});
                audio.resume = async () => {};
                if (moment) window.addEventListener(moment, () => { sound = 'running'; }, {capture: true, once: true});
            }""", moment)
            if key:
                page.keyboard.down(key)
                page.keyboard.up(key)
            else:
                box = page.locator(selector).bounding_box()
                x, y = box["x"] + box["width"] / 2, box["y"] + box["height"] / 2
                if drag:
                    x, y = page.evaluate("""() => {
                        const q = canvas.getBoundingClientRect(), [x, y] = bounds.tire;
                        return [q.x + x * q.width / W, q.y + y * q.height / H];
                    }""")
                page.mouse.move(x, y)
                page.mouse.down()
                if drag:
                    # Sound is back before the finger moves.
                    page.evaluate("sound = 'running'")
                    page.mouse.move(x + drag, y, steps=4)
                page.mouse.up()
            page.evaluate("sound = 'running'")
            page.wait_for_timeout(120)
            page.evaluate("delete audio.state; delete audio.resume")
            assert page.evaluate(snapshot) == before, f"{key or 'Tap'} on {selector} did more than restart the sound"
        print("Only woke the sound:", key or ("drag" if drag else "tap"), selector, flush=True)

    def held_key_stays_quiet(interrupt):
        # Enter is held while the sound is stopped. Another key or a blur must not free it.
        page.locator("#left").focus()
        page.evaluate("""() => {
            window.sound = 'suspended';
            Object.defineProperty(audio, 'state', {configurable: true, get: () => sound});
            audio.resume = async () => {};
        }""")
        page.keyboard.down("Enter")
        if interrupt == "blur":
            page.evaluate("window.dispatchEvent(new Event('blur'))")
        else:
            page.keyboard.press(interrupt)
        page.evaluate("sound = 'running'")
        page.keyboard.down("Enter")  # A second down without an up is a repeat.
        page.wait_for_timeout(120)
        page.keyboard.up("Enter")
        page.evaluate("delete audio.state; delete audio.resume")
        assert page.evaluate("['ask', 'offer'].includes(state) && !retry"), f"Held Enter escaped after {interrupt}"
        print("Held Enter stayed quiet after", interrupt, flush=True)

    def wake_for_real(selector):
        # The same press with a context that really suspends and resumes.
        before = page.evaluate("[state === 'offer' ? 'ask' : state, retry, mistakes]")
        page.evaluate("audio.suspend()")
        page.locator(selector).hover()
        page.mouse.down()
        page.wait_for_function("() => audio.state === 'running'")
        page.wait_for_timeout(200)
        page.mouse.up()
        page.wait_for_timeout(120)
        assert page.evaluate("[state === 'offer' ? 'ask' : state, retry, mistakes]") == before

    retry_speech("#mainAction", "ask")
    assert page.evaluate("turn === sun && voice.buffer === clips.ask")
    only_wakes("#left")
    only_wakes("#left", key="Enter")
    only_wakes("#left", drag=90)
    wake_for_real("#left")
    held_key_stays_quiet("ArrowRight")
    held_key_stays_quiet("blur")
    tap("#left" if page.evaluate("choices.left") == "sock" else "#right")
    stop_clock("throwing", "[retry, guideAfterModel, choices.left]", "ask")
    assert page.evaluate("!retry && !guideAfterModel")
    tap("#clue")
    stop_clock("blend", "[retry, guideAfterModel, choices.left]")
    wait("retry")
    tap("#left" if page.evaluate("choices.left") == "sun" else "#right")
    wait("ready")
    only_wakes("#mainAction")
    only_wakes("#mainAction", key="Space")
    tap("#mainAction")
    stop_clock("race", "turn.word")
    wait("end")

    tap("#mainAction")
    wait("arriving")
    assert page.evaluate("turn === turns.math[0] && voice.buffer === clips.join")
    wait("counting")
    only_wakes("#truck1", key="Space")
    for n in range(1, 6):
        tap(f"#truck{n}")
    tap("#stop3")
    only_wakes("#stomp")
    only_wakes("#stomp", key="Space")
    stop_clock("total", "[mistakes, marked.size, position]")
    assert page.evaluate("!mistakes && position === 3")
    tap("#stomp")
    stop_clock("modelCount", "[mistakes, marked.size, position, modelIndex]")
    wait("tryAgain")
    assert page.evaluate("mistakes === 1")
    tap("#stop5")
    tap("#stomp")
    wait("ready")
    tap("#mainAction")
    wait("end")
    # The next reading slot would be run. Home and Read must reset it to sun.
    tap("#home")
    wait("start")
    tap("#mainAction")
    wait("ask")
    assert page.evaluate("turn === sun")

    # Jump directly to the first build here. The rotation tests reach it through Next.
    page.evaluate("begin(turns.reading[2])")
    wait("block")
    assert page.evaluate("turn.word === 'sun' && turn.space === 0 && !turn.misses")
    page.get_by_role("button", name="s", exact=True).focus()
    page.keyboard.press("Enter")
    wait("placing")
    stop_clock("block", "[turn.space, turn.row, turn.misses]")
    assert page.evaluate("turn.space === 1 && entryClip === 'next' && !turn.misses")
    only_wakes("#middle")
    only_wakes("#middle", key="Enter")
    only_wakes("#middle", key="Space")
    only_wakes("#middle", key="ArrowUp")
    for i, letter in enumerate("un", 1):
        assert page.evaluate("[turn.space, turn.misses]") == [i, 0]
        tap("#" + page.get_by_role("button", name=letter, exact=True).get_attribute("id"))
        wait("placing")
        wait("block" if i == 1 else "blend")
    wait("ready")
    assert page.evaluate("turn.space === 3 && voice.buffer === clips.built")
    tap("#mainAction")
    wait("end")
    assert page.evaluate("ordinary && !crashed && landed && !talking")

    retry_speech("#count", "arriving")
    assert page.evaluate("turn === turns.math[0] && voice.buffer === clips.join")
    wait("counting")
    assert page.evaluate("!marked.size && !mistakes && voice.buffer === clips.touch")
    # A word is plain data: any length, sounds of two letters and an optional first model.
    load()
    wait("start")
    page.evaluate("""() => turns.reading.splice(0, Infinity, buildWord({
        word: 'sun', slow: 'slow', model: true,
        sounds: ['ru', 's', 'u', 'n', 's'],
        blocks: [['ru', 'n', 'u'], ['s', 'r', 'n'], ['n', 's', 'u'], ['s', 'n', 'u'], ['r', 'u', 's']],
    }))""")
    tap("#mainAction")
    wait("showWord")
    assert page.evaluate("voice.buffer === clips.slow")
    for i, sound in enumerate(["ru", "s", "u", "n", "s"]):
        page.wait_for_function("i => turn.space === i && state === 'block'", arg=i)
        assert page.evaluate("turn.prompt") == ("first" if i == 0 else "last" if i == 4 else "next")
        tap("#" + next(side for side, text in page.evaluate("turn.row").items() if text == sound))
    wait("blend")
    page.evaluate("""() => {
        window.litSounds = new Set();
        const original = letterSpace;
        letterSpace = (x, ...rest) => { if (state === 'blend' && rest[3]) litSounds.add(x); return original(x, ...rest); };
    }""")
    wait("ready")
    assert page.evaluate("litSounds.size") == 5, "Each sound should light in turn"
    assert page.evaluate("turn.result.first && turn.result.modeled && !turn.result.help")
    for broken in ("sounds: ['s', 'u', 'x'], blocks: [['s','n','r'], ['u','n','s'], ['x','n','s']]",
                   "sounds: ['s', 'u'], blocks: [['s','n','s'], ['u','n','s']]",
                   "sounds: ['s', 'u'], times: [0], blocks: [['s','n','r'], ['u','n','s']]"):
        assert page.evaluate("() => { try { buildWord({word: 'sun', slow: 'slow', %s}); } catch { return true; } }" % broken)
    print("Built a five-sound word", flush=True)

    page.evaluate("missionLast = true")
    tap("#mainAction")
    wait("pump")
    tap("#ride")
    tap("#ride")
    page.wait_for_function("entryClip === 'two'")
    stop_clock("pump", "[turn.pumps, turn.spoken]")
    only_wakes("#ride")
    only_wakes("#ride", key="Space")
    assert page.evaluate("turn.pumps === 2")
    for _ in range(3):
        tap("#ride")
    wait("pull")
    tap("#ride")
    stop_clock("race", "ordinary")
    page.wait_for_function("talking")
    assert page.evaluate("!ordinary && crashed && landed && voice.buffer === clips.goo")
    saved = "JSON.parse(localStorage.getItem('garage.rides.1'))"
    stop_clock("mystery", f"[chosen, {saved}]")
    assert page.evaluate(saved) == collection_after(1)
    stop_clock("reveal", f"[chosen, {saved}]")
    assert page.evaluate("chosen") == collection_after(1)
    wait("arriving")

    # The first unlock follows the showdown. Drive the remaining finishes directly.
    for won, (item, name) in enumerate(PRIZES[1:], 2):
        page.evaluate("missionDone()")
        wait("mystery")
        assert page.evaluate(saved) == page.evaluate("chosen") == collection_after(won)
        assert page.evaluate("entryClip") == ("whoJoins" if won % 2 else "whatRide")
        for _ in range(3):
            page.mouse.click(args.width / 2, args.height * 0.4)
        page.keyboard.press("Space")
        wait("reveal")
        assert page.evaluate("entryClip") == item and page.locator("#status").text_content() == name
        if won in (2, 3):
            if won == 2:
                tap("#home")
            else:
                page.reload()  # During the name.
            wait("start")
            assert page.evaluate(saved) == page.evaluate("chosen") == collection_after(won)
            tap("#count")
            wait("arriving")
        else:
            page.wait_for_function("state !== 'reveal'")
    assert page.evaluate("""() => {
        const done = missionFinished;
        let calls = 0;
        missionFinished = () => { calls++; done(); };
        missionDone();
        return calls === 1 && !['mystery', 'reveal'].includes(state);
    }""")
    assert page.evaluate(saved) == page.evaluate("chosen") == collection_after(8)
    assert page.evaluate("chooseItem('hero') && !chooseItem('hero') && !chooseItem('unknown')")
    assert page.evaluate(saved) == {**collection_after(8), "racer": "hero"}

    def read(raw):
        return page.evaluate("""raw => {
            localStorage.setItem('garage.rides.1', raw);
            return loadRides();
        }""", raw)

    for raw in ['{', 'null', '[]', '"text"', '{"won":"8"}', '{"won":-1,"racer":"rex"}']:
        assert read(raw) == collection_after(0)
    assert read('{"won":2.1,"racer":"nova","ride":"dino"}') == {**collection_after(2), "racer": "hero"}
    assert read('{"won":2.9,"racer":"nova","ride":"dino"}') == collection_after(3)
    assert read('{"won":3,"racer":"nova","ride":"unknown"}') == {**collection_after(3), "ride": "truck"}
    assert read('{"won":1e100,"racer":"volt","ride":"thunder"}') == collection_after(8)
    assert read('{"won":8,"racer":"truck","ride":"hero"}') == {**collection_after(0), "won": 8}
    assert read('{}') == collection_after(0)
    for fault in ("property", "getItem", "setItem"):
        load(fault)
        wait("start")
        for won in (1, 2):
            tap("#count")
            wait("arriving")
            page.evaluate("missionDone()")
            wait("mystery")
            assert page.evaluate("chosen") == collection_after(won)
            tap("#home")
            wait("start")

    assert not errors, errors
    print("PASS. Recovered from ten stopped clocks, failed pictures and failed speech on both starts.")
    print("PASS. Eight unlocks, ninth finish, reload, interrupted reveals and storage faults.")


# Never leaves the test: the page route answers it.
RECOVERY = "http://game.test/"
ADDRESS = f"http://127.0.0.1:8765/counting-{EDITION}/"
game = Path(__file__).resolve().with_name("Showdown.html")
package = game.with_name(f"GarageCounting{EDITION}.zip")


traffic = []


def watch(context, allowed):
    # The whole browser context, including the service worker and requests that fail.
    context.on("request", lambda req: traffic.append(req.url[:140]) if req.url not in allowed else None)


def first_visit(context):
    page = context.pages[0]
    watch(
        context,
        [ADDRESS + name for name in ("", "worker.js", "app.webmanifest", "icon.png")]
        if args.installed
        else [args.url, "data:,"],
    )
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
        page.get_by_role("button", name="Read").wait_for()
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

    # The browser may look for a newer worker by itself. That address is on this device.
    watch(context, [url, "data:,"] + ([RECOVERY] if args.recovery else []) + ([ADDRESS + "worker.js"] if args.installed else []))
    context.route("http://**/*", block_network)
    context.route("https://**/*", block_network)
    try:
        if args.recovery:
            test_recovery(context.pages[0])
        else:
            test_game(context.pages[0], url, args.installed)
        unexpected = [address for address in traffic if not address.startswith("data:image/webp")]
        assert not unexpected, unexpected
    finally:
        context.close()
