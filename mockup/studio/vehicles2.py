"""The second set of rides. Run from the repository root with Python 3.11 and bpy 4.3:
python mockup/studio/vehicles2.py plow robo shark claw saucer castle wagon [--fast]
Each makes the garage picture and a side view without wheels, which the game adds and spins.
Images go to art/."""
import sys, time
picked = [a for a in sys.argv[1:] if a != '--fast']
sys.argv = sys.argv[:1] + [a for a in sys.argv[1:] if a == '--fast']
exec(open('mockup/studio/vehicles.py').read().split('spec=')[0])
exec(open('mockup/studio/racers2.py').read().split('exec(')[1].split('\n', 1)[1].split('def hands(')[0])
exec('def membrane(' + open('mockup/studio/racers2.py').read().split('def membrane(')[1].split('def torso(')[0])
real_wheel = wheel

def chassis(m=ink, trim=gold):
    box(m, (0, 0, 1.72), (4.6, 2.1, .55), .2)
    for j in [-1, 1]:
        for x in [-1.75, 1.75]:
            pipe(ink, (x, -1.6, 1.13), (x, 1.6, 1.13), .18); pipe(trim, (x * .6, j * 1.2, 1.9), (x, j * 1.45, 1.12), .12); wheel(x, j * 1.57, 1.14, j)

def plow():
    # snow plow with ice spikes
    chassis(); box(frost, (-.2, 0, 2.3), (5.0, 2.6, .85), .28); box(white, (-.2, 0, 2.68), (5.05, 2.66, .22), .1)
    box(shark, (.35, 0, 3.4), (2.3, 2.35, 1.3), .35); box(glass, (.5, 0, 3.52), (2.2, 2.42, .75), .2); box(white, (.3, 0, 4.1), (2.5, 2.5, .3), .14)
    box(steel, (-1.75, 0, 3.0), (1.6, 2.3, .6), .14)
    for x, y, h in [(-2.2, -.6, 1.3), (-1.6, .1, 1.75), (-2.2, .65, 1.2), (-1.25, -.7, 1.1), (-1.25, .75, 1.2)]: cone(frost if h < 1.5 else glow, (x, y, 3.1), (x - .15, y * 1.15, 3.2 + h), .4, .03, 6)
    for k in range(5):
        a = -.75 + k * .36; box(orange if k % 2 else gold, (3.05 + .34 * abs(a) ** 1.5, 0, 1.75 + k * .36), (.24, 3.1, .42), .07, (0, a * .55, 0))
    box(steel, (3.28, 0, 1.5), (.5, 3.2, .2), .06)
    for j in [-1, 1]: box(orange, (3.14, j * 1.55, 2.4), (.42, .14, 1.9), .09); box(gold, (3.14, j * 1.64, 2.4), (.2, .06, 1.5), .04)
    for j in [-1, 1]:
        pipe(chrome, (2.0, j * .8, 1.9), (3.05, j * .8, 2.1), .17, .03); box(shark, (1.9, j * .85, 3.0), (.9, .6, .36), .12); box(lamp, (2.36, j * .85, 3.0), (.1, .46, .24), .05)
        for k in range(4): cone(white, (-1.9 + k * 1.1, j * 1.3, 2.62), (-1.9 + k * 1.1, j * 1.34, 2.1 - .12 * (k % 2)), .17)
    for y in [-.7, .7]: pipe(orange, (.3, y, 4.2), (.3, y, 4.5), .2, .06)

