import { test } from 'node:test'
import assert from 'node:assert/strict'
import { createHash, randomBytes } from 'node:crypto'
import { once } from 'node:events'
import { mkdtemp, readFile, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { crc32 } from 'node:zlib'
import { createWebsite } from '../server.mjs'

const api = '/api/admin/content'
const upload = api + '/image?field=home-cover'
const png = await readFile(new URL('../public/assets/img/favicon-32.png', import.meta.url))
const webp = await readFile(new URL('../public/assets/img/assistant/gateway.webp', import.meta.url))
// Two by two grey test image.
const jpeg = Buffer.from('/9j/4AAQSkZJRgABAQAAAQABAAD/2wBDABQODxIPDRQSEBIXFRQYHjIhHhwcHj0sLiQySUBMS0dARkVQWnNiUFVtVkVGZIhlbXd7gYKBTmCNl4x9lnN+gXz/wAALCAACAAIBAREA/8QAFAABAAAAAAAAAAAAAAAAAAAABP/EABQQAQAAAAAAAAAAAAAAAAAAAAD/2gAIAQEAAD8AI//Z','base64')

async function setup(t) {
  const dataDir = await mkdtemp(join(tmpdir(), 'hn-content-'))
  const key = randomBytes(48).toString('base64url')
  const adminDigest = createHash('sha256').update(key).digest('hex')
  let server, cookie, base
  function call(path, data, headers = {}) {
    const file = Buffer.isBuffer(data)
    return fetch(base + path, {
      method: data === undefined ? 'GET' : 'POST',
      headers: { Origin: base, 'X-HN-Admin': '1', Cookie: cookie,
        'Content-Type': file ? 'image/png' : 'application/json', ...headers },
      body: file ? data : JSON.stringify(data)
    })
  }
  async function start() {
    if (server) await new Promise(resolve => server.close(resolve))
    server = createWebsite({dataDir, publicOrigin: '', android: {}, adminDigest})
    server.listen(0, '127.0.0.1')
    await once(server, 'listening')
    base = 'http://127.0.0.1:' + server.address().port
    const login = await call('/api/admin/login', {key}, {Cookie: ''})
    cookie = login.headers.get('set-cookie').split(';')[0]
  }
  t.after(async () => {
    await new Promise(resolve => server.close(resolve))
    await rm(dataDir, {recursive: true, force: true})
  })
  await start()
  async function edit(action, revision, draft) {
    const res = await call(api, {action, revision, draft})
    assert.equal(res.status, 200)
    return res.json()
  }
  return {call, edit, restart: start}
}

test('内容与预览需要后台会话，写入沿用来源和自定义头校验', async t => {
  const {call} = await setup(t)
  assert.equal((await call('/admin/content.js')).status, 200)
  assert.match((await call('/admin')).headers.get('content-security-policy'), /img-src 'self' blob:/)
  assert.equal((await call('/data/content.sqlite3')).status, 404)
  for (const [path, data] of [[api, {action: 'discard', revision: 0}], [upload, png]]) {
    assert.equal((await call(path, data, {Cookie: ''})).status, 401)
    assert.equal((await call(path, data, {Origin: 'https://other.example'})).status, 403)
    assert.equal((await call(path, data, {'X-HN-Admin': '0'})).status, 403)
  }
  assert.equal((await call('/api/admin/logout', {})).status, 200)
  assert.equal((await call(api)).status, 401)
})

test('保存与发布分离，按页输出覆盖项，跨重启保留图片和三语文本，可撤回或恢复源码', async t => {
  const {call, edit, restart} = await setup(t)
  const home = async (path = '/') => (await call(path, undefined, {Cookie: ''})).text()
  const original = await home()
  const {fields, revision} = await (await call(api)).json()
  assert.equal(revision, 0)
  assert.equal(new Set(fields.map(f => f.id)).size, fields.length)
  const {url} = await (await call(upload, png)).json()
  assert.match(url, /^\/media\/site\/[a-f0-9]{64}$/)
  const preview = url.replace('/media/site/', api + '/image/')
  assert.equal((await call(preview, undefined, {Cookie: ''})).status, 401)
  const image = await call(preview)
  assert.equal(image.headers.get('content-type'), 'image/png')
  assert.equal(image.headers.get('cache-control'), 'no-store')
  assert.deepEqual(Buffer.from(await image.arrayBuffer()), png)
  const copy = {'zh-CN': '新标题 & “配电”', en: 'Energy A & B', ja: '新しい電力'}
  const draft = {'home-title': copy, 'home-cover': url}
  const saved = await edit('save', 0, draft)
  assert.equal(saved.revision, 1)
  assert.deepEqual(saved.draft, draft)
  assert.deepEqual(saved.published, {})
  await restart()
  assert.equal(await home(), original)
  assert.equal((await call(url)).status, 404)
  for (const action of ['save', 'publish', 'discard']) {
    const draft = action === 'save' ? {} : undefined
    assert.equal((await call(api, {action, revision: 0, draft})).status, 409)
  }
  assert.equal((await call(api, {action: 'publish', revision: 1, draft: {}})).status, 400)
  const live = await edit('publish', 1)
  assert.deepEqual(live.published, draft)
  await restart()
  const html = await home()
  assert.equal(html, await home('/index.html'))
  assert.ok(html.includes('rel="preload" as="image" href="' + url + '"'))
  assert.ok(html.includes('src="' + url + '" data-hn-original="/assets/story/ridge.webp"'))
  assert.equal((await call('/assets/js/site-content.js', undefined, {Cookie: ''})).status, 200)
  assert.ok(!html.includes(copy['zh-CN']))
  const data = html.match(/<script defer src="\/assets\/js\/site-content\.js" data-content="([^"]+)"><\/script>/)[1]
  const entries = JSON.parse(Buffer.from(data, 'base64').toString())
  assert.deepEqual(entries, fields.filter(f => Object.hasOwn(draft, f.id))
    .map(({selector, type, original, id}) => ({selector, type, original, value: draft[id]})))
  assert.ok(!(await home('/products.html')).includes('data-content='))
  const liveImage = await call(url, undefined, {Cookie: ''})
  assert.deepEqual(Buffer.from(await liveImage.arrayBuffer()), png)
  assert.equal(liveImage.headers.get('x-content-type-options'), 'nosniff')
  await edit('save', 2, {})
  const restored = await edit('discard', 3)
  assert.deepEqual(restored.draft, draft)
  await edit('save', 4, {})
  assert.equal(await home(), html)
  await edit('publish', 5)
  assert.equal(await home(), original)
  assert.equal((await call(url)).status, 404)
  const pages = new Set(fields.map(f => f.page))
  const overrides = Object.fromEntries(fields.filter(f => f.type === 'text').map(f => [f.id, {en: 'Edited'}]))
  await edit('save', 6, overrides)
  await edit('publish', 7)
  for (const page of pages) {
    const data = (await home('/' + page)).match(/data-content="([^"]+)"/)[1]
    const selectors = JSON.parse(Buffer.from(data, 'base64').toString()).map(item => item.selector)
    assert.deepEqual(selectors, fields.filter(f => f.type === 'text' && f.page === page).map(f => f.selector))
  }
})

