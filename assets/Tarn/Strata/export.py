import bpy as b,os
import json,struct,math
from mathutils import Vector,Quaternion
S=b.context.scene;S.render.fps=100;S.frame_start=0
obs=list(S.objects)
for obj in obs:
 n=obj.name;obj.select_set(True);b.context.view_layer.objects.active=obj
 mat=obj.data.materials[0];mat.use_backface_culling=False;nodes=mat.node_tree.nodes;bs=nodes.get('Principled BSDF');tex=nodes.get('Image Texture')
 if os.path.exists(n+'.png'):
  tex.image=b.data.images.load(os.path.abspath(n+'.png'));tex.image.pack();mat.node_tree.links.new(tex.outputs[0],bs.inputs[0])
 bs.inputs['Roughness'].default_value=.72
 b.ops.object.select_all(action='DESELECT')
 raw=open('rigs/'+n+'.glb','rb').read();end=20+int.from_bytes(raw[12:16],'little');d=json.loads(raw[20:end])
 def vals(i):
  a=d['accessors'][i];v=d['bufferViews'][a['bufferView']];w={'SCALAR':1,'VEC3':3,'VEC4':4}[a['type']]
  return [struct.unpack_from('<'+'f'*w,raw,end+8+v.get('byteOffset',0)+a.get('byteOffset',0)+j*v.get('byteStride',w*4)) for j in range(a['count'])]
 bones={};by={}
 for i,node in enumerate(d['nodes']):
  if 'mesh' in node:continue
  k=node['name'];o=b.data.objects.new(n+'_'+k,None);S.collection.objects.link(o);bones[i]=by[k]=o
  x,y,z=node.get('translation',[0]*3)
  if n=='bee' and k.startswith('Wing'):x,y,z=(-5 if k=='WingL' else 5),10,-4
  o.location=(x,-z,y);o.rotation_mode='QUATERNION';o.select_set(True)
 for i,o in bones.items():
  for j in d['nodes'][i].get('children',[]):
   if j in bones:bones[j].parent=o
 b.context.view_layer.update()
 for g in obj.vertex_groups:
  m=obj.copy();m.data=obj.data.copy();S.collection.objects.link(m);m.name=n+'_'+g.name+'_paint';m.parent=by[g.name]
  import bmesh
  bm=bmesh.new();bm.from_mesh(m.data);bm.verts.ensure_lookup_table()
  bmesh.ops.delete(bm,geom=[bm.verts[v.index] for v in obj.data.vertices if v.groups[0].group!=g.index],context='VERTS')
  bm.to_mesh(m.data);bm.free();m.data.transform(m.parent.matrix_world.inverted());m.select_set(True)
 obj.hide_set(True);obj.hide_render=True
 for clip in d.get('animations',[]):
  label=clip['name'];used=set()
  for ch in clip['channels']:
   i=ch['target']['node'];o=bones[i];sam=clip['samplers'][ch['sampler']];path=ch['target']['path']
   if i not in used:
    o.animation_data_create().action=b.data.actions.new(n+'_'+o.name+'_'+label);used.add(i)
   for (t,),v in zip(vals(sam['input']),vals(sam['output'])):
    x,y,z=v[:3];prop={'translation':'location','rotation':'rotation_quaternion','scale':'scale'}[path]
    value=(x,-z,y) if path=='translation' else (x,z,y) if path=='scale' else (v[3],x,-z,y)
    if n=='bee' and o.name.startswith('golem_Wing') and path=='rotation':
     value=Quaternion((0,1,0),(1 if o.name.endswith('R') else -1)*(.16+.74*math.sin(2*math.pi*t/vals(sam['input'])[-1][0])*(.09 if label=='Still' else 1)))
    setattr(o,prop,value);o.keyframe_insert(data_path=prop,frame=round(t*100))
  for i in used:
   ad=bones[i].animation_data;tr=ad.nla_tracks.new();tr.name=label;tr.strips.new(label,0,ad.action);tr.mute=True;ad.action=None
 for i,o in bones.items():
  x,y,z=d["nodes"][i].get("translation",[0,0,0]);o.location=(x,-z,y)
  o.rotation_quaternion=(1,0,0,0);o.scale=(1,1,1)
  o.select_set(True)
 S.frame_set(0)
 b.ops.export_scene.gltf(filepath=os.path.abspath(n+'.glb'),use_selection=True,export_format='GLB',export_animation_mode='NLA_TRACKS',export_frame_range=False)
 for o in b.context.selected_objects:o.hide_set(True)
for o in S.objects:
 if o.name.startswith("golem_"):o.hide_set(False)
b.ops.wm.save_as_mainfile(filepath=os.path.abspath('Strata.blend'))
