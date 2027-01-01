# The two capsules on the opening page. Needs Blender's Python package (pip install bpy pillow numpy).
#   python3 tools/pill.py red|blue out.png samples scale
# Render with samples 64, scale 1.1, then run tools/pill-cut.py for the files the page uses.
# A hard two-piece capsule lies on a white table. The table is divided out afterwards, so only the
# capsule, its shadow and the colour it throws on the table are left, on a clear background.
import bpy, sys, math, os, numpy as np
from PIL import Image, ImageDraw, ImageFont
from mathutils import Vector
kind, out, samples, scale = sys.argv[1], sys.argv[2], int(sys.argv[3]), float(sys.argv[4])
here = os.path.dirname(os.path.abspath(__file__)); TMP = '/tmp/pill'; os.makedirs(TMP, exist_ok=True)
R, LEN, T = 1.0, 5.7, 0.045            # radius, length end to end, wall step between cap and body
CAP = 0.50                             # how much of the length the cap covers
word, turn = ('JOZI', 20) if kind == 'red' else ('vAIb', -20)
if kind == 'red': cap_c, body_c, glow = (0.50, 0.002, 0.006), (0.80, 0.012, 0.014), (1.0, 0.05, 0.03)
else:             cap_c, body_c, glow = (0.002, 0.030, 0.56), (0.008, 0.110, 0.92), (0.04, 0.22, 1.0)

lit = (1.0, 0.07, 0.05) if kind == 'red' else (0.05, 0.30, 1.0)

# the print on the cap, like the code on a real capsule
W, Hh = 1600, 800
im = Image.new('L', (W, Hh), 0); d = ImageDraw.Draw(im)
f = ImageFont.truetype(os.path.join(here, '../node_modules/@fontsource/sora/files/sora-latin-600-normal.woff'), 300)
d.text((W/2, Hh/2), word, font=f, fill=255, anchor='mm'); im.save(f'{TMP}/print_{kind}.png')

bpy.ops.wm.read_factory_settings(use_empty=True)
S = bpy.context.scene; S.render.engine = 'CYCLES'; C = S.cycles
C.device = 'CPU'; C.samples = samples; C.use_denoising = True; C.adaptive_threshold = 0.02
C.max_bounces = 10; C.transmission_bounces = 8; C.caustics_reflective = False; C.caustics_refractive = False
S.render.resolution_x = int(1200*scale); S.render.resolution_y = int(840*scale)
S.render.image_settings.file_format = 'PNG'; S.render.image_settings.color_depth = '16'; S.view_settings.view_transform = 'Standard'

def lathe(name, prof, seg=192):
    v, fa = [], []
    for x, r in prof:
        for i in range(seg):
            a = 2*math.pi*i/seg; v.append((x, r*math.cos(a), r*math.sin(a)))
    for j in range(len(prof)-1):
        for i in range(seg):
            k = (i+1) % seg; fa.append((j*seg+i, (j+1)*seg+i, (j+1)*seg+k, j*seg+k))
    me = bpy.data.meshes.new(name); me.from_pydata(v, [], fa)
    uv = me.uv_layers.new(name='uv')
    for p in me.polygons:
        for li in p.loop_indices:
            c = me.vertices[me.loops[li].vertex_index].co
            uv.data[li].uv = (c.x, math.atan2(c.y, c.z))
    me.polygons.foreach_set('use_smooth', [True]*len(fa)); me.update()
    o = bpy.data.objects.new(name, me); S.collection.objects.link(o)
    bpy.context.view_layer.objects.active = o; o.select_set(True)
    bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT'); bpy.ops.mesh.normals_make_consistent(inside=False); bpy.ops.object.mode_set(mode='OBJECT'); o.select_set(False)
    return o
def arc(cx, r, a0, a1, n=48): return [(cx + r*math.cos(a), max(1e-4, r*math.sin(a))) for a in np.linspace(a0, a1, n)]
h = LEN/2; lip = -h + LEN*CAP          # cap runs from the left end to lip
# cap: dome, straight wall with the faint locking ring, rounded lip that steps down to the body
ring = lambda x: -0.016*math.exp(-((x-(lip-0.34))/0.055)**2)
wall = [(x, R + ring(x)) for x in np.linspace(-h+R, lip-0.03, 90)]
cap = lathe('cap', arc(-h+R, R, math.pi, math.pi/2) + wall[1:] + [(lip-0.012, R-0.006), (lip-0.002, R-0.018), (lip, R-T-0.01)])
rb = R - T
body = lathe('body', [(lip-0.3, rb), (lip, rb)] + [(x, rb) for x in np.linspace(lip+0.02, h-rb, 40)] + arc(h-rb, rb, math.pi/2, 0)[1:])

