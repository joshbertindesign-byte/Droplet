import sys,os;sys.path.insert(0,os.getcwd())
import bpy as B, math as M, numpy as np, sys, os,json
from mathutils import Vector
from math import sin,cos,pi
B.ops.wm.read_factory_settings(use_empty=True)
V=[];F=[];tags=[]
def part(points,faces,tag,loc=None,smooth=False):
 offset=len(V);V.extend([(x,-z,y) for x,y,z in points])
 for f in faces:
  F.append([i+offset for i in f]);tags.append((tag,[list((loc or points)[i]) for i in f],smooth))
def mark(j):
 groups.extend([j]*(len(V)-len(groups)))
from list import names
scene=B.context.scene
def stone(tag,x,y,z,w,h,d,outline=None,s=1,skew=0):
 if outline is None:outline=[(-.99,-.54),(-.72,-1),(.65,-.94),(1,-.6),(.92,.62),(.46,1),(-.62,.95),(-1,.47)]
 v=[];l=[];f=[];m=len(outline)
 for j,(depth,r) in enumerate([(-1,.78),(-.64,1),(.67,.98),(1,.8)]):
  for i,(u,b) in enumerate(outline):
   a=r*u;g=r*b
   v.append((x+s*w*(a+skew*g),y+h*g,z+d*depth));l.append((a,g,depth))
   if j:
    k=j*m+i;t=j*m+(i+1)%m;f.append([k-m,t-m,t,k])
 part(v,f+[list(range(m)),list(range(m*3,m*4))],tag,l)
def spike(x,y,z,w,h,lean,tag):
 v=[];f=[];l=[]
 for j,(r,t) in enumerate([(1,0),(.83,.67),(.05,1)]):
  for i in range(5):
   a=i*2*pi/5;v.append((x+t*lean+w*r*sin(a),y+t*h,z+w*r*cos(a)));l.append((r*sin(a),t,r*cos(a)))
   if j:
    k=j*5+i;p=j*5+(i+1)%5;f.append([k-5,p-5,p,k])
 part(v,f+[list(range(5)),list(range(10,15))],tag,l)
def leaf(x,y,z,dx,dy,dz,w):
 v=[];f=[];l=[]
 for j,(t,r) in enumerate([(0,.12),(.45,1),(.78,.67),(1,.02)]):
  for k in [-1,0,1]:
   i=len(v);v.append((x+t*dx+k*w*r,y+t*dy+sin(t*pi)*4-k*w*r*dx/dy,z+t*dz+(k==0)*2*r));l.append((k,t,0))
   if k!=-1 and j:f.append([i-4,i-1,i,i-3])
 part(v,f,'leaf',l)
