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
def save(name,mode,cutout=False):
 Image.fromarray(atlas).resize((512,512),Image.Resampling.LANCZOS).save(name+'-atlas.png')
 prim=dict(attributes=dict(POSITION=add(V,'VEC3'),NORMAL=add(N,'VEC3'),TEXCOORD_0=add(U,'VEC2')),indices=add(F,'SCALAR',True),material=0)
 for i in range(4):views[i]['target']=34963 if i==3 else 34962
 im=view(Path(name+'-atlas.png').read_bytes());buf.extend(bytes(-len(buf)%4))
 gl=dict(asset=dict(version='2.0'),scene=0,scenes=[dict(nodes=[0])],nodes=[dict(mesh=0,name=name,extras=dict(spike=mode))],accessors=acc,bufferViews=views,buffers=[dict(byteLength=len(buf))],meshes=[dict(primitives=[prim])],materials=[dict(doubleSided=True,alphaMode='MASK' if mode=='out' or cutout else 'OPAQUE',pbrMetallicRoughness=dict(baseColorTexture=dict(index=0),metallicFactor=0,roughnessFactor=.68))],textures=[dict(source=0)],images=[dict(bufferView=im,mimeType='image/png')])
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
# All dimensions relative to the shared HatMount. UV rectangles use pixels.
def line(c,h,d,w=.012):return mix(c,h,G(d,w))
def ink(c,h,d):return mix(c,h,cl(.5-190*d))
def alloy(u,v):
 t=.51+.23*cos(18*u)+.19*sin(38*u+v)+.28*v
 return mix(mix('a63813','ffce2d',t),'fff8af',G(t-1,.19))
def fabric(lo,hi,u,v):
 a=u*2*pi
 return mix(lo,hi,.18+.56*v+.13*cos(6*a+.7*sin(4*a)+v*2)+.075*sin(13*a+v)+.04*cos(26*a-v)+.05*sin(36*v+u*20))
def seam(c,u,v,h='ffe7ac'):
 return ink(c,h,mx(abs(v)-.013,abs((u*50)%1-.5)-.31))
def gem(rect,center,r,shade,n=12):
 x,y,z=center;rx,ry,rz=r
 def pos(u,v):
  a=2*pi*u;b=(v-.5)*3.08
  return x+rx*sin(a)*cos(b),y+ry*sin(b),z+rz*cos(a)*cos(b)
 def paint(u,v):
  c=mix(shade[0],shade[1],v+.18*sin(6*pi*u)+.12*cos(12*pi*u))
  return mix(c,'fffce4',G(H(u-.92,(v-.72)*.5),.05))
 patch(rect,n,4 if n==8 else 6,pos,paint,True)
def leaf(rect,root,tip,width,bend,palette,hand=1,depth=.09,cut=True):
 x,y,z=root;dx,dy,dz=tip;length=H(dx,dy)
 def pos(u,v):
  q=(u-.5)*2*width*(.024+sin(v*pi)**.69)*(1-.16*v)
  if cut:q*=1-.36*(sin(10*pi*v)>.88)
  q+=bend*sin(pi*v)
  return x+dx*v-dy*q/length,y+dy*v+dx*q/length,z+dz*v+depth*sin(pi*v)*(1-abs(2*u-1))+.04*(u-.5)*hand
 def plume(u,v):
  a=abs(u-.5)
  c=mix(palette[0],palette[1],.1+.68*v+.26*u+.11*sin(41*v-9*a)+.07*cos(77*v-14*a))
  c=line(c,palette[2],u-.5,.029)
  return mix(c,palette[2],.54*cl((a-.457)*32))
 patch(rect,4,20 if cut else 9,pos,plume)