test('仅接受声明的字段、纯文本语言和当前字段上传的图片', async t => {
  const {call} = await setup(t)
  const {url} = await (await call(upload, png)).json()
  for (const draft of [
    [], {'home-title': '<b>HTML</b>'}, {'home-title': {en: '<img onerror="alert(1)">'}},
    {'home-title': {en: 'a'.repeat(25)}}, {'home-title': {fr: 'test'}}, {'home-title': {ja: []}},
    {'home-cover': 'https://other.example/image.jpg'}, {'home-cover': '/media/site/' + 'f'.repeat(64)},
    {'home-stage-solar': url}, {selector: 'body'}, JSON.parse('{"__proto__":{"en":"test"}}')
  ]) assert.equal((await call(api, {action: 'save', revision: 0, draft})).status, 400)
  assert.equal((await call(api, {action: 'save'}, {'Content-Type': 'text/plain'})).status, 415)
  assert.equal((await (await call(api)).json()).revision, 0)
})

test('上传校验文件头、容器、尺寸与大小，拒绝 SVG、伪造文件和超大图', async t => {
  const {call} = await setup(t)
  for (const [type, bytes] of [['image/png', png], ['image/jpeg', jpeg], ['image/webp', webp]]) {
    const headers = {'Content-Type': type}
    assert.equal((await call(upload, bytes, headers)).status, 200)
    assert.equal((await call(upload, bytes.subarray(0, bytes.length - 3), headers)).status, 400)
    assert.equal((await call(upload, Buffer.from('<svg/>'), headers)).status, 400)
  }
  assert.equal((await call(upload, Buffer.from('<svg/>'), {'Content-Type':'image/svg+xml'})).status, 415)
  assert.equal((await call(api + '/image?field=home-title', png)).status, 400)
  assert.equal((await call(upload, webp)).status, 400)
  const huge = Buffer.from(png)
  huge.writeUInt32BE(10000, 16)
  huge.writeUInt32BE(crc32(huge.subarray(12, 29)), 29)
  assert.equal((await call(upload, huge)).status, 400)
  assert.equal((await call(upload, Buffer.alloc(5 * 1024 * 1024 + 1))).status, 413)
})
