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
def skull(large):
 shell([(0,9),(3,12),(8,13),(10,17),(16,19),(24,18.8),(30,15),(34,9),(35,3)],16,'royal' if large else 'bone',shape=lambda j,a,x,y,z:(x,y,z*.89+max(0,10-y)*.65))
 if large:
  for s in [-1,1]:
   hull('horn',(s*15,20,-1),[(0,5,5,0,0),(4,6,6,s*5,0),(11,4,4,s*9,0),(18,2,2,s*10,0),(23,.2,.2,s*8,0)],7)
  shell([(27,17),(30,17),(32,16)],12,'crown',shape=lambda j,a,x,y,z:(x,y+(j==2)*(4+4*cos(a*6)),z*.95))
 mark('Hop')
 for a in [0,pi*.5]:
  P=[];f=[];uv=[]
  for j,(w,h,c) in enumerate([(4,-2,0),(7,3,1),(5,9,0),(2.6,13,-3),(.15,16,-8)]):
   for k in [-1,0,1]:
    i=len(P);P.append((c+cos(a)*w*k,h+34,-1.7+sin(a)*w*k-1.3*(k==0)));uv.append((k,h,0))
    if j and k>-1:f.append([i-4,i-1,i,i-3])
  part(P,f,'fire' if large else 'foam',uv,True)
 mark('WispBase')
def knight():
 shell([(26,15),(29,17),(40,17),(43,18),(46,16),(51,11),(54,4)],14,'helm')
 mark('Helm')
 hull('cloth',(0,52,0),[(0,3,3,0,0),(9,5,4,-2,-4),(14,4,7,-5,-9),(16,.2,2,-9,-18)],6)
 mark('Plume')
 shell([(9,12),(12,12),(22,10),(26,13),(29,10)],10,'vest')
 mark('Body')
 P=[];f=[]
 for j in range(4):
  for k in range(7):
   i=len(P);P.append(((k-3)*(5-j*1.04),6+j*6+abs(k-3)*.9,-25+5*j+2*cos(k*3)+abs(k-3)))
   if j*k:f.append([i-8,i-1,i,i-7])
 part(P,f,'cloth');mark('Cape')
 for s,l in [(-1,'L'),(1,'R')]:
  shell([(-7,3),(-3,5),(4,5),(8,3)],7,'glove',center=(s*13,18,1));mark('Hand'+l)
  shell([(0,5),(3,6),(8,5),(11,4)],7,'boot',center=(s*6,0,2),shape=lambda j,a,x,y,z:(x,y,z*1.24));mark('Boot'+l)
def kite():
 rows=[(-33,.3),(-22,7),(-5,14),(13,18),(23,17),(29,12),(33,4)]
 P=[];f=[];uv=[]
 for j,(y,r) in enumerate(rows):
  for k,(x,z) in enumerate([(-1,-3),(-1,0),(-.83,1),(0,3),(.83,1),(1,0),(1,-3),(0,-1)]):
   i=len(P);P.append((x*r,y,z));uv.append((x,y,z))
   if j:
    l=j*8+(k+1)%8;f.append([i-8,l-8,l,i])
 part(P,f+[list(range(8)),list(range(48,56))],'kite',uv)
 for s in [-1,1]:beam((s*6,-7,-4),(s*6,7,-4),3,4,'leather',bevel=0)
 mark('shield')
from list import names
scene=B.context.scene
for name in names:
 groups=[];V.clear();F.clear();tags.clear()
 if name in ['zombie','big']:skull(name=='big')
 elif name=='shieldbearer':knight()
 elif name=='shield':kite()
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
