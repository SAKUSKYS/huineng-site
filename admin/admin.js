'use strict'

const byId = id => document.getElementById(id)
const count = new Intl.NumberFormat('zh-CN')
const clock = new Intl.DateTimeFormat('zh-CN', {
  timeZone: 'Asia/Shanghai', year: 'numeric', month: '2-digit', day: '2-digit',
  hour: '2-digit', minute: '2-digit', hourCycle: 'h23',
})
const stamp = seconds => clock.format(new Date(seconds * 1000)).replaceAll('/', '-')
const format = value => count.format(value)
const series = { pv: '浏览量', uv: '访客数', leads: '新增留言' }
const sections = { regions: '访问地域', sources: '访问来源', pages: '访问页面', devices: '设备分布', languages: '语言分布' }
const activeSeries = new Set(Object.keys(series))
const auth = byId('login-form')
const detail = byId('detail')
let signedIn = false
let generation = 0
let view = ''
let period = 7
let query = { search: '', pending: false, page: 1 }
let selected
let trend = []
let index = 0
let chartWidth = 0
let saving = false
const requests = new Map()
const editor = createContentEditor({api, byId, element, show, report, svg})

function element(tag, text, className) {
  const node = document.createElement(tag)
  if (className) node.className = className
  if (text != null) node.textContent = text
  return node
}
function show(id, visible) {
  byId(id).hidden = !visible
}
function report(id, message = '') {
  byId(id).textContent = message
  show(id, Boolean(message))
}
function cancel(name) {
  requests.get(name)?.abort()
  requests.delete(name)
}

// Invalidate every pending result when the account changes or the session expires.
function resetSession(message, configured = true) {
  generation++
  for (const name of requests.keys()) cancel(name)
  signedIn = false
  view = ''
  document.title = '官网管理 · 汇能智能'
  trend = []
  clearChart()
  selected = null
  detail.close()
  editor.clear()
  for (const id of ['rows', 'distribution', 'detail-body']) byId(id).replaceChildren()
  for (const id of ['pv','uv','leads','pending','total','updated','detail-status','list-status','position','overview-status']) byId(id).textContent = ''
  byId('search-form').reset()
  query = { search: '', pending: false, page: 1 }
  for (const id of ['overview','messages','content','logout','navigation','analytics','clear-search']) show(id, false)
  show('login', true)
  report('error')
  auth.reset()
  byId('key').disabled = byId('sign-in').disabled = !configured
  show('retry-session', !configured)
  show('sign-in', configured)
  report('login-status', message)
  if (configured) byId('key').focus()
}

async function api(name, path, payload) {
  cancel(name)
  const controller = new AbortController()
  requests.set(name, controller)
  const serial = generation
  const timer = setTimeout(() => controller.abort('timeout'), 20000)
  const file = payload instanceof Blob
  try {
    const response = await fetch('/api/admin/' + path, {
      mode: 'same-origin', credentials: 'same-origin', redirect: 'error', cache: 'no-store',
      signal: controller.signal,
      ...(payload === undefined ? {} : {
        method: 'POST', headers: { 'Content-Type':file ? payload.type : 'application/json', 'X-HN-Admin':'1' },
        body: file ? payload : JSON.stringify(payload),
      }),
    })
    const data = await response.json().catch(() => null)
    if (serial !== generation || requests.get(name) !== controller) return
    if (response.status === 401 && signedIn) {
      resetSession('登录已过期，请重新登录。')
      return
    }
    if (!response.ok || !data) {
      const error = new Error(typeof data?.error === 'string' ? data.error : '请求失败，请稍后重试。')
      error.fromServer = true
      error.status = response.status
      throw error
    }
    return data
  } catch (error) {
    if (serial !== generation || requests.get(name) !== controller) return
    if (error?.fromServer) throw error
    throw new Error(controller.signal.aborted ? '请求超时，请重试。' : '无法连接服务器，请重试。')
  } finally {
    clearTimeout(timer)
    if (requests.get(name) === controller) requests.delete(name)
  }
}