def robo():
    # rover with a robot face, arms and a dish
    chassis(ink, chrome); box(yellow, (-.1, 0, 2.3), (4.9, 2.6, .9), .3); box(ink, (-.1, 0, 2.3), (4.5, 2.68, .3), .1)
    box(yellow, (.5, 0, 3.55), (2.5, 2.3, 1.55), .42); box(ink, (1.55, 0, 3.55), (.6, 1.95, 1.1), .24)
    for j in [-1, 1]:
        box(glow, (1.87, j * .45, 3.68), (.08, .46, .42), .14); box(ink, (1.9, j * .48, 3.98), (.14, .75, .17), .05, (j * .35, 0, 0))
        box(ink, (.35, j * 1.13, 3.55), (1.3, .12, .9), .2); box(glow, (.35 , j * 1.2, 3.62), (.9, .05, .3), .1)
        for k, m in enumerate([neon, gold, lime, glow]): ball(m, (-1.6 + k * .42, j * 1.36, 2.32), .12)
        pipe(red, (-.9, j * 1.1, 3.3), (-.9, j * 1.5, 3.3), .36, .08); tube(steel, [(-.9, j * 1.45, 3.3), (.3, j * 1.75, 2.9), (1.9, j * 1.5, 2.85)], .16)
        pipe(red, (1.75, j * 1.5, 2.85), (2.1, j * 1.45, 2.85), .28, .06)
        for d in [-1, 1]: tube(chrome, [(2.1, j * 1.45, 2.85), (2.45, j * 1.45, 2.85 + d * .38), (2.85, j * 1.45, 2.85 + d * .12)], .1)
    tube(glow, [(1.9, -.35, 3.28), (1.92, 0, 3.17), (1.9, .35, 3.28)], .05)
    lights(2.38, 2.35, .8, .5, .3); box(chrome, (2.35, 0, 1.9), (.45, 2.6, .32), .12)
    pipe(chrome, (-1.7, 0, 2.7), (-1.7, 0, 3.9), .14, .03); cone(white, (-1.66, 0, 3.95), (-1.25, 0, 4.4), .2, .78); ball(red, (-1.1, 0, 4.55), .16)
    pipe(chrome, (.6, 0, 4.3), (.6, 0, 4.9), .07, .02); ball(neon, (.6, 0, 5.0), .2)

def shark_():
    # shark truck with a tall fin, gills and teeth
    chassis(ink, gold); box(deep, (-.2, 0, 2.25), (4.7, 2.5, .7), .3); ball(shark, (-.1, 0, 2.95), (3.3, 1.38, .98)); ball(white, (.9, 0, 2.35), (2.3, 1.22, .52))
    ball(shark, (2.35, 0, 3.05), (1.35, 1.1, .62)); ball(ink, (2.5, 0, 2.5), (.98, 1.0, .26))
    for j in [-1, 1]:
        for k in range(6):
            a = .2 + k * .27; x, y = 2.35 + 1.1 * cos(a), j * 1.02 * sin(a)
            cone(white, (x, y, 2.74), (x + .03, y * 1.03, 2.42), .14, 0, 8); cone(white, (x - .1, y, 2.3), (x - .08, y * 1.03, 2.56), .11, 0, 8)
        ball(white, (1.72, j * .95, 3.42), (.34, .24, .3)); ball(gold, (1.8, j * 1.1, 3.42), (.2, .12, .21)); ball(ink, (1.84, j * 1.17, 3.43), (.1, .07, .15)); box(deep, (1.72, j * 1.02, 3.72), (.86, .34, .16), .06, (0, .3, 0))
        for k in range(3): box(deep, (.9 - k * .3, j * 1.34, 2.85), (.1, .14, .55), .04, (0, .2, 0))
        cone(deep, (.1, j * 1.1, 2.7), (-1.2, j * 2.1, 2.3), .5, .05, 4)
        pipe(chrome, (-2.0, j * .85, 2.6), (-2.6, j * .95, 3.3), .2, .05); cone(hot, (-2.55, j * .95, 3.25), (-3.05, j * 1.0, 3.8), .2)
    ball(glass, (.35, 0, 3.72), (1.1, .82, .52))
    cone(deep, (-.8, 0, 3.55), (-1.7, 0, 5.3), .95, .06, 4); cone(deep, (-2.9, 0, 2.9), (-4.0, 0, 4.3), .45, .05, 4); cone(deep, (-2.9, 0, 2.8), (-3.8, 0, 2.0), .36, .05, 4)

