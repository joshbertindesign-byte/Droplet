import * as T from 'three';

// 512 by 256. The upper strip is the open cloth. The lower swatches are
// split reed, amber, bindings and leaf, with room at the edges for mipmaps.
function paint() {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 256;
  const c = canvas.getContext('2d');
  function wash(x,y,w,h,colors,across=false) {
    const g=c.createLinearGradient(x,y,across?x+w:x,across?y:y+h);
    colors.forEach((color,i)=>g.addColorStop(i/(colors.length-1),color));
    c.fillStyle=g;
    c.fillRect(x,y,w,h);
  }
  function mark(color,d) {
    c.fillStyle=color;
    c.fill(new Path2D(d));
  }
  wash(0,0,512,144,['#0a353a','#15937b','#0e7668','#075051','#148472','#12896e','#063339'],true);
  mark('#062a39aa','M0 0L42 10L21 115L99 125L319 115L493 141H0Z M259 0L322 0L296 72L306 131Z');
  mark('#67d29077','M35 118L92 16L186 15L103 42Z M339 81L363 20L438 15Z');
  mark('#ffd158','M0 0H512V15Q344 11 0 19Z M0 124Q187 132 512 125V144H0Z');
  mark('#fff5ad','M0 4L265 5L73 10H0Z M335 132L492 129L456 136Z');
  for(let x=32;x<504;x+=27) {
    mark('#ffde83', 'M'+x+' 24l15 -1l-4 3l-14 1Z M'+x+' 118l13 -1l-3 3l-14 1Z');
  }
  // Sunlit dew enclosed by the arena diamond, with two spreading leaflets.
  c.save();
  c.translate(177,71);
  c.scale(1.78,1);
  mark('#052e3e','M0 -54L65 1L0 56L-65 1Z');
  mark('#f4ae32','M0 -54L57 -1L0 51L-57 -1Z');
  mark('#fff197','M-57 -1L0 -54L57 -1L0 -31Z');
  mark('#123e45','M0 -39L41 -1L0 37L-41 -1Z');
  mark('#ffca43','M0 -28C-7 -12 -21 -6 -18 6C-15 25 16 23 18 6Q20 -5 0 -28Z');
  mark('#fffbd3','M-10 7Q-17 0 -2 -13L-4 2Z');
  for(const side of [-1,1]) {
    c.save(); c.scale(side,1);
    mark('#ffd461','M44 24Q51 -5 80 -11Q79 15 44 24 M57 24L84 9L80 19Z');
    c.restore();
  }
  c.restore();
  mark('#ffd55b','M342 45L447 18L390 62Z M342 100L449 121L393 81Z');
  wash(0,144,128,112,['#503021','#9e4827','#e39a44','#ffd681','#aa5423','#523020'],true);
  mark('#63331ea6','M26 146L45 146L39 216L35 163L27 217Z M89 256L83 191L95 228L103 177L100 256Z');
  mark('#ffdf85','M55 252L58 160L65 148L60 218Z M77 176L79 228L83 189Z');
  wash(128,144,128,112,['#fffccc','#ffe45e','#ffa018','#ce5521','#773024']);
  mark('#fffce3','M161 188L182 153L194 168L185 187Z M201 171L208 162L215 177L206 180Z');
  wash(256,144,128,112,['#8c4721','#f7c154','#fff4af','#c07a28','#763b26']);
  for(let x=255;x<405;x+=29) mark('#7e401e99','M'+x+' 144l-27 111h8l28 -111Z');
  wash(384,144,128,112,['#deef5e','#8ac638','#318352','#124945']);
  mark('#d6ec63','M444 151L455 238L446 250L432 194L405 178L438 189Z M449 197L490 166L447 211Z');
  const map=new T.CanvasTexture(canvas);
  map.colorSpace=T.SRGBColorSpace;
  return map;
}

