"""Modela a estrutura do estádio no Blender, calcula as sombras (oclusão) e exporta para o demo.

Uso:  blender --background --python blender/build.py
Saída: public/models/estrutura.glb, public/models/sombra-degraus.png, public/models/sombra-campo.png
Coordenadas: o demo usa Y para cima (x, y, z); o Blender usa Z para cima (x, -z, y).
"""
import bpy, json, math, os
import numpy as np
from mathutils import Vector

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.path.join(ROOT, "public", "models")
os.makedirs(OUT, exist_ok=True)
SAMPLES = int(os.environ.get("BAKE_SAMPLES", "160"))

# ---------- mesma matemática de src/lib/stadium.ts ----------
A0, B0, EXP = 92, 60, 2.5
ROOF_RIM_D, ROOF_RIM_Y, ROOF_OUT_D, ROOF_OUT_Y, FACADE_D = 14, 31, 56, 38.5, 54
N_UP_MIN, DEPTH, D_L0, N_LOWER, Y_L0, RISE_L = 6, 0.82, 3, 22, 2.4, 0.4
D_LEND = D_L0 + N_LOWER * DEPTH
Y_LEND = Y_L0 + N_LOWER * RISE_L
END_BACK_D = D_LEND + N_UP_MIN * DEPTH


def ring_pt(phi, d):
    a, b = A0 + d, B0 + d
    r = ((abs(math.cos(phi)) / a) ** EXP + (abs(math.sin(phi)) / b) ** EXP) ** (-1 / EXP)
    return r * math.cos(phi), r * math.sin(phi)


def wrap(a):
    return (a + math.pi) % (2 * math.pi) - math.pi


def smooth(a, b, x):
    t = min(1, max(0, (x - a) / (b - a)))
    return t * t * (3 - 2 * t)


def gap_factor(phi):
    return 1 - smooth(0.55, 1.2, abs(abs(wrap(phi)) - math.pi / 2))


def is_open_end(phi):
    return gap_factor(phi) < 0.2


def roof_y(t):
    return ROOF_RIM_Y + (ROOF_OUT_Y - ROOF_RIM_Y) * t + 1.3 * math.sin(math.pi * t)


def roof_y_d(d):
    return roof_y((d - ROOF_RIM_D) / (ROOF_OUT_D - ROOF_RIM_D))


def V(x, y, z):  # ponto em coordenadas do demo -> Blender
    return Vector((x, -z, y))


def R(phi, d, y):
    x, z = ring_pt(phi, d)
    return V(x, y, z)


# ---------- construtor de malhas ----------
class Mesh:
    def __init__(self, name, color, rough=0.8, metal=0.0):
        self.name, self.color, self.rough, self.metal = name, color, rough, metal
        self.v, self.f = [], []

    def quad(self, a, b, c, d):
        n = len(self.v)
        self.v += [a, b, c, d]
        self.f.append((n, n + 1, n + 2, n + 3))

    def rod(self, a, b, r, sides=5):
        d = b - a
        if d.length < 1e-4:
            return
        d.normalize()
        u = d.orthogonal().normalized()
        w = d.cross(u)
        n = len(self.v)
        for p in (a, b):
            for i in range(sides):
                t = 2 * math.pi * i / sides
                self.v.append(p + u * math.cos(t) * r + w * math.sin(t) * r)
        for i in range(sides):
            j = (i + 1) % sides
            self.f.append((n + i, n + j, n + sides + j, n + sides + i))

    def box(self, center, sx, sy, sz, yaw=0.0):
        """center em coordenadas do demo; sx/sz na horizontal, sy altura."""
        cx, cy, cz = center
        c, s = math.cos(yaw), math.sin(yaw)
        pts = []
        for dy in (-sy / 2, sy / 2):
            for dx, dz in ((-1, -1), (1, -1), (1, 1), (-1, 1)):
                x, z = dx * sx / 2, dz * sz / 2
                pts.append(V(cx + x * c + z * s, cy + dy, cz - x * s + z * c))
        for idx in ((0, 1, 2, 3), (4, 7, 6, 5), (0, 4, 5, 1), (1, 5, 6, 2), (2, 6, 7, 3), (3, 7, 4, 0)):
            self.quad(*[pts[i] for i in idx])

    def cylinder(self, x, z, r0, r1, y0, y1, sides=24, cap=True):
        n = len(self.v)
        for y, r in ((y0, r0), (y1, r1)):
            for i in range(sides):
                t = 2 * math.pi * i / sides
                self.v.append(V(x + math.cos(t) * r, y, z + math.sin(t) * r))
        for i in range(sides):
            j = (i + 1) % sides
            self.f.append((n + i, n + j, n + sides + j, n + sides + i))
        if cap:
            self.f.append(tuple(n + sides + i for i in range(sides)))

    def build(self):
        me = bpy.data.meshes.new(self.name)
        me.from_pydata(self.v, [], self.f)
        me.update()
        ob = bpy.data.objects.new(self.name, me)
        bpy.context.collection.objects.link(ob)
        mat = bpy.data.materials.new(self.name)
        mat.use_nodes = True
        bsdf = mat.node_tree.nodes.get("Principled BSDF")
        col = [srgb_to_linear(c) for c in hex_rgb(self.color)] + [1]
        bsdf.inputs["Base Color"].default_value = col
        bsdf.inputs["Roughness"].default_value = self.rough
        bsdf.inputs["Metallic"].default_value = self.metal
        me.materials.append(mat)
        return ob