def gel(name, col, printed):
    m = bpy.data.materials.new(name); m.use_nodes = True; N = m.node_tree.nodes; k = m.node_tree.links.new; p = N['Principled BSDF']
    p.inputs['Base Color'].default_value = (*col, 1); p.inputs['Roughness'].default_value = 0.2; p.inputs['Specular IOR Level'].default_value = 0.25
    p.inputs['Subsurface Weight'].default_value = 0.4; p.inputs['Subsurface Radius'].default_value = tuple(0.06+0.9*c for c in glow); p.inputs['Subsurface Scale'].default_value = 0.35
    p.inputs['Coat Weight'].default_value = 1; p.inputs['Coat Roughness'].default_value = 0.035; p.inputs['Coat IOR'].default_value = 1.38
    # lit from inside: brightest where you look straight into it, fading at the rim so it stays round
    lw = N.new('ShaderNodeLayerWeight'); lw.inputs[0].default_value = 0.35; mr = N.new('ShaderNodeMapRange')
    for i, v in ((1, 0.0), (2, 0.72), (3, 0.34 if printed else 0.66), (4, 0.0)): mr.inputs[i].default_value = v
    k(lw.outputs['Facing'], mr.inputs[0]); k(mr.outputs[0], p.inputs['Emission Strength']); p.inputs['Emission Color'].default_value = (*lit, 1)
    if printed:
        uv = N.new('ShaderNodeUVMap'); mp = N.new('ShaderNodeMapping'); tx = N.new('ShaderNodeTexImage'); mx = N.new('ShaderNodeMix'); mx.data_type = 'RGBA'
        tx.image = bpy.data.images.load(f'{TMP}/print_{kind}.png'); tx.image.colorspace_settings.name = 'Non-Color'; tx.extension = 'CLIP'
        wide = 3.3; cx = (-h + 0.62 + lip - 0.42)/2; face = -math.radians(40)
        mp.inputs['Scale'].default_value = (1/wide, 2/wide, 1); mp.inputs['Location'].default_value = (0.5 - cx/wide, 0.5 - face*2/wide, 0)
        k(uv.outputs[0], mp.inputs[0]); k(mp.outputs[0], tx.inputs[0]); k(tx.outputs[0], mx.inputs['Factor'])
        mx.inputs[6].default_value = (*col, 1); mx.inputs[7].default_value = (0.93, 0.93, 0.95, 1); k(mx.outputs[2], p.inputs['Base Color'])
        mc = N.new('ShaderNodeMix'); mc.data_type = 'RGBA'; k(tx.outputs[0], mc.inputs['Factor']); mc.inputs[6].default_value = (*lit, 1); mc.inputs[7].default_value = (.9, .9, 1, 1); k(mc.outputs[2], p.inputs['Emission Color'])
    return m
cap.data.materials.append(gel('cap', cap_c, True)); body.data.materials.append(gel('body', body_c, False))
pill = bpy.data.objects.new('pill', None); S.collection.objects.link(pill)
for o in (cap, body): o.parent = pill
pill.location = (0, 0, R); pill.rotation_euler = (0, 0, math.radians(turn))

bpy.ops.mesh.primitive_plane_add(size=200); floor = bpy.context.object
m = bpy.data.materials.new('table'); m.use_nodes = True; m.node_tree.nodes['Principled BSDF'].inputs['Base Color'].default_value = (.86, .86, .86, 1); m.node_tree.nodes['Principled BSDF'].inputs['Roughness'].default_value = 1; m.node_tree.nodes['Principled BSDF'].inputs['Specular IOR Level'].default_value = 0; floor.data.materials.append(m)
Wd = bpy.data.worlds.new('w'); S.world = Wd; Wd.use_nodes = True; Wd.node_tree.nodes['Background'].inputs[0].default_value = (.5, .52, .56, 1); Wd.node_tree.nodes['Background'].inputs[1].default_value = .55
def soft(loc, sx, sy, power, look=(0, 0, .8)):
    l = bpy.data.lights.new('a', 'AREA'); l.shape = 'RECTANGLE'; l.size = sx; l.size_y = sy; l.energy = power
    o = bpy.data.objects.new('a', l); S.collection.objects.link(o); o.location = loc
    o.rotation_euler = (Vector(look)-Vector(loc)).to_track_quat('-Z', 'Y').to_euler(); o.visible_camera = False
soft((-2.5, 4.0, 9.0), 7.5, 2.2, 950)      # the long highlight along the top
soft((5.5, -3.5, 6.0), 2.4, 2.4, 160)      # a small one on the near shoulder
cam = bpy.data.cameras.new('c'); cam.lens = 96; co = bpy.data.objects.new('c', cam); S.collection.objects.link(co); S.camera = co
el, dist = math.radians(50), 24.5
co.location = (0, -dist*math.cos(el), .75 + dist*math.sin(el)); co.rotation_euler = (math.pi/2 - el, 0, 0)

def load(path):
    i = bpy.data.images.load(path, check_existing=False); i.colorspace_settings.name = 'Non-Color'; w, hh = i.size
    return np.array(i.pixels[:], dtype=np.float64).reshape(hh, w, 4)[::-1]
def shoot(path, n): C.samples = n; S.render.filepath = path; bpy.ops.render.render(write_still=True); return load(path)
full = shoot(f'{TMP}/{kind}_full.png', samples)
for o in (cap, body): o.hide_render = True
bare = shoot(f'{TMP}/{kind}_bare.png', 16)
for o in (cap, body): o.hide_render = False
floor.hide_render = True; S.render.film_transparent = True; S.render.image_settings.color_mode = 'RGBA'
mask = shoot(f'{TMP}/{kind}_mask.png', 16)[..., 3]
rgb = full[..., :3]; table = np.clip(rgb / np.maximum(bare[..., :3], 1e-3), 0, 1)
# off the capsule, white becomes clear: what is left is shadow and colour
a = np.clip((1 - table.min(-1) - .012)/.988, 0, 1); under = np.where(a[..., None] > 1e-3, (table - (1-a[..., None]))/np.maximum(a[..., None], 1e-3), 0)
yy, xx = np.mgrid[0:a.shape[0], 0:a.shape[1]]; edge = np.minimum(np.minimum(xx, a.shape[1]-1-xx)/(.16*a.shape[1]), np.minimum(yy, a.shape[0]-1-yy)/(.16*a.shape[0])); e = np.clip(edge, 0, 1); a = a*.78*e*e*(3-2*e)
M = mask[..., None]; A = mask + a*(1-mask); col = (rgb*M + np.clip(under, 0, 1)*(a*(1-mask))[..., None])/np.maximum(A, 1e-4)[..., None]
Image.fromarray((np.clip(np.dstack([col, A]), 0, 1)*255 + .5).astype('uint8')).save(out)
