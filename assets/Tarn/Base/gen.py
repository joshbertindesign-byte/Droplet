import numpy as np,struct,json,copy,io
from PIL import Image
from pathlib import Path
def load(k):
 b=Path('../../droplet-motion/Rigs/'+k+'.glb').read_bytes();e=20+int.from_bytes(b[12:16],'little');return json.loads(b[20:e]),b[e+8:]
from scipy.interpolate import PchipInterpolator
from math import pi
def unit(v):return v/np.maximum(1e-12,np.linalg.norm(v,axis=-1,keepdims=True))
# Radius, elevation, lateral sweep, roll
profile=np.array([[.001,0,0,0],[.31,0,0,0],[.51,.046,0,0],[.71,.15,0,0],[.895,.34,0,0],[1.015,.6,0,0],[1.044,.84,0,0],[1.006,1.1,0,0],[.921,1.34,0,0],[.815,1.54,0,0],[.683,1.73,0,0],[.565,1.92,-.04,7],[.455,2.11,-.13,19],[.358,2.29,-.27,36],[.265,2.43,-.45,50],[.175,2.54,-.65,65],[.094,2.605,-.84,76],[.047,2.632,-.956,82],[.001,2.644,-1.018,87]])
cap=profile.copy();cap[11:]=[[.57,1.825,0,0],[.442,1.877,0,0],[.32,1.90,0,0],[.24,1.91,0,0],[.16,1.916,0,0],[.10,1.919,0,0],[.047,1.92,0,0],[.001,1.92,0,0]]
V=[];D=[];N=[];DN=[];UV=[];J=[];W=[];F=[]
def smooth(u):
 u=np.clip(u,0,1);return u*u*(3-2*u)