def hex_rgb(h):
    return [int(h[i : i + 2], 16) / 255 for i in (1, 3, 5)]


def srgb_to_linear(c):
    return c / 12.92 if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4


TAU = 2 * math.pi


# ---------- cobertura ----------
def build_roof():
    mem = Mesh("roof_membrane", "#eceae4", 0.9)
    N, RS = 300, 8
    for i in range(N):
        p0, p1 = TAU * i / N, TAU * (i + 1) / N
        for k in range(RS):
            t0, t1 = k / RS, (k + 1) / RS
            d0 = ROOF_RIM_D + (ROOF_OUT_D - ROOF_RIM_D) * t0
            d1 = ROOF_RIM_D + (ROOF_OUT_D - ROOF_RIM_D) * t1
            # leve barriga da lona entre as treliças
            sag = -0.22 if i % 2 else 0.0
            sag_next = -0.22 if (i + 1) % 2 else 0.0
            mem.quad(R(p0, d0, roof_y(t0) + sag), R(p1, d0, roof_y(t0) + sag_next),
                     R(p1, d1, roof_y(t1) + sag_next), R(p0, d1, roof_y(t1) + sag))
    steel = Mesh("roof_steel", "#d9dde2", 0.5, 0.2)
    # treliças radiais (banzo superior, inferior e diagonais) — o que se vê de baixo nas fotos
    N = 150
    for i in range(N):
        phi = TAU * i / N
        K = 9
        top, bot = [], []
        for k in range(K + 1):
            d = ROOF_RIM_D + (ROOF_OUT_D - 1 - ROOF_RIM_D) * k / K
            top.append(R(phi, d, roof_y_d(d) - 0.35))
            depth = 2.1 * (1 - 0.55 * k / K)
            bot.append(R(phi, d, roof_y_d(d) - 0.35 - depth))
        for k in range(K):
            steel.rod(top[k], top[k + 1], 0.13, 4)
            steel.rod(bot[k], bot[k + 1], 0.16, 4)
            steel.rod(bot[k], top[k + 1], 0.09, 3)
            steel.rod(top[k], bot[k], 0.09, 3)
    # anéis de travamento e treliça do aro interno
    def ring(d, y, r, n=200, sides=5):
        pts = [R(TAU * i / n, d, y) for i in range(n)]
        for i in range(n):
            steel.rod(pts[i], pts[(i + 1) % n], r, sides)

    ring(ROOF_RIM_D, ROOF_RIM_Y - 2.4, 0.5, 260, 6)
    ring(ROOF_RIM_D - 0.3, ROOF_RIM_Y + 2.2, 0.45, 260, 6)
    for d in (24, 34, 44):
        ring(d, roof_y_d(d) - 1.9, 0.22)
    M = 220
    for i in range(M):
        p0, p1 = TAU * i / M, TAU * (i + 1) / M
        lo, hi = R(p0, ROOF_RIM_D, ROOF_RIM_Y - 2.4), R(p0, ROOF_RIM_D - 0.3, ROOF_RIM_Y + 2.2)
        steel.rod(lo, hi, 0.13, 4)
        steel.rod(lo, R(p1, ROOF_RIM_D - 0.3, ROOF_RIM_Y + 2.2), 0.11, 4)
    return [mem.build(), steel.build()]


# ---------- arcos e pilares (mesmo traçado da etapa 1) ----------
CORNER, PYLON_D, PYLON_TOP = 0.66, 62, 40


def foot(corner, toward):
    x, z = ring_pt(corner + math.copysign(0.03, wrap(toward - corner)), PYLON_D)
    return Vector((x, PYLON_TOP, z))


