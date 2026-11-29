# Builds the low-poly district assets in a temporary scene and exports GLBs.
# Run inside Blender (via Blender MCP or: blender -b -P build_assets.py).
# Leaves the open file untouched: everything created is prefixed "sghc_" and removed at the end.
import bpy, bmesh, math, os

OUT = os.environ.get("SGHC_OUT", "/Users/perry/Code/sg-hangout-city/public/models")
os.makedirs(OUT, exist_ok=True)
P = "sghc_"

prev_scene = bpy.context.window.scene if bpy.context.window else None
scn = bpy.data.scenes.new(P + "build")
if bpy.context.window:
    bpy.context.window.scene = scn

MATS = {}
def mat(name, rgb, rough=0.85, emit=0.0, metal=0.0):
    key = P + name
    if key in MATS: return MATS[key]
    m = bpy.data.materials.new(name)  # glTF keeps this name; game uses it
    m.use_nodes = True
    b = m.node_tree.nodes.get("Principled BSDF")
    b.inputs["Base Color"].default_value = (*rgb, 1)
    b.inputs["Roughness"].default_value = rough
    b.inputs["Metallic"].default_value = metal
    if emit:
        b.inputs["Emission Color"].default_value = (*rgb, 1)
        b.inputs["Emission Strength"].default_value = emit
    m["sghc"] = True
    MATS[key] = m
    return m

def hexc(h):
    h = h.lstrip("#"); c = [int(h[i:i+2], 16) / 255 for i in (0, 2, 4)]
    return tuple(x ** 2.2 for x in c)  # sRGB -> linear

def obj_from_mesh(name, me, m, parent, loc=(0, 0, 0)):
    me.materials.append(m)
    o = bpy.data.objects.new(P + name, me)
    o["sghc"] = True
    scn.collection.objects.link(o)
    o.location = loc
    if parent: o.parent = parent
    return o

def box(name, sx, sy, sz, x, y, z, m, parent=None):
    """Box sized (sx,sy,sz), centred on x,y, base at z."""
    hx, hy = sx / 2, sy / 2
    v = [(-hx, -hy, 0), (hx, -hy, 0), (hx, hy, 0), (-hx, hy, 0),
         (-hx, -hy, sz), (hx, -hy, sz), (hx, hy, sz), (-hx, hy, sz)]
    f = [(0, 3, 2, 1), (4, 5, 6, 7), (0, 1, 5, 4), (1, 2, 6, 5), (2, 3, 7, 6), (3, 0, 4, 7)]
    me = bpy.data.meshes.new(P + name); me.from_pydata(v, [], f); me.update()
    return obj_from_mesh(name, me, m, parent, (x, y, z))

def cyl(name, r, h, x, y, z, m, parent=None, seg=12, axis="Z", r2=None):
    bm = bmesh.new()
    bmesh.ops.create_cone(bm, cap_ends=True, segments=seg, radius1=r, radius2=r if r2 is None else r2, depth=h)
    if axis == "Z":
        bmesh.ops.translate(bm, verts=bm.verts, vec=(0, 0, h / 2))  # base at z; X/Y axes stay centred
    if axis == "X":
        bmesh.ops.rotate(bm, verts=bm.verts, cent=(0, 0, 0), matrix=__import__("mathutils").Matrix.Rotation(math.pi / 2, 3, "Y"))
    if axis == "Y":
        bmesh.ops.rotate(bm, verts=bm.verts, cent=(0, 0, 0), matrix=__import__("mathutils").Matrix.Rotation(math.pi / 2, 3, "X"))
    me = bpy.data.meshes.new(P + name); bm.to_mesh(me); bm.free()
    return obj_from_mesh(name, me, m, parent, (x, y, z))

def blob(name, r, x, y, z, m, parent=None, sz=0.7):
    bm = bmesh.new()
    bmesh.ops.create_icosphere(bm, subdivisions=1, radius=r)
    for v in bm.verts: v.co.z *= sz
    me = bpy.data.meshes.new(P + name); bm.to_mesh(me); bm.free()
    for p in me.polygons: p.use_smooth = False
    return obj_from_mesh(name, me, m, parent, (x, y, z))

