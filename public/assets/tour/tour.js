import { circuits, sampledAt } from './record.js'
import { solar, storage } from './energy.js'

const $ = id => document.getElementById(id)
const all = selector => [...document.querySelectorAll(selector)]
const svg = id => '<svg aria-hidden="true"><use href="#'+id+'"/></svg>'
const clamp = (value, min=0, max=1) => Math.max(min,Math.min(max,value))
const date = iso => iso.slice(5,10).replace('-','月')+'日 '+iso.slice(11,16)
const reduce = matchMedia('(prefers-reduced-motion: reduce)')
const stage = $('stage')
const scenes = all('.scene')
const zoneNames = {power:'配电房',solar:'屋顶光伏',storage:'储能区'}
const energy={solar,storage}
const series=()=>energy[$('energySeries').value]||circuits[selected]
const history = () => series().history
let selected = 0, zone='power', mode=0, phone=0, current=-1, model, viewer, progress=0
let minute=60, timer, bounds=[]
const group = (selector, active) => all(selector+' button').forEach((b,i) => b.setAttribute('aria-pressed',String(i===active)))
const pair = (label,value) => '<div class="pair"><span>'+label+'</span><b>'+value+'</b></div>'
const mainValue = (value, unit='kW') => '<div class="zone-value">'+value+'<small>'+unit+'</small></div>'
const position = c => c.closed ? '合闸' : '分闸'

