# The Great Slime Showdown

**One mission a day.** Dr. Goo's machine is covering the stadium in slime. Every reading or math turn earns a stunt and weakens the machine. Then comes the showdown: pump up the ride, pull it back and let go. Each mission wins a prize and ends with free play and a clear stop until tomorrow.

The game picks each turn from what the player has shown so far. It saves progress on the device and sends nothing anywhere.

## Start a private test

Build with `python3 build.py`, which needs only Python. Then follow `Read-me.txt` inside the ZIP. It is the adult setup and offline checklist, with this edition's file name and address filled in. On a Mac, open the local HTML file. On iPad, run the ZIP once in a local Python app and bookmark the address in Safari. Raise `EDITION` in `edition.py` whenever the game changes, and keep the archive for recovery. Test in landscape with the volume up.

Progress belongs to the browser and address. Editions installed on the same iPad share it in Safari. A Home Screen icon may keep its own copy. Clearing website data removes it, so copy the backup text from the grown-up page now and then.

The helper binds only to this device and only returns four fixed setup resources. The service worker contains the complete HTML. Installation checks its SHA-256 digest before activation. The setup page asks the active worker for the document, checks the returned bytes again, then reports readiness. Games use no separate asset cache and no network fallback. Browser-managed worker update checks can only reach the loopback address. Deleting website data or storage eviction may require repeating setup. Install separately inside the Home Screen app if you use that icon.

## Play from the website

Once `docs/` is live, the address is <https://amolgulati.github.io/learning-garage/>. Nothing needs to be installed first, and it works offline after the first visit.

1. On iPad, open the address in Safari and wait for **Ready to play**.
2. Use Share → **Add to Home Screen**, and leave **Open as Web App** on if it is shown.
3. Open the new **Garage** icon while online and wait for the title screen. Then always play from it. The icon and Safari keep separate progress, and Safari may clear a site that hasn't been used for a while.

To bring progress from an earlier copy, open the grown-up page there and copy the backup text. Then restore it on the grown-up page of the new copy.

GitHub delivers the files and, like any web host, can log a visitor's address. The game itself sends nothing. Saves are kept under the web address `amolgulati.github.io`, which any other site published there would share.

`python3 publish.py` rebuilds `docs/`. Merging that folder to `main` changes the live game, so do it only for an approved release. Other changes on `main` don't reach players. A new version downloads in the background when the game is opened online. It plays from a later opening, once the download has finished and passed its check, usually the next one. Progress stays as long as the browser keeps its storage. Each save records the edition that wrote it, so an older copy left open reloads instead of writing over a newer save. Two tabs saving at the same instant can still lose the last change on a browser that refuses storage locks. A damaged download is thrown away and the old version keeps working.

## A first mission

1. Tap **Play**. The robot and Dr. Goo each say a line. A tap skips one line at a time.
2. Play without coaching. Reading and math alternate. The first turns look for a starting level: the game moves up after a right answer and down after a miss.
3. After each answer, **Launch** plays a short stunt and the purple bar shrinks. It never grows back.
4. In the showdown, tap the ride five times, then pull it back and let go. A tap or Space works too.
5. Watch the prize appear. A new racer, ride or place is picked straight away.
6. Afterwards the title shows **See you soon**, and the garage stays open. Close the browser and open it again. The prize and the finished mission should still be there.
7. Come back the next day. A new mission is ready. If you picked the stadium, look for a different sky.

## In the garage

Tap the wheel on the title screen, or **Garage** after a mission. Try **Racers**, **Rides** and **Places**. Each tab shows the whole set. Tap a card to choose it and look for the check mark. A question mark means the prize is still locked. The stadium is always open.

On a Mac, use Left and Right to change tabs. Press Down to reach the cards, move with the arrows and press Enter or Space to choose. Press Up from the top row to return to the tabs.

Starting with mission 29, one racer or ride turns gold after each mission. Tap the chosen card again to switch between gold and the original colors. Close and reopen the game to check that the colors and place stay as you picked them. After all 24 gold prizes, every mission adds a trophy to the count in the garage.

## Turns to look for

- **Hear the first sound.** The robot says a word. Hit the letter it starts with.
- **Read a word.** Letter trucks show a word. Fling the tire at the picture that matches. The robot doesn't say the word first. Later turns have three pictures.
- **Build a word.** Hear a word and hit its sounds in order. *Ship* has three sounds, so **sh** is one block.
- **Read a sentence.** Read *The cat is on the bed.* and hit the picture that shows it. The other pictures are nearly the same, with one thing changed. Tap a word to hear it. The bulb reads the whole sentence and lights each word. Later turns have two sentences, and *it* in the second one means the animal in the first.
- **Count, add and take away.** Look at the groups, drive to the number and press **Stomp**. Driving past a number never answers. Once a step goes well, the objects hide behind a door and only the numbers show. They come back after a hint or a miss.
- **Make ten and teen numbers.** Ten-frames show the empty spaces, or a full ten and some more.

