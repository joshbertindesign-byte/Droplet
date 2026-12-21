import bpy as B, math as M, numpy as np, sys, os,json
from mathutils import Vector
from math import sin,cos,pi
B.ops.wm.read_factory_settings(use_empty=True)
V=[];F=[];tags=[]
def part(points,faces,tag,loc=None,smooth=False):
 offset=len(V);V.extend([(x,-z,y) for x,y,z in points])
 for f in faces:
  F.append([i+offset for i in f]);tags.append((tag,[list((loc or points)[i]) for i in f],smooth))
def beam(a,b,w,d,tag,front=(0,0,1),bevel=.64):
 a,b=Vector(a),Vector(b);u=(b-a).normalized();v=Vector(front).cross(u).normalized();n=u.cross(v)
 h=w/2;k=d/2;c=min(h*.6,k*.6,bevel)
 ring=[(-h+c,-k),(h-c,-k),(h,-k+c),(h,k-c),(h-c,k),(-h+c,k),(-h,k-c),(-h,-k+c)] if c else [(-h,-k),(h,-k),(h,k),(-h,k)]
 P=[];L=[];f=[];N=len(ring)
 for j,origin in enumerate([a,b]):
  for x,y in ring:
   P.append(origin+x*v+y*n);L.append([j*(b-a).length,x,y])
 for i in range(N):
  t=(i+1)%N;f.append([i,t,N+t,N+i])
 part(P,f+[list(range(N)),list(range(N,2*N))],tag,L)
def shell(rows,n,tag,axis='y',center=(0,0,0),shape=None,smooth=True):
 p=[];f=[];l=[]
 for j,row in enumerate(rows):
  y,r=row[:2]
  for i in range(n):
   a=2*pi*i/n
   x,z=r*sin(a),r*cos(a)
   q=shape(j,a,x,y,z) if shape else (x,y,z)
   l.append(q)
   if axis=='x':q=(q[1],-q[0],q[2])
   if axis=='z':q=(q[0],-q[2],q[1])
   p.append([k+m for k,m in zip(center,q)])
   if j:
    s=j*n+i;t=j*n+(i+1)%n;f.append([s-n,t-n,t,s])
 part(p,f+[list(range(n)),list(range(len(p)-n,len(p)))],tag,l,smooth)
def mark(j):
 groups.extend([j]*(len(V)-len(groups)))
def hull(tag,c,rows,N=8,axis='y'):
 shell([(p[0],p[1]) for p in rows],N,tag,center=c,axis=axis,shape=lambda j,a,x,y,z:(x+rows[j][3],y,z*rows[j][2]/rows[j][1]+rows[j][4]))
scene=B.context.scene
for name in ['boss']:
 groups=[]
 hull('head',(0,0,0),[(-12,3,3,0,0),(-8,10,7,0,0),(-3,13,10,0,0),(4,12,10,0,0),(9,9,7,0,0),(12,4,4,0,0)],12)
 for s in [-1,1]:
  hull('ear',(s*7,6,0),[(0,5,3,0,0),(6,5,3,s*3,-1),(12,3,2,s*6,-2),(18,.3,.3,s*6,0)],8)
  hull('ruff',(s*6,-7,0),[(-9,.3,.3,s*5,-4),(-4,4,4,s*3,0),(2,7,6,s*2,0),(6,.3,.4,s*9,1)],7)
  shell([(-3,.15),(1,1.25)],5,'fang',center=(s*3,-3,9))
 hull('crest',(0,9,4),[(0,1,1,0,2),(5,4,2,0,0),(11,.2,.2,0,-1)],6)
 mark('Body')
 for s,l in [(-1,'L'),(1,'R')]:
  P=[];faces=[];U=[]
  rows=[(6,4,-6),(10,9,-10),(13,15,-7),(16,20,-8),(18,23,-19),(20,25,-11),(23,26,-8),(26,26,-9),(29,25,-15),(31,23,-6),(34,21,-2),(37,18,-3),(40,14,-6),(41,11,1),(42,8,5)]
  for i,(a,hi,lo) in enumerate(rows):
   u=i/14
   for j in range(6):
    v=[0,.14,.4,.68,.88,1][j];k=len(P)
    P.append((s*(a+(1-v)*3*sin(pi*u)),lo+(hi-lo)*v,4*sin(u*5)-4*u-6*(1-v)+2*sin(pi*v)*abs(sin(i*pi/4))))
    U.append((i,v,0))
    if i*j:faces.append([k-7,k-1,k,k-6])
  part(P,faces,'silk',U,True)
  hull('hook',(s*25,24,-2),[(0,3,2,0,2),(3,2,1,s*1,2),(6,.15,.2,s*4,2)],5)
  mark('Wing'+l)
 me=B.data.meshes.new(name);me.from_pydata(V,[],F);me.update()
 ob=B.data.objects.new(name,me);scene.collection.objects.link(ob);B.context.view_layer.objects.active=ob;ob.select_set(True)
 for key in sorted(set(groups)):ob.vertex_groups.new(name=key).add([i for i,g in enumerate(groups) if g==key],1,"REPLACE")
 for poly,tag in zip(me.polygons,tags):poly.use_smooth=tag[2] and len(poly.vertices)==4
 B.ops.object.mode_set(mode='EDIT');B.ops.mesh.select_all(action='SELECT');B.ops.mesh.normals_make_consistent(inside=False)
 B.ops.uv.smart_project(angle_limit=.54 if name=='grape' else .91,island_margin=.008,area_weight=.25,correct_aspect=True,scale_to_bounds=False)
 B.ops.uv.select_all(action="SELECT");B.ops.uv.seams_from_islands()
 if name!='grape':B.ops.uv.unwrap(method="CONFORMAL",margin=.006)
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
 tex.image=B.data.images.new(name+'AO',width=256,height=256)
 scene.render.engine='CYCLES';scene.cycles.samples=3;scene.render.bake.margin=4
 if 'bake' in sys.argv and ('quick' not in sys.argv or name=='grape'):
  B.ops.object.bake(type='AO');tex.image.filepath_raw=os.path.abspath(name+'-ao.png');tex.image.file_format='PNG';tex.image.save()
 ob.select_set(False);ob.hide_render=True
for ob in scene.objects:ob.hide_render=False
B.ops.wm.save_as_mainfile(filepath=os.path.abspath('forms.blend'))
