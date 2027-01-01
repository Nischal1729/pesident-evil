"""Muscles from the body's own relief map as real forms, a cap of hair, strokes of the modelling tool; the rock; one skin of it all."""
import bpy, numpy as np, math, sys
from mathutils import Vector, noise
R='/Users/nischal.hs/Desktop/work/pesu_zombie_game/'; T=R+'media/scratch/thinker/'; D=R+'tools/characters/_downloads/avatars/Sports_Male_01/'
bpy.ops.wm.open_mainfile(filepath=T+'posed.blend')
fig=bpy.data.objects['figure']; N=1024
def img(p):
    im=bpy.data.images.load(p); im.colorspace_settings.name='Non-Color'; im.scale(N,N); a=np.empty(N*N*4,np.float32); im.pixels.foreach_get(a); return a.reshape(N,N,4)[...,:3]
def blur(a,s):
    k=np.fft.fftfreq(N)[:,None]; g=np.exp(-2*(np.pi*s)**2*(k**2+k.T**2)); return np.real(np.fft.ifft2(np.fft.fft2(a)*g))
def height(nm):
    n=nm*2-1; nz=np.clip(n[...,2],.25,1); best=None
    for sg in (1,-1):
        p=-n[...,0]/nz; q=-sg*n[...,1]/nz  # rows run upwards (v)
        curl=np.abs((np.roll(p,-1,0)-np.roll(p,1,0))-(np.roll(q,-1,1)-np.roll(q,1,1))).mean()
        if best is None or curl<best[0]: best=(curl,sg,p,q)
    _,sg,p,q=best; kx=2j*np.pi*np.fft.fftfreq(N)[None,:]; ky=2j*np.pi*np.fft.fftfreq(N)[:,None]; den=(kx*kx+ky*ky); den[0,0]=1
    h=np.real(np.fft.ifft2((kx*np.fft.fft2(p)+ky*np.fft.fft2(q))/den)); return sg,h-blur(h,70)
mats=[m.name if m else '' for m in fig.data.materials]; print('MATS',mats)
bn,bc=img(D+'m021_body_normal.png'),img(D+'m021_body_color.png'); hn,hc=img(D+'m021_head_normal.png'),img(D+'m021_head_color.png')
sb,hb=height(bn); sh,hh=height(hn); print('green',sb,sh,'range',hb.std(),hh.std())
# the swimming trunks: nothing of their folds or seams
lum=bc.mean(-1); v=np.arange(N)/N; trunks=np.zeros((N,N)); trunks[(v>.852)[:,None]&np.ones(N,bool)[None,:]]=1; trunks[:, int(.34*N):int(.66*N)]=0
edge=np.abs(np.roll(trunks,8,0)-np.roll(trunks,-8,0)); hb*=1-np.clip(blur(np.maximum(trunks,edge),22)*1.5,0,1); hb=np.where(blur(trunks,30)>.05,blur(hb,5),hb)
u_=np.arange(N)[None,:]/N; v_=v[:,None]  # (the lips and the inside of the mouth keep their own shape)
hh*=1-np.clip(1.6*np.exp(-((u_-.504)/.06)**2-((v_-.569)/.034)**2),0,1); hh*=1-((u_<.18)&(v_<.42)); hh*=1-np.clip(1.3*np.exp(-((v_-.72)/.02)**2-((u_-.5)/.1)**2),0,1)*.6
hair=np.clip((.30-blur(hc.mean(-1),5))/.12,0,1)  # dark = hair
bpy.context.view_layer.objects.active=fig; fig.select_set(True)
# weld the seams, refine
bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT'); bpy.ops.mesh.remove_doubles(threshold=1e-5); bpy.ops.mesh.normals_make_consistent(inside=False); bpy.ops.object.mode_set(mode='OBJECT')
m=fig.modifiers.new('s','SUBSURF'); m.levels=3; bpy.ops.object.modifier_apply(modifier='s')
me=fig.data; nv=len(me.vertices); nl=len(me.loops); co=np.empty(nv*3,np.float32); me.vertices.foreach_get('co',co); co=co.reshape(-1,3); no=np.empty(nv*3,np.float32); me.vertices.foreach_get('normal',no); no=no.reshape(-1,3)
uv=np.empty(nl*2,np.float32); me.uv_layers[0].data.foreach_get('uv',uv); uv=uv.reshape(-1,2); lv=np.empty(nl,np.int32); me.loops.foreach_get('vertex_index',lv)
np_=len(me.polygons); mi=np.empty(np_,np.int32); me.polygons.foreach_get('material_index',mi); lt=np.empty(np_,np.int32); me.polygons.foreach_get('loop_total',lt); ar=np.empty(np_,np.float32); me.polygons.foreach_get('area',ar); ls=np.empty(np_,np.int32); me.polygons.foreach_get('loop_start',ls)
print('verts',nv,'quads',(lt==4).all())
q=uv[ls[:,None]+np.arange(4)[None,:]] if (lt==4).all() else None
a_uv=np.abs(.5*((q[:,0,0]-q[:,2,0])*(q[:,1,1]-q[:,3,1])-(q[:,1,0]-q[:,3,0])*(q[:,0,1]-q[:,2,1]))); wpt=np.sqrt(ar/np.maximum(a_uv,1e-9))/N; wpt=np.clip(wpt,0,np.median(wpt)*3)
lm=np.repeat(mi,lt); lw=np.repeat(wpt,lt); ishead=np.array(['head' in n.lower() for n in mats])[lm]; other=np.array([not('head' in n.lower() or 'body' in n.lower()) for n in mats])[lm]
def samp(a,u):
    x=(u[:,0]%1)*N-.5; y=(u[:,1]%1)*N-.5; x0=np.floor(x).astype(int); y0=np.floor(y).astype(int); fx,fy=x-x0,y-y0; g=lambda i,j:a[np.clip(j,0,N-1),np.clip(i,0,N-1)]
    return (g(x0,y0)*(1-fx)+g(x0+1,y0)*fx)*(1-fy)+(g(x0,y0+1)*(1-fx)+g(x0+1,y0+1)*fx)*fy
