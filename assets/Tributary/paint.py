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
 if tag.startswith('key'):
  k=int(tag[-1]);d=H(x+8,y);u=np.arctan2(y,x+8)
  edge=[7.7-mx(abs(x+8),abs(y)),(10.2-abs(x+8)-abs(y))*.71,8.7-d][k]
  ring=x<-.4
  lo,mid,hi=[('6c2914','ca6929','ffdc81'),('21335c','82b9df','efffff'),('aa4213','ffad0d','fff990')][k]
  light=.55+.25*sin(2*u)+.13*sin(x+y*.65)+.22*y/8
  c=mix(lo,mid,np.where(ring,light+.14,.64+.35*sin(y*1.7)))
  c=mix(c,hi,np.where(ring,.85*G(sin(u-.72),.32)+G(edge-.7,.44)+.7*G(d-4,.31),G(y-1.2,.6)))
  c=mix(c,lo,(abs(z)<1.64)&(x>0))
  c=mix(c,lo,(x>1)&(x<5));c=mix(c,hi,(x>1.6)&(x<4.4)&(abs(y)<1.75))
  c=mix(c,'0c756f',H(x-2.95,y)<1.25)
  return shade(c,patina)
 if tag=='brooch':
  c=gold(t)
  c=mix(c,'083e51',abs(r-7.85)<1.28)
  c=mix(c,'ffce52',(abs(r-7.85)<.93)&(cos(t*10)>.44))
  c=mix(c,mix('770d38','ff3853',.56+.37*sin(t*3)+.12*r),r<5.35)
  return mix(c,'ffecb6',G(H(x+1.9,z-2),1.5))
 if tag=='hat':
  c=mix('2d194e','a14cd7',.49+.28*sin(6*t)+.19*cos(y*.47))
  c=mix(c,'401937',abs(y-8)<3.4)
  c=mix(c,gold(t), (abs(y-8)<2.65)|(abs(y-2)<.76))
  c=bolt(c,t*9,y-8,2.8)
  c=mix(c,'23dbdf',H(t*9,y-8)<1.68)
  c=mix(c,'ffda7e',(abs(sin(t*4))+.58*abs(y-14)<.8)&(y>10))
  return shade(c,patina)
 if tag=='coat':
  c=mix('063347','27ac80',.48+.3*sin(x*.89+y*.12)+.2*cos(y*.87))
  c=mix(c,'0a3449',abs(x)<1.24)
  c=mix(c,'ffba3b',(abs(abs(x)-1.42)<.46)|(abs(y-18-abs(x)*.66)<1.1)|(abs(y-2)<.57))
  c=mix(c,'683126',abs(y-7)<2.33)
  c=mix(c,'af5520',abs(y-7)<1.45)
  c=mix(c,'ffce5b',abs(mx(abs(x),abs(y-7))-2.37)<.65)
  for i in [-1,1]:
   c=mix(c,'713321',(y>12)&(abs(x-i*6)<1.77))
   c=bolt(c,x-i*6,y-13,1.41)
  return shade(c,patina)
 if tag=='heart':
  c=mix('044862','00d699',.63+.3*cos(x*.37)+y*.032)
  c=mix(c,'bbffe1',.91*G(H(x+6,y-8),3.6)+.25*G(x-7,2))
  seam=x-.18*y-1.27*sin(y*.56)
  c=mix(c,'6c462a',abs(seam)<1.45)
  c=mix(c,gold(.3*y),abs(seam)<.96)
  return shade(c,patina)
 if tag=='feather':
  u=x-.51*y;v=y-.43*abs(u)+.8*sin(.46*u)
  c=mix('461577','fd68bb',.55+.25*sin(2*v)+.18*cos(u*.8)+.014*y)
  c=mix(c,'ffc0c6',G(sin(v),.19)*.62)
  c=mix(c,'491742',abs(u)<1.32)
  c=mix(c,gold(u+.2),abs(u)<.89)
  return shade(c,patina)
 if tag=='hive':
  q=y+.86*sin(3*t+y*.09)+.4*cos(t*7)
  row=q%10
  c=mix('9b3613','ffb421',.54+.46*sin(row*.31))
  c=mix(c,'642017',G(row-1,.9))
  c=mix(c,'fff590',.75*G(row-4,1.45)+.08*sin(47*t+q))
  door=H(t*32,mx(0,y-15))
  c=mix(c,'81411b',door<13.6)
  c=mix(c,gold(t*7+y*.1),door<12.5)
  c=mix(c,mix('592524','240e21',y/15),door<9.3)
  c=mix(c,'da741b',(abs(y-50)<1.8)&(cos(9*t)>.25))
  return shade(c,patina)
 if tag=='leaf':return mix('10554b','cee731',.5+.13*z)
 if tag=='stone':
  v=abs(y);w=v+.35*x+1.5*sin(.48*x+.18*z)+sin(7*t)
  c=mix('161738','53609e',.44+.27*cos(t*6)+.15*sin(.49*w)+.29*v/65)
  c=mix(c,'6b9ddd',.57*G(sin(w*.156),.19))
  c=mix(c,"252146",.47*G(sin(.16*w+.36),.18))
  c=mix(c,"57b5dd",.66*G(w-18,1.6)+.33*G(sin(t*5+.1*sin(w*.4)),.17))
  c=mix(c,"a290e1",.6*G(w-8,1.25))
  c=mix(c,'93f7ff',cl((v-46+sin(t*7)*5)/33))
  return shade(c,patina)
 if tag in ['amethyst','ice','echo']:
  lo,mid,hi={'amethyst':('361770','b454ff','ffceff'),'echo':('111576','126aea','8cffff'),'ice':('143b8f','11cef1','d3fff2')}[tag]
  q=y+3*sin(t*2)+x*.4
  c=mix(lo,mid,.46+.3*cos(t*5)+.24*sin(q*.19))
  c=mix(c,hi,.48*G(sin(t*3),.15)+.29*G(sin(.24*q),.22)+cl((y-21)/41))
  if tag=='echo':
   c=mix(c,'fffac1',(abs(y)<8)&(abs(H(x,y)-5)<1.1))
   c=mix(c,'e5fffd',(abs(x)+.58*abs(y)<2.5))
   c=mix(c,gold(t),abs(y+9)<1.16)
  return shade(c,patina)
 raise ValueError(tag)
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
