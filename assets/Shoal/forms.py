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
def brute():
 hull('chest',(0,18,0),[(-11,6,5,0,0),(-8,11,9,0,0),(2,14,12,0,1),(12,17,11,0,0),(18,12,8,0,0)],10)
 shell([(12,15),(14,17),(18,14)],10,'scarf',center=(0,18,0),shape=lambda j,a,x,y,z:(x,y+1.6*sin(a),z*.77))
 mark('Body')
 hull('snout',(0,40,1),[(-12,7,6,0,-3),(-7,14,11,0,-4),(2,15,12,0,-4),(8,13,10,0,-4),(13,12,5,0,-1),(22,12,6,0,-2),(27,9,4,0,-2)],10,'z')
 for s in [-1,1]:
  shell([(0,5),(5,4),(10,.3)],5,'fin',center=(s*9,47,-4),shape=lambda j,a,x,y,z:(x+s*y*.34,y,z-y*.6))
 mark('Head')
 hull('jaw',(0,44,7),[(-6,11,4,0,8),(6,12,4,0,9),(16,11,3,0,9),(20,8,2,0,8)],8,'z')
 for s in [-1,1]:
  shell([(0,2.3),(6,.24)],5,'ivory',center=(s*9,36,21))
 mark('Jaw')
 hull('tail',(0,17,-6),[(-34,.5,.6,0,-4),(-27,4,4,0,2),(-17,7,6,0,4),(0,10,10,0,0)],8,'z')
 for i in range(3):shell([(0,4),(6,.2)],4,'fin',center=(0,20-i,-14-i*7))
 mark('Tail')
 for s,l in [(-1,'L'),(1,'R')]:
  hull('arm',(s*15,33,0),[(-15,5,5,s*5,1),(-6,8,8,s*5,0),(2,8,7,s*3,0),(6,4,4,0,0)])
  mark('Shoulder'+l)
  hull('fist',(s*15,18.5,0),[(-10,5,6,s*5,6),(-6,9,9,s*5,5),(1,9,8,s*5,3),(5,7,7,s*5,1)])
  mark('Hand'+l)
  hull('boot',(s*8,16,0),[(-16,8,10,0,4),(-12,9,12,0,4),(-8,7,7,0,0),(0,8,8,0,0),(5,5,5,0,0)])
  mark('Leg'+l)
def bee():
 hull('honey',(0,0,0),[(-24,.4,.4,0,2),(-18,7,7,0,2),(-13,12,11,0,1),(-4,15,14,0,0),(5,14,14,0,-1),(13,11,11,0,-1),(17,6,6,0,-1),(18,1,1,0,-1)],12,'z')
 for s in [-1,1]:
  shell([(0,1),(6,.88),(8,2),(10,1)],5,'feel',center=(s*5,11,7),shape=lambda j,a,x,y,z:(x+s*y*.52,y,z+y*.3))
  for k in range(2):shell([(-6,1),(-4,2.7),(2,2)],6,'foot',center=(s*8,-10,6-10*k))
 mark('Body')
 for s,l in [(-1,'L'),(1,'R')]:
  hull('glass',(s*5,10,-4),[(0,.8,.7,0,0),(7,2,6,s*6,-3),(15,2,8,s*11,-8),(21,1.5,6,s*13,-12),(24,.6,2,s*13,-14)],6)
  mark('Wing'+l)
def fly(n):
 w,h,L,H={'bat':(10,10,23,13),'swift':(9,8,29,8),'brood':(12,13,22,17)}[n]
 hull(n,(0,0,0),[(-h-2,2,2,0,-3),(-h*.65,w*.76,6,0,-1),(0,w,8,0,0),(h*.6,w*.9,7,0,0),(h,w*.4,3,0,-1)],10)
 for s,l in [(-1,'L'),(1,'R')]:
  hull(n+'ear',(s*w*.56,h*.58,0),[(0,4,3,0,0),(5,4,2,s*2,-1),(11,.35,.4,s*(9 if n=='swift' else 4),-3)],6)
 mark('Body')
 for s,l in [(-1,'L'),(1,'R')]:
  P=[];F=[];U=[]
  for i in range(13):
   t=i/12;top=4+H*sin(t*2.32)+2*t;low=-6-4*t+6*abs(sin(t*pi*3))**.75+(10*t if n=='swift' else -3 if n=='brood' else 0)
   low+=(top-low-.4)*max(0,(t-.68)/.32)**2
   for j in range(4):
    v=j/3;k=len(P);P.append((s*(6+L*t+3*t**6*v),low+(top-low)*v,3*sin(t*4)-4*t+2*sin(v*pi)*abs(sin(t*pi*3))))
    U.append((t,v,0))
    if i*j:F.append([k-5,k-1,k,k-4])
  part(P,F,n+'wing',U,True);mark('Wing'+l)
scene=B.context.scene
for name in ['brute','bee','bat','swift','brood']:
 groups=[];V.clear();F.clear();tags.clear()
 if name in ['bee','brute']:globals()[name]()
 else:fly(name)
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
