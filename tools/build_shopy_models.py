#!/usr/bin/env python3
"""Generate original Shopy Crafter 3D models as glTF (no external assets).

Coordinates: metres, Y up, characters/cars face +Z.  Requires trimesh+numpy.
Run: python3 tools/build_shopy_models.py
"""
from __future__ import annotations
import base64, io, json, math, os
import numpy as np
import trimesh
from trimesh import transformations as tf
from trimesh.visual import TextureVisuals
from trimesh.visual.material import PBRMaterial

ROOT = os.path.join(os.path.dirname(__file__), "..", "public", "assets", "shopy3d")
os.makedirs(ROOT, exist_ok=True)

def rgba(hex_color, a=1.0):
    h=hex_color.lstrip('#'); return [int(h[i:i+2],16)/255 for i in (0,2,4)]+[a]
def mat(name,color,metal=0.0,rough=0.55,emit=None,emit_strength=1.0,alpha=1.0):
    e=[0,0,0]
    if emit: e=[c*emit_strength for c in rgba(emit)[:3]]
    return PBRMaterial(name=name,baseColorFactor=rgba(color,alpha),metallicFactor=metal,
                       roughnessFactor=rough,emissiveFactor=e,
                       alphaMode='BLEND' if alpha<1 else 'OPAQUE',doubleSided=False)

M={
 'black':mat('shopy_black','#11141b',.35,.38),'graphite':mat('graphite','#242a35',.55,.34),
 'gold':mat('shopy_gold','#d8a928',1,.22,'#7a5200',.45),'gold_hot':mat('gold_emissive','#ffd34d',.8,.2,'#ffb400',1.6),
 'white':mat('warm_white','#f3efe4',.05,.5),'cream':mat('cream','#e8dcc3',0,.65),
 'glass':mat('facade_glass','#16394d',.75,.12,'#1d6f8e',.55),'glass_lit':mat('facade_window_lit','#9adcf2',.4,.18,'#55b8dd',1.25),
 'dark_glass':mat('car_glass','#0b1722',.9,.08,'#12394d',.35),'chrome':mat('chrome','#c8d0d8',1,.16),
 'steel':mat('steel','#778391',.9,.3),'rubber':mat('rubber','#08090b',0,.92),
 'skin':mat('skin','#c98d64',0,.62),'hair':mat('hair','#241711',0,.72),
 'red':mat('signal_red','#e83232',.2,.3,'#ff2020',1.5),'amber':mat('signal_amber','#ffb02e',.2,.3,'#ff9d00',1.2),
 'green':mat('signal_green','#2ee66b',.2,.3,'#00d94f',1.4),'leaf':mat('leaf','#2f7d3b',0,.82),
 'leaf2':mat('leaf_light','#55a24a',0,.8),'bark':mat('bark','#5a3b26',0,.9),
 'stone':mat('stone','#b9b0a0',0,.78),'water':mat('water','#35b9d9',.1,.12,'#1687ad',.7,.82),
 'pink':mat('club_pink','#ff2d95',.35,.25,'#ff2d95',1.8),'purple':mat('club_purple','#7137c9',.4,.3,'#7137c9',.8),
 'taxi':mat('taxi_yellow','#f2c318',.65,.24),'police_blue':mat('police_blue','#1746a6',.55,.28,'#1746ff',.5),
 'ceo_red':mat('ceo_red','#a80f18',.8,.18),'suit':mat('suit_black','#151923',.15,.58),
 'shirt':mat('shirt_white','#f7f4ec',0,.65),'denim':mat('denim','#315b8f',0,.78),
 'orange':mat('accent_orange','#e8792e',.3,.4,'#8a3d00',.35),'teal':mat('accent_teal','#159a9c',.35,.35,'#087f83',.6),
}
for name,color in [('cafe','#c0795c'),('marketing','#5c7cc0'),('design','#c05c8a'),('school','#5cc090'),
                   ('ecom','#c0a05c'),('apps','#905cc0'),('ai','#5ca0c0'),('empire','#ffd700')]:
    M['accent_'+name]=mat('accent_'+name,color,.55,.28,color,.85)

