import * as T from 'three';

// Four paint wells per piece. Each patch has its own UVs, even on the folded leaves.
const dye = [
  ['#124849','#23825a','#72bd49','#d4e975'],
  ['#193567','#126995','#21c5bd','#b7ffdf'],
  ['#511747','#a22850','#eb5151','#ffab61'],
  ['#23183e','#412569','#7853a0','#cb92d6']
];
const brass = ['#672d24','#bd6120','#ffba39','#fff198'];
const dew = ['#133967','#08739a','#33e1ed','#efffff'];

function paint(tier) {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 256;
  const c = canvas.getContext('2d');
  const path = (color, d) => {
    c.fillStyle = color;
    c.fill(new Path2D(d));
  };
  const wash = (colors, horizontal = false) => {
    const g = c.createLinearGradient(0,0,horizontal ? 128 : 0,horizontal ? 0 : 128);
    colors.forEach((s,i) => g.addColorStop(i/(colors.length-1),s));
    c.fillStyle = g;
    c.fillRect(0,0,128,128);
  };
  const [dark,mid,light,tip] = dye[tier];
  wash([dark,mid,light,mid,dark],true);
  // Sweeping veins and a worn gold edge. Bat membranes have ribs instead.
  for (let i=0;i<2;i++) {
    c.save();
    if (i) { c.translate(128,0); c.scale(-1,1); }
    path(dark+'77','M0 0H64L53 55Q42 16 0 11Z M8 80Q35 82 61 109L60 119Z');
    if (tier !== 3) {
      path(tip+'bb','M61 70Q46 46 12 32Q42 36 61 60Z M61 95Q48 77 17 62Q48 70 61 86Z');
      path(tier ? brass[2] : light,'M1 13Q13 84 67 117V125Q14 95 1 13');
      if (tier===2) path(brass[3],'M21 50L35 58L39 70L25 60Z M39 83L49 91L53 102L42 94Z');
    } else path(mid,'M3 6Q38 41 60 119L2 128Z');
    c.restore();
  }
  path(tier===3 ? dark : tip,'M58 0L66 0Q68 58 64 125Q54 43 58 0');
  c.translate(128,0);
  wash([brass[1],brass[3],brass[2],brass[1],brass[0]]);
  path('#fffad4','M0 18L86 14L63 22L0 26Z M95 14L122 12L110 20Z');
  path('#893922','M0 94L120 89L128 99L0 104Z');
  c.setTransform(1,0,0,1,0,128);
  wash([light,mid,mid,dark]);
  path(dark,'M0 4L128 31V47L0 16Z M0 43L128 19V33L0 56Z M0 94Q76 110 128 93V128H0Z');
  path(brass[2],'M0 6L128 31V38L0 13Z M0 43L128 19V26L0 50Z M0 96Q76 112 128 95V102Q74 119 0 103Z');
  path(tip+'99','M10 71Q42 57 83 58L36 66Z M88 70L122 63L103 69Z');
  for (let i=35;i<=93;i+=10) path('#ffdd87', 'M'+i+' 83l5 -1l1 4l-5 1Z');
  c.translate(128,0);
  wash([dew[3],dew[2],dew[1],dew[0],dew[2]]);
  path('#ffffff','M29 43L49 17L61 37L43 51Z M67 26L73 19L80 29L71 34Z');
  const map = new T.CanvasTexture(canvas);
  map.colorSpace = T.SRGBColorSpace;
  return map;
}

// Project the same miniature painting onto both faces, from tip to base.
function pendantPaint(tier) {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 128;
  const c = canvas.getContext('2d');
  const [ink, shade, body, light, gleam] = [
    ['#092f41','#056353','#14ad81','#81ec8f','#efffb9'],
    ['#201855','#283296','#0d8ed2','#63ebfa','#defff9'],
    ['#3a104e','#751165','#d4266a','#ff836e','#ffe7cc'],
  ][tier];
  const fill = (color, d) => {
    c.fillStyle = color;
    c.fill(new Path2D(d));
  };
  const wash = c.createLinearGradient(0,0,22,130);
  [light,body,shade,ink,light].forEach((color,i)=>wash.addColorStop(i/4,color));
  c.fillStyle=wash;
  c.fillRect(0,0,128,128);
  // A dark rim, broad refracted colour and a sliver of reflected light below.
  fill(ink+'a0','M62 0L126 50L128 105L69 127L100 96L109 75Z');
  fill(body,'M63 14Q46 48 20 65L11 88L41 105L84 99L107 74Q87 63 63 14');
  fill(light+'a0','M62 12L46 52L14 78L26 54Z M16 94Q49 116 101 96L73 117L40 113Z');
  fill(gleam,'M34 110Q56 117 81 111L60 120Z');
  if (tier===0) {
    // A single curled seed leaf.
    fill(shade,'M37 97Q22 68 87 48Q99 93 37 97');
    fill(light,'M36 92Q24 65 87 45Q85 88 36 92');
    fill(gleam,'M36 92Q24 65 87 45Q58 59 36 92');
    fill(body,'M28 101Q47 77 77 57L40 94Z');
  } else if (tier===1) {
    // Paired fins framing a little spring.
    fill(shade,'M64 108L15 77L45 83L64 39L83 83L113 77Z');
    fill(light,'M64 100Q37 78 64 37Q90 74 64 100M51 98L24 92L13 71Q42 78 51 98M77 98Q86 78 115 71L104 92Z');
    fill(gleam,'M64 88Q47 74 64 54L70 73Z M82 96L107 80L98 92Z');
  } else {
    // A five-petal blossom seen through the stone.
    c.save();
    c.translate(65,76);
    for(let i=0;i<5;i++) {
      fill(shade,'M0 6Q-31 -17 0 -45Q30 -19 0 6');
      fill(light,'M0 0Q-25 -19 0 -41Q25 -19 0 0');
      fill(gleam,'M0 0Q-25 -19 0 -41L-6 -18Z');
      c.rotate(2*Math.PI/5);
    }
    c.restore();
    fill(ink,'M65 62L81 76L65 90L49 76Z');
    fill('#fff4fa','M65 66L74 76L65 84L56 76Z');
  }
  fill('#ffffff','M24 67Q28 48 51 39L41 54Z M17 72L22 67L24 74L19 78Z');
  const map=new T.CanvasTexture(canvas);
  map.colorSpace=T.SRGBColorSpace;
  return map;
}

