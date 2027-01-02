import { randomBytes, createHash, timingSafeEqual } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { openTraffic } from './traffic.mjs'
import { resolve } from 'node:path'

const lifetime = 8 * 3600
const cookie = 'hn_site_admin'
function loadDigest() {
  if (process.env.HN_ADMIN_KEY_SHA256) return process.env.HN_ADMIN_KEY_SHA256.trim()
  try { return readFileSync(new URL('../admin-key.sha256',import.meta.url),'utf8').trim() }
  catch (e) { if (e.code !== 'ENOENT') throw e; return '' }
}
async function readJson(req) {
  if (req.headers['content-type']?.split(';')[0] !== 'application/json') return
  let size=0
  const chunks=[]
  for await (const chunk of req.iterator({destroyOnReturn:false})) {
    if ((size += chunk.length) > 2048) return
    chunks.push(chunk)
  }
  try {
    const data = JSON.parse(Buffer.concat(chunks).toString('utf8'))
    if (data && typeof data === 'object' && !Array.isArray(data)) return data
  } catch { /* Invalid requests use the same generic response. */ }
}

export function createAdmin({ dataDir, inbox, content, publicOrigin, validOrigin, reply, digest=loadDigest() }) {
  const configured = /^[a-f0-9]{64}$/i.test(digest)
  const sessions = new Map()
  const failures = []
  const traffic = openTraffic(resolve(dataDir,'traffic.sqlite3'),inbox)
  const pages = new Map(['/admin','/admin/admin.css','/admin/admin.js','/admin/content.js'].map(path=>{
    const file = path === '/admin' ? 'index.html' : path.slice(7)
    const type = file.endsWith('.js') ? 'text/javascript' : file.endsWith('.css') ? 'text/css' : 'text/html'
    return [path, {type:type+'; charset=utf-8',body:readFileSync(new URL('../admin/'+file,import.meta.url))}]
  }))
  function close() { sessions.clear(); traffic.close() }
  async function handle(req,res) {
    const url = new URL(req.url,'http://localhost')
    const path=url.pathname === '/admin/' ? '/admin' : url.pathname
    const error = (status,message)=>reply(res,status,{error:message})
    const ok = data=>reply(res,200,data)
    if (pages.has(path) && ['GET','HEAD'].includes(req.method)) {
      const file=pages.get(path)
      res.writeHead(200,{
        'Content-Type':file.type, 'Content-Length':file.body.length, 'Cache-Control':'no-store',
        'X-Robots-Tag':'noindex, nofollow', 'X-Content-Type-Options':'nosniff', 'Referrer-Policy':'no-referrer',
        'Content-Security-Policy':"default-src 'self'; img-src 'self' blob:; object-src 'none'; base-uri 'none'; frame-ancestors 'none'; form-action 'none'; style-src 'self'; script-src 'self'",
      })
      return res.end(file.body)
    }
    if (!validOrigin(req,publicOrigin)) return error(403,'请从本站访问。')
    const post=req.method==='POST'
    if (path==='/api/visit' && post) {
      if (!req.headers.origin) return error(403,'请从本站访问。')
      const data=await readJson(req)
      if (!traffic.record(data,req.headers)) return error(400,'访问记录格式不符。')
      res.writeHead(204,{'Cache-Control':'no-store'})
      return res.end()
    }
    if (post && (!req.headers.origin || req.headers['x-hn-admin']!=='1')) return error(403,'请从官网后台操作。')
    const now=Date.now()
    for (const [id,expires] of sessions) if (expires<=now) sessions.delete(id)
    const id=(req.headers.cookie||'').split(/;\s*/).find(s=>s.startsWith(cookie+'='))?.slice(cookie.length+1)
    const setCookie = value=>res.setHeader('Set-Cookie',cookie+'='+value+'; Path=/api/admin; Secure; HttpOnly; SameSite=Strict; Max-Age='+(value?lifetime:0))
    if (path==='/api/admin/session' && req.method==='GET') return ok({configured,authenticated:sessions.has(id)})
    if (path==='/api/admin/login' && post) {
      if (!configured) return error(503,'尚未配置后台密钥。')
      while (failures.length && failures[0]<now-60000) failures.shift()
      if (failures.length>=20) return error(429,'尝试过于频繁，请稍后再试。')
      const key=(await readJson(req))?.key
      if (typeof key!=='string' || !/^[\w-]{64}$/.test(key) ||
          !timingSafeEqual(Buffer.from(digest,'hex'),createHash('sha256').update(key).digest())) {
        failures.push(now)
        return error(401,'管理密钥无效。')
      }
      sessions.delete(id)
      if (sessions.size>=64) sessions.delete(sessions.keys().next().value)
      const token=randomBytes(32).toString('hex')
      sessions.set(token,now+lifetime*1000)
      setCookie(token)
      return ok({authenticated:true})
    }
    if (!sessions.has(id)) return error(401,'请重新登录。')
    if (path === '/api/admin/content' || path.startsWith('/api/admin/content/')) {
      return content.handle(req, res, url, reply, () => sessions.get(id) > Date.now())
    }
    if (path==='/api/admin/logout' && post) {
      sessions.delete(id)
      setCookie('')
      return ok({ok:true})
    }
    if (path==='/api/admin/dashboard' && req.method==='GET') {
      const days=Number(url.searchParams.get('days')||7)
      if (![1,7,30,90].includes(days)) return error(400,'时间范围无效。')
      return ok(traffic.dashboard(days))
    }
    if (!post) return error(405,'不支持该方法。')
    const body=await readJson(req)
    if (!body) return error(400,'请检查请求格式。')
    if (path==='/api/admin/messages') {
      const {search='',pending=false,page=1}=body
      if (typeof search!=='string' || search.length>160 || typeof pending!=='boolean' ||
          !Number.isSafeInteger(page) || page<1 || page>1000000) return error(400,'搜索条件无效。')
      return ok(inbox.page(search.trim(),pending,page))
    }
    if (typeof body.id!=='string' || !/^HN-\d{6}-[A-F0-9]{10}$/.test(body.id)) return error(400,'留言编号无效。')
    if (path==='/api/admin/message') {
      const row=inbox.get(body.id)
      if (row) return ok(row)
    }
    if (path==='/api/admin/handled' && typeof body.handled==='boolean' && inbox.setHandled(body.id,body.handled)) return ok({ok:true})
    return error(404,'没有找到这条留言。')
  }
  return {handle,close}
}