class Builder:
    def __init__(self,name): self.name=name; self.scene=trimesh.Scene(); self.n=0
    def add(self,mesh,material,pos=(0,0,0),rot=(0,0,0),scale=(1,1,1),node=None,parent=None):
        mesh=mesh.copy(); mesh.apply_scale(scale)
        # planar UVs from largest projected bounds; enough for PBR colour materials
        v=np.asarray(mesh.vertices); uv=np.zeros((len(v),2))
        ext=np.maximum(v.max(axis=0)-v.min(axis=0),1e-6); axes=np.argsort(ext)[-2:]
        uv[:,0]=(v[:,axes[0]]-v[:,axes[0]].min())/ext[axes[0]]; uv[:,1]=(v[:,axes[1]]-v[:,axes[1]].min())/ext[axes[1]]
        mesh.visual=TextureVisuals(uv=uv,material=material)
        transform=tf.translation_matrix(pos) @ tf.euler_matrix(*rot)
        self.n+=1; node=node or f"{self.name}_{self.n:03d}"
        self.scene.add_geometry(mesh,node_name=node,parent_node_name=parent,transform=transform)
        return node
    def box(self,size,material,pos=(0,0,0),rot=(0,0,0),node=None,parent=None):
        return self.add(trimesh.creation.box(extents=size),material,pos,rot,node=node,parent=parent)
    def cyl(self,r,h,material,pos=(0,0,0),rot=(0,0,0),sections=16,node=None,parent=None,r2=None):
        # trimesh cylinder axis is Z; rotate to Y by default
        m=trimesh.creation.cylinder(radius=r,height=h,sections=sections) if r2 is None else trimesh.creation.cone(radius=r,height=h,sections=sections)
        return self.add(m,material,pos,(rot[0]+math.pi/2,rot[1],rot[2]),node=node,parent=parent)
    def sphere(self,r,material,pos=(0,0,0),scale=(1,1,1),node=None,parent=None):
        return self.add(trimesh.creation.uv_sphere(radius=r,count=[14,10]),material,pos,scale=scale,node=node,parent=parent)
    def capsule(self,r,h,material,pos=(0,0,0),rot=(0,0,0),node=None,parent=None):
        # capsule axis Z in trimesh; rotate to Y
        return self.add(trimesh.creation.capsule(radius=r,height=h,count=[12,8]),material,pos,(rot[0]+math.pi/2,rot[1],rot[2]),node=node,parent=parent)
    def torus(self,R,r,material,pos=(0,0,0),rot=(0,0,0),node=None,parent=None):
        return self.add(trimesh.creation.torus(major_radius=R,minor_radius=r,major_segments=28,minor_segments=8),material,pos,rot,node=node,parent=parent)
    def tapered(self,wb,db,wt,dt,h,material,pos=(0,0,0),rot=(0,0,0),node=None,parent=None):
        y=-h/2; v=[(-wb/2,y,-db/2),(wb/2,y,-db/2),(wb/2,y,db/2),(-wb/2,y,db/2),
                    (-wt/2,h/2,-dt/2),(wt/2,h/2,-dt/2),(wt/2,h/2,dt/2),(-wt/2,h/2,dt/2)]
        f=[(0,2,1),(0,3,2),(4,5,6),(4,6,7),(0,1,5),(0,5,4),(1,2,6),(1,6,5),(2,3,7),(2,7,6),(3,0,4),(3,4,7)]
        return self.add(trimesh.Trimesh(vertices=v,faces=f,process=True),material,pos,rot,node=node,parent=parent)
    def wedge(self,w,h,d,material,pos=(0,0,0),rot=(0,0,0),node=None,parent=None):
        v=[(-w/2,0,-d/2),(w/2,0,-d/2),(w/2,0,d/2),(-w/2,0,d/2),(-w/2,h,-d/2),(w/2,h,-d/2)]
        f=[(0,2,1),(0,3,2),(0,1,5),(0,5,4),(1,2,5),(2,3,4),(2,4,5),(3,0,4)]
        return self.add(trimesh.Trimesh(vertices=v,faces=f,process=True),material,pos,rot,node=node,parent=parent)
    def save(self):
        # Merge static geometry by material: detailed model, few draw calls.
        # Named animated parts (wheels/limbs/lamp) stay as separate nodes.
        keep=('wheel_','leg_','arm_','lamp_bulb')
        merged={}; out=trimesh.Scene()
        for node in self.scene.graph.nodes_geometry:
            transform, geom_name=self.scene.graph[node]
            geom=self.scene.geometry[geom_name].copy(); geom.apply_transform(transform)
            if node.startswith(keep):
                pivots={'leg_L':(-.17,.84,0),'leg_R':(.17,.84,0),'arm_L':(-.4,1.42,0),'arm_R':(.4,1.42,0)}
                pivot=np.array(pivots.get(node,geom.bounds.mean(axis=0)),dtype=float)
                geom.apply_translation(-pivot)
                out.add_geometry(geom,node_name=node,transform=tf.translation_matrix(pivot))
            else:
                key=geom.visual.material.name
                merged.setdefault(key,[]).append(geom)
        for key,geoms in merged.items():
            combined=trimesh.util.concatenate(geoms)
            combined.visual=TextureVisuals(uv=np.zeros((len(combined.vertices),2)),material=geoms[0].visual.material)
            out.add_geometry(combined,node_name='merged_'+key)
        self.scene=out
        # glTF JSON with embedded buffers: same geometry/materials as GLB, but
        # UTF-8 text so the pack can be pushed through the GitHub connector.
        path=os.path.join(ROOT,self.name+'.gltf')
        exported=self.scene.export(file_type='gltf')
        if isinstance(exported,dict):
            doc=json.loads(exported[self.name+'.gltf'].decode() if self.name+'.gltf' in exported else next(v for k,v in exported.items() if k.endswith('.gltf')).decode())
            for buf in doc.get('buffers',[]):
                uri=buf.get('uri','')
                if uri and not uri.startswith('data:'):
                    raw=exported[uri]
                    buf['uri']='data:application/octet-stream;base64,'+base64.b64encode(raw).decode()
            with open(path,'w') as f: json.dump(doc,f,separators=(',',':'))
        else:
            with open(path,'wb') as f: f.write(exported)
        tris=sum(len(g.faces) for g in self.scene.geometry.values())
        return {'file':self.name+'.gltf','bytes':os.path.getsize(path),'triangles':int(tris),
                'bounds':np.round(self.scene.bounds,2).tolist(),'parts':self.n,'draw_calls':len(self.scene.geometry)}

