"""Colour, roughness and metal from the baked maps; then the finished model and pictures of it."""
import bpy, numpy as np, math
R='/Users/nischal.hs/Desktop/work/pesu_zombie_game/'; T=R+'media/scratch/thinker/'; S=2048
L=lambda n:np.load(T+n+'.npy').astype(np.float32)
nrm,ao,geo,pos=L('b_nrm'),L('b_ao')[:,:,0],L('b_geo'),L('b_pos')
point=np.clip((geo[:,:,0]-.5)*9,-1,1); up=geo[:,:,1]; z=geo[:,:,2]; inside=(np.abs(pos).sum(2)>1e-4)
# noise in space, so that it runs over the seams of the map
rng=np.random.default_rng(4); V=rng.random((64,64,64),dtype=np.float32)
def vn(p,f):
    q=p*f; i=np.floor(q).astype(int); t=q-i; t=t*t*(3-2*t); i&=63; j=(i+1)&63; X,Y,Z=(i[...,k] for k in range(3)); x,y,w=(j[...,k] for k in range(3)); a,b,c=(t[...,k] for k in range(3))
    l=lambda u,v,s:u+(v-u)*s
    return l(l(l(V[X,Y,Z],V[x,Y,Z],a),l(V[X,y,Z],V[x,y,Z],a),b),l(l(V[X,Y,w],V[x,Y,w],a),l(V[X,y,w],V[x,y,w],a),b),c)
def fb(p,f,o=4): return sum(vn(p+7.3*k,f*2**k)*.5**k for k in range(o))/sum(.5**k for k in range(o))
n1=fb(pos,4); n2=fb(pos,19); st=pos.copy(); st[...,2]*=.12; n3=fb(st,16,3)   # big patches, grain, runs of rain
sm=lambda a,b,x:(lambda t:t*t*(3-2*t))(np.clip((x-a)/(b-a),0,1))
cav=np.clip(1-ao,0,1); rock=sm(.0,.0001,np.zeros_like(z))
green=np.clip(sm(.30,.85,cav)*.8+sm(.56,.74,n3)*sm(.1,.8,up)*.42+sm(.62,.78,n1)*.14-sm(.05,.5,point)*.7,0,1)*(.35+.65*sm(.35,.62,n2))
worn=np.clip(sm(.10,.7,point)*.55+sm(.7,1,up)*.06,0,1)*(1-green)
C=lambda h:np.array([((int(h[i:i+2],16)/255)+.055)**2.4/1.055**2.4 if int(h[i:i+2],16)>10 else int(h[i:i+2],16)/255/12.92 for i in (0,2,4)],np.float32)
base=C('2c2319')*(1-n1[...,None]*.6)+C('3b3022')*n1[...,None]*.6; base=base*(.72+.5*n2[...,None])
col=base*(1-green[...,None])+(C('47695b')*(.55+.6*n2[...,None]))*green[...,None]; col=col*(1-worn[...,None]*.75)+C('7a5c36')*worn[...,None]*.75
col*=(1-.45*sm(.3,.9,cav))[...,None]; rough=np.clip(.42+.34*green-.13*worn+.16*(n2-.5)+.12*(n1-.5),.24,.92); metal=np.clip(.92-.85*green,0,1)
def img(name,a,srgb):
    im=bpy.data.images.new(name,S,S); im.colorspace_settings.name='sRGB' if srgb else 'Non-Color'; 
    if srgb: a=np.where(a<=.0031308,a*12.92,1.055*np.clip(a,1e-6,None)**(1/2.4)-.055)
    im.pixels.foreach_set(np.concatenate([np.clip(a,0,1),np.ones((S,S,1),np.float32)],2).astype(np.float32).ravel()); im.pack(); return im
bpy.ops.wm.open_mainfile(filepath=T+'low.blend'); o=bpy.data.objects['thinker']; m=bpy.data.materials.new('thinker_bronze'); m.use_nodes=True; o.data.materials.clear(); o.data.materials.append(m); nt=m.node_tree; b=nt.nodes['Principled BSDF']
def t(im): x=nt.nodes.new('ShaderNodeTexImage'); x.image=im; return x
orm=np.stack([.35+.65*ao,rough,metal],2)
nt.links.new(t(img('col',col,True)).outputs[0],b.inputs['Base Color']); s=nt.nodes.new('ShaderNodeSeparateColor'); nt.links.new(t(img('orm',orm,False)).outputs[0],s.inputs[0]); nt.links.new(s.outputs[1],b.inputs['Roughness']); nt.links.new(s.outputs[2],b.inputs['Metallic'])
nm=nt.nodes.new('ShaderNodeNormalMap'); nt.links.new(t(img('nrm',nrm,False)).outputs[0],nm.inputs[1]); nt.links.new(nm.outputs[0],b.inputs['Normal'])
g=bpy.data.node_groups.new('glTF Material Output','ShaderNodeTree'); g.interface.new_socket('Occlusion',in_out='INPUT',socket_type='NodeSocketFloat'); gn=nt.nodes.new('ShaderNodeGroup'); gn.node_tree=g; nt.links.new(s.outputs[0],gn.inputs[0])
bpy.ops.wm.save_as_mainfile(filepath=T+'bronze.blend')
bpy.ops.object.select_all(action='DESELECT'); o.select_set(True); bpy.context.view_layer.objects.active=o
bpy.ops.export_scene.gltf(filepath=T+'thinker.glb',use_selection=True,export_image_format='WEBP',export_image_quality=84,export_yup=True,export_apply=True)
# pictures
sc=bpy.context.scene; sc.render.engine='CYCLES'; sc.cycles.samples=40; sc.cycles.use_denoising=True
p=bpy.context.preferences.addons['cycles'].preferences; p.compute_device_type='METAL'; p.get_devices(); [setattr(d,'use',True) for d in p.devices]; sc.cycles.device='GPU'
for x in [x for x in sc.objects if x.type in('LIGHT','CAMERA')]: bpy.data.objects.remove(x)
w=bpy.data.worlds.new('sky'); w.use_nodes=True; sc.world=w; bg=w.node_tree.nodes['Background']; sk=w.node_tree.nodes.new('ShaderNodeTexSky'); sk.sun_elevation=.75; sk.sun_rotation=3.6; w.node_tree.links.new(sk.outputs[0],bg.inputs[0]); bg.inputs[1].default_value=.13
bpy.ops.mesh.primitive_plane_add(size=30); gm=bpy.data.materials.new('g'); gm.use_nodes=True; gm.node_tree.nodes['Principled BSDF'].inputs[0].default_value=(.12,.14,.09,1); bpy.context.object.data.materials.append(gm)
cam=bpy.data.objects.new('c',bpy.data.cameras.new('c')); sc.collection.objects.link(cam); sc.camera=cam; sc.render.resolution_x=560; sc.render.resolution_y=640; sc.view_settings.view_transform='AgX'
from mathutils import Vector
for i,(a,d,h,f) in enumerate([(-60,3.3,1.0,48),(-15,3.3,1.0,48),(35,3.3,1.1,48),(-65,1.5,1.35,55),(140,3.3,1.2,48),(200,3.3,1.0,48)]):
    a=math.radians(a-60); tg=Vector((0,-.12,.62 if d>2 else 1.0)); cam.location=(math.cos(a)*d,math.sin(a)*d,h); cam.rotation_euler=(tg-cam.location).to_track_quat('-Z','Y').to_euler(); cam.data.lens=f; sc.render.filepath=T+f'z_{i}.png'; bpy.ops.render.render(write_still=True)
