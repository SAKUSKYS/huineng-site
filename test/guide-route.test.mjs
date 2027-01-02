import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { runInNewContext } from 'node:vm'

const source = readFileSync(new URL('../public/assets/story/guide-route.js', import.meta.url), 'utf8')
const ids = 'opening software-demo workflows solutions products power-path mobile-app cases services about proposal'.split(' ')

function mount() {
  const root = {clientHeight:1000, scrollHeight:31000, nav:80}
  const mode = {matches:false}, nodes = {}
  const context = {
    window:{}, scrollY:0, matchMedia:() => mode,
    getComputedStyle:el => ({top:el.pinned ? root.nav+'px' : 'auto', getPropertyValue:() => root.nav+'px'}),
    document:{documentElement:root, getElementById:id => nodes[id], querySelectorAll:() => fields}
  }
  function section(id, y, height, flag, selectors = {}) {
    const flags = new Set(flag ? [flag] : [])
    return nodes[id] = {
      id, y, offsetHeight:height, flags, hasAttribute:k => flags.has(k), classList:{contains:k => flags.has(k)},
      querySelector:k => selectors[k], querySelectorAll:k => Array(selectors[k]),
      getBoundingClientRect() { return {top:this.y-context.scrollY, height:this.offsetHeight} }
    }
  }
  const stage = {offsetHeight:920, pinned:true}
  section('opening',0,4880,null,{'.panorama':{offsetHeight:1000}})
  const crossing = section('crossing',3880,5700,'data-tour-steps')
  // Both sticky panels can be at the top of the viewport at measurement time.
  section('software-demo',0,1000).closest = () => crossing
  section('workflows',0,1000,null,{'[role=tab]':6})
  section('solutions',9580,920)
  const fields = [10500,11500,12500,13500].map((y,i)=>section('scene'+i,y,1000))
  section('products',14500,2660,'data-track',{'.horizon':stage,'.product-stack details':4})
  section('power-path',17160,4600,'is-track',{'.path-stage':stage,'.path-rail button':4})
  section('mobile-app',20214.4,2325.6,'from-meter',{'.hand-stage':stage})
  section('cases',22540,1000)
  section('services',23540,4520,'data-reel',{'.horizon':stage,'.flow__step':5})
  section('about',28060,1200)
  section('proposal',29260,500)
  runInNewContext(source, context)
  const measure = () => structuredClone(context.window.HNGuideRoute.measure())
  return {measure, context, mode, root, nodes}
}

test('导览按各段实际滚动位置停靠，在吸顶期间重测仍得到同一路线', () => {
  const {measure,context} = mount()
  const route = measure()
  assert.deepEqual(route.chapters.map(c=>c.id), ids)
  assert.deepEqual(route.chapters.map(c=>c.y), [0,3880,4880,9500,14420,17365.2,20760,22460,23460,27980,29180])
  assert.deepEqual(route.stops.map(y=>Math.round(y*10)/10), [
    0,1440,2880,3880,4880,5620,6360,7100,7840,8580,9500,10500,11500,12500,13500,
    14420,15000,15580,16160,17365.2,18285.2,19205.2,20125.2,20760,22460,
    23460,24360,25260,26160,27060,27980,29180
  ])
  context.scrollY = 7130.5
  assert.deepEqual(measure(), route)
  assert.equal(context.scrollY, 7130.5)
})

test('竖屏保留能量链轨道，手机段不再重叠时按独立区块定位', () => {
  const {measure,root,nodes} = mount()
  root.nav = 64
  root.clientHeight = 740
  nodes['power-path'].querySelector('.path-stage').offsetHeight = 676
  nodes['power-path'].offsetHeight = 5*676
  nodes['mobile-app'].flags.clear()
  nodes['mobile-app'].y = 17160+5*676
  nodes.products.flags.clear()
  const {chapters,stops} = measure()
  assert.equal(chapters.find(c=>c.id==='mobile-app').y, 17160+5*676-64)
  assert.equal(stops.filter(y=>y>=17160 && y<20476).length, 4)
  assert.equal(stops.filter(y=>y>=14436 && y<17160).length, 1)
})

test('短屏和减弱动画布局去掉虚拟步进，按新导航高度与滚动上限重新计算', () => {
  const {measure,mode,root,nodes} = mount()
  mode.matches = true
  root.nav = 64
  nodes.opening.offsetHeight = 3880
  for(const node of Object.values(nodes)) node.flags.clear()
  nodes['software-demo'].offsetHeight = 640
  nodes['mobile-app'].y = 21760
  root.scrollHeight = 28800
  const {chapters,stops} = measure()
  assert.deepEqual(chapters.map(c=>c.id), ids)
  assert.deepEqual(stops, [
    0,1440,2880,3880,4520,9516,10500,11500,12500,13500,
    14436,17096,21696,22476,23476,27800
  ])
  assert.ok(chapters.every(c=>stops.includes(c.y)))
})
