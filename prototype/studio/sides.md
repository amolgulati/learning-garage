# Drawing the unlockable vehicles in the stunt

The pictures are in `prototype/art/`. Racers are `racerRex`, `racerNova`, `racerCinder` and `racerVolt`. Vehicles are `rideDino` (Chomper), `rideStar` (Star Jet), `rideLavat` (Lava Crusher) and `rideThunder`, each with a `Side` view for the stunt.

`rig()` in `mockup/src/race.js` draws with the ground at y = 110. In those units, 60 pixels is one model unit. Every side view goes at `sprite(name, 0, -46, 504)`, in place of `body`. Wheels, as x, y and width:

| Vehicle | Wheel picture | Back | Front |
| --- | --- | --- | --- |
| Chomper, Lava Crusher | `wheel` | -109, 42, 139 | 109, 42, 139 |
| Thunder | `rideThunderWheel` | -120, 60, 103 | 123, 66, 91 |
| Star Jet | none, it hovers | | |

To make them again, run `python prototype/studio/sides.py dino star lavat thunder wheel` from the repository root, with Python 3.11 and `bpy` 4.3. Images go to `art/`.
