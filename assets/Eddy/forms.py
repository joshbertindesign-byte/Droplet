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
def sphere(tag,n=10,m=7):
 shell([(19*sin(pi*(i/m-.5)),max(.36,19*cos(pi*(i/m-.5)))) for i in range(m+1)],n,tag)
def ball():sphere('ball')
def hot():sphere('hot')
def shadow():sphere('shadow')
def grape():sphere('grape',7,5)
def spiked():
 sphere('spiked')
 for i in range(8):
  a=i*pi/4
  P=[(cos(a)*r-sin(a)*u,sin(a)*r+cos(a)*u,z) for u,z,r in [(-4,-4,17),(4,-4,17),(4,4,17),(-4,4,17),(0,0,28)]]
  part(P,[[0,1,2,3],[0,1,4],[1,2,4],[2,3,4],[3,0,4]],'tooth')
def boulder():
 def shape(j,a,x,y,z):
  k=1+.09*sin(a*3+j)
  return (x*k+sin(j*3)*1.2,y+sin(a*2+j)*1.9*(0<j<5),z*k)
 shell([(-19,6),(-14,13),(-6,18),(7,18),(15,13),(19,6)],8,'basalt',shape=shape,smooth=False)
def token():
 shell([(-6,7),(-3,17),(1,19),(4,16),(5,9),(8,6)],4,'sigil',axis='z',shape=lambda j,a,x,y,z:(x*.83,y,z),smooth=False)
def corpse():
 def shape(j,a,x,y,z):
  w=1+.04*sin(3*a+j*.45)
  return (x*w+[0,0,0,0,0,-1,-7,-15,-23][j],y,z*w*.8)
 shell([(0,16),(3,24),(10,26),(22,24),(29,20),(34,13),(39,8),(40,5),(37,1)],12,'husk',shape=shape)
 for i in [-1,1]:
  shell([(-5,2),(-1,6),(3,5),(5,2)],7,'hand',center=(i*25,5,6))
def drop(i):
 shell([(0,2),(1.4,4.6),(5,6),(8,5.6),(12,3.1),(16,.34)],8,'drop'+str(i),shape=lambda j,a,x,y,z:(x-max(0,y-10)**2*.06,y,z))
def pickup0():drop(0)
def pickup1():drop(1)
def pickup2():drop(2)
scene=B.context.scene
for fun in [ball,hot,shadow,spiked,grape,boulder,token,corpse,pickup0,pickup1,pickup2]:
 V.clear();F.clear();tags.clear();fun();name=fun.__name__
 me=B.data.meshes.new(name);me.from_pydata(V,[],F);me.update()
 ob=B.data.objects.new(name,me);scene.collection.objects.link(ob);B.context.view_layer.objects.active=ob;ob.select_set(True)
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
