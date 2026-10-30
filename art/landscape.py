"""Ink-wash landscapes for the app, one per part of the day.

Run with Blender 5:
    blender --background --python art/landscape.py -- <out_dir>

Every ridge is a flat silhouette whose ink fades into mist toward its foot,
the way shanshui painters leave the base of each mountain unpainted. Nearer
ridges are darker; the farthest are barely there. Fixed seeds, so a re-render
gives the same pictures.
"""

import math
import os
import random
import sys

import bpy

W, H = 1080, 1920
VIEW_H = 18.0
VIEW_W = VIEW_H * W / H

# paper, sky tint at top, ink, mist, sun/moon (colour, x, z, radius) or None
PHASES = {
    "dawn": dict(paper=(0.96, 0.94, 0.90), sky=(0.96, 0.86, 0.80), ink=(0.20, 0.22, 0.24),
                 mist=(0.95, 0.89, 0.85), orb=((0.82, 0.36, 0.30), 3.3, 12.4, 0.85), seed=11),
    "day": dict(paper=(0.96, 0.95, 0.91), sky=(0.90, 0.92, 0.90), ink=(0.16, 0.20, 0.19),
                mist=(0.95, 0.95, 0.92), orb=None, seed=23),
    "dusk": dict(paper=(0.94, 0.90, 0.84), sky=(0.93, 0.80, 0.70), ink=(0.20, 0.17, 0.17),
                 mist=(0.94, 0.86, 0.79), orb=((0.66, 0.20, 0.17), -3.3, 10.6, 1.0), seed=37),
    # Moonlit rather than black: dark text must still read over it.
    "night": dict(paper=(0.42, 0.46, 0.55), sky=(0.55, 0.58, 0.66), ink=(0.07, 0.09, 0.13),
                  mist=(0.66, 0.68, 0.74), orb=((0.97, 0.95, 0.88), 3.3, 13.6, 0.7), seed=41),
}

# depth (y), base z, peak height, roughness, ink strength 0..1
RIDGES = [
    (60, 5.8, 5.0, 0.55, 0.30),
    (50, 4.6, 4.4, 0.60, 0.46),
    (40, 3.2, 3.8, 0.65, 0.62),
    (30, 1.8, 3.4, 0.70, 0.80),
    (20, 0.2, 3.0, 0.80, 0.97),
]


def lerp(a, b, t):
    return tuple(x + (y - x) * t for x, y in zip(a, b))


def reset():
    # Clear the startup scene in place; reloading factory settings from a
    # script crashes headless Blender 5 on some Windows machines.
    for ob in list(bpy.data.objects):
        bpy.data.objects.remove(ob, do_unlink=True)
    for coll in (bpy.data.meshes, bpy.data.materials, bpy.data.cameras, bpy.data.lights):
        for block in list(coll):
            coll.remove(block)
    scene = bpy.context.scene
    # Cycles on the CPU: everything is emission, so a few samples are clean,
    # and it needs no GPU when rendering headless.
    scene.render.engine = "CYCLES"
    scene.cycles.device = "CPU"
    scene.cycles.samples = 8
    scene.cycles.use_denoising = False
    scene.render.resolution_x, scene.render.resolution_y = W, H
    scene.render.film_transparent = False
    scene.view_settings.view_transform = "Standard"
    scene.view_settings.look = "None"
    scene.render.image_settings.file_format = "JPEG"
    scene.render.image_settings.quality = 82
    cam_data = bpy.data.cameras.new("cam")
    cam_data.type = "ORTHO"
    cam_data.ortho_scale = VIEW_H
    cam = bpy.data.objects.new("cam", cam_data)
    cam.location = (0, -10, VIEW_H / 2)
    cam.rotation_euler = (math.pi / 2, 0, 0)
    scene.collection.objects.link(cam)
    scene.camera = cam
    cam_data.clip_end = 200
    return scene


