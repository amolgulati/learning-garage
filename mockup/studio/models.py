"""Run from mockup with blender -b -t 4 -P studio/models.py -- truck body wheel ..."""

import bpy as b, math, sys, os
from math import sin, cos, pi, radians
from mathutils import Vector

b.ops.wm.read_factory_settings(use_empty=True)
scene = b.context.scene
scene.render.engine = "CYCLES"
scene.cycles.samples = 55
scene.cycles.max_bounces = 4
scene.cycles.use_denoising = False
scene.view_settings.view_transform = "AgX"
scene.view_settings.look = "AgX - Medium High Contrast"
scene.view_settings.exposure = 0.4
scene.render.film_transparent = True
scene.world = b.data.worlds.new("Sky")
scene.world.color = (0.38, 0.48, 0.73)


def rgb(s):
    return tuple((i / 255) ** 2.2 for i in bytes.fromhex(s)) + (1.0,)


def mat(s, metal=0, rough=0.28, emission=0):
    m = b.data.materials.new(s)
    m.use_nodes = True
    p = m.node_tree.nodes["Principled BSDF"].inputs
    p["Base Color"].default_value = rgb(s)
    p["Metallic"].default_value = metal
    p["Roughness"].default_value = rough
    p["Coat Weight"].default_value = 0.21
    p["Emission Color"].default_value = rgb(s)
    p["Emission Strength"].default_value = emission
    return m


teal = mat("00bbcf", 0.22, 0.2)
mint = mat("3ffff9", 0.18)
blue = mat("2143e8", 0.26)
navy = mat("162354", 0.24)
ink = mat("080f28", 0.01, 0.36)
glass = mat("072459", 0.56, 0.13)
rubber = mat("1a1c32", 0.02, 0.51)
tread = mat("272940", 0.02, 0.41)
steel = mat("9dbada", 0.7)
white = mat("f6ffff")
orange = mat("ff4705", 0.19)
red = mat("e81035")
gold = mat("ffae00", 0.18)
lamp = mat("ffe7a2", 0, 0.19, 2)
glow = mat("31fcff", 0, 0.18, 1.8)
violet = mat("8022e5", 0.16, 0.2)
lime = mat("99f008")


def finish(m, rot=(0, 0, 0), edge=0):
    o = b.context.object
    o.data.materials.append(m)
    o.rotation_euler = rot
    for p in o.data.polygons:
        p.use_smooth = True
    if edge:
        f = o.modifiers.new("Rounded", "BEVEL")
        f.width = edge
        f.segments = 5
        o.modifiers.new("Face", "WEIGHTED_NORMAL")
    return o


def box(m, pos, size, r=0.06, rot=(0, 0, 0)):
    b.ops.mesh.primitive_cube_add(size=1, location=pos)
    o = b.context.object
    o.data.transform(__import__("mathutils").Matrix.Diagonal((*size, 1)))
    return finish(m, rot, r)


def ball(m, pos, size, rot=(0, 0, 0)):
    b.ops.mesh.primitive_uv_sphere_add(segments=48, ring_count=32, location=pos)
    o = finish(m, rot)
    o.scale = (size,) * 3 if type(size) != tuple else size
    return o


def pipe(m, a, c, r, edge=0.025, vertices=48):
    d = Vector(c) - Vector(a)
    b.ops.mesh.primitive_cylinder_add(
        vertices=vertices, radius=r, depth=d.length, location=Vector(a) + d * 0.5
    )
    return finish(m, d.to_track_quat("Z", "Y").to_euler(), edge)


def tube(m, points, r):
    cr = b.data.curves.new("Bend", "CURVE")
    cr.dimensions = "3D"
    cr.resolution_u = 16
    cr.bevel_depth = r
    cr.bevel_resolution = 5
    cr.use_fill_caps = True
    s = cr.splines.new("BEZIER")
    s.bezier_points.add(len(points) - 1)
    for p, co in zip(s.bezier_points, points):
        p.co = co
        p.handle_left_type = p.handle_right_type = "AUTO"
    o = b.data.objects.new("Curve", cr)
    scene.collection.objects.link(o)
    cr.materials.append(m)


