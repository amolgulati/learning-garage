"""Optional local acceptance test. Run build.py first. Requires Python Playwright.

    python3 playtest.py mission     Play whole missions, over several made-up days
    python3 playtest.py content     Try every word and number story, damaged saves and the grown-up page
    python3 playtest.py recovery    Stop the sound, break loading and interrupt drags

Lessons follow the sound clock. --speed runs that clock faster, so a mission takes a minute or two.
"""

import argparse
import json
import re
import socket
import subprocess
import sys
import time
from itertools import combinations
from pathlib import Path
from tempfile import TemporaryDirectory
from zipfile import ZipFile

from playwright.sync_api import sync_playwright

from edition import EDITION

parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
parser.add_argument("test", nargs="?", choices=["mission", "content", "recovery"], default="mission")
parser.add_argument("--engine", choices=["webkit", "chromium"], default="webkit")
parser.add_argument("--executable")
parser.add_argument("--screens", type=Path, help="Save a picture of every new kind of step here")
parser.add_argument("--installed", action="store_true", help="Install the ZIP and play the saved Safari address")
parser.add_argument("--input", choices=["tap", "drag", "keys"], default="tap")
parser.add_argument("--desktop", action="store_true")
parser.add_argument("--width", type=int, default=1180)
parser.add_argument("--height", type=int, default=820)
parser.add_argument("--still", action="store_true", help="Ask for reduced motion")
parser.add_argument("--days", type=int, default=2)
parser.add_argument("--speed", type=float, default=4)
args = parser.parse_args()

GAME = Path(__file__).resolve().with_name("Showdown.html")
PACKAGE = GAME.with_name(f"GarageCounting{EDITION}.zip")
ADDRESS = f"http://127.0.0.1:8765/counting-{EDITION}/"
RECOVERY = "http://game.test/"  # Never leaves the test: the page route answers it.

FASTER_CLOCK = """speed => {
    const real = Object.getOwnPropertyDescriptor(BaseAudioContext.prototype, 'currentTime').get;
    Object.defineProperty(BaseAudioContext.prototype, 'currentTime', {
        configurable: true, get() { return real.call(this) * speed; }});
    for (const name of ['setValueAtTime', 'exponentialRampToValueAtTime']) {
        const original = AudioParam.prototype[name];
        AudioParam.prototype[name] = function(value, at) { return original.call(this, value, at / speed); };
    }
    for (const type of [AudioScheduledSourceNode, AudioBufferSourceNode]) for (const name of ['start', 'stop']) {
        if (!Object.hasOwn(type.prototype, name)) continue;
        const original = type.prototype[name];
        type.prototype[name] = function(at = 0, ...rest) { return original.call(this, at / speed, ...rest); };
    }
}"""

errors = []
traffic = []


def prepare(page):
    page.on("pageerror", lambda error: errors.append(str(error)))
    page.on("console", lambda msg: errors.append(msg.text[:200]) if msg.type in ("warning", "error") else None)
    page.add_init_script(f"({FASTER_CLOCK})({args.speed})")
    page.emulate_media(reduced_motion="reduce" if args.still else "no-preference")
    page.set_default_timeout(20000)


def wait(page, *states):
    page.wait_for_function("states => states.includes(state)", arg=list(states))


def settle(page):
    page.wait_for_function("() => !pending.length")


def press(page, selector):
    (page.click if args.desktop else page.tap)(selector)


def spot(page, name):
    """The middle of something drawn on the canvas, in page coordinates."""
    return page.evaluate("""name => {
        const box = canvas.getBoundingClientRect(), [x, y] = bounds[name];
        return [box.x + x * box.width / W, box.y + y * box.height / H];
    }""", name)


def drag_to(page, start, end):
    page.mouse.move(*start)
    page.mouse.down()
    page.mouse.move(*end, steps=6)
    page.mouse.up()