def build_arches():
    arch = Mesh("arches", "#f3f4f6", 0.45, 0.2)
    cables = Mesh("cables", "#d5d9de", 0.5, 0.3)
    sides = [(CORNER, math.pi - CORNER, (0, 1), 20, 26), (-math.pi + CORNER, -CORNER, (0, -1), 20, 26),
             (-CORNER, CORNER, (1, 0), 25, 22), (math.pi - CORNER, math.pi + CORNER, (-1, 0), 25, 22)]
    for a, b, out, bulge, h in sides:
        mid = a + wrap(b - a) / 2
        A, B = foot(a, mid), foot(b, mid)
        N = 38
        along = Vector((B.x - A.x, 0, B.z - A.z)).normalized()
        n = Vector((-along.z, 0, along.x))
        top, left, right = [], [], []
        for i in range(N + 1):
            s = i / N
            arc = 4 * s * (1 - s)
            p = A.lerp(B, s)
            p.x += out[0] * bulge * arc
            p.z += out[1] * bulge * arc
            p.y = PYLON_TOP + h * arc
            w = 0.3 + 0.7 * math.sqrt(math.sin(math.pi * min(0.999, max(0.001, s))))
            top.append(p + Vector((0, 3 * w, 0)))
            left.append(p + n * 2.1 * w + Vector((0, -1.3 * w, 0)))
            right.append(p - n * 2.1 * w + Vector((0, -1.3 * w, 0)))
        B_ = lambda q: V(q.x, q.y, q.z)
        for i in range(N + 1):
            arch.rod(B_(top[i]), B_(left[i]), 0.2, 4)
            arch.rod(B_(top[i]), B_(right[i]), 0.2, 4)
            arch.rod(B_(left[i]), B_(right[i]), 0.2, 4)
            if i < N:
                for chord in (top, left, right):
                    arch.rod(B_(chord[i]), B_(chord[i + 1]), 0.66, 8)
                for u, v in ((top, left), (top, right), (left, right)):
                    if i % 2:
                        arch.rod(B_(u[i]), B_(v[i + 1]), 0.18, 4)
                    else:
                        arch.rod(B_(v[i]), B_(u[i + 1]), 0.18, 4)
        for i in range(4, N - 3, 2):
            p = left[i].lerp(right[i], 0.5)
            phi = math.atan2(p.z, p.x)
            for d in (20, 52):
                cables.rod(B_(p), R(phi, d, roof_y_d(d) + 0.2), 0.08, 3)
    pylons = Mesh("pylons", "#e9e7e1", 0.7)
    for c in (CORNER, math.pi - CORNER, math.pi + CORNER, -CORNER):
        for direction in (-1, 1):
            f = foot(c, c + direction)
            pylons.cylinder(f.x, f.z, 2.5, 2.1, 0, PYLON_TOP, 28)
            for y in (8, 16, 24, 32, PYLON_TOP - 0.6):
                pylons.cylinder(f.x, f.z, 2.75, 2.75, y, y + 0.7, 28)
    return [arch.build(), cables.build(), pylons.build()]


# ---------- fachada com pilares, lajes e vãos de verdade ----------
def build_facade():
    wall = Mesh("facade", "#d9d6cc", 0.85)
    glass = Mesh("facade_glass", "#2b3038", 0.35, 0.2)
    trim = Mesh("facade_trim", "#c9962f", 0.6)
    N = 180
    floors = [0.0, 7.4, 14.8, 22.2, 29.6]
    for i in range(N):
        p0, p1 = TAU * i / N, TAU * (i + 1) / N
        if is_open_end((p0 + p1) / 2):
            continue
        # pano recuado de vidro
        glass.quad(R(p0, FACADE_D - 1.6, 0), R(p1, FACADE_D - 1.6, 0), R(p1, FACADE_D - 1.6, 34), R(p0, FACADE_D - 1.6, 34))
        # lajes
        for y in floors[1:]:
            for h0, d0, d1 in ((y, FACADE_D - 1.6, FACADE_D + 0.5),):
                wall.quad(R(p0, d1, h0), R(p1, d1, h0), R(p1, d1, h0 + 1.3), R(p0, d1, h0 + 1.3))
                wall.quad(R(p0, d0, h0 + 1.3), R(p0, d1, h0 + 1.3), R(p1, d1, h0 + 1.3), R(p1, d0, h0 + 1.3))
                wall.quad(R(p0, d0, h0), R(p1, d0, h0), R(p1, d1, h0), R(p0, d1, h0))
        trim.quad(R(p0, FACADE_D + 0.55, 3.2), R(p1, FACADE_D + 0.55, 3.2), R(p1, FACADE_D + 0.55, 4.1), R(p0, FACADE_D + 0.55, 4.1))
        wall.quad(R(p0, FACADE_D, 34), R(p1, FACADE_D, 34), R(p1, FACADE_D, 38), R(p0, FACADE_D, 38))
        # pilares inclinados que avançam até a cobertura
        if i % 2 == 0:
            wall.rod(R(p0, FACADE_D + 1.3, 0), R(p0, FACADE_D + 0.2, 37.5), 0.75, 4)
    return [wall.build(), glass.build(), trim.build()]


