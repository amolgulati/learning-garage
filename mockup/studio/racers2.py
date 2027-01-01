"""The second set of racers. Run from the repository root with Python 3.11 and bpy 4.3:
python mockup/studio/racers2.py icebox gizmo finn tiger zigzag sirzoom drake [--fast]
Images go to art/."""
import sys, time
picked = [a for a in sys.argv[1:] if a != '--fast']
sys.argv = sys.argv[:1] + [a for a in sys.argv[1:] if a == '--fast']
exec(open('mockup/studio/racers.py').read().split('for n in names:')[0])
fur = mat("dff3ff", 0, .6); frost = mat("7fd4ff", .05, .25); face = mat("3f74d8", 0, .45)
yellow = mat("ffc21a", .1, .25); stripe = mat("2a1740", 0, .45); tigr = mat("ff8a12", 0, .38); cream = mat("fff0cf", 0, .45)
shark = mat("2f7fd6", .1, .25); deep = mat("143f9a", .1, .3); alien = mat("a6f03c", 0, .3); alien2 = mat("5fb81c", 0, .35)
royal = mat("3a36e0", .15, .25); crimson = mat("d3143c", .1, .28); maroon = mat("7c0f2e", .1, .35)

def hands(m, x, z, y=-.55):
    for i in [-1, 1]: ball(m, (i * x, y, z), .34)

def membrane(m, points, thick=.07):
    me = b.data.meshes.new('wing'); me.from_pydata(points, [], [range(len(points))]); me.update()
    o = b.data.objects.new('wing', me); scene.collection.objects.link(o); me.materials.append(m)
    mod = o.modifiers.new('thick', 'SOLIDIFY'); mod.thickness = thick; mod.offset = 0

def torso(m, front, belt):
    ball(m, (0, 0, 1.45), (.76, .56, .8)); ball(front, (0, -.22, 1.42), (.52, .42, .6)); pipe(belt, (0, 0, .92), (0, 0, 1.08), .66, .06)

def scarf(m, n):
    pipe(m, (0, 0, 2.0), (0, 0, 2.24), .74, .1); ball(m, (-1.12, .5, 1.9), (1.3, .13, .3), (0, .22, .1)); ball(n, (-1.0, .55, 1.58), (1.15, .13, .22), (0, .46, .07))

def icebox():
    # yeti with snow goggles and a red scarf
    ball(fur, (0, .05, 3.3), (1.4, 1.15, 1.3)); ball(face, (0, -.52, 3.1), (1.04, .8, .86))
    for k in range(13):
        a = pi * (k / 12 - .5) * 1.75
        cone(fur, (sin(a) * 1.05, -.25, 3.3 + cos(a) * 1.0), (sin(a) * 1.62, -.4, 3.3 + cos(a) * 1.55), .34)
    for i in [-1, 1]:
        cone(frost, (i * .8, .1, 4.1), (i * 1.45, .1, 4.95), .3, 0, 7)
        cone(white, (i * .33, -1.18, 2.72), (i * .35, -1.24, 3.06), .11)
    eyes(-1.1, 3.25, .43, .32, .35, shark, white, .36)
    ball(ink, (0, -1.32, 2.98), (.17, .1, .11)); box(ink, (0, -1.15, 2.7), (.95, .28, .12), .05)
    torso(fur, frost, chrome)
    for k in range(5): cone(fur, (-.44 + k * .22, -.45, 1.35), (-.5 + k * .25, -.66, 1.0), .17)
    scarf(red, crimson); boots(face, frost, white, fur); arm(-1, fur, red, face, False, .3); arm(1, fur, red, face, True, .3)