def check_layout(page):
    """Nothing the player can press may overlap or leave the screen."""
    boxes = page.evaluate("""() => Object.fromEntries(Object.entries(controls)
        .filter(([id, b]) => !b.hidden && id !== 'skip' && id !== 'resume').map(([id, b]) => {
            const r = b.getBoundingClientRect();
            return [id, [r.left, r.top, r.right, r.bottom]];
        }))""")
    for name, (left, top, right, bottom) in boxes.items():
        assert -0.5 <= left < right <= args.width + 0.5 and -0.5 <= top < bottom <= args.height + 0.5, name
    for a, b in combinations(boxes, 2):
        p, q = boxes[a], boxes[b]
        across = min(p[2], q[2]) - max(p[0], q[0])
        down = min(p[3], q[3]) - max(p[1], q[1])
        assert across < 2 or down < 2, (a, b, boxes[a], boxes[b])


def throw(page, side):
    if args.input == "drag":
        drag_to(page, spot(page, "tire"), spot(page, side))
    elif args.input == "keys":
        # Up always means the middle one. An arrow picks a side from there.
        key = {"left": "ArrowLeft", "right": "ArrowRight", "middle": "ArrowUp"}[side]
        page.keyboard.press(key)
        settle(page)
        if page.evaluate("aim") != side:
            page.keyboard.press(key)
            settle(page)
        assert page.evaluate("aim") == side, side
        page.keyboard.press("Space")
    else:
        press(page, "#" + side)


def stomp(page, number):
    first, here = page.evaluate("[Number(controls.stop1.getAttribute('aria-label').match(/\\d+/)[0]), position]")
    if here != number:
        if args.input == "drag":
            x, y = spot(page, "driver")
            drag_to(page, (x, y), (spot(page, f"stop{number - first + 1}")[0], y))
        elif args.input == "keys":
            for _ in range(abs(number - here)):
                page.keyboard.press("ArrowRight" if number > here else "ArrowLeft")
                settle(page)
        else:
            press(page, f"#stop{number - first + 1}")
        settle(page)
    assert page.evaluate("position") == number
    if args.input == "keys":
        page.keyboard.press("Space")
    else:
        press(page, "#stomp")


QUESTIONS = ("ask", "offer", "retry", "guide", "block", "question")
LOOK = """() => ({
    state, scene: state === 'scene' ? scenes[sceneIndex].clip : '', plan: currentPlan, paused: !!onResume,
    steps: [state, turn?.space, turn?.misses, turn?.result && JSON.stringify(turn.result)].join(),
    ready: inLesson() && !controls.speaker.hidden, left: progress.mission.left, finished: dayFinished(),
    right: turn?.row ? turn.targets.find(id => turn.row[id] === spelling(turn.word)[turn.space])
        : turn?.word ? turn.targets.find(id => choices[id] === turn.word) : null,
    open: turn?.targets?.filter(id => !controls[id].hidden && !controls[id].disabled),
    stompable: !controls.stomp.hidden && !controls.stomp.disabled,
})"""


def play_mission(page, seen, misses):
    """Play to the end. `misses` says how many wrong answers each turn gets, in a repeating pattern."""
    press(page, "#mainAction")
    turns, wrong, answered, last_left, plans = 0, 0, None, 1, []
    deadline = time.time() + 400
    while True:
        assert time.time() < deadline, "The mission never finished"
        now = page.evaluate(LOOK)
        assert not now["paused"], "The game paused by itself"
        assert now["left"] <= last_left or now["finished"], "The slime machine got stronger"
        last_left = now["left"]
        plan = now["plan"] or {}
        kind = now["scene"] or f"{plan.get('type', '')}{'-hidden' if plan.get('hidden') else ''}-{now['state']}"
        if kind not in seen:
            seen.add(kind)
            check_layout(page)
            if args.screens:
                page.screenshot(path=args.screens / f"{len(seen):03}-{kind}.png")
        if now["state"] == "start":
            return turns, plans
        if now["state"] == "ready":
            turns += 1
            wrong, answered = 0, None
            press(page, "#mainAction")
            page.wait_for_function("() => state !== 'ready'")
        elif now["state"] == "pump":
            if page.evaluate("state === 'pump' && turn.pumps < 5"):
                page.keyboard.press("Space") if args.input == "keys" else press(page, "#ride")
                settle(page)
        elif now["state"] == "pull":
            if args.input == "drag":
                x, y = spot(page, "ride")
                drag_to(page, (x, y), (x - 110, y))
            elif args.input == "keys":
                page.keyboard.press("Space")
            else:
                press(page, "#ride")
            settle(page)
            wait(page, "race")
        elif now["state"] == "smash":
            remaining = page.evaluate("blobs.filter(id => !controls[id].hidden)")
            if not remaining:
                page.wait_for_function("() => state !== 'smash'")
            elif args.input == "drag":
                drag_to(page, spot(page, remaining[0]), spot(page, remaining[3]))
            elif args.input == "keys":
                page.keyboard.press("Space")
            else:
                press(page, "#" + remaining[0])
            settle(page)
        elif now["state"] in QUESTIONS and now["ready"] and now["steps"] != answered:
            if not plans or len(plans) <= turns:
                plans.append(plan)
            answered = now["steps"]
            miss = wrong < misses[turns % len(misses)] and now["state"] != "guide"
            wrong += miss
            if plan["subject"] == "reading":
                target = next(i for i in now["open"] if i != now["right"]) if miss else now["right"]
                throw(page, target)
            else:
                answer = plan["answer"]
                if miss:
                    answer = page.evaluate("""() => Number(stops.map(id => controls[id]).find(b =>
                        !b.hidden && Number(b.getAttribute('aria-label')) !== turn.answer).getAttribute('aria-label'))""")
                stomp(page, answer)
            settle(page)
        else:
            page.wait_for_timeout(25)


