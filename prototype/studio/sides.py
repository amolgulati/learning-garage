"""Side views of the unlockable vehicles for the stunt, without wheels so the game can spin them.
Run from the repository root: python prototype/studio/sides.py dino star lavat thunder wheel"""
import sys
picked = [a for a in sys.argv[1:] if a != '--fast']
sys.argv = sys.argv[:1] + [a for a in sys.argv[1:] if a == '--fast']
src = open('prototype/studio/vehicles.py').read().split('spec=')[0]
exec(src)
def wheel(*a): pass  # The truck's wheel picture already fits these.
def only_body():
    # Thunder's wheels are drawn inline, so drop every part that belongs to one.
    thunder()
    for o in list(b.data.objects):
        if o.type != 'MESH': continue
        p = o.location
        for x, r in [(-2.0, .84), (2.05, .74)]:
            if abs(p.y) > 1.3 and math.hypot(p.x - x, p.z - r) < r and p.z < r * 1.95:
                b.data.objects.remove(o); break
def thunder_wheel():
    r = .84
    pipe(rubber,(0,.3,0),(0,-.33,0),r,.14);pipe(volt,(0,-.31,0),(0,-.36,0),r*.68,.02);pipe(ink,(0,-.34,0),(0,-.38,0),r*.56,.02)
    for k in range(5):
        a=k*2*pi/5;box(chrome,(sin(a)*r*.32,-.4,cos(a)*r*.32),(.13,.08,r*.6),.03,(0,a,0))
    ball(chrome,(0,-.4,0),(.13,.06,.13))
def clear():
    for o in list(b.data.objects):
        b.data.objects.remove(o)
for n in picked:
    clear()
    if n == 'wheel': thunder_wheel(); render('thunderWheel', 400, 400, 1.72, (0,0,0), 0, 0, True)
    else:
        {'dino': dino, 'star': star, 'lavat': lavat, 'thunder': only_body}[n]()
        render(n + 'Side', 1260, 900, 8.4, (0, 0, 2.6), 0, 0, True)
