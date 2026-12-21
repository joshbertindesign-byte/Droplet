import bpy as b,os,json
b.ops.wm.read_factory_settings(use_empty=True)
b.ops.import_scene.gltf(filepath=os.path.abspath('Bramble.glb'),merge_vertices=False)
keys=list(json.load(open('counts.json')))
for lod in range(3):
 c=b.data.collections.new('Detail '+str(lod))
 b.context.scene.collection.children.link(c)
 for i,key in enumerate(keys):
  o=b.data.objects[key+'_L'+str(lod)]
  assert len(o.data.polygons)==json.load(open('counts.json'))[key][lod]
  for prev in list(o.users_collection):prev.objects.unlink(o)
  c.objects.link(o)
  o.location=(i%4*660,0,-(i//4)*710)
  if key=='root':o.location.x+=310
  if key=='trailingVine':o.location.x+=665
  o['layout_only']=True
 c.hide_viewport=c.hide_render=lod!=0
b.ops.file.pack_all()
assert len(b.data.objects)==36 and all(i.packed_file for i in b.data.images)
b.ops.wm.save_as_mainfile(filepath=os.path.abspath('Bramble.blend'))