def test_mission(page, url):
    wait(page, "start")
    check_layout(page)
    if args.screens:
        page.screenshot(path=args.screens / "000-home.png")
    seen = set()
    for day in range(args.days):
        turns, plans = play_mission(page, seen, [0, 1, 0, 2, 0])
        assert 4 <= turns <= 30, turns
        subjects = [plan["subject"] for plan in plans]
        assert all(a != b for a, b in zip(subjects, subjects[1:])), subjects
        page.evaluate("saving")
        saved = page.evaluate("JSON.parse(localStorage.getItem(saveKey))")
        assert page.evaluate("validBackup(JSON.parse(localStorage.getItem(saveKey)))")
        assert saved["crew"] == page.evaluate("chosen")
        assert 0 <= saved["log"][-1]["right"] <= saved["log"][-1]["counted"] <= turns
        assert saved["mission"]["finished"] == 1 and saved["log"][-1]["turns"] == turns
        assert page.evaluate("dayFinished() && controls.mainAction.ariaLabel || controls.mainAction.getAttribute('aria-label')") == "Garage"
        assert page.evaluate("chosen.won") == min(day + 1, 8), "Each mission unlocks one prize"
        page.reload()
        wait(page, "start")
        assert page.evaluate("chosen.won") == min(day + 1, 8)
        assert page.evaluate("dayFinished()"), "Reloading forgot today's mission"
        assert page.evaluate("JSON.stringify(progress.learner)") == json.dumps(
            saved["learner"], separators=(",", ":"), ensure_ascii=False)
        print(f"Day {day + 1}: {turns} turns in {saved['log'][-1]['seconds']:.0f} game seconds, reading step {saved['learner']['reading']['level'] + 1},"
              f" math step {saved['learner']['math']['level'] + 1}", flush=True)
        # Move the game clock forward together with the learner's daily checks.
        assert page.evaluate("() => { progress.ahead++; return saveProgress(); }")
        page.reload()
        wait(page, "start")
        assert not page.evaluate("dayFinished()"), "A new day should have a new mission"
    print("PASS mission.", len(seen), "kinds of step")