function enter() {
  signedIn = true
  auth.reset()
  show('login', false)
  show('navigation', true)
  show('logout', true)
  navigate('overview')
}
async function checkSession() {
  byId('retry-session').disabled = true
  try {
    const result = await api('auth','session')
    if (result?.authenticated) enter()
    else if (!result?.configured) resetSession('管理密钥尚未配置，请联系网站运维人员。', false)
    else resetSession('')
  } catch (error) {
    resetSession(error.message, false)
  } finally {
    byId('retry-session').disabled = false
  }
}
auth.addEventListener('submit', async event => {
  event.preventDefault()
  if (byId('sign-in').disabled) return
  byId('sign-in').disabled = true
  report('login-status','正在验证…')
  const key = byId('key').value
  byId('key').value = ''
  try {
    const result = await api('auth','login',{key})
    if (result?.authenticated) enter()
    else resetSession('登录失败，请检查管理密钥。')
  } catch (error) {
    resetSession(error.message)
  }
})
byId('retry-session').onclick = checkSession
byId('logout').onclick = async () => {
  if (!editor.allowLogout()) return
  byId('logout').disabled = true
  try {
    if (await api('logout','logout',{})) resetSession('')
  } catch (error) {
    report('error','退出失败，请重试。' + error.message)
  } finally {
    byId('logout').disabled = false
  }
}
window.addEventListener('pageshow', event => {
  if (event.persisted) {
    resetSession('正在检查登录状态…', false)
    checkSession()
  }
})

function navigate(next) {
  if (!signedIn) return
  view = next
  report('error')
  for (const id of ['overview','messages','content']) {
    show(id, id === view)
    const link = byId(id+'-link')
    if (id === view) link.setAttribute('aria-current','page')
    else link.removeAttribute('aria-current')
    cancel(id)
  }
  document.title = byId(view+'-heading').textContent + ' · 汇能智能官网管理'
  if (view === 'overview') loadOverview()
  else if (view === 'content') editor.open()
  else loadMessages()
}
byId('overview-link').onclick = () => navigate('overview')
byId('messages-link').onclick = () => navigate('messages')
byId('content-link').onclick = () => navigate('content')
byId('pending-link').onclick = () => {
  query = { search:'', pending:true, page:1 }
  byId('search').value = ''
  navigate('messages')
}
byId('period').onclick = event => {
  const days = Number(event.target.closest('[data-days]')?.dataset.days)
  if (!days || period === days) return
  period = days
  loadOverview()
}
byId('reload-overview').onclick = loadOverview
async function loadOverview() {
  report('error')
  report('overview-status','正在读取访问数据…')
  show('analytics',false)
  for (const button of byId('period').children) {
    button.setAttribute('aria-pressed',String(+button.dataset.days === period))
  }
  try {
    const data = await api('overview','dashboard?days='+period)
    if (!data || view !== 'overview' || data.days !== period) return
    for (const id of ['pv','uv','leads','pending']) byId(id).textContent = format(data[id])
    const distribution = byId('distribution')
    distribution.replaceChildren()
    for (const [key,label] of Object.entries(sections)) {
      const section = element('section',null,'panel ranking')
      const heading = element('div',null,'section-head')
      heading.append(element('h2',label),element('span','浏览量'))
      section.append(heading)
      const list = element('ol')
      if (!data[key].length) section.append(element('p','暂无数据','empty'))
      for (const item of data[key]) {
        const row = element('li')
        const title = element('span',item.name || '未知')
        title.title = title.textContent
        const bar = element('progress')
        bar.setAttribute('aria-hidden','true')
        bar.max = Math.max(1, data.pv)
        bar.value = item.count
        row.append(title,element('b',format(item.count)),bar)
        list.append(row)
      }
      section.append(list)
      distribution.append(section)
    }
    trend = data.trend
    index = Math.max(0,trend.length-1)
    byId('updated').textContent = '更新于 ' + stamp(Date.now()/1000) + '（北京时间）'
    report('overview-status')
    show('analytics',true)
    drawChart()
  } catch (error) {
    report('overview-status',error.message)
  }
}

