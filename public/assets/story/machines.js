// Scroll-driven assembly using the industrial models from the park tour.
import { makeScene, rendererFor, Vector3 } from '../tour/models.js'

const ramp = (t, a, b) => {
  const x = Math.min(1, Math.max(0, (t - a) / (b - a)))
  return x * x * (3 - 2 * x)
}

// The source mesh is batched by finish. Reunite duplicate vertices on bevels
// and edges to identify rigid parts, then share the original vertex buffers.
// Only indices are partitioned. No per-frame vertex uploads or shape warping.
function partition(mesh, classify, groups) {
  const geo = mesh.geometry
  const points = geo.attributes.position
  const index = geo.index.array
  const parent = new Int32Array(points.count)
  function root(i) {
    while (parent[i] !== i) i = parent[i] = parent[parent[i]]
    return i
  }
  const keys = new Map()
  const quantize = n => Math.round((n + 5) * 10000)
  for (let i = 0; i < points.count; ++i) {
    const key = (quantize(points.getX(i)) * 100000 + quantize(points.getY(i))) * 100000 + quantize(points.getZ(i))
    parent[i] = keys.get(key) ?? i
    keys.set(key, parent[i])
  }
  for (let i = 0; i < index.length; i += 3) {
    const r = root(index[i])
    parent[root(index[i + 1])] = r
    parent[root(index[i + 2])] = r
  }
  const parts = new Map()
  const v = new Vector3()
  for (let i = 0; i < points.count; ++i) {
    const r = root(i)
    v.fromBufferAttribute(points,i)
    if (!parts.has(r)) parts.set(r, { min:v.clone(), max:v.clone() })
    const box = parts.get(r)
    box.min.min(v)
    box.max.max(v)
  }
  const buckets = new Map([['base', []]])
  for (const part of parts.values()) {
    const center = v.addVectors(part.min, part.max).multiplyScalar(.5)
    const id = classify(center, part.max.x - part.min.x)
    if (!buckets.has(id)) buckets.set(id, [])
    part.indices = buckets.get(id)
  }
  for (let i = 0; i < index.length; i += 3) {
    parts.get(root(index[i])).indices.push(index[i],index[i+1],index[i+2])
  }
  for (const [id, indices] of buckets) {
    if (!indices.length) continue
    const part = id === 'base' ? mesh : mesh.clone()
    if (part !== mesh) {
      part.geometry = new geo.constructor()
      for (const [name, value] of Object.entries(geo.attributes)) part.geometry.setAttribute(name, value)
      mesh.parent.add(part)
    }
    part.geometry.setIndex(indices)
    if (!groups.has(id)) groups.set(id, [])
    groups.get(id).push({ object:part, home:part.position.clone() })
  }
  mesh.visible = buckets.get('base').length > 0
}

function panel({x,y,z}, width) {
  if (x > 2.25) return 'inverter'
  // Undo the support frame's 22° pitch before binning the two banks.
  const height = (y-1.214)*.9264 + z*.3765
  if (height < -.098 || width > 1.13) return 'base'
  const col = Math.round((x+.635)/1.137)+2
  return col + (z > 0 ? 5 : 0)
}

function cabinet({x,y,z}) {
  if (y > 2.68) return 'roof'
  if (z > 1.17 && y > .22 && y < 2.5 && Math.abs(x)<3.08) return Math.round(x/1.028 + 2.5)
  return 'base'
}

function prepare(zone, mobile) {
  const model = makeScene({zone})
  const pv = zone === 'solar'
  const groups = new Map()
  const rotors = []
  model.grid.visible = false
  model.shadow.visible = false
  const [key, rim] = model.scene.children.filter(o => o.isDirectionalLight)
  if (mobile) key.castShadow = false
  else key.shadow.mapSize.set(1024,1024)
  key.color.setHex(0xfff6e8)
  key.intensity = 2.6
  rim.color.setHex(0x96d6ff)
  rim.intensity = 1.8
  const sky = model.scene.children.find(o => o.isHemisphereLight)
  sky.intensity = 2.24
  const sweep = {value: -10}
  for (const item of [...model.subject.children]) {
    if (item.isGroup) {
      rotors.push({object:item, home:item.position.clone()})
      continue
    }
    if (!item.isMesh) continue
    if (pv && item.material.isMeshStandardMaterial && item.material.metalness < .2) {
      // The tracked strip lives on the photovoltaic glass in object space.
      item.material.onBeforeCompile = shader => {
        shader.uniforms.glint = sweep
        shader.vertexShader = 'varying vec3 localP;\n' + shader.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nlocalP = position;')
        shader.fragmentShader = 'uniform float glint; varying vec3 localP;\n' + shader.fragmentShader.replace('#include <opaque_fragment>', `
          float band = localP.x + localP.z * .52 - glint;
          float glass = step(.04, (localP.y-1.214)*.9264 + localP.z*.3765) * step(localP.x, 2.2);
          outgoingLight += glass * vec3(.32,.62,.97) * (.34 * exp(-2.6*band*band) + .36 * exp(-82.*band*band));
          #include <opaque_fragment>
        `)
      }
    }
    partition(item,pv ? panel : cabinet,groups)
  }
  return {model,groups,rotors,sweep,rim}
}

