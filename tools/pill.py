import bpy, sys, math, numpy as np
from PIL import Image
kind, out, samples, scale = sys.argv[1], sys.argv[2], int(sys.argv[3]), float(sys.argv[4])
D='/home/claude/vaib/public/door/'
R, L = 1.0, 2.5            # radius, straight length
H = L + 2*R
# the world inside, printed in the pill's own colour
if kind=='red':
    im=Image.open(D+'street-tall.webp').convert('RGB'); w,h=im.size; ch=h*0.94; cw=ch*2*R/H; cx=w*0.515
    im=im.crop((int(cx-cw/2),int(h*0.03),int(cx+cw/2),int(h*0.03+ch)))
    dark,mid,hi=(0.045,0.0,0.002),(0.86,0.035,0.03),(1.0,0.78,0.70)
else:
    im=Image.open('/home/claude/vaib/tools/pill-room.webp').convert('RGB'); w,h=im.size; cw=w*0.68; ch=cw*H/(2*R); cy=h*0.60
    im=im.crop((int(w/2-cw/2),int(cy-ch*0.5),int(w/2+cw/2),int(cy+ch*0.5)))
    dark,mid,hi=(0.0,0.006,0.05),(0.02,0.16,0.95),(0.72,0.93,1.0)
a=np.asarray(im.resize((1000,int(1000*im.size[1]/im.size[0])),Image.LANCZOS)).astype(float)/255
lum=(a@np.array([.3,.59,.11])); 
lo,hiq=np.percentile(lum,2),np.percentile(lum,99.3); lum=np.clip((lum-lo)/(hiq-lo),0,1)
if kind!='red': lum=lum**0.62
t=lum[...,None]; d,m,q=map(np.array,(dark,mid,hi))
rgb=np.where(t<.55, d+(m-d)*(t/.55)**1.25, m+(q-m)*((t-.55)/.45)**1.3)
Image.fromarray((np.clip(rgb,0,1)**(1/2.2)*255).astype('uint8')).save(f'/tmp/pill/in_{kind}.png')

bpy.ops.wm.read_factory_settings(use_empty=True)
S=bpy.context.scene; S.render.engine='CYCLES'; S.cycles.device='CPU'; S.cycles.samples=samples; S.cycles.use_denoising=True; S.cycles.use_adaptive_sampling=True; S.cycles.adaptive_threshold=0.03
S.cycles.max_bounces=12; S.cycles.transmission_bounces=10; S.cycles.transparent_max_bounces=12; S.cycles.caustics_refractive=False; S.cycles.caustics_reflective=False
S.render.film_transparent=True; S.cycles.film_transparent_glass=True
S.render.resolution_x=int(700*scale); S.render.resolution_y=int(1480*scale); S.render.image_settings.file_format='PNG'; S.render.image_settings.color_mode='RGBA'
S.view_settings.view_transform='AgX' if False else 'Standard'
W=bpy.data.worlds.new('w'); S.world=W; W.use_nodes=True; W.node_tree.nodes['Background'].inputs[0].default_value=(0.012,0.012,0.014,1)

def lathe(name, prof, seg=128):
    v=[];f=[]
    for r,z in prof:
        for i in range(seg):
            an=2*math.pi*i/seg; v.append((r*math.cos(an),r*math.sin(an),z))
    for j in range(len(prof)-1):
        for i in range(seg):
            f.append((j*seg+i,j*seg+(i+1)%seg,(j+1)*seg+(i+1)%seg,(j+1)*seg+i))
    me=bpy.data.meshes.new(name); me.from_pydata(v,[],f); me.polygons.foreach_set('use_smooth',[True]*len(f)); me.update()
    o=bpy.data.objects.new(name,me); S.collection.objects.link(o); return o
def dome(r,z,sign,n=40): # from pole to equator
    return [(max(1e-4,r*math.sin(t)), z+sign*r*math.cos(t)) for t in np.linspace(0.0001,math.pi/2,n)]
seam=0.28
# cap over the top, body from below, each a real shell with an inner wall
T=0.045
def shell(ro, zc, sign, zend):
    outer=dome(ro,zc,sign)+[(ro,zend+sign*0.02),(ro-0.012,zend)]
    inner=[(ro-T+0.006,zend),(ro-T,zend+sign*0.02)]+dome(ro-T,zc,sign)[::-1]
    return outer+inner
def fix(o):
    bpy.context.view_layer.objects.active=o; o.select_set(True); bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT'); bpy.ops.mesh.remove_doubles(threshold=1e-4); bpy.ops.mesh.normals_make_consistent(inside=False); bpy.ops.object.mode_set(mode='OBJECT'); o.select_set(False)