// SVG coordinates use the plot's measured width, including on narrow screens.
const plot = byId('plot')
function clearChart() {
  plot.onpointermove = plot.onpointerdown = plot.onkeydown = null
  for (const attr of ['tabindex','role','aria-label','aria-valuemin','aria-valuemax','aria-valuenow','aria-valuetext']) {
    plot.removeAttribute(attr)
  }
  plot.replaceChildren()
  byId('reading').replaceChildren()
}
function svg(tag, attrs, text) {
  const node = document.createElementNS('http://www.w3.org/2000/svg',tag)
  for (const [key,value] of Object.entries(attrs)) node.setAttribute(key,String(value))
  if (text != null) node.textContent = text
  return node
}
function drawChart() {
  chartWidth = plot.clientWidth
  if (!chartWidth || !trend.length) {
    clearChart()
    plot.replaceChildren(element('p','本时段暂无访问记录','empty'))
    return
  }
  const keys = Object.keys(series).filter(key => activeSeries.has(key))
  const width = chartWidth
  const height = width < 540 ? 200 : 232
  const high = Math.max(1,...trend.flatMap(day=>keys.map(k=>day[k])))
  const unit = 10 ** Math.max(0,Math.floor(Math.log10(high/4)))
  const step = Math.ceil(high/4/unit)*unit
  const left = Math.max(32,format(step*4).length*8+10)
  const right = width-20
  const bottom = height-32
  const x = i => trend.length===1 ? (right+left)/2 : left+(right-left)*i/(trend.length-1)
  const y = n => bottom-(bottom-12)*n/(4*step)
  const chart = svg('svg',{width:'100%',height,viewBox:'0 0 '+width+' '+height, 'aria-hidden':'true'})
  plot.setAttribute('role','slider')
  plot.setAttribute('aria-label','按左右方向键查看每日访问量')
  plot.setAttribute('aria-valuemin','1')
  plot.setAttribute('aria-valuemax',String(trend.length))
  plot.tabIndex = 0
  for (let i=0;i<=4;i++) {
    const pos = y(i*step)
    chart.append(svg('line',{x1:left,y1:pos,x2:right,y2:pos,class:'gridline'}))
    chart.append(svg('text',{x:left-10,y:pos+4,'text-anchor':'end'},format(i*step)))
  }
  const labels = Math.min(trend.length,Math.max(2,Math.floor((right-left)/68)+1))
  for (let i=0;i<labels;i++) {
    const at = labels===1 ? 0 : Math.round(i*(trend.length-1)/(labels-1))
    chart.append(svg('text',{x:x(at),y:height-7,'text-anchor':'middle'},trend[at].day.slice(5).replace('-','/')))
  }
  for (const key of keys) {
    const line = trend.map((day,i)=>x(i)+','+y(day[key])).join(' ')
    chart.append(svg('polyline',{points:line,'data-key':key}))
    if (trend.length<=7) trend.forEach((day,i)=>{
      chart.append(svg('circle',{r:3,cx:x(i),cy:y(day[key]),'data-key':key}))
    })
  }
  const indicator = svg('g',{})
  chart.append(indicator)
  plot.replaceChildren(chart)
  function inspect(i) {
    index = Math.min(trend.length-1,Math.max(0,i))
    const day = trend[index]
    indicator.replaceChildren(svg('line',{x1:x(index),x2:x(index),y1:8,y2:bottom,class:'cursor'}))
    const reading = byId('reading')
    reading.replaceChildren(element('strong',day.day))
    for (const key of keys) {
      indicator.append(svg('circle',{cx:x(index),cy:y(day[key]),r:4,'data-key':key}))
      const label = element('span',series[key]+' '+format(day[key]))
      label.dataset.key = key
      reading.append(label)
    }
    plot.setAttribute('aria-valuenow',String(index+1))
    plot.setAttribute('aria-valuetext',[...reading.children].map(node=>node.textContent).join('，'))
  }
  plot.onpointermove = plot.onpointerdown = event => {
    const offset = event.clientX - plot.getBoundingClientRect().left
    inspect(Math.round((offset-left)/(right-left)*(trend.length-1)))
  }
  plot.onkeydown = event => {
    const positions = {ArrowLeft:index-1, ArrowRight:index+1, Home:0, End:trend.length-1}
    if (!Object.hasOwn(positions,event.key)) return
    event.preventDefault()
    inspect(positions[event.key])
  }
  inspect(index)
}
new ResizeObserver(()=>{
  if (view==='overview' && plot.clientWidth && plot.clientWidth!==chartWidth) drawChart()
}).observe(plot)
byId('legend').onclick = event => {
  const button = event.target.closest('button')
  if (!button) return
  const key = button.dataset.key
  if (activeSeries.has(key)) {
    if (activeSeries.size===1) return
    activeSeries.delete(key)
  } else activeSeries.add(key)
  button.setAttribute('aria-pressed',String(activeSeries.has(key)))
  drawChart()
}