def check_saving(page, url):
    def reopen():
        page.evaluate("saving")
        page.reload()
        wait(page, "start")

    # An existing collection is copied once and left intact for the earlier edition.
    old = {"won": 1, "racer": "rex", "ride": "truck"}
    page.evaluate("crew => localStorage.setItem(ridesKey, JSON.stringify(crew))", old)
    reopen()
    assert page.evaluate("saving")
    assert page.evaluate("JSON.parse(localStorage.getItem(saveKey)).crew") == old
    assert page.evaluate("JSON.parse(localStorage.getItem(ridesKey))") == old
    page.evaluate("""() => {
        Object.assign(progress.mission, {turns: 3, seconds: 290, subject: 'math'});
        learner.override('math', 'count-5');
    }""")
    press(page, "#mainAction")
    wait(page, "question")
    plan = page.evaluate("currentPlan")
    press(page, "#clue")
    wait(page, "recount", "modelCount")
    reopen()
    press(page, "#mainAction")
    wait(page, "question")
    assert page.evaluate("currentPlan") == plan
    assert page.evaluate("missionLast && turn.result.help && !turn.result.first")
    stomp(page, plan["answer"])
    wait(page, "ready")
    assert page.evaluate("progress.log.at(-1).right === 0 && progress.mission.launch")
    reopen()
    press(page, "#mainAction")
    wait(page, "ready")
    assert page.evaluate("missionLast && progress.mission.turns === 4 && !currentPlan")

    # Leave one tab at Launch and finish in another. The first tab follows the save.
    other = page.context.new_page()
    try:
        prepare(other)
        other.goto(url)
        wait(other, "start")
        press(other, "#mainAction")
        wait(other, "ready")
        other.evaluate("""() => {
            const tomorrow = today() + 1;
            today = () => tomorrow;
            document.dispatchEvent(new Event('visibilitychange'));
        }""")
        assert other.evaluate("progress.mission.day === today() - 1")
        other.evaluate("missionDone()")
        wait(other, "mystery")
        assert other.evaluate("""() => {
            const data = JSON.parse(localStorage.getItem(saveKey));
            return data.mission.day === today() - 1 && data.mission.finished === 1
                && !data.mission.launch && data.crew.won === 2;
        }""")
        # Coming back to the first tab. WebKit's saved profiles don't send it the storage event.
        page.evaluate("document.dispatchEvent(new Event('visibilitychange'))")
        page.wait_for_function("() => state === 'start'", polling=50)
        assert page.evaluate("dayFinished() && chosen.won === 2")
        press(other, "#home")
        wait(other, "start")
        assert other.evaluate("!dayFinished() && progress.mission.day === today()")
        other.evaluate("saving")
    finally:
        other.close()
    page.bring_to_front()
    reopen()
    assert page.evaluate("chosen.won === 2")
    assert page.evaluate("JSON.parse(localStorage.getItem(ridesKey))") == old
    page.evaluate("""() => {
        progress.mission.finished = progress.mission.allowed;
        enter('start');
        const tomorrow = progress.mission.day + 1;
        today = () => tomorrow;
        document.dispatchEvent(new Event('visibilitychange'));
    }""")
    assert page.locator("#mainAction").get_attribute("aria-label") == "Play"

    # A normal garage write fails. Refusing a replacement must keep the live choice.
    page.evaluate("""() => {
        window.write = Storage.prototype.setItem;
        Storage.prototype.setItem = () => { throw Error('Full'); };
        chooseItem('hero');
    }""")
    assert not page.evaluate("saving")
    page.evaluate("showReport()")
    warning = page.get_by_text("Keep a backup", exact=False)
    warning.wait_for()
    assert "first mission" not in page.locator("#report").inner_text()
    assert "0 of 1 question" in page.locator("#report").inner_text()
    proposed = json.loads(page.locator("#report textarea").input_value())
    proposed["minutes"] = 8
    page.locator("#report textarea").fill(json.dumps(proposed))
    page.get_by_role("button", name="Restore from this text").click()
    page.get_by_role("button", name="Replace it").click()
    page.get_by_text("Backup not restored.", exact=False).wait_for()
    assert page.evaluate("progress.minutes === 5 && chosen.racer === 'hero'")
    assert warning.is_visible()
    page.evaluate("() => { Storage.prototype.setItem = window.write; }")
    page.get_by_label("Mission length").select_option("3")
    warning.wait_for(state="hidden")
    assert page.evaluate("JSON.parse(localStorage.getItem(saveKey)).minutes === 3")
    page.evaluate("closeReport()")
    print("PASS. Help, Launch, two tabs, overnight, old collection and refused restore.")