def emission_material(name, top, bottom, grain=0.0, fade_from=0.0):
    """Colour fades from `top` at the mesh's highest point to `bottom` at its base."""
    mat = bpy.data.materials.new(name)
    mat.use_nodes = True
    nt = mat.node_tree
    nt.nodes.clear()
    out = nt.nodes.new("ShaderNodeOutputMaterial")
    em = nt.nodes.new("ShaderNodeEmission")
    coord = nt.nodes.new("ShaderNodeTexCoord")
    sep = nt.nodes.new("ShaderNodeSeparateXYZ")
    ramp = nt.nodes.new("ShaderNodeValToRGB")
    ramp.color_ramp.interpolation = "EASE"
    ramp.color_ramp.elements[0].position = fade_from
    ramp.color_ramp.elements[0].color = (*bottom, 1)
    ramp.color_ramp.elements[1].position = 1.0
    ramp.color_ramp.elements[1].color = (*top, 1)
    nt.links.new(coord.outputs["Generated"], sep.inputs[0])
    if grain:
        # Dry-brush streaks: noise stretched along x nudges the gradient.
        noise = nt.nodes.new("ShaderNodeTexNoise")
        noise.inputs["Scale"].default_value = 9.0
        noise.inputs["Detail"].default_value = 8.0
        mapping = nt.nodes.new("ShaderNodeMapping")
        mapping.inputs["Scale"].default_value = (0.25, 1.0, 3.0)
        nt.links.new(coord.outputs["Generated"], mapping.inputs[0])
        nt.links.new(mapping.outputs[0], noise.inputs["Vector"])
        mix = nt.nodes.new("ShaderNodeMath")
        mix.operation = "MULTIPLY_ADD"
        mix.inputs[1].default_value = grain
        sub = nt.nodes.new("ShaderNodeMath")
        sub.operation = "SUBTRACT"
        nt.links.new(noise.outputs["Fac"], sub.inputs[0])
        sub.inputs[1].default_value = 0.5
        nt.links.new(sub.outputs[0], mix.inputs[0])
        nt.links.new(sep.outputs["Z"], mix.inputs[2])
        nt.links.new(mix.outputs[0], ramp.inputs["Fac"])
    else:
        nt.links.new(sep.outputs["Z"], ramp.inputs["Fac"])
    nt.links.new(ramp.outputs["Color"], em.inputs["Color"])
    nt.links.new(em.outputs[0], out.inputs["Surface"])
    return mat


def flat_material(name, colour):
    mat = bpy.data.materials.new(name)
    mat.use_nodes = True
    nt = mat.node_tree
    nt.nodes.clear()
    out = nt.nodes.new("ShaderNodeOutputMaterial")
    em = nt.nodes.new("ShaderNodeEmission")
    em.inputs["Color"].default_value = (*colour, 1)
    nt.links.new(em.outputs[0], out.inputs["Surface"])
    return mat


def mesh_object(name, verts, faces, mat):
    me = bpy.data.meshes.new(name)
    me.from_pydata(verts, [], faces)
    me.update()
    ob = bpy.data.objects.new(name, me)
    ob.data.materials.append(mat)
    bpy.context.scene.collection.objects.link(ob)
    return ob


def ridge_profile(rng, n, height, rough):
    """Peaks with steep sides, like the karst hills of Guilin rather than rolling downs."""
    xs = [-VIEW_W * 0.75 + i * (VIEW_W * 1.5) / (n - 1) for i in range(n)]
    peaks = [(rng.uniform(-VIEW_W * 0.7, VIEW_W * 0.7), rng.uniform(0.45, 1.0) * height,
              rng.uniform(0.6, 1.6)) for _ in range(rng.randint(3, 5))]
    phases = [rng.uniform(0, 6.28) for _ in range(4)]
    hs = []
    for x in xs:
        h = 0.0
        for px, ph, pw in peaks:
            d = abs(x - px) / pw
            h = max(h, ph * math.exp(-d * d * 1.4))
        detail = sum(math.sin(x * f + p) / f for f, p in zip((3.1, 7.3, 13.7, 29.0), phases))
        hs.append(max(0.05, h + detail * 0.12 * rough * height / 3))
    return xs, hs


