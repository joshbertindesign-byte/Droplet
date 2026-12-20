import {Quaternion,Vector3} from 'three'
export function bindTree(root){
 const cards=[],q=new Quaternion(),local=new Quaternion(),axis=new Vector3(0,0,1)
 root.traverse(o=>{if(o.userData.billboard)cards.push(o)})
 return (camera,seconds=0,wind=1)=>{
 camera.getWorldQuaternion(q)
 cards.forEach((o,i)=>{
 o.parent.getWorldQuaternion(local)
 o.quaternion.copy(local.invert().multiply(q))
 o.rotateOnAxis(axis,wind*.024*Math.sin(seconds*1.62+i*.83))
 })
 }
}
