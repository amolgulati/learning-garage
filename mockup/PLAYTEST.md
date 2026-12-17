# The Great Slime Showdown

Step 3, milestone 2 pairs **sun** with **run**. Both turns use the same short vowel, final sound and stunt. No progress or player information is stored.

## Start a private test

Use the [adult setup and offline checklist](offline/Read-me.txt). The Mac opens a local HTML file. On iPad, run the ZIP once in a local Python app and bookmark the address in Safari. Use the new `/reading/` bookmark. The previous `/garage/` bookmark keeps its original game. Keep the archive for recovery. Test each device in landscape with the volume up.

The helper binds only to this device and only returns four fixed setup resources. The service worker contains the complete HTML. Installation checks its SHA-256 digest before activation. The setup page asks the active worker for the document, checks the returned bytes again, then reports readiness. Games use no separate asset cache and no network fallback. Browser-managed worker update checks can only reach the loopback address. Deleting website data or storage eviction may require repeating setup. Install separately inside the Home Screen app if you use that icon.

## Two turns

1. Tap **Start**. The robot invites the player to slide the sounds together. The speaker repeats the direction without modeling the word. If no choice or control is tapped for eight seconds the robot offers the bulb once. There is no time limit.
2. Choose the **sun**, wait for the gate to open, then tap **Launch**. The truck waits for the player. Tap **Next** after the stunt.
3. Watch the single **r** truck light up for the beginning of *robot*. Now the direction shortens to “Your turn! Tap the picture that matches!” Give the child time to try **run**. Choose the running hero and tap **Launch**. **Replay** starts again with **sun**. Picture positions may change.
4. Try the **light bulb** or choose the other picture first. Watch the trucks come together during a continuous blend, then hear the word at natural speed. A supported retry keeps both gates available. Requesting another hint repeats the demonstration. Choosing the sock or resting hero after support leads to a modeled finish with just the matching gate active. Even here the speaker only repeats the direction. Tap the highlighted gate and launch the same stunt.

## Watch without coaching

- Does the player find Start, the pictures, the speaker, light bulb, Next and Launch independently?
- Do they look at all three letters and try the sounds before tapping?
- Do they try the second word without the bulb? Can they follow and join the stretch? Listen especially for a clear short vowel and no added vowel after either consonant.
- Does help change their strategy? Can they enjoy the jump and then stop comfortably?

Keep observations private. A picture match can come from guessing, recognizing print or hearing a model. It does not establish oral reading. If appropriate, try a different familiar-letter word on paper another day.

## Local development

Run `python3 build.py` to assemble Showdown.html and GarageReading.zip with the Python standard library. Keep the existing artwork and speech files. Run these optional checks with Python Playwright and the named browsers installed, one at a time.

```sh
python3 playtest.py --installed
python3 playtest.py --desktop --width 1440 --height 900
python3 playtest.py --installed --engine chromium --desktop --width 1366 --height 768
```

The installed test runs the actual ZIP, waits for readiness, stops the helper, verifies that its port is closed and quits the browser. The file test opens the local document and quits. Both relaunch a new process with the same on-disk profile. Chromium starts in emulated offline mode. Playwright WebKit rejects even file and worker navigation in that mode, so the test sets a dead proxy, allows only the exact local entry point and enables offline emulation immediately after navigation. The installed test requires a service-worker response containing the exact game bytes. Each run checks both questions, all sixteen audio clips, neutral replay, the distinct hint, retry, guidance and four launches. Pass `--screens FOLDER` for captures.

These tests simulate touch or pointer input on Linux. Repeat the checklist on physical devices to verify the iPad Python helper, Safari and Home Screen storage, audio output and behavior after a device restart.

The scene uses Canvas 2D with original pre-rendered 3D models. The art sources are in `studio`. To render a model with Blender 4.3 and ImageMagick, run `sh studio/render truck` and rebuild. The superhero, robot, Dr. Goo, vehicles, pictures and race lettering were created for this example. The robot and doctor are distinct synthesized voices made locally with blended Kokoro-82M voice styles and original lines. Each slow take stretches a single pronunciation in three overlapping regions. The consonant-to-vowel and vowel-to-nasal transitions occur near 0.64 and 1.36 seconds. The runtime needs neither a speech model nor system voices.
