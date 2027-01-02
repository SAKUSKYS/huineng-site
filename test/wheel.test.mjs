import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { runInNewContext } from 'node:vm'

const source = readFileSync(new URL('../public/assets/story/wheel.js', import.meta.url), 'utf8')

function mount(start=500) {
  const events = {}, frames = new Map()
  const listen = (name,fn) => { events[name]=fn }
  const mode = {matches:true, addEventListener:listen}
  const page = {scrollHeight:3000, clientHeight:1000}, body = {}
  const target = {closest:()=>null, parentElement:body}
  let now=0, id=0
  const win = {
    scrollY:start, devicePixelRatio:1, performance:{now:()=>now},
    document:{scrollingElement:page, body, getElementById:()=>target, addEventListener:listen},
    addEventListener:listen, removeEventListener(name) { delete events[name] },
    matchMedia:()=>mode, getComputedStyle:el=>el,
    requestAnimationFrame(fn) { frames.set(++id,fn); return id },
    cancelAnimationFrame(key) { frames.delete(key) },
    scrollTo({top,behavior}) {
      assert.equal(behavior,'instant')
      assert.ok(top>=0 && top<=2000)
      win.scrollY=Math.round(top)
    }
  }
  win.window=win
  runInNewContext(source,win)
  function wheel(deltaY, opts={}) {
    const e={target,deltaY,deltaX:0,deltaMode:0,cancelable:true,
      preventDefault() { this.defaultPrevented=true }, ...opts}
    events.wheel?.(e)
    return !!e.defaultPrevented
  }
  function advance(ms, interval=20) {
    for(; ms>0; ms-=interval) {
      now+=Math.min(ms,interval)
      const pending=[...frames.values()]
      frames.clear()
      pending.forEach(fn=>fn(now))
      assert.ok(frames.size<=1)
    }
    return win.scrollY
  }
  return {win,mode,events,frames,body,target,wheel,advance}
}

test('滚轮先加速再减速，连续刻度叠加且不重置在途位移',()=>{
  const a=mount(), b=mount()
  assert.ok(a.wheel(200) && b.wheel(200))
  const first=a.advance(80)-500
  const second=a.advance(80)-500
  assert.ok(first>0 && second>2*first)
  b.advance(80)
  b.wheel(200)
  assert.ok(Math.abs(b.advance(80)-500-second-first)<=1)
  assert.ok(700-a.advance(120)<first)
  assert.equal(a.advance(300),700)
  assert.equal(b.advance(500),900)
  assert.equal(b.frames.size,0)
})

test('曲线按时间推进，刷新率不改变距离，长帧后不会一步跳到终点',()=>{
  const slow=mount(), fast=mount(), delayed=mount()
  for(const page of [slow,fast,delayed]) page.wheel(160)
  for(let i=0;i<6;i++) assert.equal(slow.advance(64,16),fast.advance(64,8))
  assert.equal(slow.win.scrollY,660)
  assert.ok(delayed.advance(400,400)<530)
  assert.equal(delayed.advance(400),660)
})

test('反向从实际位置立即折返，行和页单位换算后仍限制在文档边界',()=>{
  const {wheel,advance}=mount()
  wheel(350)
  const turn=advance(100)
  wheel(-100)
  assert.ok(advance(20)<turn)
  assert.equal(advance(500),turn-100)
  wheel(-1,{deltaMode:2})
  assert.equal(advance(500),0)
  assert.ok(!wheel(-100))
  wheel(3,{deltaMode:1})
  assert.equal(advance(500),48)
  wheel(2,{deltaMode:2})
  assert.ok(wheel(100))
  assert.equal(advance(500),2000)
  assert.ok(!wheel(100))
})

test('键盘、触摸、导航及外部滚动可立即接管，不被余速拉回',()=>{
  const {wheel,advance,events,win,frames}=mount()
  for(const name of ['keydown','pointerdown','touchstart','click','focusin','popstate','visibilitychange','resize']) {
    wheel(120)
    const at=advance(60)
    events[name]()
    assert.equal(frames.size,0)
    assert.equal(advance(400),at)
  }
  wheel(120)
  advance(50)
  win.scrollY=1500
  assert.equal(advance(500),1500)
  assert.equal(frames.size,0)
})

test('缩放、触控板、嵌套滚动、弹窗和减少动态效果保留原生行为',()=>{
  const {wheel,advance,mode,events,body,target,frames}=mount()
  for(const opts of [{ctrlKey:true},{metaKey:true},{altKey:true},{shiftKey:true},{deltaX:140},{cancelable:false}]) {
    assert.ok(!wheel(120,opts))
  }
  target.parentElement={scrollHeight:500,clientHeight:200,overflowY:'auto',parentElement:body}
  assert.ok(!wheel(120))
  target.parentElement=body
  assert.ok(!wheel(120,{target:{closest:selector=>selector.includes('dialog')}}))
  body.overflowY='hidden'
  assert.ok(!wheel(120))
  body.overflowY='visible'
  assert.ok(wheel(120))
  assert.ok(!wheel(2.5) && !wheel(80))
  assert.equal(frames.size,0)
  advance(140)
  assert.ok(wheel(120))
  mode.matches=false
  events.change()
  assert.equal(frames.size,0)
  assert.ok(!wheel(120))
  assert.equal(advance(500),500)
  mode.matches=true
  events.change()
  assert.ok(wheel(120))
  assert.equal(advance(500),620)
})