def gizmo():
    # round robot with a screen face and a spring antenna
    box(yellow, (0, 0, 3.3), (2.7, 2.0, 2.1), .55); box(chrome, (0, -.72, 3.28), (2.3, .8, 1.65), .36); box(ink, (0, -.95, 3.28), (2.0, .6, 1.38), .3)
    for i in [-1, 1]:
        box(glow, (i * .46, -1.27, 3.44), (.5, .1, .56), .2, (0, -i * .1, 0)); box(ink, (i * .5, -1.29, 3.78), (.8, .14, .2), .05, (0, -i * .42, 0))
        pipe(red, (i * 1.3, 0, 3.3), (i * 1.62, 0, 3.3), .48, .1); pipe(chrome, (i * 1.6, 0, 3.3), (i * 1.7, 0, 3.3), .28, .03)
    tube(glow, [(-.42, -1.26, 2.92), (0, -1.27, 2.78), (.42, -1.26, 2.92)], .06)
    pipe(chrome, (0, 0, 4.3), (0, 0, 4.85), .09, .02)
    for k in range(3): pipe(steel, (0, 0, 4.4 + k * .15), (0, 0, 4.46 + k * .15), .2, .02)
    ball(neon, (0, 0, 5.0), .24)
    box(yellow, (0, 0, 1.5), (1.5, 1.1, 1.25), .3); box(ink, (0, -.52, 1.6), (.9, .16, .62), .1)
    for k, m in enumerate([neon, gold, lime]): ball(m, (-.27 + k * .27, -.62, 1.72), .1)
    for k in range(4): box(glow, (-.27 + k * .18, -.61, 1.42), (.11, .06, .1 + .06 * k), .02)
    pipe(chrome, (0, 0, 2.05), (0, 0, 2.35), .42, .06); pipe(chrome, (0, 0, .85), (0, 0, 1.0), .6, .05)
    boots(red, ink, chrome, steel, .52); arm(-1, steel, red, yellow, False, .17); arm(1, steel, red, yellow, True, .17)

def finn():
    # shark racer with a tall fin and a big grin
    ball(shark, (0, 0, 3.35), (1.3, 1.15, 1.25)); ball(shark, (0, -.7, 3.15), (1.05, .85, .72)); ball(white, (0, -.62, 2.72), (1.02, .88, .56))
    ball(ink, (0, -1.1, 2.82), (.82, .5, .3))
    for k in range(-3, 4):
        cone(white, (k * .22, -1.5 + abs(k) * .09, 3.02), (k * .22, -1.53 + abs(k) * .09, 2.78), .12, 0, 8)
        if k > -3: cone(white, (k * .22 - .11, -1.44 + abs(k) * .07, 2.58), (k * .22 - .11, -1.46 + abs(k) * .07, 2.8), .1, 0, 8)
    eyes(-1.02, 3.62, .52, .31, .33, gold, deep, .42)
    for i in [-1, 1]:
        ball(ink, (i * .2, -1.52, 3.34), (.06, .05, .05))
        for k in range(3): box(deep, (i * (1.17 - k * .03), -.45 + k * .24, 2.95), (.12, .07, .42), .03)
        cone(deep, (i * 1.0, .2, 3.3), (i * 1.95, .6, 3.55), .42, 0, 4)
    for y, z, s in [(.1, 4.35, 1.05)]: cone(deep, (0, y - .1, z - .2), (0, y + .65, z + s * .82), .62, .05, 4)
    torso(shark, white, gold); box(orange, (-.52, -.28, 1.6), (.4, .62, 1.0), .14); box(orange, (.52, -.28, 1.6), (.4, .62, 1.0), .14)
    tube(shark, [(0, .5, 1.1), (1.0, .8, .9), (1.75, .55, 1.3)], .25); cone(deep, (1.7, .55, 1.2), (2.2, .5, 2.15), .3, 0, 4); cone(deep, (1.7, .55, 1.3), (2.35, .5, .85), .24, 0, 4)
    boots(orange, ink, gold, shark); arm(-1, shark, gold, shark, False); arm(1, shark, gold, shark, True)

