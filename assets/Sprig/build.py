"""Build the forked sign, direction post and hanging pod with NumPy."""
import json
import struct
from pathlib import Path
import numpy as np

ROOT = Path(__file__).parent
BOARD = (8, 8, 618, 618)
STEM = (640, 12, 1240, 615)
ROPE = (10, 636, 615, 773)
BARK = (10, 794, 615, 925)
JADE = (10, 949, 615, 1080)
BRASS = (10, 1109, 615, 1240)
AMBER = (634, 636, 1246, 1244)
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



def fork(height, spread, top):
    tube([(0,-3,0,11),(-4,19,0,7),(0,height,0,6)],4,STEM)
    for side in (-1,1):
        tube([(0,height-5,0,5),(side*spread,top,-2,4)],4,STEM)
    tube([(-2,height-10,0,8),(0,height-3,0,8)],4,ROPE)


def plank(outline):
    """Cut the bark edge around the full live text area."""
    left, bottom = np.min(outline,axis=0)
    right, top = np.max(outline,axis=0)
    start = len(positions)
    for z in (6,-3):
        for x,y in outline:
            vertex((x,y,z),BOARD,(x-left)/(right-left),(top-y)/(top-bottom))
        for i in range(1,len(outline)-1):
            tri = (start,start+i+1,start+i)
            faces.append(tri if z>0 else tri[::-1])
        start += len(outline)
    for i,(x,y) in enumerate(outline):
        a,b = outline[(i+1)%len(outline)]
        strip([((x,y,-3),(a,b,-3)),((x,y,6),(a,b,6))],BARK)


def leaf(x,y,z,dx,dy):
    # The ridge follows the shoot. Keep the width perpendicular to it.
    length = np.hypot(dx,dy)
    mid_x,mid_y = x+dx*.5,y+dy*.5
    across_x,across_y = -6*dy/length,6*dx/length
    base = vertex((x,y,z),STEM,.5,1)
    left = vertex((mid_x+across_x,mid_y+across_y,z),STEM,0,.5)
    ridge = vertex((mid_x,mid_y,z+4),STEM,.5,.5)
    right = vertex((mid_x-across_x,mid_y-across_y,z),STEM,1,.5)
    tip = vertex((x+dx,y+dy,z),STEM,.5,0)
    faces.extend([(base,ridge,left),(left,ridge,tip),(base,right,ridge),(ridge,right,tip)])


fork(37,38,64)
plank([(-79,82),(-69,89),(64,88),(80,81),(76,54),(60,49),(-73,51),(-81,62)])
for side in (-1,1):
    x = side*69
    strip([((x-3,51,7),(x+3,51,7)),((x-3,86,7),(x+3,86,7))],ROPE)
leaf(-40,86,0,-22,14)
leaf(-39,86,-1,12,16)
sign_end = len(faces)

fork(27,38,78)
plank([(-51,90),(53,90),(76,76),(53,64),(-54,64)])
plank([(-71,50),(-51,61),(48,61),(52,39),(-50,39)])
post_end = len(faces)

# The crooked stalk reaches over the nearest village board. A short vine
# connects its tip to the flared green cap and the fluted amber seed.
tube([(0,-3,0,9),(-6,43,0,6),(-3,114,0,5),(5,143,0,4),
      (22,151,0,3),(35,146,0,2)],5,STEM)
tube([(-5,29,0,8),(-6,37,0,8)],5,ROPE)
tube([(34,132,0,1.8),(34,147,0,1.8)],4,ROPE)
tube([(34,92,0,3),(34,102,0,14),(34,115,0,16),(34,126,0,10)],6,AMBER)
tube([(34,121,0,16),(34,130,0,10),(34,135,0,3)],6,STEM)
tube([(34,90,0,2),(34,96,0,9)],6,BRASS)
tube([(34,128,0,11),(34,131,0,9)],4,JADE)
leaf(8,145,0,17,19)
leaf(7,145,0,-14,16)
leaf(-5,36,0,-16,22)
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
                              (np.asarray(uvs,dtype='<f4'),'VEC2',5126),(faces[:sign_end].ravel(),'SCALAR',5123),
                              (faces[sign_end:post_end].ravel(),'SCALAR',5123),
                              (faces[post_end:].ravel(),'SCALAR',5123)]:
    entry = dict(bufferView=chunk(array.tobytes()),componentType=component,count=len(array),type=kind)
    if array is pos:
        entry.update(min=pos.min(0).tolist(),max=pos.max(0).tolist())
    access.append(entry)
image = chunk((ROOT/'paint.png').read_bytes())
meshes = []
nodes = []
for i,name in enumerate(('sign','post','lamp')):
    nodes.append(dict(name=name,mesh=i))
    primitive = dict(attributes=dict(POSITION=0,NORMAL=1,TEXCOORD_0=2),indices=3+i,material=0)
    meshes.append(dict(primitives=[primitive]))
surface = dict(baseColorTexture=dict(index=0),metallicFactor=0,roughnessFactor=.86)
doc = dict(asset=dict(version='2.0'),scene=0,scenes=[dict(nodes=[0,1,2])],nodes=nodes,
           meshes=meshes,materials=[dict(doubleSided=True,pbrMetallicRoughness=surface)],
           textures=[dict(source=0)],images=[dict(bufferView=image,mimeType='image/png')],
           buffers=[dict(byteLength=len(blob))],bufferViews=views,accessors=access)
header = json.dumps(doc,separators=(',',':')).encode()
header += b' '*(-len(header)%4)
blob.extend(bytes(-len(blob)%4))
(ROOT/'sprig.glb').write_bytes(struct.pack('<4sIIII',b'glTF',2,28+len(header)+len(blob),len(header),0x4e4f534a)
                               +header+struct.pack('<I4s',len(blob),b'BIN\0')+blob)
print(sign_end, post_end-sign_end, len(faces)-post_end)