const category = value => value==='software-demo' ? '申请软件演示' : value || '未分类'
function status(handled) {
  return element('span',handled ? '已处理' : '待处理',handled ? 'status handled' : 'status')
}
function messageRow(item) {
  const row = element('tr')
  row.append(element('td',stamp(item.created),'date'),element('td',item.name,'name'),
    element('td',item.company || '未填写','company'),element('td',category(item.category),'category'))
  const state = element('td',null,'state')
  state.append(status(item.handled))
  const action = element('td',null,'action')
  const open = element('button','查看详情')
  open.setAttribute('aria-label','查看详情，'+item.name)
  open.onclick = () => openDetail(item.id)
  action.append(open)
  row.append(state,action)
  return row
}

async function loadMessages() {
  report('error')
  report('list-status','正在读取留言…')
  show('table',false)
  show('pagination',false)
  byId('rows').replaceChildren()
  byId('total').textContent = ''
  show('clear-search',Boolean(query.search || byId('search').value))
  for (const button of byId('filters').children) {
    button.setAttribute('aria-pressed',String(button.dataset.pending===String(query.pending)))
  }
  try {
    const data = await api('messages','messages',query)
    if (!data || view!=='messages') return
    const pages = Math.max(1,Math.ceil(data.total/data.pageSize))
    if (data.page>pages) {
      query.page = pages
      return loadMessages()
    }
    query.page = data.page
    byId('total').textContent = '共 '+format(data.total)+' 条'
    if (!data.items.length) {
      report('list-status',query.search ? '没有符合搜索条件的留言。' : query.pending ? '暂无待处理留言。' : '暂无留言。')
      return
    }
    byId('rows').replaceChildren(...data.items.map(messageRow))
    byId('previous').disabled = data.page<=1
    byId('next').disabled = data.page>=pages
    byId('position').textContent = data.page+' / '+pages
    report('list-status')
    show('table',true)
    show('pagination',pages>1)
  } catch (error) {
    report('list-status',error.message)
  }
}

byId('search-form').onsubmit = event => {
  event.preventDefault()
  query.search = byId('search').value.trim()
  query.page = 1
  loadMessages()
}
byId('search').oninput = () => show('clear-search',Boolean(query.search || byId('search').value))
byId('clear-search').onclick = () => {
  byId('search').value = ''
  byId('search-form').requestSubmit()
  byId('search').focus()
}
byId('filters').onclick = event => {
  const button = event.target.closest('[data-pending]')
  if (!button) return
  query.pending = button.dataset.pending==='true'
  query.page = 1
  loadMessages()
}
byId('reload-messages').onclick = loadMessages
function turnPage(step) {
  query.page += step
  loadMessages()
  byId('messages-heading').scrollIntoView({block:'start'})
}
byId('previous').onclick = () => turnPage(-1)
byId('next').onclick = () => turnPage(1)

async function openDetail(id) {
  selected = null
  byId('detail-body').replaceChildren()
  report('detail-status','正在读取详情…')
  show('handle',false)
  detail.showModal()
  try {
    const item = await api('detail','message',{id})
    if (!item || !detail.open) return
    const entries = [
      ['姓名',item.name],['公司',item.company],['咨询类型',category(item.category)],
      ['电话或微信',item.phone],['电子邮箱',item.email],['收到时间',stamp(item.created)],['留言编号',item.id],
    ]
    const list = element('dl')
    for (const [key,value] of entries) list.append(element('dt',key),element('dd',value || '未填写'))
    const content = element('p',item.message || '未填写','message-text')
    byId('detail-body').append(status(item.handled),list,element('h3','留言内容'),content)
    selected = {id:item.id,handled:Boolean(item.handled)}
    byId('handle').textContent = item.handled ? '恢复待处理' : '标记为已处理'
    show('handle',true)
    report('detail-status')
  } catch (error) {
    report('detail-status',error.message)
  }
}
byId('close-detail').onclick = () => detail.close()
detail.oncancel = event => { if (saving) event.preventDefault() }
detail.onclose = () => {
  cancel('detail')
  byId('detail-body').replaceChildren()
  selected = null
}
byId('handle').onclick = async () => {
  if (!selected || saving) return
  saving = true
  byId('handle').disabled = byId('close-detail').disabled = true
  report('detail-status','正在保存…')
  try {
    const result = await api('handled','handled',{id:selected.id,handled:!selected.handled})
    if (result?.ok) {
      detail.close()
      await loadMessages()
    } else if (signedIn) {
      report('detail-status','未能更新留言状态，请重试。')
    }
  } catch (error) {
    report('detail-status',error.message)
  } finally {
    saving = false
    byId('handle').disabled = byId('close-detail').disabled = false
  }
}
checkSession()
