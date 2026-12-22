"""Rebuild the Crossroads Camp models and paired preview with numpy and Pillow."""
import io
import json
import struct
from pathlib import Path

import numpy as np
from PIL import Image

ROOT = Path(__file__).parent
PI = np.pi


def paint(cool):
    """Two atlas panels, each running from the curled tail to the cut lip."""
    row, col = np.mgrid[:256, :512]
    # Leave four edge texels for mip filtering. Paint in the same tail-to-lip
    # coordinates as the mesh, with separate pigments for rind and pith.
    t = np.clip((col % 256 - 4) / 247, 0, 1)
    u = np.clip((row - 4) / 247, 0, 1)
    side = abs(2*u-1)
    curve = t - .38*side**.68 + .045*np.sin(7*side+2*t)
    rind = np.array([87, 141, 75] if cool else [173, 73, 49])
    pith = np.array([166, 150, 86] if cool else [187, 122, 65])
    # Broad overlapping papery scales. Lighter broken margins catch the
    # light above a narrow shadow, like the folded leaves in the camp study.
    exterior = 18*(1-side) - 22*side**3
    for end in (.29,.62,.91):
        d = curve-end
        exterior += 26*np.exp(-((d+.017)/.023)**2) - 35*np.exp(-((d-.013)/.029)**2)
    keel = np.exp(-(side/.033)**2)
    exterior += 31*keel
    # Curved inner ribs radiate from the pod seam. The gaps deepen toward
    # the tail; preserve an unbroken shadow pocket inside the doorway.
    phase = 4.1*(side + .28*(1-t)**1.3) + .09*np.sin(9*t+side*4)
    rib = np.cos(2*PI*phase)
    lining = 37*np.maximum(0,rib)**4 - 22*np.maximum(0,np.cos(2*PI*phase+.95))**4
    lining -= 110*(1-t)**.84
    fibres = 3*np.sin(132*side + 17*t + 1.1*np.sin(12*t+7*side))
    field = np.where(col < 256, exterior, lining) + fibres
    field += 35*np.exp(-((1-t)/.035)**2)
    base = np.where((col < 256)[..., None], rind, pith)
    shell_image = Image.fromarray(np.clip(base + field[..., None], 0, 255).astype('uint8'))
    from PIL import ImageDraw
    brush = ImageDraw.Draw(shell_image)
    if not cool:
        # A roughly cut indigo patch, whipstitched onto the outward panel.
        brush.polygon([(108,173),(150,168),(156,201),(114,209)], fill='#494f52')
        brush.polygon([(111,175),(148,171),(153,199),(116,206)], fill='#456779')
        for x in (116,126,136,146):
            y = 174-(x-116)//7
            brush.line((x,y-3,x+2,y+4),fill='#ead2a0',width=2)
            brush.line((x+3,y+27,x+5,y+33),fill='#d6b889',width=2)
    else:
        # A hand-painted sprig marks the shelter where leaves are drying.
        brush.line([(116,86),(133,68),(146,49)],fill='#ead39b',width=4)
        for x,y in ((124,76),(134,63)):
            brush.polygon([(x,y),(x-11,y-4),(x-12,y-13),(x-3,y-8)],fill='#decb8e')
            brush.polygon([(x+2,y-2),(x+13,y-4),(x+18,y-13),(x+6,y-10)],fill='#f0d8a0')
    atlas = np.empty((256,512,3), dtype='uint8')
    atlas[:224] = shell_image.resize((512,224), Image.Resampling.LANCZOS)
    # Four padded trim swatches: twisted vine, worn stake, cloth and dried leaf.
    v,x = np.mgrid[:32,:128]
    for slot,pigment in enumerate(([143,107,49],[111,77,47],
                                    [67,159,170] if not cool else [221,161,70],
                                    [234,174,73] if not cool else [191,115,63])):
        if slot == 0:
            detail = 26*np.cos(x*.43+v*.22) + 14*np.cos(v*.17)
        elif slot == 1:
            detail = 13*np.sin(v*.7+x*.05)
        elif slot == 2 and not cool:
            detail = np.where((x>32)&(x<47),48,0) + 5*np.sin(v*.85)
        else:
            detail = 26*np.exp(-((v-16)/2)**2) + 11*np.cos(x*.16-abs(v-16)*.35)
        atlas[224:,slot*128:(slot+1)*128] = np.clip(np.array(pigment)+detail[...,None],0,255)
    return atlas