def claw():
    # tiger truck: striped body, ears and big claws on the bumper
    chassis(ink, white); box(tigr, (-.2, 0, 2.35), (5.0, 2.6, .95), .35); box(tigr, (-.55, 0, 3.3), (2.9, 2.35, 1.35), .45); box(glass, (-.4, 0, 3.42), (2.7, 2.43, .75), .22); box(tigr, (-.55, 0, 3.98), (3.0, 2.45, .3), .14)
    ball(tigr, (2.25, 0, 2.95), (1.1, 1.25, .95)); ball(cream, (3.0, 0, 2.62), (.5, .72, .42)); ball(rose, (3.38, 0, 2.86), (.17, .24, .15))
    for j in [-1, 1]:
        ball(tigr, (1.95, j * .85, 3.9), (.26, .42, .44)); ball(cream, (2.12, j * .85, 3.87), (.15, .25, .27))
        ball(white, (2.95, j * .55, 3.32), (.24, .32, .33)); ball(lime, (3.1, j * .57, 3.32), (.14, .2, .22)); ball(ink, (3.18, j * .57, 3.32), (.09, .1, .17)); box(stripe, (2.95, j * .56, 3.68), (.34, .72, .15), .06, (j * .4, 0, 0))
        cone(white, (3.22, j * .32, 2.45), (3.28, j * .33, 2.05), .12)
        for k in range(5): box(stripe, (-2.1 + k * .85, j * 1.3, 2.45 - .03 * (k % 2)), (.2, .1, .72), .05, (0, .28 * (-1) ** k, 0))
        for k in range(3): box(stripe, (2.05, j * 1.2, 3.25 - k * .28), (.55, .14, .11), .04, (0, .3 - k * .2, 0))
        box(tigr, (2.6, j * 1.0, 1.95), (1.1, .85, .55), .24)
        for k in range(3): tube(white, [(3.1, j * 1.0 + (k - 1) * .27, 2.0), (3.45, j * 1.0 + (k - 1) * .27, 1.95), (3.62, j * 1.0 + (k - 1) * .27, 1.62)], .09)
    for k in range(4): box(stripe, (-1.7 + k * .75, 0, 4.1), (.2, 2.1, .12), .05)
    tube(tigr, [(-2.6, 0, 2.5), (-3.4, 0, 2.9), (-3.5, 0, 3.8), (-3.1, 0, 4.3)], .22); ball(stripe, (-3.05, 0, 4.38), (.34, .27, .3))

def saucer():
    # flying saucer with a dome and a ring of lights
    ball(violet, (0, 0, 1.85), (3.5, 2.5, .62)); ball(chrome, (0, 0, 2.08), (3.3, 2.35, .52)); ball(purple, (0, 0, 2.3), (2.3, 1.75, .5)); ball(glass, (0, 0, 2.75), (1.45, 1.2, 1.1)); ball(glow, (.5, -.85, 3.2), (.3, .12, .2))
    for k in range(14):
        a = k * 2 * pi / 14; ball([glow, pink, gold][k % 3], (3.15 * cos(a), 2.25 * sin(a), 2.22), .19)
    pipe(chrome, (0, 0, 1.0), (0, 0, 1.45), 1.15, .12); pipe(glow, (0, 0, .88), (0, 0, 1.05), .95, .06)
    for x, y in [(1.9, 1.2), (1.9, -1.2), (-1.9, 1.2), (-1.9, -1.2)]: pipe(navy, (x, y, 1.15), (x, y, 1.5), .5, .08); pipe(glow, (x, y, 1.03), (x, y, 1.17), .4, .04)
    pipe(chrome, (0, 0, 3.75), (0, 0, 4.2), .1, .03); ball(pink, (0, 0, 4.35), .24)
    for j in [-1, 1]:
        cone(pink, (-2.0, j * 1.3, 2.3), (-3.6, j * 1.8, 3.6), .42, .05, 4); pipe(chrome, (-2.9, j * .7, 1.85), (-3.45, j * .7, 1.85), .36, .07); cone(glow, (-3.4, j * .7, 1.85), (-4.1, j * .7, 1.85), .28)

def castle():
    # rolling castle with towers and flags
    chassis(ink, gold); box(steel, (-.1, 0, 2.3), (5.0, 2.6, .85), .18); box(royal, (-.1, 0, 2.0), (5.05, 2.66, .22), .08); box(steel, (-.45, 0, 3.2), (3.0, 2.2, 1.2), .15)
    for x in [-1.75, -1.1, -.45, .2, .85]:
        for j in [-1, 1]: box(chrome, (x, j * .98, 3.98), (.38, .32, .4), .07)
    for x, h, m in [(-2.1, 4.0, royal), (1.35, 3.75, crimson)]:
        for j in [-1, 1]:
            pipe(chrome, (x, j * .95, 2.4), (x, j * .95, h), .52, .06); pipe(gold, (x, j * .95, h - .08), (x, j * .95, h + .06), .58, .04); cone(m, (x, j * .95, h), (x, j * .95, h + 1.0), .62); box(ink, (x, j * 1.46, h - .62), (.24, .1, .5), .1)
    pipe(gold, (-.4, 0, 3.8), (-.4, 0, 5.3), .06, .02); box(crimson, (-.82, 0, 5.05), (.8, .07, .42), .03)
    for j in [-1, 1]:
        box(glass, (-.4, j * 1.1, 3.25), (1.5, .1, .62), .2); badge(gold, -.45, j * 1.33, 2.38, .5); badge(white, -.9, j * 1.33, 2.38, .4)
        box(gold, (2.43, j * .85, 2.45), (.16, .62, .42), .08); box(lamp, (2.5, j * .85, 2.45), (.12, .44, .26), .05)
    box(mat("8a4a1f", 0, .5), (2.42, 0, 2.5), (.18, .9, .95), .1)
    for k in [-1, 0, 1]: box(gold, (2.53, k * .25, 2.5), (.06, .07, .85), .02)
    box(chrome, (2.55, 0, 1.85), (.6, 2.75, .32), .12)
    for k in range(-2, 3): cone(gold, (2.8, k * .52, 1.88), (3.35, k * .52, 1.92), .17, 0, 8)

