# Learning Garage

An offline game for early readers and counters. One mission a day, about 5 to 10 minutes.

Dr. Goo's machine is covering the stadium in slime. The player reads words and short sentences, builds words, counts, adds and takes away. Each answer launches a monster truck stunt and weakens the machine. At the end they pump up their ride, smash the slime and win a new racer, vehicle or place to race.

**It adjusts to the player.** The first turns find a starting level. After that, most turns practice the current step and some bring back older ones after 1, 3, 7, 14 and 30 days. A step opens the next one only after right answers without help on different days. Reading has 11 steps, with 67 words and 40 short sentences. Math has 10 steps, up to 20.

**It is kind.** No timers, lost lives or streaks. A player who needs help earns the same stunt and the same prize, and a grown-up page shows honestly what was done alone.

**It is private.** Everything runs on the device, with no accounts or analytics. The website only delivers the game and its updates. Progress never leaves the device.

Run `python3 mockup/build.py` and follow the [playtest guide](mockup/PLAYTEST.md). `python3 mockup/publish.py` builds the website copy in `docs/`, which GitHub Pages serves at <https://amolgulati.github.io/learning-garage/>.

The goal is to help an early reader use a familiar skill in a new situation, from sounding out a new word to solving an addition story with real toys.

## Read the plan

| Document | What it answers |
| --- | --- |
| [Game specification](GAME_SPEC.md) | What does a player see, hear and do? How does a session end? |
| [Learning progression](CURRICULUM.md) | What comes next in reading and math? What counts as independent progress? |
| [Research notes](RESEARCH.md) | Which decisions have supporting evidence? What needs testing? |
| [Roadmap](ROADMAP.md) | What is built, and what comes next? |
| [Contributor instructions](AGENTS.md) | How should a future coding session protect privacy and stay in scope? |

## Design commitments

- Start with iPad in landscape. Support a Mac with a mouse or trackpad from the first test.
- Use spoken prompts and large controls so a learner can play independently after adult setup.
- Alternate reading and math. Give useful help, preserve the reward and end on a win.
- Keep the game offline after setup. Keep player data on the device. No accounts, advertising, analytics or external services.
- Use original characters, vehicles, voices, artwork and stories.

The examples in these documents are fictional. Local curriculum references, individual learning records and private source materials stay outside this public repository. Research links are for readers of the documentation only.
