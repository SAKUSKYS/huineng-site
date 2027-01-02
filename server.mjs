import { createServer } from 'node:http'
import { extname, join, resolve } from 'node:path'
import { readFileSync, readdirSync } from 'node:fs'
import { isMainThread } from 'node:worker_threads'
import { pathToFileURL } from 'node:url'
import { createAdmin } from './lib/admin.mjs'
import { openContent } from './lib/content.mjs'
import { createInbox } from './lib/inquiries.mjs'
import { loadAndroidRelease } from './lib/android.mjs'

const site = join(import.meta.dirname, 'public')
const pages = ['index.html', 'products.html', 'solutions.html', 'about.html', 'contact.html', 'download.html', 'tour.html']
const destinations = {
  project: 'enterprise/#/project-hub',
  devices: 'enterprise/#/devices',
  history: 'enterprise/#/history?view=statistics&point=in1.p&days=365',
  orders: 'enterprise/#/workorders',
  reports: 'enterprise/#/reports?view=station&point=in1.p',
  editor: 'enterprise/#/editor',
  power: 'power/#/display',
  pv: 'solar/#/display',
  storage: 'storage/#/display',
  park: 'enterprise/#/twin',
  home: '',
}
function experienceLink(_, name, style, label) {
  if (!Object.hasOwn(destinations, name)) throw Error('未知体验场景 ' + name)
  const path = destinations[name].replaceAll('&', '&amp;')
  return '<a class="' + style + '" href="https://demo.huinengkj.com/' + path + '" target="_blank" rel="noopener noreferrer">' + label + '</a>'
}
const demoSlot = '<!-- customer-login -->'
const demoLink = '<a class="site-demo" href="https://demo.huinengkj.com/" target="_blank" rel="noopener noreferrer">在线体验</a>'
// Keep the extra link on one line above the mobile menu breakpoint.
const demoStyle = `<style data-online-demo>
@media (min-width:901px) and (max-width:1280px) {
  .site-header .nav { gap:12px }
  .nav__links { gap:clamp(3px, 3vw - 24px, 14px) }
  .nav__links a { padding-inline:clamp(5px, 4vw - 31px, 19px) }
  .nav__cta--bar { margin-left:0; padding-inline:16px }
}
.site-header:has(.nav__links.is-open) { z-index:121 }
.nav__links.is-open .nav__cta--panel { margin-inline:0 }
</style>`
const mime = {
  '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8', '.svg': 'image/svg+xml',
  '.png': 'image/png', '.webp': 'image/webp', '.jpg': 'image/jpeg'
}
const headers = {
  'X-Content-Type-Options': 'nosniff',
  'Referrer-Policy': 'strict-origin-when-cross-origin',
  'Content-Security-Policy': "default-src 'self'; img-src 'self' data:; style-src 'self' 'unsafe-inline'; object-src 'none'; frame-ancestors 'none'; form-action 'none'; base-uri 'none'"
}

// Only known pages and public assets enter the HTTP lookup table. No URL maps to an OS filename.
function readSite(showDemo) {
  const files = new Map()
  function add(name) {
    const type = mime[extname(name)]
    if (!type) return
    let bytes = readFileSync(join(site, name))
    if (showDemo && pages.includes(name)) {
      bytes = Buffer.from(bytes.toString('utf8')
        .replace('</head>', demoStyle + '</head>')
        .replace(demoSlot, demoLink)
        .replace(/<!-- experience:(\w+)\|([a-z -]+)\|([^<>]+) -->/g, experienceLink))
    }
    files.set('/' + name, { type, bytes })
  }
  for (const name of pages) add(name)
  function walk(dir) {
    for (const entry of readdirSync(join(site, dir), { withFileTypes: true })) {
      if (entry.name.startsWith('.') || entry.isSymbolicLink()) continue
      const name = dir + '/' + entry.name
      if (entry.isDirectory()) walk(name)
      else if (entry.isFile()) add(name)
    }
  }
  walk('assets')
  files.set('/', files.get('/index.html'))
  return files
}

function reply(res, code, body, type = 'application/json; charset=utf-8') {
  const bytes = Buffer.isBuffer(body) ? body : Buffer.from(JSON.stringify(body))
  res.writeHead(code, {
    ...headers,
    'Cache-Control': type.startsWith('application/json') ? 'no-store' : 'no-cache',
    'Content-Type': type,
    'Content-Length': bytes.length
  })
  res.end(bytes)
}

function validOrigin(req, publicOrigin) {
  const { origin, 'sec-fetch-site': context } = req.headers
  if (context && context !== 'same-origin' && context !== 'none') return false
  if (!origin) return true
  if (publicOrigin) return origin === publicOrigin
  const host = req.headers.host?.toLowerCase()
  return !!host && (origin === 'https://' + host || origin === 'http://' + host)
}