def badge(m, x, y, z, r):
    for i in [-1, 1]:
        box(
            m,
            (x + 0.105 * r, y + i * 0.006, z + i * r * 0.33),
            (0.98 * r, 0.094 * r, 0.42 * r),
            0.044 * r,
            (0, i * 0.75, 0),
        )


def wheel(x, y, z, side):
    def cap(m, start, end, r, e=0.02, n=64):
        pipe(m, (x, y + side * start, z), (x, y + side * end, z), r, e, n)

    cap(rubber, -0.55, 0.55, 1.04, 0.19)
    for i in range(20):
        a = i * pi / 10
        for j in [-1, 1]:
            ang = a + j * 0.026
            box(
                tread,
                (x + 1.021 * sin(ang), y + j * 0.29, z + 1.021 * cos(ang)),
                (0.238, 0.60, 0.20),
                0.049,
                (0, ang, j * 0.37),
            )
    cap(ink, 0.53, 0.562, 0.835)
    cap(orange, 0.55, 0.60, 0.763)
    cap(gold, 0.59, 0.616, 0.691)
    cap(navy, 0.61, 0.634, 0.577)
    for i in range(8):
        a = i * pi / 4
        box(
            steel,
            (x + 0.40 * sin(a), y + 0.643 * side, z + 0.40 * cos(a)),
            (0.143, 0.084, 0.344),
            0.033,
            (0, a + 0.25, 0),
        )
        pipe(
            white,
            (x + 0.724 * sin(a), y + 0.59 * side, z + 0.724 * cos(a)),
            (x + 0.724 * sin(a), y + 0.622 * side, z + 0.724 * cos(a)),
            0.039,
            0.01,
            6,
        )
    cap(ink, 0.62, 0.72, 0.293, 0.02, 8)
    cap(teal, 0.68, 0.75, 0.217, 0.02, 8)
    cap(glow, 0.74, 0.76, 0.12, 0.012, 8)


