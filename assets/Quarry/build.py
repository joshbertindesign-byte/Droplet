"""Build the Old Quarry outcrops with NumPy. One unit is one game pixel."""
import json
import struct
from pathlib import Path
import numpy as np

ROOT = Path(__file__).parent
positions, uvs, faces = [], [], []
SLATE = (0,0)
CHALK = (627,0)
TOP = (0,627)
SHADOW = (627,627)


def polygon(points, tile, coords):
    start = len(positions)
    positions.extend(points)
    for u,v in coords:
        uvs.append(((tile[0]+10+607*u)/1254, (tile[1]+10+607*v)/1254))
    for i in range(1,len(points)-1):
        faces.append((start,start+i,start+i+1))


def slab(x,z,base,height,width,depth,lean,slope,tile):
    # A split corner interrupts the front edge. Each plane has its own
    # normals, with the palette shared across the ledge and its broken lip.
    outline = [(-.98,.36),(-.62,.94),(.46,.85),(.96,.42),
               (.78,-.68),(-.35,-.94),(-.96,-.52)]
    foot, edge, crown = [], [], []
    for i,(u,v) in enumerate(outline):
        y = base+height+slope*u+v*height*.035
        cut = .73 if i==2 else .9
        foot.append((x+width*u,base,z+v*depth))
        edge.append((x+lean+width*u*.91,y-min(9,height*.22),z+v*depth*.94))
        crown.append((x+lean+width*u*cut,y,z+v*depth*cut))
    for i in range(len(outline)):
        j = (i+1)%len(outline)
        wall = [foot[i],foot[j],edge[j],edge[i]]
        # Map the mineral stain by elevation so the stripe meets across
        # sloping blocks. All marked faces cross the same 26-unit high line.
        if tile == CHALK:
            coords = [(u,.49+(26-p[1])/88) for u,p in zip((0,1,1,0),wall)]
        else:
            coords = [(0,1),(1,1),(1,0),(0,0)]
        polygon(wall,tile,coords)
        polygon([edge[i],edge[j],crown[j],crown[i]],TOP,
                [(0,.75),(1,.75),(1,.48),(0,.48)])
    polygon(crown,TOP,[(.5+.48*u,.5-.48*v) for u,v in outline])


# Low, open profile beside the golem. A fallen flake overlaps the foot.
slab(-14,-3,-6,60,63,39,8,-6,CHALK)
slab(46,8,-5,40,34,32,5,7,CHALK)
slab(-51,32,-4,21,29,17,-5,4,SHADOW)
bank_end = len(faces)

# Offset strata and a leaning spur on the edge of the arena.
slab(-9,0,-8,66,59,47,-3,4,CHALK)
slab(-11,-2,47,52,52,39,-7,8,SHADOW)
slab(-18,0,86,48,44,36,10,-9,SLATE)
slab(46,6,-7,57,30,36,10,-4,CHALK)
slab(53,7,38,45,23,29,9,-8,SLATE)
stack_end = len(faces)

# A single dry stone for seams between clusters.
slab(0,0,-4,22,25,17,3,-4,SLATE)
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
                              (np.asarray(uvs,dtype='<f4'),'VEC2',5126),(faces[:bank_end].ravel(),'SCALAR',5123),
                              (faces[bank_end:stack_end].ravel(),'SCALAR',5123),
                              (faces[stack_end:].ravel(),'SCALAR',5123)]:
    entry = dict(bufferView=chunk(array.tobytes()),componentType=component,count=len(array),type=kind)
    if array is pos:
        entry.update(min=pos.min(0).tolist(),max=pos.max(0).tolist())
    access.append(entry)
image = chunk((ROOT/'paint.png').read_bytes())
meshes = []
nodes = []
for i,name in enumerate(('quarryBank','quarryStack','scree')):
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
(ROOT/'quarry.glb').write_bytes(struct.pack('<4sIIII',b'glTF',2,28+len(header)+len(blob),len(header),0x4e4f534a)
                               +header+struct.pack('<I4s',len(blob),b'BIN\0')+blob)
print(bank_end, stack_end-bank_end, len(faces)-stack_end)
