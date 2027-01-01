"""Optional local acceptance test. Run build.py first. Requires Python Playwright."""

import argparse
import socket
import subprocess
import sys
import time
from itertools import permutations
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
parser.add_argument("--desktop", action="store_true")
parser.add_argument("--width", type=int, default=1180)
parser.add_argument("--height", type=int, default=820)
parser.add_argument("--math", action="store_true", help="Start the rotation with Count")
parser.add_argument(
    "--recovery", action="store_true", help="Exercise stopped sound and failed loading instead"
)
args = parser.parse_args()

# Exercise the shared reward without adding an activity to the packaged game.
ADD_MATH_TURN = """() => {
    window.standIn = {subject: 'math', begin() { ready(); }};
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
        window.activityName = () => turn === sun ? 'sun' : turn === run ? 'run'
            : turn === counting ? 'counting' : turn === window.standIn ? 'stand-in' : 'unknown';
        const drawWord = word;
        word = function(text, ...args) {
            if (state === 'end') painted.push({finish: text});
            return drawWord(text, ...args);
        };
        AudioBufferSourceNode.prototype.start = function(...args) {
            const key = Object.keys(clips).find(k => clips[k] === this.buffer);
            if (key) window.spoken.push(key);
            return start.apply(this,args);
        }
    }""")
    page.set_default_timeout(12000)
    current = None
    finished = []
    expected = []

    def expect(*clips):
        expected.extend(clips)
        assert page.evaluate("spoken") == expected

    def wait(state):
        page.wait_for_function("expected => state === expected", arg=state)
        if state != "start":
            assert page.evaluate("activityName()") == current, f"Turn changed at {state}"
        print("Reached", state, flush=True)

    def choose(label):
        control = page.get_by_role("button", name=label, exact=True)
        assert control.is_enabled()
        (control.click if args.desktop else control.tap)()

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

    def start_turn(name, button="Next"):
        nonlocal current
        current = name
        choose(button)
        if name == "counting":
            wait("arriving")
            assert page.evaluate("voice.buffer === clips.join")
        elif name == "stand-in":
            wait("ready")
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
            shot(name + "Question")

    def stunt():
        choose("Launch")
        wait("race")
        for seconds, name in [(2.47, "Jump"), (3.18, "Smash")]:
            page.wait_for_function("s => clock()-start >= s", arg=seconds)
            shot(current + name)
        wait("end")
        finished.append(page.evaluate("activityName()"))
        assert page.evaluate("crashed && landed && talking && spoken.at(-1) === 'goo'")
        labels = page.locator("button:visible").evaluate_all("els => els.map(el => el.getAttribute('aria-label'))")
        assert sorted(labels) == ["Home", "Next"], labels
        assert {p["finish"] for p in repaint() if "finish" in p} == {"NEXT"}
        shot(current + "Finish")
        print("Completed", current, flush=True)

    def reward(word):
        choose(word)
        wait("open")
        page.wait_for_timeout(1660)
        shot(word + "Open")
        wait("ready")
        page.wait_for_timeout(600)
        assert page.evaluate("state==='ready'"), "Launched without player action"
        shot(word + "Launch")
        stunt()
        expect("success", "goo")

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

    def check_count_round(guided=False):
        def check_total_positions():
            # In every order, each visible numeral sits in the middle of its own button.
            drawn_order = page.evaluate("counting.totals")
            # Look at the round as dealt first, before the test moves anything.
            for order in [None, *permutations([2, 3, 5])]:
                if order:
                    page.evaluate("order => { counting.totals = order; resize(); }", list(order))
                order = order or drawn_order
                drawn = repaint()
                boxes = [page.locator(f"#total{n}").bounding_box() for n in order]
                for a, b in zip(boxes, boxes[1:]):
                    assert a["x"] + a["width"] < b["x"], "Totals overlap"
                for n in order:
                    box = page.locator(f"#total{n}").bounding_box()
                    x, y = box["x"] + box["width"] / 2, box["y"] + box["height"] / 2
                    marks = [p for p in drawn if p.get("text") == str(n)]
                    assert marks, f"{n} is not visible"
                    for p in marks:
                        assert p["alpha"] == 1 and abs(p["at"][0] - x) < 2 and abs(p["at"][1] - y) < 2, p
            page.evaluate("order => { counting.totals = order; resize(); }", drawn_order)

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
            assert page.evaluate("[...counting.totals].sort().join() === '2,3,5'")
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
            assert page.evaluate("marked.size === 4 && state === 'counting' && controls.total5.hidden")
            shot("FourMarks")
            choose("Truck 3")
            wait("total")
            assert page.evaluate("marked.size === 5 && spoken.at(-1) === 'howMany'")
            shot("Total")
            check_total_positions()

            for label in ["3", "2", "5"]:
                assert page.get_by_role("button", name=label, exact=True).is_enabled()

        def count_again(label, guided=False):
            before = page.evaluate("spoken.length")
            choose(label)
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
            for label in ["3", "2"]:
                assert page.get_by_role("button", name=label, exact=True).is_disabled() == guided
            shot("Guided" if guided else "Retry")

        def win():
            before = page.evaluate("spoken.length")
            choose("5")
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
        expect("firstGroup", "secondGroup", "allTrucks", "goo")

    def check_shuffle():
        # The shuffle can produce all six orders.
        assert page.evaluate("""() => {
            const random = Math.random, seen = new Set();
            for (const a of [0.2, 0.8]) for (const b of [0.1, 0.5, 0.9]) {
                const values = [a, b];
                Math.random = () => values.shift();
                shuffleTotals();
                seen.add(counting.totals.join());
            }
            Math.random = random;
            return seen.size === 6;
        }""")

    wait("start")
    shot("Start")
    if args.math:
        start_turn("counting", "Count")
        check_count_round()
        start_turn("sun")
    else:
        start_turn("sun", "Read")
    assert page.evaluate("audio.state==='running' && Object.keys(clips).length===30")
    replay("ask")
    expect("intro", "ask", "ask")
    reward("sun")
    start_turn("counting")
    check_count_round(guided=True)
    start_turn("run")
    replay("yourTurn")
    expect("bridge", "yourTurn", "yourTurn")
    reward("run")

    if args.math:
        assert finished == ["counting", "sun", "counting", "run"]
        start_turn("counting")
        check_count_round()
        assert finished == ["counting", "sun", "counting", "run", "counting"]
        assert page.evaluate("spoken.filter(k=>k==='goo').length === 5")
        choose("Home")
        wait("start")
        assert page.get_by_role("button", name="Read", exact=True).is_visible()
        check_shuffle()
        start_turn("sun", "Read")
        expect("intro", "ask")
    else:
        start_turn("counting")
        check_count_round()
        assert finished == ["sun", "counting", "run", "counting"]
        start_turn("sun")
        page.evaluate(ADD_MATH_TURN)
        wait("offer")
        assert page.evaluate("voice.buffer===clips.bulb")
        model("sun", "sock")
        replay("ask", "retry")
        model("sun", "Help me blend")
        model("sun", "sock", True)
        expect("intro", "ask", "bulb", "help", "slow", "sun", "again", "ask",
               "hint", "slow", "sun", "again", "hint", "slow", "sun", "guide", "ask")
        reward("sun")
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
        expect("goo")
        assert finished[4:] == ["sun", "counting", "run", "stand-in"]
        start_turn("sun")
        model("sun", "sock")
        choose("sun")
        wait("ready")
        expect("intro", "ask", "help", "slow", "sun", "again", "success")
        assert page.evaluate("new Set(spoken).size === 30")
        assert page.evaluate("spoken.slice(0,3).join(',')==='intro,ask,ask'")
        assert page.evaluate("spoken.filter(k=>k==='goo').length === 8")

    assert page.evaluate("Object.keys(clips).length === 30 && audio.state === 'running'")
    # Dr. Goo finishes speaking before the finish chime.
    assert page.evaluate("landing + 0.32 + clips.goo.duration < 6.45")
    assert requests == [url], requests
    assert not errors, errors
    print("PASS. Alternated turns, verified speech and rewards, no extra requests.", finished)


