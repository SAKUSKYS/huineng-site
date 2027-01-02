import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { runInNewContext } from 'node:vm'

const source = readFileSync(new URL('../public/assets/story/power-path.js', import.meta.url), 'utf8')

function mount({ reduced=false, width=1800, height=900, context=null } = {}) {
  function element() {
    const attrs = {}, on = {}
    return {
      attrs, on, setAttribute(k,v) { attrs[k]=String(v) },
      style: { setProperty(k,v) { attrs[k]=v } },
      classList: { toggle(k,v) { attrs[k]=v } },
      addEventListener(k,fn) { on[k]=fn },
    }
  }
  const root = element(), page = element(), pause = element()
  const chapters = Array.from({length:4},element), buttons = Array.from({length:4},element)
  const stage = { offsetHeight:height-76 }
  const canvas = Object.assign(element(), { clientWidth:width*.65, clientHeight:height*.7,
    getContext:()=>context }) // The controls must also work without a drawing context.
  const elements = { canvas, '.path-stage':stage,'.path-index b':element(),'.path-pause':pause }
  root.querySelector = sel => elements[sel]
  root.querySelectorAll = sel => sel.includes('button') ? buttons : chapters
  let next, observer, time = 0
  const harness = {
    document:{getElementById:()=>root,addEventListener() {}},
    window:{},innerHeight:height,devicePixelRatio:1,
    scrollY:0,
    getComputedStyle:()=>({top:'76px',getPropertyValue:()=> '76px'}),
    matchMedia:q=>({ matches:q.includes('reduced-motion')?reduced:width<=850||width<=height,addEventListener(){} }),
    IntersectionObserver:class { constructor(fn){observer=fn} observe(){} },
    ResizeObserver:class { observe(){} },
    addEventListener:page.addEventListener,
    requestAnimationFrame:fn=>{next=fn;return 1}
  }
  root.getBoundingClientRect=()=>({top:76-harness.scrollY,height:stage.offsetHeight*5})
  harness.window.scrollTo=({top})=>{harness.scrollY=top;page.on.scroll()}
  runInNewContext(source,harness)
  observer([{isIntersecting:true}])
  function finish(index) {
    for(let i=0;next&&i<45;i++){
      const paint=next;next=null;paint(time+=24)
    }
    assert.deepEqual(buttons.map(b=>b.attrs['aria-pressed']), buttons.map((_,i)=>String(i===index)))
    assert.deepEqual(chapters.map(c=>c.attrs['aria-hidden']), chapters.map((_,i)=>String(i!==index)))
  }
  return {root,buttons,pause,finish,canvas,page,scroll(p){harness.window.scrollTo({top:p*stage.offsetHeight})}}
}

test('竖窗画布失效时保留分段画面，恢复后重绘且同尺寸不清空',()=>{
  let frames=0
  const context=new Proxy({
    clearRect(){frames++},
    createLinearGradient(){return {addColorStop(){}}},
    createRadialGradient(){return {addColorStop(){}}},
  },{get:(obj,k)=>obj[k]??(()=>{})})
  const {root,canvas,page,finish,buttons}=mount({context,width:1249,height:1259})
  finish(0)
  assert.ok(frames>0)
  const count=frames
  canvas.on.contextlost()
  assert.equal(root.attrs['path-static'],true)
  buttons[3].on.click()
  finish(3)
  assert.equal(root.attrs['data-path-step'],'3')
  assert.equal(frames,count)
  canvas.on.contextrestored()
  finish(3)
  assert.equal(root.attrs['path-static'],false)
  assert.ok(frames>count)
  for(const key of ['width','height']) Object.defineProperty(canvas,key,{writable:false})
  page.on.pageshow()
  finish(3)
})

test('首页功率链路正反向与四段跳转共用同一个自然滚动位置',()=>{
  const {root,buttons,pause,finish,scroll}=mount()
  assert.equal(root.attrs['is-track'],true)
  finish(0)
  for (const n of [1,2,3,2,1,0]) {
    scroll(n+.5)
    finish(n)
    assert.equal(Number(buttons[n].attrs['--fill']),.5)
  }
  pause.on.click()
  assert.equal(pause.attrs['aria-label'],'继续动画')
  for(const n of [3,0,2,1]) {buttons[n].on.click();finish(n)}
})

test('减少动态效果或短视口下不延长页面，四个阶段可直接选择',()=>{
  for (const options of [{reduced:true},{width:790,height:370}]) {
    const {root,buttons,finish}=mount(options)
    assert.equal(root.attrs['is-track'],false)
    for(const n of [0,3,2,1]) {buttons[n].on.click();finish(n)}
  }
})