def prism_roof(name, sx, sy, h, x, y, z, m, parent=None):
    """Gable roof, ridge along X."""
    hx, hy = sx / 2, sy / 2
    v = [(-hx, -hy, 0), (hx, -hy, 0), (hx, hy, 0), (-hx, hy, 0), (-hx, 0, h), (hx, 0, h)]
    f = [(0, 1, 5, 4), (2, 3, 4, 5), (0, 4, 3), (1, 2, 5), (0, 3, 2, 1)]
    me = bpy.data.meshes.new(P + name); me.from_pydata(v, [], f); me.update()
    return obj_from_mesh(name, me, m, parent, (x, y, z))

def text(name, body, size, x, y, z, m, parent=None, rot_z=0.0, extrude=0.05):
    cu = bpy.data.curves.new(P + name + "_cu", "FONT")
    cu.body = body; cu.size = size; cu.align_x = "CENTER"; cu.align_y = "CENTER"; cu.extrude = extrude
    tmp = bpy.data.objects.new(P + name + "_tmp", cu); scn.collection.objects.link(tmp)
    dg = bpy.context.evaluated_depsgraph_get(); dg.update()
    me = bpy.data.meshes.new_from_object(tmp.evaluated_get(dg)); me.name = P + name
    bpy.data.objects.remove(tmp); bpy.data.curves.remove(cu)
    o = obj_from_mesh(name, me, m, parent, (x, y, z))
    o.rotation_euler = (math.pi / 2, 0, rot_z)
    return o

def root(name):
    o = bpy.data.objects.new(P + name, None); o["sghc"] = True
    scn.collection.objects.link(o); return o

# ---------- palette ----------
WHITE = mat("paint_white", hexc("#F4EFE6"))
CREAM = mat("paint_cream", hexc("#EADBC0"))
CONC = mat("concrete", hexc("#B9B4AA"))
DARK = mat("trim_dark", hexc("#3A3F47"))
WIN = mat("window", hexc("#5C7A8C"), rough=0.3)   # game makes windows glow at night
RED = mat("signal_red", hexc("#D9433B"))
TILE = mat("floor_tile", hexc("#C9B79C"))
WOOD = mat("wood", hexc("#8A5A3B"))
GREEN = mat("leaf", hexc("#4E8B3A"))
GREEN2 = mat("leaf_dark", hexc("#3B6E2E"))
BARK = mat("bark", hexc("#6B4A33"))
STEEL = mat("steel", hexc("#9AA3AD"), rough=0.4, metal=0.6)
LAMP = mat("lamp", hexc("#FFE7A8"), emit=0.0)      # game turns emission on at night
SIGNTXT = mat("sign_text", hexc("#FFFFFF"))
GLASS = mat("glass_dark", hexc("#1E2A33"), rough=0.2)
TYRE = mat("tyre", hexc("#1C1C1E"))

def export(rootobj, fname):
    for o in scn.objects: o.select_set(False)
    def sel(o):
        o.select_set(True)
        for c in o.children: sel(c)
    sel(rootobj)
    bpy.ops.export_scene.gltf(filepath=os.path.join(OUT, fname), export_format="GLB",
                              use_selection=True, use_active_scene=True, export_apply=True, export_yup=True,
                              export_cameras=False, export_lights=False)
    print("exported", fname)