export function create(slot,tier) {
  const pos = [], uv = [];
  function tri(k,a,b,c) {
    for (const [x,y,z,u,v] of [a,b,c]) {
      pos.push(x,y,z);
      uv.push(((k%2)+.025+.95*u)/2,1-((k>>1)+.025+.95*v)/2);
    }
  }
  // Sections run top to bottom. Positive Z faces the viewer.
  function lathe(k,x,y,z,sections,n=8) {
    const ring = ([h,w,d,off=0],i,v) => {
      const t = (i/n-.5)*2*Math.PI;
      return [x+w*Math.sin(t),y+h,z+off+d*Math.cos(t),i/n,v];
    };
    for(let j=1;j<sections.length;j++) for(let i=0;i<n;i++) {
      const p = (s,a) => ring(sections[s],a,s/(sections.length-1));
      if(sections[j-1][1]) tri(k,p(j-1,i),p(j,i),p(j-1,i+1));
      if(sections[j][1]) tri(k,p(j-1,i+1),p(j,i),p(j,i+1));
    }
  }
  function jewel(x,y,z,r,k=3) {
    lathe(k,x,y,z,[[r,0,0],[.38*r,r,.73*r],[-.33*r,.88*r,.66*r],[-1.4*r,0,0]],6);
  }
  // Folded blade with a raised midrib and tapered point.
  function leaf(rows) {
    const strip = rows.map(([x,y,z,w,r],i) =>
      [-1,0,1].map(s=>[x+s*w,y,z+(s?0:r),.5+s*.5,i/(rows.length-1)]));
    for(let i=1;i<strip.length;i++) for(let j=0;j<2;j++) {
      const a=strip[i-1], b=strip[i];
      tri(0,a[j],b[j],a[j+1]);
      if(rows[i][3]) tri(0,a[j+1],b[j],b[j+1]);
    }
  }
  if(slot==='back' && tier<3) {
    for(const s of [-1,1]) {
      leaf([[.28*s,.51,.32,.16,-.06],[.66*s,.28,.04,.36,-.14],
        [.92*s,-.19,-.26,.39,-.14],[(1.25+tier*.1)*s,-.45,-.57,0,0]]);
      if(tier) leaf([[.24*s,.51,.23,.15,-.06],[.53*s,.16,-.29,.41,-.14],
        [.61*s,-.24,-.58,.4,-.11],[.74*s,-.65,-.84,0,0]]);
      if(tier===2) leaf([[.29*s,.47,.18,.09,-.06],[.78*s,.36,-.08,.25,-.12],
        [1.12*s,.17,-.25,.24,-.09],[1.53*s,.12,-.45,0,0]]);
    }
    leaf([[0,.58,.24,.32,-.11],[0,.26,-.36,.65,-.18],[0,-.29,-.75,.62,-.16],[0,-.7,-1.04,0,0]]);
    jewel(0,.38,-.58,.18,1);
    if(tier) jewel(0,.39,-.67,.115);
  } else if(slot==='back') {
    for(const s of [-1,1]) {
      const edge = [[.03,.22],[.68,.7],[1.19,1.04],[1.32,.82],[1.77,.65],[2.06,.16],
        [1.65,.27],[1.39,.14],[1.26,-.19],[.92,.02],[.69,-.03],[.54,-.38],[.03,-.17]];
      const p = ([x,y]) => [x*s,y,-.12-.2*x,x/2.1,(1.05-y)/1.45];
      const hub = p([1.05,.52]);
      for(let i=0;i<edge.length;i++) tri(0,hub,p(edge[i]),p(edge[(i+1)%edge.length]));
      for(const i of [0,2,5,8,11]) {
        const [x,y,z] = hub, [a,b,d] = p(edge[i]);
        for(const f of [-1,1]) tri(2,[x-.07,y+.04,z+.02*f,0,0],[x+.07,y-.04,z+.02*f,1,0],[a,b,d,1,1]);
      }
      jewel(1.12*s,.78,-.34,.095,1);
    }
    jewel(0,.08,-.12,.25,2);
  } else if(slot==='ear') {
    // Pivot at the tip of the drop. The attachment itself stays hidden.
    const r = .147 + .012*tier;
    const length = .47 + .018*tier;
    lathe(0,0,0,0,[[0,0,0],[-length*.36,r*.52,r*.39],[-length*.62,r,r*.77],
      [-length*.83,r*.83,r*.61],[-length,0,0]],8);
    for (let i=0;i<pos.length/3;i++) {
      uv[i*2]=.5+.49*pos[i*3]/r;
      uv[i*2+1]=.99+.98*pos[i*3+1]/length;
    }
  }
  const g=new T.BufferGeometry();
  g.setAttribute('position',new T.Float32BufferAttribute(pos,3));
  g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
  g.computeVertexNormals();
  const mesh = new T.Mesh(g,new T.MeshStandardMaterial({map:slot==='ear'?pendantPaint(tier):paint(tier),side:T.DoubleSide,roughness:.8}));
  if (slot==='ear') mesh.position.set(-1.17,.14,.44);
  return mesh;
}
