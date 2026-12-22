"""Generate the Lookout Outpost library from the painted atlas with NumPy."""
import json
import struct
from pathlib import Path
import numpy as np

ROOT = Path(__file__).parent
REED = (12, 14, 609, 610)
POD = (642, 14, 1240, 610)
ROPE = (10, 639, 615, 776)
GOLD = (10, 793, 615, 920)
WOOD = (10, 943, 615, 1075)
SHADE = (10, 1106, 615, 1230)
CLOTH = (640, 635, 1241, 1240)
positions, uvs, faces = [], [], []


def vertex(point, tile, u, v):
    x, y, right, bottom = tile
    positions.append(point)
    uvs.append(((x + u*(right-x))/1254, (y + v*(bottom-y))/1254))
    return len(positions)-1


def strip(rows, tile):
    """Fixed two-sided sheets for ladder and cloth, with a fold at each row."""
    for i, (a,b) in enumerate(rows):
        v = 1-i/(len(rows)-1)
        n = vertex(a,tile,0,v)
        vertex(b,tile,1,v)
        if i:
            faces.extend([(n-2,n-1,n),(n,n-1,n+1)])


def tube(rows, sides, tile, depth=1):
    # Sections run from foot to tip. Close the back with a split UV seam.
    for i,(x,y,z,r) in enumerate(rows):
        for k in range(sides+1):
            a = (2*k/sides-1)*np.pi
            point = (x+r*np.sin(a),y,z+depth*r*np.cos(a))
            n = vertex(point,tile,k/sides,1-i/(len(rows)-1))
            if i and k:
                faces.extend([(n-sides-2,n-sides-1,n-1),(n-1,n-sides-1,n)])


# Reed splits above its binding, then flares around the bowl into two roof posts.
tube([(0,-3,-6,24),(-6,30,-6,16),(-4,53,-6,15)],6,REED)
tube([(-5,41,-6,18),(-4,51,-6,17)],4,ROPE)
for side in (-1,1):
    tube([(-4+side*7,48,-6,9),(side*21,72,-5,8),
          (side*36,101,-3,7),(side*34,155,-2,4)],4,REED)
    tube([(side*35,120,-2,7),(side*35,127,-2,7)],4,ROPE)
    strip([((side*14-2,0,37),(side*14+2,0,37)),
           ((side*12-2,119,33),(side*12+2,119,33)),
           ((side*12-2,119,26),(side*12+2,119,26))],WOOD)
for y in range(8,115,13):
    width = 17-y*.02
    z = 38-y*.033
    strip([((-width,y,z),(width,y,z)),((-width,y+4,z+1),(width,y+4,z+1))],GOLD)

# Recessed dark interior and rolled edge. The upper half of the split pod
# shelters a through-opening between the posts.
tube([(0,78,0,8),(0,91,0,30),(0,117,0,44)],8,POD,.78)
tube([(0,117,0,44),(0,119,0,39),(0,99,0,26)],8,SHADE,.78)
tube([(0,112,0,43),(0,118,0,45)],8,GOLD,.78)
tube([(0,149,0,48),(-3,165,0,34),(-9,182,0,7)],8,POD,.82)
tube([(0,149,0,48),(0,154,0,45)],8,CLOTH,.82)
tube([(-9,178,0,7),(-12,189,0,5),(-4,195,0,2)],4,WOOD)
# Folded shoot curling off the broken tip.
strip([((-10,186,2),(-8,190,2)),((6,182,8),(7,194,5)),
       ((23,176,3),(24,178,3))],REED)
# Close the visible floor and roof underside with flat octagons.
for y,radius in [(99,26),(149,48)]:
    start = len(positions)
    for angle in np.arange(8)*np.pi/4:
        x,z = np.sin(angle),np.cos(angle)
        vertex((radius*x,y,radius*z*.8),SHADE,.5+.46*x,.5+.46*z)
    for i in range(1,7):
        faces.append((start,start+i,start+i+1))
tower_end = len(faces)

tube([(0,-2,0,7),(0,145,0,3)],4,REED)
tube([(0,141,0,5),(0,152,0,1)],5,GOLD)
for y in (100,135):
    tube([(0,y,0,5),(0,y+5,0,5)],4,ROPE)
# Run the stitched edges along the pennant, narrowing toward the free end.
for i,(x,top,bottom,z) in enumerate([(2,139,101,4),(25,134,102,10),
                                      (47,140,115,-3),(73,132,128,3)]):
    n = vertex((x,bottom,z),CLOTH,i/3,1)
    vertex((x,top,z),CLOTH,i/3,0)
    if i:
        faces.extend([(n-2,n,n-1),(n-1,n,n+1)])

# Both fixtures use the same vertex buffers and texture, with separate indices.
pos = np.asarray(positions,dtype='<f4')
faces = np.asarray(faces,dtype='<u2')
tri = pos[faces]
cross = np.cross(tri[:,1]-tri[:,0],tri[:,2]-tri[:,0])
assert np.all(np.linalg.norm(cross,axis=1)>0)
normals = np.zeros_like(pos)
for corner in faces.T:
    np.add.at(normals,corner,cross)
normals /= np.linalg.norm(normals,axis=1)[:,None]
assert np.isfinite(normals).all()
blob, views, access = bytearray(), [], []


def chunk(data):
    blob.extend(bytes(-len(blob)%4))
    views.append(dict(buffer=0,byteOffset=len(blob),byteLength=len(data)))
    blob.extend(data)
    return len(views)-1


for array,kind,component in [(pos,'VEC3',5126),(normals,'VEC3',5126),
                              (np.asarray(uvs,dtype='<f4'),'VEC2',5126),(faces[:tower_end].ravel(),'SCALAR',5123),
                              (faces[tower_end:].ravel(),'SCALAR',5123)]:
    entry = dict(bufferView=chunk(array.tobytes()),componentType=component,count=len(array),type=kind)
    if array is pos:
        entry.update(min=pos.min(0).tolist(),max=pos.max(0).tolist())
    access.append(entry)
image = chunk((ROOT/'paint.png').read_bytes())
meshes = []
nodes = []
for i,name in enumerate(('tower','flag')):
    nodes.append(dict(name=name,mesh=i))
    primitive = dict(attributes=dict(POSITION=0,NORMAL=1,TEXCOORD_0=2),indices=3+i,material=0)
    meshes.append(dict(primitives=[primitive]))
surface = dict(baseColorTexture=dict(index=0),metallicFactor=0,roughnessFactor=.86)
doc = dict(asset=dict(version='2.0'),scene=0,scenes=[dict(nodes=[0,1])],nodes=nodes,
           meshes=meshes,materials=[dict(doubleSided=True,pbrMetallicRoughness=surface)],
           textures=[dict(source=0)],images=[dict(bufferView=image,mimeType='image/png')],
           buffers=[dict(byteLength=len(blob))],bufferViews=views,accessors=access)
header = json.dumps(doc,separators=(',',':')).encode()
header += b' '*(-len(header)%4)
blob.extend(bytes(-len(blob)%4))
(ROOT/'lookout.glb').write_bytes(struct.pack('<4sIIII',b'glTF',2,28+len(header)+len(blob),len(header),0x4e4f534a)
                               +header+struct.pack('<I4s',len(blob),b'BIN\0')+blob)
print(tower_end, len(faces)-tower_end)
