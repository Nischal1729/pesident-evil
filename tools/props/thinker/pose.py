"""The Thinker: poses a body (MIT licensed avatar) after Rodin's figure, puts it on a rock, remeshes to one skin of bronze."""
import bpy, sys, math, random
from mathutils import Vector, Matrix, Quaternion
R='/Users/nischal.hs/Desktop/work/pesu_zombie_game/'
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.fbx(filepath=R+'tools/characters/_downloads/avatars/Sports_Male_01/Sports_Male_01.fbx')
arm=next(o for o in bpy.data.objects if o.type=='ARMATURE'); mesh=next(o for o in bpy.data.objects if o.type=='MESH')
if arm.animation_data: arm.animation_data_clear()
W=arm.matrix_world.copy(); WI=W.inverted(); B=lambda n:'Bip01 '+n
rest={b.name:(W@b.matrix_local) for b in arm.data.bones}
par={b.name:(b.parent.name if b.parent else None) for b in arm.data.bones}
order=[b.name for b in arm.data.bones]
pos0={n:m.translation.copy() for n,m in rest.items()}
def rotX(a): return Quaternion((1,0,0),math.radians(a))
def rotZ(a): return Quaternion((0,0,1),math.radians(a))
def rotY(a): return Quaternion((0,1,0),math.radians(a))
# world rotation of every bone relative to its rest pose; children follow unless given
def solve(Q, root):
    q={}; p={}
    for n in order:
        a=par[n]; q[n]=Q[n] if n in Q else (q[a] if a else Quaternion())
        p[n]=root.copy() if not a else p[a]+q[a]@(pos0[n]-pos0[a])
    return q,p
def swing(a,b): return a.normalized().rotation_difference(b.normalized())
def two(s,t,l1,l2,pole):
    d=t-s; L=max(abs(l1-l2)+1e-3,min(d.length,l1+l2-1e-3)); u=d.normalized(); x=(l1*l1-l2*l2+L*L)/(2*L); h=math.sqrt(max(0,l1*l1-x*x)); v=(pole-u*pole.dot(u)).normalized(); return s+u*x+v*h, s+u*L
def limb(Q,q,p,up,lo,end,elbow,tip,roll=(0,0)):
    a=swing(q[par[B(up)]]@(pos0[B(lo)]-pos0[B(up)]), elbow-p[B(up)])@q[par[B(up)]]
    Q[B(up)]=Quaternion((elbow-p[B(up)]).normalized(),math.radians(roll[0]))@a
    b=swing(Q[B(up)]@(pos0[B(end)]-pos0[B(lo)]), tip-elbow)@Q[B(up)]
    Q[B(lo)]=Quaternion((tip-elbow).normalized(),math.radians(roll[1]))@b
ln=lambda a,b:(pos0[B(b)]-pos0[B(a)]).length
LU,LF=ln('R UpperArm','R Forearm'),ln('R Forearm','R Hand'); TH,CA=ln('L Thigh','L Calf'),ln('L Calf','L Foot')
root=Vector((0,0,.60))
CHIN=(Vector((0,-.118,1.56))-pos0[B('Head')])*.84
def torso(v):
    a,b,c,yaw,rl,hp,hy=v; z=rotZ(yaw)
    Q={B('Pelvis'):rotX(-a*-1*.55)}
    Q={B('Pelvis'):rotX(a*.6),B('Spine'):rotZ(yaw*.25)@rotX(a),B('Spine1'):rotZ(yaw*.55)@rotY(rl*.5)@rotX(a+b*.5),B('Spine2'):rotZ(yaw)@rotY(rl)@rotX(a+b),B('Neck'):rotZ(yaw*.6)@rotX(a+b+c),B('Head'):rotZ(hy)@rotX(hp)}
    Q[B('R Thigh')]=Quaternion(); Q[B('L Thigh')]=Quaternion()
    return Q