teal=('02386b','04ead6','beffe7');cream=('dc6031','fffbce','fffff4');red=('860d38','ff4147','ffdb7b');blue=('372080','42b8ff','9afffa')
def skull(c,x,y,r):
 x=abs(x)/r;y=y/r
 d=mn(H(x,y*1.07)-.74,mx(x-.41,abs(y+.56)-.38))
 d=mn(d,mx(abs(abs(y+.28)-x*.59)-.088,x-1.16))
 d=mn(d,H(x-1.1,abs(y+.28)-.64)-.145)
 c=ink(c,'411633',d-.084);c=ink(c,'fff1c4',d)
 c=ink(c,'291936',H(x-.304,(y+.084)*.89)-.186)
 return ink(c,'552034',mx(abs(x-.148)-.044,abs(y+.89)-.15))
def pirate(L):
 start()
 def scarf(u,v):
  t=v+.07*sin(11*pi*u+1.7*v)
  c=fabric('7c0d35','ff403d',u,v)
  c=line(c,'ff9060',t-.67,.055);c=line(c,'8a1236',t-.54,.048)
  return seam(c,u,v-.26)
 lathe((0,0,512,80),[(.59,-.15),(.83,-.15),(.88,-.09),(.89,.058),(.84,.126)],scarf,32)
 def cap(u,v):
  a=(u-.5)*pi*2
  R=[.84,.83,.72,.52,.29,.005];Y=[.012,.19,.35,.46,.51,.53]
  if L==2:R=[.82,.94,1.02,.95,.67,.005];Y=[.03,.18,.41,.56,.64,.67]
  r,y=[np.interp(v,np.linspace(0,1,6),p) for p in [R,Y]]
  return r*sin(a)-(.24 if L==2 else .07)*v,y+.09*sin(a)*sin(v*pi),r*cos(a)
 def crown(u,v):
  c=fabric(*(('911730','ff6743') if L==1 else ('1a163f','48547c')),u,v)
  c=line(c,'79223b' if L==1 else '121634',sin((u-.5)*pi*6+pi/2),.069)
  if L==1:
   c=ink(c,'ffb171',H(((u*24)%1-.5)*.61,(v*5)%1-.5)-.082)
  if L==2:c=seam(line(c,'cf8835',v-.38,.023),u,v-.45)
  return skull(c,(u-.5)*5,v-.394,.238) if L<3 else c
 patch((0,80,512,126),40,5,cap,crown,True)
 if L<3:
  for j in range(2):
   def tails(u,v):
    w=(u-.5)*(.2+.14*v)
    return -.74-v*(.61-.048*j)+w*(.4-.98*j),.055+(.27-.6*j)*v+w+.086*sin(5*v),.18-.26*v+.116*sin(pi*u)+.14*j*v
   patch((0,206,180,140),4,9,tails,lambda u,v:seam(fabric('870e31','ff5140',u,v),v,u-.85))
  gem((180,206,128,140),(-.79,.085,.18),(.19,.17,.17),('8c1035','ff5641'))
  if L==2:
   def visor(u,v):
    a=(u-.5)*2.89
    return (.8+.27*v)*sin(a),.139-.05*v+.057*cos(a)*v,(.84+.44*v)*cos(a)
   patch((0,346,320,156),24,3,visor,lambda u,v:ink(fabric('181632','453c70',u,v),alloy(u,v),.81-v))
   leaf((320,206,192,300),(-.66,.18,.73),(-.69,.72,-.12),.145,-.1,cream)
 else:
  def brim(u,v):
   a=(u-.5)*2*pi;f=abs(sin(a))
   lift=.37+.49*abs(cos(a))**7+.23*f**10-.24*sin(2*a)**2
   if L==4:lift=.48+.59*abs(cos(a))**4+.34*f**14-.22*sin(2*a)**2
   if L==5:lift=.59+.7*abs(cos(a))**6+.64*f**16-.22*sin(2*a)**2
   return (.81+(.64+.112*(L-3))*v)*sin(a),.018+lift*v+.063*sin(a),(.81+.2*v)*cos(a)
  def face(u,v):
   a=(u-.5)*2*pi
   c=fabric(*(('5a0d36','d62237') if L==4 else ('16132e','453873')),u,v)
   edge=.86-.044*(L-3)
   c=ink(c,alloy(u,v),edge-v);c=line(c,'fff9bc',v-.955,.019)
   c=line(c,'ffc451',v-edge+.067,.014)
   if L>=4:
    x=abs(a)
    c=ink(c,alloy(u,v),mx(abs(v-.32-.13*sin(9*x))-.036,.31-x))
    c=ink(c,'fff8b4',abs((x*3.5)%1-.5)+abs(v-.46)*3-.175+cl((.36-x)*60))
   return skull(c,a*1.23,v-.419,.209)
  patch((0,206,512,169),64,4,brim,face,True)
  # Return over the rim. The lining has its own paint so the insignia faces out.
  def inside(u,v):
   t=np.minimum(1,(1-v)*1.25)
   x,y,z=brim(u,t)
   q=1-.047*cl(v*5)
   return q*x,y+.015*sin(v*pi)+.008*cl(v*5),q*z
  def lining(u,v):
   return ink(fabric('251532','58314b',u,1-v),alloy(u,v),v-.295)
  patch((0,375,512,46),64,5,inside,lining,True)
  for j in range(L-2):
   s=1 if j==1 and L==5 else -1
   leaf((0+148*j,421,148,91),(.71*s,.38,.36),(s*(1.01-.17*j),.69+.285*j,-.39),.195,-.20 if s<0 else .2,[teal if L!=4 else cream,red if L==5 else cream,teal][j],s)
  if L>=4:
   gem((444,421,68,91),(-.83,.48,.69),(.178,.178,.1),('a0360c','ffdc30'))
  if L==5:
   for j in [-1,0,1]:
    gem((444,421,68,91),(.24*j,1.27-.16*abs(j),.98),(.116,.2-.046*abs(j),.114),('a0360c','ffdc30'),8)
 save('pirate'+str(L),'covered')
