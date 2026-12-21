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
 def ink(c,d,col='19132f'):return mix(c,col,cl(.5-d*3))
 X=abs(x)
 if tag in ["honey","snout"]:y,z=z,y
 if tag in ['honey','feel','foot','glass']:
  if tag=='honey':
   u=z+.13*y+.32*sin(5*t)
   c=mix('cf5917','ffdc39',.73-y/28)
   c=mix(c,'fff4a7',.68*G(u-9,3))
   c=ink(c,mn(mn(abs(u+9)-2.65,abs(u-.5)-2.2),u+16),'43223a')
   c=mix(c,'fff7a1',G(u+5.8,.55))
   c=ink(c,H((X-7)*1.48,y+.9)-4.3+mx(0,8-z)*10)
   c=mix(c,'fa6350',G(H((X-9)*.66,y-4),2)*cl(z-6))
   c=ink(c,abs(y-4+.13*x*x)-.57+mx(0,X-2.5)+mx(0,13-z))
  elif tag=='glass':
   c=mix('3398b8','edfffa',y/20+.2)
   c=mix(c,'66c6df',G(z+.58*y+sin(y*.18),.65)+G(z+.8*y-2,.45))
   c=mix(c,'ffffff',G(H((y-18)*.5,z+6),1.7))
  else:c=mix('291631','854737',.45+.04*y);c=mix(c,'ff9a20',cl(y-7))
 elif tag[:3] in ['bat','swi','bro']:
  a,b,h={'bat':('272056','9958be','ffa5d2'),'swi':('531637','e13748','ffb52a'),'bro':('122350','306595','5dffe2')}[tag[:3]]
  if tag.endswith('wing'):
   u=x;v=y;c=mix(a,b,.23+.58*v+.19*sin(6*pi*u))
   f=abs(sin(3*pi*(u-.13*v)))
   c=mix(c,h,.42*G(f,.23)+.35*G(v-.79,.08))
   c=mix(c,a,cl((v-.82)*20)+G(f,.115)+cl((.09-v)*35))
   c=mix(c,h,G(v-.933,.03)+G(v-.13,.025))
   c=mix(c,h,cl((.13-abs(v-.57)-2.7*abs(u-.48))*35))
  elif tag.endswith('ear'):
   c=mix(a,b,y/9);c=mix(c,h,cl(z+1.1+.26*y)*cl((9-y)/3))
  else:
   c=mix(a,b,.43+y/22)
   c=mix(c,h,cl((-y-3-X*.61+1.4*cos(x*1.6))*2)*cl(z)*.83)
   c=ink(c,H((X-4.5)*.87,y-1)-4.1+mx(0,-z),a)
   d=H((X-4.5)*1.35,y-1)
   c=ink(c,mx(d-2.98,y-1.5-.55*(X-3))+mx(0,2-z),'ffcb4c' if tag!='brood' else 'a5ffe4')
   c=ink(c,H((X-4.4)*2.6,y-.7)-1.94+mx(0,2-z))
   c=ink(c,abs(X-2)*2+abs(y+3)-1.48+mx(0,2-z),'fff6cb')
   c=ink(c,X+abs(y-5)*.65-1.7,h)
 else:
  c=mix('075268','4ed698',.52+.036*y+.1*cos(x))
  if tag=='snout':
   c=mix(c,'94e376',cl((z-11)/5)*.5)
   c=ink(c,H((z-5)*1.28,y+6)-4.3,'ffcd38')
   c=ink(c,H((z-5.6)*2,y+6)-3)
   c=ink(c,abs(y+8.9-.42*(z-5))-1.23+mx(0,abs(z-5)-4),'103e49')
   c=ink(c,H((X-5)*1.4,z-23)-1.8+mx(0,y+4))
   c=mix(c,'08605a',G(H(z-12,y+1),1)+G(H(z-15,y+.6),.8))
  if tag in ['jaw','ivory']:c=mix('e19c48','fff3b1',1-y*.065)
  if tag in ['fin','scarf']:c=mix('9d1745','ff7041',y*.12 if tag=='fin' else (y-11)/6);c=mix(c,'ffd349',G(y-13,.53))
  if tag=='chest':
   c=mix(c,mix('f2a343','ffec99',.6+.4*sin(y*1.3+.06*x*x)),cl(9-X)*cl(z))
  if tag=='fist':
   c=mix(c,'283051',cl(y+4));c=mix(c,gold(t),G(y+3,.82)+G(y-2,.87))
   c=mix(c,'ffee9a',cl((.36-abs(sin(4*t))-abs(y+.5)*.19)*8))
  if tag=='boot':c=mix(c,'ffe39b',cl(z-11)*cl(-y-11)*cl(cos(x*1.1)*2))
 return shade(c,1+.015*noise)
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
 Image.fromarray(np.clip(pix,0,255).astype('uint8')).resize((512,512),Image.Resampling.LANCZOS).save(name+'.png')
 grid.save(name+'-uv.png');print(name,over)
from list import names
for n in names:bake(n)
