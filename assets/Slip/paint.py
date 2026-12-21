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
 if tag=="wick":return mix(mix("402037","efac59",.53+.47*sin((x-y)*1.75)),"ffcd36",x< -30)
 if tag=='spark':return mix('ed3021','fff892',G(H(x+33,y-20),3.5))
 if tag=='box':
  side=abs(n[:,0])>.7;lid=abs(n[:,2])>.7;front=~(side|lid)
  X=(x-.03*y)*20/(20+y/40);Z=z*20/(20+y/40)
  U=np.where(side,Z,X);V=np.where(lid,Z,y-20)
  def plank(u,v):
   d=H(((u+10)%23-11)*.43,v-.5)
   line=v+.28*sin(u*.42+sin(v))+v*G(d,1.8)
   c=mix('742518','ffb73d',.55+.14*sin(line*4)+.1*sin(9*line)+.08*sin(u*.5+v))
   return mix(c,'602025',G(d,.52)+.58*G(d-1,.13))
  row=np.floor((V+14)/7);line=(V+14)%7-3.5
  c=shade(plank(U+row*7,line),.79+.09*sin(row*3))
  c=mix(c,'461826',abs(line)>3.12);c=mix(c,'ffa83f',(line>2.6)&(line<3.1))
  slot=H(mx(abs(U)-5,0),V-3)
  c=mix(c,'ffb44b',side&(slot<2.7));c=mix(c,'321632',side&(slot<2.12))
  for sign in [-1,1]:
   u=(U+sign*V)*.707;v=(V-sign*U)*.707
   c=mix(c,'421728',front&(abs(v)<3.55))
   c=mix(c,plank(u,v),front&(abs(v)<2.77))
   c=mix(c,'ffcf61',front&(abs(v-2.3)<.27))
   c=bolt(c,abs(u)-15,np.where(front,v,20),1.12)
  for u,v in [(V,U),(U,V)]:
   c=mix(c,'411922',abs(v)>13.15)
   c=mix(c,plank(u,abs(v)-17),abs(v)>14.1)
   c=mix(c,'ffdb73',((abs(v)>14.1)&(abs(v)<14.6))|(abs(v)>19.44))
  a,b=abs(U)-16.6,abs(V)-16.6
  D=mx(mx(abs(a),abs(b)),.74*(abs(a)+abs(b)))
  c=mix(c,'502333',D<4.2)
  c=mix(c,mix('074257','35c2b2',.52+.1*V%1*.25+.36*sin(V)+.09*noise),D<3.55)
  c=mix(c,'89e6c3',(D>3.03)&(D<3.48))
  return shade(bolt(c,a,b,1.56),patina)
 if tag=='cloth':
  a=np.arctan2(x+2*cl((y-10)/12),z)
  fold=cos(6*a+.12*y)+.43*sin(11*a+.18*y)
  c=mix('9d4018','ffc958',.46+.5*fold*(.53+.47*cl((y-10)/9))+.13*sin(2*a)+.13*cos(.38*y+2*a))
  c=shade(c,1-.35*G(y-22,2.1)-.18*G(y-1,1.7)+.055*sin(86*a+y)*sin(8*y))
  seam=abs(cos(a+.16*sin(.3*y)))*r
  c=mix(c,'723027',G(seam,.45));c=mix(c,'ffdc83',(seam<.82)&(y%1.65<.5))
  # Hand-sewn raindrop badge with a split leaf
  u=a*14+3.3;v=y-10+.18*u
  d=(abs(u/6.35)**2.5+abs(v/5.65)**2.5)**.4
  c=mix(c,'622626',d<1.06);c=mix(c,mix('09495e','0bb3a5',.52+.24*sin(u)+v*.07),d<.97)
  c=mix(c,'ffe39b',(abs(d-.85)<.04)&(sin(19*np.arctan2(u,v))>-.3))
  c=mix(c,'fff3b5',(H(u,v+1)<2.25)|((abs(u)<2.22-.57*v)&(v>=0)))
  c=mix(c,'3c1e29',(y>24)&(r<4))
  folds=7*a+.18*(y-25)*sin(3*a)
  top=mix('84311b','ffce67',.53+.34*cos(folds)+.1*cos(2*folds))
  top=mix(top,'682030',G(sin(folds*.5+1.57),.19)*.85)
  top=mix(top,'ffdf88',G(y-31.4-sin(3*a),.45)*.88)
  top=mix(top,'56212a',r<5.7)
  return shade(mix(c,top,cl(y-24)),patina)
 if tag in ['rope','cord','knot','tail']:
  a=t*12+y*1.15 if tag=='rope' else x*2+z*1.2+y*.4
  c=mix('861530','ff4532',.62+.39*cos(a))
  c=mix(c,'ffaf46',G(sin(a+.8),.2)*.8)
  if tag=='tail':c=mix(c,gold(t),abs(y-.8)<.62)
  return shade(c,patina)
 if tag=='fuse':return mix('512439','ffd692',.6+.5*cos(x*3+y))
 if tag=='ember':return mix('ff3520','ffec4e',.6+y*.2)
 if tag=="boss":
  c=gold(t);c=mix(c,'152443',r<6.4);c=mix(c,mix('008998','63fff1',.5+.44*cos(t)),r<4.9)
  return shade(c,patina)
 if tag=='band':
  c=gold(t);c=mix(c,'993a16',abs(y+12)<2.32);c=mix(c,'057a7e',abs(y+12)<1.84)
  return bolt(c,sin(t*5)*3,y+12,1.03)
 if tag=='gun':
  c=mix('101537','16868c',.3+.29*cos(t*2+.6)+.20*sin(t*5)+.15*G(y-18,10))
  c=mix(c,'4fd4cd',.38*G(sin(t+1),.12))
  c=mix(c,gold(t),(y>43)|(y<-26)|(abs(y+4)<.75)|(abs(y-29)<.63))
  for center,width in [(-12,3.8),(34,2.55)]:
   d=abs(y-center);c=mix(c,"2b1223",d<width+.76);c=mix(c,gold(t),d<width);c=mix(c,"ffdd71",abs(y-center+width-.45)<.31)
  c=mix(c,"086775",abs(y+12)<1.94);c=bolt(c,sin(t*5)*3,y+12,1.05)
  c=mix(c,'8d3c13',G(y-48,.52)+G(y-53,.42))
  c=mix(c,"#0a4144"[1:],(y<-29.8)&(r<4.1))
  c=mix(c,'2c1831',(y>24)&(r<10.1))
  c=mix(c,'130f26',(y>24)&(r<9.6))
  u=y-11;v=-np.arcsin(sin(t))*12
  # swept gold wave and crest on either flank
  line=2.45*sin(.215*u-.7)-1
  d=abs(v-line)
  mask=(abs(u)<13)&(d<1.36-.006*u*u)
  c=mix(c,'111333',(abs(u)<13)&(d<1.87-.006*u*u))
  c=mix(c,gold(t+.6),mask)
  c=mix(c,'ffe391',(abs(u)<12)&(abs(v-line+3)<.36))
  c=mix(c,'ffca50',(H(u+6,v-3)<1.65)|((abs(u+6)<1.68-(v-3)*.53)&(v>3)))
  return shade(c,patina)
 raise ValueError(tag)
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
for n in ['crate','sack','cannon']:bake(n)
