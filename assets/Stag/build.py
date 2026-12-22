"""Paint a UV atlas and fit low-poly meshes to Tarn's animated pivots."""
import io
import json
import struct
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw

ROOT = Path(__file__).parent
# Atlas rectangles in pixels, top left first. Leave gutters around cutouts.
HEAD = (4, 4, 508, 220)
BELLY = (4, 228, 252, 356)
WING = (260, 228, 380, 396)
HORN = (388, 228, 508, 396)
ARM = (4, 364, 120, 508)
FOOT = (128, 364, 248, 508)
FEELER = (260, 404, 380, 508)
LEG = (388, 404, 508, 508)


def shell(head):
    # Longitude zero faces forward. Paint the light break, undercuts and
    # markings on the surface so they stay registered when the head turns.
    w, h = (256, 112) if head else (128, 68)
    y, x = np.mgrid[:2*h, :2*w]
    u = (x-w)/(w-4)
    v = (y-4)/(2*h-8)
    front = np.maximum(0, np.cos(np.pi*u))
    if head:
        edge = .48 - .09*front**3 + .025*np.cos(6*np.pi*u)
        shine = np.exp(-((u+.13)/.13)**2 - ((v-.23)/.09)**2)
        value = 39*np.cos(v*7-1) + 59*shine + 10*np.cos(u*22)*np.clip((v-.19)*10,0,1)
        value += 46*np.exp(-((v-edge+.036)/.012)**2)
        value -= 34*np.exp(-((v-edge+.008)/.012)**2)
        cap = [27,157,144] + value[...,None]*[.7,1,.85]
        mask = [21,17,39] + (18*(1-front)+12*np.cos(v*15))[...,None]*[.5,.8,1]
        rgb = np.where((v<edge)[...,None], cap, mask)
        for side in (-1,1):
            # Amber eyes, recessed sockets and a small reflected highlight.
            dx = u*side-.164-.14*(v-.63)
            r = np.hypot(dx/.072,(v-.615)/.135)
            rgb[r<1.24] = [9,10,26]
            rgb[r<1] = [250,137,29]
            rgb[r<.81] = [255,220,83]
            rgb[np.hypot((dx+.009)/.038,(v-.575)/.083)<1] = [255,255,204]
            for p,q,radius in [(.31,.31,.025),(.36,.29,.014),(.075,.29,.014)]:
                rgb[np.hypot(u*side-p,(v-q)*.6)<radius] = [137,245,199]
        rgb[((u+.13)/.056)**2+((v-.22)/.021)**2<1] = [184,255,228]
    else:
        band = (v*3.5+.35*(1-front))%1
        value = 30*np.sin(band*3.14) - 60*(band>.77) + 28*(band<.1)
        value -= 60*(1-front) + 55*np.maximum(0,.45-v)
        rgb = [26,100,102] + value[...,None]*[.55,1,.91]
    return Image.fromarray(np.clip(rgb,0,255).astype('uint8'))


def atlas():
    image = Image.new('RGBA',(512,512))
    image.paste(shell(True),(0,0))
    image.paste(shell(False),(0,224))
    ink, blue, jade, mint = '#15152d','#354564','#177e79','#64d9b1'

    def brush(rect):
        x,y,x1,y1 = rect
        tile = Image.new('RGBA',(x1-x,y1-y))
        return tile, ImageDraw.Draw(tile)

    tile,d = brush(WING)
    d.ellipse((4,4,115,163),fill=ink)
    d.ellipse((10,7,112,154),fill='#104458')
    d.ellipse((16,9,112,136),fill=jade)
    d.arc((19,13,109,148),190,295,fill=mint,width=5)
    for x,y,r in [(50,53,15),(65,102,12),(83,76,5)]:
        d.ellipse((x-r,y-r,x+r,y+r),fill='#ffb641')
        d.arc((x-r,y-r,x+r,y+r),185,297,fill='#fff497',width=4)
    image.paste(tile,WING[:2])

    tile,d = brush(HORN)
    d.polygon([(14,161),(64,162),(103,91),(108,50),(52,4),(67,53),
               (59,70),(8,58),(44,99)],fill=ink)
    d.polygon([(64,15),(102,53),(95,92),(48,148),(76,85),(77,53)],fill=blue)
    d.line([(68,21),(98,54),(94,75)],fill='#78aaa8',width=4)
    d.polygon([(18,64),(57,75),(49,84)],fill=jade)
    image.paste(tile,HORN[:2])

    tile,d = brush(FEELER)
    d.line([(4,96),(69,18),(91,45)],fill=ink,width=14,joint='curve')
    d.ellipse((76,33,115,79),fill=ink)
    d.ellipse((81,36,110,69),fill='#ffae33')
    d.ellipse((85,39,97,52),fill='#fff5a1')
    image.paste(tile,FEELER[:2])

    for rect in (ARM, LEG):
        tile,d = brush(rect)
        d.polygon([(5,8),(41,6),(104,48),(44,99),(22,96),(62,52)],fill=ink)
        d.line([(27,13),(93,50),(64,70)],fill=blue,width=9,joint='curve')
        if rect == ARM:
            d.ellipse((12,64,100,140),fill=ink)
            d.ellipse((19,68,95,124),fill=jade)
            d.arc((25,73,91,126),200,316,fill=mint,width=6)
            d.polygon([(36,108),(46,134),(44,108)],fill=ink)
        image.paste(tile,rect[:2])

    tile,d = brush(FOOT)
    d.polygon([(24,4),(78,5),(73,75),(29,92)],fill=ink)
    d.ellipse((5,48,114,139),fill=ink)
    d.ellipse((12,54,109,114),fill=blue)
    d.arc((21,60,104,113),190,294,fill='#659198',width=6)
    image.paste(tile,FOOT[:2])
    return image


