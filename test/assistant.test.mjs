import { test } from 'node:test'
import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { readFileSync } from 'node:fs'
import { runInNewContext } from 'node:vm'

const read = path => readFileSync(new URL('../public/' + path, import.meta.url), 'utf8')
const scripts = ['knowledge', 'answer', 'fulltext', 'robot-3d', 'mascot', 'assistant']

test('五页均按顺序加载小汇，所有预渲染姿态可用', () => {
  for (const page of ['index', 'products', 'solutions', 'about', 'contact']) {
    const html = read(page + '.html')
    let last = -1
    for (const name of scripts) {
      const pos = html.indexOf('src="assets/js/' + name + '.js"')
      assert.ok(pos > last, page + ' 加载 ' + name + ' 的顺序不对或缺少脚本')
      last = pos
    }
  }
  for (const pose of ['welcome', 'guide', 'thinking', 'processing', 'success', 'sorry', 'tablet', 'gateway']) {
    const poster = readFileSync(new URL('../public/assets/img/assistant/' + pose + '.webp', import.meta.url))
    assert.equal(poster.toString('ascii', 8, 12), 'WEBP')
  }
})

test('站内问答索引与手持大屏和当前页面一致', () => {
  execFileSync(process.execPath, ['tools/build-knowledge.cjs', '--check'], {
    cwd: new URL('../', import.meta.url), stdio: 'pipe'
  })
})

function loadAssistant() {
  const window = {}
  for (const name of ['knowledge', 'answer', 'fulltext']) {
    runInNewContext(read('assets/js/' + name + '.js'), { window })
  }
  return window
}

test('普通留言保留默认类型，软件演示带入预约类型，产品检索可追溯', () => {
  const window = loadAssistant()
  const ask = window.HNAnswer.ask
  assert.equal(ask('如何申请软件演示？').links[0].href, 'contact.html?subject=software-demo')
  assert.equal(ask('如何在线留言？').links[0].href, 'contact.html#software-demo')
  for (const [key, item] of Object.entries(window.HNKnowledge)) {
    if (!item.href?.startsWith('products.html#detail/') || !item.code) continue
    assert.ok(window.HNFullText.search(item.code).some(row => row.href === item.href), key)
  }
})

test('工控机系列、型号和中文名指向同一产品，未知型号不会回退到系列', () => {
  const { HNAnswer: { ask }, HNFullText: { search } } = loadAssistant()
  for (const [slug, series, model, name, alias] of [
    ['rack-pc', 'HN-GK', 'HN-GK9800', '机架工控一体机', '机架式工控机'],
    ['desktop-pc', 'HN-ZG', 'HN-ZG5400', '台式工控主机', '台式工控机']
  ]) {
    const href = 'products.html#detail/' + slug
    for (const query of [series, model, name, alias, model.toLowerCase().replace('-', ''), model.replace(series, series + ' ')]) {
      const answer = ask(query)
      assert.equal(answer.found, true, query)
      assert.equal(answer.links[0].href, href, query)
      assert.ok(answer.text.includes(name) && answer.text.includes(model), query)
      assert.equal(search(query)[0].href, href, query)
    }
    const context = ask(model).context
    assert.match(ask('它有哪些参数？', context).text, /主机配置/)
    assert.equal(ask('适合部署在哪？', context).context.key, slug)
    assert.equal(ask('它的 CPU 是什么型号？', context).found, false)
  }
  for (const query of ['HN-GK5400', 'HN-ZG9800', 'HN-ZG 9800', 'HN-GK9800A']) {
    assert.equal(ask(query).found, false, query)
    assert.equal(search(query).length, 0, query)
  }
  assert.equal(ask('HN-ZC').context.key, 'system')
  assert.equal(ask('HN-ZJ').context.key, 'vertical-encryption')
})

