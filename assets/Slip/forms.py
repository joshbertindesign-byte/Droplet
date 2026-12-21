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
def crate():
 shell([(0,20),(40,21)],4,'box',shape=lambda j,a,x,y,z:((1 if sin(a+.785)>0 else -1)*(20+j)+j*1.2,y,(1 if cos(a+.785)>0 else -1)*(20+j)),smooth=False)
def sack():
 def form(j,a,x,y,z):
  t=[.02,.05,.03,.08,.19,.12,.12,.015,.015,.01][j]
  w=1+t*cos(6*a+.12*y)+.033*sin(3*a+y*.14)
  return (x*w+[0,0,0,-.6,-1,-2,-2,-2.5,-3,-2][j],y+([0,.38,.84,.9,.7,.2,.4,1,1,0][j])*(sin(3*a)+.6*cos(6*a)),z*w*.88)
 shell([(0,9),(2,14),(9,16),(16,14.8),(21,10),(23,6),(25,6),(32,10),(31.4,7.9),(26,2)],10,'cloth',shape=form)
 shell([(21.6,6.5),(22.5,8.1),(24.3,8.3),(25.8,7)],8,'rope',center=(-2,0,0))
 shell([(-1,2),(1,3.4),(3,2)],7,'knot','z',(1,23,7))
 for j,(x,y,z) in enumerate([(5,16,13),(1,14,14)]):
  beam((1,24,8),(x,y,z),1.6,1.6,'cord',bevel=0)
  shell([(-2,1.9),(1,1.3),(2,.9)],6,'tail',center=(x,y,z))
def cannon():
 shell([(-30,5),(-27,10),(-20,13.7),(-11,15),(-4,14),(13,12),(34,10.8),(44,13),(49,15),(55,15),(56,14),(56,10.9),(54,10),(36,9),(26,7)],10,'gun','x')
 shell([(9,6),(13,8.5),(17,8.5),(18,7),(19,5)],8,'boss','z',(-10,-5,0))
 # Fixed wick and crossed spark
 part([(-18,10,0),(-21,18,0),(-25,16,0),(-22,9,0),(-25,21,0),(-34,21,0),(-34,18,0)],[[0,1,2,3],[1,4,2],[2,4,5,6]],'wick')
 for dx,dz in [(1,0),(0,1)]:
  part([(-33+dx*x,y,dz*x) for x,y in [(0,15),(4,18),(3,22),(0,24),(-4,21),(-3,17)]],[list(range(6))],'spark')
scene=B.context.scene
for fun in [crate,sack,cannon]:
 V.clear();F.clear();tags.clear();fun();name=fun.__name__
 me=B.data.meshes.new(name);me.from_pydata(V,[],F);me.update()
 ob=B.data.objects.new(name,me);scene.collection.objects.link(ob);B.context.view_layer.objects.active=ob;ob.select_set(True)
 for poly,tag in zip(me.polygons,tags):poly.use_smooth=tag[2] and len(poly.vertices)==4
 B.ops.object.mode_set(mode='EDIT');B.ops.mesh.select_all(action='SELECT');B.ops.mesh.normals_make_consistent(inside=False)
 B.ops.uv.smart_project(angle_limit=.91,island_margin=.008,area_weight=.25,correct_aspect=True,scale_to_bounds=False)
 B.ops.uv.select_all(action="SELECT");B.ops.uv.seams_from_islands();B.ops.uv.unwrap(method="CONFORMAL",margin=.006);B.ops.uv.average_islands_scale();B.ops.uv.pack_islands(margin=.006,rotate=True)
 B.ops.object.mode_set(mode='OBJECT');me.calc_loop_triangles()
 uv=me.uv_layers.active.data
 records=[]
 for tri in me.loop_triangles:
  poly=me.polygons[tri.polygon_index];tag,coords,_=tags[poly.index]
  records.append([tag,[list(uv[i].uv) for i in tri.loops],[coords[F[poly.index].index(i)] for i in tri.vertices],list(poly.normal)])
 json.dump(records,open(name+'.json','w'));print(name,len(records))
 mat=B.data.materials.new(name);me.materials.append(mat);mat.use_nodes=True
 tex=mat.node_tree.nodes.new('ShaderNodeTexImage');mat.node_tree.nodes.active=tex
 tex.image=B.data.images.new(name+'AO',width=512,height=512)
 scene.render.engine='CYCLES';scene.cycles.samples=5;scene.render.bake.margin=4
 if 'bake' in sys.argv:
  B.ops.object.bake(type='AO');tex.image.filepath_raw=os.path.abspath(name+'-ao.png');tex.image.file_format='PNG';tex.image.save()
 ob.select_set(False);ob.hide_render=True
for ob in scene.objects:ob.hide_render=False
B.ops.wm.save_as_mainfile(filepath=os.path.abspath('forms.blend'))
