from list import names
p='render.js';s=open(p).read()
s=s[:s.index('import a from')]+'\n'.join(f"import obj{i} from './{n}.glb'" for i,n in enumerate(names))+'\n'+s[s.index('window.ready'):]
s=s.replace('[a,b,c]',str(names).replace("'",'') if False else '['+','.join('obj'+str(i) for i in range(len(names)))+']').replace('[1.24,1.49,1.91][i]','1.55')
s=s.replace('all?3:1.35','all?4:1.35').replace('cam.left=-w','cam.top=all?4:1;cam.bottom=-cam.top;cam.left=-w').replace('o.position.x=all?(i-1)*2:0;',"""let j=i<9?i+Math.floor(i/3):[3,7,11,15][i-9]
 let yy=all?3-2*Math.floor(j/4):0
 o.position.set(all?(j%4)*2-3:0,yy*Math.cos(angle),-yy*Math.sin(angle));""")
s=s.replace("['Muzzle',-.79,21,0],","").replace('360:1620','480:1280').replace('W,W/3','W,W').replace('W===360','W===480').replace('k<0?1620','k<0?1280').replace('k<0?540','k<0?1280').replace("k<0?'100%'","k<0?'min(100%,68vh)'")
open(p,'w').write(s)
p='shell.html';s=open(p).read().replace('FOUNDRY','TRIBUTARY').replace('Foundry','Tributary')
s=s[:s.index('<option>')]+'<option>All assets</option>'+''.join(f'<option>{n}</option>' for n in names)+s[s.index('</select>'):]
open(p,'w').write(s)
