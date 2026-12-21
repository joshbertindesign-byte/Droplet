import json,struct
from pathlib import Path
def read(f):
 b=Path(f).read_bytes();e=20+int.from_bytes(b[12:16],'little');return json.loads(b[20:e]),bytearray(b[e+8:])
def save(name):
 buf.extend(bytes(-len(buf)%4));out['buffers']=[dict(byteLength=len(buf))]
 j=json.dumps(out,separators=(',',':')).encode();j+=b' '*(-len(j)%4)
 Path(name+'.glb').write_bytes(struct.pack('<4sIII4s',b'glTF',2,28+len(j)+len(buf),len(j),b'JSON')+j+struct.pack('<I4s',len(buf),b'BIN\0')+buf)
def add(i):
 a=d['accessors'][i].copy();v=d['bufferViews'][a['bufferView']].copy();off=v.get('byteOffset',0)
 buf.extend(bytes(-len(buf)%4));v['byteOffset']=len(buf);buf.extend(raw[off:off+v['byteLength']]);a['bufferView']=len(out['bufferViews']);out['bufferViews'].append(v);out['accessors'].append(a);return len(out['accessors'])-1
d,raw=read('rigs/elder.glb')
out,buf=read('Base/player.glb')
a=d['animations'][-1];assert a['name']=='Greet'
for c in a['channels']:c['target']['node']=d['skins'][0]['joints'].index(c['target']['node'])
for s in a['samplers']:
 for k in ['input','output']:s[k]=add(s[k])
out['animations'].append(a);save('player')
out=dict(asset=dict(version='2.0'),scene=0,scenes=[dict(nodes=[0])],nodes=[dict(name='ElderAccessories',mesh=0)],meshes=[d['meshes'][3]],accessors=[],bufferViews=[],materials=[d['materials'][3]])
buf=bytearray();p=out['meshes'][0]['primitives'][0];p['material']=0
for k,i in p['attributes'].items():p['attributes'][k]=add(i)
save('elderKit')
motions=json.load(open('Base/motions.json'))
motions['player']['clips']['Greet']=[1.3,'once']
Path('motions.json').write_text(json.dumps(motions,indent=2))
