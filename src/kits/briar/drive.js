// One instance per exposed tile side. Share materials within each pair only.
export function bind(root,stone){
 const blade=root.getObjectByName('Blades'),rim=root.getObjectByName('Signal')
 for(let m of [blade,rim])m.material=m.material.clone()
 return (e,warning,time)=>{
  blade.scale.x=(1+17*e)/18
  const hot=e>.7
  blade.material.color.set(hot?0xffffff:stone?0x8583aa:0x659778)
  blade.material.emissive.set(hot?(stone?0x007887:0xb11502):0).multiplyScalar(.46)
  rim.material.color.set(warning?0xffd88a:hot?(stone?0x53ffff:0xff4520):0x483952)
  rim.material.emissive.set(warning?0xff3007:hot?(stone?0x00cddd:0xff3300):0).multiplyScalar(warning?1.2+Math.sin(time*24):.68)
 }
}