def bee(L):
 if L>=4:return beekeeper_upper(L)
 tier=L
 L={2:3,3:2}.get(tier,tier)  # Preserve the original pattern dimensions.
 start()
 def straw(u,v):
  t=2*pi*u
  c=mix('aa4315','ffe673',.52+.24*v+.18*cos(t*3)+.058*sin(114*v)+.07*cos(337*u+sin(82*v)))
  return line(c,'fff5ad',v-.83,.029)
 rows=[(.845,-.045),(.84,.21),(.72,.42),(.54,.5),(.005,.52)]
 if L==2:rows=[(.87,-.04),(.85,.22),(.77,.5),(.67,.57),(.005,.59)]
 if L>=3:rows=[(.855,-.04),(.86,.18),(.825,.33),(.73,.51),(.53,.62),(.25,.66),(.001,.67)]
 lathe((0,0,512,126),rows,straw,36)
 def brim(u,v):
  a=(u-.5)*2*pi
  f=np.interp(v,[0,.6,.8,1],[0,1,1,0])
  r=.69+f*[0,.41,.59,.76][L]
  return r*sin(a),.022+np.where(v<.8,.04,-.025)-(.165 if L==1 else .231 if L==2 else .084)*f+(.021*L)*sin(3*a)*f,r*cos(a)
 def woven(u,v):
  c=straw(u,v) if L!=2 else fabric("135451","8cd452",u,v)
  c=ink(c,'532137',abs(v-.7)-.109)
  c=line(c,'ffca36',v-.64,.024)
  return c
 patch((0,126,512,106),32,5,brim,woven,True)
 def sash(u,v):
  c=fabric(*[(),('39172c','704032'),('174539','58bb65'),('890f2b','ff4538'),('25203a','574082'),('074854','14b8a3')][L],u,v)
  if L==1:c=ink(c,'ffc02c',abs(v-.49)-.11)
  return line(c,'fff2ac' if L>2 else 'ed9938',v-.91,.028)
 lathe((0,232,512,70),[(.883,.07),(.889,.17),(.86,.277)],sash,36)
 for s in [-1,1]:
  y0=.38 if L==1 else .52
  rise=[0,.36,.47,.6,.76,.86][L];wide=.19+.057*L
  patch((0,302,68,120),8,6,lambda u,v:(s*(.34+wide*v**1.68)+.04*sin(2*pi*u),y0+rise*v,.04*cos(2*pi*u)+.034*sin(v*pi)),lambda u,v:mix('28152d','894731',u),True)
  r=.085+L*.02
  gem((68,302,104,110),(s*(.34+wide),y0+rise,0),(r,r,r),('7c2917','ffbc21') if L<3 else ('cc5406','fffa62'))
 if L>=2:
  def flower(x,y,z,R,n,pal):
   for a in np.arange(n)*pi*2/n:
    def petal(u,v):
     w=(u-.5)*R*.57*(.064+sin(pi*v)**.55)
     return x+R*(.06+v)*sin(a)+w*cos(a),y+R*(.06+v)*cos(a)-w*sin(a),z+R*(.31*sin(pi*v)+.21*v-.13*abs(u-.5))-.38*R*sin(a)*np.sign(x)
    patch((172,302,100,109),3,5,petal,lambda u,v:line(mix(*pal,.15+v+.16*cos(14*u)), 'fff3ab',u-.5,.043))
   gem((272,302,104,109),(x,y,z+R*.36),(.46*R,.46*R,.44*R),('cd430a','ffdc25'))
  flower(-.46,.246,.805,[0,0,.22,.318,.296,.36][L],6 if L==2 else 9,('f49930','fffef1'))
  if L==2:
   for j in range(2):
    leaf((0,422,204,90),(-.51,.24,.8),(-.53-.05*j,.49-.37*j,-.24),.151,.053,('085043','99df49','fff39c'),1,.085,False)
 save('bee'+str(tier),'covered')