# ---------- HDB block ----------
def hdb(fname, accent_hex, number, floors=12):
    R = root("hdb_" + number)
    ACC = mat("accent_" + number, hexc(accent_hex))
    L, W, FH, VD = 42.0, 12.0, 3.0, 3.6
    box("slab0", L, W, 0.3, 0, 0, 0, CONC, R)                       # void deck floor
    for i in range(8):                                               # void deck pillars
        for j in (-1, 1):
            box(f"pil{i}{j}", 0.8, 0.8, VD, -L / 2 + 2.6 + i * (L - 5.2) / 7, j * (W / 2 - 1), 0.3, WHITE, R)
    box("core", 6, 5, VD, 0, 0, 0.3, CREAM, R)                       # lift lobby core
    box("lift_door", 1.6, 0.1, 2.4, 0, -2.55, 0.3, STEEL, R)
    H = floors * FH
    box("body", L, W - 2.5, H, 0, 1.25, VD, CREAM, R)                # main block (corridor side open at front)
    for k in range(floors):                                          # corridor slabs + parapets (front, -Y)
        z = VD + k * FH
        box(f"corr{k}", L, 2.5, 0.25, 0, -W / 2 + 1.25, z, WHITE, R)
        box(f"para{k}", L, 0.2, 1.1, 0, -W / 2 + 0.1, z + 0.25, WHITE, R)
        box(f"wfront{k}", L - 4, 0.1, 1.2, 0, -W / 2 + 2.45, z + 1.1, WIN, R)   # windows behind corridor
        box(f"wback{k}", L - 4, 0.1, 1.2, 0, W / 2 + 0.05, z + 1.1, WIN, R)     # windows at the back
    box("roofcorr", L, 2.5, 0.4, 0, -W / 2 + 1.25, VD + H, WHITE, R)
    for s in (-1, 1):                                                # coloured end walls
        box(f"end{s}", 0.4, W, H + 0.6, s * (L / 2 + 0.2), 0, VD, ACC, R)
    box("stair", 4, 4, H + 4, L / 2 - 6, -W / 2 + 2, VD, ACC, R)    # stair/lift shaft accent
    box("tank", 8, 5, 3, -8, 1, VD + H, CONC, R)                     # rooftop water tank
    box("tankcap", 8.4, 5.4, 0.3, -8, 1, VD + H + 3, ACC, R)
    text("num", number, 3.2, L / 2 - 6, -W / 2 - 0.05, VD + H + 1.6, SIGNTXT, R)
    text("blk", "BLK", 1.0, L / 2 - 6, -W / 2 - 0.05, VD + H - 0.4, SIGNTXT, R)
    export(R, fname)

hdb("hdb_block_teal.glb", "#2F9C95", "108")
hdb("hdb_block_coral.glb", "#E07A5F", "109")
hdb("hdb_block_blue.glb", "#3D6FB6", "110", floors=14)

# ---------- Hawker centre ----------
R = root("hawker")
L, W = 32.0, 22.0
box("floor", L, W, 0.25, 0, 0, 0, TILE, R)
for i in range(6):
    for j in range(4):
        box(f"col{i}{j}", 0.5, 0.5, 4.5, -L / 2 + 1 + i * (L - 2) / 5, -W / 2 + 1 + j * (W - 2) / 3, 0.25, WHITE, R)
box("eave", L + 2, W + 2, 0.4, 0, 0, 4.75, mat("roof_tile", hexc("#B5523B")), R)
prism_roof("roof1", L + 2, W + 2, 3.0, 0, 0, 5.15, mat("roof_tile", hexc("#B5523B")), R)
prism_roof("roof2", 10, W * 0.6, 2.0, 0, 0, 7.2, mat("roof_tile", hexc("#B5523B")), R)
# stall row along back (+Y)
stalls = [("KOPI", "#7A4B2A"), ("CHICKEN RICE", "#E2B33C"), ("LAKSA", "#D9643A"),
          ("PRATA", "#3F8F5A"), ("FISHBALL MEE", "#3D6FB6"), ("SATAY", "#B23A48")]
sw = (L - 2) / len(stalls)
for n, (label, col) in enumerate(stalls):
    x = -L / 2 + 1 + sw * (n + 0.5)
    sm = mat("stall_" + str(n), hexc(col))
    box(f"stall_back{n}", sw - 0.2, 0.2, 3.2, x, W / 2 - 1.0, 0.25, CREAM, R)
    box(f"stall_side{n}", 0.15, 3.2, 3.2, x - sw / 2 + 0.1, W / 2 - 2.6, 0.25, CREAM, R)
    box(f"counter{n}", sw - 0.6, 0.8, 1.1, x, W / 2 - 4.0, 0.25, STEEL, R)
    box(f"sign{n}", sw - 0.4, 0.15, 0.9, x, W / 2 - 4.3, 3.0, sm, R)
    text(f"signtxt{n}", label, 0.42 if len(label) < 10 else 0.3, x, W / 2 - 4.4, 3.45, SIGNTXT, R)
