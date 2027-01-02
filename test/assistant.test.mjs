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

test('普通留言保留默认类型，软件演示带入预约类型，产品检索可追溯', () => {
  const window = {}
  for (const name of ['knowledge', 'answer', 'fulltext']) {
    runInNewContext(read('assets/js/' + name + '.js'), { window })
  }
  const ask = window.HNAnswer.ask
  assert.equal(ask('如何申请软件演示？').links[0].href, 'contact.html?subject=software-demo')
  assert.equal(ask('如何在线留言？').links[0].href, 'contact.html#software-demo')
  for (const [key, item] of Object.entries(window.HNKnowledge)) {
    if (!item.href?.startsWith('products.html#detail/') || !item.code) continue
    assert.ok(window.HNFullText.search(item.code).some(row => row.href === item.href), key)
  }
})

test('产品矩阵、型号检索和小汇引用同一组详情', () => {
  const window = {}
  for (const name of ['knowledge', 'answer', 'fulltext']) {
    runInNewContext(read('assets/js/' + name + '.js'), { window })
  }
  const { HNKnowledge: db, HNAnswer, HNFullText } = window
  assert.deepEqual(Object.keys(db).filter(key => db[key].family === 'sw'),
    ['scada', 'pv', 'storage', 'cloud', 'screen-overview', 'configuration'])
  assert.equal(db.scada.specs.find(([key]) => key === '测点规模')[1],
    '单站通常 5,000–50,000 点，根据现场需求定制，多站可通过级联扩展')
  for (const [query, key] of [
    ['HN-GK6800', 'rack-pc'], ['HN-GK9800', 'rack-pc'], ['2U', 'rack-pc'], ['4U', 'rack-pc'],
    ['HN-5400', 'desktop-pc'], ['HN-7400', 'vertical-encryption'], ['TL-SG1024', 'switch'],
    ['项目总览', 'cloud'], ['组态工作台', 'configuration'], ['工单中心', 'operations']
  ]) {
    assert.equal(HNFullText.search(query)[0].href, db[key].href, query)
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