def shell(cool):
    pts, uv, faces = [], [], []
    # Four measured cross-sections: dry stalk, shoulder, folded crown, lip.
    # Each section has six spans from ground to ridge and back to ground.
    sections = [(0, .055, .07, 13), (.32, .69, .61, 0),
                (.69, 1, 1, 0), (1, .88, .86, 0)]
    profile = [(1,0), (.87,.39), (.47,.72), (0,1),
               (-.42,.77), (-.85,.43), (-1,0)]
    sign = -1 if cool else 1
    for inner in (False, True):
        for j,(t,span,rise,lift) in enumerate(sections):
            for k,(side,arch) in enumerate(profile):
                width = (46 if cool else 53)*span
                height = (85 if cool else 73)*rise
                x = width*side*(.94 if inner else 1) + sign*8*t*arch
                y = height*arch*(.95 if inner else 1) + lift
                z = -69+112*t + (20*arch**3 - 8*abs(side)*arch)*t**3
                yaw = sign*.71
                pts.append((x*np.cos(yaw)+z*np.sin(yaw), y, z*np.cos(yaw)-x*np.sin(yaw)))
                uv.append(((int(inner)*256+4.5+247*t)/512,(4.5+247*k/6)/256))
                if j and k:
                    n = len(pts)-1
                    quad = [n-8,n-7,n,n-1]
                    if inner:
                        quad.reverse()
                    faces.extend([quad[:3], [quad[0],quad[2],quad[3]]])
    # Only the split lip needs visible thickness. The feet intersect terrain.
    # Give its cut surface its own strip of pale rind, away from the atlas seam.
    lip = len(pts)
    for k in range(7):
        for index,tex_x in ((21+k,251.5),(49+k,246.5)):
            pts.append(pts[index])
            uv.append((tex_x/512,(4.5+247*k/6)/256))
        if k:
            n = lip+2*k
            faces.extend([[n-2,n,n-1],[n,n+1,n-1]])
    uv = [(u,v*224/256) for u,v in uv]

    def ribbon(path, widths, slot):
        # A fixed strip in the scenery plane. The slight twist in Z catches
        # light. Both windings have separate normals for rear inspection.
        path = np.asarray(path, dtype=float)
        tangents = np.gradient(path, axis=0)
        edges = np.column_stack((-tangents[:,1], tangents[:,0], .2*tangents[:,0]))
        edges /= np.linalg.norm(edges,axis=1)[:,None]
        for back in (False,True):
            start = len(pts)
            for j,(point,edge,width) in enumerate(zip(path,edges,widths)):
                for flank in (-1,1):
                    pts.append(point+flank*edge*width/2)
                    uv.append(((128*slot+4+j*119/(len(path)-1))/512,
                               (240+flank*11)/256))
                if j:
                    a = start+2*j-2
                    for tri in ([a,a+2,a+1],[a+1,a+2,a+3]):
                        faces.append(tri[::-1] if back else tri)

    # Lash the line to the visible crown. A forked twig stakes the loose end
    # outside the shell; keepsakes hang on the span clear of the entrance.
    crown = np.asarray(pts[17])
    stake = np.array([-sign*75, 18, 29])
    elbow = crown*.40 + stake*.60 + [0,-5,6]
    ribbon([crown,elbow,stake], [3.8,3.1,3.4], 0)
    ribbon([stake+[sign*4,-18,0], stake, stake+[-sign*2,6,0]], [4.5,4,2], 1)
    ribbon([stake,stake+[sign*6,5,0]], [3,1.4], 1)
    for n,t in enumerate((.28,.68)):
        tie = (1-t)*elbow + t*stake
        if cool:
            # Two bunches of drying seed leaves tied by their stems.
            neck = tie+[0,-5,.7]
            ribbon([tie,neck], [1.8,2.4], 0)
            for dx in (-4,4):
                ribbon([neck,neck+[dx,-6,1],neck+[dx*1.6,-13+n*2,1]],
                       [1.6,6.6,.8], 2+n)
        else:
            # Uneven strips of salvaged cloth with a pale woven stripe.
            ribbon([tie,tie+[1,-6,1],tie+[4,-14+n*3,2]], [8,7,1], 2+n)
    return np.array(pts), np.array(uv), np.array(faces)


def export(name, pos, uv, faces, atlas):
    normals = np.zeros_like(pos)
    triangles = pos[faces]
    area = np.cross(triangles[:,1]-triangles[:,0], triangles[:,2]-triangles[:,0])
    for corner in faces.T:
        np.add.at(normals, corner, area)
    normals /= np.maximum(1e-10, np.linalg.norm(normals, axis=1)[:,None])
    data, views, accessors = bytearray(), [], []

    def append(payload):
        data.extend(bytes(-len(data)%4))
        views.append(dict(buffer=0, byteOffset=len(data), byteLength=len(payload)))
        data.extend(payload)
        return len(views)-1

    for arr, kind, dtype, component in [(pos,'VEC3','<f4',5126),(normals,'VEC3','<f4',5126),
                                         (uv,'VEC2','<f4',5126),(faces.ravel(),'SCALAR','<u2',5123)]:
        acc = dict(bufferView=append(arr.astype(dtype).tobytes()), componentType=component, count=len(arr), type=kind)
        if arr is pos:
            acc.update(min=pos.min(0).tolist(), max=pos.max(0).tolist())
        accessors.append(acc)
    png = io.BytesIO()
    Image.fromarray(atlas).save(png, format='PNG')
    image = append(png.getvalue())
    primitive = dict(attributes=dict(POSITION=0,NORMAL=1,TEXCOORD_0=2), indices=3, material=0)
    doc = dict(asset=dict(version='2.0'), scene=0, scenes=[dict(nodes=[0])], nodes=[dict(mesh=0,name=name)],
               meshes=[dict(primitives=[primitive])], buffers=[dict(byteLength=len(data))], bufferViews=views,
               accessors=accessors, images=[dict(bufferView=image,mimeType='image/png')], textures=[dict(source=0)],
               materials=[dict(pbrMetallicRoughness=dict(baseColorTexture=dict(index=0), metallicFactor=0,roughnessFactor=.92))])
    header = json.dumps(doc,separators=(',',':')).encode()
    header += b' '*(-len(header)%4)
    data.extend(bytes(-len(data)%4))
    (ROOT/(name+'.glb')).write_bytes(struct.pack('<4sIIII',b'glTF',2,28+len(header)+len(data),len(header),0x4e4f534a)
                                      +header+struct.pack('<I4s',len(data),b'BIN\0')+data)
    return normals


