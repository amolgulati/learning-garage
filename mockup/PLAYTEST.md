# The Great Slime Showdown

Step 2 is one replayable matching turn. There are no accounts, scores, saves or remote requests. The app contains its own art, lettering, speech and sound effects.

## Start a private test

**Mac** • Download the HTML file. If you have the ZIP instead, unzip it first. Open the HTML file in Safari or Chrome. Turn up the volume and click **Start** to enable sound. The file can be opened again with Wi-Fi off.

**iPad Safari** • Use landscape and turn up the volume. To avoid a document preview that can't play interactive HTML, open the file through a local file server. Two setup options follow.

- **On the iPad alone** • In an iPad local web server app that can serve a folder from Files, select a folder containing only the HTML file. Start local serving and open the app's loopback address in Safari, for example `http://127.0.0.1:8765/Showdown.html` if the app uses port 8765. Once the page is open it can run offline. For a cold start, reopen the local server first. The server must stay available long enough for Safari to load the file.
- **From a Mac with Python 3** • Connect both devices to the same trusted private Wi-Fi. Put only the game HTML into an empty folder, then open Terminal in that folder. Look up the Mac's Wi-Fi IP address under System Settings → Wi-Fi → Details → TCP/IP. Replace MAC_IP with that address in `python3 -m http.server 8765 --bind MAC_IP`. Open `http://MAC_IP:8765/Showdown.html` in Safari on the iPad, substituting the address again. Press Control-C on the Mac after the title appears. Other devices on that network can access the folder while the command runs. Internet access is unnecessary. Restart the command if Safari reloads or discards the page.

An installed offline iPad app and reliable offline relaunch from Safari's cache are outside this test. Try the volume, speaker replay and targets on the actual device before handing it over.

## One turn

1. Tap **Start**. The robot introduces the problem and asks for a picture. The speaker repeats the neutral direction. There is no countdown.
2. Choose the **sun** to open the gate. Wait for **Launch**. The stunt should wait as long as the player wants.
3. Tap **Launch**, watch the jump and listen for Dr. Goo. **Replay** repeats the introduction and question. Picture positions may change.
4. Choose the **sock**. Watch the trucks move together and listen for one uninterrupted /s/ → /ʌ/ → /n/, then the word at natural speed. Try the sun, or choose the sock again to get a modeled finish. Tap the highlighted sun and launch the same stunt.

## Watch without coaching

- Does the player find Start, the pictures, the speaker and Launch independently?
- Do they look at all three letters and try the sounds before tapping?
- Can they follow and join the stretch? Listen especially for a clear short vowel and no added vowel after either consonant.
- Does help change their strategy? Can they enjoy the jump and then stop comfortably?

Keep observations private. A picture match can come from guessing, recognizing print or hearing a model. It does not establish oral reading. If appropriate, try a different familiar-letter word on paper another day.

## Local development

Run `python3 build.py` in this directory to assemble the self-contained HTML. Only the Python standard library is needed. Editing the game does not require rendering the art. An optional smoke test uses Python Playwright with WebKit installed. Run `python3 playtest.py` for touch and add `--desktop --width 1440 --height 900` for a pointer. The script loads the file, switches the context offline and exercises independent, replay, guided and supported paths. Pass `--screens FOLDER` to capture frames outside the repository.

The scene uses Canvas 2D with original pre-rendered 3D models. The art sources are in `studio`. To render a model with Blender 4.3 and ImageMagick, run `sh studio/render truck` and rebuild. The superhero, robot, Dr. Goo, vehicles, pictures and race lettering were created for this example. The robot and doctor are distinct synthesized voices made locally with blended Kokoro-82M voice styles and original lines. The slow take stretches a single pronunciation in three overlapping regions. Its consonant-to-vowel and vowel-to-nasal transitions occur near 0.64 and 1.36 seconds. The runtime needs neither a speech model nor system voices.
