// Local viewing vector, from nest toward camera
export function aim(mesh,x,y,z){
 const d=Math.hypot(x,z)
 const f=d?Math.max(0,1-Math.max(0,y/d)/.55)/d:0
 mesh.morphTargetInfluences[0]=z*f
 mesh.morphTargetInfluences[1]=x*f
}
export function follow(mesh,camera,vector){
 camera.updateWorldMatrix(true,false)
 if(camera.isOrthographicCamera){
 camera.getWorldDirection(vector).negate()
 mesh.updateWorldMatrix(true,false)
 vector.transformDirection(mesh.matrixWorld.clone().invert())
 }else mesh.worldToLocal(camera.getWorldPosition(vector))
 aim(mesh,vector.x,vector.y,vector.z)
}
