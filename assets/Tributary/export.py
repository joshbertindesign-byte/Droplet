import bpy as b,os
for obj in b.context.scene.objects:
 n=obj.name;obj.select_set(True);b.context.view_layer.objects.active=obj
 mat=obj.data.materials[0];mat.use_backface_culling=False;nodes=mat.node_tree.nodes;bs=nodes.get('Principled BSDF');tex=nodes.get('Image Texture')
 if os.path.exists(n+'.png'):
  tex.image=b.data.images.load(os.path.abspath(n+'.png'));tex.image.pack();mat.node_tree.links.new(tex.outputs[0],bs.inputs[0])
 bs.inputs['Roughness'].default_value=.72
 b.ops.export_scene.gltf(filepath=os.path.abspath(n+'.glb'),use_selection=True,export_format='GLB',export_texcoords=True,export_yup=True)
 obj.select_set(False)
for o in b.context.scene.objects:
 o.hide_set(o.name!="hive")
b.ops.wm.save_as_mainfile(filepath=os.path.abspath('Tributary.blend'))
