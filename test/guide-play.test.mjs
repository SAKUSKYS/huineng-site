import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { runInNewContext } from 'node:vm'

const source = readFileSync(new URL('../public/assets/story/guide-play.js',import.meta.url),'utf8')

function mount({start=0, stops=[0,1000,2000], reduced=false}={}) {
  const changes=[], writes=[], route={stops}, frames=new Map()
  let now=0, id=0
  const browser = {
    window:{}, scrollY:start, innerHeight:1000, matchMedia:()=>({matches:reduced}),
    requestAnimationFrame(fn) { frames.set(++id, fn); return id },
    cancelAnimationFrame(key) { frames.delete(key) },
    scrollTo({top,behavior}) {
      assert.equal(behavior,'instant')
      assert.ok(Number.isFinite(top))
      writes.push(top)
      browser.scrollY=Math.round(top)
    }
  }
  runInNewContext(source,browser)
  const player=browser.window.HNGuidePlay.create({route:()=>route,onChange:v=>changes.push(v)})
  function tick(ms=0) {
    now+=ms
    const callbacks=[...frames.values()]
    frames.clear()
    callbacks.forEach(fn=>fn(now))
    assert.equal(frames.size,player.playing?1:0)
  }
  function advance(ms) {
    while(ms>0) { const dt=Math.min(ms,20); tick(dt); ms-=dt }
  }
  return {player,writes,changes,route,tick,advance,y:()=>browser.scrollY}
}

test('中途启动立即结束原生滚动，按当前阅读位置平滑续播并响应调速与暂停',()=>{
  const {player,changes,writes,tick,advance,y}=mount({start:500})
  player.play()
  player.play()
  assert.deepEqual(writes,[500])
  tick()
  advance(200)
  assert.ok(y()>500 && y()<580) // Ease in more gently than constant speed.
  player.setSpeed(2)
  advance(375)
  assert.equal(y(),1000)
  advance(700)
  assert.equal(y(),1000)
  advance(475)
  assert.equal(y(),1500)
  player.pause()
  player.pause()
  advance(3000)
  assert.equal(y(),1500)
  player.play()
  tick()
  advance(475)
  assert.equal(y(),2000)
  assert.deepEqual(changes,[true,false,true,false])
})

test('首屏停留，跳过重复和亚像素节点，到达终点后再次播放从头开始',()=>{
  const {player,changes,tick,advance,y}=mount({stops:[0,0,1000.4,1000.4,1000.8,2000]})
  player.play()
  tick()
  advance(1400)
  assert.equal(y(),0)
  advance(1920)
  assert.equal(y(),1000)
  advance(3300)
  assert.equal(y(),2000)
  assert.equal(player.playing,false)
  player.play()
  assert.equal(y(),0)
  assert.deepEqual(changes,[true,false,true])
})

test('减少动态效果时只在停留后直接进入下一站',()=>{
  const {player,writes,changes,tick,advance}=mount({reduced:true,start:300})
  player.play()
  tick()
  advance(1399)
  assert.deepEqual(writes,[300])
  advance(1)
  assert.deepEqual(writes,[300,1000])
  advance(1400)
  assert.deepEqual(writes,[300,1000,2000])
  assert.deepEqual(changes,[true,false])
})

test('长帧不跳屏，路线变化后重新定位，空路线和零距离不循环',()=>{
  const {player,route,changes,tick,advance,y}=mount({start:500})
  player.play()
  tick()
  tick(10000)
  assert.ok(y()>=500 && y()<550)
  route.stops=[0,750]
  advance(500)
  assert.equal(y(),750)
  for(const stops of [[],[0],[0,0]]) { route.stops=stops; player.play(); tick() }
  assert.deepEqual(changes,[true,false])
})
