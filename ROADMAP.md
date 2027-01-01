# Roadmap and approval points

**Current state — Step 3, Build a word.** The [edition 7 playtest](mockup/PLAYTEST.md) keeps the alternating turns from milestone 4. Browser and device review are pending. Later milestones continue under the rules in [AGENTS.md](AGENTS.md). Hosting and deployment remain separate decisions.

### What to check in Build a word

- Try *sun* and *run* by pushing the tire toward a gate, pulling back in the opposite direction and tapping. Check the dotted aim, visible letters and feedback on landing. With reduced motion, skip the flight.
- Build *sun*, then *run*. Check the three shuffled blocks for each sound, the retry and the guided hit. Interrupt the sound after the first letter and check that it stays in place. Listen for the full stretch and the word before Launch.
- Count each truck once. Drive from 1 past 5 to 7 without answering. Move back to 5 and press **Stomp**. Check whether the player follows the spoken direction to stomp.
- Repeat with left and right arrows and Space. Check cancellation, two misses, guided finishes, the same reward and the switch of subjects on iPad and Mac. Progress storage and adaptation remain future work.

## Step 1 · Plan

The public plan covers [the game](GAME_SPEC.md), [the teaching sequence](CURRICULUM.md), [the evidence](RESEARCH.md) and [instructions for future work](AGENTS.md). Keep questions about individual learners and private materials outside the repository.

## Step 2. One interactive mockup

Once authorized, make one interactive HTML experience. Test the central moment on an iPad in landscape and support a Mac pointer from the outset. Use original, locally available visuals and voice prompts. The player should be able to finish without reading directions.

| State | What the player experiences |
| --- | --- |
| Start | A preset masked hero, robot and monster truck face Dr. Goo's slime-covered stadium. A large start control begins play. |
| One question | Three trucks show **s**, **u**, **n** in order. The robot invites the player to blend the sounds and pick the matching picture. Use two large picture gates, a sun and a sock. Offer a replay control. |
| Correct | The gate opens. Brief, specific encouragement leads to a large launch button. |
| Incorrect | Keep the same word. Highlight the letters as the robot smoothly joins the sounds. Allow another try. If needed, demonstrate and guide a successful choice. |
| Reward | The player taps to launch the truck over a ramp and through a foam barrier. Both paths earn the same stunt. Finish cleanly with a way to replay this example for testing. |

A picture choice tests interaction and matching. It cannot verify independent oral reading. Keep the prompt free of the answer until the player requests help or needs a demonstration.

**Stop here.** No second lesson, math bank, full garage, character creator, multiple villains, timer, playground, accounts, persistent progress, PIN, dashboard, curriculum engine or deployment in the mockup.

### Playtest and handoff

- On iPad, try the first run without coaching. Check whether the player notices Start, hears the direction and can use each target without accidental taps.
- Replay the instruction. Check that it repeats the question without solving it.
- Choose the sun first. Verify that launch waits for the player and the reward completes.
- On a fresh run, choose the sock. Check the hint, retry and guided finish. Confirm there is no penalty or dead end.
- On Mac, repeat both paths using a mouse or trackpad. Check sound, readability and layout.
- Observe whether the smooth blend is clear, whether the player stays with the task and whether the stunt feels worth repeating. Keep personal feedback private.

Give the owner short test instructions and stop. Refine this same interaction from feedback. Begin Step 3 only after the owner explicitly approves the mockup.

## Step 3 · Build in small pieces

These are milestones in the proposed order. Each can take several review cycles. Deliver one small change, give the owner a way to test it and wait for feedback before continuing.

| Milestone | First useful check |
| --- | --- |
| 1. Core play and offline startup | After adult setup, disconnect the network, close the browser and reopen. Check that the activity, voices and reward work on both devices. |
| 2. Reading and voice support | Try a new word using taught sounds. Check that the spoken model fades and replay stays distinct from a hint. |
| 3. Counting and addition | Count each stationary truck once and match the groups to a written expression. |
| 4. Alternating turns | Hints and retries stay on the same task. Next switches subjects after each stunt, including a guided finish. The house lets the player start fresh. |
| 5. Adaptation and local progress | Use synthetic attempts across practice days. Check independent and aided responses, review, step back and local persistence. |
| 6. Missions and showdowns | Try both lengths. Finish a slow, supported final turn and still win. |
| 7. Hero, garage and collection | Choose a fictional name and colors. Earn an item, reopen and confirm it remains available locally. |
| 8. Playground and adult controls | Verify the included free time after both completion paths. Check the final stunt, clear stopping point and PIN for extra time. |
| 9. Parent dashboard and backup | Check overrides and observations. Export a synthetic save, preview a restore and confirm a failed import leaves progress intact. |
| 10. Curriculum reports | Verify skill-level evidence, unassessed goals, weekly and monthly changes, and a printable offline PDF. |
| 11. More places, characters and lessons | Add one mission at a time. Check original designs, existing saves, learning clarity and performance. |

At each relevant milestone, verify that no game data leaves the device. Keep a record of what was actually tested and what still needs a device check. If a piece is pulling attention away from learning, pause and discuss a simpler version before expanding.

Hosting, release and any new subjects are separate decisions.