def test_content(page, url):
    wait(page, "start")
    # Every step, through the real learner. Each turn must have its words, pictures and sounds.
    problems = page.evaluate("""() => {
        const bad = [];
        const scenes = bank.reading.filter(s => s.turns[0] === 'sentence').flatMap(s => s.words);
        for (const word of new Set(bank.reading.flatMap(s => s.words).filter(w => !scenes.includes(w))))
            if (!art[word] || !speech['w_' + word] || !speech['s_' + word] || marks[word]?.length !== spelling(word).length
                || marks[word][0] !== 0 || marks[word].some((at, i) => i && at <= marks[word][i - 1])
                || marks[word].at(-1) >= lengths['s_' + word]) bad.push(word);
        for (const scene of scenes) {
            const clip = sentenceClip(scene), times = marks[clip], words = sentencesOf(scene).flat();
            if (!speech[clip] || times?.length !== words.length || times.some((at, i) => i && at <= times[i - 1])
                || times.at(-1) >= lengths[clip] || words.some(w => !speech['w_' + plain(w)])
                || scene.split(' ').some((w, i) => i % 2 === 0 && !art[w])) bad.push(scene);
        }
        const tester = createLearner({bank, spelling, alike, pictures: Object.keys(images), day: 1});
        for (const subject of ['reading', 'math']) for (const step of bank[subject]) {
            tester.override(subject, step.id);
            for (let i = 0; i < 80; i++) {
                const plan = tester.next(subject);
                try {
                    if (!validPlan(plan)) throw Error('Plan cannot resume');
                    turn = turnFor(plan);
                    turn.layout();
                    for (const row of plan.blocks || []) if (new Set(row).size !== 3) throw Error('blocks ' + row);
                } catch (error) { bad.push([step.id, error.message]); }
                tester.report(plan, {first: i % 4 > 0, help: false, guided: false});
            }
        }
        turn = null;
        return bad.slice(0, 20);
    }""")
    assert not problems, problems
    # Damaged, old or odd saves start fresh or are trimmed. They never stop the game.
    for save in ("", "null", "[]", "{", "7", '{"version":1}', '{"version":1,"mission":{"day":"x","left":-4},"log":[null,3]}',
                 '{"version":99,"learner":{"reading":5}}', '{"version":1,"learner":{"version":1,"reading":{"level":900}}}',
                 '{"version":1,"minutes":1e9,"mission":{"day":1e9,"turns":-1,"finished":-3,"allowed":"a"}}'):
        page.evaluate("save => localStorage.setItem(saveKey, save)", save)
        page.reload()
        wait(page, "start")
        assert page.evaluate("""() => { const t = turnFor(learner.next('reading'));
            return !!t.draw && !dayFinished() && progress.minutes <= 20; }"""), save
    # The device's date was once far ahead. Today's mission must still open, and tomorrow's too.
    page.evaluate("""() => localStorage.setItem(saveKey, JSON.stringify(
        {version: 1, mission: {day: today() + 400, finished: 1, allowed: 1, turns: 0, seconds: 0, left: 1}}))""")
    for _ in range(2):
        page.reload()
        wait(page, "start")
        assert page.evaluate("!dayFinished() && progress.ahead === 401")
        assert page.evaluate("saveProgress()")
    page.evaluate("localStorage.clear()")
    page.reload()
    wait(page, "start")
    check_saving(page, url)
    # The grown-up page: a short press does nothing, a long one asks a question.
    x, y = spot(page, "grownups")
    page.mouse.move(x, y)
    page.mouse.down()
    page.wait_for_timeout(300)
    page.mouse.up()
    page.wait_for_timeout(2200)
    assert page.evaluate("report.hidden")
    for right in (False, True):
        page.mouse.down()
        page.wait_for_timeout(2300)
        page.mouse.up()
        a, b = map(int, re.findall(r"\d+", page.locator("#report p").first.text_content()))
        page.fill("#report input", str(a * b + (not right)))
        page.keyboard.press("Enter")
        assert page.evaluate("report.hidden") != right
    assert page.evaluate("report.scrollWidth <= report.clientWidth")
    page.locator("#report select").first.select_option("blends")
    page.get_by_role("button", name="Set").first.click()
    page.get_by_text("Reading level changed.", exact=True).wait_for()
    assert page.evaluate("learner.save().reading.level") == 6
    backup = page.locator("#report textarea").input_value()
    page.evaluate("localStorage.clear()")
    page.reload()
    wait(page, "start")
    page.focus("#grownups")
    page.keyboard.press("Enter")
    a, b = map(int, re.findall(r"\d+", page.locator("#report p").first.text_content()))
    page.fill("#report input", str(a * b))
    page.keyboard.press("Enter")
    for text, level in (("not a backup", 1), ('{"version":1,"learner":{"version":1}}', 1), (backup, 6)):
        page.locator("#report textarea").fill(text)
        page.get_by_role("button", name="Restore from this text").click()
        if level == 6:
            page.get_by_role("button", name="Replace it").click()
            page.get_by_text("Backup restored.", exact=True).wait_for()
            assert page.evaluate("chosen.won === 2")
        else:
            assert not page.locator("#confirm").count()
        assert page.evaluate("learner.save().reading.level") == level, text[:20]
    page.get_by_role("button", name="Back to the game").last.click()
    wait(page, "start")
    # Without storage the game still plays.
    page.add_init_script("Storage.prototype.setItem = Storage.prototype.getItem = () => { throw Error('blocked'); }")
    page.reload()
    wait(page, "start")
    press(page, "#mainAction")
    wait(page, "scene")
    print("PASS content.")