KNEE_L=Vector((.125,-.385,.70)); KNEE_R=Vector((-.20,-.345,.665))
CLAV=lambda c: c@rotZ(30)@rotY(-4)
def err(v):
    Q=torso(v[:7]); c=Q[B('Spine2')]; Q[B('R Clavicle')]=CLAV(c); q,p=solve(Q,root)
    hl=p[B('L Thigh')]; k=hl+(KNEE_L-hl).normalized()*TH; u=max(.6,min(.98,v[7]/100)); on=hl.lerp(k,u)+Vector((-.03,0,.082))
    chin=p[B('Head')]+q[B('Head')]@CHIN; wr=chin+Vector((-.035,-.05,-.040))
    s=p[B('R UpperArm')]; e=abs((on-s).length-LU)*4+abs((wr-on).length-LF)*4
    fw=(c@Vector((0,-1,0))).dot((on-s).normalized()); e+=max(0,.62-fw)*.9      # the arm in front of the chest, not through it
    up=(wr-on).normalized().z; e+=max(0,.86-up)*.3
    return e+sum(((x-y)/40)**2*w for x,y,w in zip(v,V0,(.05,.06,.04,.03,.05,.09,.05,.02)))*1.1, on, wr
V0=(22,34,18,26,10,58,8,90)
best=(err(V0)[0],V0); random.seed(4)
for i in range(14000):
    s=14*(1-i/14000)+.3; v=tuple(x+random.gauss(0,s) for x in best[1]); e=err(v)[0]
    if e<best[0]: best=(e,v)
print('POSE',round(best[0],4),[round(x,1) for x in best[1]])
e,on,wr=err(best[1]); Q=torso(best[1][:7]); c=Q[B('Spine2')]; Q[B('R Clavicle')]=CLAV(c); Q[B('L Clavicle')]=c@rotZ(-14)
q,p=solve(Q,root); limb(Q,q,p,'R UpperArm','R Forearm','R Hand',p[B('R UpperArm')]+(on-p[B('R UpperArm')]).normalized()*LU,wr)
# left arm rests across the left knee, the hand hangs over it
sh=p[B('L UpperArm')]; tip=KNEE_L+Vector((-.045,-.10,.055)); el,tp=two(sh,tip,LU,LF,Vector((.9,.25,-.3))); limb(Q,q,p,'L UpperArm','L Forearm','L Hand',el,tp)
# legs
for s,k,f in (('L',KNEE_L,Vector((.085,-.20,.345))),('R',KNEE_R,Vector((-.115,-.27,.285)))):
    h=p[B(s+' Thigh')]; kk=h+(k-h).normalized()*TH; ff=kk+(f-kk).normalized()*CA; limb(Q,q,p,s+' Thigh',s+' Calf',s+' Foot',kk,ff)
    Q[B(s+' Foot')]=rotZ(4 if s=='L' else -12)@rotX(26 if s=='L' else 10)
# hands by the direction of the fingers and of the back of the hand
def frame(f,n):
    f=f.normalized(); n=(n-f*n.dot(f)).normalized(); return Matrix((f,n,f.cross(n))).transposed()
def hand(side,f,n,curl):
    sg=-1 if side=='R' else 1; h=pos0[B(side+' Hand')]; f0=pos0[B(side+' Finger2')]-h; t0=pos0[B(side+' Finger0')]-h; n0=f0.cross(t0)
    if n0.dot(Vector((sg,0,1)))<0: n0=-n0
    M=frame(Vector(f),Vector(n))@frame(f0,n0).transposed(); H=M.to_quaternion(); Q[B(side+' Hand')]=H
    N=(M@n0).normalized()
    for k,(a) in enumerate(curl):
        for fi in '1234':
            nm=B(f'{side} Finger{fi}'+('' if k==0 else str(k)))
            if nm in rest: ax=(M@f0).normalized().cross(-N).normalized(); Q[nm]=Quaternion(ax,math.radians(sum(curl[:k+1])))@H
    for k in range(3):
        nm=B(f'{side} Finger0'+('' if k==0 else str(k)))
        if nm in rest: Q[nm]=H
