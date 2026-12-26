import { test } from 'node:test'
import assert from 'node:assert/strict'
import { once } from 'node:events'
import { mkdtemp, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { createWebsite } from '../server.mjs'
import { circuits, sampledAt } from '../public/assets/tour/record.js'
import { solar, storage } from '../public/assets/tour/energy.js'

// Derive each expected clock label from the last frame, independent of the host time zone.
function checkHistory(rows, end, length, lastValue) {
  assert.match(end, /\+08:00$/)
  const last = Date.parse(end) + 8 * 3600000
  assert.ok(Number.isFinite(last))
  assert.equal(rows.length, length)
  rows.forEach(([clock, value], i) => {
    const expected = new Date(last - (length - 1 - i) * 60000).toISOString().slice(11, 16)
    assert.equal(clock, expected)
    assert.ok(Number.isFinite(value), clock)
  })
  assert.equal(rows.at(-1)[1], lastValue)
}

test('一次图柜号、三相测点与历史曲线一致，进线功率逐分钟等于各支路之和', () => {
  assert.deepEqual(circuits.map(c => [c.id, c.code]), [
    ['in1', 'AA01'], ['out1', 'AA02'], ['out2', 'AA03'], ['out3', 'AA04']
  ])
  for (const c of circuits) {
    checkHistory(c.history, sampledAt, 61, c.power)
    assert.equal(typeof c.closed, 'boolean')
    for (const phases of [c.phaseCurrent, c.phaseVoltage]) {
      assert.equal(phases.length, 3)
      assert.ok(phases.every(v => Number.isFinite(v) && v >= 0))
    }
    assert.ok([c.current, c.voltage, c.frequency, c.temperature, c.thdu, c.thdi, c.unbu, c.unbi].every(Number.isFinite))
    assert.ok(Number.isFinite(c.factor) && Math.abs(c.factor) <= 1)
    if (!c.closed) assert.equal(c.power, 0)
  }
  const [incoming, ...branches] = circuits
  incoming.history.forEach(([clock, value], i) => {
    const sum = branches.reduce((n, c) => n + c.history[i][1], 0)
    assert.ok(Math.abs(value - sum) < 1e-6, clock)
  })
})

test('光伏回放和储能历史时段对齐，分区出力、荷电状态与末帧相符', () => {
  assert.equal(solar.sampledAt, storage.sampledAt)
  for (const site of [solar, storage]) {
    checkHistory(site.history, site.sampledAt, 60, site.power)
    assert.ok(site.source.trim())
  }
  checkHistory(storage.socHistory, storage.sampledAt, 60, storage.soc)
  assert.ok(Math.abs(solar.east + solar.west - solar.power) < 1e-6)
  assert.ok([solar.irradiance, solar.panel, storage.temperature, storage.dcVoltage].every(Number.isFinite))
  for (const value of [solar.efficiency, storage.soh, ...storage.socHistory.map(row => row[1])]) {
    assert.ok(Number.isFinite(value) && value >= 0 && value <= 100)
  }
})

test('首页通往互动体验，模块、三维渲染和无 WebGL 备用资源具有正确的响应类型', async t => {
  const dataDir = await mkdtemp(join(tmpdir(), 'huineng-tour-'))
  const server = createWebsite({ dataDir, publicOrigin: '', android: {} })
  t.after(async () => {
    await new Promise(resolve => server.close(resolve))
    await rm(dataDir, { recursive: true, force: true })
  })
  server.listen(0, '127.0.0.1')
  await once(server, 'listening')
  const base = 'http://127.0.0.1:' + server.address().port
  assert.match(await (await fetch(base)).text(), /href="tour\.html"/)
  const page = await fetch(base + '/tour.html')
  assert.equal(page.status, 200)
  assert.match(await page.text(), /<script\b[^>]*type="module"[^>]*src="assets\/tour\/tour\.js"/)
  // The generic HTTP test covers file bytes. Name the required files here so a missing one also fails.
  const posters = ['campus', 'station', 'room-power', 'solar', 'storage', ...circuits.map(c => 'room-' + c.id)]
  const assets = ['tour.css', 'tour.js', 'record.js', 'energy.js', 'viewer.js', 'models.js', ...posters.map(p => p + '.webp')]
  const types = { css: 'text/css', js: 'text/javascript', webp: 'image/webp' }
  for (const name of assets) {
    const response = await fetch(base + '/assets/tour/' + name, { method: 'HEAD' })
    assert.equal(response.status, 200, name)
    assert.equal(response.headers.get('content-type')?.split(';')[0], types[name.split('.').at(-1)], name)
    assert.ok(Number(response.headers.get('content-length')) > 0, name)
  }
})
