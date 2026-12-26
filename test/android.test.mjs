import { test } from 'node:test'
import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { mkdtemp, writeFile, rm } from 'node:fs/promises'
import { join } from 'node:path'
import { tmpdir } from 'node:os'
import { once } from 'node:events'
import { createWebsite } from '../server.mjs'

async function setup(t, content) {
  const dataDir = await mkdtemp(join(tmpdir(), 'hn-apk-'))
  const file = join(dataDir, 'sample.apk')
  const android = {}
  if (content) {
    await writeFile(file, content)
    Object.assign(android, {file, version:'1.0.0', sha256:createHash('sha256').update(content).digest('hex')})
  }
  const server = createWebsite({dataDir, android})
  server.listen(0, '127.0.0.1')
  await once(server, 'listening')
  t.after(async () => {
    await new Promise(resolve => server.close(resolve))
    await rm(dataDir, {recursive:true, force:true})
  })
  return {base:'http://127.0.0.1:' + server.address().port, android}
}

test('未发布时提供试用入口，官网各页导航均可到达', async t => {
  const {base} = await setup(t)
  for (const p of ['/', '/products.html', '/solutions.html', '/about.html', '/contact.html']) {
    assert.match(await (await fetch(base + p)).text(), /href="download.html"/)
  }
  assert.match(await (await fetch(base + '/download.html')).text(), /联系试用/)
  assert.deepEqual(await (await fetch(base + '/api/downloads/android')).json(), {available:false})
  assert.equal((await fetch(base + '/downloads/sample.apk')).status, 404)
})

test('下载地址与摘要绑定，仅提供已验证的文件', async t => {
  const content = Buffer.from([80,75,3,4,12,34])
  const {base,android} = await setup(t,content)
  const info = await (await fetch(base + '/api/downloads/android')).json()
  assert.deepEqual(Object.keys(info).sort(), ['available','sha256','size','url','version'])
  assert.equal(info.sha256, android.sha256)
  assert.equal(info.size, content.length)
  await writeFile(android.file, 'changed')
  const head = await fetch(base + info.url,{method:'HEAD'})
  assert.equal(head.headers.get('content-length'),String(content.length))
  const download = await fetch(base + info.url)
  assert.equal(download.headers.get('content-disposition'),'attachment; filename="huineng-1.0.0.apk"')
  assert.equal(download.headers.get('content-type'), 'application/vnd.android.package-archive')
  assert.deepEqual(Buffer.from(await download.arrayBuffer()),content)
  for (const path of ['/data/sample.apk', '/sample.apk',info.url + '.bak']) {
    assert.equal((await fetch(base + path)).status, 404)
  }
  assert.throws(() => createWebsite({android}), /校验失败/)
  assert.throws(() => createWebsite({android:{...android,version:'../1.0.1'}}),/同时配置/)
  assert.throws(() => createWebsite({android:{version:'1.0.0'}}),/同时配置/)
})