# right: bent back from the wrist, its back carries the chin, the fingers rolled in; left: hanging loose over the knee
hand('R',(.34,.80,.20),(-.1,-.35,1),(46,66,40)); hand('L',(-.42,-.62,-.66),(-.35,-.55,.75),(10,18,14))
q,p=solve(Q,root)
bpy.context.view_layer.objects.active=arm; bpy.ops.object.mode_set(mode='POSE')
for n in order:
    pb=arm.pose.bones[n]; pb.rotation_mode='QUATERNION'
    m=Matrix.Translation(p[n])@q[n].to_matrix().to_4x4()@Matrix.Translation(-pos0[n])@rest[n]
    pb.matrix=WI@m; bpy.context.view_layer.update()
bpy.ops.object.mode_set(mode='OBJECT')
# Rodin's man is heavier than a runner: every vertex moves away from the axis of its bones
def iter_par(n):
    a=par.get(n)
    while a: yield a; a=par.get(a)
BULK={'UpperArm':1.24,'Forearm':1.22,'Hand':1.10,'Thigh':1.13,'Calf':1.17,'Foot':1.08,'Spine':1.05,'Spine1':1.10,'Spine2':1.12,'Clavicle':1.14,'Neck':1.24}
import numpy as np
seg={}
for n in order:
    k=n.replace('Bip01 ','').replace('L ','').replace('R ','')
    if k in BULK:
        ch=[c for c in order if par[c]==n and 'Twist' not in c]; nx={'UpperArm':'Forearm','Forearm':'Hand','Hand':'Finger2','Thigh':'Calf','Calf':'Foot','Foot':'Toe0','Spine':'Spine1','Spine1':'Spine2','Spine2':'Neck','Clavicle':'UpperArm','Neck':'Head'}[k]; sd='L ' if ' L ' in n else 'R ' if ' R ' in n else ''
        e=B(sd+nx) if B(sd+nx) in pos0 else None
        if e: seg[n]=(np.array(pos0[n]),np.array(pos0[e]),BULK[k])
mw=np.array(mesh.matrix_world); mi=np.linalg.inv(mw); gn={g.index:g.name for g in mesh.vertex_groups}; miss=set()
for v in mesh.data.vertices:
    x=(mw@np.array([*v.co,1]))[:3]; mv=np.zeros(3); tw=0
    for g in v.groups:
        nm=gn[g.group]; w=g.weight; tw+=w
        while nm and nm not in seg and ('Twist' in nm or 'Finger' in nm) : nm=par.get(nm)
        if nm not in seg: miss.add(gn[g.group]); continue
        a_,b_,k=seg[nm]; u=b_-a_; t=min(1.15,max(-.1,np.dot(x-a_,u)/np.dot(u,u))); mv+=w*(k-1)*(x-(a_+u*t))
    if tw: v.co=(mi@np.array([*(x+mv/tw),1]))[:3]
HEAD=.84; piv=np.array(pos0[B('Head')]); hb=[n for n in order if n==B('Head') or (lambda a:any(x==B('Head') for x in a))([*iter_par(n)])]
hs=set(hb)
for v in mesh.data.vertices:
    w=sum(g.weight for g in v.groups if gn[g.group] in hs); tw=sum(g.weight for g in v.groups)
    if w>0: x=(mw@np.array([*v.co,1]))[:3]; v.co=(mi@np.array([*(piv+(x-piv)*(1+(HEAD-1)*w/max(tw,1e-6))),1]))[:3]
print('head verts',len(hs))
dg=bpy.context.evaluated_depsgraph_get(); me=bpy.data.meshes.new_from_object(mesh.evaluated_get(dg)); me.transform(mesh.matrix_world)
for o in list(bpy.data.objects): bpy.data.objects.remove(o)
fig=bpy.data.objects.new('figure',me); bpy.context.scene.collection.objects.link(fig)
bpy.ops.wm.save_as_mainfile(filepath=R+'media/scratch/thinker/posed.blend')
