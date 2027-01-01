# The Great Slime Showdown

**Fling and drive.** Reading and counting alternate. Choose which goes first. After each stunt, look for just **Next** and the house. **Next** switches subjects. The house returns to the title and choosing again starts a fresh sequence. No progress or player information is stored.

| Start | First | Second | Third | Fourth | Then repeat from |
| --- | --- | --- | --- | --- | --- |
| **Read** | *sun* | 3 + 2 | *run* | 3 + 2 | *sun* |
| **Count** | 3 + 2 | *sun* | 3 + 2 | *run* | 3 + 2 |

Hints, wrong answers and the speaker keep the same turn. A guided finish earns the full stunt. The cycle continues until you tap the house.

## Start a private test

Build first with `python3 build.py`. Then follow `Read-me.txt` inside the ZIP. It is the adult setup and offline checklist with this edition's file name and address filled in. The Mac opens a local HTML file. On iPad, run the ZIP once in a local Python app and bookmark the address in Safari. Use the new `/counting-6/` bookmark. Previous bookmarks keep their original games. Don't rely on a newer package replacing an installed copy at the same address. Raise `EDITION` in `edition.py` whenever the game changes. It names the ZIP, the address and the Home Screen app. Keep the archive for recovery. Test each device in landscape with the volume up.

The helper binds only to this device and only returns four fixed setup resources. The service worker contains the complete HTML. Installation checks its SHA-256 digest before activation. The setup page asks the active worker for the document, checks the returned bytes again, then reports readiness. Games use no separate asset cache and no network fallback. Browser-managed worker update checks can only reach the loopback address. Deleting website data or storage eviction may require repeating setup. Install separately inside the Home Screen app if you use that icon.

## Try the controls

- **Read** — Push the tire toward a picture or pull down and away from it. Release when the dotted path and bright gate show the intended target. Tapping a picture throws the tire too. Check that feedback waits for landing and that the three letters stay visible. With reduced motion on before opening the game, expect the same feedback without a flight.
- **Count** — After marking the trucks, drag the monster truck or tap a road number. It starts at 1 and snaps to each number. Drive through 5 to 7. Only **Stomp** should submit the answer.
- **Keyboard** — Use Left and Right to aim or drive. Space throws or stomps, even with focus on another button. Try Enter on a focused gate. Tab and Enter also work for the five parked trucks and the other buttons.
- Try a tiny drag, add a second finger, switch apps or resize during a drag. Check that none submits an answer. Watch for accidental double actions and overlapping targets in landscape on iPad and Mac.

The recordings still describe tapping pictures, which works. The number prompts leave out **Stomp**. Watch whether the player finds it without coaching.

## Count

1. Choose **Count**. Three trucks wait and two more drive in. Wait until they stop. Tap each truck in any order. Tapping a marked truck again should leave just one dot on it. Try the speaker. It should repeat only the current direction.
2. Once all trucks have dots, drive to **5** and press **Stomp**. Watch the groups light up in turn. The dots under **3 + 2 = 5** match the trucks. The picture stays up until **Launch**.
3. Tap **Next**, choose the sun and **Launch**. Tap **Next** again. All five trucks should be unmarked. Pause for the offer of help or try the bulb. It points to an unmarked truck.
4. After counting, the bulb demonstrates the count without using a retry. Stomp at **3**, watch the robot count aloud and try the bulb again. Stomp at **2**. Check that Stomp now works only at the highlighted **5**. Drive there, Stomp and launch the same stunt. Tap **Next** to try *run*. Finish it and check that **Next** brings back the trucks. After that stunt, tap the house and choose **Read**.
5. Watch for one tap per truck. The same sum repeats, so the player may remember five. Taps alone cannot show how they arrived at the total.

## Read

1. Tap **Read**. The robot invites the player to slide the sounds together. The speaker repeats the direction without modeling the word. After eight seconds on an untouched question the robot offers the bulb once. There is no time limit.
2. Choose the **sun**, wait for the gate to open, then tap **Launch**. The truck waits for the player. Tap **Next** after the stunt. Count the trucks, Stomp at **5**, tap **Launch** and then **Next**.
3. Watch the single **r** truck light up for the beginning of *robot*. Now the direction shortens to “Your turn! Fling the tire at the picture that matches!” Give the player time to try **run**. Choose the running hero and tap **Launch**. Use **Next** to count again. After that stunt, **Next** returns to *sun*. Picture positions may change.
4. Choose the sock. Watch the trucks come together during a continuous blend, then hear the word at natural speed. Both gates stay available for a retry. Tap the bulb to repeat the demonstration. Choose the sock again. Only the matching gate should be active. Even here the speaker only repeats the direction. Tap the highlighted gate and launch the same stunt.
5. Tap **Next** and finish counting. Check that *run* starts with both pictures available. Try the bulb and then the resting hero to see a guided finish on this word too.