def bark_sheet():
    y,x = np.mgrid[:512,:256]
    u,v = (x-125)/128,(y-213)/138
    r = np.hypot(u*1.65,v)
    grain = x+6*np.sin(y*.039+x*.024)+3*np.sin(y*.075-x*.02)
    grain += 58*u*np.exp(-2*r*r)
    phase = grain*.165+.6*np.sin(grain*.12+y*.019)
    value = 15*np.sin(phase)+8*np.cos(grain*.36)+4*np.sin(grain*.92)
    value -= 57*np.maximum(0,np.sin(phase))**10
    value += 38*np.maximum(0,np.sin(phase+.68))**12
    value += 41*np.sin(21*r+u)*np.clip((.83-r)*5,0,1)
    value -= 86*np.exp(-32*r*r)
    value += 18*(1-y/512)-20*u*u
    wood = [154,81,41]+value[...,None]*[1,.82,.51]
    # Cut the silhouette in alpha and paint the exposed inner bark at the lip.
    top = np.interp(x,np.linspace(0,255,13),[61,20,32,3,10,76,23,34,12,7,56,31,69])
    base = np.interp(x,np.linspace(0,255,11),[459,488,452,499,509,498,480,451,494,475,448])
    edge = np.minimum.reduce([y-top,base-y,x-6+4*np.sin(y*.08),249-x+3*np.sin(y*.06)])
    wood[edge<12] = [190,111,54]
    wood[edge<6] = [251,185,97]
    image = Image.fromarray(np.clip(wood,0,255).astype('uint8')).convert('RGBA')
    image.putalpha(Image.fromarray((edge>=0).astype('uint8')*255))
    d = ImageDraw.Draw(image)
    for x,y,r in [(23,38,17),(47,34,19),(65,21,15),(50,57,12),(78,43,9),
                  (218,462,18),(235,445,12),(196,468,10),(207,438,6)]:
        d.ellipse((x-r,y-r,x+r,y+r),fill='#485324')
        d.ellipse((x-r,y-r,x+r,y+r*.48),fill='#8db133')
        d.arc((x-r,y-r,x+r,y+r),189,302,fill='#daea68',width=4)
    return image


class Mesh:
    def __init__(self):
        self.points, self.uv, self.faces = [], [], []
        self.seams = []

    def strip(self, rect, columns, size=512):
        """Join top/bottom pairs into a folded, double-sided painted sheet."""
        x,y,x1,y1 = rect
        for i,(top,bottom) in enumerate(columns):
            u = (x+(x1-x)*i/(len(columns)-1))/size
            a = len(self.points)-2
            self.points.extend([top,bottom])
            self.uv.extend([(u,y/512),(u,y1/512)])
            if i:
                self.faces.extend([(a,a+1,a+2),(a+2,a+1,a+3)])

    def shell(self, rect, profile, n):
        """A closed volume with one longitudinal seam at the back."""
        x,y,x1,y1 = rect
        for k,(height,rx,rz) in enumerate(profile):
            start = len(self.points)
            pole = rx == 0
            for i in range(1 if pole else n+1):
                t = .5 if pole else i/n
                angle = (t-.5)*2*np.pi
                self.points.append((rx*np.sin(angle),height,rz*np.cos(angle)))
                self.uv.append(((x+t*(x1-x))/512,(y+k*(y1-y)/(len(profile)-1))/512))
            if not pole:
                self.seams.append((start,start+n))
            if k:
                for i in range(n):
                    a = start-n-1+i
                    b = start+i
                    if k == 1:
                        self.faces.append((start-1,b,b+1))
                    elif pole:
                        self.faces.append((a,start,a+1))
                    else:
                        self.faces.extend([(a,b,b+1),(a,b+1,a+1)])


