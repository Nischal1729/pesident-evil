"""The finished statue with a light version for the distance, as one GLB."""
import bpy
T='/Users/nischal.hs/Desktop/work/pesu_zombie_game/media/scratch/thinker/'
bpy.ops.wm.open_mainfile(filepath=T+'bronze.blend'); o=bpy.data.objects['thinker']
for x in list(bpy.data.objects):
    if x is not o: bpy.data.objects.remove(x)
f=o.copy(); f.data=o.data.copy(); f.name='thinker_far'; bpy.context.scene.collection.objects.link(f)
bpy.ops.object.select_all(action='DESELECT'); f.select_set(True); bpy.context.view_layer.objects.active=f
m=f.modifiers.new('d','DECIMATE'); m.ratio=.17; bpy.ops.object.modifier_apply(modifier='d'); print('far',len(f.data.polygons))
o.select_set(True); print('size',[round(v,2) for v in o.dimensions],'low',round(min((o.matrix_world@v.co).z for v in o.data.vertices),3))
bpy.ops.export_scene.gltf(filepath=T+'raw.glb',use_selection=True,export_image_format='AUTO',export_yup=True,export_apply=True)