def truck(body=False):
    box(ink, (0, 0, 1.69), (4.64, 2.14, 0.57), 0.22)
    box(blue, (0, 0, 2.13), (5.49, 2.56, 0.77), 0.28)
    box(teal, (0, 0, 2.49), (5.64, 2.68, 0.77), 0.23)
    box(orange, (0, 0, 2.22), (5.56, 2.73, 0.19), 0.074)
    # Cabin, wraparound windows and roll bars
    box(teal, (-0.34, 0, 3.18), (2.86, 2.45, 1.49), 0.36)
    box(glass, (-0.3, 0, 3.33), (2.65, 2.54, 1.03), 0.22)
    box(glass, (1.02, 0, 3.31), (0.28, 2.26, 1.08), 0.135, (0, -0.21, 0))
    box(teal, (-0.364, 0, 3.876), (2.98, 2.70, 0.272), 0.129)
    box(navy, (0.61, 0, 4.07), (0.47, 2.31, 0.22), 0.09)
    for j in range(-2, 3):
        y = j * 0.434
        box(ink, (0.65, y, 4.196), (0.46, 0.421, 0.395), 0.115)
        box(lamp, (0.883, y, 4.196), (0.054, 0.32, 0.255), 0.023)
    for j in [-1, 1]:
        box(teal, (0.856, 1.166 * j, 3.34), (0.166, 0.226, 1.18), 0.08, (0, -0.20, 0))
        box(navy, (-0.926, 1.25 * j, 3.34), (0.13, 0.094, 1.06), 0.045)
        box(navy, (0.75, 1.38 * j, 3.05), (0.51, 0.38, 0.34), 0.146)
        box(orange, (0.865, 1.434 * j, 3.05), (0.32, 0.35, 0.28), 0.12)
        tube(steel, [(-2.05, j * 0.95, 2.7), (-2.05, j * 0.95, 3.41), (-2.48, j * 0.95, 3.75)], 0.156)
        pipe(ink, (-2.42, j * 0.95, 3.71), (-2.51, j * 0.95, 3.775), 0.12)
        pipe(navy, (-2.05, j * 0.95, 2.73), (-2.05, j * 0.95, 3.31), 0.187)
        for x in [-1.82, 1.82]:
            pipe(ink, (x, -1.65, 1.13), (x, 1.65, 1.13), 0.18)
            tube(
                blue,
                [
                    (x - 0.995, j * 1.31, 2.17),
                    (x - 0.77, j * 1.31, 2.54),
                    (x, j * 1.31, 2.68),
                    (x + 0.77, j * 1.31, 2.54),
                    (x + 0.995, j * 1.31, 2.17),
                ],
                0.125,
            )
            pipe(gold, (x * 0.61, j * 1.25, 1.92), (x, j * 1.49, 1.12), 0.12)
            if not body:
                wheel(x, j * 1.57, 1.14, j)
        box(navy, (0, 1.36 * j, 1.82), (1.57, 0.46, 0.23), 0.097)
        for k in range(3):
            box(steel, (-0.43 + k * 0.4, 1.48 * j, 1.87), (0.20, 0.35, 0.21), 0.066)
        badge(gold, -0.16, j * 1.413, 2.47, 0.685)
        badge(white, -0.623, j * 1.415, 2.47, 0.53)
        box(orange, (1.913, j * 0.553, 2.863), (1.474, 0.28, 0.058), 0.028)
        box(navy, (2.771, j * 0.925, 2.48), (0.272, 0.753, 0.52), 0.135)
        box(lamp, (2.912, j * 0.94, 2.51), (0.109, 0.574, 0.269), 0.05)
    box(navy, (2.82, 0, 2.32), (0.246, 1.352, 0.79), 0.12)
    for k in range(5):
        box(steel, (2.96, k * 0.248, 2.36), (0.10, 0.104, 0.496), 0.047)
    box(steel, (2.814, 0, 1.918), (0.573, 2.789, 0.352), 0.152)
    for j in [-1, 1]:
        box(ink, (2.896, j * 0.78, 1.916), (0.524, 0.243, 0.495), 0.10)
    box(navy, (2.05, 0, 2.95), (0.87, 0.734, 0.242), 0.103)
    box(ink, (2.467, 0, 2.967), (0.07, 0.564, 0.12), 0.03)
    box(orange, (-2.68, 0, 3.114), (0.54, 2.91, 0.19), 0.09, (0, 0.26, 0))
    for j in [-1, 1]:
        pipe(navy, (-2.48, j, 2.67), (-2.67, j, 3.15), 0.104)


def render(name, w, h, span, target, angle=0, elev=0, ortho=False):
    target = Vector(target)

    def aim(o, delta):
        o.location = target + Vector(delta)
        o.rotation_euler = (-Vector(delta)).to_track_quat("-Z", "Y").to_euler()

    for pos, size, power, color in [
        ((-4, -5, 7), 5, 790, (1, 0.88, 0.67)),
        ((3, 3, 5), 4, 1210, (0.57, 0.88, 1)),
        ((6, -3, 1), 5, 390, (1, 0.86, 0.79)),
        ((-3, 2, 1), 3, 300, (0.68, 0.53, 1)),
    ]:
        b.ops.object.light_add(type="AREA")
        o = b.context.object
        o.data.energy = power
        o.data.size = size
        o.data.color = color
        aim(o, pos)
    b.ops.object.camera_add()
    cam = scene.camera = b.context.object
    cam.data.lens = 56
    if ortho:
        cam.data.type = "ORTHO"
        cam.data.ortho_scale = span
    a, t = radians(angle), radians(elev)
    aim(cam, Vector((sin(a) * cos(t), -cos(a) * cos(t), sin(t))) * span * 56 / 36)
    scene.render.resolution_x = w
    scene.render.resolution_y = h
    scene.render.filepath = os.path.abspath("art/" + name + ".png")
    b.ops.render.render(write_still=True)
    b.ops.object.select_all(action="SELECT")
    b.ops.object.delete(use_global=False)