function limits(series) {
  const numbers=series.map(d=>d[1]), min=Math.min(...numbers), max=Math.max(...numbers)
  const delta = Math.max((max-min)*.1,.2)
  return [min>=0 ? Math.max(0,min-delta) : min-delta,max+delta]
}
function path(series,range) {
  return series.map(([,n],i)=> (i?'L':'M') + (i*100/(series.length-1)).toFixed(3)+' '+
    (100*(range[1]-n)/(range[1]-range[0])).toFixed(3)).join(' ')
}
function chart(series, id, color, grid=false) {
  const d = path(series,limits(series))
  return '<svg class="spark" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">'+
    '<defs><linearGradient id="'+id+'" x2="0" y2="1"><stop stop-color="'+color+'" stop-opacity=".32"/><stop offset="1" stop-color="'+color+'" stop-opacity="0"/></linearGradient></defs>'+
    (grid?'<path vector-effect="non-scaling-stroke" stroke="#b8dcfa2b" stroke-dasharray="3 5" stroke-width="1" d="M0 0H100 M0 25H100 M0 50H100 M0 75H100 M0 100H100"/>':'')+
    '<path stroke="none" fill="url(#'+id+')" d="'+d+'V100H0Z"/>'+
    '<path vector-effect="non-scaling-stroke" stroke="'+color+'" stroke-width="'+(grid?2.5:1.65)+'" d="'+d+'"/></svg>'
}
function visit() {
  const cabinet=circuits[selected]
  $('detailName').innerHTML='<i></i>'+cabinet.code+' · '+cabinet.name
  $('phaseBars').innerHTML=cabinet.phaseCurrent.map((amps,i)=>
    '<div style="--level:'+amps/Math.max(1,...cabinet.phaseCurrent)+'"><span>'+'ABC'[i]+' 相</span><b>'+amps.toFixed(1)+' <small>A</small></b><i></i></div>').join('')
  document.querySelector('.detail .source').textContent='历史快照 · '+date(sampledAt)
  $('visitNext').innerHTML=(zone==='power'?'仪表特写':zone==='solar'?'光伏出力':'充放电曲线')+svg('down')
  $('zoneTitle').textContent=zoneNames[zone]
  all('#zones button').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.zone===zone)))
  const c=circuits[selected], pv=zone==='solar'
  const asset=zone==='power' ? c : pv ? solar : storage
  const caption=zone==='power'?c.code+' · '+c.name:pv?'光伏出力':'储能功率'
  const status=zone==='power'?position(c):pv?'交流侧':asset.power<0?'充电':'放电'
  const detail=zone==='power'?pair('AB 线电压',c.voltage+' V')+pair('回路电流',c.current+' A')+pair('柜内温度',c.temperature+' ℃'):
    pv?pair('东区 / 西区',asset.east.toFixed(1)+' / '+asset.west.toFixed(1)+' kW')+pair('辐照度',asset.irradiance+' W/m²')+pair('组件温度',asset.panel+' ℃'):
      pair('荷电状态',asset.soc.toFixed(1)+' %')+pair('直流电压',asset.dcVoltage+' V')+pair('电池温度',asset.temperature+' ℃')
  $('zoneInfo').innerHTML='<div class="pair"><b>'+caption+'</b><span>'+status+'</span></div>'+
    mainValue(asset.power.toFixed(1))+chart(asset.history,'visitLine','#1265ee')+detail+
    '<div class="source">'+(pv?'模型回放':'历史快照')+' · '+date(asset.sampledAt||sampledAt)+'</div>'
}
function meter() {
  const c=circuits[selected]
  $('selectedName').textContent=c.code+' · '+c.name
  $('position').textContent=position(c)
  $('position').style.color=c.closed?'#52e0c3':'#b1c2d7'
  $('meter').innerHTML='<span>有功功率</span>'+mainValue(c.power.toFixed(1))
  const fields=[
    [['AB 线电压',c.voltage,'V'],['回路电流',c.current,'A'],['功率因数',c.factor,''],['设备温度',c.temperature,'℃']],
    ['A','B','C'].flatMap((p,i)=>[[p+' 相电压',c.phaseVoltage[i],'V'],[p+' 相电流',c.phaseCurrent[i],'A']]),
    [['电压 THD',c.thdu,'%'],['电流 THD',c.thdi,'%'],['电压不平衡度',c.unbu,'%'],['电流不平衡度',c.unbi,'%']]
  ][mode]
  $('readings').innerHTML=fields.map(([label,n,u])=>'<div><span>'+label+'</span><b>'+(n??'—')+' <small>'+(n==null?'':u)+'</small></b></div>').join('')
  group('#readModes',mode)
}
function displayTime(index) {
  minute=clamp(index,0,history().length-1)
  const [time,n]=history()[minute]
  $('when').textContent=time
  $('clock').textContent=time+' / '+history().at(-1)[0]
  $('kw').textContent=n.toFixed(1)
  $('cursor').style.left=100*minute/(history().length-1)+'%'
  $('cursor').firstElementChild.style.top=100*(bounds[1]-n)/(bounds[1]-bounds[0])+'%'
  for(const id of ['minute','scrub']) {
    $(id).value=minute
    $(id).setAttribute('aria-valuetext',time+' · '+n+' 千瓦')
  }
}
function playback(start) {
  clearInterval(timer)
  timer=undefined
  if(start) {
    if(minute>=history().length-1) displayTime(0)
    timer=setInterval(()=>{
      displayTime(minute+1)
      if(minute===history().length-1) playback(false)
    },220)
  }
  $('play').innerHTML=svg(start?'pause':'playIcon')+(start?'暂停':'播放')
}
function drawCurve() {
  playback(false)
  const data=history(), values=data.map(p=>p[1])
  const kind=$('energySeries').value
  $('series').hidden=kind!=='power'
  document.querySelector('.timeline h2').textContent={power:'一个小时的用电起伏。',solar:'阳光，转化为电力。',storage:'看见每一次充放电。'}[kind]
  document.querySelector('.timeline .source').textContent=(kind==='solar'?'模型回放':'历史快照')+' · '+date(series().sampledAt||sampledAt)
  document.querySelector('.stats small').textContent=kind==='storage'?'功率 · kW':'有功功率 · kW'
  for(const id of ['minute','scrub']) $(id).max=data.length-1
  bounds=limits(data)
  const high=Math.max(...values), low=Math.min(...values)
  for (const [id,n] of [['high',high],['low',low]]) {
    $(id).querySelector('b').textContent=n.toFixed(1)
    $(id).onclick=()=>{playback(false);displayTime(values.indexOf(n))}
  }
  $('mean').textContent=(values.reduce((a,n)=>a+n,0)/values.length).toFixed(2)
  let labels=''
  for(let i=0;i<5;i++) {
    const n=bounds[1]-i*(bounds[1]-bounds[0])/4
    labels+='<span style="top:'+25*i+'%">'+n.toFixed(bounds[1]-bounds[0]<1?2:1)+'</span>'+
      '<i style="left:'+25*i+'%">'+data[Math.round((data.length-1)*i/4)][0]+'</i>'
  }
  $('plot').innerHTML=chart(data,'historyLine','#51d4fe',true)+labels
  displayTime(minute)
}
function drawPhone() {
  const c=circuits[selected]
  group('.phone-nav',phone)
  const link='<button data-tab="1">'+c.name+' '+svg('arrow')+'</button>'
  $('phoneScreen').innerHTML=phone===0?
    '<img src="assets/tour/room-power.webp" alt="三维配电房">'+link+mainValue(c.power.toFixed(1))+chart(c.history,'phoneLine','#51d4fe')+
    '<button data-tab="2">查看测点 '+svg('arrow')+'</button>':
    phone===1?'<b>低压回路</b>'+circuits.map((r,i)=>'<button data-circuit="'+i+'" aria-pressed="'+(i===selected)+'">'+r.name+'<b>'+r.power+' kW ›</b></button>').join(''):
    link+pair('回读位置',position(c))+pair('有功功率',c.power+' kW')+pair('AB 线电压',c.voltage+' V')+pair('回路电流',c.current+' A')+
    pair('功率因数',c.factor)+pair('设备温度',c.temperature+' ℃')+pair('频率',c.frequency+' Hz')
}
function changeCircuit(index) {
  $('energySeries').value='power'
  selected=index
  for(const selector of ['#series','#cabinets','#breakers']) group(selector,index)
  visit()
  meter()
  drawCurve()
  drawPhone()
}
function chooseArea(name) {
  zone=name
  visit()
  if(current===0) go(1)
  else paint()
}
function hit(index) {
  if(typeof index==='string') return chooseArea(index)
  changeCircuit(index)
  viewer?.inspect(index)
}
for(const [i,c] of circuits.entries()){
  $('breakers').insertAdjacentHTML('beforeend','<button class="'+(c.closed?'':'open')+'" data-i="'+i+'" style="--pos:'+[50,100/6,50,500/6][i]+'%" aria-label="'+c.code+' '+c.name+' '+position(c)+'"><strong><i></i>'+c.name+'</strong><b>'+c.power.toFixed(1)+' <small>kW</small></b></button>')
  $('series').insertAdjacentHTML('beforeend','<button>'+c.name+'</button>')
  $('cabinets').insertAdjacentHTML('beforeend','<button data-id="'+c.id+'" aria-label="'+c.code+' '+c.name+'"><span>'+c.code+'</span></button>')
}
all('[data-zone]').forEach(b=>b.onclick=()=>chooseArea(b.dataset.zone))
all('#cabinets button').forEach((b,i)=>b.onclick=()=>hit(i))
all('#series button,#breakers button').forEach(b=>b.onclick=()=>changeCircuit([...b.parentElement.children].indexOf(b)))
all('#readModes button').forEach((b,i)=>b.onclick=()=>{mode=i;meter()})
all('.cap .source').forEach(el=>el.textContent='历史快照 · '+date(sampledAt))
all('.phone-nav button').forEach((b,i)=>b.onclick=()=>{phone=i;drawPhone()})
$('phoneScreen').onclick=e=>{
  const b=e.target.closest('button')
  if(!b) return
  if(b.hasAttribute('data-tab')) {phone=Number(b.dataset.tab);drawPhone()}
  else {phone=2;changeCircuit(Number(b.dataset.circuit))}
}
$('energySeries').onchange=()=>{minute=history().length-1;drawCurve()}
$('visitNext').onclick=()=>{
  if (zone==='power') return go(2)
  $('energySeries').value=zone
  $('energySeries').onchange()
  go(4)
}
document.querySelector('.measure .text-link').addEventListener('click',()=>{
  $('energySeries').value='power'
  $('energySeries').onchange()
})
$('play').onclick=()=>playback(!timer)
for(const el of [$('scrub'),$('minute')]) el.oninput=()=>{playback(false);displayTime(el.valueAsNumber)}
$('minute').addEventListener('pointermove',e=>{
  if(timer || e.pointerType!=='mouse') return
  const box=$('minute').getBoundingClientRect()
  displayTime(Math.round((history().length-1)*(e.clientX-box.left)/box.width))
})
document.addEventListener('visibilitychange',()=>{ if(document.hidden) playback(false) })
changeCircuit(0)

