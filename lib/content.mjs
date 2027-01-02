import { createHash } from 'node:crypto'
import { DatabaseSync } from 'node:sqlite'
import { fields } from './content-fields.mjs'
import { formats, validImage } from './content-image.mjs'

const byId = new Map(fields.map(field => [field.id, field]))
const endpoint = '/api/admin/content'
const preview = endpoint + '/image/'
const media = '/media/site/'
const imagePath = /^\/media\/site\/[a-f0-9]{64}$/
const record = value => value !== null && typeof value === 'object' && !Array.isArray(value)

async function readBody(req, limit) {
  if (Number(req.headers['content-length']) > limit) return
  const chunks = []
  let length = 0
  for await (const chunk of req.iterator({ destroyOnReturn: false })) {
    length += chunk.length
    if (length > limit) return
    chunks.push(chunk)
  }
  return Buffer.concat(chunks)
}

function validateDraft(input, belongsTo) {
  if (!record(input)) return
  const draft = {}
  for (const [id, value] of Object.entries(input)) {
    const field = byId.get(id)
    if (!field) return
    if (field.type === 'image') {
      if (typeof value !== 'string' || !imagePath.test(value) || !belongsTo.get(value, id)) return
      draft[id] = value
      continue
    }
    if (!record(value)) return
    const translations = {}
    for (const [language, text] of Object.entries(value)) {
      if (!['zh-CN', 'en', 'ja'].includes(language) || typeof text !== 'string') return
      const plain = text.trim()
      if (!plain) continue
      if ([...plain].length > field.max || /[\x00-\x08\x0b\x0c\x0e-\x1f\x7f\ud800-\udfff]|<[^>]*>/u.test(plain)) return
      translations[language] = plain
    }
    if (Object.keys(translations).length) draft[id] = translations
  }
  return draft
}