# ---------- pórticos das pontas, rampas e anexos ----------
def build_portals():
    con = Mesh("portals", "#bfbbb0", 0.9)
    steel = Mesh("portal_steel", "#d5d8dc", 0.5, 0.2)
    D, H = END_BACK_D + 3.5, 21
    for phi0 in (0, math.pi):
        N, prev = 12, None
        for i in range(N + 1):
            phi = phi0 - 0.54 + 1.08 * i / N
            x, z = ring_pt(phi, D)
            yaw = math.atan2(-x, -z)
            con.box((x, H / 2, z), 1.2, H, 2.0, yaw)
            con.box((x, 0.5, z), 2.2, 1.0, 3.0, yaw)
            con.rod(R(phi, D - 0.4, H - 5.5), R(phi, D - 3.4, H - 0.6), 0.6, 4)
            if i % 2 == 0:
                steel.rod(R(phi, D, H), R(phi, D, roof_y_d(D)), 0.28, 6)
            if prev is not None:
                con.rod(R(prev, D, H), R(phi, D, H), 0.75, 4)
                con.rod(R(prev, D, H - 6), R(phi, D, H - 6), 0.6, 4)
                con.rod(R(prev, D - 3.4, H - 0.4), R(phi, D - 3.4, H - 0.4), 0.55, 4)
                for y in (H + 1.4, H - 6 + 1.2):  # guarda-corpo
                    steel.rod(R(prev, D, y), R(phi, D, y), 0.07, 4)
            prev = phi
    return [con.build(), steel.build()]


def build_annex():
    con = Mesh("annex", "#d6d3ca", 0.85)
    dark = Mesh("annex_dark", "#6d6b66", 0.9)
    for z in (-50, 50):
        con.cylinder(174, z, 21, 21, 0, 19, 64, False)
        for i in range(72):  # aletas verticais
            t = TAU * i / 72
            con.box((174 + math.cos(t) * 21.5, 10, z + math.sin(t) * 21.5), 1.4, 17, 0.5, -t)
        dark.cylinder(174, z, 22.4, 22.4, 19, 20.6, 64, True)
        con.cylinder(174, z, 9, 9, 20.6, 23, 32, False)
    con.box((172, 13, 0), 30, 26, 46)
    dark.box((172, 26.6, 0), 32, 1.2, 48)
    for x, z, w, d, h in ((-48, 142, 58, 26, 8), (14, 146, 44, 22, 6)):
        con.box((x, h / 2, z), w, h, d)
        dark.box((x, h + 0.4, z), w + 1.5, 0.8, d + 1.5)
    for y in (4, 9, 14, 19, 24):
        dark.box((156.9, y, 0), 0.3, 1.8, 44)
        dark.box((187.1, y, 0), 0.3, 1.8, 44)
    return [con.build(), dark.build()]


# ---------- degraus (geometria exportada do app) e campo, só para calcular sombras ----------
def image(name, w, h):
    img = bpy.data.images.new(name, w, h, alpha=False)
    img.generated_color = (1, 1, 1, 1)
    return img


def bake_target(ob, img):
    mat = bpy.data.materials.new(ob.name + "_bake")
    mat.use_nodes = True
    node = mat.node_tree.nodes.new("ShaderNodeTexImage")
    node.image = img
    mat.node_tree.nodes.active = node
    ob.data.materials.clear()
    ob.data.materials.append(mat)


def build_terraces():
    with open(os.path.join(ROOT, "blender", "data.json")) as f:
        data = json.load(f)
    pos, uv = data["pos"], data["uv"]
    n = len(pos) // 3
    verts = [V(pos[i * 3], pos[i * 3 + 1], pos[i * 3 + 2]) for i in range(n)]
    faces = [(i, i + 1, i + 2) for i in range(0, n, 3)]
    me = bpy.data.meshes.new("terraces")
    me.from_pydata(verts, [], faces)
    layer = me.uv_layers.new(name="UVMap")
    for poly in me.polygons:
        for li in poly.loop_indices:
            vi = me.loops[li].vertex_index
            layer.data[li].uv = (uv[vi * 2], uv[vi * 2 + 1])
    ob = bpy.data.objects.new("terraces", me)
    bpy.context.collection.objects.link(ob)
    return ob


