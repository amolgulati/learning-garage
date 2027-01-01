"""Pictures for the word turns. Run from mockup: python studio/words.py cat hat ...

Needs the bpy package and Pillow. Every picture is built here from simple solids, so the
set matches the trucks. With no names it renders every word. --fast makes rough drafts.
"""
import sys
from pathlib import Path

names = [a for a in sys.argv[1:] if a[0] != '-']
fast = '--fast' in sys.argv
sys.argv = ['words', '--']
here = Path(__file__).resolve().parent
exec((here / 'models.py').read_text())
from bpy_extras.object_utils import world_to_camera_view
from PIL import Image

scene.cycles.samples = 12 if fast else 64
scene.cycles.use_denoising = not fast
black = mat('20222f', 0, 0.4)
brown = mat('a85a24'); tan = mat('e9b06b'); cream = mat('fff0cf'); dark = mat('6a3413')
pink = mat('ff7fae'); rose = mat('ff3f78'); green = mat('35b93c'); leafy = mat('1e8c36')
yellow = mat('ffc414'); sky = mat('39aaf5'); gray = mat('9aa6b8'); stone = mat('6d7a90')
skin = mat('f2b184'); purple = mat('9a4be8'); wood = mat('cf8a45'); silver = mat('c8d3e2', 0.6)
water = mat('4cc4ff', 0.1, 0.1); paper = mat('fffdf4', 0, 0.6)


def cone(m, a, c, r, top=0, n=48):
    d = Vector(c) - Vector(a)
    b.ops.mesh.primitive_cone_add(vertices=n, radius1=r, radius2=top, depth=d.length,
                                  location=Vector(a) + d * 0.5)
    return finish(m, d.to_track_quat('Z', 'Y').to_euler(), 0.02)


def ring(m, pos, big, small, rot=(0, 0, 0)):
    b.ops.mesh.primitive_torus_add(location=pos, major_radius=big, minor_radius=small,
                                   major_segments=64, minor_segments=20)
    return finish(m, rot)


def slab(m, points, depth=0.3, y=0, edge=0.07):
    """A flat outline in the picture plane, given some thickness."""
    n = len(points)
    vs = [(x, y - depth / 2, z) for x, z in points] + [(x, y + depth / 2, z) for x, z in points]
    fs = [tuple(range(n)), tuple(range(2 * n - 1, n - 1, -1))]
    fs += [(i, i + n, (i + 1) % n + n, (i + 1) % n) for i in range(n)]
    data = b.data.meshes.new('Slab')
    data.from_pydata(vs, [], fs)
    o = b.data.objects.new('Slab', data)
    scene.collection.objects.link(o)
    b.context.view_layer.objects.active = o
    b.ops.object.select_all(action='DESELECT')
    o.select_set(True)
    b.ops.object.mode_set(mode='EDIT')
    b.ops.mesh.select_all(action='SELECT')
    b.ops.mesh.normals_make_consistent(inside=False)
    b.ops.object.mode_set(mode='OBJECT')
    return finish(m, (0, 0, 0), edge)


def lathe(m, profile, pos=(0, 0, 0), rot=(0, 0, 0)):
    """Spin (radius, height) pairs around the vertical axis."""
    n = 64
    vs = [(r * cos(2 * pi * j / n), r * sin(2 * pi * j / n), z) for r, z in profile for j in range(n)]
    fs = [(i * n + j, i * n + (j + 1) % n, (i + 1) * n + (j + 1) % n, (i + 1) * n + j)
          for i in range(len(profile) - 1) for j in range(n)]
    data = b.data.meshes.new('Lathe')
    data.from_pydata(vs, [], fs)
    o = b.data.objects.new('Lathe', data)
    scene.collection.objects.link(o)
    b.context.view_layer.objects.active = o
    o.location = pos
    return finish(m, rot)


def arc(cx, cz, r, a0, a1, n=16, rz=None):
    """Points on a curve, in degrees from the right, going up."""
    return [(cx + r * cos(radians(a0 + (a1 - a0) * i / n)),
             cz + (rz or r) * sin(radians(a0 + (a1 - a0) * i / n))) for i in range(n + 1)]


def eyes(x, y, z, gap, r=0.13):
    for s in (-1, 1):
        ball(white, (x + s * gap, y, z), (r * 1.25, r * 0.7, r * 1.45))
        ball(black, (x + s * gap, y - r * 0.5, z), (r * 0.72, r * 0.5, r * 0.95))
        ball(white, (x + s * gap + r * 0.25, y - r * 0.95, z + r * 0.35), r * 0.25)


def eye(x, y, z, r=0.13):
    ball(white, (x, y, z), (r * 1.3, r * 0.6, r * 1.4))
    ball(black, (x + r * 0.2, y - r * 0.5, z), (r * 0.75, r * 0.4, r * 0.95))
    ball(white, (x + r * 0.45, y - r * 0.85, z + r * 0.35), r * 0.25)


def grin(x, y, z, w, m=None):
    tube(m or black, [(x - w, y, z + w * 0.4), (x, y - 0.03, z), (x + w, y, z + w * 0.4)], 0.035)


def smalltire(x, z, r=0.42, y=-0.8):
    for s in (1, -1):
        pipe(rubber, (x, s * y, z), (x, s * (y - 0.25), z), r, 0.07)
        pipe(silver, (x, s * (y - 0.24), z), (x, s * (y - 0.29), z), r * 0.55)


def four_legs(m, xs, top, r, foot=None, y=0.33):
    for x in xs:
        for s in (-1, 1):
            pipe(m, (x, s * y, 0.05), (x, s * y, top), r, 0.05)
            if foot:
                ball(foot, (x + 0.05, s * y, 0.08), (r * 1.25, r * 1.2, r * 0.7))


# short a
def w_map():
    for i in range(4):
        x = -1.35 + i * 0.9
        box([cream, paper][i % 2], (x, 0.0, 0), (0.94, 0.08, 2.2), 0.02, (0, 0, 0.35 * (-1) ** i))
    tube(sky, [(-1.5, -0.25, 0.7), (-0.7, -0.25, 0.25), (0.2, -0.25, 0.75), (1.5, -0.25, 0.35)], 0.09)
    for i in range(7):
        ball(red, (-1.3 + i * 0.3, -0.27, -0.75 + 0.22 * sin(i * 1.1) + i * 0.05), 0.07)
    for d in (-1, 1):
        box(red, (1.05, -0.3, -0.3), (0.62, 0.1, 0.16), 0.04, (0, d * 0.78, 0))
    for x, z in ((-1.0, -0.15), (0.3, -0.05)):
        cone(green, (x, -0.25, z), (x, -0.25, z + 0.5), 0.2)


def w_van():
    box(sky, (-0.35, 0, 1.3), (3.1, 1.6, 1.7), 0.25)
    box(sky, (1.35, 0, 0.95), (1.1, 1.6, 1.0), 0.25)
    slab(sky, [(1.0, 2.1), (1.15, 2.1), (1.75, 1.3), (1.0, 1.3)], 1.5)
    slab(glass, [(0.55, 1.95), (1.05, 1.95), (1.5, 1.35), (0.55, 1.35)], 1.66, 0, 0.04)
    for x in (-1.3, -0.35):
        box(glass, (x, 0, 1.68), (0.72, 1.66, 0.55), 0.08)
    box(white, (-0.1, 0, 0.98), (3.6, 1.64, 0.16), 0.04)
    box(stone, (0, 0, 0.5), (3.9, 1.64, 0.22), 0.08)
    ball(lamp, (1.88, -0.55, 0.95), (0.1, 0.18, 0.18))
    for x in (-1.15, 1.1):
        smalltire(x, 0.45, 0.45)


def w_fan():
    lathe(teal, [(0, 0), (0.85, 0), (0.85, 0.1), (0.25, 0.25), (0, 0.28)])
    pipe(teal, (0, 0, 0.2), (0, 0, 1.2), 0.13)
    pipe(teal, (0, 0.55, 2.15), (0, -0.1, 2.15), 0.34, 0.1)
    for i in range(4):
        a = i * pi / 2 + 0.5
        o = ball(yellow, (0.55 * sin(a), -0.28, 2.15 + 0.55 * cos(a)), (0.3, 0.06, 0.52), (0.25, a, 0))
    ball(red, (0, -0.38, 2.15), (0.2, 0.15, 0.2))
    for r in (1.15, 0.72):
        ring(silver, (0, -0.5, 2.15), r, 0.035, (pi / 2, 0, 0))
    ring(teal, (0, -0.28, 2.15), 1.2, 0.09, (pi / 2, 0, 0))
    for i in range(12):
        a = i * pi / 6
        pipe(silver, (0.2 * sin(a), -0.52, 2.15 + 0.2 * cos(a)), (1.17 * sin(a), -0.44, 2.15 + 1.17 * cos(a)), 0.018, 0)