export function openContent(file) {
  const db = new DatabaseSync(file, { timeout: 1500 })
  db.exec(`
    CREATE TABLE IF NOT EXISTS content (
      id INTEGER PRIMARY KEY CHECK(id=1), revision INTEGER NOT NULL, draft TEXT NOT NULL, published TEXT NOT NULL);
    INSERT OR IGNORE INTO content VALUES(1, 0, '{}', '{}');
    CREATE TABLE IF NOT EXISTS images (
      url TEXT PRIMARY KEY, field TEXT NOT NULL, mime TEXT NOT NULL, bytes BLOB NOT NULL, touched INTEGER NOT NULL);
  `)
  const current = db.prepare('SELECT revision, draft, published FROM content WHERE id=1')
  const published = db.prepare('SELECT published FROM content WHERE id=1')
  // Revision and both snapshots change together, even if two editors save concurrently.
  const change = db.prepare(`
    UPDATE content SET revision=revision+1, draft=?, published=? WHERE id=1 AND revision=?
    RETURNING revision, draft, published`)
  const belongsTo = db.prepare('SELECT 1 FROM images WHERE url=? AND field=?')
  const getImage = db.prepare('SELECT mime, bytes FROM images WHERE url=?')
  const upload = db.prepare(`
    INSERT INTO images VALUES(?, ?, ?, ?, unixepoch())
    ON CONFLICT(url) DO UPDATE SET touched=unixepoch()`)
  // Unreferenced uploads are private. Leave a day for an open editor to save.
  const collect = db.prepare(`
    DELETE FROM images WHERE touched < unixepoch()-86400 AND url NOT IN (
      SELECT value FROM content, json_each(content.draft) WHERE json_each.type='text'
      UNION SELECT value FROM content, json_each(content.published) WHERE json_each.type='text')`)

  function state(row) {
    const known = text => Object.fromEntries(Object.entries(JSON.parse(text)).filter(([id]) => byId.has(id)))
    return { revision: row.revision, fields, draft: known(row.draft), published: known(row.published) }
  }

  function render(page, bytes) {
    const values = JSON.parse(published.get().published)
    const items = fields.filter(f => f.page === page && Object.hasOwn(values, f.id))
      .map(({id, selector, type, original}) => ({selector, type, original, value: values[id]}))
    if (!items.length) return bytes
    // Keep the preload and the cover in sync before the first paint. Only a
    // server-generated media path can appear here. Copy stays in the payload.
    let html = bytes.toString('utf8')
    const cover = values['home-cover']
    if (page === 'index.html' && typeof cover === 'string' && imagePath.test(cover)) {
      const original = byId.get('home-cover').original
      html = html.replace('href="' + original + '"', 'href="' + cover + '"')
        .replace('src="' + original + '"', 'src="' + cover + '" data-hn-original="' + original + '"')
    }
    const data = Buffer.from(JSON.stringify(items)).toString('base64')
    const script = '<script defer src="/assets/js/site-content.js" data-content="' + data + '"></script>'
    return Buffer.from(html.replace('</head>', script + '</head>'))
  }

  function image(url) {
    if (!imagePath.test(url)) return
    const row = getImage.get(url)
    if (row && formats.has(row.mime)) return { type: row.mime, bytes: Buffer.from(row.bytes) }
  }
  function publicImage(url) {
    const values = JSON.parse(published.get().published)
    if (fields.some(f => f.type === 'image' && values[f.id] === url)) return image(url)
  }

  // Called only after the admin session, Origin and write header checks.
  async function handle(req, res, url, reply, stillLoggedIn) {
    const error = (code, message) => reply(res, code, { error: message })
    const path = url.pathname
    if (req.method === 'GET' && path === endpoint) return reply(res, 200, state(current.get()))
    if (['GET', 'HEAD'].includes(req.method) && path.startsWith(preview)) {
      const file = image(media + path.slice(preview.length))
      if (!file) return error(404, '图片不存在。')
      res.writeHead(200, {
        'Content-Type': file.type, 'Content-Length': file.bytes.length,
        'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff',
        'Content-Security-Policy': "default-src 'none'; sandbox"
      })
      return res.end(file.bytes)
    }
    if (req.method !== 'POST') return error(405, '不支持该方法。')
    const isImage = path === endpoint + '/image'
    if (!isImage && path !== endpoint) return error(404, '接口不存在。')
    const type = req.headers['content-type']?.split(';')[0].trim().toLowerCase()
    const field = url.searchParams.get('field')
    if (isImage) {
      if (byId.get(field)?.type !== 'image') return error(400, '请选择可编辑的图片。')
      if (!formats.has(type)) return error(415, '仅支持 PNG、JPEG 和 WebP 图片。')
    } else if (type !== 'application/json') return error(415, '请提交 JSON 格式的内容。')
    const bytes = await readBody(req, isImage ? 5 * 1024 * 1024 : 512 * 1024)
    if (!bytes) {
      // Drain without buffering so a client still uploading can read the 413.
      req.resume()
      return error(413, isImage ? '请选择不超过 5 MB 的图片。' : '提交的内容过长。')
    }
    if (!stillLoggedIn()) return error(401, '请重新登录。')
    if (isImage) {
      if (!validImage(type, bytes)) return error(400, '请使用格式正确的静态图片，最长边 8192 像素，总像素不超过 2400 万。')
      const path = media + createHash('sha256').update(field).update(bytes).digest('hex')
      collect.run()
      upload.run(path, field, type, bytes)
      return reply(res, 200, {url: path})
    }

    let body
    try {
      body = JSON.parse(new TextDecoder('utf-8', {fatal: true}).decode(bytes))
    } catch {
      return error(400, '内容格式无效。')
    }
    if (!record(body) || !Number.isSafeInteger(body.revision) || !['save', 'publish', 'discard'].includes(body.action) ||
        Object.keys(body).some(key => key !== 'action' && key !== 'revision' && !(key === 'draft' && body.action === 'save'))) {
      return error(400, '请检查操作和内容版本。')
    }
    const conflict = () => error(409, '内容已被其他操作更新，请重新读取后再编辑。')
    const {revision, draft, published} = state(current.get())
    if (revision !== body.revision) return conflict()
    const next = body.action === 'save' ? validateDraft(body.draft, belongsTo)
      : body.action === 'discard' ? published : draft
    if (!next) return error(400, '请检查字段、语言、文字长度和图片来源。仅支持纯文本和本站上传的图片。')
    const row = change.get(JSON.stringify(next), JSON.stringify(body.action === 'publish' ? next : published), revision)
    if (!row) return conflict()
    return reply(res, 200, state(row))
  }

  return { handle, render, publicImage, close: () => db.close() }
}
