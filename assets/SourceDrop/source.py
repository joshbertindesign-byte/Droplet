import bpy as b,os
b.ops.wm.read_factory_settings(use_empty=True)
b.ops.import_scene.gltf(filepath=os.path.abspath('player.glb'),merge_vertices=True)
b.ops.file.pack_all()
b.ops.wm.save_as_mainfile(filepath=os.path.abspath('Player.blend'))