# tables + stools
for i in range(5):
    for j in range(3):
        tx, ty = -L / 2 + 4 + i * 6, -W / 2 + 3.5 + j * 4.2
        cyl(f"tleg{i}{j}", 0.12, 0.72, tx, ty, 0.25, STEEL, R, seg=8)
        cyl(f"ttop{i}{j}", 0.65, 0.06, tx, ty, 0.97, mat("table_top", hexc("#E9E4D8")), R, seg=16)
        for a in range(4):
            ang = a * math.pi / 2 + math.pi / 4
            cyl(f"stool{i}{j}{a}", 0.2, 0.45, tx + math.cos(ang) * 1.0, ty + math.sin(ang) * 1.0, 0.25,
                mat("stool", hexc("#C94F3D")), R, seg=8)
# name sign facing front (-Y)
box("namebrd", 14, 0.3, 1.4, 0, -W / 2 - 1.2, 4.8, mat("name_green", hexc("#245C4F")), R)
text("name", "BUKIT KOPI FOOD CENTRE", 0.8, 0, -W / 2 - 1.4, 5.5, SIGNTXT, R)
export(R, "hawker_centre.glb")

# ---------- MRT station (elevated) + viaduct + train ----------
R = root("mrt")
PL, PW, PH = 60.0, 12.0, 8.0
for i in range(5):
    box(f"pier{i}", 2.0, 4.0, PH, -PL / 2 + 6 + i * (PL - 12) / 4, 0, 0, CONC, R)
box("deck", PL, PW, 1.0, 0, 0, PH, CONC, R)
box("track_bed", PL, 4.0, 0.3, 0, 0, PH + 1.0, DARK, R)
for s in (-1, 1):
    box(f"platform{s}", PL, 3.5, 1.1, 0, s * 4.0, PH + 1.0, TILE, R)
    box(f"edge{s}", PL, 0.3, 0.02, 0, s * 2.4, PH + 2.1, mat("edge_yellow", hexc("#F2C230")), R)
    for i in range(8):
        box(f"canopy_col{s}{i}", 0.3, 0.3, 4.5, -PL / 2 + 4 + i * (PL - 8) / 7, s * 5.6, PH + 2.1, STEEL, R)
canopy = mat("canopy", hexc("#E8EEF2"), rough=0.5)
prism_roof("canopy", PL + 2, PW + 1.5, 1.6, 0, 0, PH + 6.6, canopy, R)
box("concourse", 22, 14, 4.5, 0, -12, 0, CREAM, R)              # ground-level entrance block
box("concourse_roof", 24, 16, 0.4, 0, -12, 4.5, mat("line_purple", hexc("#7B4FA0")), R)
box("stairs", 4, 10, PH + 1.2, 8, -8, 0, CONC, R)
box("doors", 8, 0.2, 2.8, 0, -19.05, 0, GLASS, R)
box("stn_brd", 14, 0.3, 1.4, 0, -19.3, 5.0, mat("line_purple", hexc("#7B4FA0")), R)
text("stn_name", "KOPI TOWN  KT3", 0.85, 0, -19.5, 5.7, SIGNTXT, R)
export(R, "mrt_station.glb")

R = root("viaduct")
box("vpier", 2.0, 3.0, 8.0, 0, 0, 0, CONC, R)
box("vdeck", 30.0, 6.0, 1.2, 0, 0, 8.0, CONC, R)
box("vtrack", 30.0, 4.0, 0.3, 0, 0, 9.2, DARK, R)
export(R, "mrt_viaduct.glb")

R = root("train")
TRAINW = mat("train_body", hexc("#E9EDF1"), rough=0.4)
LINE = mat("line_purple", hexc("#7B4FA0"))
for c in range(2):
    x = -11 + c * 22.5
    box(f"car{c}", 22, 3.0, 3.4, x, 0, 0.4, TRAINW, R)
    box(f"stripe{c}", 22.05, 3.05, 0.4, x, 0, 1.2, LINE, R)
    box(f"winL{c}", 19, 3.1, 1.1, x, 0, 2.0, GLASS, R)
export(R, "mrt_train.glb")

