import io
from scipy.ndimage import map_coordinates,distance_transform_edt
import numpy as np,struct,json
from pathlib import Path
from PIL import Image
from numpy import sin,cos,pi,abs,exp,hypot as H,maximum as mx,minimum as mn
from scipy.interpolate import PchipInterpolator
def view(raw):
 buf.extend(bytes(-len(buf)%4));views.append(dict(buffer=0,byteOffset=len(buf),byteLength=len(raw)));buf.extend(raw);return len(views)-1
def add(ar,typ,integer=False):
 a=np.array(ar,dtype='<u2' if integer else '<f4')
 obj=dict(bufferView=view(a.tobytes()),componentType=5123 if integer else 5126,count=len(a),type=typ)
 if typ not in ['MAT4']:obj.update(min=a.reshape(len(a),-1).min(0).tolist(),max=a.reshape(len(a),-1).max(0).tolist())
 acc.append(obj);return len(acc)-1
src=Path('../Estuary/Estuary_LOD0.glb').read_bytes()
l=struct.unpack_from('<I',src,12)[0];d=json.loads(src[20:20+l]);bin=src[28+l:]
def data(i):
 v=d['bufferViews'][i];a=v.get('byteOffset',0);return bin[a:a+v['byteLength']]
def read(name):
 m=next(n['mesh'] for n in d['nodes'] if n['name']==name)
 p=d['meshes'][m]['primitives'][0]
 def get(k):
  a=d['accessors'][p['attributes'][k]]
  return np.frombuffer(data(a['bufferView']),'<f').reshape(-1,3,int(a['type'][-1]))
 im=d['textures'][d['materials'][p['material']]['pbrMetallicRoughness']['baseColorTexture']['index']]['source']
 return get('POSITION'),get('NORMAL'),get('TEXCOORD_0'),Image.open(io.BytesIO(data(d['images'][im]['bufferView']))).convert('RGBA')
 return len(acc)-1
def unwrap(P,N):
 groups={}
 for i,(p,n) in enumerate(zip(P,N)):
  k=np.argmax(abs(n[0]));q=n[0]*np.sign(n[0,k])
  groups.setdefault((*q.round(4),round(float(q@p[0]),3)),[]).append(i)
 parts=[]
 for g in groups.values():
  q=np.delete(P[g],np.argmax(abs(N[g[0],0])),axis=2).astype(float)
  q-=q.min((0,1));size=q.max((0,1))
  if size[0]>size[1]:size=size[::-1];q=q[:,:,::-1]
  parts.append((g,q,size))
 uv=np.zeros((*P.shape[:2],2))
 scale=6
 while True:
  x=y=h=0
  for g,q,size in sorted(parts,key=lambda r:-r[2][1]):
   w,j=mx(4,np.ceil(size*scale)).astype(int)+10
   if x+w>1024:x=0;y+=h;h=0
   uv[g]=q/mx(.00001,size)*[w-10,j-10]+[x+5,y+5];x+=w;h=max(h,j)
  if y+h<=1024:break
  scale*=.95
 print('density',scale)
 m=np.full((1024,1024),-1);W=np.zeros((*m.shape,3),np.float32)
 for i,u in enumerate(uv):
  a,b=u.min(0).astype(int);c,e=np.ceil(u.max(0)).astype(int)
  Y,X=np.mgrid[b:e,a:c];r=np.stack([X+.5,Y+.5,0*X+1],-1)@np.linalg.inv(np.c_[u,np.ones(3)])
  ok=r.min(2)>=-1e-6;m[b:e,a:c][ok]=i;W[b:e,a:c][ok]=r[ok]
 mask=m>=0;I=m[mask];w=W[mask][:,None,:]
 return uv/1024,mask,I,lambda v:(w@v[I])[:,0,:].T
def save(name):
 global buf,views,acc
 buf=bytearray();views=[];acc=[]
 im=Image.fromarray(out);im.save(name+'.png')
 v=view(Path(name+'.png').read_bytes())
 attrs={k:add(a.reshape(-1,a.shape[-1]),'VEC'+str(a.shape[-1])) for k,a in zip(['POSITION','NORMAL','TEXCOORD_0'],[P,N,uv])}
 doc=dict(asset=dict(version='2.0'),scene=0,scenes=[dict(nodes=[0])],nodes=[dict(name=name,mesh=0)],meshes=[dict(primitives=[dict(attributes=attrs,material=0)])],materials=[dict(name=name+' paint',doubleSided=True,alphaMode='MASK' if cards.any() else 'OPAQUE',alphaCutoff=.4 if cards.any() else .5,pbrMetallicRoughness=dict(baseColorTexture=dict(index=0),metallicFactor=0,roughnessFactor=.84))],textures=[dict(source=0)],images=[dict(bufferView=v,mimeType='image/png')],accessors=acc,bufferViews=views,buffers=[dict(byteLength=len(buf))])
 if not cards.any():del doc['materials'][0]['alphaCutoff']
 js=json.dumps(doc).encode();js+=b' '*(-len(js)%4)
 Path(name+'.glb').write_bytes(struct.pack('<4sIII4s',b'glTF',2,28+len(js)+len(buf),len(js),b'JSON')+js+struct.pack('<I4s',len(buf),b'BIN')+buf)
