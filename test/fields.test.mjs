import assert from 'node:assert/strict'
import { test } from 'node:test'
import { readFileSync } from 'node:fs'
import { runInNewContext } from 'node:vm'
import { fields } from '../lib/content-fields.mjs'

const asset = path => readFileSync(new URL('../public/' + path, import.meta.url), 'utf8')
const script = asset('assets/js/site-content.js')
const field = id => fields.find(f => f.id === id)
const imageUrl = '/media/site/' + 'a'.repeat(64)

test('官网可编辑字段具有唯一标识和原文，原图均在本地', () => {
  const ids = new Set()
  const pages = new Map()
  for (const f of fields) {
    assert.match(f.id, /^[a-z][a-z0-9-]*$/)
    assert.ok(!ids.has(f.id), f.id)
    ids.add(f.id)
    assert.ok(f.label && f.group && f.selector && f.original, f.id)
    if (!pages.has(f.page)) pages.set(f.page, asset(f.page))
    const source = f.id.startsWith('home-mobile-') ? asset('assets/story/mobile-app.js') : pages.get(f.page)
    if (f.type === 'image') {
      assert.match(f.original, /^\/assets\/[\w/-]+\.(?:webp|png|svg)$/)
      assert.ok(source.includes(f.original.slice(1)), f.id)
      assert.ok(readFileSync(new URL('../public' + f.original, import.meta.url)).length)
    } else {
      assert.equal(f.type, 'text')
      assert.ok(source.replaceAll('\r\n', '\n').includes(f.original), f.id)
      assert.ok([...f.original].length <= f.max, f.id)
    }
  }
  assert.equal(pages.size, 7)
})

// Stand in for the language picker and dynamically inserted preview images.
function render(edits) {
  let language = 'zh-CN', change, added
  const title = { textContent: field('home-title').original, closest: () => null,
    setAttribute(name, value) { this[name] = value } }
  function image() {
    return {
      src: field('home-cover').original,
      nodeType: 1,
      matches: selector => selector === 'img[src]' || selector === field('home-cover').selector,
      getAttribute(name) { return this[name] },
      setAttribute(name, value) { this[name] = value },
      addEventListener(name, listener) { this[name] = listener },
    }
  }
  const cover = image()
  const items = Object.entries(edits).map(([id, value]) => ({ ...field(id), value }))
  const content = Buffer.from(JSON.stringify(items)).toString('base64')
  const document = {
    currentScript: { dataset: { content } },
    querySelectorAll: selector => selector === field('home-title').selector ? [title] : [cover],
  }
  const window = {
    HNI18n: { getLanguage: () => language, t: source => language === 'en' ? 'See every kWh' : source },
    addEventListener(type, handler) { if (type === 'hn-language-change') change = handler },
  }
  class MutationObserver {
    constructor(callback) { added = callback }
    observe() {}
  }
  runInNewContext(script, { document, window, Node: { ELEMENT_NODE: 1 }, atob, TextDecoder, MutationObserver })
  return { title, cover,
    setLanguage(code) { language = code; change(); return title.textContent },
    preview() { const img = image(); added([{ addedNodes: [img] }]); return img },
  }
}

test('发布文案独立于页面自动翻译，反复切换时未填写语言保留原站译文', () => {
  const { title, setLanguage } = render({ 'home-title': { 'zh-CN': '每一度电 ⚡', ja: '電力を見える化' } })
  assert.equal(title.translate, 'no')
  assert.equal(title.textContent, '每一度电 ⚡')
  assert.equal(setLanguage('en'), 'See every kWh')
  assert.equal(setLanguage('ja'), '電力を見える化')
  assert.equal(setLanguage('zh-CN'), '每一度电 ⚡')
  assert.equal(setLanguage('en'), 'See every kWh')
  const partial = render({ 'home-title': { en: 'A < B & C' } })
  assert.equal(partial.setLanguage('en'), 'A < B & C')
  assert.equal(partial.setLanguage('zh-CN'), field('home-title').original)
})

test('已发布图片随新增预览同步，加载失败回退原图，并拒绝非本站媒体地址', () => {
  const { cover, preview } = render({ 'home-cover': imageUrl })
  assert.equal(cover.src, imageUrl)
  const next = preview()
  assert.equal(next.src, imageUrl)
  next.error()
  assert.equal(next.src, field('home-cover').original)
  for (const value of ['https://example.org/img.png', imageUrl + '?flag', 'data:image/png;base64,AA==']) {
    assert.equal(render({ 'home-cover': value }).cover.src, field('home-cover').original)
  }
})