def logo(b,cx,cy,cz,s=1.0,parent=None):
    """Gold SC emblem facing +Z, built from ring + segmented letters."""
    b.torus(1.05*s,.09*s,M['gold'],(cx,cy,cz),parent=parent)
    b.cyl(1.0*s,.08*s,M['black'],(cx,cy,cz-.03*s),rot=(math.pi/2,0,0),sections=36,parent=parent)
    # S: five bars
    for dx,dy,w,h in [(0,.48,.62,.13),(-.25,.25,.13,.38),(0,0,.58,.13),(.25,-.25,.13,.38),(0,-.48,.62,.13)]:
        b.box((w*s,h*s,.1*s),M['gold_hot'],(cx-.28*s+dx*s,cy+dy*s,cz+.06*s),parent=parent)
    # C: segmented arc
    for i in range(9):
        a=math.radians(55+i*31)
        if 150 < math.degrees(a) < 215: continue
        b.box((.16*s,.16*s,.1*s),M['gold_hot'],(cx+.38*s+math.cos(a)*.42*s,cy+math.sin(a)*.52*s,cz+.06*s),rot=(0,0,a),parent=parent)

def windows(b,w,h,d,floors,cols,accent,front_z=None):
    z=d/2+.035 if front_z is None else front_z
    for side in (1,-1):
        for f in range(floors):
            y=2.6+f*((h-4.2)/max(floors-1,1)) if floors>1 else h/2
            for c in range(cols):
                x=-w/2+1.1+c*((w-2.2)/max(cols-1,1)) if cols>1 else 0
                lit=(f*7+c*3+(side>0))%4!=0
                b.box((.72,1.05,.07),M['glass_lit'] if lit else M['glass'],(x,y,side*z))
                b.box((.82,.07,.09),M['graphite'],(x,y+.56,side*(z+.01)))
    for side in (1,-1):
        for f in range(max(2,floors-1)):
            y=3+f*((h-5)/max(floors-2,1))
            for c in range(3):
                zpos=-d/2+1.4+c*((d-2.8)/2)
                b.box((.07,.95,.68),M['glass'],(side*(w/2+.035),y,zpos))