async function handleForm(req, res, inbox, publicOrigin) {
  if (!validOrigin(req, publicOrigin)) return reply(res, 403, { error: '请在官网提交需求。' })
  const type = req.headers['content-type']?.split(';')[0].trim().toLowerCase()
  if (type !== 'application/json') return reply(res, 415, { error: '请使用官网表单提交。' })
  const limit = 16 * 1024
  function tooLarge() {
    res.setHeader('Connection', 'close')
    return reply(res, 413, { error: '表单过长，请缩短需求描述。' })
  }
  if (Number(req.headers['content-length']) > limit) return tooLarge()
  const chunks = []
  let length = 0
  for await (const chunk of req.iterator({ destroyOnReturn: false })) {
    length += chunk.length
    if (length > limit) return tooLarge()
    chunks.push(chunk)
  }
  let data
  try {
    data = JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(Buffer.concat(chunks)))
  } catch {
    return reply(res, 400, { error: '表单格式无效。' })
  }
  const { status, body } = inbox.submit(data)
  reply(res, status, body)
}

export function createWebsite({
  adminDigest,
  onlineDemo = (process.env.HN_ONLINE_DEMO ?? '1') === '1',
  dataDir = process.env.DATA_DIR || join(import.meta.dirname, 'data'),
  publicOrigin = process.env.PUBLIC_ORIGIN || '',
  android = {
    file: process.env.ANDROID_APK_PATH,
    version: process.env.ANDROID_APK_VERSION,
    sha256: process.env.ANDROID_APK_SHA256
  }
} = {}) {
  if (publicOrigin) {
    const parsed = new URL(publicOrigin)
    if (!['http:', 'https:'].includes(parsed.protocol) ||
        ![parsed.origin, parsed.origin + '/'].includes(publicOrigin)) {
      throw new Error('PUBLIC_ORIGIN 应为完整的官网来源地址，不带路径。')
    }
    publicOrigin = parsed.origin
  }
  const files = readSite(onlineDemo)
  const release = loadAndroidRelease(android)
  const inbox = createInbox(resolve(dataDir, 'inquiries.sqlite3'))
  const content = openContent(resolve(dataDir, 'content.sqlite3'))
  const admin = createAdmin({dataDir, inbox, content, publicOrigin, validOrigin, reply, digest:adminDigest})
  const server = createServer({ headersTimeout: 10000, requestTimeout: 20000 }, (req, res) => {
    const path = req.url.split('?')[0]
    if (path === '/admin' || path.startsWith('/admin/') || path.startsWith('/api/admin/') || path === '/api/visit') {
      admin.handle(req,res).catch(() => {
        if (!res.headersSent && !res.destroyed) reply(res,503,{error:'服务暂时不可用，请稍后重试。'})
      })
      return
    }
    if (req.method === 'POST' && req.url === '/api/inquiries') {
      handleForm(req, res, inbox, publicOrigin).catch(() => {
        if (!res.headersSent && !res.destroyed) reply(res, 503, { error: '留言暂时无法保存，请稍后重试。' })
      })
      return
    }
    if (req.method === 'GET' || req.method === 'HEAD') {
      if (path === '/api/downloads/android') {
        return reply(res, 200, release?.info ?? { available: false })
      }
      if (release && path === release.info.url) {
        res.setHeader('Content-Disposition', 'attachment; filename="huineng-' + release.info.version + '.apk"')
        return reply(res, 200, release.bytes, 'application/vnd.android.package-archive')
      }
      if (path === '/api/health' || path === '/api/service-health') {
        return reply(res, 200, { ok: true, role: 'website' })
      }
      const file = files.get(path)
      if (file && !file.type.startsWith('text/html')) return reply(res, 200, file.bytes, file.type)
      try {
        if (file) {
          const page = path === '/' ? 'index.html' : path.slice(1)
          return reply(res, 200, content.render(page, file.bytes), file.type)
        }
        if (path.startsWith('/media/site/')) {
          const image = content.publicImage(path)
          if (image) return reply(res, 200, image.bytes, image.type)
        }
      } catch {
        return reply(res, 503, { error: '官网内容暂时不可用。' })
      }
    }
    reply(res, 404, { error: '页面不存在' })
  })
  server.once('close', () => { admin.close(); content.close(); inbox.close() })
  return server
}

if (isMainThread && process.argv[1] && pathToFileURL(resolve(process.argv[1])).href === import.meta.url) {
  const host = process.env.HOST || '127.0.0.1'
  const port = Number(process.env.PORT || '3000')
  if (!Number.isInteger(port) || port < 0 || port > 65535) throw new Error('PORT 端口无效')
  const server = createWebsite()
  server.listen(port, host, () => {
    const { port } = server.address()
    console.log('汇能智能独立官网已启动  http://' + (host.includes(':') ? '[' + host + ']' : host) + ':' + port + '/')
  })
  function shutdown() {
    server.close()
  }
  process.once('SIGTERM', shutdown)
  process.once('SIGINT', shutdown)
}
