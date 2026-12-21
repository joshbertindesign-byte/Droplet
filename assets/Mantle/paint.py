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
 if tag=='silk':
  u=x;v=y;q=u-.48*sin(pi*v);d=abs(sin(pi*q/4))
  c=mix('321747','a52967',.08+.72*v+.22*cos(1.57*q))
  c=mix(c,'ef667a',.5*G(d,.33)+.42*G(v-.69,.13))
  c=mix(c,'241835',G(d,.105)+cl((v-.83)*27)+cl((.1-v)*30))
  c=mix(c,'ffb646',G(v-.933,.025)+G(v-.127,.021)+.67*G(d-.13,.04))
  for j in [2,6,10]:
   a=abs(q-j)/1.12+abs(v-.48)*5
   c=mix(c,'421744',cl((1.14-a)*12))
   c=mix(c,'ffd379',G(a-.86,.105))
   c=mix(c,'65f5e1',cl((.49-a)*10))
  c=mix(c,'ffcc74',G(v-.77,.025)*cl(2-2*d))
 elif tag=='head':
  c=mix('321543','884479',.52+y/20)
  c=mix(c,'ffe792',cl((-y-4-X*.65)*2))
  c=mix(c,'1c1434',cl((5.9-H((X-5.5)*.88,y-1))*3)*cl(z))
  c=ink(c,mx(H((X-5.6)*1.1,y-1)-3.65,y-1.95-.33*(X-5))+mx(0,2-z),'ffb52a')
  c=ink(c,H((X-5.3)*2.55,y-.82)-2.66+mx(0,2-z))
  c=ink(c,abs(y-2.6-.38*(X-5))-.63+mx(0,X-11)+mx(0,1.8-X)+mx(0,2-z),'ffd679')
  c=ink(c,X+abs(y-6)*.7-2.1,'65ffdf')
  c=ink(c,abs(y+3.4-.11*x*x)-.45+mx(0,X-3.9)+mx(0,5-z))
  c=ink(c,X+abs(y+1.1)*1.4-1.45,'e55a72')
 elif tag=='ear':
  c=mix('31163d','7a346a',y/17)
  c=mix(c,'f27165',cl(z+1.5)*cl((15-y)*.5))
  c=mix(c,'ffd075',G(y-13,.56)+G(y-11,.32))
 elif tag=='ruff':
  c=mix('692344','fff1b3',.9+y/15+.13*sin(6*t))
  c=mix(c,'bc4565',G(y+5+1.3*cos(6*t),.58))
 elif tag=='fang':c=mix('fffadd','ffce8e',y+1)
 else:
  c=gold(t)
  if tag=='crest':c=mix(c,'46ebda',cl((2.25-X-.59*abs(y-5))*3))
 return shade(c,1+.014*noise)
def bake(name,S=1024):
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