def cat_head(x, y, z, m, s=1.0):
    ball(m, (x, y, z), (0.72 * s, 0.6 * s, 0.62 * s))
    for d in (-1, 1):
        cone(m, (x + d * 0.42 * s, y, z + 0.35 * s), (x + d * 0.56 * s, y, z + 0.98 * s), 0.27 * s)
        cone(pink, (x + d * 0.43 * s, y - 0.13 * s, z + 0.38 * s), (x + d * 0.54 * s, y - 0.1, z + 0.82 * s), 0.16 * s)
        for k in (-1, 0, 1):
            pipe(white, (x + d * 0.25 * s, y - 0.57 * s, z - 0.17 * s), (x + d * 0.95 * s, y - 0.5 * s, z - 0.15 * s + k * 0.13), 0.015, 0)
        ball(white, (x + d * 0.13 * s, y - 0.53 * s, z - 0.2 * s), (0.18 * s, 0.12 * s, 0.14 * s))
    ball(pink, (x, y - 0.66 * s, z - 0.09 * s), (0.08, 0.06, 0.06))
    eyes(x, y - 0.5 * s, z + 0.12 * s, 0.27 * s, 0.14 * s)


def w_cat():
    ball(orange, (0, 0.1, 0.85), (0.66, 0.6, 0.9))
    ball(white, (0, -0.35, 0.8), (0.36, 0.25, 0.6))
    for d in (-1, 1):
        pipe(orange, (d * 0.25, -0.42, 0.9), (d * 0.25, -0.5, 0.1), 0.16, 0.08)
        ball(white, (d * 0.25, -0.6, 0.1), (0.2, 0.26, 0.13))
        ball(orange, (d * 0.6, 0, 0.35), (0.3, 0.45, 0.35))
    tube(orange, [(0.5, 0.35, 0.3), (1.25, 0.3, 0.35), (1.35, 0.2, 1.05), (1.05, 0.2, 1.4)], 0.13)
    cat_head(0, -0.15, 2.0, orange)


def w_hat():
    lathe(red, [(0, 1.45), (0.8, 1.42), (0.92, 1.3), (0.82, 0.1), (0.82, 0)])
    lathe(red, [(0, 0), (1.5, -0.08), (1.62, 0.02), (1.5, 0.1), (0.8, 0.12)])
    lathe(yellow, [(0.84, 0.12), (0.9, 0.14), (0.93, 0.45), (0.86, 0.48)])


def w_bat():
    o = lathe(wood, [(0, -1.75), (0.24, -1.75), (0.25, -1.62), (0.13, -1.5), (0.12, -0.9), (0.2, -0.1), (0.36, 0.8), (0.4, 1.4), (0.33, 1.72), (0, 1.82)], rot=(0, 0.72, 0))
    lathe(red, [(0.14, -1.5), (0.15, -1.48), (0.155, -0.8), (0.14, -0.78)], rot=(0, 0.72, 0))
    ball(white, (-0.75, -0.3, 0.75), 0.42)
    for d in (-1, 1):
        tube(red, [(-0.75 + d * 0.3, -0.58, 1.02), (-0.75 + d * 0.13, -0.72, 0.75), (-0.75 + d * 0.3, -0.58, 0.48)], 0.022)


def w_pan():
    lathe(black, [(0, 0), (1.05, 0), (1.3, 0.38), (1.24, 0.4), (1.0, 0.08), (0, 0.08)])
    pipe(black, (1.2, 0, 0.32), (2.0, 0, 0.5), 0.12)
    pipe(red, (1.75, 0, 0.45), (2.95, 0, 0.7), 0.17, 0.08)
    ball(white, (-0.1, 0, 0.1), (0.72, 0.62, 0.1))
    ball(white, (0.35, -0.25, 0.1), (0.45, 0.4, 0.09))
    ball(yellow, (-0.1, 0, 0.2), (0.32, 0.32, 0.2))


def w_bag():
    box(purple, (0, 0, 0.95), (1.9, 0.95, 1.9), 0.3)
    box(pink, (0, -0.45, 0.62), (1.35, 0.3, 0.85), 0.14)
    box(yellow, (0, -0.62, 0.9), (1.0, 0.05, 0.07), 0.02)
    ring(yellow, (0.45, -0.66, 0.8), 0.08, 0.025, (pi / 2, 0, 0))
    tube(purple, [(-0.3, 0, 1.85), (-0.3, 0, 2.3), (0.3, 0, 2.3), (0.3, 0, 1.85)], 0.08)
    box(yellow, (0, -0.48, 1.45), (1.5, 0.05, 0.07), 0.02)
    for d in (-1, 1):
        box(pink, (d * 0.98, 0, 0.6), (0.25, 0.6, 0.75), 0.1)


# short i and o
def w_pin():
    cone(silver, (0.15, 0, 0.1), (-0.85, 0, -1.65), 0.07)
    lathe(red, [(0, 0), (0.55, 0), (0.55, 0.14), (0.3, 0.25), (0.24, 0.75), (0.5, 0.95), (0.5, 1.12), (0, 1.18)], (0.1, 0, 0), (0, 0.52, 0))


def w_fin():
    slab(stone, [(-1.1, 0)] + [(-0.75, 0.75), (-0.2, 1.45), (0.5, 1.95), (1.05, 2.1), (0.85, 1.5), (0.8, 0.9), (1.0, 0.3), (1.2, 0)], 0.34, 0, 0.12)
    lathe(water, [(0, 0.1), (1.9, 0.1), (2.0, 0), (1.9, -0.25), (0, -0.3)])
    for i in range(7):
        a = i * 0.9
        ball(white, (-1.1 + i * 0.38, -0.25, 0.1 + 0.05 * sin(a * 2)), (0.24, 0.14, 0.12))


def w_pig():
    ball(pink, (0, 0.1, 0.95), (1.15, 0.8, 0.8))
    four_legs(pink, (-0.6, 0.6), 0.6, 0.2, rose, 0.4)
    ball(pink, (0, -0.65, 1.35), (0.68, 0.5, 0.62))
    for d in (-1, 1):
        cone(rose, (d * 0.42, -0.65, 1.75), (d * 0.62, -0.95, 2.15), 0.25)
        ball(dark, (d * 0.11, -1.3, 1.25), (0.055, 0.04, 0.09))
    pipe(rose, (0, -1.0, 1.25), (0, -1.28, 1.25), 0.28, 0.08)
    eyes(0, -1.08, 1.6, 0.27, 0.11)
    tube(rose, [(1.05, 0.3, 1.1), (1.35, 0.2, 1.35), (1.25, 0.1, 1.05), (1.55, 0.1, 1.3)], 0.06)


def w_lid():
    lathe(stone, [(0.95, 0), (1.0, 0), (1.0, 0.9), (0.95, 0.9)], (0, 0, -1.3))
    lathe(stone, [(0, 0), (1.0, 0)], (0, 0, -1.3))
    for d in (-1, 1):
        tube(black, [(d * 0.98, 0, -0.65), (d * 1.4, 0, -0.65), (d * 1.4, 0, -0.95), (d * 0.98, 0, -0.95)], 0.07)
    lathe(red, [(0, 0.5), (0.5, 0.42), (0.95, 0.18), (1.15, 0), (1.1, -0.06), (0, 0.1)], (0, 0, 0.35), (0, -0.15, 0))
    ball(yellow, (-0.08, 0, 1.0), (0.22, 0.22, 0.2))


def w_log():
    pipe(brown, (-1.5, 0.3, 0.7), (1.3, -0.3, 0.7), 0.7, 0.05)
    d = Vector((1.3, -0.3, 0.7))
    u = Vector((2.8, -0.6, 0)).normalized()
    for k, (r, m) in enumerate([(0.62, tan), (0.45, wood), (0.38, tan), (0.22, wood), (0.15, tan)]):
        pipe(m, d, d + u * (0.03 + k * 0.012), r, 0)
    for i in range(6):
        a = -0.9 + i * 0.35
        pipe(dark, (-1.3, 0.25 - 0.7 * cos(a), 0.7 + 0.7 * sin(a)), (0.7 - (i % 2) * 0.5, -0.17 - 0.7 * cos(a), 0.7 + 0.7 * sin(a)), 0.03, 0)
    pipe(brown, (-0.4, 0, 1.2), (-0.7, -0.1, 1.85), 0.2, 0.05)
    ball(green, (-0.85, -0.15, 2.0), (0.35, 0.1, 0.18), (0, -0.5, 0))


def w_mop():
    pipe(yellow, (0, 0, 0.9), (0.75, 0, 3.1), 0.09)
    box(red, (-0.05, 0, 0.85), (0.9, 0.4, 0.28), 0.1, (0, 0.32, 0))
    for i in range(13):
        x = -0.48 + i * 0.075
        for y in (-0.18, 0.1):
            tube([paper, cream][i % 2], [(x, y, 0.85 - x * 0.3), (x * 1.5 - 0.1, y * 1.8, 0.45), (x * 2.5 - 0.1, y * 2.8, 0.05)], 0.085)


def dog_face(x, y, z, m, ear, s=1.0):
    ball(m, (x, y, z), (0.66 * s, 0.56 * s, 0.6 * s))
    for d in (-1, 1):
        ball(ear, (x + d * 0.66 * s, y, z - 0.02), (0.2 * s, 0.28 * s, 0.52 * s), (0, -d * 0.25, 0))
    ball(cream, (x, y - 0.5 * s, z - 0.2 * s), (0.34 * s, 0.32 * s, 0.25 * s))
    ball(black, (x, y - 0.82 * s, z - 0.08 * s), (0.13 * s, 0.09 * s, 0.1 * s))
    ball(rose, (x, y - 0.68 * s, z - 0.42 * s), (0.11 * s, 0.07 * s, 0.17 * s))
    eyes(x, y - 0.48 * s, z + 0.17 * s, 0.23 * s, 0.12 * s)