def test_recovery(page):
    """Stop the sound clock and break loading. One tap must carry on from the same step."""
    broken = """<script>
        const fault = 'FAULT';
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

    def load(fault=""):
        if fault:
            faults.append(fault)
        page.goto(RECOVERY)

    def stop_clock(state, kept):
        wait(state)
        snapshot = f"[turn.subject, turn.word, positions, entryClip, {kept}]"
        before = page.evaluate(snapshot)
        # The context still says it is running, as Safari can.
        page.evaluate("""() => {
            const at = audio.currentTime;
            Object.defineProperty(audio, 'currentTime', {get: () => at});
        }""")
        page.locator("#resume").wait_for()
        assert page.evaluate("audio.state") == "running"
        assert page.locator("button:visible").count() == 1
        tap("#resume")
        wait(state)
        assert page.evaluate(snapshot) == before, "Recovery changed the attempt or order"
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
        # With two slots in each list, a skipped slot is observable on either start.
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

    retry_speech("#mainAction", "ask")
    assert page.evaluate("turn === sun && voice.buffer === clips.ask")
    tap("#clue")
    stop_clock("blend", "[retry, guideAfterModel, choices.left]")
    wait("retry")
    tap("#left" if page.evaluate("choices.left") == "sun" else "#right")
    wait("ready")
    tap("#mainAction")
    stop_clock("race", "turn.word")
    wait("end")

    tap("#mainAction")
    wait("arriving")
    assert page.evaluate("turn === counting && voice.buffer === clips.join")
    wait("counting")
    for n in range(1, 6):
        tap(f"#truck{n}")
    tap("#total3")
    stop_clock("modelCount", "[mistakes, marked.size, counting.totals]")
    wait("tryAgain")
    assert page.evaluate("mistakes === 1")
    tap("#total5")
    wait("ready")
    tap("#mainAction")
    wait("end")
    # The next reading slot would be run. Home and Read must reset it to sun.
    tap("#home")
    wait("start")
    tap("#mainAction")
    wait("ask")
    assert page.evaluate("turn === sun")

    retry_speech("#count", "arriving")
    assert page.evaluate("turn === counting && voice.buffer === clips.join")
    wait("counting")
    assert page.evaluate("!marked.size && !mistakes && voice.buffer === clips.touch")
    assert not errors, errors
    print("PASS. Recovered from three stopped clocks, failed pictures and failed speech on both starts.")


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
