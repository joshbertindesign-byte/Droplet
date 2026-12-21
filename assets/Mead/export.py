"""Mead · export.py — puts the paint on the model and writes hive.glb and Apiary.blend.

    blender -b forms.blend -P export.py
"""
import bpy, os

HERE = os.path.dirname(os.path.abspath(bpy.data.filepath))
for ob in bpy.context.scene.objects:
    name = ob.name
    ob.select_set(True)
    bpy.context.view_layer.objects.active = ob
    mat = ob.data.materials[0]
    nodes = mat.node_tree.nodes
    tex, bsdf = nodes['Paint'], nodes['Principled BSDF']
    tex.image = bpy.data.images.load(os.path.join(HERE, name + '.png'))
    tex.image.pack()
    mat.node_tree.links.new(tex.outputs['Color'], bsdf.inputs['Base Color'])
    bpy.ops.export_scene.gltf(filepath=os.path.join(HERE, name + '.glb'), use_selection=True, export_format='GLB',
                              export_texcoords=True, export_normals=True, export_yup=True)
    ob.select_set(False)
bpy.ops.wm.save_as_mainfile(filepath=os.path.join(HERE, 'Apiary.blend'))