def w_dog():
    ball(tan, (0, 0.15, 0.8), (0.62, 0.62, 0.85))
    ball(cream, (0, -0.3, 0.8), (0.36, 0.25, 0.55))
    for d in (-1, 1):
        pipe(tan, (d * 0.27, -0.4, 0.9), (d * 0.3, -0.5, 0.1), 0.17, 0.08)
        ball(cream, (d * 0.3, -0.62, 0.1), (0.21, 0.28, 0.14))
        ball(tan, (d * 0.62, 0, 0.32), (0.3, 0.5, 0.33))
    tube(brown, [(0.5, 0.5, 0.4), (1.1, 0.4, 0.6), (1.35, 0.3, 1.2)], 0.12)
    ring(red, (0, 0.0, 1.42), 0.42, 0.08)
    ball(gold, (0, -0.48, 1.33), 0.12)
    dog_face(0, -0.1, 1.95, tan, brown)


def w_pot():
    lathe(red, [(0, 0), (1.0, 0), (1.15, 0.15), (1.15, 1.25), (1.22, 1.3), (1.05, 1.32), (1.02, 0.95), (0, 0.95)])
    for d in (-1, 1):
        tube(black, [(d * 1.12, 0, 1.05), (d * 1.6, 0, 1.05), (d * 1.6, 0, 0.75), (d * 1.12, 0, 0.75)], 0.09)
    ball(orange, (0, 0, 0.9), (0.98, 0.98, 0.2))
    for x, y in ((-0.4, -0.3), (0.3, -0.45), (0.45, 0.2), (-0.1, 0.25)):
        ball([green, yellow][x > 0], (x, y, 1.1), 0.12)
    for x in (-0.35, 0.35):
        tube(white, [(x, 0, 1.5), (x + 0.15, 0, 1.75), (x - 0.1, 0, 2.0), (x + 0.08, 0, 2.25)], 0.05)


def w_fox():
    ball(orange, (0, 0.1, 0.75), (0.55, 0.55, 0.8))
    ball(white, (0, -0.3, 0.85), (0.33, 0.25, 0.55))
    for d in (-1, 1):
        pipe(black, (d * 0.23, -0.42, 0.7), (d * 0.23, -0.5, 0.08), 0.13, 0.06)
    tube(orange, [(0.3, 0.3, 0.25), (1.0, 0.2, 0.25), (1.45, 0.1, 0.8)], 0.26)
    ball(white, (1.52, 0.08, 1.0), (0.27, 0.27, 0.4), (0, 0.25, 0))
    ball(orange, (0, -0.1, 1.85), (0.75, 0.55, 0.55))
    for d in (-1, 1):
        cone(orange, (d * 0.45, -0.05, 2.1), (d * 0.68, -0.05, 2.95), 0.3)
        cone(black, (d * 0.6, -0.06, 2.62), (d * 0.685, -0.05, 2.97), 0.125)
        ball(white, (d * 0.42, -0.42, 1.65), (0.34, 0.25, 0.25))
    cone(white, (0, -0.4, 1.68), (0, -1.15, 1.55), 0.3, 0.06)
    ball(black, (0, -1.15, 1.58), 0.12)
    eyes(0, -0.58, 1.98, 0.27, 0.11)


def w_box():
    box(tan, (0, 0, 0.75), (1.9, 1.5, 1.5), 0.04)
    box(dark, (0, 0, 1.49), (1.75, 1.35, 0.04), 0.01)
    box(tan, (-1.25, 0, 1.68), (0.95, 1.5, 0.06), 0.02, (0, 0.5, 0))
    box(tan, (1.25, 0, 1.68), (0.95, 1.5, 0.06), 0.02, (0, -0.5, 0))
    box(tan, (0, 0.95, 1.8), (1.9, 0.75, 0.06), 0.02, (1.1, 0, 0))
    box(yellow, (0, -0.755, 0.75), (0.3, 0.02, 1.48), 0.005)


# short u and e
def w_nut():
    ball(tan, (0, 0, -0.3), (0.85, 0.75, 1.0))
    cone(tan, (0, 0, -1.1), (0, 0, -1.55), 0.25)
    lathe(brown, [(0, 1.0), (0.5, 0.92), (0.9, 0.6), (1.05, 0.2), (0.98, 0.02), (0.75, 0.05), (0, 0.1)])
    for i in range(3):
        ring(dark, (0, 0, 0.22 + i * 0.25), 1.03 - 0.06 * i - 0.1 * i * i, 0.045)
    tube(dark, [(0, 0, 0.9), (0.05, 0, 1.25), (0.28, 0, 1.5)], 0.1)


def w_rug():
    for i, m in enumerate([red, yellow, sky, yellow, red]):
        box(m, (-1.4 + i * 0.7, 0, 0), (0.72, 2.2, 0.12), 0.02)
    for s in (-1, 1):
        for i in range(12):
            y = -1.0 + i * 0.18
            pipe(cream, (s * 1.72, y, 0), (s * 2.08, y, -0.03), 0.05)
    for x in (-0.7, 0.7):
        box(white, (x, 0, 0.07), (0.42, 0.42, 0.03), 0.01, (0, 0, 0.785))
    box(red, (0, 0, 0.07), (0.45, 0.45, 0.03), 0.01, (0, 0, 0.785))


def w_bug():
    ball(red, (0, 0, 0.75), (1.1, 0.95, 0.75))
    ball(black, (0, -0.75, 0.7), (0.55, 0.45, 0.48))
    tube(black, [(0, -0.9, 1.0), (0, -0.45, 1.44), (0, 0.3, 1.5), (0, 0.9, 0.9)], 0.05)
    for d in (-1, 1):
        for x, y, z in ((0.5, -0.45, 1.2), (0.62, 0.25, 1.35), (0.92, -0.25, 0.85)):
            ball(black, (d * x, y, z), (0.19, 0.19, 0.16))
        for y in (-0.5, 0, 0.5):
            tube(black, [(d * 0.8, y, 0.5), (d * 1.25, y - 0.1, 0.55), (d * 1.4, y - 0.15, 0.05)], 0.07)
        tube(black, [(d * 0.2, -0.95, 1.05), (d * 0.35, -1.15, 1.5), (d * 0.6, -1.2, 1.65)], 0.045)
        ball(black, (d * 0.62, -1.2, 1.67), 0.1)
    eyes(0, -1.15, 0.8, 0.22, 0.13)


def w_cup():
    lathe(sky, [(0, 0), (0.7, 0), (0.8, 0.1), (0.95, 1.6), (0.88, 1.62), (0.82, 1.3), (0, 1.3)])
    lathe(brown, [(0, 1.4), (0.85, 1.4)])
    tube(sky, [(0.85, 0, 1.3), (1.45, 0, 1.25), (1.4, 0, 0.5), (0.78, 0, 0.4)], 0.12)
    lathe(white, [(0.865, 0.62), (0.885, 0.64), (0.925, 1.02), (0.91, 1.04)])
    for x in (-0.3, 0.25):
        tube(white, [(x, 0, 1.75), (x + 0.15, 0, 2.0), (x - 0.1, 0, 2.25), (x + 0.08, 0, 2.5)], 0.05)


def w_bus():
    box(yellow, (-0.2, 0, 1.35), (3.9, 1.6, 1.6), 0.25)
    box(yellow, (1.95, 0, 0.95), (0.85, 1.5, 0.85), 0.2)
    for i in range(5):
        box(glass, (-1.7 + i * 0.7, 0, 1.65), (0.53, 1.66, 0.55), 0.08)
    box(glass, (1.72, 0, 1.65), (0.12, 1.3, 0.65), 0.05)
    for z in (1.18, 0.85):
        box(black, (-0.2, 0, z), (3.8, 1.64, 0.07), 0.02)
    box(black, (0.1, 0, 0.5), (4.6, 1.6, 0.18), 0.06)
    ball(lamp, (2.37, -0.5, 1.0), (0.08, 0.15, 0.15))
    for x in (-1.3, 1.35):
        smalltire(x, 0.45, 0.45)
    box(red, (-0.2, -0.95, 1.0), (0.42, 0.06, 0.42), 0.1)


def w_net():
    pipe(wood, (0.35, 0, 0.2), (1.5, 0, -1.75), 0.1)
    ring(red, (-0.2, 0, 1.0), 0.95, 0.09, (pi / 2 - 0.5, 0, 0))
    n = 14
    def at(i, j):
        r = 0.93 * (1 - (j / 7) ** 2.2)
        a = i * 2 * pi / n
        return (-0.2 + r * cos(a) - 0.05 * j, 0.45 * r * sin(a) + 0.16 * j, 1.0 + 0.85 * r * sin(a) - 0.18 * j)
    for i in range(n):
        for j in range(6):
            pipe(white, at(i, j), at(i + 1, j + 1), 0.022, 0, 8)
            pipe(white, at(i + 1, j), at(i, j + 1), 0.022, 0, 8)
    ball(yellow, (-0.3, -0.1, 0.95), (0.3, 0.05, 0.3))
    pipe(black, (-0.3, -0.16, 0.72), (-0.3, -0.16, 1.18), 0.04)