// Keep native scrolling, history, keyboard and touch behavior. The height of one
// frame is the travel between two chapters, including on short landscape screens.
const photos = {campus:'campus',power:'room-power',solar:'solar',storage:'storage'}
// Normalized positions in the 1500 × 960 fallback images, before object-fit.
const fallback = {solar:[.35,.30],power:[.74,.44],storage:[.65,.70],in1:[.45,.46],out1:[.53,.485],out2:[.61,.51],out3:[.69,.535]}
const areaButtons=all('.pins button')
const steps=all('.track button')
function place(points) {
  const w=$('models').clientWidth,h=$('models').clientHeight
  const occupied=[]
  for(const b of areaButtons) {
    const id=b.dataset.zone||b.dataset.id
    if(!(id in points) || (model!=='campus')!==!!b.dataset.id) continue
    let [x,y]=points[id]
    const half=b.dataset.id?(w<370 && h<360?20:w<470?23:30):54
    const start=b.dataset.id?(h<350?23:32):Math.min(68,h*.14)
    if (points===fallback) {
      const fit=Math.min(w*.95/1500,h/960)
      x=w/2+(x-.5)*1500*fit
      y=h/2+(y-.5)*960*fit
    } else {
      x*=w
      y*=h
    }
    const spread = b.dataset.id && w<520 ? (circuits.findIndex(c=>c.id===id)-1.5)*14 : 0
    const label=clamp(x+spread,half,w-half)
    let lift=start
    while(occupied.some(([other,top])=>Math.abs(other-label)<2*half && Math.abs(top-(y-lift))<(h<350?33:42))) lift+=h<350?34:43
    const show=x>0 && x<w && y>lift+28 && y<h
    b.hidden=!show
    if(!show) continue
    occupied.push([label,y-lift])
    b.style.left=x+'px'
    b.style.top=y+'px'
    b.style.setProperty('--lift',lift+'px')
    b.firstElementChild.style.marginLeft=label-x+'px'
    b.firstElementChild.style.setProperty('--angle',Math.atan2(label-x,lift)+'rad')
    b.firstElementChild.style.setProperty('--line',Math.hypot(label-x,lift)+'px')
  }
}
function showModel(value) {
  const key=value<.5?'campus':value>=1.5?'power':zone
  if(model!==key) {
    model=key
    $('poster').src='assets/tour/'+photos[key]+'.webp'
    $('poster').alt=key==='campus'?'三维园区':zoneNames[key]
    $('areas').hidden=key!=='campus'
    $('cabinets').hidden=key!=='power'
    $('models').dataset.model=key
    if(viewer && !reduce.matches) $('models').animate([
      {opacity:.45,filter:'blur(5px)',transform:'scale(1.09)'},{opacity:1,filter:'blur(0px)',transform:'scale(1)'}
    ],{duration:340,easing:'ease-out'})
  }
  $('cabinets').hidden=key!=='power'||value>1.30
  $('areas').inert=value>.40
  $('cabinets').inert=value<.62||value>1.28
  $('areas').style.opacity=1-smooth((value-.19)/.22)
  $('cabinets').style.opacity=smooth((value-.60)/.27)*(1-smooth((value-1.10)/.20))
  if(!viewer) {
    const filename=value>1.51?'room-'+circuits[selected].id:photos[key]
    if (!$('poster').src.endsWith('/'+filename+'.webp')) $('poster').src='assets/tour/'+filename+'.webp'
    $('poster').alt=value>1.51?circuits[selected].code+' 开关柜':key==='campus'?'三维园区':zoneNames[key]
    place(fallback)
  } else viewer.update(key,value,zone,selected)
}
const stops = [0,1.15,2.54,4.2,5.61,6.95]
$('journey').style.height='calc(var(--frame) * '+(stops.at(-1)+1)+')'
const smooth = x => clamp(x)**2*(3-2*clamp(x))
function paint() {
  const step=stage.getBoundingClientRect().height
  const y=clamp(scrollY/step,0,stops.at(-1))
  const i=stops.filter(start=>y>=start).length-1
  progress=i+(y-stops[i])/((stops[i+1]||y+1)-stops[i])
  const value=reduce.matches?Math.round(progress):progress
  const chapter=Math.round(value)
  // Keep the first captions beside the travelling camera. The full-width
  // monitoring views then travel together along the vertical axis.
  const travel = Math.floor(value)+smooth((value%1-.14)/.72)
  if(chapter!==current) {
    current=chapter
    stage.dataset.current=current
    stage.classList.toggle('dark',current>=2)
    $('world').inert=current>=2
    steps.forEach((b,i)=>i===current?b.setAttribute('aria-current','step'):b.removeAttribute('aria-current'))
    scenes.forEach((s,i)=>s.inert=i!==current)
    if(current!==4) playback(false)
  }
  stage.style.setProperty('--offset',(-value*85)+'px')
  const phase = smooth((value-1.48)/.44)
  const leave = smooth((value-2.37)/.26)
  const sheet=smooth((value-2.52)/.42)
  stage.style.setProperty('--wash',smooth((value-1.29)/.38))
  stage.style.setProperty('--detail',phase*(1-leave))
  stage.style.setProperty('--bus',sheet)
  stage.style.setProperty('--line-draw',smooth((value-3.43)/.52))
  stage.style.setProperty('--fill',y/stops.at(-1))
  stage.style.setProperty('--phone',smooth((value-4.30)/.70))
  const dusk=stage.querySelector('.dusk')
  dusk.style.opacity=smooth((value-4.15)/.74)
  dusk.style.transform='translate3d(0,'+(5-value)*6+'%,0) scale('+(1+Math.max(0,5-value)*.11)+')'
  const world=$('world')
  world.style.setProperty('--raise',smooth(1-Math.abs(value-1)))
  const edge=smooth(1-Math.abs(value-.5)*3)
  world.style.setProperty('--edge',(4+13*edge)+'%')
  world.style.setProperty('--crop',(4+8*edge+9*smooth((value-2)/.4))+'%')
  world.style.opacity=1-leave
  world.style.transform='translate3d(0,'+(-42*leave)+'%,0)'
  world.style.visibility=value<2.85?'visible':'hidden'
  if(value<2.85) showModel(value)
  else if(viewer) viewer.update(model,value,zone,selected)
  scenes.forEach((s,i)=>{
    const delta=i-travel
    const distance=Math.abs(delta)
    const caption=i<3
    const opacity=caption ? 1-smooth((distance-.03)/.47) : 1-smooth(distance)*.65
    s.style.opacity=opacity
    s.style.visibility=distance<1 && opacity>0?'visible':'hidden'
    if(distance>=1) return
    const shift=caption?delta*26:delta*104
    s.style.transform='translate3d(0,'+shift+'%,0) scale('+(1-distance*.08)+')'
  })
}
function go(n) {
  const top=stops[clamp(n,0,stops.length-1)]*stage.offsetHeight
  window.scrollTo({top,behavior:reduce.matches?'instant':'smooth'})
}
let request
function queue() {
  if(!request) request=requestAnimationFrame(()=>{request=0;paint()})
}
all('[data-go]').forEach(button=>button.onclick=()=>go(Number(button.dataset.go)))
const menu=document.querySelector('.menu')
function toggleMenu(open) {
  menu.setAttribute('aria-expanded',String(open))
  $('links').classList.toggle('open',open)
}
menu.onclick=()=>toggleMenu(!$('links').classList.contains('open'))
document.addEventListener('click',e=>{if(!e.target.closest('header')) toggleMenu(false)})
document.addEventListener('keydown',e=>{
  if(e.key==='Escape') toggleMenu(false)
  if(e.target.closest('input,canvas,select')||e.altKey||e.ctrlKey||e.metaKey) return
  if(e.key==='PageDown'||e.key==='PageUp') {
    e.preventDefault()
    go(current+(e.key==='PageDown'?1:-1))
  }
})
addEventListener('scroll',queue,{passive:true})
addEventListener('resize',queue)
reduce.addEventListener('change',queue)
paint()

const canvas=$('twin')
function preview() {
  viewer=undefined
  canvas.hidden=true
  $('poster').hidden=false
  document.querySelector('.orbit-tools').hidden=true
  place(fallback)
}
canvas.addEventListener('webglcontextlost',preview)
$('rotate').onclick=()=>viewer?.rotate()
$('resetView').onclick=()=>viewer?.reset()
async function enable3D() {
  if(!canvas.getContext('webgl2',{antialias:true,alpha:true,powerPreference:'high-performance'})) return
  try {
    const { createViewer }=await import('./viewer.js')
    canvas.hidden=false
    viewer=createViewer(canvas,circuits,hit,place)
    paint()
    document.querySelector('.orbit-tools').hidden=false
    $('poster').hidden=true
  } catch(error) {
    console.warn('三维场景暂不可用',error)
    preview()
  }
}
enable3D()
