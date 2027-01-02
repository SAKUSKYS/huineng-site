import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { runInNewContext } from 'node:vm'

const read = path => readFileSync(new URL('../public/' + path, import.meta.url), 'utf8')
const scripts = read('assets/js/site-page.js') + '\n' + read('assets/story/navigation.js')
const inquiry = 'contact.html?subject=software-demo'
const app = 'download.html'

// New document, same tab. Exercise the actual clean-URL router before every entry.
function open(path, store = new Map(), { type='navigate', reduced=false } = {}) {
  const events = {}, css = new Map()
  const root = { dataset:{}, style:{ setProperty:css.set.bind(css), removeProperty:css.delete.bind(css) } }
  const listen = (name, fn, {signal}={}) => {
    const handlers = events[name] ??= new Set()
    handlers.add(fn)
    signal?.addEventListener('abort', () => handlers.delete(fn))
  }
  const fire = (name, event={}) => events[name]?.forEach(fn => fn(event))
  let timer
  const location = new URL(path, 'https://site.test/')
  const history = { replaceState(state, _, url) { this.state = state; location.href = new URL(url, location) } }
  const win = {
    URL, location, history, AbortController, innerWidth:1600, innerHeight:800,
    navigator:{doNotTrack:'1'}, performance:{ getEntriesByType:()=>[{type}] },
    addEventListener:listen, matchMedia:()=>({matches:reduced, addEventListener:listen}),
    document:{documentElement:root, addEventListener:listen, querySelector:()=>null, getElementById:()=>null},
    sessionStorage:{
      getItem:key=>store.get(key), setItem:(key,v)=>store.set(key,v), removeItem:key=>store.delete(key)
    },
    setTimeout(fn) { timer=fn; return 1 }, clearTimeout() { timer=null }
  }
  win.window = win
  runInNewContext(scripts, win)
  function click(href, options={}, attrs={}) {
    const link = {getAttribute:key=>key==='href' ? href : null, hasAttribute:key=>key in attrs,
      getBoundingClientRect:()=>({top:400, right:600, bottom:500, left:200}), ...attrs}
    fire('click', {button:0, target:{closest:()=>link}, ...options})
    assert.equal(history.state.hnPage, '/' + path)
  }
  return {root, css, fire, click, store, location, history, finish:()=>timer?.()}
}

test('七个公开页面在首绘前加载路由与转场，减少动态效果时不启用跨文档动画', () => {
  for (const page of ['index','about','products','solutions','contact','download','tour']) {
    const head = read(page+'.html').split('</head>')[0]
    assert.ok(head.includes('href="/assets/story/navigation.css"'), page)
    assert.match(head, /site-page\.js[\s\S]*src="\/assets\/story\/navigation\.js"/, page)
  }
  assert.match(read('assets/story/navigation.css'), /@media\s*\(prefers-reduced-motion:\s*no-preference\)\s*\{\s*@view-transition/)
})

test('预约和下载从原按钮展开，键盘激活同样有效，保留预约参数和根地址', () => {
  for (const [href,action] of [[inquiry,'inquiry'],['contact.html#software-demo','inquiry'],[app,'app']]) {
    const home = open('index.html')
    home.click(href, {detail:href===app ? 0 : 1})
    const target = open(href, home.store)
    assert.equal(target.location.href, 'https://site.test/')
    assert.equal(target.history.state.hnPage, '/'+href)
    assert.equal(target.root.dataset.entry, action)
    assert.equal(target.css.get('--entry-box'), '50% 62.5% 37.5% 12.5%')
    assert.equal(target.css.get('--entry-center'), '25% 56.25%')
    assert.equal(home.store.size, 0)
  }
})

test('修饰键、另开窗口、下载、外链和同页锚点不传递动画起点', () => {
  const home = open('index.html')
  for (const key of ['altKey','metaKey','ctrlKey','shiftKey','defaultPrevented']) home.click(app,{[key]:true})
  home.click(app,{button:1})
  home.click(app,{}, {target:'_blank'})
  home.click(app,{}, {download:''})
  home.click('https://other.test/download.html')
  home.click('#services')
  assert.equal(home.store.size, 0)
  const contact = open('contact.html')
  contact.click('#software-demo')
  assert.equal(contact.store.size, 0)
  const reduced = open('index.html',new Map(),{reduced:true})
  reduced.click(app)
  assert.equal(reduced.store.size, 0)
})

test('刷新、历史恢复和减少动态效果不重播，站点存储禁用时仍能进入', () => {
  for (const opts of [{type:'reload'},{type:'back_forward'},{reduced:true}]) {
    const home = open('index.html')
    home.click(app)
    const target = open(app, home.store, opts)
    assert.equal(target.root.dataset.entry, undefined)
    assert.equal(target.css.size, 0)
    assert.equal(home.store.size, 0)
  }
  open('index.html',null).click(inquiry)
  assert.equal(open(inquiry,null).history.state.hnPage, '/'+inquiry)
})

test('交互、离页、偏好切换与自然结束均清理动画，后续操作不再触发旧过渡', () => {
  for (const type of ['pointerdown','wheel','touchstart','keydown','pagehide','change','finish']) {
    const home = open('index.html')
    home.click(app)
    const target = open(app, home.store)
    let skips = 0
    target.fire('pagereveal', {viewTransition:{skipTransition(){skips++}}})
    target.fire('DOMContentLoaded')
    if (type === 'finish') target.finish()
    else target.fire(type)
    assert.equal(target.root.dataset.entry, undefined, type)
    assert.equal(target.css.size, 0, type)
    target.fire('wheel')
    target.finish()
    assert.equal(skips, 1, type)
  }
})
