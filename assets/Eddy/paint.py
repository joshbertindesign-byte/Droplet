import numpy as np,json
from numpy import sin,cos,pi,exp,sqrt,abs,maximum as mx,minimum as mn,hypot as H
from scipy.ndimage import distance_transform_edt,gaussian_filter
from PIL import Image,ImageDraw
def color(c):return np.array(list(bytes.fromhex(c)),float) if isinstance(c,str) else c
cl=lambda a:np.clip(a,0,1)
def mix(a,b,t):return color(a)+(color(b)-color(a))*cl(np.asarray(t))[...,None]
def shade(c,t):return color(c)*np.asarray(t)[...,None]
def G(x,r):return exp(-(x/r)**2)
def gold(a):
 return mix(mix('a53f15','f9a128',.62+.43*cos(3*a-1)), 'fff89b',.88*G(sin(a+.69),.26)+.49*G(sin(a-1.1),.18))
def bolt(c,x,y,r):
 d=H(x,y)/r
 c=mix(c,'351d30',cl((1.3-d)*6));c=mix(c,mix('9f4418','ffd057',.75+.6*y/r),cl((1-d)*6))
 return mix(c,'fffac0',G(H(x+.29*r,y-.43*r),.3*r))
def paint(tag,p,n):
 x,y,z=p.T;t=np.arctan2(x,z);r=H(x,z)
 noise=sin(2*x+y*1.5+sin(z))+sin(4*y+3*z+sin(x*3))+sin(x*8+z*6-y)
 patina=1+.033*noise+.028*sin(y*1.3+x*.4+sin(z*.8))
 if tag in ['ball','hot','shadow','grape','spiked']:
  a,b,h={'ball':('141631','52829c','bef7ff'),'hot':('801335','ff5c1a','fffcb1'),'shadow':('180d36','7436bd','e3adff'),'grape':('323559','94bdbd','fffadb'),'spiked':('24152d','705073','ffcba8')}[tag]
  c=mix(a,b,.42+y/29-x/65+.22*G(y+13,2))
  u=y+2*sin(t*3)
  if tag=='hot':
   v=y+4+6*sin(6*t)+2*sin(12*t)
   c=mix(c,'ffad12',cl(-v));c=mix(c,h,G(v,1.2)+G(v+7,1))
  elif tag=='shadow':
   d=H(x,y-1)
   c=mix(c,h,cl(9-d)*cl(H(x-4,y-4)-7))
   c=mix(c,h,cl(4-abs(x-6)*2-abs(y-5)))
  elif tag!='grape':
   d=abs(u+6)
   c=mix(c,'191528',cl(4-d));c=mix(c,gold(t),cl(2.6-d))
   c=mix(c,h,G(d-1.6,.38))
   for j in range(8):c=bolt(c,19*sin(t-j*pi/4),u+6,1.25)
  c=mix(c,h,.6*G(y+15,1.3)+G(H((x+8)*.65,y-10),3.2)+G(H(x-1,y-13),1.6))
 elif tag=='tooth':
  d=np.linalg.norm(p,axis=1)
  c=mix('533249','ffda83',(d-17)/8);c=mix(c,'fffcce',G(d-25,2))
 elif tag=='basalt':
  from scipy.spatial import cKDTree
  v=np.random.default_rng(3).normal(size=(14,3));v*=18/np.linalg.norm(v,axis=1)[:,None]
  d,i=cKDTree(v).query(p+.38*np.sin(p[:,[1,2,0]]),k=2)
  gap=d[:,1]-d[:,0]
  c=mix('25203b','80989a',.46+y/49+.14*sin(i[:,0]*9)+.08*sin(.7*y+.24*x+sin(.3*z)))
  c=mix(c,'b8cbb7',.62*G(gap-1.4,.7));c=mix(c,'28273b',cl(1.3-gap))
  c=mix(c,'89bb54',cl((y-11+2*sin(t*5))/3)*cl(gap))
 elif tag=='sigil':
  d=abs(x)/.83+abs(z)
  c=gold(t);c=mix(c,'713129',G(d-15,1));c=mix(c,'38204c',cl(13-d))
  c=mix(c,mix('7922bc','fb79ff',.6-z/12),cl(10-d))
  c=mix(c,'fff4c1',cl(5-abs(x)*2-abs(z)))
 elif tag=='husk' or tag=='hand' or tag.startswith('drop'):
  big=tag=='husk'
  a,b,h={'husk':('303965','669acc','bdfaff'),'hand':('323561','75add5','c7ffff'),'drop0':('4b6082','c3d6e4','fffde9'),'drop1':('1838ae','179dff','8dffff'),'drop2':('582094','b05bed','ffaafb')}[tag]
  X,Y=(x/4,y/3) if big else (x,y+5 if tag=='hand' else y)
  c=mix(a,b,.17+.085*Y-X*.045);c=mix(c,h,.74*G(Y-1.8-.48*sin(t*4),1)+.46*G(Y-10,3))
  c=mix(c,'ffffff',G(H((X+2.7)*.77,Y-8.7),1.38)+G(H(X-.2,Y-10),.6))
  if tag.startswith("drop"):c=mix(c,"fffeee",cl(3-1.7*H(.83*(X+2.4),Y-8.8))+cl(2-2*H(X-.4,Y-10)))
  if big:
   back=c.copy()
   u=abs(x)-9;v=y-16
   c=mix(c,'ef869b',G(H((abs(x)-14)*.64,y-10),2.3))
   c=mix(c,'1a1536',cl(2.6-abs(abs(u)-abs(v)))*cl(5.5-H(u,v))+cl(2-abs(y-9-sin(x*.8)))*cl(5-abs(x)))
   c=mix(back,c,cl(z))
 else:raise ValueError(tag)
 return shade(c,1+.24*(patina-1))
