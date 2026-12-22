"""Build the static walnut from its painted elevation. Run with Python and NumPy."""
import json
import struct
from pathlib import Path

import numpy as np

ROOT = Path(__file__).parent
positions, uvs, indices = [], [], []


def vertex(point, pixel):
    positions.append(point)
    uvs.append((pixel[0]/1254, pixel[1]/1254))
    return len(positions)-1


def join(outer, inner):
    for i in range(len(outer)):
        j = (i+1) % len(outer)
        indices.extend((outer[i], inner[i], outer[j], outer[j], inner[i], inner[j]))


def fan(loop, center, reverse=False):
    for i,a in enumerate(loop):
        b = loop[(i+1)%len(loop)]
        indices.extend((a,b,center) if reverse else (a,center,b))


# Cross sections around the line from stalk to lock. Offset the shoulders
# so the two lobes split above the door and tuck into the soil at the foot.
angles = np.arange(12)*np.pi/6
shoulder = [(0,72),(24,80),(43,64),(51,39),(46,14),(29,2),
            (0,-2),(-29,1),(-48,14),(-54,39),(-45,66),(-23,84)]


def walnut(scale, z):
    loop = []
    for i,(x,y) in enumerate(shoulder):
        depth = z + (4 if i in (1,11,4,8) else 0)
        loop.append(vertex((x*scale,37+(y-37)*scale,depth),
                           (941+x*5.3*scale,330-(y-37)*6*scale)))
    return loop


def circle(radius, z, paint_radius):
    return [vertex((radius*np.sin(a),35+radius*np.cos(a),z),
                   (313+paint_radius*np.sin(a),307-paint_radius*.98*np.cos(a)))
            for a in angles]


back = walnut(.62,-38)
belly = walnut(1,-6)
front = walnut(.88,21)
fan(back,vertex((0,38,-45),(941,324)),True)
join(back,belly)
join(belly,front)
socket = [vertex((34*np.sin(a),35+34*np.cos(a),29),
                 (941+151*np.sin(a),330-165*np.cos(a))) for a in angles]
join(front,socket)

# The collar rolls forward over the door. Split the UVs at the metal seam.
rim = circle(34,29,303)
crest = circle(31,35,278)
door = circle(27,27,250)
join(rim,crest)
join(crest,door)
fan(door,vertex((0,35,27),(313,307)))

# Separate banks of soil wrap the lower flanks, farther forward at the feet.
for side in (-1,1):
    shape = [(35,39,-9),(54,45,-12),(68,32,-6),(77,12,4),
             (81,-2,17),(53,-2,30),(34,-2,32),(39,18,23)]
    outline = [vertex((side*x,y,z),(28+(x-34)*12,1205-y*12)) for x,y,z in shape]
    fan(outline,vertex((side*54,22,23),(288,936)),side<0)
    # A pair of folded leaves sprouts out of the damp seam on each side.
    for dx,dy in ((9,26),(24,13)):
        x = 46 if side==1 else 49
        base = vertex((side*x,17,25),(940,1224))
        ridge = vertex((side*(x+dx*.5),18+dy*.58,31),(941,955))
        tip = vertex((side*(x+dx),17+dy,24),(941,650))
        left = vertex((side*(x+dx*.5-dy*.29),17+dy*.5+dx*.29,25),(790,953))
        right = vertex((side*(x+dx*.5+dy*.29),17+dy*.5-dx*.29,25),(1090,953))
        fan([left,tip,right,base],ridge,side<0)

# A low stone sill closes the space beneath the circular door.
sill = [vertex((x,y,z),(314+x*6,1180-y*14)) for x,y,z in
        [(-42,10,24),(-22,13,27),(0,6,31),(22,13,27),(42,10,24),
         (44,-5,36),(0,-5,40),(-44,-5,36)]]
fan(sill,vertex((0,2,38),(314,1152)))

pos = np.asarray(positions,dtype='<f4')
faces = np.asarray(indices,dtype='<u2').reshape(-1,3)
tri = pos[faces]
cross = np.cross(tri[:,1]-tri[:,0],tri[:,2]-tri[:,0])
assert np.all(np.linalg.norm(cross,axis=1)>0)
normals = np.zeros_like(pos)
for corner in faces.T:
    np.add.at(normals,corner,cross)
normals /= np.linalg.norm(normals,axis=1)[:,None]
blob, views, access = bytearray(), [], []


def chunk(data):
    blob.extend(bytes(-len(blob)%4))
    views.append(dict(buffer=0,byteOffset=len(blob),byteLength=len(data)))
    blob.extend(data)
    return len(views)-1


for array,kind,component in [(pos,'VEC3',5126),(normals,'VEC3',5126),
                              (np.asarray(uvs,dtype='<f4'),'VEC2',5126),(faces.ravel(),'SCALAR',5123)]:
    entry = dict(bufferView=chunk(array.tobytes()),componentType=component,count=len(array),type=kind)
    if array is pos:
        entry.update(min=pos.min(0).tolist(),max=pos.max(0).tolist())
    access.append(entry)
image = chunk((ROOT/'vault.png').read_bytes())
doc = dict(asset=dict(version='2.0'),scene=0,scenes=[dict(nodes=[0])],nodes=[dict(name='Walnut vault',mesh=0)],
           meshes=[dict(primitives=[dict(attributes=dict(POSITION=0,NORMAL=1,TEXCOORD_0=2),indices=3,material=0)])],
           materials=[dict(doubleSided=True,pbrMetallicRoughness=dict(baseColorTexture=dict(index=0),metallicFactor=0,roughnessFactor=.83))],
           textures=[dict(source=0)],images=[dict(bufferView=image,mimeType='image/png')],
           buffers=[dict(byteLength=len(blob))],bufferViews=views,accessors=access)
header = json.dumps(doc,separators=(',',':')).encode()
header += b' '*(-len(header)%4)
blob.extend(bytes(-len(blob)%4))
(ROOT/'vault.glb').write_bytes(struct.pack('<4sIIII',b'glTF',2,28+len(header)+len(blob),len(header),0x4e4f534a)
                              +header+struct.pack('<I4s',len(blob),b'BIN\0')+blob)
print(f'{len(faces)} triangles')
