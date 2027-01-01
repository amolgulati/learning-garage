# Prototype: hands-on turns and unlocks

A reference for building the next turns into the game in `mockup/`. It is not a second game. Delete this folder once its turns are in the main game.

Open `index.html` to play. Drag, fling and tap, or use the left and right arrows and Space. **Show everything** opens every racer and vehicle.

- `index.html` holds all the behavior. New spoken lines use the device's voice as a placeholder, and the page loads fonts from Google. The real game must use recorded clips and bundled lettering.
- `check.js` plays a full mission by touch, mouse and keyboard in Chromium. Run `node prototype/check.js` with Playwright installed.
- `studio/` holds the original 3D models. They reuse the shapes in `mockup/studio/models.py`. Run them from the repository root, once `mockup/` is present, with Python 3.11 and `bpy` 4.3: `python prototype/studio/racers.py rex nova cinder volt`. Images go to `art/`.
- `art/` holds the pictures for the remaining steps, at game size. `studio/sides.md` says how to place them.
- `voices/` holds the recorded lines for the remaining steps, in the game's coach voice. `lengths.txt` has their entries for `mockup/src/sound.js`. Move each clip and its length into the game together, in the step that first plays it.
