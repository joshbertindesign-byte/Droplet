import * as T from 'three'
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js'
import revisedUrl from './hive.glb'
import originalUrl from '@assets/droplet-motion/Props/hive.glb'

// The Slip viewer's light and backdrop, so the two kits can be judged side by side.
const BACK = 0xbddcdd
window.ready = (async () => {
  const gl = new T.WebGLRenderer({antialias: true, preserveDrawingBuffer: true})
  const scene = new T.Scene(), study = new T.Group(), game = new T.Group()
  const sun = new T.DirectionalLight(0xfff0d8, 1.91)
  sun.position.set(-3, 5, 4)
  study.add(sun, new T.HemisphereLight(0xfffafa, 0xffe4e7, 1.88))
  // The game's own lights (lighting() in src/render3d/scene3d.ts), for the pictures taken with its camera.
  game.add(new T.HemisphereLight(0xfffaff, 0xd5c5fe, 1.65))
  for (const [x, y, z, c, v] of [[-3, 6, 4, 0xfff3da, 1.99], [2, 2, -4, 0xffefac, 2.35]]) {
    const s = new T.DirectionalLight(c, v)
    s.position.set(x, y, z)
    game.add(s)
  }
  game.visible = false
  scene.add(study, game)

  const cv = document.createElement('canvas')
  cv.width = cv.height = 512
  const ctx = cv.getContext('2d')
  for (let i = 0; i < 32; i++) for (let j = 0; j < 32; j++) { ctx.fillStyle = (i + j) % 2 ? '#2c6975' : '#fff0bb'; ctx.fillRect(i * 16, j * 16, 16, 16) }
  const grid = new T.CanvasTexture(cv)
  grid.colorSpace = T.SRGBColorSpace
  const clay = new T.MeshStandardMaterial({color: 0xf0d4ad, side: T.DoubleSide, polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 1})
  const check = new T.MeshBasicMaterial({map: grid, side: T.DoubleSide})
  const ink = new T.LineBasicMaterial({color: 0x174055})

  const loader = new GLTFLoader()
  /** Models arrive as data URLs. They are decoded here, not fetched, so the viewer also runs on a host that blocks fetch. */
  async function read(url) {
    const bytes = Uint8Array.from(atob(url.split(',')[1]), c => c.charCodeAt(0)), keep = self.createImageBitmap
    self.createImageBitmap = undefined      // the loader then reads the embedded map through an image element
    try { return await new Promise((ok, no) => loader.parse(bytes.buffer, '', ok, no)) } finally { self.createImageBitmap = keep }
  }
  async function load(url) {
    const root = new T.Group(), model = (await read(url)).scene
    let triangles = 0
    model.traverse(m => {
      if (!m.isMesh) return
      m.paint = m.material
      m.hasUV = !!m.geometry.attributes.uv
      m.wire = new T.LineSegments(new T.WireframeGeometry(m.geometry), ink)
      m.wire.visible = false
      m.add(m.wire)
      triangles += (m.geometry.index ? m.geometry.index.count : m.geometry.attributes.position.count) / 3
    })
    root.add(model)
    root.userData.triangles = triangles
    scene.add(root)
    return root
  }
  const revised = await load(revisedUrl), original = await load(originalUrl)
  const extra = {}
  for (const [name, url] of Object.entries(window.extras || {})) extra[name] = await load(url)
  const all = [revised, original, ...Object.values(extra)]

  function dress(root, mode) {
    root.traverse(m => {
      if (!m.isMesh) return
      m.material = mode === 1 || mode === 3 || (mode === 2 && !m.hasUV) ? clay : mode === 2 ? check : m.paint
      m.wire.visible = mode === 3
    })
  }

  const ortho = new T.OrthographicCamera(-1, 1, 1, -1, 1, 2000), lens = new T.PerspectiveCamera(22, 1, 10, 4000)
  const el = gl.domElement
  /** Draw one cell. show: [[root, x, yaw?, scale?]]; half: units from the middle to the top; look: height aimed at. */
  function cell(x, y, w, h, show, {yaw = .53, tilt = 14, mode = 0, half = 42, look = 32, pan = 0, dolly = 0, flat = true} = {}) {
    const a = tilt * Math.PI / 180
    all.forEach(o => { o.visible = false })
    for (const [root, at = 0, turn = 0, scale = 1, up = 0, deep = 0] of show) {
      root.visible = true
      root.position.set(at, up, deep)
      root.rotation.y = (flat ? yaw : 0) + turn
      root.scale.setScalar(scale)
      dress(root, mode)
    }
    let cam = ortho
    if (flat) {
      ortho.left = -half * w / h; ortho.right = half * w / h; ortho.top = half; ortho.bottom = -half
      ortho.position.set(pan, look + 600 * Math.sin(a), dolly + 600 * Math.cos(a))
    } else {
      // the depth view: a 22 degree lens looking down 15 degrees, framed so the play plane keeps its scale
      cam = lens
      lens.aspect = w / h
      const d = half / Math.tan(11 * Math.PI / 180)
      lens.position.set(pan, look + d * Math.sin(a), d * Math.cos(a))
    }
    cam.lookAt(pan, look, flat ? dolly : 0)
    cam.updateProjectionMatrix()
    study.visible = flat; game.visible = !flat
    gl.setViewport(x, y, w, h); gl.setScissor(x, y, w, h); gl.setScissorTest(true)
    gl.setClearColor(BACK); gl.clear()
    gl.render(scene, cam)
  }
  const shot = (w, h, paint) => { gl.setPixelRatio(1); gl.setSize(w, h, false); paint(); return el.toDataURL() }

  document.querySelector('main').append(el)
  const out = window.output = {}
  if (window.build) {
    const TURN = [[0, 15], [.53, 14], [1.57, 16], [2.67, 22]], S = 600
    const sheet = mode => shot(S * 4, S, () => TURN.forEach(([yaw, tilt], i) => cell(i * S, 0, S, S, [[revised]], {yaw, tilt, mode})))
    out['Turn.png'] = sheet(0)
    out['Clay.png'] = sheet(1)
    out['UV.png'] = sheet(2)
    out['Wire.png'] = sheet(3)
    out['Angle.png'] = shot(1200, 1200, () => cell(0, 0, 1200, 1200, [[revised]], {yaw: .53, tilt: 14, half: 39}))
    // the doorway from the lowest, the usual and the steepest game camera: a real opening keeps its depth
    out['Door.png'] = shot(S * 3, S, () => [-18, 15, 42].forEach((tilt, i) => cell(i * S, 0, S, S, [[revised]], {yaw: .42, tilt, half: 15, look: 12, pan: 32 * Math.sin(.42), dolly: 32 * Math.cos(.42)})))
    // original on the left, revised on the right, one screen pixel to one game pixel
    const VIEWS = [[0, 15], [.53, 14], [-.5, 40]], CW = 120, CH = 92
    out['Compare.png'] = shot(CW * 2, CH * 3, () => VIEWS.forEach(([yaw, tilt], r) => {
      cell(0, (2 - r) * CH, CW, CH, [[original]], {yaw, tilt, half: CH / 2, look: 30})
      cell(CW, (2 - r) * CH, CW, CH, [[revised]], {yaw, tilt, half: CH / 2, look: 30})
    }))
    // the motion prop, Tributary's hive and this one, one screen pixel to one game pixel
    if (extra.tributary) out['Hives.png'] = shot(CW * 3, CH * 3, () => VIEWS.forEach(([yaw, tilt], r) =>
      [original, extra.tributary, revised].forEach((hive, c) => cell(c * CW, (2 - r) * CH, CW, CH, [[hive]], {yaw, tilt, half: CH / 2, look: 30}))))
    if (extra.keeper) {
      const cast = [[extra.crate, -196, 0], [extra.sack, -146, 0], [extra.cannon, -92, 0, 1, 16], [original, -6], [revised, 70], [extra.keeper, 148, -.53 + .49, 25], [extra.bee, 205, -.53 + .2, 1, 24]]
      out['Scale.png'] = shot(480, 110, () => cell(0, 0, 480, 110, cast, {yaw: .53, tilt: 14, half: 55, look: 34}))
      // the keeper, a worker and the hive under the game's lights and its depth camera
      const family = [[revised, 0, 0], [extra.keeper, -66, .49, 25, 0, 22], [extra.bee, 50, -.75, 1, 30, 30]]
      out['Family.png'] = shot(1600, 1000, () => cell(0, 0, 1600, 1000, family, {tilt: 15, half: 62, look: 36, flat: false}))
      out['FamilySmall.png'] = shot(256, 160, () => cell(0, 0, 256, 160, family, {tilt: 15, half: 80, look: 46, flat: false}))
    }
    out['counts.json'] = 'data:application/json;base64,' + btoa(JSON.stringify({revised: revised.userData.triangles, original: original.userData.triangles, tributary: extra.tributary?.userData.triangles}))
    return
  }

  let yaw = .53, auto = false, small = false
  const note = document.getElementById('note')
  function show() {
    const k = which.selectedIndex, both = k === 2, w = both ? 1620 : 1080, h = both ? 760 : 900
    gl.setPixelRatio(1); gl.setSize(w, h, false)
    el.style.width = both ? '100%' : 'min(100%,96vh)'
    const half = small ? h / 2 : 40, opts = {yaw, tilt: +elev.value, mode: mode.selectedIndex, half, look: 32}
    if (both) { cell(0, 0, w / 2, h, [[original]], opts); cell(w / 2, 0, w / 2, h, [[revised]], opts) }
    else cell(0, 0, w, h, [[k ? original : revised]], opts)
    const n = r => Math.round(r.userData.triangles).toLocaleString() + ' triangles'
    note.textContent = both ? 'Original, ' + n(original) + ', vertex colour　 ·　 Revised, ' + n(revised) + ', one 512 px map'
      : k ? 'Original: ' + n(original) + ', vertex colour, no map' : 'Revised: ' + n(revised) + ', one material, one 512 px map'
  }
  which.onchange = mode.onchange = elev.oninput = show
  document.getElementById('front').onclick = () => { yaw = 0; elev.value = 15; show() }
  rear.onclick = () => { yaw = Math.PI; show() }
  angle.onclick = () => { yaw = .53; elev.value = 14; show() }
  size.onclick = () => { small = !small; size.textContent = small ? 'Enlarged' : 'Game size'; show() }
  let then = 0
  function tick(t) { if (auto) { yaw += Math.min(.05, (t - then) * .0007); then = t; show(); requestAnimationFrame(tick) } }
  spin.onclick = () => { auto = !auto; spin.textContent = auto ? 'Pause' : 'Spin'; if (auto) requestAnimationFrame(t => { then = t; tick(t) }) }
  el.onpointerdown = e => el.setPointerCapture(e.pointerId)
  el.onpointermove = e => { if (el.hasPointerCapture(e.pointerId)) { yaw += e.movementX * .012; elev.value = +elev.value + e.movementY * .3; show() } }
  show()
})()
