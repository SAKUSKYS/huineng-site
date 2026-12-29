import test from 'node:test'
import assert from 'node:assert/strict'
import {randomBytes, createHash} from 'node:crypto'
import {once} from 'node:events'
import {mkdtemp,rm} from 'node:fs/promises'
import {join} from 'node:path'
import {tmpdir} from 'node:os'
import {createWebsite} from '../server.mjs'
import {openTraffic} from '../lib/traffic.mjs'

async function setup(t, configured = true) {
  const key = randomBytes(48).toString('base64url')
  const adminDigest = configured ? createHash('sha256').update(key).digest('hex') : ''
  const dataDir = await mkdtemp(join(tmpdir(),'hn-managed-'))
  const server = createWebsite({dataDir, adminDigest, publicOrigin:'', android:{}})
  server.listen(0,'127.0.0.1')
  await once(server,'listening')
  t.after(async () => {
    await new Promise(resolve => server.close(resolve))
    await rm(dataDir,{recursive:true,force:true})
  })
  const base = 'http://127.0.0.1:' + server.address().port
  const call = (path, payload, headers={}) => fetch(base + path, {
    method: payload ? 'POST' : 'GET',
    headers: {Origin:base, 'Content-Type':'application/json', 'X-HN-Admin':'1', ...headers},
    body: JSON.stringify(payload)
  })
  return {key,call}
}
const prefix = '/api/admin/'
const visit = {visitor:'a'.repeat(32),page:'index',source:'search.example',device:'tablet',lang:'en'}

test('后台未配置时关闭，禁止公开读取数据和校验文件', async t => {
  const {call,key}=await setup(t,false)
  for(const path of ['/admin','/admin/','/admin/admin.js','/admin/admin.css']) {
    const response=await call(path)
    assert.equal(response.status,200)
    assert.match(response.headers.get('cache-control'),/no-store/)
    assert.match(response.headers.get('content-security-policy'),/frame-ancestors 'none'/)
  }
  for(const path of ['/admin-key.sha256','/data/inquiries.sqlite3','/data/traffic.sqlite3','/lib/admin.mjs'])
    assert.equal((await call(path)).status,404)
  assert.equal((await call(prefix+'login',{key})).status,503)
  assert.equal((await call(prefix+'dashboard')).status,401)
  assert.equal((await call(prefix+'messages',{})).status,401)
})

test('密钥鉴权、会话轮换和注销，站内留言可查询、处理和恢复', async t => {
  const {call,key}=await setup(t)
  const login=prefix+'login'
  assert.equal((await call(login,{key},{Origin:'https://other.example'})).status,403)
  assert.equal((await call(login,{key},{'X-HN-Admin':'0'})).status,403)
  assert.equal((await call(login,{password:key})).status,401)
  assert.equal((await call(login,{key:'x'.repeat(64)})).status,401)
  const auth=await call(login,{key})
  assert.equal(auth.status,200)
  const first=auth.headers.get('set-cookie')
  assert.match(first,/Path=\/api\/admin; Secure; HttpOnly; SameSite=Strict/)
  const old={Cookie:first.split(';')[0]}
  const second=await call(login,{key},old)
  const session={Cookie:second.headers.get('set-cookie').split(';')[0]}
  assert.equal((await call(prefix+'messages',{},old)).status,401)
  const submission=await call('/api/inquiries',{name:'李先生',phone:'demo_user',type:'software-demo',msg:'预约查看配电大屏'})
  assert.equal(submission.status,201)
  const {id}=await submission.json()
  const messages=async ()=>(await call(prefix+'messages',{search:'大屏',pending:true},session)).json()
  const list=await messages()
  assert.equal(list.total,1)
  assert.equal(list.items[0].id,id)
  assert.ok(!('phone' in list.items[0]))
  assert.equal((await (await call(prefix+'message',{id},session)).json()).phone,'demo_user')
  for (const handled of [true,false]){
    assert.equal((await call(prefix+'handled',{id,handled},session)).status,200)
    assert.equal((await messages()).total,handled ? 0 : 1)
  }
  const overview=await (await call(prefix+'dashboard',undefined,session)).json()
  assert.equal(overview.pending,1)
  assert.equal(overview.leads,1)
  assert.equal((await call(prefix+'logout',{},session)).status,200)
  assert.equal((await call(prefix+'message',{id},session)).status,401)
})

test('访问统计按浏览器去重，地区缺失、隐私选项、非法统计周期均有处理', async t => {
  const {call,key}=await setup(t)
  const geo={'cf-ipcountry':'CN','cf-region':'Zhejiang','cf-ipcity':'Wenzhou'}
  for(const headers of [geo,geo,{}, {dnt:'1'},{'sec-gpc':'1'}])
    assert.equal((await call('/api/visit',visit,headers)).status,204)
  assert.equal((await call('/api/visit',{...visit,device:['mobile']})).status,400)
  assert.equal((await call('/api/visit',visit,{Origin:'https://other.example'})).status,403)
  const auth=await call(prefix+'login',{key})
  const session={Cookie:auth.headers.get('set-cookie').split(';')[0]}
  assert.equal((await call(prefix+'dashboard?days=400',undefined,session)).status,400)
  const data=await (await call(prefix+'dashboard?days=30',undefined,session)).json()
  assert.equal(data.pv,3)
  assert.equal(data.uv,1)
  assert.equal(data.trend.length,30)
  assert.deepEqual(data.regions,[{name:'中国 · 浙江 · 温州',count:2},{name:'未知',count:1}])
  assert.ok(!JSON.stringify(data).includes(visit.visitor))
})

test('按北京时间跨日，按九十个自然日清理历史汇总', () => {
  const traffic=openTraffic(':memory:',{summary:()=>({pending:0,daily:[]})})
  try {
    const time=Date.parse('2026-11-30T16:00:00Z')
    traffic.record(visit,{},time-1)
    traffic.record(visit,{},time)
    assert.equal(traffic.dashboard(1,time).pv,1)
    assert.equal(traffic.dashboard(7,time).uv,1)
    traffic.record(visit,{},time+89*86400000)
    assert.equal(traffic.dashboard(90,time+89*86400000).pv,2)
  } finally { traffic.close() }
})
