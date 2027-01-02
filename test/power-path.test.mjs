import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { runInNewContext } from 'node:vm'

const source = readFileSync(new URL('../public/assets/story/power-path.js', import.meta.url), 'utf8')
const appSource = readFileSync(new URL('../public/assets/story/mobile-app.js', import.meta.url), 'utf8')

function mount({ reduced=false, width=1800, height=900, context=null, probe=false, withApp=false } = {}) {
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
  const stage = { offsetHeight:height-76, getBoundingClientRect:()=>({left:0,top:76}) }
  const compact = width<=850 || width<=height
  const canvas = Object.assign(element(), {
    clientWidth:width,
    clientHeight:compact ? height*.52 : stage.offsetHeight,
    getBoundingClientRect:stage.getBoundingClientRect,
    getContext:()=>context }) // The controls must also work without a drawing context.
  const elements = { canvas, '.path-stage':stage,'.path-index b':element(),'.path-pause':pause }
  root.querySelector = sel => elements[sel]
  root.querySelectorAll = sel => sel.includes('button') ? buttons : chapters
  let next, observer, time = 0
  const harness = {
    document:{getElementById:()=>root,addEventListener() {}},
    window:{},innerHeight:height,devicePixelRatio:1,
    scrollY:0,
    getComputedStyle:()=>({position:'sticky',top:'76px',getPropertyValue:()=> '76px'}),
    matchMedia:q=>({ matches:q.includes('reduced-motion')?reduced:compact,addEventListener(){} }),
    IntersectionObserver:class { constructor(fn){observer=fn} observe(){} },
    ResizeObserver:class { observe(){} },
    addEventListener:page.addEventListener,
    requestAnimationFrame:fn=>{next=fn;return 1}
  }
  root.getBoundingClientRect=()=>({top:76-harness.scrollY,height:stage.offsetHeight*5})
  harness.window.scrollTo=({top})=>{harness.scrollY=top;page.on.scroll()}
  const app=element(), hand=element(), phone=element()
  if(withApp) {
    hand.offsetHeight=stage.offsetHeight
    hand.getBoundingClientRect=stage.getBoundingClientRect
    phone.offsetHeight=550
    const carrier=element()
    carrier.getBoundingClientRect=()=>({left:width*.55,top:76,width:width*.4,height:stage.offsetHeight})
    const parts={'.hand-stage':hand,'.hand-body':phone,'.hand-stage-right':carrier,
      '.hand-copy':{children:[element(),element(),element(),element()]}}
    app.querySelector=sel=>parts[sel]??element()
    app.getBoundingClientRect=()=>{
      const lead=app.attrs['from-meter']?1.68:0
      const top=76+(5-lead)*stage.offsetHeight-harness.scrollY
      return {top,height:2*stage.offsetHeight,bottom:top+2*stage.offsetHeight}
    }
    // Both real scripts share the same browser window and scroll position.
    runInNewContext(appSource,{...harness,document:{getElementById:()=>app},HNStoryViewport:{height},
      addEventListener(){},requestAnimationFrame:()=>1,cancelAnimationFrame(){}})
  }
  // Only the VM sees this probe. Observe two fixed points per device after
  // the real scroll handler and rendering pass have run.
  const instrumented = probe ? source.replace(/\}\)\(\);?\s*$/, `
    window.projectDevices = () => gear.map(([x,,z]) =>
      [...project([x,1,z]), ...project([x+1,2,z])])
  })();`) : source
  runInNewContext(instrumented,harness)
  observer([{isIntersecting:true}])
  function finish(index) {
    for(let i=0;next&&i<45;i++){
      const paint=next;next=null;paint(time+=24)
    }
    assert.deepEqual(buttons.map(b=>b.attrs['aria-pressed']), buttons.map((_,i)=>String(i===index)))
    assert.deepEqual(chapters.map(c=>c.attrs['aria-hidden']), chapters.map((_,i)=>String(i!==index)))
  }
  return {root,buttons,pause,finish,canvas,page,stage,app,hand,phone,projectDevices:harness.window.projectDevices,
    intersect(isIntersecting){observer([{isIntersecting}])},
    scroll(p){harness.window.scrollTo({top:p*stage.offsetHeight})}}
}

