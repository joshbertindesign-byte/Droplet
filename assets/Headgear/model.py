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
def unit(v):return v/np.maximum(1e-12,np.linalg.norm(v,axis=-1,keepdims=True))
def cl(x):return np.clip(x,0,1)
def col(c):return np.array(list(bytes.fromhex(c)),float) if isinstance(c,str) else c
def mix(a,b,t):return col(a)+(col(b)-col(a))*cl(t)[...,None]
def G(x,r):return exp(-(x/r)**2)
def start():
 global V,F,N,U,atlas,views,buf,acc
 V=[];F=[];N=[];U=[];atlas=np.zeros((1024,1024,4),np.uint8);views=[];buf=bytearray();acc=[]
def patch(rect,n,m,shape,paint,wrap=False):
 x,y,w,h=rect;off=len(V)
 u,v=np.meshgrid(np.linspace(0,1,n+1),np.linspace(0,1,m+1))
 p=np.stack(np.broadcast_arrays(*shape(u,v)),-1)
 du=np.gradient(p,axis=1)
 if wrap:du[:,0]=du[:,-1]=(p[:,1]-p[:,-2])/2
 V.extend(p.reshape(-1,3));N.extend(unit(np.cross(du,np.gradient(p,axis=0))).reshape(-1,3))
 U.extend(np.stack([(x+4+u*(w-8))/512,(y+h-4-v*(h-8))/512],-1).reshape(-1,2))
 for j in range(m):
  for i in range(n):
   k=off+j*(n+1)+i;F.extend([k,k+1,k+n+2,k,k+n+2,k+n+1])
 Y,X=np.mgrid[:h*2,:w*2];a=cl((X+.5-8)/(2*w-16));b=1-cl((Y+.5-8)/(2*h-16))
 c=paint(a,b)
 if isinstance(c,tuple):c,alpha=c
 else:alpha=1
 A=atlas[y*2:(y+h)*2,x*2:(x+w)*2];A[:,:,:3]=np.clip(col(c)*(1+.012*sin(X*.55+sin(Y*.19))+.009*cos(Y*.47+X*.25))[...,None],0,255);A[:,:,3]=cl(alpha)*255
