const canvas=document.querySelector('canvas'),g=canvas.getContext('2d'),tau=Math.PI*2,{sin,cos}=Math
let art,progress=null,frame,stopped=false
window.stopLoading=()=>{stopped=true;cancelAnimationFrame(frame)}
window.setLoadingProgress=p=>progress=p==null?null:Math.max(0,Math.min(1,p))
function star(x,y,r){g.save();g.translate(x,y);g.scale(r,r);g.fillStyle='#fffdeb';g.fill(new Path2D('M0 -1 Q.09 -.12 .8 0 Q.09 .12 0 1 Q-.09 .12 -.8 0 Q-.09 -.12 0 -1'));g.restore()}
function key(u){
 g.save();g.translate(994+10*sin(u*2),135+16*sin(u*2+2));g.rotate(.66+.13*cos(u*2))
 let light=g.createRadialGradient(0,0,10,0,0,127);light.addColorStop(0,'#ffed81ee');light.addColorStop(1,'#ffef7300');g.fillStyle=light;g.fillRect(-130,-130,260,260)
 let p=new Path2D('M-9 29 C-66 13 -35 -34 0 -55 C35 -34 66 13 9 29 L9 64 H34 V80 H9 V90 H28 V106 H-9 Z M0 -32 C-53 27 53 27 0 -32Z')
 g.lineJoin='round'
 for(let [dy,c,l] of [[6,'#562443',9],[3,'#bc541b',7],[0,'#90401a',6],[0,'#fffbac',3]]){
 g.save();g.translate(0,dy);g.strokeStyle=c;g.lineWidth=l;g.stroke(p);g.fillStyle=c;g.fill(p,'evenodd');g.restore()}
 let gold=g.createLinearGradient(-28,-35,35,64);['#fff894','#ff9b08','#ffdf42','#fffcc2','#ffb315','#ed6813'].forEach((c,i)=>gold.addColorStop(i/5,c))
 g.fillStyle=gold;g.fill(p,'evenodd');g.fillRect(-16,37,32,9);g.strokeStyle='#a9420b';g.lineWidth=3;g.strokeRect(-16,37,32,9)
 star(-23,-23,15+11*cos(4*u));star(36,69,8-7*cos(4*u));g.restore()
}
function draw(t){
 let u=t%6*tau/6
 g.drawImage(art[0],-16+8*sin(u),-10+5*cos(u),1312,740)
 for(let j=0;j<38;j++){
 let q=u*2+j*23.2,x=640+540*sin(j*19)+18*sin(q),y=565+115*cos(j*13)+10*cos(q)
 star(x,y,Math.max(0,6*sin(q)))}
 for(let j=0;j<10;j++){
 let a=(t/6+j*.107)%1
 g.save();g.translate(1320-a*1440,100+j*51+65*sin(u*2+j));g.rotate(u*2+j);g.scale(1,.6+.3*sin(j+u*3))
 g.fillStyle=['#99bd23','#ffcf35','#237a43'][j%3];g.fill(new Path2D('M-16 0Q0 -14 16 0Q-4 11 -16 0'));g.restore()
 }
 let lift=sin(2*u)
 g.save();g.translate(544+13*lift,356-14*lift);g.rotate(-.038*cos(2*u));g.drawImage(art[1],-350,-233,700,467);g.restore()
 key(u)
 for(let j=0;j<23;j++){
 let a=(t/3+j*.173)%1,q=sin(a*Math.PI),x=466-a*385+j*2,y=526-155*q*sin(j*31)+a*163,r=(3+j%5*2)*q
 g.save();g.translate(x,y);g.rotate(-.5+a);g.scale(r,r)
 let c=g.createRadialGradient(-.26,-.3,.1,0,0,1.2);c.addColorStop(0,'#fcffff');c.addColorStop(.35,'#67eaff');c.addColorStop(.8,'#1094bb');c.addColorStop(1,'#fff')
 g.fillStyle=c;g.beginPath();g.ellipse(0,0,1.45,.83,0,0,tau);g.fill();g.restore()
 }
 let shade=g.createLinearGradient(0,530,0,720);shade.addColorStop(0,'#00244c00');shade.addColorStop(1,'#032444de');g.fillStyle=shade;g.fillRect(0,530,1280,190)
 g.fillStyle='#fffce9';g.font='bold 18px sans-serif';g.textAlign='center';g.shadowColor='#003350';g.shadowBlur=6;g.fillText('L O A D I N G'+(progress===null?'':'   '+Math.round(progress*100)+'%'),640,665);g.shadowBlur=0
 for(let i=0;i<3;i++){let y=624-8*Math.max(0,sin(u*3-i*.8));g.beginPath();g.arc(618+i*22,y,5,0,tau);g.fill()}
}
window.ready=Promise.all(['valley.png','hero.png'].map(async f=>{let i=new Image;i.src=f;await i.decode();return i})).then(a=>{
 art=a;let start=performance.now()
 function animate(now){if(stopped)return;draw((now-start)/1000);frame=requestAnimationFrame(animate)}
 if(window.capture)draw(0);else animate(start)
})