def bird(m, x=0, s=1.0):
    ball(m, (x, 0, 0.9), (0.95, 0.68, 0.72))


def w_hen():
    ball(white, (-0.1, 0, 0.95), (1.05, 0.72, 0.75))
    for k in range(4):
        ball(white, (-0.95 - 0.08 * k, 0, 1.35 + 0.2 * k), (0.42, 0.14, 0.16), (0, 0.9 - 0.15 * k, 0))
    ball(cream, (-0.15, -0.62, 1.0), (0.55, 0.16, 0.38), (0, 0.15, 0))
    pipe(white, (0.55, 0, 1.2), (0.85, 0, 2.0), 0.36, 0.1)
    ball(white, (0.88, 0, 2.05), (0.43, 0.4, 0.42))
    for x, z in ((0.65, 2.5), (0.87, 2.6), (1.09, 2.5)):
        ball(red, (x, 0, z), (0.15, 0.09, 0.2))
    cone(yellow, (1.2, 0, 2.05), (1.65, 0, 1.98), 0.15)
    ball(red, (1.27, -0.05, 1.77), (0.1, 0.09, 0.19))
    eye(1.0, -0.36, 2.15, 0.1)
    for x in (-0.25, 0.2):
        pipe(orange, (x, -0.2, 0.4), (x, -0.2, -0.1), 0.055)
        for k in (-1, 0, 1):
            pipe(orange, (x, -0.2, -0.1), (x + 0.28, -0.2 + k * 0.16, -0.15), 0.045)


def w_pen():
    o = dict(rot=(0, 0.75, 0))
    lathe(blue, [(0, 1.7), (0.17, 1.68), (0.2, 1.5), (0.21, -0.9), (0.18, -1.0)], **o)
    lathe(silver, [(0.19, -0.95), (0.2, -1.05), (0.06, -1.6), (0, -1.62)], **o)
    lathe(gold, [(0.215, 0.35), (0.235, 0.37), (0.235, 0.5), (0.215, 0.52)], **o)
    pipe(gold, (1.05, -0.24, 1.0), (0.55, -0.24, 0.53), 0.045)
    lathe(red, [(0, 1.95), (0.1, 1.93), (0.1, 1.65)], **o)
    tube(blue, [(-1.15, 0, -1.25), (-0.7, 0, -1.55), (-0.35, 0, -1.2), (0.1, 0, -1.55), (0.5, 0, -1.25), (1.0, 0, -1.5)], 0.05)


def w_bed():
    box(wood, (-1.75, 0, 0.95), (0.18, 1.8, 1.9), 0.08)
    box(wood, (1.75, 0, 0.6), (0.18, 1.8, 1.2), 0.08)
    box(wood, (0, 0, 0.5), (3.5, 1.7, 0.28), 0.06)
    box(white, (0, 0, 0.82), (3.35, 1.62, 0.42), 0.15)
    box(sky, (0.5, 0, 0.98), (2.35, 1.72, 0.4), 0.15)
    box(yellow, (-0.55, 0, 1.15), (0.4, 1.74, 0.12), 0.05)
    box(white, (-1.25, 0, 1.2), (0.7, 1.25, 0.36), 0.17, (0, 0.15, 0))
    for x in (0.1, 0.8, 1.4):
        star3(yellow, x, -0.87, 0.95, 0.13)


def star3(m, x, y, z, r):
    slab(m, [(x + (r if i % 2 == 0 else r * 0.45) * sin(i * pi / 5), z + (r if i % 2 == 0 else r * 0.45) * cos(i * pi / 5)) for i in range(10)], 0.04, y, 0)


def w_web():
    def at(i, r):
        return (r * sin(i * pi / 4), 0, r * cos(i * pi / 4))
    for i in range(8):
        pipe(silver, (0, 0, 0), at(i, 1.7), 0.035, 0, 12)
        for r in (0.4, 0.8, 1.2, 1.55):
            p, q = Vector(at(i, r)), Vector(at(i + 1, r))
            tube(silver, [p, (p + q) * 0.44, q], 0.028)
    x, z = 0.45, -0.35
    ball(purple, (x, -0.2, z), (0.36, 0.28, 0.4))
    ball(purple, (x, -0.3, z + 0.38), (0.25, 0.22, 0.22))
    eyes(x, -0.5, z + 0.42, 0.1, 0.075)
    for d in (-1, 1):
        for k in range(4):
            tube(black, [(x + d * 0.25, -0.2, z + 0.25 - k * 0.14), (x + d * 0.6, -0.35, z + 0.5 - k * 0.25), (x + d * 0.75, -0.1, z + 0.25 - k * 0.3)], 0.035)


def w_jet():
    lathe(white, [(0, 2.1), (0.15, 1.95), (0.4, 1.4), (0.48, 0.6), (0.46, -1.0), (0.3, -1.7), (0, -1.75)], rot=(0, pi / 2, 0))
    slab(red, [(-1.7, 0.2), (-1.0, 0.3), (-1.55, 1.35), (-2.0, 1.35)], 0.12)
    for s in (-1, 1):
        o = slab(sky, [(0.55, 0), (-0.7, 0), (-1.25, 1.75), (-0.75, 1.75)], 0.12)
        o.rotation_euler = (s * 1.75, 0, 0)
        pipe(red, (-0.5, s * 0.85, -0.25), (0.25, s * 0.85, -0.25), 0.2, 0.06)
        o = slab(red, [(-1.2, 0), (-1.7, 0), (-1.95, 0.75), (-1.65, 0.75)], 0.1)
        o.rotation_euler = (s * 1.6, 0, 0)
    ball(glass, (1.25, 0, 0.3), (0.38, 0.27, 0.2), (0, 0.2, 0))
    for i in range(5):
        ball(glass, (0.6 - i * 0.35, -0.45, 0.13), (0.1, 0.05, 0.1))


# two letters, one sound
def w_ship():
    slab(red, [(-2.0, 0.9), (2.2, 0.9), (1.6, 0), (-1.6, 0)], 1.2, 0, 0.12)
    box(white, (0, 0, 0.92), (4.0, 1.1, 0.12), 0.04)
    box(white, (-0.3, 0, 1.3), (2.3, 0.85, 0.7), 0.12)
    box(white, (-0.4, 0, 1.85), (1.5, 0.7, 0.5), 0.1)
    for i in range(4):
        ball(sky, (-1.1 + i * 0.52, -0.43, 1.32), (0.15, 0.06, 0.15))
    for x in (-0.75, 0.05):
        pipe(yellow, (x, 0, 2.0), (x - 0.08, 0, 2.75), 0.22, 0.03)
        pipe(black, (x - 0.07, 0, 2.62), (x - 0.085, 0, 2.8), 0.235, 0.03)
    waves()


def waves(z=-0.05, half=2.4):
    lathe(water, [(0, 0.1), (half, 0.08), (half * 1.03, 0), (half * 0.95, -0.2), (0, -0.25)], (0, 0, z))
    for i in range(6):
        ball(white, (-half * 0.75 + i * half * 0.3, -0.85, z + 0.12), (0.26, 0.14, 0.09))


def w_shell():
    n = 9
    for i in range(n):
        a = radians(-68 + i * 136 / (n - 1))
        cone([pink, cream][i % 2], (1.6 * sin(a), -0.05, 1.6 * cos(a) - 0.6), (0, 0, -0.95), 0.3, 0.09)
        ball([pink, cream][i % 2], (1.6 * sin(a), -0.05, 1.6 * cos(a) - 0.6), (0.3, 0.28, 0.3))
    box(pink, (0, 0, -1.0), (0.95, 0.3, 0.3), 0.12)


def w_fish():
    ball(orange, (0.1, 0, 0), (1.25, 0.5, 0.82))
    slab(yellow, [(-0.95, 0.0), (-1.9, 0.85), (-1.65, 0), (-1.9, -0.85)], 0.2, 0, 0.08)
    slab(yellow, [(-0.5, 0.65), (0.1, 1.3), (0.6, 0.72)], 0.18, 0, 0.07)
    ball(yellow, (0.05, -0.5, -0.15), (0.38, 0.1, 0.22), (0, 0.5, 0))
    for x in (0.45, -0.25):
        tube(white, [(x, -0.38, 0.62), (x + 0.15, -0.52, 0), (x, -0.38, -0.62)], 0.08)
    eye(0.85, -0.38, 0.22, 0.15)
    tube(dark, [(1.1, -0.24, -0.2), (1.0, -0.33, -0.28), (0.85, -0.4, -0.25)], 0.035)
    for x, z, r in ((1.65, 0.5, 0.13), (1.8, 0.85, 0.09), (1.55, 1.05, 0.07)):
        ball(water, (x, 0, z), r)


def w_dish():
    lathe(white, [(0, 0), (0.7, 0), (1.55, 0.3), (1.6, 0.36), (1.5, 0.37), (0.8, 0.12), (0, 0.1)])
    lathe(sky, [(1.2, 0.27), (1.4, 0.345), (1.41, 0.355), (1.19, 0.28)])
    lathe(sky, [(0, 0.115), (0.28, 0.115), (0.28, 0.125), (0, 0.13)])


