// Optional browser checks. Use the platform's Playwright installation only in development.
import assert from 'node:assert/strict'
import { once } from 'node:events'
import { mkdtemp, rm } from 'node:fs/promises'
import { createRequire } from 'node:module'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { createWebsite } from '../server.mjs'
import { circuits } from '../public/assets/tour/record.js'
import { solar, storage } from '../public/assets/tour/energy.js'

const platform = resolve(import.meta.dirname, '..', process.argv[2] || '../huineng-platform')
const { chromium } = createRequire(join(platform, 'package.json'))('playwright-core')
const dataDir = await mkdtemp(join(tmpdir(), 'tour-browser-'))
const server = createWebsite({ dataDir, publicOrigin: '', android: {} })
server.listen(0, '127.0.0.1')
await once(server, 'listening')
const url = 'http://127.0.0.1:' + server.address().port

async function check(browser, width, height, webgl) {
  const page = await browser.newPage({ viewport: { width, height }, reducedMotion: webgl ? 'no-preference' : 'reduce' })
  // Opt out of site analytics to verify that the tour works with no API calls.
  await page.addInitScript(() => localStorage.setItem('hn.site.noAnalytics', '1'))
  const errors = []
  page.setDefaultTimeout(5000)
  page.on('pageerror', error => errors.push(error.message))
  page.on('request', r => {
    if (!r.url().startsWith(url + '/') || r.url().includes('/api/')) errors.push(r.url())
  })
  page.on('response', r => { if (r.status() >= 400) errors.push(r.url()) })
  const at = selector => page.locator(selector)
  const read = selector => at(selector).innerText()
  async function scroll(i) {
    await page.evaluate(n => {
      const stops = [0, 1.15, 2.54, 4.2, 5.61, 6.95]
      window.scrollTo({ top: document.querySelector('.stage').offsetHeight * stops[n], behavior: 'instant' })
    }, i)
    await page.waitForSelector('.stage[data-current="' + i + '"]')
    await page.waitForFunction(() => document.querySelector('.scene:not([inert])').style.opacity === '1')
    const problems = await page.evaluate(() => {
      const section = document.querySelector('.scene:not([inert])')
      const within = box => box.left >= -1 && box.top >= -1 && box.right <= innerWidth + 1 && box.bottom <= innerHeight + 1
      const result = []
      for (const el of section.querySelectorAll('h1,h2,.source,button,select,.phone-nav,.actions')) {
        if (el.checkVisibility() && !within(el.getBoundingClientRect())) result.push((el.id || el.textContent.trim())+' '+JSON.stringify(el.getBoundingClientRect()))
      }
      if (section.querySelector('.cap')) {
        const head = section.querySelector('h2').getBoundingClientRect()
        const time = section.querySelector('.source').getBoundingClientRect()
        if (time.bottom > head.top && time.left < head.right && time.top < head.bottom) result.push('标题与时间重叠')
      }
      if (document.documentElement.scrollWidth > innerWidth) result.push('横向溢出')
      return result
    })
    assert.deepEqual(problems, [], [width, height, i, ...problems].join(' / '))
  }
  await page.goto(url + '/tour.html')
  const ids = await page.locator('[id]').evaluateAll(els => els.map(el => el.id))
  assert.equal(ids.length, new Set(ids).size, '体验页重复 ID')
  await page.waitForSelector(webgl ? '#twin:visible' : '#poster:visible')
  await scroll(0)
  if (width === 1440) {
    await at('#areas [data-zone="solar"]').click()
    await page.waitForFunction(() => Math.abs(scrollY / document.querySelector('.stage').offsetHeight - 1.15) < .002)
    assert.equal(await read('#zoneTitle'), '屋顶光伏')
  }
  await scroll(1)
  for (const zone of ['solar', 'storage', 'power']) {
    await at('#zones [data-zone="' + zone + '"]').click()
    assert.equal(await at('#models').getAttribute('data-model'), zone)
  }
  await at('#cabinets [data-id="out2"] span').click()
  assert.ok((await read('#zoneInfo')).includes(circuits[2].name))
  await scroll(2)
  assert.ok((await read('#detailName')).includes(circuits[2].code))
  assert.equal(await at('.orbit-tools').isVisible(), false)
  await scroll(3)
  await at('#breakers [data-i="3"]').click()
  assert.ok((await read('#selectedName')).includes(circuits[3].name))
  await at('#readModes button').nth(1).click()
  assert.equal(await at('#readings div').count(), 6)
  await at('#readModes button').nth(2).click()
  assert.match(await read('#readings'), /THD/)
  await scroll(4)
  assert.equal(await at('#energySeries').evaluate(el => getComputedStyle(el).pointerEvents), 'auto')
  for (const [name, meter] of Object.entries({power: circuits[3], solar, storage})) {
    await at('#energySeries').selectOption(name)
    assert.equal(await read('#kw'), meter.power.toFixed(1))
    await at('#high').click()
    assert.equal(await read('#kw'), await read('#high b'))
    await at('#low').click()
    assert.equal(await read('#kw'), await read('#low b'))
    await at('#scrub').press('Home')
    assert.equal(await read('#kw'), meter.history[0][1].toFixed(1))
  }
  await at('#play').click()
  await page.waitForFunction(() => document.querySelector('#scrub').valueAsNumber > 0)
  await scroll(5)
  assert.equal((await at('#play').textContent()).trim(), '播放')
  await at('.phone-nav button').nth(1).click()
  await at('#phoneScreen [data-circuit="2"]').click()
  assert.ok((await read('#phoneScreen')).includes(circuits[2].name))
  await scroll(0)
  assert.equal(await at('#twin').isVisible(), webgl)
  assert.deepEqual(errors, [])
  await page.close()
  console.log('PASS', width, height, webgl ? '3D' : 'fallback / reduced motion')
}

try {
  for (const webgl of [true, false]) {
    const browser = await chromium.launch({
      channel: process.env.BROWSER_CHANNEL || 'msedge',
      args: [webgl ? '--enable-unsafe-swiftshader' : '--disable-webgl']
    })
    try {
      const sizes = webgl ? [[1440, 900], [1024, 768], [820, 1100], [390, 844], [320, 568], [844, 390], [667, 375], [568, 320]] : [[390, 844], [1366, 768]]
      for (const [width, height] of sizes) await check(browser, width, height, webgl)
    } finally {
      await browser.close()
    }
  }
} finally {
  await new Promise(done => server.close(done))
  await rm(dataDir, { recursive: true, force: true })
}