def test_recovery(page, url):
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
    document = GAME.read_text(encoding="utf8")
    faults = []

    def serve(route):
        time.sleep(0.4)  # A slow reload leaves the failed page on screen for a few more frames.
        fault = faults.pop() if faults else ""
        head = "<!doctype html>\n" + broken.replace("FAULT", fault) if fault else ""
        route.fulfill(content_type="text/html; charset=utf-8", body=head + document)

    page.route(RECOVERY, serve)

    def load(fault=""):
        if fault:
            faults.append(fault)
        page.goto(RECOVERY)

    def begin(plan):
        """Start one chosen turn, as the mission would."""
        page.evaluate("plan => { missionLast = false; currentPlan = plan; begin(turnFor(plan)); }", plan)

    KEPT = """[turn?.word, turn?.space, turn?.row, turn?.misses, turn?.step, turn?.result, typeof position === 'number' && position,
               currentPlan, progress.mission.turns, entryClip]"""

    def stop_clock(state, then=None, clip=None):
        wait(page, state)
        before = page.evaluate(KEPT)
        # The context still says it is running, as Safari can.
        page.evaluate("""() => {
            const at = audio.currentTime;
            Object.defineProperty(audio, 'currentTime', {get: () => at});
        }""")
        page.keyboard.press("ArrowRight")
        page.keyboard.press("Space")
        page.locator("#resume").wait_for()
        page.keyboard.press("ArrowLeft")
        page.keyboard.press("Space")
        assert page.locator("button:visible").count() == 1
        press(page, "#resume")
        wait(page, then or state)
        after = page.evaluate(KEPT)
        if clip:
            before[-1] = clip
        assert after == before, (state, before, after)
        print("Recovered", state, flush=True)

    def only_wakes(selector, key=None):
        # The sound comes back before release, between release and click, or after the click.
        for moment in ("keyup", None) if key else ("pointerup", "click", None):
            before = page.evaluate(KEPT + ".slice(0, -1)")
            if key:
                page.locator(selector).focus()
            page.evaluate("""moment => {
                window.sound = 'suspended';
                Object.defineProperty(audio, 'state', {configurable: true, get: () => sound});
                audio.resume = async () => {};
                if (moment) window.addEventListener(moment, () => { sound = 'running'; }, {capture: true, once: true});
            }""", moment)
            if key:
                page.keyboard.press(key)
            else:
                box = page.locator(selector).bounding_box()
                page.mouse.click(box["x"] + box["width"] / 2, box["y"] + box["height"] / 2)
            page.evaluate("sound = 'running'")
            page.wait_for_timeout(120)
            page.evaluate("delete audio.state; delete audio.resume")
            assert page.evaluate(KEPT + ".slice(0, -1)") == before, (selector, key, moment)
        print("Only woke the sound:", key or "tap", selector, flush=True)

    def interrupted_drags(name, far):
        """A short, cancelled, two-finger or resized drag never answers."""
        before = page.evaluate(KEPT + ".slice(0, 6)")
        x, y = spot(page, name)
        for case in ("short", "pointercancel", "second", "blur", "resize"):
            page.mouse.move(x, y)
            page.mouse.down()
            assert page.evaluate("!!pointer?.drag"), case
            page.mouse.move(*((x + 3, y - 4) if case == "short" else far(x, y)), steps=3)
            if case == "second":
                page.evaluate("""() => canvas.dispatchEvent(new PointerEvent('pointerdown',
                    {pointerId: 801, isPrimary: false, pointerType: 'touch', bubbles: true}))""")
            elif case == "pointercancel":
                page.evaluate("canvas.dispatchEvent(new PointerEvent('pointercancel', {pointerId: pointer.id, bubbles: true}))")
            elif case == "resize":
                page.set_viewport_size({"width": args.width - 20, "height": args.height})
                page.wait_for_function("() => !pointer")
            elif case == "blur":
                page.evaluate("window.dispatchEvent(new Event('blur'))")
            page.mouse.up()
            page.evaluate("window.dispatchEvent(new PointerEvent('pointerup', {pointerId: 801}))")
            if case == "resize":
                page.set_viewport_size({"width": args.width, "height": args.height})
            settle(page)
            page.wait_for_timeout(60)
            assert page.evaluate("!pointer && ['ask', 'offer', 'block', 'question'].includes(state)"), case
            assert page.evaluate(KEPT + ".slice(0, 6)") == before, case
        print("Ignored interrupted drags on", name, flush=True)

    load("image")
    page.locator("#resume").wait_for()
    press(page, "#resume")
    wait(page, "start")
    load("speech")
    wait(page, "start")
    press(page, "#mainAction")
    page.locator("#resume").wait_for()
    assert page.evaluate("state") == "warming"
    press(page, "#resume")
    stop_clock("scene")
    press(page, "#skip")  # A tap skips a scene, and never more than one.
    page.wait_for_function("() => sceneIndex === 1")
    errors.clear()  # The two faults above are meant to warn.

    picture = {"subject": "reading", "skill": "short-ue", "type": "picture", "word": "sun", "others": ["bus"], "key": "sun"}
    begin(picture)
    wait(page, "ask")
    interrupted_drags("tire", lambda x, y: (x + 160, y - 85))
    only_wakes("#left")
    only_wakes("#left", key="Enter")
    wrong = page.evaluate("turn.targets.find(id => choices[id] !== 'sun')")
    press(page, "#" + wrong)
    if not args.still:
        stop_clock("throwing", "ask", page.evaluate("turn.prompt"))
        assert page.evaluate("turn.result.first")
        press(page, "#" + wrong)
    stop_clock("blend")
    wait(page, "retry")
    press(page, "#" + page.evaluate("turn.targets.find(id => choices[id] === 'sun')"))
    wait(page, "ready")
    only_wakes("#mainAction")
    press(page, "#mainAction")
    stop_clock("race")

    build = {"subject": "reading", "skill": "pairs", "type": "build", "word": "ship", "key": "ship",
             "blocks": [["sh", "ch", "f"], ["i", "a", "o"], ["p", "t", "m"]]}
    begin(build)
    wait(page, "block")
    interrupted_drags("tire", lambda x, y: (x + 160, y - 85))
    for index, sound in enumerate(["sh", "i", "p"]):
        page.wait_for_function("i => turn.space === i && ['block', 'offer'].includes(state)", arg=index)
        if index == 1:
            stop_clock("block")
            only_wakes("#middle", key="Space")
        press(page, "#" + page.evaluate("s => turn.targets.find(id => turn.row[id] === s)", sound))
        settle(page)
    stop_clock("blend")
    wait(page, "ready")
    assert page.evaluate("turn.result.first")

    story = {"subject": "reading", "skill": "stories", "type": "sentence", "word": "pig on bus has hat",
             "others": ["pig on bus has cup", "cat on bus has hat"], "key": "sentence:pig on bus has hat"}
    begin(story)
    wait(page, "ask")
    check_layout(page)
    interrupted_drags("tire", lambda x, y: (x + 160, y - 85))
    # "the" is given. Any other word counts as help.
    only_wakes("#word4")
    press(page, "#word4")
    stop_clock("word")
    wait(page, "ask")
    assert page.evaluate("turn.result.first")
    page.focus("#word1")
    page.keyboard.press("Space")
    wait(page, "word")
    assert page.evaluate("turn.said === 1 && turn.result.help && !turn.result.first")
    wait(page, "ask")
    press(page, "#clue")
    stop_clock("blend")
    wait(page, "retry")
    press(page, "#" + page.evaluate("turn.targets.find(id => choices[id] !== turn.word)"))
    wait(page, "guide")
    assert page.evaluate("turn.result.guided")
    check_layout(page)
    press(page, "#" + page.evaluate("turn.targets.find(id => choices[id] === turn.word)"))
    wait(page, "readBack")
    stop_clock("readBack")
    wait(page, "ready")

    add = {"subject": "math", "skill": "add-5", "type": "add", "a": 3, "b": 2, "total": 5, "answer": 5,
           "hidden": False, "model": False, "key": "3,2"}
    begin(add)
    stop_clock("arriving")
    wait(page, "question")
    interrupted_drags("driver", lambda x, y: (x + 320, y))
    press(page, "#stop3")
    settle(page)
    only_wakes("#stomp")
    only_wakes("#stomp", key="Space")
    stop_clock("question")
    press(page, "#stomp")
    stop_clock("modelCount")
    wait(page, "question")
    assert page.evaluate("position === 3 || position === 1") and not page.evaluate("turn.result.first")
    press(page, "#stop5")
    settle(page)
    press(page, "#stomp")
    stop_clock("tell")
    wait(page, "ready")
    assert not errors, errors
    print("PASS recovery.")