export function pennon() {
  const pos=[], uv=[], wave=[], curl=[];
  const patches=[[6,5,494,134],[5,150,117,100],[134,149,116,102],[262,150,116,100],[391,150,112,100]];
  // Only loose cloth carries offsets. Both ends of every seam share displacement.
  function tri(k,...points) {
    const [x0,y0,w,h]=patches[k];
    for(const [x,y,z,u,v] of points) {
      pos.push(x,y,z);
      uv.push((x0+u*w)/512,1-(y0+v*h)/256);
      const weight=k===0 ? u**1.5 : 0;
      wave.push(-weight,weight*2,weight*5*Math.sin(u*5));
      curl.push(0,weight*1.4*(2*v-1),weight*5*Math.cos(u*5));
    }
  }
  function quad(k,a,b,c,d) {tri(k,a,b,c);tri(k,c,d,a);}
  function spindle(k,sides,rings) {
    function point(i,j) {
      const [y,r,x=0,z=0]=rings[j];
      const a=2*Math.PI*(i/sides-.5);
      return [x+r*Math.sin(a),y,z+r*Math.cos(a),i/sides,j/(rings.length-1)];
    }
    for(let j=1;j<rings.length;j++) for(let i=0;i<sides;i++) {
      const a=point(i,j-1),b=point(i,j),c=point(i+1,j),d=point(i+1,j-1);
      if(rings[j][1]) tri(k,a,b,c);
      if(rings[j-1][1]) tri(k,c,d,a);
    }
  }
  spindle(1,6,[[64,3],[32,3.7,-1],[9,4.4],[1,6],[-2,6]]);
  spindle(3,6,[[12,4.6],[10,5.3],[6,5.8]]);
  spindle(2,7,[[75,0,1],[69,5.5],[64,6.2],[59,3]]);
  for(const y of [56,35]) spindle(3,6,[[y+2.4,4.6,-.5],[y-2,4.9,-.5]]);
  function leaf(x,y,z,dx,dy,size) {
    const a=[x,y,z,.5,1],b=[x+dx,y+dy,z-1,.5,0];
    const mx=x+dx*.44,my=y+dy*.48;
    const ridge=[mx,my,z+3,.5,.5];
    for(const s of [-1,1]) {
      const edge=[mx+s*size,my-s*size*dx/dy,z-1,(s+1)/2,.5];
      tri(4,a,ridge,edge); tri(4,ridge,b,edge);
    }
  }
  leaf(-2,58,2,-9,12,3.3);
  leaf(1,58,2,7,9,2.8);
  leaf(-2,5,3,-15,12,4);
  leaf(2,5,3,11,17,4);
  leaf(2,3,5,17,7,2.4);
  // Three sections across the width form the swallowtail. Its notch
  // has a dedicated vertex so both tips hold their shape in the wind.
  const folds=[[2,0,0],[10,1,4],[22,-1,1],[31,-3,-3],[40,-2,-1],[52,1,3]];
  const row=(i,j)=>{
    const [x,dy,z]=folds[i],v=j/2;
    const notch=i===folds.length-1 && j===1?10:0;
    return [x-notch,59+dy-v*(28-i*.65),z+v*2,x/52-(i===0?2/52:0),v];
  };
  for(let i=1;i<folds.length;i++) for(let j=0;j<2;j++)
    quad(0,row(i-1,j),row(i-1,j+1),row(i,j+1),row(i,j));
  const geo=new T.BufferGeometry();
  geo.setAttribute('position',new T.Float32BufferAttribute(pos,3));
  geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
  geo.computeVertexNormals();
  geo.morphTargetsRelative=true;
  geo.morphAttributes.position=[wave,curl].map(values=>new T.Float32BufferAttribute(values,3));
  const mesh=new T.Mesh(geo,new T.MeshStandardMaterial({map:paint(),side:T.DoubleSide,roughness:.83}));
  mesh.name='Pennon';
  return mesh;
}
