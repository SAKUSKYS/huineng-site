import { DatabaseSync } from 'node:sqlite'
import { createHash } from 'node:crypto'

const pages = { index:'首页', products:'产品中心', solutions:'解决方案', about:'关于汇能',
  contact:'联系我们', download:'应用下载', tour:'数字园区', detail:'产品详情' }
const languages = { 'zh-CN':'简体中文', en:'英语', ja:'日语' }
const devices = { desktop:'电脑', mobile:'手机', tablet:'平板' }
const dayMs = 86400000
const localDate = time => new Date(time + 8 * 3600000).toISOString().slice(0,10)
const countries = new Intl.DisplayNames('zh-CN', {type:'region'})
const province = { Zhejiang:'浙江', Jiangsu:'江苏', Shanghai:'上海', Guangdong:'广东', Beijing:'北京',
  Jiangxi:'江西', Fujian:'福建', Anhui:'安徽', Shandong:'山东', Sichuan:'四川', Hubei:'湖北', Henan:'河南',
  Hunan:'湖南', Hebei:'河北', Tianjin:'天津', Chongqing:'重庆', Shaanxi:'陕西', Shanxi:'山西', Yunnan:'云南',
  Liaoning:'辽宁', Jilin:'吉林', Guangxi:'广西', Guizhou:'贵州', Gansu:'甘肃', Hainan:'海南', Qinghai:'青海',
  Ningxia:'宁夏', Heilongjiang:'黑龙江', Xinjiang:'新疆', 'Inner Mongolia':'内蒙古', Tibet:'西藏',
  Wenzhou:'温州', Hangzhou:'杭州', Yueqing:'乐清', Shenzhen:'深圳', Ningbo:'宁波', Guangzhou:'广州', Suzhou:'苏州' }
function region(headers) {
  const code = headers['cf-ipcountry']
  if (!/^[A-Z]{2}$/.test(code) || code === 'XX') return '未知'
  const parts = [countries.of(code)]
  for (const field of ['cf-region','cf-ipcity']) {
    const value = Buffer.from(headers[field] || '', 'latin1').toString('utf8').trim()
    if (/^[\p{L} .'-]{1,48}$/u.test(value)) parts.push(Object.hasOwn(province,value) ? province[value] : value)
  }
  return [...new Set(parts)].join(' · ')
}
function sourceName(site) {
  if (site === 'internal') return '站内跳转'
  if (typeof site !== 'string' || !/^(?:[\w-]+\.)+[a-z]{2,24}$/i.test(site) || site.length > 100) return '直接访问'
  return site.toLowerCase()
}
export function openTraffic(path, inbox) {
  const db = new DatabaseSync(path, {timeout:1500})
  db.exec('CREATE TABLE IF NOT EXISTS traffic (' +
    'day TEXT, visitor TEXT, page TEXT, region TEXT, source TEXT, device TEXT, language TEXT, views INTEGER NOT NULL,' +
    'PRIMARY KEY(day,visitor,page,region,source,device,language)) WITHOUT ROWID')
  const count = db.prepare('INSERT INTO traffic VALUES(?,?,?,?,?,?,?,1) ON CONFLICT DO UPDATE SET views=views+1')
  const windowTotal = db.prepare('SELECT coalesce(sum(views),0) AS pv, count(DISTINCT visitor) AS uv FROM traffic WHERE day>=?')
  const daily = db.prepare('SELECT day,sum(views) AS pv,count(DISTINCT visitor) AS uv FROM traffic WHERE day>=? GROUP BY day')
  const distributions = Object.entries({pages:'page',regions:'region',sources:'source',devices:'device',languages:'language'})
    .map(([name,column]) => [name,db.prepare('SELECT '+column+' AS name,sum(views) AS count FROM traffic WHERE day>=? GROUP BY '+column+' ORDER BY count DESC,name LIMIT 30')])
  let lastCleanup = ''
  return {
    record(data, headers, time=Date.now()) {
      if (!data || typeof data.page !== 'string' || !Object.hasOwn(pages,data.page) ||
        typeof data.lang !== 'string' || typeof data.device !== 'string' ||
        !Object.hasOwn(languages,data.lang) || !Object.hasOwn(devices,data.device) ||
        typeof data.visitor !== 'string' || !/^[a-f0-9]{32}$/.test(data.visitor)) return false
      if (headers.dnt === '1' || headers['sec-gpc'] === '1' || /bot\b|crawler|spider|preview/i.test(headers['user-agent'] || '')) return true
      const day = localDate(time)
      if (lastCleanup !== day) {
        db.prepare('DELETE FROM traffic WHERE day<?').run(localDate(time - 89 * dayMs))
        lastCleanup = day
      }
      // Only browser-generated random identifiers are counted. No IP, full URL or form fields.
      const visitor = createHash('sha256').update(data.visitor).digest('hex').slice(0,32)
      count.run(day,visitor,pages[data.page],region(headers),sourceName(data.source),devices[data.device],languages[data.lang])
      return true
    },
    dashboard(days, time=Date.now()) {
      if (![1,7,30,90].includes(days)) throw Error('Invalid range')
      const trend = Array.from({length:days},(_,i)=>({day:localDate(time - (days-i-1)*dayMs),pv:0,uv:0,leads:0}))
      const first = trend[0].day
      const series = new Map(trend.map(row=>[row.day,row]))
      for (const row of daily.all(first)) Object.assign(series.get(row.day) || {},row)
      const info = inbox.summary(Date.parse(first+'T00:00:00+08:00') / 1000)
      for (const row of info.daily) if (series.has(row.day)) series.get(row.day).leads = row.leads
      return {days,...windowTotal.get(first),pending:info.pending,leads:trend.reduce((sum,x)=>sum+x.leads,0),
        trend,...Object.fromEntries(distributions.map(([key,statement])=>[key,statement.all(first)]))}
    },
    close(){ db.close() },
  }
}