On any turn:

- The speaker repeats the question and gives nothing away.
- The bulb helps. So does a first miss. After a second miss the robot shows the answer and the player finishes the turn. A helped turn earns the same stunt and the same prize.
- Push the tire, pull it back or tap a target. On a keyboard, aim or drive with the arrows and press Space.
- A tiny drag, a second finger, or switching apps during a drag never answers.

## For grown-ups

Hold the gear on the title for two seconds and answer the question. Keyboards can press Enter on it. The question keeps young players out. It is not security.

The page shows the last seven days, one idea to try away from the screen, and what happened in each skill. You can change the level, choose a shorter or longer mission, allow one more mission today, and copy or restore a backup. A right answer means the word or number was matched in the game. It does not show that a word was read aloud.

## If the sound stops

A call, an alarm or switching apps can stop sound on iPad. If the lesson can't carry on by itself, a large play button appears. One tap repeats the current step without using a try. Try it during a counting model, after the first letter of a build, and during the showdown.

## Watch without coaching

- Does the player find Play, the speaker, the bulb and Launch alone?
- Is the level right after one or two missions? Look for mostly right answers with some effort. If it is wrong, change it on the grown-up page.
- Do they look at the letters and try the sounds before choosing?
- Is the mission the right length? Can they stop happily at the end?
- Which prize do they talk about?

Keep observations private. Try a familiar word on paper or a sum with real toys on another day.

## Local development

`node --test learner.test.mjs mission.test.mjs` checks how turns are chosen, with simulated players over 60 days. It also checks saving, and how long a mission takes for fast, slow and distracted players. Then build, and run the browser checks with Python Playwright, one at a time:

```sh
python3 playtest.py mission --installed
python3 playtest.py mission --desktop --width 1440 --height 900 --input drag --still
python3 playtest.py mission --installed --engine chromium --desktop --width 1366 --height 768 --input keys
python3 playtest.py content
python3 playtest.py recovery
python3 playtest.py recovery --engine chromium
python3 publish.py && python3 playtest_site.py
python3 playtest_crew.py --input tap
python3 playtest_crew.py --desktop --width 1440 --height 900 --input drag
python3 playtest_crew.py --desktop --width 1366 --height 768 --input keys
```

- **mission** plays whole missions over two made-up days with right answers, single misses and double misses. It checks that subjects alternate, controls never overlap, the slime machine never recovers, each mission wins one prize, and a reload keeps everything.
- **content** builds a turn from every reading and math step, loads damaged and very odd saves, uses the grown-up page and plays with storage blocked. It also reopens the game after a hint and at the last Launch, plays in two tabs, and crosses midnight.
- **recovery** stops the sound clock during every kind of step, breaks a picture and a voice, interrupts drags, and checks that a tap which restarts the sound does nothing else.
- **playtest_site.py** opens the website copy for the first time, wins a prize, reloads mid-turn, receives a good update with an older tab still open, then a damaged one, and plays offline. It also fails a first visit and tries again, as a Home Screen app. Add `--url` to run it on the live site without the updates.
- **playtest_crew.py** plays the launches, the showdown, all five kinds of prizes, the garage tabs and the slime smash, always from the installed ZIP.

Every run closes the browser and opens the game again with the network cut off, and fails on any outside request. `--installed` uses the real ZIP with its helper stopped. Lessons follow the sound clock, and the tests run that clock four times faster. Pass `--screens FOLDER` to save a picture of each kind of step.

These tests simulate touch. Check a physical iPad for touch, sound after an interruption, Home Screen storage and a device restart.

The scene uses Canvas 2D with original pre-rendered 3D models. The art sources are in `studio`. To render a model with Blender 4.3 and ImageMagick, run `sh studio/render truck` and rebuild. The superhero, robot, Dr. Goo, vehicles, pictures and race lettering were created for this example. The robot and doctor are distinct synthesized voices made with [Qwen3-TTS](https://github.com/QwenLM/Qwen3-TTS) 1.7B (Apache 2.0) and original lines. Each voice was invented from a written description, then reused for every line. Neither copies a real person. The runtime needs neither a speech model nor system voices.