cap=lathe('cap',shell(R, L/2, 1, seam)); body=lathe('body',shell(R-T-0.004, -L/2, -1, seam+0.35))
for o in (cap,body): fix(o)
col=(1.0,0.10,0.07) if kind=='red' else (0.06,0.26,1.0)
deep=(0.62,0.004,0.006) if kind=='red' else (0.004,0.05,0.62)
def gel(name,edge):
    m=bpy.data.materials.new(name); m.use_nodes=True; n=m.node_tree; N=n.nodes; N.clear()
    outn=N.new('ShaderNodeOutputMaterial'); g=N.new('ShaderNodeBsdfPrincipled')
    g.inputs['Base Color'].default_value=(*[0.55+0.45*c for c in col],1); g.inputs['Transmission Weight'].default_value=1; g.inputs['Roughness'].default_value=0.05; g.inputs['IOR'].default_value=1.45
    s=N.new('ShaderNodeBsdfPrincipled'); s.inputs['Base Color'].default_value=(*deep,1); s.inputs['Roughness'].default_value=0.12; s.inputs['Coat Weight'].default_value=1; s.inputs['Coat Roughness'].default_value=0.03
    s.inputs['Emission Color'].default_value=(*deep,1); s.inputs['Emission Strength'].default_value=0.10
    lw=N.new('ShaderNodeLayerWeight'); lw.inputs[0].default_value=0.5
    r=N.new('ShaderNodeMapRange'); r.inputs[1].default_value=0.35; r.inputs[2].default_value=0.95; r.inputs[3].default_value=edge; r.inputs[4].default_value=0.93; r.interpolation_type='SMOOTHSTEP'
    mx=N.new('ShaderNodeMixShader'); k=n.links.new
    k(lw.outputs['Facing'],r.inputs[0]); k(r.outputs[0],mx.inputs[0]); k(g.outputs[0],mx.inputs[1]); k(s.outputs[0],mx.inputs[2]); k(mx.outputs[0],outn.inputs[0]); return m
cap.data.materials.append(gel('cap',0.10)); body.data.materials.append(gel('body',0.0))
# the world on the far inside wall
ri=R-2*T-0.03
pic=lathe('pic',dome(ri,L/2,1)+dome(ri,-L/2,-1)[::-1])
import bmesh
bm=bmesh.new(); bm.from_mesh(pic.data); bmesh.ops.delete(bm,geom=[f for f in bm.faces if f.calc_center_median().y<0.0],context='FACES')
uv=bm.loops.layers.uv.new('uv')
for f in bm.faces:
    for l in f.loops: c=l.vert.co; l[uv].uv=(0.5+c.x/(2*ri)*0.97, 0.5+c.z/(L+2*ri)*0.98)
bm.to_mesh(pic.data)
m=bpy.data.materials.new('pic'); m.use_nodes=True; N=m.node_tree.nodes; N.clear(); o=N.new('ShaderNodeOutputMaterial'); e=N.new('ShaderNodeEmission'); t=N.new('ShaderNodeTexImage'); t.image=bpy.data.images.load(f'/tmp/pill/in_{kind}.png'); e.inputs[1].default_value=1.12 if kind=='red' else 1.55
m.node_tree.links.new(t.outputs[0],e.inputs[0]); m.node_tree.links.new(e.outputs[0],o.inputs[0]); pic.data.materials.append(m)
# softboxes: tall strip left, wide soft right, a kick from above and one from behind
def area(loc,size,sy,power,c=(1,1,1)):
    l=bpy.data.lights.new('a','AREA'); l.shape='ELLIPSE'; l.size=size; l.size_y=sy; l.energy=power; l.color=c
    ob=bpy.data.objects.new('a',l); S.collection.objects.link(ob); ob.location=loc
    from mathutils import Vector
    ob.rotation_euler=(Vector((0,0,0.1))-Vector(loc)).to_track_quat('-Z','Y').to_euler(); ob.visible_camera=False; return ob
area((-5.0,-1.5,1.4),1.3,5.2,250)
area((4.8,0.9,0.2),1.1,4.6,90)
area((-0.9,-1.7,5.6),2.2,1.0,110)
area((-2.5,4.2,2.0),1.6,5,220,tuple(0.6+0.4*c for c in col))
cam=bpy.data.cameras.new('c'); cam.lens=120; co=bpy.data.objects.new('c',cam); S.collection.objects.link(co); co.location=(0,-19.2,0.0); co.rotation_euler=(math.pi/2,0,0); S.camera=co; cam.sensor_fit='VERTICAL'; cam.sensor_height=30.5
S.render.filepath=out; bpy.ops.render.render(write_still=True)