targets = sys.argv[sys.argv.index("--") + 1 :]
if "truck" in targets:
    truck()
    render("truck", 1440, 1080, 8.15, (0.16, 0, 1.95), 37, 9)
if "body" in targets:
    truck(True)
    render("body", 1050, 750, 7, (0, 0, 2.25), 0, 0, True)
if "wheel" in targets:
    wheel(0, 0, 0, -1)
    render("wheel", 400, 400, 2.32, (0, 0, 0), 0, 0, True)

skin = mat("c56b3d", 0, 0.49)
blush = mat("c24936", 0, 0.55)
brown = mat("512221")
rose = mat("f52851")


def smile(z, y, width, mouth):
    ball(ink, (0, y, z), (width, 0.06, mouth))
    ball(white, (0, y - 0.031, z + mouth * 0.42), (width * 0.80, 0.051, mouth * 0.37))
    ball(rose, (0, y - 0.03, z - mouth * 0.63), (width * 0.62, 0.04, mouth * 0.33))


def hero(pose=None):
    # visor helmet with a double fin
    ball(blue, (0, 0, 3.28), (1.44, 1.12, 1.37))
    ball(teal, (0, -0.159, 3.36), (1.409, 1.121, 1.25))
    ball(orange, (0, 0.016, 4.172), (0.25, 1.014, 0.62))
    ball(gold, (0, -0.051, 4.202), (0.095, 1.035, 0.61))
    ball(ink, (0, -0.453, 3.117), (1.28, 0.916, 1.114))
    ball(skin, (0, -0.59, 3.129), (1.217, 0.879, 1.116))
    for i in [-1, 1]:
        ball(orange, (i * 1.32, -0.197, 3.151), (0.286, 0.52, 0.567))
        ball(gold, (i * 1.461, -0.233, 3.15), (0.19, 0.399, 0.383))
        ball(blush, (i * 0.718, -1.249, 2.835), (0.179, 0.047, 0.088), (0, 0, i * 0.5))
        ball(navy, (i * 0.531, -1.308, 3.37), (0.671, 0.225, 0.549), (0, -i * 0.20, i * 0.36))
        if pose == "rest":
            x = i * 0.521
            tube(
                white, [(x - 0.235, -1.54, 3.37), (x, -1.591, 3.22), (x + 0.235, -1.54, 3.37)], 0.057
            )
            continue
        ball(white, (i * 0.493, -1.462, 3.31), (0.383, 0.177, 0.406), (0, 0, i * 0.228))
        ball(brown, (i * 0.477 + 0.045, -1.594, 3.285), (0.226, 0.087, 0.292))
        ball(ink, (i * 0.477 + 0.045, -1.629, 3.315), (0.185, 0.073, 0.245))
        ball(white, (i * 0.477 - 0.026, -1.702, 3.419), 0.077)
        ball(white, (i * 0.477 + 0.127, -1.702, 3.244), 0.031)
        ball(navy, (i * 0.54, -1.245, 3.923), (0.316, 0.075, 0.076), (0, i * 0.15, i * 0.41))
    ball(navy, (0, -1.438, 3.43), (0.322, 0.09, 0.29))
    ball(skin, (0, -1.459, 2.994), (0.143, 0.099, 0.083))
    if pose == "rest":
        tube(brown, [(-0.22, -1.406, 2.72), (0, -1.389, 2.637), (0.22, -1.406, 2.72)], 0.028)
    else:
        smile(2.659, -1.38, 0.375, 0.217)
    ball(navy, (0, 0, 1.37), (0.644, 0.453, 0.761))
    ball(teal, (0, -0.142, 1.598), (0.741, 0.48, 0.527))
    badge(white, 0.038, -0.62, 1.565, 0.506)
    badge(gold, -0.238, -0.619, 1.565, 0.40)
    pipe(orange, (0, 0, 0.953), (0, 0, 1.145), 0.611, 0.07)
    box(gold, (0, -0.612, 1.044), (0.38, 0.109, 0.252), 0.048)
    ball(orange, (0, -0.147, 2.031), (0.824, 0.689, 0.233))
    if pose:
        action_pose(pose)
        return
    # flowing scarf
    ball(orange, (-1.154, 0.487, 1.782), (1.287, 0.122, 0.296), (0, 0.283, 0.108))
    ball(red, (-1.026, 0.539, 1.511), (1.114, 0.129, 0.218), (0, 0.5, 0.07))
    for i in [-1, 1]:
        x = 0.525 * i
        pipe(navy, (i * 0.33, 0, 0.98), (x, 0, 0.404), 0.283, 0.108)
        pipe(blue, (x, 0, 0.278), (x, 0, 0.645), 0.312, 0.09)
        box(teal, (x, -0.139, 0.278), (0.739, 1.132, 0.51), 0.237)
        box(navy, (x, -0.122, 0.115), (0.777, 1.174, 0.23), 0.109)
        box(white, (x, -0.301, 0.452), (0.573, 0.145, 0.162), 0.069)
    tube(blue, [(-0.5, 0, 1.764), (-0.957, -0.13, 1.47), (-0.79, -0.403, 1.204)], 0.222)
    ball(teal, (-0.786, -0.39, 1.216), (0.309, 0.306, 0.331))
    ball(mint, (-0.717, -0.639, 1.29), 0.145)
    pipe(blue, (0.397, 0, 1.7), (1.161, -0.222, 1.769), 0.232, 0.095)
    pipe(teal, (1.17, -0.22, 1.77), (1.513, -0.494, 2.203), 0.271, 0.116)
    pipe(orange, (1.408, -0.441, 2.057), (1.535, -0.518, 2.233), 0.308, 0.064)
    box(teal, (1.67, -0.622, 2.476), (0.824, 0.75, 0.746), 0.267, (0, -0.272, 0))
    for i in range(3):
        ball(
            teal, (1.478 + i * 0.197, -0.912, 2.603 + i * 0.058), (0.158, 0.154, 0.237), (0, -0.29, 0)
        )
    ball(mint, (1.41, -0.998, 2.4), (0.225, 0.143, 0.159), (0, 0.312, 0))


