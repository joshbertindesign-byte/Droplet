import numpy as np,json
from list import names
for name in names:
 d=[]
 for tag,u,v,n in json.load(open(name+'.json')):
  s=np.linalg.svd(np.linalg.solve(np.diff(u,axis=0),np.diff(v,axis=0)),compute_uv=False)
  d.append((s[0]/s[1],tag))
 print(name,np.percentile([r for r,t in d],[50,90,99,100]),max(d))
