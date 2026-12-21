import numpy as np,json
from numpy import sin,cos,pi,exp,sqrt,abs,maximum as mx,minimum as mn,hypot as H
from scipy.ndimage import distance_transform_edt,gaussian_filter
from PIL import Image,ImageDraw
def color(c):return np.array(list(bytes.fromhex(c)),float) if isinstance(c,str) else c
cl=lambda a:np.clip(a,0,1)
def mix(a,b,t):return color(a)+(color(b)-color(a))*cl(np.asarray(t))[...,None]
def shade(c,t):return color(c)*np.asarray(t)[...,None]
def G(x,r):return exp(-(x/r)**2)
def paint(tag,p,n,q):
 x,y,z=p.T;X=abs(x);Z=abs(z);u=x+.42*z;v=y+.09*sin(5*u+len(tag))+.04*sin(13*u+3*y)
 edge=mx(X,Z); front=cl((z-.36)*6)
 dark,base,hi,glint,fire,core=('261832','774051','e27a41','ffbf63','ff6315','fff398') if q else ('17233c','45617b','86a5b1','cee6c4','07cbcb','b8fff2')
 grain=sin(51*x+29*y+47*z)+sin(105*y+44*z+63*x)+sin(149*z-91*y+105*x)
 c=mix(dark,base,.73+.28*y+.09*sin(8*u+3*v))
 def stroke(d,a,weight=1):
  nonlocal c
  c=mix(c,a,cl(.5-55*d)*weight)
 def path(pts):
  d=9
  for (a,b),(h,k) in zip(pts,pts[1:]):
   r=cl(((x-a)*(h-a)+(y-b)*(k-b))/((h-a)**2+(k-b)**2))
   d=mn(d,H(x-a-r*(h-a),y-b-r*(k-b)))
  return d
 if tag=='leaf':
  c=mix('126657','cfff52',.19+.66*y+.21*x)
  stroke(abs(x)-.07,'f9ff94');stroke(abs(y-.45-.27*X)-.025,'ddff72',.75)
  return c
 if tag=='gem':
  c=mix('bd2134' if q else '1258ba',fire,y+.32*x)
  c=mix(c,core,cl(.32+.44*n[:,1]+.37*n[:,0]+.28*y))
  stroke(abs(y-.61-.18*x)-.029,'fffecd',.86)
  stroke(abs(x+.35)+abs(y-.53)*.58-.09,'fffce0')
  return c
 # Cut planes and sediment layers
 c=mix(c,hi,cl(.2+.52*n[:,1]+.16*y-.19*n[:,0]))
 stroke(abs(v+.48+.14*u)-.11,dark,.33)
 stroke(abs(v+.37+.14*u)-.023,glint,.28)
 stroke(abs(v-.22+.12*u)-.048,hi,.46)
 stroke(abs(v-.52+.11*u)-.016,glint,.22)
 stroke(abs(z-.72)-.027,glint,.42);stroke(abs(y-.67)-.024,glint,.32)
 if tag in ['belt','link','thumb']:c=shade(c,.66)
 # Chisel fractures, with a bevel catching light on one side
 fiss=mn(path([(-.57,1),(-.35,.61),(-.45,.44),(-.13,.03)]),path([(-.45,.44),(-.64,.36),(-.79,.11)]))
 if tag in ['face','core']:fiss=path([(.97,.52),(.69,.58),(.56,.34),(.38,.43)])
 stroke(fiss-.054,glint,.6);stroke(fiss-.033,dark)
 if q:stroke(fiss-.013,fire)
 rng=np.random.default_rng(sum(map(ord,tag)))
 for i in range(17):
  a,b=rng.uniform(-.93,.93,2);sz=rng.uniform(.015,.072)
  stroke(abs(x-a)+1.6*abs(y-b+.28*(x-a))-.98*sz,glint if i%3 else dark,.73)
 if q and tag in ['pauldron','stratum','cuff','belt']:
  vein=y+.18*x+.06*sin(9*x+z*3)+.27
  stroke(abs(vein)-.13,dark)
  stroke(abs(vein)-.071,'f54813')
  stroke(abs(vein+.02)-.021,'ffcf46')
  stroke(abs(vein-.16)-.022,'ff9753')
 if not q and tag in ['pauldron','cap','cuff','foot','belt']:
  h=(.14 if tag in ['cap','pauldron'] else .54)+.14*sin(7*u)+.07*sin(16*u)+.025*grain
  moss=y-h
  for a,b,r in [(-.56,.27,.29),(-.12,.31,.16),(.34,.28,.21),(.63,.54,.29)]:
   moss=mx(moss,r-H((u-a)*1.33,y-b))
  stroke(-moss-.09,'163949')
  stroke(-moss-.045,'27715b')
  stroke(-moss,mix('499838','cbe54a',.17+y*.67+.16*sin(24*u+5*y)))
  stroke(abs(moss-.058)-.022,'aee553')
  for a,b in [(-.42,.11),(.42,.02),(.65,.24)]:
   for sign in [-1,1]:
    blade=abs(x-a+sign*.24*(y-b))+.31*abs(y-b-.1)
    stroke(blade-.115,'145450')
    stroke(blade-.084,'74bb39')
    stroke(blade-.034,'beeb4a')
  for a in [-.49,-.24,.4,.57,.82]:
   stroke(H((u-a)*1.65,y-.62-.05*sin(a*18))-.073,'f4ff93')
 old=c.copy()
 if tag=='face':
  # Broken stone brows, inset eyes and downturned mouth
  w=y-.46*X+.16
  stroke(mx(abs(w+.033)-.304,X-.81),dark)
  stroke(mx(abs(w+.04)-.226,X-.755),'100d21')
  eye=H((X-.399)*.84,w+.04)
  stroke(mx(eye-.208,w-.042),fire)
  stroke(mx(eye-.15,w-.015),core)
  stroke(mx(abs(w-.27)-.103,X-.84),base)
  stroke(mx(abs(w-.365)-.03,X-.78),glint)
  stroke(X+.55*abs(y-.53)-.132,dark);stroke(X+.55*abs(y-.53)-.071,fire)
  lip=y+.418+.57*X
  stroke(mx(abs(lip+.075)-.066,X-.345),hi)
  stroke(mx(abs(lip)-.057,X-.35),'17122a')
  stroke(mx(abs(y+.35+.27*X)-.042,abs(X-.57)-.13),glint)
 if tag=='core':
  # Recessed ring, bright mineral heart and painted ribs
  for j in [0,.25]:
   rib=y-.78*X+.67-j
   stroke(mx(abs(rib)-.064,.29-X),dark)
   stroke(mx(abs(rib-.094)-.032,.32-X),glint)
  d=(X*1.9+abs(y)) if q else H(x*1.76,y)
  for r,a in [(.96,dark),(.84,hi),(.76,glint),(.69,dark),(.56,fire),(.43,core)]:stroke(d-r,a)
  stroke(abs(y-.67*x)-.043,dark,cl((.78-d)*20)*cl((d-.57)*19))
  if q:
   stroke(X*2+abs(y-.035)-.29,'ffffda')
   stroke(mx(abs(x+.1-.11*y)-.019,abs(y)-.41),'ffcd36')
  else:
   stroke(d-.595,'084b66')
   drop=H(x*2.7,(y+.135)*1.42)-.506+.76*mx(y+.11,0)-.043*sin(6*x)
   stroke(mn(drop,mx(2.9*abs(x+.15*y)+y-.505,-y)),fire)
   stroke(H((x+.096)*2,y+.093)-.078,'f2ffff')
   stroke(mx(abs(y+.32-.25*x)-.024,X-.084),core)
 if tag=='cuff':
  stroke(mx(abs(y+.57)-.06,X-.73),glint,.63)
  for a in [-.61,.61]:
   stroke(H((x-a)*1.85,y+.23)-.147,dark)
   stroke(H((x-a)*1.85,y+.2)-.096,hi)
 if tag in ['fist','foot']:
  for a in [-.34,.31]:
   groove=abs(x-a+.045*sin(4*y))-.045
   stroke(mx(groove-.052,y-.25+abs(x-a)*2),hi)
   stroke(mx(groove,y-.21+abs(x-a)*2),dark)
  for a in [-.62,0,.62]:
   stroke(mx(abs(x-a)-.19,abs(y+.35+.36*(x-a))-.08),hi,.62)
   stroke(mx(abs(x-a)-.15,abs(y+.28+.36*(x-a))-.033),glint,.66)
 if tag in ['pauldron']:
  d=abs(x)*1.22+abs(y+.08)
  stroke(mx(abs(d-.59)-.047,-y-.38),dark)
  stroke(mx(abs(d-.51)-.028,-y-.3),glint)
  stroke(d-.325,dark);stroke(d-.219,fire);stroke(d-.11,core)
 if tag=='jaw':
  stroke(abs(y+.28*X)-.085,dark)
  stroke(mx(abs(sin(12*x))-.23,y),dark)
 return shade(mix(old,c,front),1+.021*grain)
def bake(name,S=1376):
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
  q=np.vstack(parts);pix[q[:,0].astype(int),q[:,1].astype(int)]=paint(tag,q[:,2:5],q[:,5:],name=='quarry')
 ao=gaussian_filter(np.array(Image.open(name+'-ao.png').convert('L').resize((S,S)),float)/255,2)
 pix*= (.62+.38*ao**1.75)[...,None]
 pix+=np.random.default_rng(7).normal(0,3.8,(S,S,1))
 pix=pix[tuple(distance_transform_edt(~hit,return_distances=False,return_indices=True))]
 Image.fromarray(np.clip(pix,0,255).astype('uint8')).resize((1024,1024),Image.Resampling.LANCZOS).save(name+'.png')
 grid.save(name+'-uv.png');print(name,over)
from list import names
for n in (__import__('sys').argv[1:] or names):bake(n)