def action_pose(pose):
    """Two poses of the same hero for the second pair of gates."""
    from mathutils import Matrix

    running = pose == "run"
    pivot = Vector((0, 0, 1))
    turn = Matrix.Rotation(radians(48 if running else 30), 4, "Z")
    lean = Matrix.Rotation(radians(16 if running else -45), 4, "Y")
    origin = Vector((0, 0, 1.4 if running else 0.78))
    b.context.view_layer.update()
    transform = Matrix.Translation(origin) @ lean @ turn @ Matrix.Translation(-pivot)
    for obj in list(scene.objects):
        obj.matrix_world = transform @ obj.matrix_world
    if running:
        ball(orange, (-0.89, 0.38, 2.22), (1.63, 0.126, 0.293), (0, 0.19, 0))
        ball(red, (-0.76, 0.42, 2.05), (1.482, 0.12, 0.23), (0, 0.41, 0))
        legs = [
            ((0.78, -0.39, 1.26), (1.43, -0.5, 0.51), -0.53),
            ((-0.764, 0.28, 0.65), (-1.72, 0.3, 0.975), 1.19),
        ]
        arms = [
            ((-1.23, -0.72, 1.72), (-1.78, -0.78, 2.248)),
            ((1.37, 0.32, 1.76), (1.98, 0.14, 2.362)),
        ]
    else:
        box(blue, (0, 0, 0.233), (5.196, 2.768, 0.45), 0.221)
        box(teal, (-1.962, 0, 1.27), (1.088, 2.557, 2.515), 0.494, (0, -0.38, 0))
        box(gold, (-1.924, -0.133, 1.854), (1.142, 2.693, 1.432), 0.543, (0, -0.52, 0))
        legs = [
            ((0.838, -0.45, 0.665), (1.989, -0.68, 0.747), -1.42),
            ((0.79, 0.51, 0.747), (1.829, 0.62, 0.796), -1.36),
        ]
        arms = [
            ((-0.35, -0.781, 0.77), (0.44, -0.773, 0.929)),
            ((-0.23, 0.741, 0.824), (0.562, 0.68, 1.156)),
        ]
    for i, (knee, foot, angle) in enumerate(legs):
        hip = origin + Vector((0.11 if i == 0 else -0.11, -0.21 if i == 0 else 0.21, 0))
        tube(navy, [hip, knee, foot], 0.255)
        ball(blue, knee, 0.274)
        boot = Matrix.Rotation(angle, 3, "Y")
        for color, z, size, r in [
            (navy, -0.229, (1.222, 0.762, 0.213), 0.102),
            (teal, 0, (1.167, 0.718, 0.524), 0.242),
            (white, 0.214, (0.171, 0.628, 0.137), 0.066),
        ]:
            box(color, Vector(foot) + boot @ Vector((0.18, 0, z)), size, r, (0, angle, 0))
    for i, (elbow, wrist) in enumerate(arms):
        shoulder = transform @ Vector((-0.54 if i == 0 else 0.54, 0, 1.693))
        tube(blue, [shoulder, elbow, wrist], 0.218)
        pipe(
            orange,
            Vector(elbow).lerp(Vector(wrist), 0.44),
            Vector(elbow).lerp(Vector(wrist), 0.66),
            0.264,
            0.057,
        )
        ball(teal, wrist, 0.343)
        ball(mint, Vector(wrist) + Vector((0.076, -0.25, 0.11)), 0.157)