KB,KH=2.3,1.5
dl=np.where(ishead,samp(hh,uv)*KH,samp(hb,uv)*KB)*lw; dl[other]=0; hl=np.where(ishead,samp(hair,uv),0)
cnt=np.bincount(lv,minlength=nv).astype(float); d=np.bincount(lv,dl,nv)/cnt; hv=np.bincount(lv,hl,nv)/cnt
d=np.clip(d,-.016,.016); print('relief mm',(d.std()*1000).round(2),'hair verts',(hv>.5).sum())
ed=np.empty(len(me.edges)*2,np.int32); me.edges.foreach_get('vertices',ed); ed=ed.reshape(-1,2); deg=np.bincount(ed.ravel(),minlength=nv)[:,None]
def smooth(a,n,w=.6):
    a=a.copy()
    for _ in range(n):
        s=np.zeros_like(a)
        for k in range(a.shape[1]): s[:,k]=np.bincount(ed[:,0],a[ed[:,1],k],nv)+np.bincount(ed[:,1],a[ed[:,0],k],nv)
        a+=w*(s/deg-a)
    return a
co=smooth(co,10); d=smooth(d[:,None],3)[:,0]; hv=smooth(hv[:,None],26)[:,0]
ht=np.array([noise.noise(Vector(c)*34)*.55+noise.noise(Vector((c[0]*70,c[1]*70,c[2]*30)))*.45 for c in co[hv>.02]]); hd=np.zeros(nv); hd[hv>.02]=hv[hv>.02]*(.0045+.0055*ht)
co+=no*(d+hd+.0035)[:,None]  # (a little heavier all over)
# seams of the map, and the trunks: smoothed away
tr=np.clip(blur(np.maximum(trunks,edge),16)*2,0,1); tv=np.bincount(lv,np.where(ishead,0,samp(tr,uv)),nv)/cnt
fu=np.full((nv,2),np.inf); gu=np.full((nv,2),-np.inf); np.minimum.at(fu,lv,uv); np.maximum.at(gu,lv,uv); seam=((gu-fu).max(1)>.004).astype(float)
for _ in range(7): seam=np.maximum(seam,np.maximum(np.bincount(ed[:,0],seam[ed[:,1]]*.86,nv),np.bincount(ed[:,1],seam[ed[:,0]]*.86,nv)).clip(0,1))
def soften(a,w,n):
    a=a.copy()
    for _ in range(n): a+=w[:,None]*.6*(smooth(a,1,1.)-a)
    return a
keep=np.clip(hv*3,0,1); co=soften(co,np.clip(seam,0,1)*(1-keep)*.9,14); co=soften(co,np.clip(tv*1.5,0,1),60)
me.vertices.foreach_set('co',co.ravel().astype(np.float32)); me.update()
bpy.ops.wm.save_as_mainfile(filepath=T+'sculpt.blend')
