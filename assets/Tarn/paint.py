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
 if tag in ['bone','royal']:
  q=tag=='royal';c=mix('a37291','fff5cf',y/19+.22)
  c=mix(c,'fffce0',G(y-22,8)*.58)
  back=c.copy()
  eye=H((X-8)*.89,y-16)
  c=ink(c,eye-6.6,'ad4770' if q else 'a3838e')
  c=ink(c,eye-5.95)
  c=ink(c,H((X-8.6)*1.76,y-16)-3.05,'ffad10' if q else '17e5de')
  c=ink(c,H((X-8.6)*2,y-17)-1.43,'ffffcb')
  c=ink(c,X+abs(y-10)*.66-1.62)
  c=ink(c,mx(abs(X-3.7)-.56,y-5-.7*sin(x)),'653754')
  c=mix(c,'ff7968',G(H((X-12)*.7,y-9),1.7))
  c=ink(c,X+abs(y-24)*.78-2.36,'1680ac')
  if q:
   c=ink(c,abs(y-20-.44*(X-4))-1.16,'56234c')
   c=ink(c,abs(y-21-.44*(X-4))-.7,'ffb21a')
  c=mix(back,c,cl(z*.8))
 elif tag in ['foam','fire']:
  c=mix('ec2550' if tag=='fire' else '0069cf','ffcd28' if tag=='fire' else '3affcf',y/12+.26)
  c=mix(c,'fffbd0',cl(1.3-2*X-y*.076))
 elif tag=='horn':
  c=mix('211632','704183',.63+.32*cos(t*3))
  c=mix(c,gold(t),cl(1.5-abs(y-10))+cl(y-18)+cl(6-y))
 elif tag in ['crown','amber','jade']:
  c=gold(t)
  if tag=='crown':c=ink(c,X+abs(y-32)*.65-3,'05cec8')
  if tag=='jade':c=mix('095781','53ffe0',y/23+.21*cos(t*3))
 elif tag=='helm':
  c=mix('273366','aad7f5',.48+(y-37)/23+.24*cos(t*5))
  d=abs(y-36+1.25*cos(t*2))
  c=ink(c,mx(d-4,abs(t)-1.5))
  c=ink(c,mx(H((X-6)*2.1,y-35)-3.4,8-z),'86fff8')
  c=mix(c,gold(t),cl(1.45-abs(y-43))+cl(28-y))
  c=ink(c,X+.8*abs(y-45)+mx(0,-z)-3.9,'ffb32d')
  c=ink(c,X+.8*abs(y-45)+mx(0,-z)-2.5,'00babd')
  c=ink(c,mx(abs(sin(t*10))-.38,abs(y-30)-1.4))
 elif tag=='cloth':
  c=mix('770d42','ff414d',.62+.27*sin(1.06*x+.2*y)+.18*cos(z))
  c=mix(c,'ffb42e',G(y-11-.55*X,.79))
 elif tag in ['boot','glove','vest','leather']:
  c=mix('171932','426191',.48+.31*cos(t*4))
  c=mix(c,gold(t),G(y-(2 if tag=='glove' else 14),1))
 elif tag=='kite':
  c=mix('15163f','2872ba',.58+.34*cos(4*x)+.009*y)
  c=mix(c,gold(t),cl((X-.78)*30)+cl((y-28+X*7)*4)+cl(-y-25))
  def ink(c,d,col='19132f'):return mix(c,col,cl(.5-65*d))
  c=ink(c,mx(abs(y-5-X*12)-1.9,X-.72),'ffc230')
  c=ink(c,X+.028*abs(y-5)-.48)
  c=ink(c,X+.028*abs(y-5)-.406,'ffbf2e')
  c=ink(c,X+.028*abs(y-5)-.295,'0ececc')
  c=ink(c,X+.028*abs(y-7)-.125,'bafff2')
  c=mix(c,mix('593040','b66935',.55+.28*sin(x*18)),cl(-z-.12)*cl((.82-X)*50))
 return shade(c,1+.011*noise)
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
for n in (__import__('sys').argv[1:] or names):bake(n)