def rgb(h):return np.array(list(bytes.fromhex(h)))
def paint(m,h,f=1):
 if np.isscalar(f):C[m]=rgb(h)*f
 else:C[m]=rgb(h)*f[m,None]
def band(m,t,r,h):paint(m&(abs(t)<r),h)
def stud(m,u,v,r):
 t=H(u,v)
 for a,b,h in [(0,1.2,'352034'),(.09,1,'a45221'),(.23,.81,'ffbc38'),(.41,.46,'ffed90')]:
  paint(m&(H(u+a*r*.45,v-a*r)<r*b),h)
def wood(m,u,v,w):
 a=u+.25*sin(v*.32+u*.27)+.12*sin(v+u)
 j=(u+w*.5)%w-w*.5
 g=sin(a*2.3+sin(a*.54)+.3*sin(v*.36))+sin(a*6+v*.2)*.4
 paint(m,'c56a32',1+.11*g+.12*sin(a*.57)+.09*sin(v*.18+a*.3))
 paint(m&(g<-.95),'874027')
 paint(m&(g>1.12),'fca94a')
 paint(m&(abs(j)>w*.5-.68),'57293a')
 paint(m&(j<.99-w*.5)&(j>.5-w*.5),'ffce69')
def gold(m,t,w):
 paint(m&(abs(t)<w+.6),'522939')
 paint(m&(abs(t)<w),'b55a20')
 paint(m&(abs(t-.16*w)<w*.73),'ffb424')
 paint(m&(abs(t-.49*w)<w*.22),'fff19b')