def beekeeper_upper(level):
 start()
 royal=level==5
 def felt(u,v):
  a=2*pi*u
  weave=.06*sin(185*v)+.045*sin(280*u+sin(125*v))
  c=mix('9d381c' if not royal else '3c1536','fff09a' if not royal else 'b74436',.44+.32*v+.13*cos(6*a)+weave)
  if royal:
   q=abs((u*12)%1-.5)
   c=ink(c,alloy(u,v),abs(v-.62+.46*q)-.045)
   c=ink(c,'fff0ad',q+abs(v-.69)*1.4-.133)
  else:
   c=ink(c,'144958',abs(v-.27)-.123)
   c=line(c,'83e4b3',v-.36,.016)
   c=seam(c,u,v-.208)
  return c
 rows=[(.84,-.04),(.89,.17),(.85,.36),(.82,.69),(.75,.79),(.60,.817),(.004,.84)] if not royal else [(.83,-.042),(.87,.16),(.84,.39),(.74,.65),(.57,.795),(.29,.843),(.005,.852)]
 lathe((0,0,512,160),rows,felt,40)
 def brim(u,v):
  a=(u-.5)*2*pi
  f=np.interp(v,[0,.125,.25,.375,.5,.625,.75,.875,1],[0,.38,.68,.92,1,.97,.7,.36,0])
  if royal:
   D=cos(8*a+.14)
   r=.63+f*(.921+.125*D)
   y=.07-.13*f+.084*sin(3*a)*f+f**3*(.19+.50*sin(a)**2+.127*D)
  else:
   r=.62+f*.78
   y=.06-.13*f+.061*sin(3*a)*f
  return r*sin(a),y-.079*cl(8*v-4),r*cos(a)
 def paint(u,v):
  a=(u-.5)*2*pi
  t=mn(v,1-v)*2
  if royal:
   p=abs(((u+.14/16/pi)*8+.5)%1-.5)*2
   c=mix('a3291a','ffca21',.35+.81*t-.51*p+.078*cos(20*p+t*4))
   c=line(c,'fef69b',p,.043)
   c=line(c,'ffe388',p-.4*sin(t*2.7),.04)
   c=ink(c,'87233b',abs(v-.50)-.056)
   return line(c,'ffed88',abs(v-.5)-.068,.013)
  c=mix('96351c','ffdd69',.4+.41*t+.14*cos(4*a)+.043*sin(155*v))
  c=ink(c,'144958',abs(v-.5)-.106)
  return seam(c,u,v-.43)
 patch((0,160,512,145),64 if royal else 40,8,brim,paint,True)
 if not royal:
  def net(u,v):
   a=1.03+u*(2*pi-2.06)+.095*(1-v)*cos(pi*u)
   r=1.312-.15*(1-v)**2+.042*sin(31*pi*u)*sin(pi*v)
   return r*sin(a),-.096+.054*sin(3*a)-(1-v)*(.67+.38*sin(pi*u)+.064*sin(7*pi*u)),r*cos(a)
  def lace(u,v):
   x=u*22;y=v*6
   d=mn(abs((x+y)%1-.5),abs((x-y)%1-.5))
   edge=mn(u,1-u)
   hem=(v<.098)|(edge<.021)
   c=mix('11374b','32a593',.29+.23*sin(30*pi*u)+.4*v)
   c=mix(c,'ffb328',hem)
   return line(c,'ffed8d',v-.067,.016),hem|(d<.12)
  patch((0,305,512,115),40,4,net,lace)
 for s in [-1,1]:
  def stem(u,v):
   t=u*2*pi
   return s*(.37+.44*v**1.8)+.039*sin(t),.682+(.638 if royal else .496)*sin(1.46*v),.051*cos(t)+.08*v
  patch((0,420,128,92),8,7,stem,lambda u,v:mix('2f102e','8a4635',u),True)
  gem((128,420,128,92),(.81*s,1.31 if royal else 1.176,.08),(.136,.14,.134),('b32c0c','ffec4b'),10)
 if royal:
  gem((256,420,256,92),(0,.29,.85),(.154,.191,.114),('a83a0a','ffda31'))
 save('bee'+str(level),'covered',cutout=not royal)

