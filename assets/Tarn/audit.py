from list import names
import json
def read(f):
 b=open(f+'.glb','rb').read();return json.loads(b[20:20+int.from_bytes(b[12:16],'little')])
def clips(d):
 return {a['name']:(round(max(d['accessors'][s['input']]['max'][0] for s in a['samplers']),3)) for a in d.get('animations',[])}
for n in names+["golem","quarry"]:
 a,b=read('rigs/'+n),read(n)
 assert clips(a)==clips(b), n
p=clips(read('player'))
assert p.pop('Greet')==clips(read('rigs/elder'))['Greet']
assert set(p)==set(json.load(open('motions.json'))['player']['clips'])-{'Greet'}
print('Clip names and durations match')