def rooftop_emblem(b,kind,accent,y):
    if kind=='cafe': # open book
        b.box((2.2,.18,1.5),M['cream'],(-1.05,y+.45,0),rot=(0,0,.16)); b.box((2.2,.18,1.5),M['white'],(1.05,y+.45,0),rot=(0,0,-.16))
        b.box((.18,.5,1.5),accent,(0,y+.35,0))
    elif kind=='ecom': # cart
        b.box((2.6,1.1,.16),accent,(0,y+1.1,0)); b.box((2.6,1.1,.16),accent,(0,y+1.1,1.1))
        for x in (-1.1,1.1): b.cyl(.34,.16,M['black'],(x,y+.25,.55),rot=(0,0,math.pi/2))
        b.box((1.5,.16,.16),M['chrome'],(1.8,y+1.55,.55),rot=(0,0,-.35))
    elif kind=='ai': # robot head
        b.box((2.2,1.7,1.7),M['white'],(0,y+1.15,0)); b.box((1.65,.42,.1),M['glass_lit'],(0,y+1.35,.9))
        b.cyl(.05,.8,M['chrome'],(0,y+2.35,0)); b.sphere(.18,accent,(0,y+2.82,0))
    elif kind=='design': # monitor + pen
        b.box((2.8,1.8,.18),M['black'],(0,y+1.35,0)); b.box((2.45,1.45,.08),accent,(0,y+1.35,.13))
        b.box((.18,.8,.18),M['chrome'],(0,y+.25,0)); b.cyl(.09,1.7,M['gold'],(1.65,y+1,0),rot=(0,0,.7))
    elif kind=='marketing': # rising chart
        for i,hh in enumerate([.7,1.15,1.65,2.25]): b.box((.55,hh,.55),accent,(-1.35+i*.9,y+hh/2,0))
        b.box((3.4,.14,.14),M['gold_hot'],(0,y+2.25,.35),rot=(0,0,.38))
    elif kind=='school': # laser head + beam
        b.box((1.7,.8,1.2),M['graphite'],(0,y+2,0)); b.cyl(.28,.7,M['chrome'],(0,y+1.35,0))
        b.cyl(.045,1.25,M['red'],(0,y+.65,0)); b.box((2.4,.14,1.5),accent,(0,y+.08,0))
    elif kind=='apps': # phone grid
        b.box((1.55,2.8,.2),M['black'],(0,y+1.55,0)); b.box((1.3,2.45,.07),M['glass_lit'],(0,y+1.55,.13))
        for r in range(3):
            for c in range(3): b.box((.28,.28,.05),accent,(-.4+c*.4,y+2.25-r*.55,.19))
    elif kind=='empire': logo(b,0,y+1.65,0,1.25)

