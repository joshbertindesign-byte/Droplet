// Each clone owns its hat instance and morph influence array.
export function fitHat(player, hat = null, spike = 'out') {
  const mesh = player.getObjectByName('Droplet')
  const mount = player.getObjectByName('HatMount')
  const key = mesh?.morphTargetDictionary?.SpikeCovered
  if (!mount || key == null) throw Error('Expected the shared player rig')
  if (!['out', 'covered'].includes(spike)) throw Error('Unknown spike mode')
  if (hat?.parent && hat.parent !== mount) throw Error('Clone equipment per player')
  const previous = mount.children[0] ?? null
  if (previous) mount.remove(previous)
  if (hat) mount.add(hat)
  mesh.morphTargetInfluences[key] = hat && spike === 'covered' ? 1 : 0
  return previous
}