## If the sound stops

A call, an alarm or switching apps can stop sound on iPad. If the lesson can't carry on by itself, a large play button appears. One tap repeats the current step. A stopped flight returns the tire for another throw without using a try. A tap also asks the device to restart its sound, and that tap never counts as an answer. Try it once on the iPad during a counting model. Finish the turn and check that **Next** still opens the expected word.

## Watch without coaching

- Does the player find Read and Count, the pictures, the speaker, light bulb, Next and Launch independently?
- Do they look at all three letters and try the sounds before tapping?
- Do they try the second word without the bulb? Can they follow and join the stretch? Listen especially for a clear short vowel and no added vowel after either consonant.
- Does help change their strategy? Can they enjoy the jump and then stop comfortably?

Keep observations private. A picture match can come from guessing, recognizing print or hearing a model. It does not establish oral reading. If appropriate, try a different familiar-letter word on paper another day.

## Local development

Run `python3 build.py` to assemble Showdown.html and GarageCounting6.zip with the Python standard library. Keep the existing artwork and speech files. Run these optional checks with Python Playwright and the named browsers installed, one at a time.

```sh
python3 playtest.py --installed --input tap
python3 playtest.py --installed --math
python3 playtest.py --desktop --width 1440 --height 900 --input drag
python3 playtest.py --desktop --width 1440 --height 900 --math
python3 playtest.py --installed --engine chromium --desktop --width 1366 --height 768 --input keys
python3 playtest.py --installed --engine chromium --desktop --width 1366 --height 768 --math
python3 playtest.py --engine chromium --recovery
```

The installed test runs the actual ZIP, waits for readiness, stops the helper, verifies that its port is closed and quits the browser. The file test opens the local document and quits. Both relaunch a new process with the same on-disk profile. Chromium starts in emulated offline mode. Playwright WebKit rejects even file and worker navigation in that mode, so the test sets a dead proxy, allows only the exact local entry point and enables offline emulation immediately after navigation. The installed test requires a service-worker response containing the exact game bytes. Both starting choices check a full cycle and its restart, exact speech, neutral replay, hints, retries, guidance, duplicate taps, the seven painted numerals, the equation and dots, and the two finish controls.

The three Read starts use tap, drag and keyboard respectively for two misses and a guided finish on each word and the road. Each plays all 30 clips and checks eleven launches, including a stand-in math activity to test the shared reward. The Count starts use reduced motion, check five launches and return home to start Read. Together the runs check layout at 1180×820, 1440×900 and 1366×768, drag interruptions, passing 5, keyboard focus and Enter on a gate.

The recovery run stops the sound clock in flight, on the road, during both models and during a stunt. It also checks the house reset, a broken picture and a voice failure on each starting choice. One large play button should repeat the interrupted step without spending a try or skipping a turn. Pass `--screens FOLDER` for captures.

These tests simulate touch or pointer input. Repeat the checklist on physical devices to verify the iPad Python helper, Safari and Home Screen storage, audio output and behavior after a device restart.

The scene uses Canvas 2D with original pre-rendered 3D models. The art sources are in `studio`. To render a model with Blender 4.3 and ImageMagick, run `sh studio/render truck` and rebuild. The superhero, robot, Dr. Goo, vehicles, pictures and race lettering were created for this example. The robot and doctor are distinct synthesized voices made with [Qwen3-TTS](https://github.com/QwenLM/Qwen3-TTS) 1.7B (Apache 2.0) and original lines. Each voice was invented from a written description, then reused for every line. Neither copies a real person. Each slow take stretches a single pronunciation: *sun* in three overlapping regions, *run* in two so that **r** glides into the vowel. The vowel-to-nasal change falls near 1.36 seconds in both. In *sun*, the vowel starts near 0.64 seconds. The **r** of *robot* is held from 1.83 to 2.36 seconds, while its truck lights up. The runtime needs neither a speech model nor system voices.