function move(group, x, y, z, pitch=0, pivot=null) {
  if (!group) return
  const shift = new Vector3(x,y,z)
  if (pivot) shift.add(pivot).sub(pivot.clone().applyAxisAngle(new Vector3(1,0,0),pitch))
  for (const {object,home} of group) {
    object.rotation.x = pitch
    object.position.copy(home).add(shift)
  }
}

function solarShot(shot,t) {
  const arrival = 1-ramp(t,.28,.9)
  const leave = ramp(t,1.09,1.57)
  const flight = ramp(t,1.31,1.66)
  for (let i=0;i<10;i++) {
    const col=i%5, row=i<5?-1:1
    const lag=.044*col + (row+1)*.043
    const apart=1-ramp(t,.37+lag,.71+lag) + .74*ramp(t,1.14+lag*.36,1.51+lag*.36)
    const hinge = new Vector3(-.635+(col-2)*1.137, 1.214-row*.35, row*.86)
    move(shot.groups.get(i), (col-2)*.26*apart, (1.25-col*.11-row*.28)*apart,
      (row*.51+.38)*apart, apart*(.29+.024*col),hinge)
  }
  move(shot.groups.get('inverter'), arrival*.65, .45*arrival+.76*leave, arrival*.42)
  shot.sweep.value = -5.4 + 9*ramp(t,.58,1.32)
  shot.rim.position.set(-.66+1.5*ramp(t,.25,1.5),.6,-1)
  return {
    yaw:-.46-.47*arrival+.68*leave+.16*(t-1),
    tilt:.89-.48*arrival+.93*leave,
    zoom:1.035-.14*arrival-.18*leave,
    lift:-.95*(1-ramp(t,.26,.69))+.98*flight
  }
}

const display = new Vector3(2.53,1.949,1.283)
function storageShot(shot,t) {
  const arrival = 1-ramp(t,1.39,1.97)
  const detail = ramp(t,2.065,2.75)
  for (let i=0;i<6;i++) {
    const apart=1-ramp(t,1.535+i*.04,1.77+i*.04)
    move(shot.groups.get(i),(i-2.5)*.115*apart, .11*apart, apart*1.24)
  }
  const roof = 1.14*(1-ramp(t,1.52,1.89))
  move(shot.groups.get('roof'),0,roof,0)
  move(shot.rotors,0,roof,0)
  for (const {object} of shot.rotors) object.rotation.y = (t-1.4)*Math.PI*9
  shot.rim.position.set(.8,.35,-.85)
  return {
    yaw:(.55+.52*arrival-.22*(t-2))*(1-detail),
    tilt:(.42+.64*arrival)*(1-detail),
    zoom:(1.014-.25*arrival)*Math.exp(detail*1.66),
    lift:-.99*(1-ramp(t,1.28,1.617)),
    detail
  }
}

export function createMachines(canvas, mobile = false) {
  const renderer = rendererFor(canvas)
  // Phone: retain the articulated mesh and lighting, skip the extra 1024²
  // depth pass per scene. Both models are visible during their handoff.
  renderer.shadowMap.enabled = !mobile
  renderer.autoClear = false
  const cache = new Map()
  let width=0, height=0, dpr=0, last, closed=false
  function draw(zone,t) {
    if (!cache.has(zone)) cache.set(zone,prepare(zone,mobile))
    const shot = cache.get(zone)
    const {scene,center,radius,camera,fit} = shot.model
    const {yaw,tilt,zoom,lift,detail=0} = zone === 'solar' ? solarShot(shot,t) : storageShot(shot,t)
    const at = center.clone().lerp(display,detail)
    camera.position.set(Math.sin(yaw),tilt,Math.cos(yaw)).setLength(radius*4).add(at)
    camera.lookAt(at)
    camera.updateMatrixWorld()
    camera.zoom = zoom
    fit(width,height,1.086)
    camera.setViewOffset(width,height,0,height*lift,width,height)
    renderer.shadowMap.needsUpdate = !mobile
    renderer.clearDepth()
    renderer.render(scene,camera)
  }
  function render(t) {
    if (closed || !Number.isFinite(t)) return
    const w=canvas.clientWidth, h=canvas.clientHeight
    if (!w || !h) return
    const ratio=Math.min(devicePixelRatio, mobile ? 1.35 : 1.85, (mobile ? 740 : 1720)/Math.max(w,h))
    if (width!==w || height!==h || dpr!==ratio) {
      width=w; height=h; dpr=ratio
      renderer.setPixelRatio(ratio)
      renderer.setSize(w,h,false)
      last=null
    }
    if (last===t) return
    last=t
    renderer.clear()
    if (t>.25 && t<1.66) draw('solar',t)
    if (t>1.28) draw('storage',t)
  }
  function dispose() {
    if (closed) return
    closed=true
    for (const shot of cache.values()) shot.model.dispose()
    cache.clear()
    renderer.dispose()
  }
  return {render,dispose}
}
