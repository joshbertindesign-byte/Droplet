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
def solid(out,d,tag,bevel=.87):
 N=len(out);f=[];p=[]
 cx=sum(x for x,y in out)/N;cy=sum(y for x,y in out)/N
 for s,z in ([(1,-d),(1,d)] if bevel==1 else [(bevel,-d),(1,-.62*d),(1,.62*d),(bevel,d)]):
  p.extend([(cx+s*(x-cx),cy+s*(y-cy),z) for x,y in out])
 for j in range(len(p)//N-1):
  for i in range(N):
   a=j*N+i;b=j*N+(i+1)%N;f.append([a,b,b+N,a+N])
 part(p,f+[list(range(N)),list(range(len(p)-N,len(p)))],tag)
def key(k):
 N=8 if k==1 else 12;p=[];f=[]
 for s,z in [(0,-2),(1,-2),(1,2),(0,2)]:
  for i in range(N):
   a=2*pi*i/N
   R=[7.7/max(abs(cos(a)),abs(sin(a))),10.2/(abs(cos(a))+abs(sin(a))),8.7][k]
   if k==0:R=min(9.55,R)
   r=R if s else 3.55
   p.append((-8+cos(a)*r,sin(a)*r,z))
 for j in range(4):
  for i in range(N):
   a=j*N+i;b=j*N+(i+1)%N;f.append([a,b,(b+N)%(4*N),(a+N)%(4*N)])
 part(p,f,'key'+str(k))
 solid([(-2,2.3),(17,2.3),(17,-7),(14,-7),(14,-3),(11,-3),(11,-6),(8,-6),(8,-2),(-2,-2)],1.8,'key'+str(k),1)
def key0():key(0)
def key1():key(1)
def key2():key(2)
def attachment():
 shell([(-3,7),(0,10),(2,9),(3,6),(5,4)],12,'brooch','z',(0,10,0),smooth=False)
def hat():
 shell([(0,10),(2,15),(4,14),(5,10),(10,9),(17,6),(21,4),(22,.8)],10,'hat',shape=lambda j,a,x,y,z:(x+max(0,y-10)**2*.053,y+sin(a*2+.5)*(1 if j<4 else .45),z*.88))
def equipment():
 solid([(-8,1),(-10,5),(-8,12),(-11,16),(-9,22),(-4,23),(0,18),(4,23),(9,22),(11,16),(8,12),(10,5),(8,1),(2,0),(0,3),(-2,0)],5,'coat')
def heart():
 solid([(0,-16),(-13,-2),(-15,6),(-12,13),(-6,15),(0,10),(6,15),(12,13),(15,6),(13,-2)],7,'heart',.69)
def crystal():
 shell([(-19,.45),(-10,11),(8,12),(18,1)],6,'echo',smooth=False)
def feather():
 p=[];f=[]
 for i,(x,y,w) in enumerate([(-10,-20,.6),(-6,-12,1),(-4,-10,5),(-3,-6,7),(-1,-5,5),(0,-3,8),(2,5,9),(3,7,8),(4,8,6),(5,10,8),(8,16,5),(12,21,.4)]):
  for j in [-1,0,1]:p.append((x+j*w,y-j*w*.46,3*sin(i*.44)-abs(j)*w*.36))
  if i:
   for j in [0,1]:
    a=3*i+j;f.append([a-3,a-2,a+1,a])
 part(p,f,'feather')
def hive():
 shell([(0,27),(4,33),(16,33),(30,30),(43,25),(53,18),(60,10),(62,4)],12,'hive',shape=lambda j,a,x,y,z:(x+y*y*.001,y,z*.83))
 for i in [-1,1]:
  part([(2,58,0),(i*10,66,3),(i*19,68,0),(i*10,60,-4),(i*9,62,1)],[[0,1,4],[1,2,4],[2,3,4],[3,0,4]],'leaf')
def stone(h,x,z,r,s,tag):
 rows=[(0,r),(.64*h,.92*r),(.78*h,.88*r),(h,.4)] if tag!='stone' else [(0,r),(.22*h,.8*r),(.3*h,.61*r),(.68*h,.4*r),(h,.55)]
 shell(rows,5,tag,center=(x,0,z),shape=lambda j,a,X,Y,Z:(X+abs(Y)*s+(sin(j*1.7+x)*r*.14 if j and tag=="stone" else 0),Y+(sin(a+1)*r*.29 if j in [1,2] else 0),Z),smooth=False)
def cryst():
 for h,x,z,r,s in [(47,0,-3,11,.04),(30,11,1,9,.46),(27,-12,1,9,-.54),(20,-3,9,7,-.12),(14,14,9,6,.26)]:
  stone(h,x,z,r,s,'amethyst' if x in [-12,11] else 'ice')
def rockgroup(sign):
 for h,x,z,r,s in [(78,1,-3,16,.095),(39,28,1,13,.21),(62,-22,-3,15,-.08),(24,-10,12,11,-.19),(34,14,12,12,.085)]:
  stone(sign*h,x,z,r,s,'stone')
def stal():rockgroup(-1)
def stalagmite():rockgroup(1)
scene=B.context.scene
for fun in [key0,key1,key2,attachment,hat,equipment,crystal,heart,feather,hive,cryst,stal,stalagmite]:
 V.clear();F.clear();tags.clear();fun();name=fun.__name__
 me=B.data.meshes.new(name);me.from_pydata(V,[],F);me.update()
 ob=B.data.objects.new(name,me);scene.collection.objects.link(ob);B.context.view_layer.objects.active=ob;ob.select_set(True)
 for poly,tag in zip(me.polygons,tags):poly.use_smooth=tag[2] and len(poly.vertices)==4
 B.ops.object.mode_set(mode='EDIT');B.ops.mesh.select_all(action='SELECT');B.ops.mesh.normals_make_consistent(inside=False)
 B.ops.uv.smart_project(angle_limit=.91,island_margin=.008,area_weight=.25,correct_aspect=True,scale_to_bounds=False)
 B.ops.uv.select_all(action="SELECT");B.ops.uv.seams_from_islands();B.ops.uv.unwrap(method="CONFORMAL",margin=.006);B.ops.uv.average_islands_scale();B.ops.uv.pack_islands(margin=.008,rotate=True,shape_method="CONVEX")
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
 scene.render.engine='CYCLES';scene.cycles.samples=3;scene.render.bake.margin=4
 if "bake" in sys.argv and ("quick" not in sys.argv or name in ["key0","key1","key2","hive","stal","stalagmite"]):
  B.ops.object.bake(type='AO');tex.image.filepath_raw=os.path.abspath(name+'-ao.png');tex.image.file_format='PNG';tex.image.save()
 ob.select_set(False);ob.hide_render=True
for ob in scene.objects:ob.hide_render=False
B.ops.wm.save_as_mainfile(filepath=os.path.abspath('forms.blend'))