# ---------- Zippi hatchback (parody car) ----------
R = root("zippi")
BODY = mat("car_body", hexc("#F2C230"), rough=0.35)
box("chassis", 3.6, 1.7, 0.75, 0, 0, 0.35, BODY, R)
box("cabin", 2.2, 1.55, 0.7, -0.3, 0, 1.1, BODY, R)
box("windscreen", 0.1, 1.45, 0.55, 0.82, 0, 1.17, GLASS, R)
box("rearscreen", 0.1, 1.45, 0.55, -1.42, 0, 1.17, GLASS, R)
for s in (-1, 1):
    box(f"sidewin{s}", 1.9, 0.05, 0.5, -0.3, s * 0.78, 1.2, GLASS, R)
    box(f"head{s}", 0.06, 0.35, 0.18, 1.81, s * 0.55, 0.75, LAMP, R)
    box(f"tail{s}", 0.06, 0.3, 0.18, -1.81, s * 0.6, 0.75, RED, R)
box("bumperF", 0.15, 1.75, 0.25, 1.78, 0, 0.3, DARK, R)
box("bumperR", 0.15, 1.75, 0.25, -1.78, 0, 0.3, DARK, R)
box("plate", 0.03, 0.6, 0.15, -1.86, 0, 0.45, mat("plate", hexc("#111111")), R)
for nm, wx, wy in (("wheel_FL", 1.15, 0.8), ("wheel_FR", 1.15, -0.8), ("wheel_RL", -1.15, 0.8), ("wheel_RR", -1.15, -0.8)):
    w = cyl(nm, 0.36, 0.28, wx, wy, 0.36, TYRE, R, seg=12, axis="Y")
    w.name = nm  # stable name for the game to spin
export(R, "zippi.glb")

# ---------- Rain tree ----------
R = root("tree")
cyl("trunk", 0.35, 4.0, 0, 0, 0, BARK, R, seg=7, r2=0.25)
for k, (dx, dy, dz, r) in enumerate([(0, 0, 5.0, 3.2), (2.0, 0.8, 4.6, 2.4), (-1.8, -0.9, 4.7, 2.3), (0.5, -1.8, 5.4, 2.0)]):
    blob(f"crown{k}", r, dx, dy, dz, GREEN if k % 2 == 0 else GREEN2, R, sz=0.55)
export(R, "tree.glb")

# ---------- Bus stop ----------
R = root("busstop")
box("bfloor", 6, 2.4, 0.15, 0, 0, 0, CONC, R)
for x in (-2.7, 2.7):
    box(f"bpost{x}", 0.15, 0.15, 2.7, x, 0.9, 0.15, STEEL, R)
box("broof", 6.4, 2.6, 0.15, 0, 0.2, 2.85, mat("roof_green", hexc("#2E7D5B")), R)
box("bback", 5.6, 0.08, 1.8, 0, 1.0, 0.6, GLASS, R)
box("bench", 4.0, 0.5, 0.08, 0, 0.6, 0.6, WOOD, R)
box("bsign", 0.9, 0.1, 0.6, 2.9, -0.9, 2.3, mat("sign_blue", hexc("#3D6FB6")), R)
box("bpole", 0.1, 0.1, 2.3, 2.9, -0.9, 0.15, STEEL, R)
export(R, "bus_stop.glb")

# ---------- Street lamp ----------
R = root("lamp")
cyl("lpole", 0.12, 6.5, 0, 0, 0, STEEL, R, seg=8)
box("larm", 1.6, 0.15, 0.15, 0.7, 0, 6.4, STEEL, R)
box("lhead", 0.7, 0.35, 0.18, 1.4, 0, 6.25, LAMP, R)
export(R, "lamp_post.glb")

# ---------- cleanup: remove everything we made ----------
for o in [o for o in bpy.data.objects if o.name.startswith(P) or o.get("sghc") or o.name.startswith("wheel_")]:
    if o.users_scene and all(s == scn for s in o.users_scene):
        bpy.data.objects.remove(o)
if prev_scene: bpy.context.window.scene = prev_scene
bpy.data.scenes.remove(scn)
for me in [m for m in bpy.data.meshes if m.name.startswith(P) and m.users == 0]: bpy.data.meshes.remove(me)
for m in [m for m in bpy.data.materials if m.get("sghc") and m.users == 0]: bpy.data.materials.remove(m)
print("done ->", OUT, sorted(os.listdir(OUT)))
