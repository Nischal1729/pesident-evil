"""Light mesh with the detail of the heavy one in maps; bronze: dark where hands and rain do not reach, green in the hollows, warm on the ridges."""
import bpy, numpy as np, time
R='/Users/nischal.hs/Desktop/work/pesu_zombie_game/'; T=R+'media/scratch/thinker/'; S=2048
bpy.ops.wm.open_mainfile(filepath=T+'one.blend'); hi=bpy.data.objects['high']; C=bpy.context; t0=time.time()
lo=hi.copy(); lo.data=hi.data.copy(); lo.name='thinker'; C.scene.collection.objects.link(lo)
bpy.ops.object.select_all(action='DESELECT'); lo.select_set(True); C.view_layer.objects.active=lo; hi.select_set(False)
m=lo.modifiers.new('d','DECIMATE'); m.ratio=15000/max(1,len(lo.data.polygons)*2)*1.0; bpy.ops.object.modifier_apply(modifier='d')
bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT'); bpy.ops.uv.smart_project(angle_limit=1.25,island_margin=.004,area_weight=.3); bpy.ops.object.mode_set(mode='OBJECT'); bpy.ops.object.shade_smooth()
print('low tris',sum(len(p.vertices)-2 for p in lo.data.polygons),'t',round(time.time()-t0))
sc=C.scene; sc.render.engine='CYCLES'; sc.cycles.samples=24; sc.cycles.use_denoising=False
try:
    p=C.preferences.addons['cycles'].preferences; p.compute_device_type='METAL'; p.get_devices(); [setattr(d,'use',True) for d in p.devices]; sc.cycles.device='GPU'
except Exception as e: print('cpu',e)
mat=bpy.data.materials.new('bronze'); mat.use_nodes=True; nt=mat.node_tree; lo.data.materials.clear(); lo.data.materials.append(mat); tx=nt.nodes.new('ShaderNodeTexImage'); nt.nodes.active=tx
def bake(kind,name,**k):
    im=bpy.data.images.new(name,S,S,float_buffer=True,is_data=True); tx.image=im
    bpy.ops.object.select_all(action='DESELECT'); hi.select_set(True); lo.select_set(True); C.view_layer.objects.active=lo
    bpy.ops.object.bake(type=kind,use_selected_to_active=True,cage_extrusion=.012,max_ray_distance=.03,margin=12,**k)
    a=np.empty(S*S*4,np.float32); im.pixels.foreach_get(a); np.save(T+name+'.npy',a.reshape(S,S,4)[:,:,:3].astype(np.float16)); print(name,round(time.time()-t0))
hm=bpy.data.materials.new('h'); hm.use_nodes=True; hi.data.materials.clear(); hi.data.materials.append(hm); n=hm.node_tree
bake('NORMAL','b_nrm',normal_space='TANGENT')
sc.world=sc.world or bpy.data.worlds.new('w'); sc.world.light_settings.distance=.5
bake('AO','b_ao')
# position, direction, and how far a place bulges or sinks: as light given off
def emit(build,name):
    for x in list(n.nodes): n.nodes.remove(x)
    o=n.nodes.new('ShaderNodeOutputMaterial'); e=n.nodes.new('ShaderNodeEmission'); n.links.new(e.outputs[0],o.inputs[0]); build(e); sc.cycles.samples=8; bake('EMIT',name)
def g_(e):
    g=n.nodes.new('ShaderNodeNewGeometry'); c=n.nodes.new('ShaderNodeCombineXYZ'); s=n.nodes.new('ShaderNodeSeparateXYZ'); q=n.nodes.new('ShaderNodeSeparateXYZ')
    n.links.new(g.outputs['Pointiness'],c.inputs[0]); n.links.new(g.outputs['Normal'],s.inputs[0]); n.links.new(s.outputs[2],c.inputs[1]); n.links.new(g.outputs['Position'],q.inputs[0]); n.links.new(q.outputs[2],c.inputs[2]); n.links.new(c.outputs[0],e.inputs[0])
emit(g_,'b_geo')
emit(lambda e:n.links.new(n.nodes.new('ShaderNodeNewGeometry').outputs['Position'],e.inputs[0]),'b_pos')
bpy.ops.object.select_all(action='DESELECT'); bpy.data.objects.remove(hi); bpy.ops.wm.save_as_mainfile(filepath=T+'low.blend'); print('done',round(time.time()-t0))