def bake(name,S=640):
 records=json.load(open(name+'.json'));grid=Image.new('RGB',(S,S),'#102733');draw=ImageDraw.Draw(grid)
 pix=np.zeros((S,S,3));hit=np.zeros((S,S),bool);groups={};over=0
 for tag,uv,loc,n in records:
  pts=np.array(uv)*[S,-S]+[0,S]
  draw.polygon([tuple(p) for p in pts],outline='#8dddd1')
  x0,y0=np.maximum(0,np.floor(pts.min(0)).astype(int));x1,y1=np.minimum(S,np.ceil(pts.max(0)).astype(int))
  yy,xx=np.mgrid[y0:y1,x0:x1]
  v=(np.stack([xx,yy],-1)+.5-pts[0])@np.linalg.inv(pts[1:]-pts[0])
  w=np.concatenate([1-v.sum(-1,keepdims=True),v],-1)
  mask=w.min(-1)>=0
  if not mask.any():continue
  i,j=yy[mask],xx[mask];over+=hit[i,j].sum();hit[i,j]=True
  groups.setdefault(tag,[]).append(np.column_stack([i,j,w[mask]@loc,np.tile(n,(len(i),1))]))
 for tag,parts in groups.items():
  q=np.vstack(parts);pix[q[:,0].astype(int),q[:,1].astype(int)]=paint(tag,q[:,2:5],q[:,5:])
 ao=gaussian_filter(np.array(Image.open(name+'-ao.png').convert('L').resize((S,S)),float)/255,2)
 pix*= (.62+.38*ao**1.75)[...,None]
 pix+=np.random.default_rng(7).normal(0,3.8,(S,S,1))
 pix=pix[tuple(distance_transform_edt(~hit,return_distances=False,return_indices=True))]
 Image.fromarray(np.clip(pix,0,255).astype('uint8')).resize((256,256),Image.Resampling.LANCZOS).save(name+'.png')
 grid.save(name+'-uv.png');print(name,over)
from list import names
for n in names:bake(n)