def add_ridge(i, rng, y, base, height, rough, strength, pal):
    xs, hs = ridge_profile(rng, 260, height, rough)
    floor = base - 2.5
    verts, faces = [], []
    for x, h in zip(xs, hs):
        verts.append((x, y, floor))
        verts.append((x, y, base + h))
    for k in range(len(xs) - 1):
        a = 2 * k
        faces.append((a, a + 2, a + 3, a + 1))
    top = lerp(pal["mist"], pal["ink"], strength)
    # The mesh runs from `floor` to the highest peak; below the ridge's own
    # base it is pure mist, so valleys dissolve instead of drawing a line.
    peak = max(hs)
    fade_from = (base - floor + 0.25 * peak) / (base - floor + peak)
    mat = emission_material(f"ridge{i}", top, pal["mist"], grain=0.10, fade_from=fade_from)
    mesh_object(f"ridge{i}", verts, faces, mat)
    return xs, hs


def add_pine(name, x, z, y, scale, colour, rng, lean_dir=1):
    """A cliff pine as painted at Huangshan: a bent trunk, branches reaching
    sideways, and flat-bottomed, domed clouds of needles at their ends."""
    mat = flat_material(name, colour)
    verts, faces = [], []

    def stroke(p0, p1, w0, w1):
        dx, dz = p1[0] - p0[0], p1[1] - p0[1]
        n = math.hypot(dx, dz) or 1
        nx, nz = -dz / n, dx / n
        o = len(verts)
        verts.extend([(p0[0] - nx * w0, y, p0[1] - nz * w0), (p0[0] + nx * w0, y, p0[1] + nz * w0),
                      (p1[0] + nx * w1, y, p1[1] + nz * w1), (p1[0] - nx * w1, y, p1[1] - nz * w1)])
        faces.append((o, o + 1, o + 2, o + 3))

    def needle_cloud(cx, cz, span, thick):
        # Flat underside, lumpy dome on top.
        o = len(verts)
        seg = 28
        bumps = [rng.uniform(0.75, 1.15) for _ in range(5)]
        for s in range(seg + 1):
            a = math.pi * s / seg
            bump = bumps[min(4, int(s / seg * 5))]
            verts.append((cx - math.cos(a) * span, y, cz + math.sin(a) * thick * bump))
        verts.append((cx, y, cz - thick * 0.12))
        for s in range(seg):
            faces.append((o + s, o + s + 1, o + seg + 1))

    # Trunk: a few segments bending one way, then back.
    pts = [(x, z)]
    seg_len = 0.55 * scale
    angle = math.pi / 2
    for k in range(5):
        angle += lean_dir * rng.uniform(0.05, 0.28) * (1 if k < 3 else -1.6)
        px, pz = pts[-1]
        pts.append((px + math.cos(angle) * seg_len, pz + math.sin(angle) * seg_len))
    for k in range(len(pts) - 1):
        w0 = 0.085 * scale * (1 - k / len(pts)) + 0.02 * scale
        stroke(pts[k], pts[k + 1], w0, w0 * 0.85)
    # Branches from the upper trunk, each ending in a needle cloud.
    for k, side in ((2, -1), (3, 1), (4, -1), (5, 1)):
        bx, bz = pts[k]
        reach = rng.uniform(0.7, 1.25) * scale * (1.25 if side == lean_dir else 0.8)
        ex, ez = bx + side * reach, bz + rng.uniform(-0.05, 0.25) * scale
        stroke((bx, bz), (ex, ez), 0.03 * scale, 0.015 * scale)
        needle_cloud(ex - side * 0.15 * scale, ez, rng.uniform(0.45, 0.7) * scale, 0.26 * scale)
    tx, tz = pts[-1]
    needle_cloud(tx, tz, 0.5 * scale, 0.3 * scale)
    mesh_object(name, verts, faces, mat)


