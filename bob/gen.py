import math
BRONZE='mat("aged_brass", color="#5e3d1f", metallic=1, roughness=0.45, wear=0.7, dirt=0.9, rough_var=0.6, edge="#c99052")'
GOLD='mat("old_gold", metallic=1, roughness=0.22, wear=0.35, dirt=0.3)'
CALFGOLD='mat("calf_gold", color="#e8b04a", metallic=1, roughness=0.2, wear=0.25, dirt=0.35, rough_var=0.3)'
STONE='mat("tablet_stone", color="#b3aa98", color2="#857d6b", shader="noise", scale=10, roughness=0.9, dirt=0.85, wear=0.6, bump=3)'
INLAY='mat("inlay_gold", metallic=1, roughness=0.3, emissive="#ffb24a", emission=2.5)'
PARCH='mat("parchment", color="#e6d5ad", color2="#c4a970", shader="noise", scale=6, roughness=0.85, sheen=0.3, dirt=0.5)'
WOOD='mat("old_walnut", roughness=0.55, wear=0.5, dirt=0.6)'
WAX='mat("wax_seal", color="#8e1f17", roughness=0.35, subsurface=0.3)'
GLOW='mat("glow_stone", color="#ffe2a0", emissive="#ffbf5a", emission=6)'
SCROLLPAPER='mat("scroll_paper", color="#e8d9b5", roughness=0.8)'
PLINTH='mat("old_stone", color="#a59c8c", color2="#77705f", shader="noise", scale=7, roughness=0.85, dirt=0.7, wear=0.6, bump=2)'

def head(K, L):
    return f"""# Z up, metres. R = 1 renders the turning shot; R = 0 exports the parts in their own frames for the website.
R = 1
s = 90 * t * R
k = 1 + ({K} - 1) * R
lift = {L} * R
"""
def place(extra=''):
    return f"{extra} | scale(k) | move(0, 0, lift) | rot(0, 0, s)"
SCENE = f"""
set_plinth = cyl(0.3, 0.5, z0=0, segs=96) | bevel(rim, 0.03, segs=4) | rot(0, 0, s) | {PLINTH}
world(top="#07080c", horizon="#2e241a", bottom="#050506", strength=0.45, fog=0.04, fog_color="#3a2e22")
ground(color="#1b1916", roughness=0.7)
light("area", at=(-2.2, -2.6, 2.8), look=(0, 0, 1.0), power=700, size=1.4, color="#ffe2b8")
light("area", at=(2.4, 1.8, 2.2), look=(0, 0, 1.1), power=420, size=1.0, color="#9fc8ff")
light("spot", at=(0, -0.5, 4.2), look=(0, 0, 1.0), power=260, angle=28, color="#fff1d6")
camera((0, -3.9, 1.5), (0, 0, 0.92), fov=32, aperture=0.02, focus=3.9)
render(size=(720, 720), spp=24, frames=96, fps=24, tonemap="agx", lens=0.4, round=0.004)
"""

# ---------- scales (Mayor Meter) ----------
col = [(0,0),(0.16,0),(0.16,0.03),(0.1,0.06),(0.05,0.09),(0.035,0.12),(0.03,0.62),(0.05,0.66),(0.035,0.7),(0,0.72)]
sc = head(1.85, 0.5)
sc += "a = 9 * sin(t * pi / 2) * R\n"
sc += f"column = revolve({col}, segs=48) | smooth() {place()} | {BRONZE}\n"
sc += f"finial = sphere(0.035, segs=32, rings=16) | move(0, 0, 0.76) {place()} | {GOLD}\n"
sc += f"beam = cyl(0.012, 0.62, axis=x, segs=24) | add(sphere(0.02, segs=24, rings=12), at=[(-0.31,0,0),(0.31,0,0)]) | add(box(0.05, 0.03, 0.03)) | rot(0, a, 0) | move(0, 0, 0.68 * R) {place()} | {BRONZE}\n"
chains = " | ".join([])
for side, name in ((-1,'pan_l'),(1,'pan_r')):
    px = f"({side} * 0.3 * cos(radians(a))) * R"
    pz = f"(0.68 - {side} * 0.3 * sin(radians(a))) * R"
    pts = []
    for i in range(3):
        an = i/3*2*math.pi
        pts.append(f"tube([(0,0,0),({0.08*math.cos(an):.4f},{0.08*math.sin(an):.4f},-0.3)], r=0.003)")
    dish = [(0,-0.02),(0.06,-0.02),(0.095,0),(0.1,0.012),(0.094,0.012),(0.055,-0.008),(0,-0.008)]
    sc += f"{name}_chains = {pts[0]} | add({pts[1]}) | add({pts[2]}) | move({px}, 0, {pz}) {place()} | {BRONZE}\n"
    sc += f"{name}_dish = revolve({dish}, segs=48) | move(0, 0, -0.3) | move({px}, 0, {pz}) {place()} | {BRONZE}\n"
    if side < 0:
        sc += f"pan_l_scroll = cyl(0.018, 0.1, axis=x, segs=24) | move(0, 0, -0.27) | move({px}, 0, {pz}) {place()} | {SCROLLPAPER}\n"
    else:
        sc += f"pan_r_stone = icosphere(0.028, 2) | move(0, 0, -0.27) | move({px}, 0, {pz}) {place()} | {GLOW}\n"