function drawingContext(clearRect=()=>{}) {
  return new Proxy({
    clearRect,
    createLinearGradient(){return {addColorStop(){}}},
    createRadialGradient(){return {addColorStop(){}}},
  },{get:(obj,k)=>obj[k]??(()=>{})})
}

test('竖窗画布失效时保留分段画面，恢复后重绘且同尺寸不清空',()=>{
  let frames=0
  const context=drawingContext(()=>{frames++})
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

test('宽屏和手机沿四段运镜往返，章节中段仍有明显位移，同一滚动位置构图一致',()=>{
  for (const [width,height] of [[1800,900],[390,844]]) {
    const {canvas,scroll,finish,pause,projectDevices}=mount({width,height,context:drawingContext(),probe:true})
    // Freeze ambient effects and skip easing, so one frame reaches the exact scroll position.
    pause.on.click()
    function sample(step) {
      const p=step/8
      scroll(p)
      finish(Math.min(3,Math.floor(p)))
      const points=projectDevices()
      assert.equal(points.length,4)
      assert.ok(points.flat().every(Number.isFinite),width+'px @ '+p)
      return points
    }
    const frames=Array.from({length:4*8+1},(_,step)=>sample(step))
    for(let step=frames.length-1;step>=0;step--) assert.deepEqual(sample(step),frames[step],width+'px @ '+step/8)
    // Ignore the transition between chapters. Panning moves the centre;
    // zooming or orbiting around the centre also moves the upper corner.
    const threshold=Math.min(canvas.clientWidth,canvas.clientHeight)*.02
    for(let device=0;device<4;device++) {
      const [start,mid,end]=[3,4,5].map(step=>frames[device*8+step][device])
      const distance=(point,i)=>Math.hypot(point[i]-start[i],point[i+1]-start[i+1])
      const shift=Math.max(distance(mid,0),distance(mid,2),distance(end,0),distance(end,2))
      assert.ok(shift>=threshold,width+'px 第 '+(device+1)+' 段中间设备只移动了 '+shift.toFixed(1)+'px')
    }
  }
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

test('告警手机翻面后交给巡检页，反向滚回时恢复章节操作，降级布局不重叠',()=>{
  const {scroll,finish,pause,stage,app,hand,phone,intersect}=mount({context:drawingContext(),withApp:true})
  assert.equal(app.attrs['from-meter'],true)
  pause.on.click()
  for(const p of [3.4,3.65,3.8,4,3.8,3.65,3.4]) {
    scroll(p)
    finish(3)
    assert.equal(stage.inert,p>=3.66)
    assert.equal(hand.attrs['--stage-visible'],p>3.57?'visible':'hidden')
    assert.equal(hand.attrs['--app-events'],p>3.91?'auto':'none')
    if(p===3.65) assert.match(phone.style.transform,/rotateY\(-90deg\)/)
    assert.doesNotMatch(phone.style.transform,/NaN|Infinity/)
  }
  intersect(false)
  scroll(4)
  intersect(true)
  assert.equal(hand.attrs['--app-events'],'auto')
  for(const options of [{reduced:true},{width:740,height:390},{context:null}]) {
    const fallback=mount({context:drawingContext(),withApp:true,...options})
    assert.equal(fallback.app.attrs['from-meter'],false)
    assert.equal(fallback.stage.inert,false)
  }
})

test('减少动态效果或短视口下不延长页面，四个阶段可直接选择',()=>{
  for (const options of [{reduced:true},{width:790,height:370}]) {
    const {root,buttons,finish}=mount(options)
    assert.equal(root.attrs['is-track'],false)
    for(const n of [0,3,2,1]) {buttons[n].on.click();finish(n)}
  }
})