def beetle():
    body, wings, left, right, head, horns, foot_l, foot_r = parts = [Mesh() for _ in range(8)]
    head.shell(HEAD, [(28,0,0),(25,12,11),(19,18,16),(10,18,17),(3,14,12),(-1,0,0)],12)
    body.shell(BELLY, [(17,0,0),(13,11,10),(5,12,11),(-3,9,8),(-6,0,0)],8)
    for s,hand,foot in [(-1,left,foot_l),(1,right,foot_r)]:
        wings.strip(WING, [((0,7,-11),(0,-21,-7)),((10*s,7,-12),(10*s,-21,-9)),
                           ((17*s,5,-3),(17*s,-18,-3))])
        horns.strip(HORN, [((2*s,18,7),(2*s,-6,5)),((12*s,18,9),(12*s,-6,7)),
                           ((19*s,18,6),(19*s,-6,4))])
        head.strip(FEELER, [((12*s,28,0),(12*s,17,0)),((29*s,28,-6),(29*s,17,-6))])
        hand.strip(ARM, [((-3*s,5,6),(-3*s,-11,10)),((4*s,5,6),(4*s,-11,10)),
                         ((11*s,5,0),(11*s,-11,3))])
        body.strip(LEG, [((7*s,5,4),(7*s,-6,9)),((19*s,5,1),(19*s,-6,4))])
        foot.strip(FOOT, [((-5,5,2),(-5,-8,6)),((0,5,3),(0,-8,10)),((7,5,1),(7,-8,5))])
    return parts


def sheet():
    m = Mesh()
    # The shoulders of the bow stay visible when the shield lies edge-on.
    m.strip((0,0,256,512), [((x,33,z),(x,-33,z)) for x,z in
                             [(-18,-5),(-12,2),(0,5),(12,2),(18,-5)]],256)
    return [m]


def export(name, parts):
    src = (ROOT.parent/'Tarn'/(name+'.glb')).read_bytes()
    end = 20+struct.unpack_from('<I',src,12)[0]
    doc = json.loads(src[20:end])
    binary = src[end+8:]
    replacements = {}
    bark = name == 'shield'
    for mesh, part in zip(doc['meshes'],parts,strict=True):
        p = np.array(part.points,dtype='<f4')
        f = np.array(part.faces,dtype='<u2')
        uv = np.array(part.uv,dtype='<f4')
        normals = np.zeros_like(p)
        a,b,c = p[f].transpose(1,0,2)
        area = np.cross(b-a,c-a)
        for ids in f.T:
            np.add.at(normals,ids,area)
        for first,last in part.seams:
            normals[first] = normals[last] = normals[first]+normals[last]
        normals /= np.linalg.norm(normals,axis=1)[:,None]
        assert np.isfinite(normals).all()
        prim, = mesh['primitives']
        for key,data in [('POSITION',p),('NORMAL',normals),('TEXCOORD_0',uv),('indices',f.ravel())]:
            acc = doc['accessors'][prim['indices'] if key=='indices' else prim['attributes'][key]]
            acc['count'] = len(data)
            if 'min' in acc:
                acc.update(min=data.min(0).tolist(),max=data.max(0).tolist())
            replacements[acc['bufferView']] = data.tobytes()
    png = io.BytesIO()
    doc["materials"][0].update(doubleSided=True,alphaMode="MASK",alphaCutoff=.45)
    (bark_sheet() if bark else atlas()).save(png,'PNG')
    replacements[doc['images'][0]['bufferView']] = png.getvalue()
    out = bytearray()
    for i,view in enumerate(doc['bufferViews']):
        offset = view['byteOffset']
        chunk = replacements.get(i,binary[offset:offset+view['byteLength']])
        view.update(byteOffset=len(out),byteLength=len(chunk))
        out.extend(chunk)
        out.extend(bytes(-len(out)%4))
    doc['buffers'][0]['byteLength'] = len(out)
    header = json.dumps(doc,separators=(',',':')).encode()
    header += b' '*(-len(header)%4)
    (ROOT/(name+'.glb')).write_bytes(struct.pack('<4sIIII',b'glTF',2,28+len(header)+len(out),len(header),0x4e4f534a)
                                     +header+struct.pack('<I4s',len(out),b'BIN\0')+out)
    print(name, sum(len(m.faces) for m in parts), 'triangles')


if __name__ == '__main__':
    export('shieldbearer',beetle())
    export('shield',sheet())
