import { test } from 'node:test'
import assert from 'node:assert/strict'
import { once } from 'node:events'
import { mkdtemp, readFile, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { createWebsite } from '../server.mjs'

const pages = ['index', 'products', 'solutions', 'about', 'contact', 'download']
const source = name => readFile(new URL('../public/' + name + '.html', import.meta.url))

async function fixture(t, flag) {
  const dataDir = await mkdtemp(join(tmpdir(), 'hn-online-demo-'))
  const saved = process.env.HN_ONLINE_DEMO
  let server
  t.after(async () => {
    if (server) await new Promise(resolve => server.close(resolve))
    await rm(dataDir, { recursive: true, force: true })
  })
  try {
    if (flag === undefined) delete process.env.HN_ONLINE_DEMO
    else process.env.HN_ONLINE_DEMO = flag
    server = createWebsite({ dataDir, publicOrigin: '', android: {} })
  } finally {
    if (saved === undefined) delete process.env.HN_ONLINE_DEMO
    else process.env.HN_ONLINE_DEMO = saved
  }
  server.listen(0, '127.0.0.1')
  await once(server, 'listening')
  const base = 'http://127.0.0.1:' + server.address().port
  return async path => {
    const response = await fetch(base + path, { redirect: 'error' })
    assert.equal(response.status, 200, path)
    return Buffer.from(await response.arrayBuffer())
  }
}

test('显式关闭后查询参数不能开启在线体验', async t => {
  const get = await fixture(t, '0')
  for (const name of [...pages, 'tour']) {
    assert.ok((await get('/' + name + '.html')).equals(await source(name)), name)
  }
  assert.ok((await get('/?HN_ONLINE_DEMO=1')).equals(await source('index')))
})

test('不认识的开关值保持关闭', async t => {
  const get = await fixture(t, 'true')
  assert.ok((await get('/')).equals(await source('index')))
})

test('默认开放六页导航和分场景体验，保留预约和数字园区入口', async t => {
  const get = await fixture(t)
  const link = '<a class="site-demo" href="https://demo.huinengkj.com/" target="_blank" rel="noopener noreferrer">在线体验</a>'
  for (const name of pages) {
    const html = (await get('/' + name + '.html')).toString()
    assert.equal(html.split(link).length, 2, name)
    assert.ok(html.match(/<nav\b[^>]*>([\s\S]*?)<\/nav>/)?.[1].includes(link), name)
    assert.match(html, /<style data-online-demo>/, name)
    assert.ok(!html.includes('<!-- experience:'), name)
  }
  const home = await get('/')
  assert.ok(home.equals(await get('/index.html')))
  assert.match(home.toString(), /href="contact\.html\?subject=software-demo"/)
  assert.match(home.toString(), /href="tour\.html"/)
  assert.match((await get('/tour.html')).toString(), /https:\/\/demo\.huinengkj\.com\//)
  assert.match(home.toString(), /enterprise\/#\/history\?view=statistics&amp;point=in1.p&amp;days=365/)
  const scenes = (await get('/solutions.html')).toString()
  for (const route of ['power/#/display', 'solar/#/display', 'storage/#/display', 'enterprise/#/twin']) {
    assert.ok(scenes.includes('https://demo.huinengkj.com/' + route))
  }
  for (const name of ['project', 'devices', 'history', 'orders', 'reports', 'editor']) {
    const image = await get('/assets/img/screens/' + name + '.webp')
    assert.equal(image.toString('ascii', 8, 12), 'WEBP')
  }
})