test('硬件目录与分族计数一致，工控机选型同时给出两款产品的用途和详情', () => {
  const { HNAnswer: { ask }, HNFullText: { search }, HNKnowledge: db } = loadAssistant()
  const pcs = [db['rack-pc'], db['desktop-pc']]
  const hardware = ask('有哪些硬件？').text
  const count = Object.values(db).filter(item => item.family === 'hw').length
  assert.ok(ask('产品有几类？').text.includes('硬件族 ' + count + ' 类'))
  for (const pc of pcs) {
    assert.ok(hardware.includes(pc.name) && hardware.includes(pc.model))
    assert.ok(search('工控机').some(hit => hit.href === pc.href))
  }
  for (const query of ['工控机有哪些？', '机架式和台式工控机怎么选？', 'HN-GK9800 与 HN-ZG5400 有何区别？', 'HN-GK 和台式工控主机的区别']) {
    const answer = ask(query)
    assert.deepEqual(Array.from(answer.links, link => link.href), pcs.map(pc => pc.href), query)
    for (const pc of pcs) assert.ok(answer.text.includes(pc.model) && answer.text.includes(pc.summary), query)
  }
})

test('首页产品线主推机架工控一体机，硬件目录保留完整的系统总成详情', () => {
  const { HNAnswer: { ask }, HNKnowledge: db } = loadAssistant()
  const overview = ask('三条产品线是什么？').text
  assert.match(overview, /机架工控一体机/)
  assert.doesNotMatch(overview, /总成/)
  assert.equal(db['rack-pc'].specs[0][1], 'HN-GK9800')
  assert.equal(db.system.href, 'products.html#detail/system')
  assert.match(ask('HN-ZC 屏柜尺寸是多少？').text, /2200×800×600/)
  assert.match(ask('HN-ZC 的交付周期').text, /3–4 周/)
})

test('一屏总览指向监控大屏，组态设计器仍有独立入口', () => {
  const { HNAnswer: { ask }, HNFullText: { search } } = loadAssistant()
  assert.equal(ask('查看一屏总览').links[0].href, 'index.html#screen-overview')
  assert.equal(search('一屏总览')[0].href, 'index.html#screen-overview')
  assert.equal(ask('组态设计器').links[0].href, 'products.html#detail/configuration')
  const link = read('index.html').match(/<a [^>]*id="screen-overview"[^>]*>/)[0]
  assert.ok(link.includes('href="assets/img/screens/display.png"'))
  assert.ok(link.includes('data-view-screen="scada"') && link.includes('data-view-detail'))
})

test('首页、产品详情与小汇使用同一组站点截图', () => {
  const noop = () => {}
  const window = { addEventListener: noop, requestIdleCallback: noop }
  const document = { addEventListener: noop, createElement: () => ({ addEventListener: noop }) }
  runInNewContext(read('assets/js/mascot.js'), {
    window, document, requestIdleCallback: noop, matchMedia: () => ({ matches: true, addEventListener: noop })
  })
  const home = read('index.html')
  const catalog = read('assets/js/catalog.js')
  for (const [product, scene, detail] of [
    ['scada', 'distribution', 'display'], ['pv', 'solar', 'solar-monitor'],
    ['storage', 'storage', 'storage-monitor'], ['park', 'park']
  ]) {
    assert.ok(catalog.includes("screen: '" + scene + "'"))
    for (const name of [scene, detail].filter(Boolean)) {
      const url = window.HNMascot.dashboard(product, name === detail).src
      assert.equal(url, 'assets/img/screens/' + name + '.png')
      const bytes = readFileSync(new URL('../public/' + url, import.meta.url))
      assert.equal(bytes.toString('ascii', 1, 4), 'PNG')
      assert.deepEqual([bytes.readUInt32BE(16), bytes.readUInt32BE(20)], [1440, 900])
      if (name === scene && detail) assert.ok(home.includes('href="' + url + '" data-view-screen="' + product + '"'))
    }
  }
})
