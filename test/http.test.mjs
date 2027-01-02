import { test } from 'node:test'
import assert from 'node:assert/strict'
import { mkdtemp, readdir, rm, readFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { once } from 'node:events'
import { createWebsite } from '../server.mjs'

async function fixture(t, publicOrigin = '') {
  const dataDir = await mkdtemp(join(tmpdir(), 'huineng-test-'))
  const server = createWebsite({ dataDir, publicOrigin, onlineDemo: false })
  t.after(async () => {
    await new Promise(resolve => server.close(resolve))
    await rm(dataDir, { recursive: true, force: true })
  })
  server.listen(0, '127.0.0.1')
  await once(server, 'listening')
  const base = 'http://127.0.0.1:' + server.address().port
  const post = (body, headers = {}) => fetch(base + '/api/inquiries', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Origin: publicOrigin || base, ...headers },
    body
  })
  return { base, post }
}

test('七页官网和全部资产使用独立的文件目录，首页、查询参数和 HEAD 可用', async t => {
  const { base } = await fixture(t)
  const root = join(import.meta.dirname, '../public')
  for (const file of await readdir(root, { recursive: true, withFileTypes: true })) {
    if (!file.isFile()) continue
    const full = join(file.parentPath, file.name)
    const path = full.slice(root.length).replaceAll('\\', '/')
    const response = await fetch(base + path + '?v=1')
    assert.equal(response.status, 200, path)
    assert.ok(Buffer.from(await response.arrayBuffer()).equals(await readFile(full)), path)
    assert.equal(response.headers.get('x-content-type-options'), 'nosniff')
    if (path.endsWith('.jpg')) assert.equal(response.headers.get('content-type'), 'image/jpeg')
  }
  const home = await (await fetch(base + '/')).text()
  assert.equal(home, await readFile(join(root, 'index.html'), 'utf8'))
  assert.doesNotMatch(home, /127\.0\.0\.1:18731/)
  const head = await fetch(base + '/contact.html?subject=software-demo', { method: 'HEAD' })
  assert.equal(head.status, 200)
  assert.ok(+head.headers.get('content-length') > 0)
  assert.equal(await head.text(), '')
})

test('各页页脚展示完整备案号，公安备案链接携带对应的查询编号', async t => {
  const { base } = await fixture(t)
  for (const path of ['/', '/products.html', '/solutions.html', '/about.html', '/contact.html']) {
    const html = await (await fetch(base + path)).text()
    const footer = html.match(/<footer\b[^>]*>([\s\S]*?)<\/footer>/)?.[1] ?? ''
    const links = [...footer.matchAll(/<a\b[^>]*href="([^"]+)"[^>]*>([\s\S]*?)<\/a>/g)]
      .map(([, href, text]) => [text.replace(/<[^>]*>/g, '').trim(), href])
      .filter(([label]) => /ICP备|公网安备/.test(label))
    assert.deepEqual(links, [
      ['浙ICP备2026111753号-2', 'https://beian.miit.gov.cn/'],
      ['浙公网安备33038202005207号', 'https://beian.mps.gov.cn/#/query/webSearch?code=33038202005207']
    ], path)
  }
})

const input = JSON.stringify({ name: '测试', phone: 'test_node', type: 'software-demo', msg: '测试留言' })

test('同源表单提交返回真实回执，公开表单没有留言读取入口', async t => {
  const { base, post } = await fixture(t)
  const create = await post(input)
  assert.equal(create.status, 201)
  const first = await create.json()
  assert.match(first.id, /^HN-\d{6}-[A-F0-9]{10}$/)
  const again = await post(input)
  assert.equal(again.status, 200)
  assert.deepEqual(await again.json(), first)
  for (const path of ['/api/inquiries','/api/inquiries/' + first.id, '/inbox.mjs','/server.mjs',
    '/package.json', '/data/inquiries.sqlite3', '/lib/inquiries.mjs', '/.env', '/assets/js/contact-map.js']) {
    assert.equal((await fetch(base + path)).status, 404, path)
  }
  const health = await fetch(base + '/api/health')
  assert.deepEqual(await health.json(), { ok:true, role:'website' })
})

test('反向代理的官网域名与请求体校验', async t => {
  const { post } = await fixture(t, 'https://www.huinengkj.com')
  assert.equal((await post(input, { Origin: 'https://external.example' })).status, 403)
  assert.equal((await post(input, { 'Sec-Fetch-Site': 'cross-site' })).status, 403)
  assert.equal((await post(input, { 'Content-Type':'text/plain' })).status, 415)
  assert.equal((await post('{')).status, 400)
  assert.equal((await post(Buffer.from([255]))).status, 400)
  assert.equal((await post('x'.repeat(16 * 1024 + 1))).status, 413)
  assert.equal((await post('{}')).status, 400)
  assert.equal((await post(input)).status, 201)
})