def chick(x=0, s=1.0):
    ball(yellow, (x, 0, 0.75 * s), (0.72 * s, 0.68 * s, 0.68 * s))
    ball(yellow, (x, -0.1, 1.6 * s), (0.56 * s, 0.53 * s, 0.52 * s))


def w_chick():
    chick()
    for d in (-1, 1):
        ball(yellow, (d * 0.72, 0, 0.8), (0.16, 0.34, 0.33), (0, d * 0.4, 0))
        pipe(orange, (d * 0.25, -0.1, 0.2), (d * 0.25, -0.15, -0.1), 0.055)
        for k in (-1, 0, 1):
            pipe(orange, (d * 0.25, -0.15, -0.1), (d * 0.25 + k * 0.15, -0.45, -0.13), 0.045)
    cone(orange, (0, -0.58, 1.55), (0, -0.95, 1.5), 0.16, 0, 4)
    eyes(0, -0.55, 1.75, 0.22, 0.1)
    for k in (-1, 0, 1):
        cone(yellow, (k * 0.05, -0.05, 2.02), (k * 0.2, -0.05, 2.42), 0.07)


def w_duck():
    ball(white, (-0.1, 0, 0.5), (1.25, 0.8, 0.65))
    cone(white, (-1.0, 0, 0.65), (-1.65, 0, 1.15), 0.4)
    ball(cream, (-0.2, -0.68, 0.6), (0.62, 0.17, 0.34), (0, 0.15, 0))
    tube(white, [(0.75, 0, 0.5), (0.95, 0, 1.1), (0.85, 0, 1.6)], 0.3)
    ball(white, (0.9, 0, 1.75), (0.48, 0.43, 0.44))
    ball(orange, (1.5, 0, 1.65), (0.42, 0.26, 0.09))
    ball(orange, (1.45, 0, 1.55), (0.34, 0.22, 0.07))
    eye(1.05, -0.38, 1.88, 0.11)
    waves(-0.05, 1.9)


def w_lock():
    box(gold, (0, 0, 0), (1.75, 0.65, 1.45), 0.2)
    tube(silver, [(-0.55, 0, 0.6), (-0.55, 0, 1.25), (0, 0, 1.75), (0.55, 0, 1.25), (0.55, 0, 0.6)], 0.15)
    pipe(black, (0, -0.3, 0.12), (0, -0.36, 0.12), 0.2, 0.01)
    box(black, (0, -0.33, -0.18), (0.17, 0.05, 0.5), 0.02)


def w_moth():
    for d in (-1, 1):
        ball(tan, (d * 0.85, 0.05, 0.45), (0.95, 0.07, 0.62), (0, -d * 0.45, 0))
        ball(wood, (d * 0.65, 0.05, -0.45), (0.62, 0.07, 0.5), (0, d * 0.5, 0))
        ball(cream, (d * 0.95, -0.03, 0.5), (0.34, 0.06, 0.3))
        ball(dark, (d * 0.95, -0.08, 0.5), (0.18, 0.05, 0.16))
        ball(cream, (d * 0.65, -0.03, -0.45), (0.2, 0.06, 0.18))
        tube(dark, [(d * 0.1, -0.1, 0.95), (d * 0.35, -0.1, 1.4), (d * 0.75, -0.1, 1.5)], 0.04)
        for k in range(4):
            x, z = 0.25 + k * 0.13, 1.25 + k * 0.08
            pipe(dark, (d * x, -0.1, z), (d * (x - 0.06), -0.1, z + 0.2), 0.022, 0)
    ball(brown, (0, -0.05, -0.1), (0.25, 0.24, 0.85))
    ball(cream, (0, -0.1, 0.4), (0.32, 0.28, 0.25))
    ball(brown, (0, -0.1, 0.75), (0.3, 0.27, 0.27))
    eyes(0, -0.33, 0.8, 0.13, 0.085)


def w_ring():
    ring(gold, (0, 0, 0), 0.95, 0.15, (pi / 2, 0, 0))
    lathe(gold, [(0, 0), (0.28, 0.05), (0.42, 0.3), (0.35, 0.3)], (0, 0, 0.98))
    lathe(water, [(0, 0), (0.55, 0.5), (0.4, 0.72), (0, 0.74)], (0, 0, 1.1))
    for x, z, r in ((0.95, 1.7, 0.2), (-0.85, 1.5, 0.14)):
        slab(white, [(x, z + r), (x + r * 0.25, z + r * 0.25), (x + r, z), (x + r * 0.25, z - r * 0.25), (x, z - r), (x - r * 0.25, z - r * 0.25), (x - r, z), (x - r * 0.25, z + r * 0.25)], 0.06, 0, 0)


# sounds side by side
def w_nest():
    import random
    rng = random.Random(4)
    for i in range(70):
        a = rng.random() * 2 * pi
        z = rng.random() * 0.85
        r = 0.95 + 0.45 * z + rng.random() * 0.1
        da = 0.45 + rng.random() * 0.35
        tube([brown, wood, dark, tan][i % 4], [((r) * cos(a + k * da), r * sin(a + k * da), z + rng.random() * 0.15) for k in range(3)], 0.065)
    lathe(dark, [(0, 0), (0.9, 0), (1.25, 0.75), (1.1, 0.5), (0, 0.4)])
    for x, y in ((-0.45, -0.2), (0.42, -0.25), (0, 0.3)):
        ball(water, (x, y, 0.95), (0.37, 0.37, 0.5))


def w_tent():
    for s in (-1, 1):
        o = slab(orange, [(-1.7, 0), (-0.02, 2.1), (0.02, 2.1), (1.7, 0)], 0.06, s * 1.0, 0)
    for s in (-1, 1):
        box(orange, (s * 0.85, 0, 1.05), (0.06, 2.05, 2.72), 0.02, (0, -s * 0.675, 0))
    slab(dark, [(-0.6, 0.02), (0, 1.55), (0.6, 0.02)], 0.06, -1.03, 0)
    slab(yellow, [(-0.62, 0.02), (-0.95, 0.02), (-0.06, 1.62), (0, 1.55)], 0.07, -1.08, 0)
    slab(yellow, [(0.62, 0.02), (0.95, 0.02), (0.06, 1.62), (0, 1.55)], 0.07, -1.08, 0)
    lathe(green, [(0, 0), (2.2, -0.03), (2.2, -0.15), (0, -0.2)])
    pipe(wood, (0, -1.0, 2.0), (0, -1.0, 2.4), 0.05)
    slab(red, [(0, 2.4), (0.5, 2.25), (0, 2.1)], 0.04, -1.0, 0)


def w_lamp():
    lathe(sky, [(0, 0), (0.6, 0), (0.62, 0.1), (0.25, 0.2), (0.2, 0.35), (0.42, 0.7), (0.3, 1.1), (0.1, 1.25), (0.08, 1.5), (0, 1.5)])
    shade = mat('ffe07a', 0, 0.5, 0.55)
    lathe(shade, [(1.05, 1.4), (0.55, 2.5), (0.5, 2.5), (1.0, 1.4)])
    lathe(red, [(1.055, 1.38), (1.08, 1.4), (1.03, 1.5), (1.01, 1.5)])
    ball(lamp, (0, 0, 1.7), 0.28)


def w_hand():
    box(skin, (0, 0, 0), (1.35, 0.48, 1.35), 0.24)
    for x, h, a in ((-0.5, 0.85, -0.15), (-0.17, 1.1, -0.04), (0.17, 1.05, 0.06), (0.5, 0.75, 0.2)):
        pipe(skin, (x, 0, 0.45), (x + a * h, 0, 0.65 + h), 0.19, 0.0)
        ball(skin, (x + a * h, 0, 0.65 + h), 0.19)
    pipe(skin, (0.45, 0, -0.3), (1.1, -0.05, 0.35), 0.21, 0)
    ball(skin, (1.1, -0.05, 0.35), 0.21)
    pipe(skin, (0, 0, -0.5), (0, 0, -1.1), 0.42, 0.05)
    pipe(blue, (0, 0, -0.95), (0, 0, -1.6), 0.55, 0.12)


def w_flag():
    pipe(silver, (-1.1, 0, -1.9), (-1.1, 0, 1.75), 0.075)
    ball(gold, (-1.1, 0, 1.8), 0.16)
    cols, rows, size = 7, 4, 0.37

    def cloth(i, j):
        x = i * size
        return (-1.03 + x, -0.16 * sin(x * 4), 1.62 - j * size - 0.04 * x)
    for m, odd in ((white, 0), (black, 1)):
        vs, fs = [], []
        for i in range(cols):
            for j in range(rows):
                if (i + j) % 2 != odd:
                    continue
                for k in range(6):
                    n = len(vs)
                    u, v = i + k / 6, i + (k + 1) / 6
                    vs += [cloth(u, j), cloth(u, j + 1), cloth(v, j + 1), cloth(v, j)]
                    fs.append((n, n + 1, n + 2, n + 3))
        data = b.data.meshes.new('Cloth')
        data.from_pydata(vs, [], fs)
        data.materials.append(m)
        o = b.data.objects.new('Cloth', data)
        scene.collection.objects.link(o)
        o.modifiers.new('Thick', 'SOLIDIFY').thickness = 0.05