def save(name,mode):
 Image.fromarray(atlas).resize((512,512),Image.Resampling.LANCZOS).save(name+'-atlas.png')
 prim=dict(attributes=dict(POSITION=add(V,'VEC3'),NORMAL=add(N,'VEC3'),TEXCOORD_0=add(U,'VEC2')),indices=add(F,'SCALAR',True),material=0)
 for i in range(4):views[i]['target']=34963 if i==3 else 34962
 im=view(Path(name+'-atlas.png').read_bytes());buf.extend(bytes(-len(buf)%4))
 gl=dict(asset=dict(version='2.0'),scene=0,scenes=[dict(nodes=[0])],nodes=[dict(mesh=0,name=name,extras=dict(spike=mode))],accessors=acc,bufferViews=views,buffers=[dict(byteLength=len(buf))],meshes=[dict(primitives=[prim])],materials=[dict(doubleSided=True,alphaMode='MASK' if mode=='out' else 'OPAQUE',pbrMetallicRoughness=dict(baseColorTexture=dict(index=0),metallicFactor=0,roughnessFactor=.68))],textures=[dict(source=0)],images=[dict(bufferView=im,mimeType='image/png')])
 j=json.dumps(gl,separators=(',',':')).encode();j+=b' '*(-len(j)%4)
 Path(name+'.glb').write_bytes(struct.pack('<4sIII4s',b'glTF',2,28+len(j)+len(buf),len(j),b'JSON')+j+struct.pack('<I4s',len(buf),b'BIN\0')+buf)
 print(name,len(F)//3)
def lathe(rect,rows,paint,n=24,center=(0,0,0)):
 def pos(u,v):
  a=(u-.5)*pi*2;r,y=[np.interp(v,np.linspace(0,1,len(rows)),p) for p in zip(*rows)]
  return center[0]+r*sin(a),center[1]+y,center[2]+r*cos(a)
 patch(rect,n,len(rows)-1,pos,paint,True)
def gold(u,v):return mix('c46215','fff393',.57+.32*sin(16*u)+.22*sin(6*v))
def band(u,v):return mix(mix('870c37','ff3545',v+.2*sin(u*17)),'ff9872',G(v-.78+.07*sin(u*19),.045))
start()
lathe((0,0,512,96),[(.46,-.12),(.82,-.14),(.88,-.09),(.85,.055),(.75,.12)],band)
lathe((0,96,512,104),[(.82,.04),(.80,.29),(.69,.5),(.49,.645),(.25,.70),(.001,.71)],lambda u,v:mix('171538','52447c',v+.12*sin(u*23)))
def brim(u,v):
 a=(u-.5)*2*pi
 f=abs(sin(a));lift=.39+.46*abs(cos(a))**7+.19*f**10-.25*sin(2*a)**2
 return (1.11+.39*v)*sin(a),.018+lift*v+.072*sin(a),(.87+.1*v)*cos(a)
def flag(u,v):
 a=(u-.5)*2*pi;x=abs(a)*1.16;y=v*.85
 c=mix('16112e','383766',.2+.62*v+.14*cos(12*a))
 c=mix(c,gold(u,v),cl((v-.85)*120)+G(v-.78,.014))
 c=mix(c,'fff5ba',G(v-.95,.014))
 d=mn(H(x,(y-.418)*1.06)-.161,mx(x-.088,abs(y-.29)-.05))
 d=mn(d,mx(abs(abs(y-.35)-x*.54)-.019,x-.238))
 c=mix(c,'fff1bb',cl(-d*340))
 return mix(c,'261941',cl((.044-H(x-.069,(y-.413)*.78))*300))
patch((0,200,512,200),48,4,brim,flag,True)
def plume(u,v):
 w=(u-.5)*(.05+.42*sin(v*pi)**.7)*(1-.33*(sin(9*pi*v)>.88))
 return -.69-.97*v+w*.48,.23+.74*v+.18*sin(v*pi)+w,.22-.27*v+.1*sin(v*pi)
def quill(u,v):
 c=mix('035283','37ffdc',.35+.5*v+.27*sin(37*v-4*abs(u-.5)))
 return mix(c,'baffed',G(u-.5,.041))
patch((0,400,512,112),4,24,plume,quill)
save('pirate','covered')
start()
def straw(u,v):
 c=mix('b55b1a','ffe277',.63+.21*sin(13*u)+.3*v+.065*sin(194*v)+.058*sin(231*u+sin(120*v)))
 return mix(c,'fff6a8',G(v-.86,.024))
lathe((0,0,512,148),[(.86,-.04),(.86,.18),(.825,.33),(.73,.51),(.53,.62),(.25,.66),(.001,.67)],straw)
def brim2(u,v):
 a=(u-.5)*2*pi;r=np.interp(v,[0,.6,.8,1],[.48,1.42,1.46,.48])
 return r*sin(a),-.015-.09*mx(0,r-.78)+.044*sin(3*a)+.06*(v<.8),r*cos(a)
patch((0,148,512,132),32,5,brim2,straw,True)
lathe((0,280,512,64),[(.88,.074),(.885,.13),(.858,.25)],band)
for s in [-1,1]:
 patch((0,344,130,168),7,4,lambda u,v:(s*(.34+.34*v**1.6)+.039*sin(2*pi*u),.53+.59*v,.038*cos(2*pi*u)),lambda u,v:mix('231528','71384b',u),True)
 lathe((130,344,132,168),[(.008,-.14),(.108,-.095),(.145,0),(.105,.107),(.008,.147)],lambda u,v:mix('e06b09','ffef60',v+.32*G(u-.38,.12)),10,(s*.68,1.12,0))
for a in np.arange(8)*pi/4:
 patch((262,344,120,168),3,5,lambda u,v:(-.46+(.03+.29*v)*sin(a)+(.006+.16*sin(pi*v)**.55)*(u-.5)*cos(a),.24+(.03+.29*v)*cos(a)-(.006+.16*sin(pi*v)**.55)*(u-.5)*sin(a),.78+.1*sin(pi*v)+.1*v+.08*sin(a)),lambda u,v:mix('efaf56','fffceb',.17+v*1.6))
lathe((382,344,130,168),[(.005,-.14),(.12,-.085),(.15,0),(.11,.094),(.005,.14)],gold,12,(-.46,.24,.94))
save('beekeeper','covered')
start()
rad=PchipInterpolator([.15,.34,.6,.84,1.1,1.34,1.54,1.73,1.92],[.71,.895,1.015,1.044,1.006,.921,.815,.683,.565])
def wrap(a,y,d=0):
 r=rad(y)+.038+d
 return r*sin(a),y-1.73,r*.972*cos(a)
def mask(u,v):
 a=abs((u-.5)*2*pi);y=.42+1.4*v
 e=H((a-.385)/.247,(y-1.09)/.316)
 low=.52+.303*cl((.74-a)*2.4)+.09*abs(sin(4*a))
 c=mix('96052f','ff243e',v+.16*cos(7*a))
 c=mix(c,'22205b',cl((1.42-e)*19)+cl((low+.064-y)*45))
 c=mix(c,gold(u,v),cl((1.27-e)*36)+G(y-low-.069,.025)+G(y-1.699,.033))
 c=mix(c,'241646',cl((1.08-e)*55))
 c=mix(c,'ffd22e',cl((.062-abs(y-1.03+.32*sin(3*a)))*80)*cl((a-.71)*35))
 c=mix(c,'ffce35',cl((.18-abs(a-1.55)-.58*abs(y-1.17))*100))
 return c,(e>1)&(y>low)&(y<1.761)
patch((0,0,512,320),56,12,lambda u,v:wrap((u-.5)*pi*2,.42+1.4*v),mask,True)
def trim(u,v):return mix(mix('ce5410','ffdc40',v*1.37),'fff8b1',G(v-.75,.13))
for s in [-1,1]:
 for i in range(2):
  def flame(u,v):
   a=.57+.78*u-.05*i
   y=1.14+.22*i+.25*u+.19*u**4+(.24*v-.12)*(.02+sin(pi*u)**.56)
   return wrap(s*a,y,.024+.075*sin(pi*v)*sin(pi*u)+.13*u**4)
  patch((0,320,256,100),10,3,flame,trim)
 def rim(u,v):
  t=u*2*pi
  return wrap(s*(.385+(.279+.024*cos(v*pi))*sin(t)),1.09+(.359+.026*cos(v*pi))*cos(t),.008+.033*sin(v*pi))
 patch((0,420,256,92),24,3,rim,trim,True)
def badge(u,v):
 return wrap((u-.5)*(.46*sin(pi*v)+.004),1.275+.554*v,.04+.133*sin(pi*u)*sin(pi*v))
patch((256,320,256,192),6,6,badge,lambda u,v:mix(trim(u,v),'0bc6f0',cl((.32-abs(u-.5)-abs(v-.51))*60)))
save('luchador','out')