def bot():
    ball(navy, (0, 0, -0.666), (0.54, 0.441, 0.534))
    ball(white, (0, -0.068, -0.664), (0.572, 0.431, 0.414))
    ball(teal, (0, 0, -1.052), (0.318, 0.296, 0.162))
    ball(glow, (0, 0, -1.161), (0.234, 0.201, 0.084))
    ball(orange, (0, -0.492, -0.71), (0.184, 0.059, 0.159))
    badge(white, -0.035, -0.552, -0.705, 0.17)
    box(white, (0, 0, 0.267), (2.124, 1.351, 1.459), 0.55)
    box(navy, (0, -0.515, 0.249), (1.928, 0.62, 1.251), 0.309)
    box(ink, (0, -0.569, 0.251), (1.796, 0.558, 1.152), 0.27)
    for i in [-1, 1]:
        ball(glow, (i * 0.436, -0.855, 0.329), (0.126, 0.053, 0.218))
        ball(teal, (i * 0.606, -0.841, 0.091), (0.105, 0.029, 0.041))
        ball(orange, (i * 1.012, 0.012, 0.279), (0.25, 0.426, 0.394))
        ball(gold, (i * 1.142, 0.009, 0.295), (0.164, 0.29, 0.298))
        pipe(navy, (i * 0.389, 0.01, -0.61), (i * 0.824, -0.107, -0.69 + i * 0.122), 0.121)
        ball(white, (i * 0.864, -0.113, -0.69 + i * 0.122), (0.202, 0.23, 0.349), (0, i * -0.67, 0))
    tube(glow, [(-0.185, -0.862, 0.131), (0, -0.87, 0.008), (0.185, -0.862, 0.131)], 0.036)
    pipe(navy, (0, 0, 0.96), (0.205, 0, 1.284), 0.056)
    ball(gold, (0.211, 0, 1.315), 0.174)


