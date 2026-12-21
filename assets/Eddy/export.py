import bpy as b,os
for obj in b.context.scene.objects:
 n=obj.name;obj.select_set(True);b.context.view_layer.objects.active=obj
 mat=obj.data.materials[0];mat.use_backface_culling=False;nodes=mat.node_tree.nodes;bs=nodes.get('Principled BSDF');tex=nodes.get('Image Texture')
 if os.path.exists(n+'.png'):
  tex.image=b.data.images.load(os.path.abspath(n+'.png'));tex.image.pack();mat.node_tree.links.new(tex.outputs[0],bs.inputs[0])
 bs.inputs['Roughness'].default_value=.72
 if n=='corpse':
  scene=b.context.scene;scene.render.fps=50;scene.frame_start=0;scene.frame_end=29
  anim=obj.animation_data_create()
  for label,keys in [('Defeat',[(0,1,0),(6,.64,.08),(13,1.04,-.045),(20,.82,.02),(29,.88,0)]),('Held',[(0,1,0),(6,1.04,.06),(17,.96,-.06),(23,1,0)]),('Thrown',[(0,1,0),(7,.94,.19),(14,1,0),(21,1.06,-.19),(28,1,0)])]:
   anim.action=b.data.actions.new(label)
   for f,h,a in keys:
    obj.scale=(h**-.43,h**-.35,h);obj.rotation_euler=(0,a,0)
    for path in ('scale','rotation_euler'):obj.keyframe_insert(data_path=path,frame=f)
   track=anim.nla_tracks.new();track.name=label;track.strips.new(label,0,anim.action);anim.action=None;track.mute=True
  obj.scale=(1,1,1);obj.rotation_euler=(0,0,0)
 b.ops.export_scene.gltf(filepath=os.path.abspath(n+'.glb'),use_selection=True,export_format='GLB',export_texcoords=True,export_yup=True,export_animation_mode='ACTIONS',export_frame_range=False)
 obj.select_set(False)
for o in b.context.scene.objects:
 o.hide_set(o.name!="corpse")
b.ops.wm.save_as_mainfile(filepath=os.path.abspath('Eddy.blend'))