def tiger():
    # tiger in a blue racing suit
    ball(tigr, (0, 0, 3.3), (1.38, 1.12, 1.22)); ball(cream, (0, -.72, 2.85), (.74, .62, .46))
    for i in [-1, 1]:
        ball(tigr, (i * .95, .05, 4.25), (.46, .28, .46)); ball(cream, (i * .95, -.16, 4.22), (.27, .14, .28)); ball(stripe, (i * 1.03, .1, 4.5), (.34, .2, .24))
        ball(cream, (i * .28, -1.22, 2.85), (.36, .26, .27)); ball(cream, (i * 1.08, -.45, 2.85), (.38, .5, .42))
        for k in range(3): box(stripe, (i * (1.2 - k * .03), -.5, 3.55 - k * .32), (.56, .5, .13), .05, (0, i * (.35 - k * .25), 0))
        cone(white, (i * .24, -1.34, 2.72), (i * .25, -1.38, 2.42), .09)
    for k, (x, z, r) in enumerate([(0, 4.2, 0), (-.3, 4.15, -.25), (.3, 4.15, .25)]): box(stripe, (x, -.62, z), (.15, .8, .5 if x == 0 else .38), .06, (.55, r, 0))
    eyes(-1.0, 3.38, .47, .33, .35, lime, stripe, .44)
    ball(rose, (0, -1.5, 3.02), (.2, .12, .13)); tube(ink, [(-.34, -1.4, 2.76), (0, -1.47, 2.68), (.34, -1.4, 2.76)], .045)
    torso(royal, white, gold); badge(gold, -.02, -.66, 1.5, .42)
    pipe(white, (0, 0, 1.98), (0, 0, 2.14), .66, .06)
    tube(tigr, [(0, .5, 1.1), (1.1, .8, .8), (1.85, .5, 1.3), (1.95, .35, 2.0)], .2); ball(stripe, (1.95, .34, 2.1), (.26, .25, .32))
    boots(white, gold, royal, royal); arm(-1, royal, white, tigr, False); arm(1, royal, white, tigr, True)

def zigzag():
    # three-eyed alien in an orange flight suit
    ball(alien, (0, 0, 3.35), (1.42, 1.1, 1.12)); ball(alien, (0, -.1, 2.85), (1.05, .95, .7))
    for x, z, s in [(-.68, 3.4, .36), (0, 3.74, .44), (.68, 3.4, .36)]:
        ball(white, (x, -.96, z), (s, .2, s)); ball(violet, (x * .94, -1.13, z - .02), (s * .6, .09, s * .64)); ball(ink, (x * .94, -1.19, z), (s * .36, .06, s * .46)); ball(white, (x * .94 - .08, -1.25, z + s * .25), .07)
    for i in [-1, 1]:
        box(alien2, (i * .72, -1.02, 3.84), (.74, .26, .17), .07, (0, -i * .45, 0))
        tube(alien2, [(i * .55, .1, 4.2), (i * .75, .1, 4.75), (i * 1.15, 0, 5.0)], .09); ball(pink, (i * 1.2, 0, 5.02), .25)
        ball(alien2, (i * 1.02, -.5, 2.9), (.16, .1, .12)); ball(alien2, (i * 1.14, -.3, 3.12), (.11, .09, .09))
    ball(ink, (.04, -.98, 2.72), (.5, .16, .2), (0, -.1, 0)); ball(rose, (.06, -1.06, 2.63), (.28, .1, .09)); box(white, (-.1, -1.1, 2.86), (.2, .1, .15), .03); box(white, (.22, -1.1, 2.87), (.2, .1, .15), .03)
    torso(orange, ink, chrome); pipe(chrome, (0, 0, 1.98), (0, 0, 2.2), .76, .08)
    for a, z, r in [(0, 1.78, .5), (0, 1.58, -.5), (0, 1.38, .5)]: box(glow, (a, -.66, z), (.5, .07, .11), .03, (0, r, 0))
    for i in [-1, 1]: pipe(chrome, (i * .5, .62, 1.2), (i * .5, .62, 2.2), .27, .1); cone(glow, (i * .5, .62, 1.2), (i * .55, .62, .5), .22)
    boots(white, violet, orange, orange); arm(-1, orange, chrome, alien, False); arm(1, orange, chrome, alien, True)