def preview(items, elevation=15, turn=0, scale=2.1, finish="paint"):
    tilt = np.deg2rad(elevation)
    yaw = np.deg2rad(turn)
    canvas = np.full((300, 840, 3), [41,54,57], dtype='uint8')
    light = np.array([-.35,.7,.62])
    for i,(pos,uv,faces,atlas,normals) in enumerate(items):
        rotation = np.array([[np.cos(yaw),0,-np.sin(yaw)], [0,1,0], [np.sin(yaw),0,np.cos(yaw)]])
        pos = pos @ rotation
        normals = normals @ rotation
        screen = np.column_stack((220+400*i+scale*pos[:,0], 215-scale*(pos[:,1]*np.cos(tilt)-pos[:,2]*np.sin(tilt))))
        depth = pos[:,1]*np.sin(tilt)+pos[:,2]*np.cos(tilt)
        zbuffer = np.full(canvas.shape[:2], -np.inf)
        for f in faces:
            a,b,c = screen[f]
            matrix = np.column_stack((b-a,c-a))
            if np.linalg.det(matrix) >= -.001:
                continue
            lo = np.floor(screen[f].min(0)).astype(int)
            hi = np.minimum(np.ceil(screen[f].max(0)).astype(int), [839,299])
            lo = np.maximum(lo, [0,0])
            y,x = np.mgrid[lo[1]:hi[1]+1,lo[0]:hi[0]+1]
            v,w = np.linalg.inv(matrix) @ np.vstack((x.ravel()+.5-a[0],y.ravel()+.5-a[1]))
            keep = (v>=0)&(w>=0)&(v+w<=1)
            z = (1-v-w)*depth[f[0]] + v*depth[f[1]] + w*depth[f[2]]
            keep &= z > zbuffer[y.ravel(),x.ravel()]
            zbuffer[y.ravel()[keep],x.ravel()[keep]] = z[keep]
            weights = np.array([1-v-w,v,w])[:,keep].T
            tex = (weights@uv[f]*[512,256]).astype(int)
            shade = .75+.29*(weights@normals[f]@light)
            colors = atlas[tex[:,1],tex[:,0]]
            if finish in ('clay','wire'):
                colors = np.full(colors.shape, 184)
                if finish == 'wire':
                    edge = weights.min(axis=1) < .025
                    colors[edge] = 45
            elif finish == 'uv':
                colors = np.where(((tex[:,0]//16+tex[:,1]//16)%2)[:,None], 190, 90)
            canvas[y.ravel()[keep],x.ravel()[keep]] = np.clip(colors*shade[:,None],0,255)
    return Image.fromarray(canvas)


if __name__ == '__main__':
    items = []
    for cool,name in enumerate(('warm','cool')):
        pos,uv,faces = shell(cool)
        atlas = paint(cool)
        normals = export(name,pos,uv,faces,atlas)
        items.append((pos,uv,faces,atlas,normals))
    preview(items).save(ROOT/'Pair.png')
    from PIL import ImageDraw
    sheet = Image.new('RGB', (840, 3*172), '#293639')
    checks = [('Paint / 1x, flat',0,0,'paint'), ('Clay / 45 degrees',45,0,'clay'),
              ('Wire / camp view',15,0,'wire'), ('UV / side',15,90,'uv'),
              ('Paint / rear',15,180,'paint'), ('Paint / low view',-20,0,'paint')]
    for index,(label,angle,turn,finish) in enumerate(checks):
        view = preview(items,angle,turn,1,finish)
        pair = Image.new('RGB',(420,172),'#293639')
        for i in range(2):
            left = 115+400*i
            pair.paste(view.crop((left,82,left+210,254)),(210*i,0))
        ImageDraw.Draw(pair).text((6,5),label, fill='#ecdec2')
        sheet.paste(pair,((index%2)*420,(index//2)*172))
    sheet.save(ROOT/'Review.png')