sc += SCENE
open('scales.pipe','w').write(sc)

# ---------- stone tablet (FSU Studio) ----------
W, H, D = 0.42, 0.66, 0.07
prof = [(-W/2,-H/2),(W/2,-H/2),(W/2,H/2-W/2)]
for i in range(1,24):
    an = i/24*math.pi
    prof.append((round(W/2*math.cos(an),4), round(H/2-W/2+W/2*math.sin(an),4)))
prof.append((-W/2,H/2-W/2))
L = [[(90,470),(270,470)],[(110,470),(110,120)],[(250,470),(250,120)],[(110,120),(180,70)],[(250,120),(180,70)],[(130,160),(230,160)],[(130,160),(130,330)],[(230,160),(230,330)],[(130,330),(230,330)],[(150,380),(210,380)],[(150,410),(210,410)]]
def mp(p): return ((p[0]/360-0.5)*0.34, -(p[1]/560-0.5)*0.54-0.01)
tb = head(1.6, 0.5 + 0.385*1.6)
cuts, inl = [], []
for a_, b_ in L:
    A, B = mp(a_), mp(b_)
    cx, cy = (A[0]+B[0])/2, (A[1]+B[1])/2
    ln = math.hypot(B[0]-A[0], B[1]-A[1]) + 0.014
    ang = math.degrees(math.atan2(B[1]-A[1], B[0]-A[0]))
    cuts.append(f"cut(box({ln:.4f}, 0.014, 0.024) | rot(0, 0, {ang:.2f}) | move({cx:.4f}, {cy:.4f}, {D/2:.4f}))")
    inl.append(f"box({ln-0.004:.4f}, 0.009, 0.012) | rot(0, 0, {ang:.2f}) | move({cx:.4f}, {cy:.4f}, {D/2-0.006:.4f})")
tb += f"tablet = extrude2d({prof}, {-D/2}, {D/2}) | bevel(all, 0.008, segs=2) | " + " | ".join(cuts) + f" | rot(90, 0, 0) {place()} | {STONE}\n"
tb += "set_inlay = " + inl[0] + "".join(f" | add({x})" for x in inl[1:]) + f" | rot(90, 0, 0) {place()} | {INLAY}\n"
tb += f"foot = box({W+0.1:.3f}, 0.16, 0.05) | bevel(all, 0.008, segs=2) | move(0, 0, {-H/2-0.018:.3f}) {place()} | {BRONZE}\n"
tb += SCENE
open('tablet.pipe','w').write(tb)

# ---------- golden calf (My Lobola) ----------
cf = head(1.3, 0.5)
parts = [
 "sphere(0.16, segs=48, rings=24) | scale(1.6, 1, 1.0) | move(-0.02, 0, 0.32)",
 "sphere(0.15, segs=48, rings=24) | scale(1.05, 1.0, 1.1) | move(0.13, 0, 0.34)",
 "sphere(0.09, segs=40, rings=20) | scale(1.5, 1, 1) | rot(0, -35, 0) | move(0.27, 0, 0.43)",
 "sphere(0.085, segs=40, rings=20) | scale(1.3, 0.85, 0.95) | move(0.36, 0, 0.48)",
 "sphere(0.062, segs=32, rings=16) | scale(1.1, 0.9, 0.85) | move(0.43, 0, 0.44)",
]
legs = [(0.15,0.07),(0.15,-0.07),(-0.17,0.07),(-0.17,-0.07)]
for x,y in legs:
    parts.append(f"cone(0.045, 0.032, 0.28, z0=0, segs=24) | move({x}, {y}, 0)")
    parts.append(f"cyl(0.038, 0.035, z0=0, segs=24) | move({x}, {y}, 0)")