for name in names:
 q=name=='quarry';groups=[];V.clear();F.clear();tags.clear()
 stone('face',0,106 if not q else 102,5,31 if not q else 27,19,22,[(-1,.7),(-.93,-.39),(-.57,-1),(.56,-1),(.97,-.44),(1,.77),(.44,1),(-.63,.94)])
 if not q:
  stone('cap',0,124,1,35,6,25,[(-1,-.35),(-.88,-.91),(.89,-1),(1,.26),(.48,1),(-.71,.9)])
  leaf(-9,128,1,-17,13,2,5);leaf(-10,127,0,5,20,-4,6);leaf(-10,128,1,-2,16,11,4)
  spike(8,128,1,6,12,5,'gem')
 else:
  stone('jaw',0,87,19,20,7,11)
  for s in [-1,1]:spike(s*16,116,-4,9,22,s*9,'gem')
 mark('Head')
 stone('core',0,66,0,38 if not q else 43,20,26,[(-1,.66),(-.7,-.56),(-.32,-1),(.32,-1),(.71,-.56),(1,.69),(.67,1),(-.6,1)])
 stone('belt',0,35,0,24 if not q else 32,9,18)
 for s in [-1,1]:
  if q:
   stone('pauldron',s*57,84,-2,23,26,25,[(-.94,-.53),(-.45,-1),(.72,-.86),(1,.36),(.66,1),(-.55,.68)],s,.21)
   stone('stratum',s*59,59,0,20,8,20,s=s,skew=.19)
   for i in range(2):spike(s*(52+12*i),100-i*3,-3,9,29-9*i,s*(7+9*i),'gem')
  else:
   stone('pauldron',s*53,75,-3,21,15,21,[(-1,.35),(-.84,-.73),(.64,-1),(1,-.3),(.8,.7),(-.1,.99)],s,.1)
   leaf(s*56,86,-3,14*s,12,-2,4);leaf(s*56,86,0,-5*s,14,5,4)
  stone('link',s*65,54,-6,10,10,12,s=s)
 mark('Body')
 for s,l in [(-1,'L'),(1,'R')]:
  x=s*(84 if q else 80)
  stone('cuff',x,46,13,24 if q else 21,10,21,s=s,skew=-.15)
  stone('fist',x,25,14,26 if q else 21,14,22,[(-.94,.92),(-1,-.55),(-.63,-1),(.91,-.89),(1,.69),(.41,1)],s,-.08)
  stone('thumb',x-s*(22 if q else 18),28,24,7,11,12,s=s,skew=.17)
  mark('Hand'+l)
  stone('foot',s*23,11,2,20,11,23,[(-.94,.64),(-1,-.54),(-.74,-1),(.82,-1),(1,.25),(.54,1)],s)
  mark('Foot'+l)
 me=B.data.meshes.new(name);me.from_pydata(V,[],F);me.update()
 ob=B.data.objects.new(name,me);scene.collection.objects.link(ob);B.context.view_layer.objects.active=ob;ob.select_set(True)
 for key in sorted(set(groups)):ob.vertex_groups.new(name=key).add([i for i,g in enumerate(groups) if g==key],1,"REPLACE")
 for poly,tag in zip(me.polygons,tags):poly.use_smooth=tag[2] and len(poly.vertices)==4
 B.ops.object.mode_set(mode='EDIT');B.ops.mesh.select_all(action='SELECT');B.ops.mesh.normals_make_consistent(inside=False)
 B.ops.uv.smart_project(angle_limit=.95,island_margin=.008,area_weight=.25,correct_aspect=True,scale_to_bounds=False)
 B.ops.uv.select_all(action="SELECT");B.ops.uv.seams_from_islands()
 # Preserve planar facet projections.
 B.ops.uv.average_islands_scale();B.ops.uv.pack_islands(margin=.008,rotate=True,shape_method="AABB")
 B.ops.object.mode_set(mode='OBJECT');me.calc_loop_triangles()
 uv=me.uv_layers.active.data
 records=[]
 for tri in me.loop_triangles:
  poly=me.polygons[tri.polygon_index];tag,coords,_=tags[poly.index]
  records.append([tag,[list(uv[i].uv) for i in tri.loops],[coords[F[poly.index].index(i)] for i in tri.vertices],list(poly.normal)])
 json.dump(records,open(name+'.json','w'));print(name,len(records))
 mat=B.data.materials.new(name);me.materials.append(mat);mat.use_nodes=True
 tex=mat.node_tree.nodes.new('ShaderNodeTexImage');mat.node_tree.nodes.active=tex
 tex.image=B.data.images.new(name+'AO',width=1024,height=1024)
 scene.render.engine='CYCLES';scene.cycles.samples=3;scene.render.bake.margin=4
 if 'bake' in sys.argv and ('quick' not in sys.argv or name=='grape'):
  B.ops.object.bake(type='AO');tex.image.filepath_raw=os.path.abspath(name+'-ao.png');tex.image.file_format='PNG';tex.image.save()
 ob.select_set(False);ob.hide_render=True
for ob in scene.objects:ob.hide_render=False
B.ops.wm.save_as_mainfile(filepath=os.path.abspath('forms.blend'))
