import json
b=open('corpse.glb','rb').read()
j=json.loads(b[20:20+int.from_bytes(b[12:16],'little')])
print([(a['name'],j['accessors'][a['samplers'][0]['input']]['max']) for a in j['animations']])