def w_frog():
    ball(green, (0, 0.1, 0.65), (0.95, 0.8, 0.65))
    ball(lime, (0, -0.45, 0.5), (0.62, 0.35, 0.42))
    ball(green, (0, -0.25, 1.2), (0.85, 0.65, 0.48))
    for d in (-1, 1):
        ball(green, (d * 0.45, -0.3, 1.62), 0.29)
        ball(white, (d * 0.45, -0.48, 1.67), (0.21, 0.15, 0.21))
        ball(black, (d * 0.45, -0.6, 1.67), (0.12, 0.08, 0.14))
        ball(green, (d * 0.95, 0.1, 0.4), (0.38, 0.6, 0.42))
        pipe(green, (d * 0.5, -0.5, 0.55), (d * 0.6, -0.75, 0.05), 0.14, 0.05)
        for k in (-1, 0, 1):
            ball(leafy, (d * 0.6 + k * 0.15, -0.95, 0.05), (0.1, 0.2, 0.07))
            ball(leafy, (d * 1.15 + k * 0.15, -0.5, 0.05), (0.1, 0.22, 0.07))
    tube(leafy, [(-0.55, -0.78, 1.2), (0, -0.92, 1.05), (0.55, -0.78, 1.2)], 0.04)


def w_sled():
    for s in (-1, 1):
        tube(silver, [(-1.5, s * 0.5, 0.1), (0, s * 0.5, 0.06), (1.2, s * 0.5, 0.1), (1.75, s * 0.5, 0.45), (1.55, s * 0.5, 0.85)], 0.075)
        for x in (-1.0, 0.0, 0.95):
            pipe(red, (x, s * 0.5, 0.1), (x, s * 0.45, 0.6), 0.07)
    for y in (-0.5, -0.17, 0.17, 0.5):
        box(red, (-0.1, y, 0.65), (2.9, 0.28, 0.11), 0.05)
    for x in (-1.1, 0.85):
        box(wood, (x, 0, 0.57), (0.16, 1.3, 0.1), 0.03)
    tube(yellow, [(1.6, -0.5, 0.75), (2.2, -0.3, 0.75), (2.4, 0, 1.0), (2.2, 0.3, 0.75), (1.6, 0.5, 0.75)], 0.045)
    lathe(white, [(0, 0), (2.2, -0.02), (2.3, -0.1), (2.2, -0.2), (0, -0.25)])


def w_drum():
    lathe(red, [(1.15, 0), (1.15, 1.2)])
    lathe(white, [(0, 1.24), (1.1, 1.24), (1.12, 1.2)])
    for z in (0.08, 1.16):
        ring(yellow, (0, 0, z), 1.17, 0.11)
    for i in range(16):
        a = i * pi / 8
        pipe(white, (1.18 * cos(a), 1.18 * sin(a), 0.15 if i % 2 else 1.08), (1.18 * cos(a + pi / 8), 1.18 * sin(a + pi / 8), 1.08 if i % 2 else 0.15), 0.035, 0)
    for d in (-1, 1):
        pipe(wood, (d * 0.2, -0.3, 1.38), (d * 1.35, 0.1, 2.3), 0.065)
        ball(wood, (d * 0.2, -0.3, 1.38), 0.14)


def w_crab():
    ball(red, (0, 0, 0.7), (1.05, 0.7, 0.55))
    ball(orange, (0, -0.35, 0.55), (0.7, 0.4, 0.33))
    for d in (-1, 1):
        pipe(red, (d * 0.3, -0.35, 1.0), (d * 0.34, -0.4, 1.5), 0.06)
        ball(white, (d * 0.34, -0.42, 1.6), 0.19)
        ball(black, (d * 0.34, -0.57, 1.61), (0.1, 0.07, 0.12))
        tube(red, [(d * 0.85, -0.2, 0.85), (d * 1.4, -0.35, 0.95), (d * 1.5, -0.4, 1.45)], 0.13)
        ball(red, (d * 1.52, -0.42, 1.75), (0.36, 0.22, 0.34))
        cone(red, (d * 1.3, -0.42, 1.9), (d * 1.28, -0.42, 2.45), 0.17)
        cone(red, (d * 1.72, -0.42, 1.9), (d * 1.6, -0.42, 2.45), 0.15)
        for k in range(3):
            tube(red, [(d * 0.8, 0.0, 0.5 - k * 0.07), (d * (1.45 - k * 0.15), -0.1 - k * 0.2, 0.62 - k * 0.12), (d * (1.7 - k * 0.22), -0.15 - k * 0.3, 0.02)], 0.07)
    grin(0, -0.72, 0.72, 0.22)


def w_plug():
    box(white, (0, 0, 0), (1.2, 0.8, 1.1), 0.25)
    for d in (-1, 1):
        box(gold, (d * 0.3, 0, 0.95), (0.13, 0.32, 0.95), 0.04)
    box(sky, (0, -0.41, 0), (0.55, 0.06, 0.55), 0.14)
    lathe(gray, [(0.14, -1.0), (0.3, -0.5)])
    tube(gray, [(0, 0, -0.9), (0, 0, -1.35), (0.7, 0, -1.6), (1.35, 0, -1.2), (1.7, 0, -1.5)], 0.13)


# silent e
def w_cake():
    lathe(white, [(0, -0.02), (1.7, -0.02), (1.7, 0.05), (0, 0.06)])
    lathe(pink, [(0, 1.15), (1.15, 1.13), (1.25, 1.03), (1.25, 0.05)])
    lathe(cream, [(1.255, 0.35), (1.27, 0.36), (1.27, 0.6), (1.255, 0.61)])
    for i in range(14):
        a = i * 2 * pi / 14
        ball(white, (1.2 * cos(a), 1.2 * sin(a), 1.12 - 0.12 * (i % 2)), (0.2, 0.2, 0.22))
    for x, y, m in ((-0.55, -0.1, sky), (0, -0.35, yellow), (0.55, -0.1, green)):
        pipe(m, (x, y, 1.1), (x, y, 1.8), 0.08)
        ball(mat('ff8a00', 0, 0.3, 2), (x, y, 1.97), (0.08, 0.08, 0.17))


def w_cone():
    cone(wood, (0, 0, 0.25), (0, 0, -1.7), 0.72)
    for i in range(5):
        r = 0.72 * (1 - i * 0.18)
        ring(tan, (0, 0, 0.1 - i * 0.35), r * 0.93, 0.03, (0.12, 0, 0))
    ball(pink, (0, 0, 0.55), (0.82, 0.8, 0.72))
    for i in range(10):
        a = i * 0.2 * pi
        ball(pink, (0.72 * cos(a), 0.72 * sin(a), 0.25), (0.2, 0.2, 0.19))
    ball(red, (0.05, 0, 1.35), 0.2)
    tube(leafy, [(0.05, 0, 1.5), (0.15, 0, 1.75), (0.35, 0, 1.85)], 0.03)
    for i, (x, z) in enumerate(((-0.4, 0.8), (0.35, 0.9), (0.05, 0.5), (-0.15, 1.05), (0.5, 0.5), (-0.55, 0.45))):
        ball([sky, yellow, white][i % 3], (x, -0.72 + 0.35 * abs(x) + max(0, z - 0.7) * 0.75, z), (0.1, 0.05, 0.05), (0, i, 0))


def w_bike():
    for x in (-1.2, 1.2):
        ring(rubber, (x, 0, 0.8), 0.72, 0.1, (pi / 2, 0, 0))
        ring(silver, (x, 0, 0.8), 0.6, 0.03, (pi / 2, 0, 0))
        for i in range(8):
            pipe(silver, (x, 0, 0.8), (x + 0.62 * sin(i * pi / 4), 0, 0.8 + 0.62 * cos(i * pi / 4)), 0.014, 0, 8)
        ball(red, (x, 0, 0.8), 0.11)
    for p, q in (((-1.2, 0.8), (-0.1, 0.75)), ((-1.2, 0.8), (-0.5, 1.75)), ((-0.1, 0.75), (-0.5, 1.75)), ((-0.1, 0.75), (0.8, 1.75)), ((-0.5, 1.7), (0.8, 1.75)), ((1.2, 0.8), (0.75, 1.95))):
        pipe(red, (p[0], 0, p[1]), (q[0], 0, q[1]), 0.075)
    pipe(silver, (-0.5, 0, 1.75), (-0.58, 0, 1.98), 0.05)
    ball(black, (-0.6, 0, 2.05), (0.35, 0.2, 0.1))
    tube(silver, [(0.75, 0, 1.95), (0.72, 0, 2.25), (0.95, 0, 2.3)], 0.055)
    pipe(black, (0.95, -0.38, 2.3), (0.95, 0.38, 2.3), 0.065)
    pipe(yellow, (-0.1, -0.1, 0.75), (-0.1, -0.16, 0.75), 0.24, 0.01)
    pipe(silver, (-0.1, -0.2, 0.75), (0.12, -0.2, 0.4), 0.04)
    box(black, (0.14, -0.3, 0.38), (0.3, 0.18, 0.08), 0.02)


