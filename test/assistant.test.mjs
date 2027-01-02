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
    ['rack-pc', 'HN-GK', 'HN-GK6800', '机架工控一体机', '机架式工控机'],
    ['rack-pc', 'HN-GK', 'HN-GK9800', '机架工控一体机', '机架式工控机'],
    ['desktop-pc', 'HN-ZG', 'HN-5400', '台式工控主机', '台式工控机']
  ]) {
    const href = 'products.html#detail/' + slug
    for (const query of [series, model, name, alias, model.toLowerCase().replace('-', ''), model.replace(/\d/, ' $&')]) {
      const answer = ask(query)
      assert.equal(answer.found, true, query)
      assert.equal(answer.links[0].href, href, query)
      assert.ok(answer.text.includes(name) && answer.text.includes(model), query)
      assert.equal(search(query)[0]?.href, href, query)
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
    assert.ok(search('工控机').some(hit => hit.href === pc.href), pc.name)
  }
  for (const query of ['工控机有哪些？', '机架式和台式工控机怎么选？', 'HN-GK9800 与 HN-5400 有何区别？', 'HN-GK 和台式工控主机的区别']) {
    const answer = ask(query)
    assert.deepEqual(Array.from(answer.links, link => link.href), pcs.map(pc => pc.href), query)
    for (const pc of pcs) assert.ok(answer.text.includes(pc.model) && answer.text.includes(pc.summary), query)
  }
})

test('四条产品线包含机架工控一体机与监控大屏，硬件目录保留完整的系统总成详情', () => {
  const { HNAnswer: { ask }, HNKnowledge: db } = loadAssistant()
  assert.equal(db.overview.features.length, 4)
  for (const query of ['四条产品线是什么？', '有哪些产品线？', '产品线有几条？']) {
    const overview = ask(query)
    assert.equal(overview.links[0].href, 'index.html#products')
    assert.match(overview.text, /四条产品线.*监控后台.*采集网关.*机架工控一体机.*监控大屏/)
    assert.doesNotMatch(overview.text, /总成/)
  }
  assert.equal(Object.values(db).filter(item => item.family === 'sw').length, 6)
  assert.match(ask('产品有几类？').text, /18 个品类[\s\S]*软件族 6 类/)
  assert.equal(db['rack-pc'].specs[0][1], 'HN-GK6800（2U）、HN-GK9800（4U）')
  assert.equal(db.system.href, 'products.html#detail/system')
  assert.match(ask('HN-ZC 屏柜尺寸是多少？').text, /2200×800×600/)
  assert.match(ask('HN-ZC 的交付周期').text, /3–4 周/)
})

test('一屏总览先进入独立详情页，预览和组态设计器各有入口', () => {
  const { HNAnswer: { ask }, HNFullText: { search }, HNKnowledge: db } = loadAssistant()
  const url = 'products.html#detail/screen-overview'
  const screen = db['screen-overview']
  assert.equal(screen.href, url)
  assert.equal(screen.family, 'sw')
  assert.ok(screen.features.length && screen.specs.length)
  for (const query of ['一屏总览', '监控大屏']) {
    assert.equal(ask('查看' + query).links[0].href, url)
    assert.equal(search(query)[0].href, url)
  }
  assert.equal(ask('组态设计器').links[0].href, 'products.html#detail/configuration')
  assert.equal(ask('首页监控大屏如何切换？').links[0].href, 'index.html#software-demo')
  const link = read('index.html').match(/<a [^>]*id="screen-overview"[^>]*>/)[0]
  assert.ok(link.includes('href="' + url + '"'))
  assert.doesNotMatch(link, /data-view-|aria-haspopup/)
  const products = read('products.html')
  assert.ok(products.includes('href="#screen-overview"'))
  assert.match(products, /<article [^>]*id="screen-overview"[\s\S]*?data-catalog-link="screen-overview"/)
  const flow = products.match(/<ol class="product-hero__diagram"[\s\S]*?<\/ol>/)[0]
  assert.match(flow, /catalog\/rack-pc\.svg[\s\S]*screens\/display\.png/)
})

test('一屏总览可切换三种监控大屏，放大时先显示所选场景的监控数据', () => {
  const html = read('products.html')
  const detail = html.match(/<main [^>]*data-catalog-detail[\s\S]*?<\/main>/)[0]
  assert.ok(html.includes('src="assets/js/screen-carousel.js"'))
  assert.match(detail, /data-screen-carousel[\s\S]*data-screen-playback/)
  const tabs = [...detail.matchAll(/role="tab" aria-controls="([^"]+)" aria-selected="(true|false)"/g)]
  const panels = [...detail.matchAll(/id="([^"]+)" role="tabpanel"[^>]*>\s*<a ([^>]+)>\s*<img src="([^"]+)"/g)]
  assert.equal(tabs.length, 3)
  assert.equal(panels.length, 3)
  for (const [i, [id, file]] of [['scada', 'display'], ['pv', 'solar-monitor'], ['storage', 'storage-monitor']].entries()) {
    const [, panel, link, src] = panels[i]
    assert.equal(tabs[i][1], panel)
    assert.equal(tabs[i][2], String(i === 0))
    assert.equal(src, 'assets/img/screens/' + file + '.png')
    assert.ok(link.includes('href="' + src + '"'))
    assert.ok(link.includes('data-view-screen="' + id + '"') && link.includes('data-view-detail'))
  }
  const { HNAnswer: { ask } } = loadAssistant()
  const result = ask('一屏总览怎么切换光伏和储能大屏？')
  assert.equal(result.links[0].href, 'products.html#detail/screen-overview')
  assert.match(result.text, /配电房.*光伏电站.*储能电站.*放大/)
})

test('产品矩阵、型号检索和小汇引用同一组详情', () => {
  const { HNKnowledge: db, HNAnswer, HNFullText } = loadAssistant()
  assert.deepEqual(Object.keys(db).filter(key => db[key].family === 'sw'),
    ['scada', 'pv', 'storage', 'cloud', 'screen-overview', 'configuration'])
  assert.equal(db.scada.specs.find(([key]) => key === '测点规模')[1],
    '单站通常 5,000–50,000 点，根据现场需求定制，多站可通过级联扩展')
  for (const [query, key] of [
    ['HN-GK6800', 'rack-pc'], ['HN-GK9800', 'rack-pc'], ['2U', 'rack-pc'], ['4U', 'rack-pc'],
    ['HN-5400', 'desktop-pc'], ['HN-7400', 'vertical-encryption'], ['TL-SG1024', 'switch'],
    ['项目总览', 'cloud'], ['组态工作台', 'configuration'], ['工单中心', 'operations']
  ]) {
    assert.equal(HNFullText.search(query)[0]?.href, db[key].href, query)
    assert.equal(HNAnswer.ask(query).links[0].href, db[key].href, query)
  }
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