def sirzoom():
    # knight with a plume, a visor and a small shield
    ball(chrome, (0, 0, 3.3), (1.34, 1.15, 1.25)); box(ink, (0, -.78, 3.28), (1.9, .8, .72), .28)
    eyes(-1.06, 3.27, .42, .27, .28, shark, steel, .34)
    box(gold, (0, -.75, 3.78), (2.35, 1.0, .25), .1); box(gold, (0, -1.12, 3.2), (.16, .34, 1.2), .07); box(steel, (0, -.72, 2.68), (1.85, 1.1, .56), .22)
    for i in [-1, 1]:
        for k in range(3): box(ink, (i * (.3 + k * .22), -1.27 + k * .05, 2.68), (.08, .08, .3), .03)
        pipe(gold, (i * 1.24, -.1, 3.3), (i * 1.44, -.1, 3.3), .36, .06); ball(steel, (i * .92, 0, 1.98), (.45, .44, .4)); pipe(gold, (i * .92, -.3, 1.98), (i * .92, -.44, 1.98), .17, .03)
    pipe(gold, (0, .05, 4.4), (0, .05, 4.72), .2, .05)
    for k, (y, z, r) in enumerate([(-.1, 4.78, .36), (.2, 4.88, .4), (.55, 4.9, .38), (.85, 4.6, .33), (1.05, 4.25, .26)]): ball(crimson if k % 2 else red, (0, y, z), (r * 1.1, r, r * .95))
    torso(chrome, royal, gold)
    for k in range(5):
        a = k * 2 * pi / 5; cone(gold, (0, -.64, 1.5), (sin(a) * .36, -.64, 1.5 + cos(a) * .36), .15, 0, 12)
    ball(royal, (-.95, .6, 1.55), (1.1, .13, .75), (0, .3, .1))
    boots(steel, gold, royal, steel); arm(-1, steel, gold, chrome, False); arm(1, steel, gold, chrome, True)

def drake():
    # dragon king with wings, horns and a crown
    ball(crimson, (0, 0, 3.3), (1.25, 1.1, 1.08)); ball(crimson, (0, -.78, 2.98), (.92, .82, .58)); ball(yellow, (0, -.78, 2.68), (.8, .74, .36))
    box(ink, (0, -1.18, 2.79), (1.25, .66, .08), .04)
    for i in [-1, 1]:
        ball(maroon, (i * .3, -1.52, 3.25), (.15, .1, .12)); ball(ink, (i * .3, -1.6, 3.26), (.07, .05, .06)); cone(white, (i * .46, -1.42, 2.82), (i * .47, -1.46, 2.5), .12); cone(white, (i * .17, -1.52, 2.82), (i * .17, -1.56, 2.6), .08)
        tube(gold, [(i * .85, .2, 3.95), (i * 1.45, .3, 4.3), (i * 1.55, .2, 4.9)], .19); cone(gold, (i * 1.55, .2, 4.84), (i * 1.42, .1, 5.3), .19)
        for k in range(3): cone(maroon, (i * 1.05, -.05 + k * .2, 3.3 - k * .3), (i * 1.7, .3 + k * .1, 3.35 - k * .38), .24, 0, 4)
        bend, tip = (i * 1.5, .9, 3.3), (i * 2.3, .9, 3.0)
        membrane(yellow, [(x * i, .92, z) for x, z in [(.4, 1.9), (1.5, 3.3), (2.35, 3.0), (2.42, 1.75), (2.0, 2.05), (1.85, 1.35), (1.4, 1.75), (1.05, 1.15), (.7, 1.5)]])
        tube(maroon, [(i * .4, .7, 1.8), bend, tip], .11); cone(gold, (i * 1.48, .9, 3.25), (i * 1.6, .85, 3.75), .14)
        for end in [(i * 2.42, .9, 1.72), (i * 1.85, .9, 1.32)]: tube(maroon, [bend, Vector(bend).lerp(Vector(end), .5), end], .06)
    eyes(-.98, 3.6, .46, .32, .33, hot, maroon, .44)
    pipe(gold, (0, .05, 4.12), (0, .05, 4.42), .68, .05)
    for k in range(7):
        a = k * 2 * pi / 7 + pi; cone(gold, (sin(a) * .6, .05 + cos(a) * .6, 4.38), (sin(a) * .7, .05 + cos(a) * .7, 4.92), .2, 0, 8); ball(red if k % 2 else glow, (sin(a) * .69, .05 + cos(a) * .69, 4.28), .1)
    torso(crimson, yellow, gold)
    for k in range(3): box(gold, (0, -.64, 1.3 + k * .22), (.62 - .07 * abs(k - 1), .07, .07), .03)
    tube(crimson, [(0, .5, 1.1), (-1.0, .8, .7), (-1.75, .5, .85), (-2.0, .3, 1.3)], .22); cone(hot, (-1.98, .3, 1.2), (-2.15, .25, 1.85), .27, 0, 4)
    boots(maroon, gold, hot, crimson); arm(-1, crimson, gold, crimson, False); arm(1, crimson, gold, crimson, True)

for n in picked:
    t = time.time(); globals()[n](); render(n, 900, 990, 5.9, (0.05, -.2, 2.45), -11, 4, True); print(n, round(time.time() - t), flush=True)