def doctor(shocked):
    # slime scientist in a flying laboratory
    ball(violet, (0, 0, -0.627), (1.529, 1, 0.692))
    pipe(navy, (0, 0, -0.761), (0, 0, -0.48), 1.434, 0.123)
    pipe(lime, (0, 0, -0.511), (0, 0, -0.347), 1.389, 0.076)
    ball(white, (0, 0, -0.226), (0.815, 0.552, 0.653))
    ball(lime, (0, -0.111, 0.793), (0.933, 0.819, 0.924))
    for i in [-1, 1]:
        ball(white, (i * 0.788, 0.208, 1.287), (0.378, 0.475, 0.772), (0, i * 0.62, 0))
        ball(white, (i * 1.067, 0.194, 1.193), (0.276, 0.354, 0.615), (0, i * 1.163, 0))
        ball(lime, (i * 0.915, -0.056, 0.697), (0.186, 0.191, 0.271))
        for color, y, r in [(violet, -0.798, 0.482), (orange, -0.921, 0.409), (white, -1.035, 0.354)]:
            ball(color, (i * 0.438, y, 0.951), (r, 0.154, r))
        ball(ink, (i * 0.398 - 0.066, -1.167, 0.947), (0.122, 0.066, 0.174))
        ball(white, (i * 0.40 - 0.10, -1.226, 1.006), 0.043)
        ball(
            violet,
            (i * 0.487, -0.973, 1.391),
            (0.39, 0.11, 0.114),
            (0, i * (0.314 if shocked else -0.309), 0),
        )
        pipe(
            white,
            (i * 0.47, 0, -0.142),
            (i * 1.29, -0.189, 0.316 if shocked else -0.129),
            0.205,
            0.104,
        )
        ball(violet, (i * 1.325, -0.225, 0.526 if shocked else -0.148), 0.249)
        ball(lime, (i * 1.079, -0.88, -0.569), (0.184, 0.092, 0.342))
    ball(white, (0.114, 0.001, 1.69), (0.272, 0.418, 0.49), (0, 0.426, 0))
    ball(lime, (0, -1.022, 0.621), (0.194, 0.188, 0.12))
    if shocked:
        ball(ink, (0, -0.876, 0.301), (0.155, 0.08, 0.186))
    else:
        smile(0.303, -0.844, 0.38, 0.197)
    for j in [-1, 0, 1]:
        ball(glow, (j * 0.49, -1.435 + 0.09 * abs(j), -0.617), (0.153, 0.057, 0.066))
    for i in range(5):
        ball(violet, (-0.55 + i * 0.24, -0.397, 1.739 + sin(i * 2.84) * 0.12), (0.263, 0.293, 0.18))
    if shocked:
        ball(violet, (-0.506, -1.187, 1.462), (0.36, 0.211, 0.39))
        ball(violet, (-0.661, -1.292, 1.108), (0.146, 0.122, 0.341))


if "hero" in targets:
    hero()
    render("hero", 900, 990, 5.43, (-0.045, -0.2, 2.415), -11, 4, True)
for pose in ("run", "rest"):
    if pose in targets:
        hero(pose)
        render(
            pose,
            620,
            620,
            5.78 if pose == "run" else 6.06,
            (0, 0, 2.645 if pose == "run" else 2.105),
            0,
            5,
            True,
        )

if "bot" in targets:
    bot()
    render("bot", 550, 550, 3, (0, 0, 0.127), -12, 5, True)
for key in ["goo", "splat"]:
    if key in targets:
        doctor(key == "splat")
        render(key, 640, 680, 3.85, (0, 0, 0.393), 13, 5, True)


