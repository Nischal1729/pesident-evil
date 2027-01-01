"""The rock under him, one skin over both, a light mesh with the detail baked; bronze by hollows, rain and touch."""
import bpy, numpy as np, math, sys, random
from mathutils import Vector, noise
R='/Users/nischal.hs/Desktop/work/pesu_zombie_game/'; T=R+'media/scratch/thinker/'
bpy.ops.wm.open_mainfile(filepath=T+'sculpt.blend'); fig=bpy.data.objects['figure']; C=bpy.context
me=fig.data; n=len(me.vertices); co=np.empty(n*3,np.float32); me.vertices.foreach_get('co',co); co=co.reshape(-1,3)
def sole(side):
    q=co[(co[:,2]<.33)&((co[:,0]>0) if side>0 else (co[:,0]<0))]; lo=np.percentile(q[:,2],1); near=q[q[:,2]<lo+.05]; return lo,near[:,0].mean(),near[:,1].mean(),near[:,1].min(),near[:,1].max()
L,Rr=sole(1),sole(-1); seat=co[(np.abs(co[:,0])<.16)&(co[:,1]>-.05)][:,2].min(); print('soles',L,Rr,'seat',seat)
random.seed(7)
def ring(cx,cy,rx,ry,z,k=16,j=.05): return [(cx+math.cos(a)*rx*(1+random.uniform(-j,j)),cy+math.sin(a)*ry*(1+random.uniform(-j,j)),z+random.uniform(-.012,.012)*(z>.02)) for a in [2*math.pi*i/k for i in range(k)]]
def hull(pts,nm):
    m=bpy.data.meshes.new(nm); m.from_pydata(pts,[],[]); o=bpy.data.objects.new(nm,m); C.scene.collection.objects.link(o); C.view_layer.objects.active=o; bpy.ops.object.select_all(action='DESELECT'); o.select_set(True); bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT'); bpy.ops.mesh.convex_hull(); bpy.ops.object.mode_set(mode='OBJECT'); return o
fy=min(L[3],Rr[3])
parts=[hull(ring(0,.06,.40,.40,0)+ring(.01,.05,.33,.31,.20)+ring(0,.045,.255,.20,.40,14)+ring(0,.03,.215,.165,seat+.022,14,.03),'seat'),
       hull(ring(0,-.17,.40,.36,0)+ring(0,-.18,.36,.33,.055),'foot'),
       hull(ring(Rr[1],Rr[2]-.01,.17,.24,0,14)+ring(Rr[1],Rr[2]-.01,.13,.20,Rr[0]+.014,14,.03),'r'),
       hull(ring(L[1],L[2]+.02,.17,.26,0,14)+ring(L[1],L[2]+.01,.12,.19,L[0]+.014,14,.03),'l')]
bpy.ops.object.select_all(action='DESELECT')
for o in parts: o.select_set(True)
C.view_layer.objects.active=parts[0]; bpy.ops.object.join(); rock=parts[0]
m=rock.modifiers.new('v','REMESH'); m.mode='VOXEL'; m.voxel_size=.011; bpy.ops.object.modifier_apply(modifier='v')
rm=rock.data; k=len(rm.vertices); rc=np.empty(k*3,np.float32); rm.vertices.foreach_get('co',rc); rc=rc.reshape(-1,3)
m=rock.modifiers.new('sm','SMOOTH'); m.factor=.5; m.iterations=9; bpy.ops.object.modifier_apply(modifier='sm')
rn=np.empty(k*3,np.float32); rm.vertices.foreach_get('normal',rn); rn=rn.reshape(-1,3); rm.vertices.foreach_get('co',rc.ravel()) if False else None
rc=np.empty(k*3,np.float32); rm.vertices.foreach_get('co',rc); rc=rc.reshape(-1,3)
def crag(p):
    a=noise.noise(Vector(p)*5.5)*.03+noise.ridged_multi_fractal(Vector((p[0]*9,p[1]*9,p[2]*5)),.9,2.1,4,1.0,2.0)*.012+noise.noise(Vector(p)*40)*.0035; return a
d=np.array([crag(p) for p in rc]); top=np.zeros(k)
for (zz,cx,cy,_,_) in (L,Rr): top=np.maximum(top,np.exp(-((rc[:,0]-cx)**2+(rc[:,1]-cy)**2)/.02)*(rc[:,2]>zz-.03))
top=np.maximum(top,(rc[:,2]>seat-.03)*1.0); fl=np.clip(rc[:,2]/.05,0,1)
rc+=rn*(d*(1-.8*top)*fl)[:,None]; rc[:,2]=np.maximum(rc[:,2],0); rm.vertices.foreach_set('co',rc.ravel().astype(np.float32)); rm.update()
# one skin
bpy.ops.object.select_all(action='DESELECT'); fig.select_set(True); rock.select_set(True); C.view_layer.objects.active=fig; bpy.ops.object.join()
fig.data.materials.clear()
m=fig.modifiers.new('v','REMESH'); m.mode='VOXEL'; m.voxel_size=.0042; bpy.ops.object.modifier_apply(modifier='v')
m=fig.modifiers.new('sm','SMOOTH'); m.factor=.5; m.iterations=2; bpy.ops.object.modifier_apply(modifier='sm')
# loose bits inside
bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT'); bpy.ops.mesh.separate(type='LOOSE'); bpy.ops.object.mode_set(mode='OBJECT')
obs=sorted([o for o in C.scene.objects if o.type=='MESH'],key=lambda o:-len(o.data.vertices))
for o in obs[1:]: bpy.data.objects.remove(o)
hi=obs[0]; hi.name='high'; print('high',len(hi.data.polygons))
bpy.ops.object.select_all(action='DESELECT'); hi.select_set(True); C.view_layer.objects.active=hi; bpy.ops.object.shade_smooth()
bpy.ops.wm.save_as_mainfile(filepath=T+'one.blend')
