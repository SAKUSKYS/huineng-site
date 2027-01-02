import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { runInNewContext } from 'node:vm'

const source = readFileSync(new URL('../public/assets/story/journey.js', import.meta.url), 'utf8')
const height = 900, width = 1400

function mount() {
  let position = 0, paint
  const events = {}
  const listen = (name, fn) => { events[name] = fn }
  const mode = { matches:true, addEventListener:listen }
  function element(i, children = {}) {
    const attrs = new Set()
    return {
      offsetWidth:width, offsetHeight:height,
      style:{ setProperty(k,v) { this[k] = String(v) }, removeProperty(k) { delete this[k] } },
      getBoundingClientRect:() => ({ top:(i-position)*height, bottom:(i+1-position)*height, left:120, width:300, height }),
      querySelector:s => children[s], querySelectorAll:s => children[s],
      classList:{ toggle(){}, contains:() => true },
      toggleAttribute:(k,on) => on ? attrs.add(k) : attrs.delete(k),
      removeAttribute:k => attrs.delete(k), hasAttribute:k => attrs.has(k)
    }
  }
  const frames = Array.from({length:4}, (_,i) => element(i))
  const stops = frames.map((el,i) => element(i, {
    '.on-site':el, '.on-site__back':{ src:i+'.webp' }, '.horizon':el, '.on-site__display':el
  }))
  const nodes = {
    solutions:element(-1,{ '.sol':frames.map((_,i) => element(i)) }),
    '.field-tour':element(), '#workflows':element(), 'power-path':element(5,{ '.path-stage':element() }),
    '#products':element(4,{ '.horizon':element(4), '.equipment':element(4,{ '.device-art':element() }) })
  }
  const find = key => nodes[key]
  class Observer { observe(){} }
  runInNewContext(source, {
    document:{ querySelectorAll:() => stops, getElementById:find, querySelector:find,
      documentElement:{clientWidth:1600}, fonts:{ready:{then(){}}} },
    HNStoryViewport:{height}, matchMedia:() => mode, getComputedStyle:() => ({top:'76px'}),
    ResizeObserver:Observer, MutationObserver:Observer, addEventListener:listen,
    requestAnimationFrame(fn) { paint = fn; return 1 }
  })
  return { frames, stops, tour:nodes['.field-tour'],
    scroll(p) { position = p; events.scroll(); paint() },
    enable(on) { mode.matches = on; events.change(); paint() } }
}

test('四个场景的三处接缝两侧屏幕中心和透视姿态一致，向上滚动可复现', () => {
  const { frames, scroll } = mount()
  const samples = new Map()
  function sample(p) {
    scroll(p)
    const i = Math.floor(p)
    const pair = [i,i+1].map(j => {
      const style = frames[j].style
      assert.equal(style['--in-frame'], 'visible')
      assert.equal(+style['--screen-alpha'], 1)
      // Alternating 36% / 6% / 58% columns put screen centres at 71% and 29%.
      const [lens,x,y,z,yaw,pitch,scale] = style['--pose'].replace('translate3d','translate')
        .match(/-?[\d.]+(?:e-?\d+)?/g).map(Number)
      return [lens, x + width*(j%2 ? .29 : .71), y + (j-p)*height + parseFloat(style['--pin']), z, yaw, pitch, scale]
    })
    pair[0].forEach((value,k) => assert.ok(Math.abs(value-pair[1][k]) < .02, '接缝 @ '+p))
    return pair
  }
  for (let i=0; i<3; i++) {
    for (const f of [.32,.5,.68]) samples.set(i+f, sample(i+f))
    assert.ok(Math.abs(samples.get(i+.5)[0][1] - width/2) < .02)
  }
  for (const [p,pair] of [...samples].reverse()) assert.deepEqual(sample(p), pair)
})

test('远离现场区时不逐项读取布局，反向滚回能恢复现场展示', () => {
  const { frames, stops, scroll } = mount()
  let reads=0
  for (const stop of stops) {
    const measure=stop.getBoundingClientRect
    stop.getBoundingClientRect=()=>{ reads++; return measure() }
  }
  for (const p of [-6,-5,6,7]) scroll(p)
  assert.equal(reads,0)
  assert.ok(frames.every(frame=>frame.style['--in-frame']==='hidden'))
  scroll(2)
  assert.equal(reads,4)
  assert.equal(frames[2].style['--in-frame'],'visible')
})

test('产品段未启用滚动轨道时末屏自然滑出，降级清除遮罩和交互限制', () => {
  const { frames, scroll, enable, tour } = mount()
  const last = frames.at(-1).style
  scroll(3.7)
  assert.equal(last['--in-frame'], 'visible')
  assert.equal(parseFloat(last['--pin']), 0)
  assert.equal(+last['--screen-alpha'], 1)
  scroll(4.01)
  assert.equal(last['--in-frame'], 'hidden')
  scroll(2.5)
  assert.ok(last.maskImage)
  assert.ok(frames[3].hasAttribute('data-passive'))
  enable(false)
  assert.ok(!tour.hasAttribute('data-film'))
  assert.equal(last.maskImage, '')
  assert.ok(!frames[3].hasAttribute('data-passive'))
  enable(true)
  assert.ok(tour.hasAttribute('data-film') && last.maskImage)
})