rad=PchipInterpolator([.15,.34,.6,.84,1.1,1.34,1.54,1.73,1.92],[.71,.895,1.015,1.044,1.006,.921,.815,.683,.565])
def wrap(a,y,d=0):
 r=rad(y)+.038+d
 return r*sin(a),y-1.73,r*.972*cos(a)
def lucha(L):
 start()
 lo,hi=[(),('901534','fa4334'),('004363','08cc9f'),('9c002e','ff293c'),('2d1049','9445c0'),('45104f','c11545')][L]
 def trim(u,v):
  c=mix('674035','fff7cd',v*1.5) if L==1 else mix('b7310c','ffce2d',v*1.32)
  return line(c,'fffec1',v-.78,.13)
 def mask(u,v):
  a=abs((u-.5)*2*pi);y=.42+1.4*v
  e=H((a-.385)/.247,(y-1.09)/.316)
  low=.52+.303*cl((.74-a)*2.4)+.09*abs(sin(4*a))
  if L==1:low=.776+.15*G(a,.23)
  c=fabric(lo,hi,u,v)
  if L==4:
   x=a*6+.19*sin(y*18);b=y*6+.11*cos(a*20)
   c=ink(c,'2b153c',abs(H(x%1-.5,b%1-.5)-.29)-.104)
  t=alloy(u,v) if L>1 else 'fff0ba'
  c=ink(c,'221540',mn(e-1.43,y-low-.094))
  c=ink(c,t,e-1.27)
  c=line(c,t,y-low-.064,.019)
  c=ink(c,'201438',e-1.08)
  c=line(c,t,y-1.694,.029)
  if L==1:
   c=seam(c,u,v-.874)
   c=ink(c,'322356',a-.082)
   c=line(c,'ffefb4',a-.085,.014)
  if L==2:
   p=abs((a*1.37)%1-.5)
   c=ink(c,'fff29a',mx(.72-a,abs(y-1.25+.79*p)-.084))
  if L>=3:
   c=ink(c,t,mx(.698-a,abs(y-1.03+.32*sin(3*a))-.069))
   c=ink(c,t,abs(a-1.55)+.58*abs(y-1.17)-.185)
  if L==5:
   c=ink(c,'12dbc7',mx(.78-a,abs(y-.92+.32*sin(3*a))-.046))
  # Back lacing
  c=ink(c,'291835',pi-a-.145)
  c=ink(c,'f9bb52',mx(pi-a-.113,abs(abs((y*5)%1-.5)-(pi-a)*3.9)-.092))
  return c,(e>1)&(y>low)&(y<1.761)
 patch((0,0,512,300),52,12,lambda u,v:wrap((u-.5)*pi*2,.42+1.4*v),mask,True)
 for s in [-1,1]:
  def rim(u,v):
   t=u*2*pi
   return wrap(s*(.385+(.279+.024*cos(v*pi))*sin(t)),1.09+(.359+.026*cos(v*pi))*cos(t),.008+.033*sin(v*pi))
  patch((0,300,220,78),24,3,rim,trim,True)
  if L==2:
   def flash(u,v):
    x=np.interp(u,[0,.425,.515,1],[.63,.99,.957,1.36])
    y=np.interp(u,[0,.425,.515,1],[1.17,1.57,1.35,1.96])
    w=.115*(1.04-u**3)
    return s*(x-(v-.5)*w),y-1.73+2.1*(v-.5)*w,.817-.58*u+.071*sin(pi*v)
   patch((220,300,292,78),24,4,flash,trim)
  if L==3 or L==5:
   for j in range(2):
    def flame(u,v):
     a=.57+.78*u-.05*j
     h=1.14+.22*j+.25*u+.19*u**4+(.24*v-.12)*(.02+sin(pi*u)**.56)
     return wrap(s*a,h,.024+.075*sin(pi*v)*sin(pi*u)+.13*u**4)
    patch((220,300,292,78),10,3,flame,trim)
  if L==4:
   def ear(u,v):
    a=2*pi*u;r=.024+.245*(1-v**1.8)
    return s*(.56+.267*v)+r*sin(a),-.276+.86*v-.12*sin(a)*s*(1-v),.317+.19*cos(a)*(1.08-v**2)-.141*v
   def spots(u,v):
    t=mn(u,1-u)
    c=fabric(lo,hi,u,v)
    c=ink(c,alloy(u,v),t-.213+.098*v)
    return ink(c,'e65758',t-.149+.116*v)
   patch((220,300,292,78),20,6,ear,spots,True)
   leaf((0,378,200,134),(.68*s,-.655,.88),(.168*s,-.448,-.048),.091,-s*.037,cream,s,.058,False)
  if L==5:
   for j in range(4):
    leaf(((j%2)*100,378+(j//2)*67,100,67),(.75*s,-.42+.096*j,.535),((.73-.086*j)*s,.35+.221*j,-.39),.148,.06*s,[red,cream,teal,blue][j],s,.11,False)
 if L>=3:
  def badge(u,v):
   return wrap((u-.5)*(.46*sin(pi*v)+.004),1.275+.554*v,.04+.133*sin(pi*u)*sin(pi*v))
  patch((200,378,185,134),8,8,badge,lambda u,v:mix(trim(u,v),'0bc6f0' if L!=4 else 'ff634d',cl((.32-abs(u-.5)-abs(v-.51))*60)))
 if L==5:
  for s in [-1,1]:
   leaf((385,378,127,134),(.082*s,-.13,.82),(.42*s,.394,-.18),.095,.092*s,cream,s,.06,False)
 save('lucha'+str(L),'out')
if __name__=='__main__':
 for maker in (pirate,bee,lucha):
  for L in range(1,6):maker(L)