def build_ground():
    me = bpy.data.meshes.new("ground")
    pts = [V(-95, 0.05, 63), V(95, 0.05, 63), V(95, 0.05, -63), V(-95, 0.05, -63)]
    me.from_pydata(pts, [], [(0, 1, 2, 3)])
    layer = me.uv_layers.new(name="UVMap")
    # igual ao PlaneGeometry do three girado -90° em X
    for li, uv in zip(range(4), ((0, 0), (1, 0), (1, 1), (0, 1))):
        layer.data[li].uv = uv
    ob = bpy.data.objects.new("ground", me)
    bpy.context.collection.objects.link(ob)
    return ob


# ---------- cálculo (bake) ----------
def setup_cycles():
    scene = bpy.context.scene
    scene.render.engine = "CYCLES"
    prefs = bpy.context.preferences.addons["cycles"].preferences
    used = "CPU"
    for backend in ("OPTIX", "CUDA"):
        try:
            prefs.compute_device_type = backend
            prefs.get_devices()
            gpus = [d for d in prefs.devices if d.type == backend]
            if gpus:
                for d in prefs.devices:
                    d.use = d.type == backend
                scene.cycles.device = "GPU"
                used = f"{backend}: {gpus[0].name}"
                break
        except Exception as e:
            print("sem", backend, e)
    scene.cycles.samples = SAMPLES
    world = scene.world or bpy.data.worlds.new("w")
    scene.world = world
    world.light_settings.distance = 48  # alcance da oclusão: pega a cobertura sobre as arquibancadas
    print("BAKE em", used, "amostras", SAMPLES)


def select_only(ob):
    for o in bpy.context.scene.objects:
        o.select_set(False)
    ob.select_set(True)
    bpy.context.view_layer.objects.active = ob


def bake_image(ob, img, path):
    select_only(ob)
    bpy.ops.object.bake(type="AO", margin=6, use_clear=True)
    # suaviza o contraste (a oclusão nunca deixa o concreto preto)
    px = np.empty(len(img.pixels), dtype=np.float32)
    img.pixels.foreach_get(px)
    px = px.reshape(-1, 4)
    px[:, :3] = 0.5 + 0.5 * px[:, :3]
    img.pixels.foreach_set(px.ravel())
    img.filepath_raw = path
    img.file_format = "PNG"
    img.save()
    print("salvo", path)


def bake_vertex(ob):
    me = ob.data
    attr = me.color_attributes.new(name="Col", type="BYTE_COLOR", domain="CORNER")
    me.color_attributes.active_color = attr
    select_only(ob)
    bpy.context.scene.render.bake.target = "VERTEX_COLORS"
    bpy.ops.object.bake(type="AO")
    # suaviza o contraste: a oclusão só escurece até 45% do valor
    for d in attr.data:
        v = 0.45 + 0.55 * d.color[0]
        d.color = (v, v, v, 1)
    bpy.context.scene.render.bake.target = "IMAGE_TEXTURES"


def main():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    structure = build_roof() + build_arches() + build_facade() + build_portals() + build_annex()
    terraces = build_terraces()
    ground = build_ground()
    setup_cycles()

    timg = image("sombra_degraus", 4096, 1024)
    bake_target(terraces, timg)
    bake_image(terraces, timg, os.path.join(OUT, "sombra-degraus.png"))

    gimg = image("sombra_campo", 1024, 680)
    bake_target(ground, gimg)
    bake_image(ground, gimg, os.path.join(OUT, "sombra-campo.png"))

    for ob in structure:
        if ob.name in ("cables",):
            continue
        bake_vertex(ob)
        print("oclusão por vértice:", ob.name, len(ob.data.vertices))

    for o in bpy.context.scene.objects:
        o.select_set(o in structure)
    glb = os.path.join(OUT, "estrutura.glb")
    bpy.ops.export_scene.gltf(filepath=glb, export_format="GLB", use_selection=True, export_yup=True,
                              export_vertex_color="ACTIVE", export_texcoords=False, export_apply=True,
                              export_draco_mesh_compression_enable=True, export_draco_mesh_compression_level=6,
                              export_draco_position_quantization=16, export_draco_color_quantization=10)
    tris = sum(len(p.vertices) - 2 for o in structure for p in o.data.polygons)
    print("EXPORTADO", glb, "triangulos", tris, "bytes", os.path.getsize(glb))


main()