def w_kite():
    slab(red, [(0, 1.7), (-1.0, 0.55), (0, 0.55)], 0.08, 0, 0)
    slab(yellow, [(0, 1.7), (0, 0.55), (1.0, 0.55)], 0.08, 0, 0)
    slab(sky, [(-1.0, 0.55), (0, -1.1), (0, 0.55)], 0.08, 0, 0)
    slab(green, [(0, 0.55), (0, -1.1), (1.0, 0.55)], 0.08, 0, 0)
    pipe(wood, (0, -0.06, 1.68), (0, -0.06, -1.08), 0.035)
    pipe(wood, (-0.97, -0.06, 0.55), (0.97, -0.06, 0.55), 0.035)
    tail = [(0, 0, -1.1), (0.35, 0, -1.5), (0, 0, -1.9), (0.4, 0, -2.3), (0.15, 0, -2.6)]
    tube(white, tail, 0.03)
    for (x, _, z), m in zip(tail[1:], (red, yellow, sky, red)):
        for d in (-1, 1):
            cone(m, (x + d * 0.24, 0, z + d * 0.06), (x, 0, z), 0.13)


def w_rope():
    for k in range(3):
        for p in range(2):
            pts = []
            r = 0.95 - k * 0.0
            for i in range(41):
                a = i * 2 * pi / 40
                w = a * 9 + p * pi
                pts.append(((r + 0.08 * cos(w)) * cos(a), (r + 0.08 * cos(w)) * sin(a), 0.15 + k * 0.27 + 0.08 * sin(w)))
            tube([tan, wood][p], pts, 0.095)
    for p in range(2):
        pts = []
        for i in range(25):
            u = i / 24
            x, z = 0.75 + 1.3 * u, 0.2 + 0.1 * sin(u * 5)
            w = u * 22 + p * pi
            pts.append((x, -0.75 - 0.25 * u + 0.08 * cos(w), z + 0.08 * sin(w)))
        tube([tan, wood][p], pts, 0.095)
    pipe(red, (1.95, -0.98, 0.1), (2.2, -1.02, 0.1), 0.2, 0.04)


def w_cube():
    box(sky, (0, 0, 0), (1.9, 1.9, 1.9), 0.16)
    for m, pos, size in ((red, (0, -0.96, 0), (1.3, 0.05, 1.3)), (yellow, (0.96, 0, 0), (0.05, 1.3, 1.3)), (green, (0, 0, 0.96), (1.3, 1.3, 0.05)), (yellow, (-0.96, 0, 0), (0.05, 1.3, 1.3))):
        box(m, pos, size, 0.02)


def w_bone():
    pipe(cream, (-1.1, 0, -0.35), (1.1, 0, 0.35), 0.28, 0.02)
    for d in (-1, 1):
        for s in (-1, 1):
            ball(cream, (d * 1.3 - s * 0.1, 0, d * 0.4 + s * 0.33), 0.4)


def w_rose():
    ball(red, (0, 0, 1.2), (0.52, 0.5, 0.5))
    for k, (r, n, s) in enumerate(((0.28, 3, 0.36), (0.45, 5, 0.42), (0.6, 6, 0.46))):
        for i in range(n):
            a = i * 2 * pi / n + k * 0.5
            ball([rose, red, rose][k], (r * cos(a), r * sin(a), 1.38 - k * 0.14), (s * 0.95, 0.15, s), (0.35, 0, a + pi / 2))
    tube(leafy, [(0, 0, 0.9), (0.08, 0, -0.2), (0, 0, -1.6)], 0.075)
    for d, z in ((-1, -0.2), (1, -0.6)):
        ball(green, (d * 0.5, 0, z + 0.15), (0.5, 0.06, 0.24), (0, -d * 0.5, 0))
    for d in (-1, 1):
        cone(green, (d * 0.1, -0.15, 0.85), (d * 0.5, -0.35, 1.0), 0.13)


# vowel teams
def w_rain():
    for x, z, r in ((-0.95, 0.9, 0.55), (-0.25, 1.25, 0.75), (0.6, 1.1, 0.65), (1.15, 0.8, 0.45), (0.1, 0.75, 0.6)):
        ball(gray, (x, 0, z), (r, r * 0.8, r))
    for i, (x, z) in enumerate(((-1.1, -0.2), (-0.4, -0.05), (0.3, -0.25), (1.0, -0.05), (-0.75, -1.0), (0, -0.95), (0.7, -1.05))):
        ball(water, (x, 0, z - 0.1), 0.17)
        cone(water, (x, 0, z - 0.03), (x + 0.07, 0, z + 0.4), 0.15)


def w_moon():
    # A strip of short pieces, because one face this hollow doesn't fill correctly.
    outer, inner = arc(0, 0, 1.5, 62, 298, 60), arc(0.62, 0, 1.33, 93, 267, 60)
    data = b.data.meshes.new('Crescent')
    data.from_pydata([(x, -0.25, z) for x, z in outer + inner], [],
                     [(i, i + 1, i + 62, i + 61) for i in range(60)])
    o = b.data.objects.new('Crescent', data)
    scene.collection.objects.link(o)
    data.materials.append(yellow)
    o.modifiers.new('Thick', 'SOLIDIFY').thickness = -0.5
    o.modifiers.new('Edge', 'BEVEL').width = 0.1
    for x, z, r in ((-0.95, 0.5, 0.17), (-1.1, -0.25, 0.12), (-0.65, -0.95, 0.15)):
        ball(gold, (x, -0.24, z), (r, 0.05, r))
    star3(white, 0.75, 0, 0.55, 0.3)
    star3(white, 1.15, 0, -0.35, 0.2)


def w_boat():
    slab(wood, [(-1.6, 0.65), (1.75, 0.65), (1.15, -0.05), (-1.15, -0.05)], 1.0, 0, 0.12)
    box(red, (0.05, 0, 0.66), (3.3, 1.06, 0.14), 0.05)
    pipe(dark, (0, 0, 0.6), (0, 0, 2.95), 0.07)
    slab(white, [(0.12, 0.95), (0.12, 2.85), (1.45, 0.95)], 0.07, 0, 0.02)
    slab(sky, [(-0.12, 0.95), (-0.12, 2.5), (-1.1, 0.95)], 0.07, 0, 0.02)
    slab(red, [(0, 3.2), (0, 2.92), (0.5, 3.06)], 0.05, 0, 0)
    waves(-0.05, 2.1)


def w_tree():
    lathe(brown, [(0.45, 0), (0.28, 0.25), (0.24, 1.3), (0.3, 1.5)])
    for d in (-1, 1):
        pipe(brown, (0, 0, 0.95), (d * 0.6, 0, 1.6), 0.12)
    for x, y, z, r in ((-0.75, 0, 1.9, 0.62), (0.75, 0, 1.9, 0.62), (0, 0.1, 2.5, 0.8), (-0.35, -0.3, 2.0, 0.62), (0.4, -0.3, 2.1, 0.6)):
        ball(green, (x, y, z), r)
    for x, y, z in ((-0.7, -0.55, 2.0), (0.15, -0.88, 2.2), (0.75, -0.6, 1.9), (0.3, -0.62, 2.75), (-0.35, -0.6, 2.62)):
        ball(red, (x, y, z), 0.14)


def w_leaf():
    pts = arc(-0.72, 0, 1.75, -65, 65, 24, 1.7) + arc(0.72, 0, 1.75, 115, 245, 24, 1.7)
    slab(green, pts, 0.14, 0, 0.05)
    tube(lime, [(0, -0.1, 1.3), (0, -0.1, 0), (0, -0.1, -1.45), (0.2, 0, -2.0)], 0.06)
    for i in range(4):
        z = -0.85 + i * 0.5
        w = 0.72 - abs(z + 0.1) * 0.3
        for d in (-1, 1):
            pipe(lime, (0, -0.09, z), (d * w, -0.09, z + 0.42), 0.032)


def w_seal():
    tube(stone, [(-1.45, 0.1, 0.35), (-0.6, 0.05, 0.5), (0.2, 0, 0.75), (0.65, 0, 1.45)], 0.5)
    ball(stone, (-0.35, 0, 0.55), (0.95, 0.6, 0.58))
    ball(stone, (0.72, 0, 1.75), (0.56, 0.5, 0.5))
    ball(cream, (1.15, -0.08, 1.62), (0.29, 0.34, 0.22))
    ball(black, (1.36, -0.1, 1.76), (0.12, 0.12, 0.09))
    eye(0.9, -0.46, 1.9, 0.11)
    for s in (-1, 1):
        ball(stone, (0.5, s * 0.6, 0.22), (0.5, 0.14, 0.17), (0, 0.45, s * 0.4))
        ball(stone, (-2.0, 0.1 + s * 0.22, 0.38), (0.42, 0.13, 0.2), (0, 0.2, -s * 0.5))
        for k in (-1, 1):
            pipe(white, (1.2, s * 0.25, 1.58), (1.5, s * 0.6, 1.55 + k * 0.1), 0.014, 0)
    ball(red, (1.15, 0, 2.62), 0.42)
    ring(white, (1.15, 0, 2.62), 0.41, 0.045, (0.5, 0.4, 0))