def building(name,kind,w=10,h=20,d=10):
    b=Builder(name); accent=M['accent_'+kind]
    b.box((w+.7,.55,d+.7),M['stone'],(0,.28,0))
    b.tapered(w,d,w*.88,d*.88,h-1.2,M['black'],(0,h/2+.35,0))
    b.box((w*.94,2.5,d*.94),M['graphite'],(0,1.65,0))
    # corner fins + horizontal gold/accent bands
    for x in (-w/2+.25,w/2-.25):
        for z in (-d/2+.25,d/2-.25): b.box((.32,h-1,.32),accent,(x,h/2+.4,z))
    for i in range(1,5): b.box((w*.93,.16,d*.93),M['gold'] if i%2 else accent,(0,2.8+i*(h-5)/5,0))
    windows(b,w*.94,h,d*.94,max(4,int(h//3.2)),5,accent)
    # entrance, doors, canopy, steps, sign
    b.box((3.4,3.1,.22),M['dark_glass'],(0,1.85,d/2+.08))
    for x in (-.82,.82): b.box((1.45,2.75,.1),M['glass_lit'],(x,1.72,d/2+.22)); b.box((.08,1.0,.08),M['gold'],(x*.25,1.65,d/2+.3))
    b.box((5.2,.28,1.7),accent,(0,3.65,d/2+.75)); b.box((5.5,.22,2.1),M['stone'],(0,.18,d/2+.95))
    b.box((6.4,1.0,.24),M['black'],(0,4.55,d/2+.16)); b.box((5.7,.28,.1),accent,(0,4.55,d/2+.32))
    logo(b,-3.85,4.55,d/2+.3,.42)
    # roof parapet, plant, antenna
    b.box((w*.92,.55,d*.92),M['graphite'],(0,h+.15,0)); b.box((w*.78,.28,d*.78),M['black'],(0,h+.55,0))
    b.box((2.2,1.0,1.6),M['steel'],(-w*.28,h+1.05,-d*.22)); b.cyl(.45,.8,M['chrome'],(w*.3,h+1,-d*.25))
    b.cyl(.045,3.2,M['chrome'],(w*.36,h+2,d*.3)); b.sphere(.14,M['red'],(w*.36,h+3.65,d*.3))
    rooftop_emblem(b,kind,accent,h+.68)
    return b.save()

def hq():
    b=Builder('hq_shopy'); w,d,h=15,15,40
    b.box((17,.7,17),M['stone'],(0,.35,0)); b.tapered(w,d,10.5,10.5,h,M['black'],(0,h/2+.6,0))
    b.tapered(12.5,12.5,9,9,7,M['graphite'],(0,h+3.8,0))
    for x in (-6.4,6.4):
        for z in (-6.4,6.4): b.box((.42,h,.42),M['gold'],(x,h/2+.6,z))
    for i in range(8): b.box((14.2-i*.45,.18,14.2-i*.45),M['gold'] if i%2==0 else M['teal'],(0,4+i*4.7,0))
    windows(b,13.8,h,13.8,11,6,M['gold'],front_z=7.05)
    b.box((6.5,4.2,.3),M['dark_glass'],(0,2.5,7.65))
    for x in (-1.6,1.6): b.box((2.7,3.7,.12),M['glass_lit'],(x,2.35,7.86))
    b.box((9,.35,2.4),M['gold'],(0,5.0,8.4)); b.box((8,.25,3),M['stone'],(0,.2,8.7))
    logo(b,0,31,6.35,2.35); logo(b,0,31,-6.35,2.35)
    b.torus(4.6,.22,M['gold_hot'],(0,h+9.2,0),rot=(math.pi/2.25,0,.35))
    b.cyl(.08,5.5,M['chrome'],(0,h+9,0)); b.sphere(.32,M['gold_hot'],(0,h+11.9,0))
    b.box((7,.35,7),M['graphite'],(0,h+7.55,0))
    for x in (-2.6,2.6):
        for z in (-2.6,2.6): b.sphere(.18,M['gold_hot'],(x,h+7.9,z))
    return b.save()

def club():
    b=Builder('club_diamante'); w,h,d=22,9,9
    b.box((w,h,d),M['black'],(0,h/2,0)); b.box((w+.8,.6,d+.8),M['stone'],(0,.3,0))
    b.box((w+.5,.55,d+.5),M['purple'],(0,h+.25,0))
    for i,x in enumerate(np.linspace(-9.5,9.5,8)):
        b.cyl(.32,7.4,M['chrome'],(x,4.2,d/2+.45),sections=18); b.sphere(.22,M['pink'],(x,8.15,d/2+.45))
    b.box((13,1.25,.35),M['black'],(0,7.55,d/2+.32)); b.box((11.5,.32,.12),M['pink'],(0,7.55,d/2+.55))
    # diamond
    b.add(trimesh.creation.icosahedron(radius=1.55),M['glass_lit'],(0,10.55,d/2+.2),scale=(1,1.25,.55))
    b.torus(1.85,.09,M['pink'],(0,10.55,d/2+.2))
    for x in (-3.2,0,3.2):
        b.box((2.55,4.6,.18),M['dark_glass'],(x,2.65,d/2+.12)); b.box((2.1,4.1,.08),M['purple'],(x,2.65,d/2+.24))
        b.box((.09,1.2,.09),M['gold'],(x+.75,2.5,d/2+.35))
    for x in np.linspace(-9,9,10): b.sphere(.14,M['gold_hot'],(x,6.65,d/2+.55))
    b.box((10,.28,2.2),M['pink'],(0,5.25,d/2+.9)); b.box((11,.22,2.8),M['stone'],(0,.16,d/2+1.15))
    for side in (-1,1):
        for i in range(4): b.box((.12,1.3,1.0),M['glass_lit'],(side*(w/2+.06),3+i*1.55,-2.5+i*1.6))
    logo(b,-8.6,7.55,d/2+.55,.55); logo(b,8.6,7.55,d/2+.55,.55)
    return b.save()

def wheel(b,x,z,name,parent=None):
    # node origin at axle; tyre axis X
    b.cyl(.36,.28,M['rubber'],(0,0,0),rot=(0,0,math.pi/2),sections=28,node=name,parent=parent)
    # children are positioned in world builder coords, so add hub/spokes as siblings with same centre
    b.cyl(.21,.31,M['chrome'],(x,.36,z),rot=(0,0,math.pi/2),sections=24)
    for a in range(5):
        ang=a*math.tau/5; b.box((.34,.07,.3),M['graphite'],(x,.36+math.sin(ang)*.1,z+math.cos(ang)*.1),rot=(ang,0,0))

def car(name,paint,kind='ceo'):
    b=Builder(name); L=4.7 if kind!='taxi' else 4.55; W=1.92
    # lower body, nose/tail tapers, cabin
    b.tapered(W,L,W*.94,L*.96,.58,paint,(0,.58,0))
    b.tapered(W*.94,1.25,W*.82,.72,.42,paint,(0,.72,L/2-.48))
    b.tapered(W*.94,1.0,W*.86,.78,.46,paint,(0,.74,-L/2+.42))
    b.tapered(1.62,2.25,1.38,1.72,.62,M['dark_glass'],(0,1.13,-.12))
    b.box((1.48,.13,1.85),paint,(0,1.48,-.18))
    for side in (-1,1):
        b.box((.06,.34,1.55),M['dark_glass'],(side*.83,1.13,-.1))
        b.box((.08,.1,3.7),M['gold'] if kind=='ceo' else M['chrome'],(side*(W/2+.015),.48,0))
        b.box((.22,.12,.42),paint,(side*1.02,1.05,.82)) # mirrors
        b.box((.05,.06,.34),M['chrome'],(side*.99,.88,.35)); b.box((.05,.06,.34),M['chrome'],(side*.99,.88,-.72))
        # wheel arches
        for z in (1.48,-1.48): b.torus(.38,.065,M['black'],(side*(W/2+.01),.46,z),rot=(0,math.pi/2,0))
    # grille, lights, bumpers, exhausts, plate
    b.box((1.25,.3,.1),M['black'],(0,.62,L/2+.035)); b.box((1.05,.07,.06),M['chrome'],(0,.66,L/2+.1))
    for x in (-.68,.68):
        b.box((.48,.17,.09),M['glass_lit'],(x,.78,L/2+.045),rot=(0,0,math.copysign(.08,x)))
        b.box((.52,.15,.09),M['red'],(x,.82,-L/2-.045))
        b.cyl(.07,.28,M['chrome'],(x*.72,.34,-L/2-.08),rot=(math.pi/2,0,0))
    b.box((1.72,.22,.18),M['black'],(0,.34,L/2-.02)); b.box((1.72,.22,.18),M['black'],(0,.36,-L/2+.02))
    b.box((.72,.2,.05),M['white'],(0,.5,-L/2-.08)); logo(b,0,.88,L/2+.09,.22)
    if kind=='ceo':
        b.box((1.72,.09,.42),M['black'],(0,1.22,-L/2+.18),rot=(-.12,0,0))
        for x in (-.68,.68): b.box((.1,.34,.28),M['black'],(x,1.02,-L/2+.25))
        b.box((.5,.05,1.7),M['gold'],(0,1.565,-.18))
    elif kind=='taxi':
        b.box((.92,.34,.42),M['white'],(0,1.73,-.15)); b.box((.72,.16,.06),M['gold_hot'],(0,1.73,.08))
        for side in (-1,1):
            for i in range(8): b.box((.05,.16,.22),M['black'] if i%2 else M['white'],(side*(W/2+.035),.72,-1.55+i*.42))
    elif kind=='police':
        b.box((1.94,.42,2.2),M['police_blue'],(0,.72,-.25))
        b.box((1.15,.18,.46),M['black'],(0,1.66,-.15))
        b.box((.52,.16,.4),M['red'],(-.3,1.82,-.15)); b.box((.52,.16,.4),M['police_blue'],(.3,1.82,-.15))
        for side in (-1,1): b.box((.05,.3,1.5),M['white'],(side*(W/2+.04),.78,-.25))
    for x,z,n in [(-.86,1.48,'wheel_FL'),(.86,1.48,'wheel_FR'),(-.86,-1.48,'wheel_RL'),(.86,-1.48,'wheel_RR')]:
        # move wheel node to axle by adding geometry offset through a parent-less node transform:
        # Builder.add has no offset for node origin, so create tyre at axle and name it; rotation in game
        # rotates around node origin only if geometry is centred there.  We therefore rebuild:
        b.cyl(.36,.28,M['rubber'],(x,.36,z),rot=(0,0,math.pi/2),sections=28,node=n)
        b.cyl(.21,.31,M['chrome'],(x,.36,z),rot=(0,0,math.pi/2),sections=24)
        for a in range(5):
            ang=a*math.tau/5; b.box((.34,.07,.3),M['graphite'],(x,.36+math.sin(ang)*.1,z+math.cos(ang)*.1),rot=(ang,0,0))
    return b.save()

def person(name,style='ceo'):
    b=Builder(name); suit=M['suit'] if style=='ceo' else M['teal']; pants=M['suit'] if style=='ceo' else M['denim']
    # rig nodes at hips/shoulders; geometry children offset below via parent transforms are world-based in
    # trimesh export, so use named limb meshes centred on limb and rely on game procedural fallback for swing.
    for side,label in [(-1,'leg_L'),(1,'leg_R')]:
        b.capsule(.13,.58,pants,(side*.17,.48,0),node=label)
        b.box((.24,.13,.42),M['black'],(side*.17,.07,.07))
    b.tapered(.62,.38,.52,.32,.72,suit,(0,1.18,0))
    b.box((.34,.58,.06),M['shirt'],(0,1.22,.2))
    if style=='ceo':
        b.box((.11,.48,.045),M['gold'],(0,1.2,.245)); b.sphere(.055,M['gold_hot'],(0,1.46,.26))
        b.box((.2,.12,.04),M['white'],(-.2,1.38,.22))
    else:
        b.box((.42,.34,.08),M['gold'],(0,1.12,.24)) # shopping bag / parcel
        b.torus(.14,.025,M['gold'],(0,1.36,.26))
    for side,label in [(-1,'arm_L'),(1,'arm_R')]:
        b.capsule(.105,.5,suit,(side*.43,1.18,0),rot=(0,0,side*.1),node=label)
        b.sphere(.11,M['skin'],(side*.48,.82,.02))
    b.cyl(.11,.18,M['skin'],(0,1.62,0)); b.sphere(.24,M['skin'],(0,1.86,0),scale=(.92,1.08,.96))
    b.sphere(.245,M['hair'],(0,1.98,-.035),scale=(.98,.72,1.0))
    for x in (-.085,.085): b.sphere(.026,M['black'],(x,1.88,.215))
    b.box((.13,.025,.025),M['red'],(0,1.76,.225))
    if style=='ceo': logo(b,.22,1.42,.235,.16)
    return b.save()

def manager():
    b=Builder('manager_ia')
    b.tapered(.62,.46,.5,.38,.78,M['black'],(0,.95,0)); b.box((.38,.48,.07),M['glass_lit'],(0,1.02,.25))
    for i in range(3): b.box((.28,.045,.03),M['gold_hot'],(0,1.16-i*.14,.3))
    b.sphere(.31,M['white'],(0,1.72,0),scale=(1,.92,.95)); b.box((.42,.13,.1),M['teal'],(0,1.76,.27))
    for x in (-.11,.11): b.sphere(.045,M['gold_hot'],(x,1.76,.335))
    b.cyl(.025,.34,M['chrome'],(0,2.12,0)); b.sphere(.085,M['gold_hot'],(0,2.32,0))
    for side,label in [(-1,'arm_L'),(1,'arm_R')]:
        b.capsule(.09,.42,M['graphite'],(side*.43,1.05,.05),rot=(.55,0,side*.18),node=label)
        b.sphere(.11,M['teal'],(side*.5,.72,.28))
    b.torus(.48,.055,M['gold'],(0,.28,0),rot=(math.pi/2,0,0)); b.cyl(.3,.16,M['graphite'],(0,.42,0))
    b.add(trimesh.creation.icosahedron(radius=.17),M['gold_hot'],(0,1.02,.62))
    logo(b,0,.68,.27,.18)
    return b.save()

def streetlight():
    b=Builder('streetlight'); b.cyl(.34,.35,M['graphite'],(0,.18,0)); b.cyl(.09,6.8,M['steel'],(0,3.6,0),sections=16)
    b.box((.14,.14,2.15),M['steel'],(0,6.95,1.0)); b.box((.42,.18,1.05),M['black'],(0,6.88,2.05))
    b.box((.3,.08,.82),M['gold_hot'],(0,6.76,2.05),node='lamp_bulb'); b.sphere(.09,M['teal'],(0,5.7,.12))
    return b.save()
def traffic():
    b=Builder('traffic_light'); b.cyl(.3,.3,M['graphite'],(0,.15,0)); b.cyl(.08,4.8,M['steel'],(0,2.55,0))
    b.box((.62,1.55,.42),M['black'],(0,4.65,.18)); b.box((.72,.12,.62),M['gold'],(0,5.5,.18))
    for y,m in [(5.12,M['red']),(4.65,M['amber']),(4.18,M['green'])]:
        b.cyl(.17,.09,m,(0,y,.43),rot=(math.pi/2,0,0),sections=24); b.box((.46,.07,.34),M['black'],(0,y+.2,.48))
    b.box((.48,.62,.16),M['black'],(0,2.65,.2)); b.box((.3,.36,.05),M['glass_lit'],(0,2.65,.3))
    return b.save()
def bench():
    b=Builder('bench')
    for i,z in enumerate([-.28,0,.28]): b.box((2.2,.11,.24),M['bark'],(0,.62,z))
    for i,y in enumerate([.92,1.18]): b.box((2.2,.2,.1),M['bark'],(0,y,-.42),rot=(-.16,0,0))
    for x in (-.92,.92):
        b.box((.12,.62,.72),M['graphite'],(x,.31,0)); b.box((.12,.72,.12),M['graphite'],(x,.86,-.4),rot=(-.16,0,0))
        b.box((.14,.09,.78),M['gold'],(x,.78,.02))
    logo(b,0,.98,-.34,.2); return b.save()
def trash():
    b=Builder('trash_bin'); b.cyl(.38,.95,M['graphite'],(0,.55,0),sections=24)
    b.torus(.39,.045,M['gold'],(0,1.03,0),rot=(math.pi/2,0,0)); b.cyl(.3,.08,M['black'],(0,1.05,0),sections=24)
    for a in range(8):
        x,z=math.cos(a*math.tau/8)*.39,math.sin(a*math.tau/8)*.39; b.box((.05,.72,.05),M['steel'],(x,.55,z))
    logo(b,0,.58,.41,.24); return b.save()
def dumpster():
    b=Builder('dumpster'); b.tapered(2.2,1.15,2.35,1.25,1.25,M['teal'],(0,.78,0))
    for x in (-.58,.58): b.box((1.08,.12,1.28),M['graphite'],(x,1.48,0),rot=(0,0,math.copysign(.035,x)))
    for x in (-.82,.82):
        for z in (-.42,.42): b.cyl(.17,.12,M['rubber'],(x,.17,z),rot=(0,0,math.pi/2))
    b.box((1.7,.22,.06),M['gold'],(0,.92,.62)); logo(b,0,.55,.64,.28); return b.save()
def tree():
    b=Builder('tree'); b.cyl(.24,2.6,M['bark'],(0,1.3,0),sections=14)
    for a in range(5):
        ang=a*math.tau/5; b.cyl(.07,1.35,M['bark'],(math.cos(ang)*.42,2.85,math.sin(ang)*.42),rot=(math.sin(ang)*.65,0,-math.cos(ang)*.65),sections=8)
    for pos,r,m in [((0,4.25,0),1.65,M['leaf']),((-1.05,3.65,.25),1.15,M['leaf2']),((1.05,3.75,-.2),1.2,M['leaf']),
                    ((.25,3.45,.95),1.0,M['leaf2']),((-.3,3.55,-.95),1.05,M['leaf']),((0,5.25,0),1.15,M['leaf2'])]:
        b.add(trimesh.creation.icosphere(radius=r,subdivisions=2),m,pos,scale=(1,.88,1))
    for a in range(10):
        ang=a*2.399; b.sphere(.07,M['gold_hot'],(math.cos(ang)*1.35,3.7+math.sin(a*1.7)*.75,math.sin(ang)*1.35))
    return b.save()
def fountain():
    b=Builder('fountain'); b.cyl(3.55,.75,M['stone'],(0,.38,0),sections=40); b.torus(3.55,.18,M['cream'],(0,.78,0),rot=(math.pi/2,0,0))
    b.cyl(3.2,.16,M['water'],(0,.72,0),sections=40); b.cyl(.42,2.5,M['stone'],(0,1.65,0),sections=24)
    b.cyl(1.45,.35,M['cream'],(0,2.75,0),sections=32); b.cyl(1.22,.12,M['water'],(0,2.95,0),sections=32)
    b.cyl(.2,1.15,M['stone'],(0,3.45,0)); b.sphere(.34,M['gold'],(0,4.25,0)); logo(b,0,1.65,.46,.34)
    for a in range(12):
        ang=a*math.tau/12; x,z=math.cos(ang)*2.15,math.sin(ang)*2.15
        b.cyl(.035,1.25,M['water'],(x,2.25,z),rot=(math.sin(ang)*.42,0,-math.cos(ang)*.42),sections=8)
        b.sphere(.09,M['water'],(math.cos(ang)*2.65,1.75,math.sin(ang)*2.65))
    return b.save()

def main():
    inventory=[]
    inventory.append(hq())
    for kind in ['cafe','ecom','ai','design','marketing','school','apps','empire']:
        inventory.append(building('building_'+kind,kind))
    inventory += [club(),car('car_ceo',M['ceo_red'],'ceo'),car('car_taxi',M['taxi'],'taxi'),
                  car('car_patrulla',M['white'],'police'),person('personaje_ceo','ceo'),
                  person('npc_cliente','cliente'),manager(),streetlight(),traffic(),bench(),trash(),dumpster(),tree(),fountain()]
    with open(os.path.join(ROOT,'inventory.json'),'w') as f: json.dump(inventory,f,indent=2)
    print(json.dumps(inventory,indent=2))
    print('TOTAL',len(inventory),'models',sum(x['bytes'] for x in inventory),'bytes',sum(x['triangles'] for x in inventory),'triangles')
if __name__=='__main__': main()
