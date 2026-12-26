// One canvas for all zones. Render only on movement, with a static model preview
// underneath for browsers without WebGL. No network or telemetry access here.
import { makeScene, rendererFor, Raycaster, Vector3, attachDisplays } from './models.js'

export function createViewer(canvas, circuits, onHit, place) {
  const renderer = rendererFor(canvas)
  const cache = new Map()
  const reduced = matchMedia('(prefers-reduced-motion: reduce)')
  const ray = new Raycaster()
  const angles = {campus: .57, power: .26, storage: .52, solar: -.52}
  let width = 1, height = 1, active, key, drag, frame, progress = 0, choice = 'power'
  let selected = 0
  const easeInOut = (t) => { t = Math.max(0, Math.min(1, t)); return t*t*(3-2*t) }
  let angle = 0, goal = 0, focus = 0, target = 0, depth = 0, close = false

  function getScene(id) {
    if (cache.has(id)) return cache.get(id)
    const model = makeScene({zone:id})
    model.grid.visible = false
    model.shadow.material.opacity = .19
    model.scene.children.find(x => x.isHemisphereLight).intensity = 2.14
    if (id === 'power') {
      for (const c of circuits) {
        const cabinet = model.subject.children.find(g=>g.userData.twinId===c.id)
        const channels = new Map(c.phaseCurrent.map((value,i) =>
          [c.id+'.i'+'abc'[i],{value,unit:'A',quality:'good'}]))
        const rows = [['P', c.power+' kW'],['I', c.current+' A'],['U', c.voltage.toFixed(1)+' V']]
          .map(([symbol,value])=>({symbol,value,state:'good'}))
        for (const item of attachDisplays(cabinet)) item.draw({rows},channels)
      }
    }
    model.subject.traverse(node => {
      const item = circuits.find(c => c.id === node.userData.switchIndicator)
      if (item) node.material.color.setHex(item.closed ? 0x1be3a7 : 0xff995a)
    })
    cache.set(id, model)
    return model
  }
  function animate() {
    if (!frame && progress < 2.85) frame = requestAnimationFrame(draw)
  }
  function draw() {
    frame = 0
    if (!active || progress >= 2.85 || !width) return
    const { scene, camera, center, radius, anchors } = active
    const ease = reduced.matches || drag ? 1 : .19
    angle += (goal-angle)*ease
    focus += (target-focus)*ease
    depth += (Number(close)-depth)*ease
    const campus = key === 'campus'
    const room = key === 'power'
    const approach = campus ? progress * 2 : Math.max(0, 1 - progress) * 2
    const flight = reduced.matches ? 0 : approach ** 2
    const arrival = room ? easeInOut((progress-1.10)/.8) : 0
    const macro = easeInOut((progress-1.98)/.43)
    const yaw = (angle - flight*.43)*(1-arrival) + arrival*(-.50+.59*macro)
    const tilt = ((campus ? .74 : room ? .55 : .50) + flight*.37 - depth*.32)*(1-arrival) + arrival*(.22-.24*macro)
    const look = center.clone()
    if (campus) look.lerp(new Vector3(...anchors[choice]), flight*.73)
    if (room) {
      look.lerp(new Vector3(focus,1.49,1.75),depth)
      const circuit=circuits[selected].id
      const [x,,z]=anchors[circuit]
      look.lerp(new Vector3(x,1.29+macro*.75,z+macro*.595),arrival)
      // Fade the hall and the other bays in place. Keep using the original
      // cabinet geometry, lights and dial textures through the entire dolly.
      const opacity=1-easeInOut((progress-1.19)/.43)
      if (active.fade!==opacity || active.circuit!==circuit) {
        for (const object of active.subject.children) {
          const alpha = object.userData.twinId===circuit ? 1 : opacity
          object.visible=alpha>0
          if (object.visible) object.traverse(mesh=>{
            const mat=mesh.material
            if (!mat) return
            if(mat.transparent!==(alpha<1)) {mat.transparent=alpha<1;mat.needsUpdate=true}
            mat.opacity=alpha
          })
        }
        active.shadow.visible=opacity>0
        active.shadow.material.opacity=.19*opacity
        if (active.fade===0 || !opacity) renderer.shadowMap.needsUpdate=true
        active.circuit=circuit
        active.fade=opacity
      }
    }
    camera.position.set(Math.sin(yaw),tilt,Math.cos(yaw)).setLength(radius*4).add(look)
    camera.lookAt(look)
    camera.updateMatrixWorld()
    active.fit(width,height,campus ? 1.08 : 1.09)
    const viewHeight = camera.top - camera.bottom
    const full = Math.max(3.45,2.48*height/width)
    const lens = Math.max(.96,1.68*height/width)
    const scale = Math.exp(Math.log(viewHeight/full)*arrival + Math.log(full/lens)*macro)
    camera.zoom = campus ? 1+flight*.96 : (1-flight*.22+depth*1.21*(1-arrival))*scale
    camera.updateProjectionMatrix()
    renderer.render(scene,camera)
    const positions = {}
    for (const [id, xyz] of Object.entries(anchors)) {
      const p = new Vector3(...xyz).project(camera)
      positions[id] = [(1+p.x)/2,(1-p.y)/2]
    }
    place(positions)
    if (Math.abs(angle-goal)+Math.abs(target-focus)+Math.abs(depth-Number(close))>.0008) animate()
  }
  function size() {
    width = canvas.clientWidth
    height = canvas.clientHeight
    renderer.setPixelRatio(Math.min(devicePixelRatio,1.8,1900 / Math.max(width,height,1)))
    renderer.setSize(width,height,false)
    animate()
  }
  const observer = new ResizeObserver(size)
  observer.observe(canvas)
  function update(id, value, zone, index) {
    selected = index
    choice = zone
    progress = value
    if (value >= 2.85) return
    if (key !== id) {
      key = id
      active = getScene(id)
      angle = goal = angles[id]
      close = false
      depth = 0
      renderer.shadowMap.needsUpdate = true
      size()
    }
    animate()
  }
  function inspect(index) {
    if (key !== 'power') return
    const x = active.anchors[circuits[index].id][0]
    close = !close || x !== target
    goal = close ? .07 : angles[key]
    target = x
    animate()
  }
  function reset() {
    goal = angles[key] + Math.round((angle-angles[key])/(Math.PI*2))*Math.PI*2
    close = false
    animate()
  }
  function rotate(delta = .45) { goal += delta; close = false; animate() }
  canvas.addEventListener('keydown', e => {
    if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
      e.preventDefault()
      rotate(e.key === 'ArrowRight' ? .28 : -.28)
    }
    if (e.key === 'Home') reset()
  })
  canvas.addEventListener('pointerdown', e => {
    if (!e.isPrimary || e.button !== 0) return
    drag = {start:e.clientX, angle, moved:false}
    canvas.setPointerCapture(e.pointerId)
  })
  canvas.addEventListener('pointermove',e=>{
    if (!drag || !e.isPrimary) return
    const dx=e.clientX-drag.start
    if (Math.abs(dx)>5) drag.moved=true
    if (!drag.moved) return
    goal=drag.angle-dx/width*4.4
    animate()
  })
  canvas.addEventListener('pointerup',e=>{
    if (!drag || !e.isPrimary) return
    const click = !drag.moved
    drag = null
    if (!click) return
    const box = canvas.getBoundingClientRect()
    ray.setFromCamera({x:2*(e.clientX-box.left)/box.width-1,y:1-2*(e.clientY-box.top)/box.height},active.camera)
    let hit = ray.intersectObject(active.subject,true)[0]?.object
    while (hit && hit !== active.subject) {
      if (key === 'campus' && ['solar','storage','factory','power'].includes(hit.name)) {
        onHit(hit.name === 'factory' ? 'power' : hit.name)
        return
      }
      const index = circuits.findIndex(c => c.id === hit.userData.twinId)
      if (key === 'power' && index >= 0) { onHit(index); return }
      hit = hit.parent
    }
    reset()
  })
  canvas.addEventListener('lostpointercapture',()=>{ drag = null })
  return { update, rotate, reset, inspect }
}
