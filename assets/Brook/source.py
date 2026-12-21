import bpy as b,os
b.ops.wm.read_factory_settings(use_empty=True)
for i,n in enumerate(['bench','door','tower','fountain']):
 b.ops.import_scene.gltf(filepath=os.path.abspath(n+'.glb'),merge_vertices=True)
 for o in b.context.selected_objects:o.location.x=165*(i-1.5)
b.ops.file.pack_all()
b.ops.wm.save_as_mainfile(filepath=os.path.abspath('Brook.blend'))