def watch(context, allowed):
    # The whole browser context, including the service worker and requests that fail.
    context.on("request", lambda request: None if request.url in allowed or request.url.startswith("data:image/webp")
               else traffic.append(request.url[:140]))


def first_visit(context, url):
    page = context.pages[0]
    if args.installed:
        watch(context, [ADDRESS + name for name in ("", "worker.js", "app.webmanifest", "icon.png")])
        helper = subprocess.Popen([sys.executable, str(PACKAGE)], stdout=subprocess.PIPE, text=True)
        try:
            assert ADDRESS in helper.stdout.readline(), "Installer failed to start"
            page.goto(ADDRESS)
            page.get_by_role("heading", name="Ready offline").wait_for(timeout=25000)
            # Don't rely on visiting or caching the play screen before quitting.
        finally:
            helper.terminate()
            helper.wait(timeout=5)
        with socket.socket() as probe:
            assert probe.connect_ex(("127.0.0.1", 8765)) != 0, "Setup server is still running"
    else:
        watch(context, [url, "data:,"])
        page.goto(url)
        page.get_by_role("button", name="Play").wait_for()
    context.close()


with TemporaryDirectory(prefix="garage-test-") as profile, sync_playwright() as pw:
    engine = getattr(pw, args.engine)
    opts = dict(
        executable_path=args.executable,
        viewport={"width": args.width, "height": args.height},
        has_touch=not args.desktop,
        is_mobile=not args.desktop,
    )
    url = ADDRESS if args.installed else GAME.as_uri()
    if args.installed:
        with ZipFile(PACKAGE) as bundle:
            assert bundle.read("Showdown.html") == GAME.read_bytes()
    # A new process with the same disk profile, no open tabs and no live server.
    first_visit(engine.launch_persistent_context(profile, **opts), url)
    # WebKit's emulated offline switch rejects even local file and worker navigations.
    # Block network at startup with a dead proxy as well.
    opts["proxy"] = {"server": "http://127.0.0.1:1"}
    opts["offline"] = args.engine == "chromium"
    context = engine.launch_persistent_context(profile, **opts)
    watch(context, [url, "data:,", RECOVERY] + ([ADDRESS + "worker.js"] if args.installed else []))
    for scheme in ("http", "https"):
        context.route(scheme + "://**/*", lambda route: route.continue_() if route.request.url == url else route.abort())
    page = context.pages[0]
    prepare(page)
    try:
        response = page.goto(url)
        if args.installed:
            assert response.from_service_worker and response.headers["x-garage-source"] == "installed"
            # The game is too big for Chromium to keep the response, so check what the page holds.
            assert f"<script>{page.evaluate('document.scripts[0].text')}</script>" in GAME.read_text(encoding="utf8")
        {"mission": test_mission, "content": test_content, "recovery": test_recovery}[args.test](page, url)
        assert not errors, errors
        assert not traffic, traffic
    finally:
        context.close()