def w_snail():
    tube(lime, [(-1.55, 0, 0.1), (-0.5, 0, 0.18), (0.8, 0, 0.2), (1.3, 0, 0.55), (1.35, 0, 1.0)], 0.26)
    ball(lime, (1.4, -0.02, 1.15), (0.37, 0.33, 0.33))
    for s in (-1, 1):
        pipe(lime, (1.42, s * 0.13, 1.35), (1.55 + s * 0.14, s * 0.2, 1.85), 0.05)
        ball(white, (1.55 + s * 0.14, s * 0.2, 1.92), 0.14)
        ball(black, (1.6 + s * 0.14, s * 0.2 - 0.11, 1.93), 0.075)
    pipe(purple, (-0.3, 0.35, 1.0), (-0.3, -0.35, 1.0), 0.9, 0.3)
    spiral = [(-0.3 + (0.08 + 0.1 * a) * cos(a), -0.4, 1.0 + (0.08 + 0.1 * a) * sin(a)) for a in [i * 0.5 for i in range(15)]]
    tube(pink, spiral, 0.085)
    grin(1.52, -0.33, 1.02, 0.1)


def w_train():
    pipe(red, (-0.5, 0, 1.15), (1.45, 0, 1.15), 0.58, 0.08)
    pipe(black, (1.4, 0, 1.15), (1.55, 0, 1.15), 0.5, 0.05)
    box(sky, (-1.1, 0, 1.45), (1.25, 1.4, 1.75), 0.12)
    box(yellow, (-1.1, 0, 2.38), (1.55, 1.65, 0.16), 0.06)
    box(glass, (-1.1, 0, 1.8), (0.72, 1.46, 0.6), 0.08)
    lathe(black, [(0, 0), (0.17, 0), (0.17, 0.5), (0.3, 0.75), (0.24, 0.78), (0, 0.6)], (1.0, 0, 1.65))
    ball(gold, (0.25, 0, 1.75), (0.22, 0.22, 0.2))
    box(stone, (0.05, 0, 0.55), (3.5, 1.2, 0.22), 0.05)
    slab(yellow, [(1.7, 0.6), (1.8, 0.6), (2.2, 0.05), (1.7, 0.05)], 1.15, 0, 0.04)
    for x, r in ((-1.15, 0.5), (0.05, 0.38), (0.95, 0.38)):
        for s in (-1, 1):
            pipe(black, (x, s * 0.62, r), (x, s * 0.8, r), r, 0.04)
            pipe(yellow, (x, s * 0.79, r), (x, s * 0.84, r), r * 0.6)
    pipe(silver, (-1.15, -0.88, 0.45), (0.95, -0.88, 0.38), 0.05)
    for x, z, r in ((0.85, 2.75, 0.22), (0.55, 3.1, 0.3), (0.05, 3.35, 0.36)):
        ball(white, (x, 0, z), r)


# Dr. Goo's slime machine, for the mission. Not a word, but it shares these tools.
def w_machine():
    slime = mat('b53cff', 0, 0.12, 0.25)
    box(ink, (0, 0, 0.35), (4.3, 1.9, 0.5), 0.15)
    for s in (-1, 1):
        for x in (-1.55, -0.5, 0.55, 1.55):
            pipe(rubber, (x, s * 0.75, 0.3), (x, s * 1.05, 0.3), 0.42, 0.06)
            pipe(gold, (x, s * 1.04, 0.3), (x, s * 1.09, 0.3), 0.22)
    box(violet, (0, 0, 1.05), (3.7, 1.7, 1.1), 0.25)
    box(lime, (0, -0.02, 0.72), (3.75, 1.72, 0.13), 0.05)
    lathe(slime, [(0, 0), (0.95, 0), (1.0, 0.2), (1.0, 1.35), (0.85, 1.5), (0, 1.55)], (-0.55, 0, 1.6))
    lathe(mint, [(1.04, 0), (1.08, 0.05), (1.08, 0.18), (1.04, 0.22)], (-0.55, 0, 1.6))
    lathe(mint, [(1.04, 0), (1.08, 0.05), (1.08, 0.18), (1.04, 0.22)], (-0.55, 0, 2.85))
    for x, y, z, r in ((-1.0, -0.85, 2.0, 0.16), (-0.3, -0.97, 2.5, 0.22), (-0.75, -0.95, 2.72, 0.1), (-0.1, -0.88, 2.0, 0.12)):
        ball(mat('efb0ff', 0, 0.1, 0.2), (x, y, z), (r, 0.07, r))
    lathe(steel, [(0, 0.6), (0.5, 0.42), (1.0, 0.1), (1.05, 0)], (-0.55, 0, 3.1))
    pipe(red, (-0.55, 0, 3.6), (-0.55, 0, 4.0), 0.12)
    ball(mat('ff2d4d', 0, 0.2, 1.5), (-0.55, 0, 4.1), 0.24)
    # Slime cannon
    tube(steel, [(0.55, 0, 2.1), (1.15, 0, 2.5), (1.5, 0, 2.2), (1.5, 0, 1.55)], 0.2)
    pipe(lime, (1.05, -0.2, 2.75), (2.5, -0.45, 3.4), 0.34, 0.08)
    pipe(ink, (2.42, -0.44, 3.36), (2.6, -0.47, 3.44), 0.44, 0.06)
    pipe(slime, (2.5, -0.45, 3.4), (2.63, -0.475, 3.455), 0.33)
    ball(slime, (2.6, -0.5, 3.05), (0.12, 0.12, 0.26))
    # An angry face made of dials
    for x in (-1.15, 0.0):
        pipe(white, (x, -0.82, 1.2), (x, -0.95, 1.2), 0.32, 0.04)
        ball(black, (x + 0.06, -0.97, 1.17), (0.14, 0.06, 0.15))
        box(ink, (x, -1.0, 1.48), (0.62, 0.1, 0.13), 0.04, (0, 0.35 if x < -0.5 else -0.35, 0))
    for k in range(5):
        box(white, (-1.0 + k * 0.21, -0.88, 0.86), (0.17, 0.08, 0.17), 0.03)
    for z in (1.05, 1.35):
        pipe(gold, (1.1, -0.84, z), (1.1, -0.95, z), 0.13)
        pipe([red, glow][z > 1.2], (1.5, -0.84, z), (1.5, -0.95, z), 0.1)


# camera turn and height in degrees, where the usual view doesn't suit
views = {
    'machine': (12, 8), 'map': (0, 0), 'fin': (0, 8), 'nut': (0, 6), 'pin': (0, 0), 'pen': (0, 0), 'web': (0, 0),
    'kite': (0, 0), 'bone': (0, 0), 'leaf': (0, 0), 'moon': (12, 0), 'hand': (0, 0), 'flag': (0, 0),
    'fish': (0, 0), 'shell': (0, 0), 'ring': (22, 8), 'moth': (0, 0), 'bat': (0, 0), 'rain': (0, 0),
    'rug': (-25, 48), 'dish': (0, 42), 'pan': (-12, 42), 'nest': (0, 30), 'rope': (0, 40),
    'box': (28, 28), 'cube': (32, 24), 'bed': (-22, 24), 'jet': (-28, 22), 'bug': (25, 28),
    'cup': (0, 15), 'pot': (0, 18), 'drum': (0, 20), 'cake': (0, 15), 'hat': (0, 14), 'lid': (0, 12),
    'sled': (-22, 18), 'net': (0, 0), 'pig': (24, 10), 'cat': (14, 6), 'fox': (10, 6), 'dog': (14, 6),
}


def fit_camera(turn, height):
    a, t = radians(turn), radians(height)
    back = Vector((sin(a) * cos(t), -cos(a) * cos(t), sin(t)))
    right = Vector((cos(a), sin(a), 0))
    up = right.cross(-back)
    graph = b.context.evaluated_depsgraph_get()
    graph.update()
    xs, ys = [], []
    for o in scene.objects:
        if o.type not in ('MESH', 'CURVE'):
            continue
        e = o.evaluated_get(graph)
        mesh = e.to_mesh()
        for v in mesh.vertices:
            p = o.matrix_world @ v.co
            xs.append(p.dot(right))
            ys.append(p.dot(up))
        e.to_mesh_clear()
    span = max(max(xs) - min(xs), max(ys) - min(ys)) * 1.06
    return span, right * (max(xs) + min(xs)) / 2 + up * (max(ys) + min(ys)) / 2


words = [k[2:] for k in list(globals()) if k.startswith('w_')]  # the machine too
for name in names or words:
    globals()['w_' + name]()
    b.context.view_layer.update()
    turn, height = views.get(name, (16, 10))
    span, target = fit_camera(turn, height)
    # The lights were set for objects about three units wide.
    for o in list(scene.objects):
        if not o.parent:
            o.matrix_world = __import__('mathutils').Matrix.Scale(3 / span, 4) @ o.matrix_world
    size = 200 if fast else 640 if name == 'machine' else 400
    render(name, size, size, 3, target * 3 / span, turn, height, True)
    png = Path('art') / (name + '.png')
    if not fast:
        Image.open(png).save(png.with_suffix('.webp'), quality=88, method=6)
        png.unlink()