def loft(side=0):
 n=48 if not side else 24
 m=36 if not side else 14
 t,u=np.mgrid[0:1:complex(m+1),0:1:complex(n+1)]
 a=(u-.5)*2*pi
 def shape(p):
  if side:
   b=(t-.5)*(pi-.002)
   return np.stack([1.27*side+.23*np.cos(b)*np.sin(a),.65+.222*np.sin(b),.22+.233*np.cos(b)*np.cos(a)],-1)
  r,y,x,k=PchipInterpolator(np.arange(19),p)(18*t).transpose(2,0,1);k=np.radians(k)
  return np.stack([x+r*np.sin(a)*np.cos(k),y+r*np.sin(a)*np.sin(k),r*np.cos(a)*.972],-1)
 def norm(v):
  h=np.roll(v[:,:-1],-1,1)-np.roll(v[:,:-1],1,1)
  return unit(np.cross(np.concatenate([h,h[:,:1]],1),np.gradient(v,axis=0)))
 v=shape(profile);w=shape(cap);off=len(V)
 for L,b in [(V,v),(D,w-v),(N,norm(v)),(DN,norm(w)-norm(v))]:L.extend(b.reshape(-1,3))
 UV.extend(np.stack([u*.998+.001, (.994-t*.148) if side else (.837-t*.83)],-1).reshape(-1,2))
 for i in range(m+1):
  h=v[i,n//2,1];b=smooth((h-1.1)/.72);c=smooth((h-1.98)/.54)
  for j in range(n+1):
   J.append([4 if side==1 else 5,0,0,0] if side else [1,2,3,0]);W.append([1,0,0,0] if side else [1-b,b-c,c,0])
   k=off+i*(n+1)+j
   if i*j:F.extend([k-n-2,k-n-1,k,k-n-2,k,k-1])
 for i in range(1,n-1):
  k=off+m*(n+1);F.extend([off,off+i+1,off+i,k,k+i,k+i+1])
loft();loft(1);loft(-1)
def paint():
 y,x=np.mgrid[0:1024,0:1024]/1024
 t=np.clip((.837-y)/.83,0,1)
 h=PchipInterpolator(np.arange(19),profile[:,1])(18*t)
 a=(x-.5)*2*pi;X=abs(a)
 def col(c):return np.array(list(bytes.fromhex(c))) if isinstance(c,str) else c
 def mix(c,d,f):return col(c)+(col(d)-col(c))*np.clip(f,0,1)[...,None]
 def g(x):return np.exp(-x*x)
 c=mix('243dd0','09c6fa',h*.87);c=mix(c,'72fff2',(h-1.18)*.86)
 r=h-.39-.072*np.sin(3*a+.3)-.05*np.sin(5*a)
 c=mix(c,'4338bd',.71*smooth(-r*100))
 c=mix(c,'56e3ff',.95*g((r+.065+.078*np.sin(a*4))/.019))
 c=mix(c,'affffa',.38*g((r-.05)/.04)*g((X-1.6)/.65))
 def oval(x,y,w,l,ang=0):
  A=a-x;B=h-y
  return np.hypot((A*np.cos(ang)+B*np.sin(ang))/w,(B*np.cos(ang)-A*np.sin(ang))/l)
 def dab(d,color,opacity=1):
  nonlocal c
  c=mix(c,color,opacity*smooth((1.03-d)*20))
 for s in [-1,1]:
  dab(oval(.385*s,1.08,.121,.209),'080c20')
  dab(oval(.66*s,.805,.155,.078),'ff829b',.93)
  for j in [-1,1]:dab(oval(.66*s+.043*j,.817,.014,.032,-.36),'ffddd2')
  for j in range(3):dab(oval(s*(1.02+j*.19),.74+.07*np.sin(j*3),.029+.008*j,.034+.008*j),'adffff',.58)
 mouth=np.maximum(abs(a)/.222,abs(h-.709-.067*(a/.22)**2)/(.102*np.sqrt(np.maximum(.001,1-(a/.226)**2))))
 dab(np.maximum(mouth,(h-.795-.019*(a/.2)**2)*50+1),'171436')
 dab(np.maximum(oval(0,.639,.094,.035),mouth+.11),'ff6687')
 dab(np.maximum(oval(0,.775,.168,.026),mouth+.11),'fffdf3')
 for i in range(-3,3):dab(oval(-.95+.046*i,1.50+.037*i,.09,.093),'f0ffff',.92)
 dab(oval(-1.22,1.28,.045,.064),'ffffff')
 dab(oval(.65,2.25,.16,.195,-.58),'edffff',.88)
 dab(oval(-2.27,1.4,.13,.25,.31),'cbffff',.72)
 f=(.994-y)/.148
 hand=mix('244dc9','16cbff',f*1.45);hand=mix(hand,'8affff',(f-.49)*1.87)
 hand=mix(hand,'ffffff',smooth((.34-np.hypot(a+.54,(f-.7)*4))*15))
 c=np.where((y>.842)[...,None],hand,c)
 Image.fromarray(np.clip(c,0,255).astype('uint8')).save('Lagoon.png')
paint()
d,b=load('lucha')
nodes=[copy.deepcopy(d['nodes'][i]) for i in d['skins'][0]['joints']]
nodes[0]['children']=[1];nodes[1]['children']=[2,4,5,6,8];nodes[2]['children']=[3,7]
nodes.extend([dict(name='KeyringSocket',translation=[-.88,.59,.6]),dict(name='HatMount',translation=[0,.41,0]),dict(name='BackSocket',translation=[0,.84,-1.02]),dict(name='Droplet',mesh=0,skin=0,weights=[0])])
buf=bytearray();views=[];acc=[];animations=[]
def view(raw):
 buf.extend(bytes(-len(buf)%4));views.append(dict(buffer=0,byteOffset=len(buf),byteLength=len(raw)));buf.extend(raw);return len(views)-1
def add(ar,typ,integer=False):
 a=np.array(ar,dtype='<u2' if integer else '<f4')
 obj=dict(bufferView=view(a.tobytes()),componentType=5123 if integer else 5126,count=len(a),type=typ)
 if typ not in ['MAT4']:obj.update(min=a.reshape(len(a),-1).min(0).tolist(),max=a.reshape(len(a),-1).max(0).tolist())
 acc.append(obj);return len(acc)-1
def get(i):
 a=d['accessors'][i];v=d['bufferViews'][a['bufferView']];offset=v.get('byteOffset',0)+a.get('byteOffset',0)
 return np.frombuffer(b,'<f4',count=a['count']*dict(SCALAR=1,VEC4=4,VEC3=3,MAT4=16)[a['type']],offset=offset).reshape(a['count'],-1)
skin=dict(name='PlayerRig',joints=list(range(6)),skeleton=0,inverseBindMatrices=add(get(d['skins'][0]['inverseBindMatrices']),'MAT4'))
J=np.where(np.array(W)>0,J,0)
primitive=dict(attributes=dict(POSITION=add(V,'VEC3'),NORMAL=add(N,'VEC3'),TEXCOORD_0=add(UV,'VEC2'),JOINTS_0=add(J,'VEC4',True),WEIGHTS_0=add(W,'VEC4')),indices=add(F,'SCALAR',True),material=0,targets=[dict(POSITION=add(D,'VEC3'),NORMAL=add(DN,'VEC3'))])
for i in range(1,9):views[i]["target"]=34963 if i==6 else 34962
info=json.load(open('../../droplet-motion/motions.json'));clips={}
for k in ['lucha','pirate','beekeeper']:
 d,b=load(k);cache={}
 for a in d['animations']:
  old=a['name'];name='BeeRecall' if k=='beekeeper' and old=='Recall' else old
  if name in clips:continue
  clips[name]=info[k]['clips'][old]
  a['name']=name
  for c in a['channels']:
   c['target']['node']=d['skins'][0]['joints'].index(c['target']['node'])
  for s in a['samplers']:
   for field in ['input','output']:
    i=s[field]
    if i not in cache:cache[i]=add(get(i),d['accessors'][i]['type'])
    s[field]=cache[i]
  animations.append(a)
Path('motions.json').write_text(json.dumps(dict(player=dict(file='player.glb',clips=clips)),indent=2))
image=view(Path('Lagoon.png').read_bytes());buf.extend(bytes(-len(buf)%4))
gl=dict(asset=dict(version='2.0'),scene=0,scenes=[dict(nodes=[0,9])],nodes=nodes,skins=[skin],animations=animations,accessors=acc,bufferViews=views,buffers=[dict(byteLength=len(buf))],meshes=[dict(name='PlayerSkin',weights=[0],extras=dict(targetNames=['SpikeCovered']),primitives=[primitive])],materials=[dict(name='Lagoon',pbrMetallicRoughness=dict(baseColorTexture=dict(index=0),metallicFactor=0,roughnessFactor=.54))],textures=[dict(source=0)],images=[dict(bufferView=image,mimeType='image/png')])
j=json.dumps(gl,separators=(',',':')).encode();j+=b' '*(-len(j)%4)
Path('player.glb').write_bytes(struct.pack('<4sIII4s',b'glTF',2,28+len(j)+len(buf),len(j),b'JSON')+j+struct.pack('<I4s',len(buf),b'BIN\0')+buf)
print(len(F)//3,len(clips))