def carrier():
    box(navy, (0, 0, 0.497), (3.832, 1.334, 0.384), 0.135)
    box(blue, (0, 0, 0.745), (3.863, 1.46, 0.405), 0.139)
    box(teal, (1.262, 0, 1.327), (1.108, 1.384, 1.526), 0.257)
    box(glass, (1.373, 0, 1.623), (0.809, 1.426, 0.73), 0.179)
    box(mint, (1.216, 0, 2.006), (1.014, 1.437, 0.147), 0.064)
    box(gold, (1.738, 0, 1.008), (0.543, 1.405, 0.487), 0.167)
    box(lamp, (1.939, -0.473, 0.982), (0.201, 0.47, 0.265), 0.078)
    box(steel, (1.856, 0, 0.647), (0.524, 1.514, 0.227), 0.08)
    box(orange, (-0.518, 0, 1.944), (2.621, 1.392, 2.374), 0.246)
    box(gold, (-0.518, -0.467, 1.973), (2.61, 0.688, 2.324), 0.226)
    box(white, (-0.518, -0.722, 1.976), (2.315, 0.301, 2.03), 0.145)
    for x in [-1.242, 1.298]:
        pipe(tread, (x, -0.486, 0.46), (x, -0.922, 0.46), 0.466, 0.093)
        pipe(steel, (x, -0.899, 0.46), (x, -0.956, 0.46), 0.29)
        pipe(blue, (x, -0.922, 0.46), (x, -0.98, 0.46), 0.199)
        pipe(glow, (x, -0.974, 0.46), (x, -1, 0.46), 0.098)
    for i in range(3):
        box(mint, (-0.368 + i * 0.295, -0.74, 0.611), (0.162, 0.071, 0.248), 0.032, (0, 0.34, 0))


if "carrier" in targets:
    carrier()
    render("carrier", 660, 528, 4.34, (0.02, 0, 1.57), 3, 3, True)
if "sun" in targets:
    yellow = mat("ffac00", 0, 0.26, 0.08)
    ball(yellow, (0, 0, 0), (0.877, 0.491, 0.877))
    for i in range(10):
        a = i * 0.2 * pi
        box(mat("ff8700"), (sin(a) * 1.261, 0, cos(a) * 1.261), (0.251, 0.291, 0.52), 0.12, (0, a, 0))
    render("sun", 520, 520, 3.198, (0, 0, 0), 0, 0, True)
if "sock" in targets:
    # Loft elliptical rings along the bend from toe to cuff
    ring = [
        (-1.251, -0.93, 0, 0.02, white),
        (-1.21, -0.93, 0, 0.184, white),
        (-1.132, -0.93, 0, 0.316, white),
        (-1, -0.93, 0, 0.407, white),
        (-0.824, -0.93, 0, 0.459, white),
        (-0.696, -0.93, 0, 0.465, red),
        (-0.139, -0.93, 0, 0.465, red),
    ]
    for i in range(11):
        a = i * pi / 20
        ring.append((0.03 + 0.525 * sin(a), -0.405 - 0.525 * cos(a), a, 0.465, red))
    for z, m in [(0, red), (0.452, white), (0.596, red), (0.773, white), (0.914, red), (1.206, red)]:
        ring.append((0.555, z, pi / 2, 0.465, m))
    vs = []
    fs = []
    colors = []
    for i, (x, z, a, r, m) in enumerate(ring):
        for j in range(48):
            u = j * pi / 24
            vs.append((x - r * sin(a) * cos(u), r * 0.75 * sin(u), z + r * cos(a) * cos(u)))
            if i < len(ring) - 1:
                k = i * 48 + j
                l = i * 48 + (j + 1) % 48
                fs.append((k, l, l + 48, k + 48))
                colors.append(int(m == white or (9 <= i <= 15 and abs(j - 24) < 8)))
    data = b.data.meshes.new("Knit")
    data.from_pydata(vs, [], fs)
    data.materials.append(red)
    data.materials.append(white)
    for p, m in zip(data.polygons, colors):
        p.use_smooth = True
        p.material_index = m
    scene.collection.objects.link(b.data.objects.new("Stocking", data))
    box(white, (0.555, 0, 1.196), (1.067, 0.78, 0.419), 0.14)
    render("sock", 520, 520, 3.278, (-0.036, 0, 0), 0, 0, True)