def wagon():
    # dragon wagon with wings, horns and a flame tail
    chassis(ink, hot); box(maroon, (-.2, 0, 2.2), (4.8, 2.5, .7), .28); box(crimson, (-.3, 0, 2.75), (4.5, 2.45, .8), .35); ball(glass, (-.2, 0, 3.3), (1.3, .92, .68))
    tube(crimson, [(1.6, 0, 2.9), (2.1, 0, 3.4), (2.5, 0, 3.6)], .62); ball(crimson, (2.6, 0, 3.72), (.92, .88, .75)); ball(crimson, (3.25, 0, 3.5), (.78, .66, .42)); ball(yellow, (3.1, 0, 3.15), (.72, .58, .25)); box(ink, (3.35, 0, 3.3), (1.0, 1.05, .1), .04)
    for j in [-1, 1]:
        for k in range(3): cone(white, (3.0 + k * .32, j * (.58 - k * .08), 3.36), (3.0 + k * .32, j * (.6 - k * .08), 3.06), .1)
        ball(ink, (3.86, j * .25, 3.66), (.08, .1, .08)); ball(white, (2.88, j * .62, 4.0), (.3, .24, .3)); ball(hot, (3.0, j * .74, 4.0), (.18, .14, .2)); ball(ink, (3.06, j * .8, 4.0), (.09, .08, .15)); box(maroon, (2.9, j * .66, 4.3), (.72, .46, .15), .06, (0, .35, 0))
        tube(gold, [(2.2, j * .55, 4.2), (1.7, j * .8, 4.6), (1.35, j * .85, 5.1)], .16)
        membrane(yellow, [(x, j * y, z) for x, y, z in [(.6, 1.2, 2.9), (.1, 1.75, 4.9), (-2.1, 2.1, 4.9), (-2.75, 2.05, 3.9), (-2.05, 1.85, 4.05), (-1.95, 1.65, 3.3), (-1.3, 1.55, 3.6), (-1.0, 1.25, 2.9)]])
        tube(maroon, [(.6, j * 1.2, 2.9), (.1, j * 1.75, 4.9), (-2.15, j * 2.1, 4.9)], .12)
        for end in [(-2.75, 2.05, 3.9), (-1.95, 1.65, 3.3)]: tube(maroon, [(.1, j * 1.75, 4.9), (end[0] * .5, j * (end[1] + 1.75) / 2, (end[2] + 4.9) / 2 + .08), (end[0], j * end[1], end[2])], .07)
        for k in range(4): box(gold, (-1.7 + k * .8, j * 1.24, 2.5), (.5, .09, .15), .04, (0, .3, 0))
        box(hot, (2.1, j * .75, 2.3), (.3, .5, .3), .1)
    for x, z in [(-1.3, 3.2), (-1.9, 3.1)]: cone(hot, (x, 0, z - .2), (x - .3, 0, z + .75), .32)
    tube(crimson, [(-2.3, 0, 2.7), (-3.0, 0, 2.6), (-3.5, 0, 3.0)], .3); cone(lava, (-3.4, 0, 2.9), (-4.05, 0, 3.75), .36); cone(hot, (-3.4, 0, 2.95), (-3.8, 0, 3.4), .22)

shapes = {'shark': shark_}
for n in picked:
    t = time.time(); f = shapes.get(n) or globals()[n]
    wheel = real_wheel; f(); render(n, 1200, 900, 9.3 if n in ('wagon', 'shark') else 9.0, (0, 0, 2.3), 37, 9)
    wheel = lambda *a: None; f(); render(n + 'Side', 1260, 900, 8.4, (0, 0, 2.6), 0, 0, True)
    print(n, round(time.time() - t), flush=True)