cf += "calf = " + parts[0] + "".join(f" | add({p})" for p in parts[1:]) + f" | subsurf(1) | smooth() {place()} | {CALFGOLD}\n"
cf += f"horns = cone(0.022, 0.004, 0.13, segs=20) | rot(-40, 0, -15) | move(0.35, 0.06, 0.54) | add(cone(0.022, 0.004, 0.13, segs=20) | rot(40, 0, 15) | move(0.35, -0.06, 0.54)) {place()} | {CALFGOLD}\n"
cf += f"ears = sphere(0.03, segs=20, rings=10) | scale(1.4, 0.5, 0.7) | rot(0, 0, 70) | move(0.33, 0.1, 0.5) | add(sphere(0.03, segs=20, rings=10) | scale(1.4, 0.5, 0.7) | rot(0, 0, -70) | move(0.33, -0.1, 0.5)) {place()} | {CALFGOLD}\n"
cf += f"tail = tube([(-0.27, 0, 0.38), (-0.31, 0, 0.3), (-0.32, 0.01, 0.17)], r=0.012) | add(sphere(0.025, segs=16, rings=8) | move(-0.32, 0.01, 0.16)) {place()} | {CALFGOLD}\n"
cf += f"eyes = sphere(0.012, segs=12, rings=6) | move(0.41, 0.055, 0.5) | add(sphere(0.012, segs=12, rings=6) | move(0.41, -0.055, 0.5)) {place()} | mat(\"eye_jet\", color=\"#120c08\", roughness=0.1, clearcoat=1)\n"
cf += SCENE
open('calf.pipe','w').write(cf)

# ---------- scroll (SharpPost) ----------
Hs = 0.44
sr = head(1.5, 0.5 + 0.09 + (Hs/2+0.092)*1.5)
sr += "w = 0.62\n"
def roller(name, x):
    st = f"cyl(0.03, {Hs+0.02}, segs=32) | add(cyl(0.012, 0.06, segs=16, at=[(0,0,{Hs/2+0.02}),(0,0,{-Hs/2-0.02})]))"
    return (f"{name}_rod = {st} | move({x} * R, 0, 0) {place()} | {WOOD}\n" +
            f"{name}_knobs = sphere(0.03, segs=24, rings=12) | scale(1, 1, 1.4) | move(0, 0, {Hs/2+0.05}) | add(sphere(0.03, segs=24, rings=12) | scale(1, 1, 1.4) | move(0, 0, {-Hs/2-0.05})) | move({x} * R, 0, 0) {place()} | {GOLD}\n")
sr += roller('roller', '(-w / 2 - 0.02)')
sr += roller('set_roller2', '(w / 2 + 0.02)').replace('set_roller2_rod','set_roller2_rod').replace('set_roller2_knobs','set_roller2_knobs')
rows = "[[(x, 0.014 * sin((x / w + 0.5) * 3 * pi + t * pi / 2), z) for x in linspace(-w / 2, w / 2, 40)] for z in linspace(-0.21, 0.21, 6)]"
sr += f"set_sheet = sheet(rows={rows}, t=0.004) {place()} | {PARCH}\n"
sr += f"set_stand = box(w + 0.12, 0.07, 0.025) | bevel(all, 0.006, segs=2) | move(0, 0, {-(Hs/2+0.092)}) | add(cyl(0.025, 0.06 / k, segs=24) | move(0, 0, {-(Hs/2+0.092)} - 0.03 / k - 0.0125)) {place()} | {BRONZE}\n"
sr += f"set_seal = cyl(0.04, 0.008, axis=y, segs=32) | move(0.2, -0.016, -0.13) {place()} | {WAX}\n"
sr += SCENE
open('scroll.pipe','w').write(sr)
print('ok')
