import bpy as b,os
b.ops.wm.read_factory_settings(use_empty=True)
for r,c in enumerate(('pirate','bee','lucha')):
 for j in range(5):
  key=c+str(j+1)
  b.ops.import_scene.gltf(filepath=os.path.abspath(key+'.glb'),merge_vertices=False)
  for o in b.context.selected_objects:
   o.location=(4*(j-2),0,3*(1-r))
   o['mount']='Body + Crest' if c=='lucha' else 'HatMount'
   o['tier']=j+1
b.ops.file.pack_all()
assert len(b.data.objects)==15 and all(i.packed_file for i in b.data.images)
b.ops.wm.save_as_mainfile(filepath=os.path.abspath('Regalia.blend'))