def add_birds(rng, colour, y=70):
    """Three far-off birds: two short arcs each."""
    mat = flat_material("birds", colour)
    verts, faces = [], []
    for _ in range(3):
        cx, cz = rng.uniform(-3.5, 3.5), rng.uniform(12.0, 15.5)
        s = rng.uniform(0.12, 0.2)
        for side in (-1, 1):
            o = len(verts)
            pts = [(cx + side * s * t, cz + s * 0.55 * math.sin(math.pi * t)) for t in (0, 0.33, 0.66, 1.0)]
            for px, pz in pts:
                verts.extend([(px, y, pz - 0.012), (px, y, pz + 0.012)])
            for k in range(3):
                a = o + 2 * k
                faces.append((a, a + 2, a + 3, a + 1))
    mesh_object("birds", verts, faces, mat)


def add_disc(name, x, z, y, r, colour):
    seg = 64
    verts = [(x + math.cos(2 * math.pi * s / seg) * r, y, z + math.sin(2 * math.pi * s / seg) * r)
             for s in range(seg)] + [(x, y, z)]
    faces = [(s, (s + 1) % seg, seg) for s in range(seg)]
    mesh_object(name, verts, faces, flat_material(name, colour))


def add_sky(pal):
    """Back plane: paper at the top, a faint tint toward the horizon, with grain."""
    verts = [(-VIEW_W, 90, -1), (VIEW_W, 90, -1), (VIEW_W, 90, VIEW_H + 1), (-VIEW_W, 90, VIEW_H + 1)]
    # Below the horizon band the sky is exactly the mist colour, so the foot
    # of every ridge (which fades to mist) meets it without a seam.
    mat = emission_material("sky", pal["paper"], pal["mist"], grain=0.0, fade_from=0.42)
    mesh_object("sky", verts, [(0, 1, 2, 3)], mat)


def add_mist_band(name, z, y, height, pal, strength):
    """A soft horizontal band of mist between ridges."""
    verts = [(-VIEW_W, y, z), (VIEW_W, y, z), (VIEW_W, y, z + height), (-VIEW_W, y, z + height)]
    mat = emission_material(name, lerp(pal["mist"], pal["paper"], 0.4), pal["mist"], grain=0.0)
    ob = mesh_object(name, verts, [(0, 1, 2, 3)], mat)
    # Mist only covers the lower part of the band: alpha would be nicer, but a
    # solid band hidden behind the next ridge reads the same and renders anywhere.
    return ob


def render(phase, out_dir):
    pal = PHASES[phase]
    rng = random.Random(pal["seed"])
    scene = reset()
    add_sky(pal)
    if pal["orb"]:
        colour, ox, oz, r = pal["orb"]
        add_disc("orb", ox, oz, 80, r, colour)
    nearest = None
    for i, (y, base, height, rough, strength) in enumerate(RIDGES):
        nearest = add_ridge(i, rng, y, base, height, rough, strength, pal)
    xs, hs = nearest
    # Two pines on the nearest ridge, near its highest point on the left.
    left = [(x, h) for x, h in zip(xs, hs) if -VIEW_W * 0.32 < x < -VIEW_W * 0.05]
    if left:
        px, ph = max(left, key=lambda t: t[1])
        base = RIDGES[-1][1]
        add_pine("pine0", px, base + ph - 0.25, 15, 1.0, pal["ink"], rng, lean_dir=1)
        add_pine("pine1", px + 1.1, base + ph - 0.7, 15.5, 0.65, pal["ink"], rng, lean_dir=-1)
    if phase != "night":
        add_birds(rng, lerp(pal["paper"], pal["ink"], 0.7))
    scene.render.filepath = os.path.join(out_dir, f"{phase}.jpg")
    bpy.ops.render.render(write_still=True)


if __name__ == "__main__":
    out = sys.argv[sys.argv.index("--") + 1] if "--" in sys.argv else os.getcwd()
    os.makedirs(out, exist_ok=True)
    for ph in PHASES:
        render(ph, out)