for name in ['bench','door','tower','fountain']:
 P,N,U,im=read(name)
 if name=="fountain":
  P=P.copy();N=N.copy();p=P[244:];top=p[:,:,1]>55;p[:,:,0][top]*=.78;p[:,:,2][top]=21;p[:,:,1][top]=59.7
  n=np.cross(p[:,1]-p[:,0],p[:,2]-p[:,0]);N[244:]=(n/np.linalg.norm(n,axis=1,keepdims=True))[:,None,:]
 uv,mask,i,interp=unwrap(P,N)
 x,y,z=interp(P);u,v=interp(U);nx,ny,nz=abs(N[i,0].T)
 orig=np.array(im)[(v*im.height).astype(int),(u*im.width).astype(int)]
 C=orig[:,:3].astype(float);cards=i<0
 noise=sin(x*1.2+y*2+z*.56)*sin(x*.53+y*.34-z*1.45)+.52*sin(3*x+4*y+2*z)
 if name=='bench':
  wood((i<72),np.where((i<48),x+np.sign(x)*.1*y+z*.91,np.where(ny>.6,z,y)),x+np.where(i<48,y,z),13)
  m=((i>=12)&(i<24))|((i>=36)&(i<48))|((i>=72)&(i<96))
  paint(m,'205066',1+.21*sin(x*1.5+z*.8+y*.18))
  for k in (5,26):
   gold(m,y-k,1.05);stud(m,abs(x)-32,y-k,2.2)
  paint((i<72)&(y<2),'503349')
  m=(i>=96)&(i<268);t=x+.42*y+.68*z
  paint(m,'36345a',1+.18*sin(t*.43)+.08*sin(t*1.6))
  paint(m&(y>55),'446088',1+.21*sin(.7*t)+.13*sin(t*1.6))
  paint(m&((y>63.7)|((i>=230)&(y>59))|((y>36)&(y<39))),'91c6db',1+.07*sin(t*.36)+.04*sin(t*2.5))
  paint(m&(y>64)&((t%31<2)|(t%31>30)),'d9fcfc')
  gold(m,y-34,1.05);gold(m,y-56.4,.68)
  for s in [-1,1]:
   stud(m,x+4+13*s,y-60,1.65)
   for k in range(3):
    band(m&(abs(y-46)<2-k*.6),x+6-s*(5+2*k+.4*abs(y-46)),.58,'ffaf31')
  m=(i>=268)&(i<280);a=(x-33)*.961-(y-60)*.276;b=(x-33)*.276+(y-60)*.961
  wood(m,a,b,7);paint(m&(b<-18),'892937',1+.22*sin(b*2+a*.7));gold(m,b+18,1);gold(m,b+30,1)
  m=(i>=280)&(i<292);paint(m,'324869',1+.28*sin(a+b*.41))
  paint(m&(abs(a)>8),'a5cadd');band(m,b-4,.55,'b5edfa')
  paint(i>=292,'ad501d');gold(i>=292,np.where(i>=304,y-46,b),4.7);stud(i>=292,a,b,2.5)
  paint((i>=304)&(abs(x+6)+abs(y-46)<2),'fffac3')
 if name=='door':
  paint(i<69,'25213f',.73+.003*y)
  paint((i<60)&(nz<.9),'273555',.88+.16*cos(y*.4))
  m=(i>=69)&(i<333)
  from scipy.spatial import ConvexHull
  for k in range(6):
   start=69+k*44;g=(i>=start)&(i<start+44)
   p=P[start:start+12:2,:,:2].reshape(-1,2);h=ConvexHull(p)
   a,b=p.mean(0);s=x-a;t=y-b
   e=np.full_like(x,90)
   for l,r,j in h.equations:e=mn(e,-(x*l+y*r+j))
   w=t+.35*s+z*.26+noise*.28
   paint(g,['465177','546589','536e8c','475379','51698b','56728d'][k],1+.009*t+.05*sin(w*.7)+.07*sin(w*.24+s*.38)+.02*noise)
   paint(g&(e<1.2)&(z>11),'334262')
   paint(g&(e<1.8+noise*.36)&(z>12)&(t-s*.42>0),'a3c6c3')
   paint(g&(abs(z+13)<1.25),'32425b')
   paint(g&(abs(z-10)<1.2)&(e<0),'7796af')
   for j in range(9):
    dx=s-11*sin(j*87+k);dy=t-12*cos(j*53+k)
    paint(g&(abs(dx)+abs(dy+dx*.46)*2<.9+j%3*.58),'394768')
    paint(g&(abs(dx)+abs(dy+dx*.46+.8)*3<.9+j%3*.58),'89aabe')
   if k%3==1:
    r=abs(s)+abs(t)*.7
    band(g,r-7,1.95,'30354e');band(g,r-7,.85,'efb355');stud(g,s,t,2.35)
   a1=abs(x)+z*.3
   fringe=t-(6+k%3)+2.6*sin(a1*.51+k)+2*sin(a1*1.12)+1.7*cos(z*.88)+noise
   moss=g&((abs(x)>abs(a)-6) if k%3!=2 else (abs(x)>abs(a)+3))
   for r,col in [(-1.3,'254553'),(.2,'31815d'),(2.8,'7fb837'),(5.2,'d3e949')]:paint(moss&(fringe>r),col)
   for j in range(4):
    dx=s-6*sin(j*19+k)-np.sign(a)*6;dy=t-10+3*cos(j*22+k)
    paint(moss&(H(dx,dy)<1.38+.45*sin(5*np.arctan2(dx,dy))),'fff5bc')
    paint(moss&(H(dx,dy)<.62),'ff9631')
  m=(i>=333)&(u>.4998)&(u<.5002)&(v<.02)
  paint(m,'a95029',1+.14*sin(z*.55+x*.23)+.12*cos(y*.4))
  gold(m,z-13,2);gold(m,z+10,1.3)
 if name=='tower':
  cards=((i>=140)&(i<142))|(i>=282)
  m=i<128
  wood(m,abs(x)+y*.19+z,y,11)
  paint(m&(y<16),'235277',.9+.2*sin(x*.56+z*.25))
  for h in [15,66,74]:gold(m,y-h,2)
  paint(m&(abs(y-70)<3),'893733')
  m=(i>=128)&(i<140);a=np.where(nz>.5,x,z)
  wood(m,np.where(ny>.5,x,y-95),np.where(ny>.5,z,a),11.5)
  for h in [81,109]:
   band(m,y-h,4,'3c2534');band(m,y-h,2.8,'7d3431');band(m,y-h-1.6,.65,'ffbd59')
  for s in [-1,1]:
   r=a*s
   band(m,r-31,4,'253853');band(m,r-31,2.65,'38607b')
   for h in [82,108]:stud(m,r-31,y-h,2.4)
   band(m&(r<28),y-84-r*.78,3.5,'6a2f25')
   band(m&(r<28),y-85-r*.78,1.8,'ef983a')
  wood((i>=128)&(i<140)&(ny>.5),x,z,13)
  m=(i>=142)&(i<166)
  wood(m,x+z,y,15)
  for h in [116,136]:gold(m,y-h,1.65)
  stud(m,np.where(x<0,x+18,x-32),y-126,3)
  m=(i>=166)&(i<282);ang=np.arctan2(x-.68,z/.92)
  paint(m,'183853')
  for j in [0,1]:
   a=(ang*6/pi+j*.5+.5)%1-.5;t=y-141-j*13-abs(a)**2*19
   g=m&(t>-.5)
   paint(g,'10738a',1+.19*cos(ang*6)+.28*sin(a*5)+.08*sin(t*.7))
   paint(g&(t<2.4),'69eed5');paint(g&(t<.68),'153a63')
   paint(g&(abs(a)>.45),'164666')
   paint(g&(abs(a)<.035),'64d8ba')
   paint(g&(abs((t*.17-abs(a)*4)%1-.5)<.07)&(t>3),'32b1ab')
  paint(m&(y>172),'a85121',1+.32*cos(ang*3))
  gold(m,y-175,2);gold(m,y-183,3);gold(m,y-190,2.5)
 if name=='fountain':
  cards=i>=240;m=~cards
  a=np.arctan2(x,z/.83);r=H(x,z/.83)
  paint(m,'154779',1+.15*sin(12*a)+.12*cos(24*a+y*.2)+.1*sin(y*1.7))
  for h in [6,12,27,31,35,48,58]:
   gold(m,y-h,1.32)
  for h,w,n in [(19,7,8),(54,3.8,12)]:
   u=(a*n/(2*pi)+.5)%1-.5;t=(y-h)/w
   g=m&(abs(t)<1)
   leaf=abs(u)*3.35+abs(t+.13)*.85
   paint(g&(leaf<1),'ffcf61')
   paint(g&(leaf<.82),'0d778e')
   paint(g&(leaf<.55),'47e2d4')
   paint(g&(leaf<.24),'f9ffdd')
   band(g&(abs(u)>.24),t-.25*cos(u*12),.16,'79d7da')
  for lo,hi,R in [(130,140,50),(230,240,31)]:
   g=(i>=lo)&(i<hi)
   t=r/R+.027*sin(x*.52+sin(z*.83))+.018*sin(z*.72+x*.27)
   paint(g,'119dc5',1+.18*sin(t*17)+.09*cos(a*7+r*.7))
   paint(g&(t<.84),'35dcdf',1+.06*sin(t*28))
   paint(g&((abs(t-.74)<.022)|(abs(t-.46)<.024)),'cbffeb')
   paint(g&(sin(x*1.24+z*.72)*cos(z*.82-x*.25)>.9),'ffffff')
 if name=='tower':
  # Trim the old backdrop from the ladder and lantern planes.
  orig[(i>=140)&(i<142)&(y<78)&(abs(x-1)>9.8),3]=0
  orig[(i>=282)&(x<46)&(y<126),3]=0
 if name=='fountain':
  # The two overflows follow their existing inclined planes.
  g=i>=244;cards=cards&~g
  h=(y-32)/27.7;dx=abs(x)-25.2+6.6*h
  r=abs(dx)+.48*sin(y*.6)-1*h**9
  paint(g,'116689');paint(g&(r<3.85),'28b9ce');paint(g&(r<2.4),'71f1ee')
  paint(g&((abs(dx+1.1+.58*sin(y*.47))<.58)|(h>.97)|(h<.08)),'ddffed')
  dry=g&(r>4.5+2.2*(1-h)**9)
  # Enamel badge in the middle of the bowl
  g=(i>=58)&(i<82)&(z>0)
  t=y-19;dd=H(x,mn(t+1,0))+mx(t+1,0)*.69
  for edge,col in [(7.2,'173456'),(6.3,'ae5220'),(5.7,'ffbd2c'),(4.7,'fff191'),(4.1,'0d5b86'),(3.4,'12c2df')]:paint(g&(dd<edge),col)
  paint(g&(H(x+1.4,t)<.94),'eaffff')
 C*=1+.032*noise[:,None]+.014*np.random.default_rng(3).normal(size=(len(i),1))
 C[cards]=orig[cards,:3]
 out=np.zeros((1024,1024,4),np.uint8);out[mask]=np.c_[C.clip(0,255),np.where(cards,orig[:,3],255)]
 if name=="fountain":out[mask,3]=np.where(dry,0,out[mask,3])
 out=out[tuple(distance_transform_edt(~mask,return_indices=True,return_distances=False))]
 save(name)
