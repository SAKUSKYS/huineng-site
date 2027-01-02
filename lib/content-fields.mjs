// Only the locations declared here can be edited. Selectors and originals are
// controlled by the site, never by a draft. Each text target is a leaf node.
export const fields = []

function section(page, group, prefix) {
  const add = (type, key, label, selector, original, max) => {
    fields.push({ id: prefix + '-' + key, page, group, label, type, selector, original, ...(max ? { max } : {}) })
  }
  return {
    text: (key, label, selector, original, max = 160) => add('text', key, label, selector, original, max),
    image: (key, label, original, selector = 'img[src$="' + original.slice(1) + '"]') =>
      add('image', key, label, selector, original),
  }
}

const home = (group, key = 'home') => section('index.html', group, key)
const hero = home('首页首屏')
hero.text('title', '主标题', '#opening h1', '看见每一度电', 24)
hero.text('lead', '简介', '#opening .hero__lead', '配电、光伏与储能，从现场到云端，尽在一屏。', 100)
hero.image('cover', '输电线路背景', '/assets/story/ridge.webp')
hero.text('solar-title', '光伏标题', '#opening .verse:nth-child(2) h2', '从阳光到电量', 24)
hero.text('solar-lead', '光伏简介', '#opening .verse:nth-child(2) p', '查看每台逆变器的出力，沿着发电曲线找出异常时段。', 100)
hero.text('storage-title', '储能标题', '#opening .verse:nth-child(3) h2', '掌握充放电节奏', 24)
hero.text('storage-lead', '储能简介', '#opening .verse:nth-child(3) p', '对照电池余量、充放电功率与分时电价，安排用电计划。', 100)

const stage = home('三维看板', 'home-stage')
stage.text('title', '标题', '#software-demo .display-caption h2', '走进站内，看清每条回路', 40)
stage.image('distribution', '配电房三维看板', '/assets/img/screens/distribution.png')
stage.image('solar', '光伏电站监控', '/assets/img/screens/solar.png')
stage.image('storage', '储能电站监控', '/assets/img/screens/storage.png')

const workflows = home('平台功能', 'home-workflows')
workflows.text('title', '标题', '#workflow-title', '一屏管好每个站', 30)
for (const [key, name, intro] of [
  ['project', '项目总览', '从企业总览进入各个场站，查看装机规模、在线设备和当日告警。'],
  ['devices', '设备台账', '选中一台设备，核对开关状态、关键测点和三相电流，查看同类设备的负荷差异。'],
  ['history', '历史趋势', '沿时间轴查阅进线功率，按日、月或全年统计，把高峰负荷定位到具体时段。'],
  ['orders', '工单中心', '从告警追溯到工单，查看现场人员的处理记录、用时和复核结果。'],
  ['reports', '运行报表', '调阅归档的站级日报，核对用电、需量和告警记录，导出交接班需要的数据。'],
  ['editor', '组态工作台', '在画布上布置设备和线路，为图元绑定测点，预览一次接线图。'],
]) {
  workflows.text(key, name + '介绍', '#pane-' + key + ' p', intro, 100)
  workflows.image(key + '-image', name + '截图', '/assets/img/screens/' + key + '.webp')
}

const scenes = home('场景方案', 'home-scenes')
scenes.text('title', '标题', '#solutions h2', '按场景探索方案', 30)
const dashboards = [
  ['power', '配电', 'display'], ['pv', '光伏', 'solar-monitor'],
  ['park', '园区', 'park'], ['storage', '储能', 'storage-monitor'],
]
for (const [key, name, file] of dashboards) {
  scenes.image(key + '-screen', name + '大屏', '/assets/img/screens/' + file + '.png')
}
scenes.image('power-back', '配电背景', '/assets/tour/station.webp')
scenes.image('solar-back', '光伏背景', '/assets/story/solar.webp', '#scene-pv .on-site__back')
scenes.image('park-back', '园区背景', '/assets/img/company-linework.png')
scenes.image('storage-back', '储能背景', '/assets/story/storage.webp')
for (const [key, subtitle, title, intro] of [
  ['power', '查看回路负荷与开关状态', '从总进线到\n每条回路。', '在一次接线图上核对开关位置，对照三相电流和回路负荷，找到异常用电的设备。'],
  ['pv', '跟踪出力与发电收益', '日出之后，\n发了多少电？', '把直流输入和并网功率放在同一条时间轴上。沿着曲线找到出力变化，再对比每台逆变器的发电量。'],
  ['park', '对比楼栋能耗与用电成本', '哪条支路，\n用电最多？', '从园区三维全景进入生产车间或配电房，依次查看动力、照明和空调负荷，核对各支路的用电占比。'],
  ['storage', '监测电池余量与温度', '何时充电，\n何时放电？', '沿功率曲线回看充放电时段，核对电池余量、单体电压和温差，掌握电池组的运行状态。'],
]) {
  const name = dashboards.find(entry => entry[0] === key)[1]
  scenes.text(key + '-short', name + '摘要', '#solutions a[href="#scene-' + key + '"] p', subtitle, 40)
  scenes.text(key + '-title', name + '标题', '#title-' + key, title, 32)
  scenes.text(key + '-intro', name + '介绍', '#scene-' + key + ' .on-site__body p', intro, 120)
}

const products = home('四条产品线', 'home-products')
products.text('title', '标题前段', '#products .product-section-title span:first-child', '四条产品线，', 20)
products.text('subtitle', '标题后段', '#products .product-section-title span:last-child', '连接现场与平台', 24)
products.image('gateway', '网关正面', '/assets/img/gateway-front.webp')
products.image('rack', '机架工控一体机 · HN-GK9800', '/assets/img/catalog/rack-pc.svg')
for (const [i, [title, intro]] of [
  ['电气监控后台系统', '查看实时测点、一次接线图和告警记录，回溯每次操作。'],
  ['智能电力数据采集网关', '接入不同厂商的仪表和保护设备，断网缓存，恢复后补传。'],
  ['机架工控一体机', 'HN-GK6800（2U）和 HN-GK9800（4U）均可在站内运行监控后台，集中处理现场数据。'],
  ['监控大屏', '值班人员可以同时查看重点回路、负荷曲线和实时告警。'],
].entries()) {
  const selector = '#products .product-stack details:nth-of-type(' + (i+1) + ') '
  products.text('title-' + i, title + '名称', selector + 'h3', title, 32)
  products.text('intro-' + i, title + '介绍', selector + 'p', intro, 90)
}

const powerPath = home('读数与告警动画', 'home-path')
for (const [i, [name, title, intro]] of [
  ['现场采集', '从一块电表开始', '配电房里，进线功率升到 86.4 kW。电表记录下这次变化。'],
  ['网关上报', '网关汇集读数', '网关把功率、回路编号和采集时间一起传给平台。网络中断时先保存，恢复后再补传。'],
  ['平台分析', '定位越限时刻', '平台把读数连成负荷曲线。功率越过设定的 80 kW，曲线上标出告警发生的时刻。'],
  ['移动告警', '告警到达手机', '值班人员在手机上看到 1 号进线的告警，打开同一条功率曲线，核对异常前后的负荷。'],
].entries()) {
  const selector = '#power-path .path-scenes > div:nth-child(' + (i+1) + ') '
  powerPath.text('title-' + i, name + '标题', selector + 'h2', title, 20)
  powerPath.text('text-' + i, name + '说明', selector + 'p', intro, 80)
}

const mobile = home('移动巡检', 'home-mobile')
mobile.text('title', '主标题', '#mobile-app-title', '现场巡检，随手查', 24)
mobile.text('intro', '介绍', '#mobile-app .hand-copy p', '打开手机，查看进线功率和各支路负荷。遇到异常，调出设备测点和告警记录。', 100)
mobile.image('screen', '手机截图及局部特写', '/assets/img/android-preview.png')

function pairs(group, selector, first, data, max = 160) {
  for (const [i, [title, intro]] of data.entries()) {
    const n = i + 1
    const target = selector + ':nth-of-type(' + n + ') > '
    group.text('title-' + n, '第 ' + n + ' 项标题', target + first, title, 48)
    group.text('text-' + n, '第 ' + n + ' 项介绍', target + 'p', intro, max)
  }
}

const cases = home('项目现场', 'home-cases')
cases.text('title', '标题', '#cases h2', '项目现场', 30)
cases.image('photo', '背景图', '/assets/story/solar.webp', '#cases .depth-photo img')
pairs(cases, '#cases .case__body', 'h3', [
  ['某汽车零部件厂区配电监控后台', '整合 6 个配电房、212 台设备，统一到一套后台；告警由人工巡检发现改为自动推送，年度非计划停电次数明显下降。'],
  ['某产业园区能耗计量与结算平台', '覆盖 38 栋厂房的分户计量，自动生成租户账单与公共能耗分摊方案，抄表与对账工时从每月 5 人天降至近乎为零。'],
  ['某分布式光伏集群集中监控', '17 个屋顶电站集中接入，组串级离散率分析帮助运维定位遮挡与故障组串，平均故障发现时间从数天缩短到小时级。'],
])
const services = home('项目服务', 'home-services')
services.text('title', '标题', '#services-title', '项目服务', 24)
pairs(services, '#services .delivery-steps .flow__step', 'h4', [
  ['现场勘查与方案设计', '核对一次接线、现有仪表与通信接口，整理测点表和网络拓扑图，明确设备选型与验收标准。'],
  ['定制开发与交付', '按现场规约接入设备，把值班流程做进监控画面。先用原型确认操作步骤，再对接已有业务系统。'],
  ['联调投运与验收', '从仪表到网关，再到监控画面，逐点比对读数、开关状态和告警记录，交付可追溯的验收资料。'],
  ['运维托管', '远程值守时结合告警和历史曲线定位异常，按月汇总运行情况，跟进故障处理与版本升级。'],
  ['老旧系统改造', '保留可用的仪表和线路，分区接入新系统。新旧系统并行核对数据，再按现场停电窗口分段切换。'],
], 120)
const company = home('公司介绍与联系', 'home-company')
company.text('name', '标题', '#about .profile h2', '汇能智能', 24)
company.text('intro', '公司介绍', '#about .profile p:first-of-type', '我们在温州，电气工程师和软件工程师一起为配电房、园区和新能源电站开发监控系统。')
company.text('work', '服务方式', '#about .profile p:last-of-type', '从一张现场接线图开始，逐项核对设备、通信协议和告警规则，直到值班人员能独立操作。')
company.text('title', '联系标题', '#proposal h2', '聊聊你的项目', 40)
company.text('cta', '联系说明', '#proposal .cta-band p', '告诉我们现场有哪些设备、想看哪些数据。', 100)

function banner(page, first, last, intro) {
  const top = section(page + '.html', '页首介绍', page)
  top.text('title', '标题前段', '.page-hero h1 span', first, 24)
  top.text('subtitle', '标题后段', '.page-hero h1 em', last, 24)
  if (intro) top.text('intro', '简介', '.product-hero__content > p', intro, 180)
  return top
}

const catalog = banner('products', '四条产品线，', '一套数据底座')
catalog.image('meter', '电力仪表', '/assets/img/meter-front.webp')
catalog.image('gateway', '网关', '/assets/img/gateway-front.webp')
catalog.image('display', '配电大屏', '/assets/img/screens/display.png')
catalog.text('matrix', '产品矩阵介绍', '#matrix .sec-head p', '三族共 18 个品类。软件由我们自主研发，服务涵盖现场勘查、交付和运维，硬件按项目选型集成。三者共用一套点位模型。')
catalog.text('consult', '选型建议', '#consult .cta-band p', '提供设备清单、一次系统图或既有后台截图，我们会给出产品组合建议与预算区间。')
catalog.image('solar', '光伏大屏', '/assets/img/screens/solar-monitor.png')
catalog.image('storage', '储能大屏', '/assets/img/screens/storage-monitor.png')
catalog.image('rack', '机架工控一体机 · HN-GK9800', '/assets/img/catalog/rack-pc.svg')

banner('solutions', '按场景裁剪功能，', '按现场决定架构', '从现场设备和运维任务出发，分别介绍配电房、光伏电站、园区与储能电站的接入方式、监测内容和日常应用。')
const solutions = section('solutions.html', '场景说明', 'solutions-scene')
const descriptions = [
  '把配电房从“定期巡检”变成“持续在线”。保护装置、多功能表、温湿度、水浸、门禁与视频统一接入，值班人员在一张一次系统图上完成状态确认、告警处理与远程复归。',
  '当电站发电量下降时，先对比各站的发电趋势，再逐级查看方阵、逆变器和组串。结合告警时间与历史曲线，确定优先巡检的设备。',
  '产业园与商业综合体的能源账，往往乱在“分摊”上。我们打通分户电表、水表、空调与充电桩，配合租户结构建立结算模型，公共能耗按约定规则自动分摊。',
  '值班人员可从全站功率曲线查看每个时段的充放电情况。出现偏差时，结合变流器状态、电池簇数据与告警记录，定位相关设备。',
]
for (const [i, [key, name, file]] of dashboards.entries()) {
  solutions.text(key, name + '介绍', '#' + key + ' .solcase__body > p', descriptions[i], 220)
  solutions.image(key + '-screen', name + '大屏', '/assets/img/screens/' + file + '.png')
}
const process = section('solutions.html', '项目实施', 'solutions-work')
process.text('title', '标题', '#process .sec-head h2', '从勘查到交接，你都能看到进度', 40)
process.text('intro', '实施说明', '#process .sec-head p', '每个阶段都有明确产出物，避免项目推进到一半才发现理解偏差。')
pairs(process, '#process .work-flow .flow__step', 'h4', [
  ['现场勘查', '核对设备铭牌、通信接口与网络条件，形成设备台账与点位清单。'],
  ['方案与原型', '输出技术方案书、画面原型与点位表，确认后再进入开发。'],
  ['开发与联调', '真实设备逐点比对，遥测精度、遥信变位、遥控回路全部验证。'],
  ['培训与交接', '培训值班与运维人员，交付整体软件、文档与备份策略，进入质保期。'],
])
process.text('consult', '联系标题', '#consult h2', '你的场景可能不完全在这四类里', 48)
process.text('cta', '联系说明', '#consult .cta-band p', '把现场的接线方式、设备品牌和值班流程讲清楚，我们会先判断属于哪类问题，再决定要不要做定制。')

const about = banner('about', '把电气与软件放在', '同一张桌子上讨论', '我们扎根温州，专做电气监控后台。电气工程师与软件工程师一起核对现场接线、通信规约和运行流程，让方案在评审时就能验证。')
about.text('profile', '公司简介', '#profile .about__body > p', '汇能智能（温州）有限公司立足温州，专注电气监控后台开发，为制造企业、园区和新能源电站提供数据采集、系统集成与能源管理服务。', 260)
about.image('photo', '公司图片', '/assets/img/company-linework.png')
const milestones = section('about.html', '发展历程', 'about-milestones')
milestones.text('title', '标题', '#milestones-title', '一步一个现场走过来', 40)
milestones.text('lead', '简介', '#milestones .sec-head p', '从配电房监控起步，逐步把现场积累用到工厂、园区和新能源场景。')
for (const [i, [title, description]] of [
  ['从单个配电房监控做起', '从为本地制造企业搭建配电房监控后台起步，建立规约采集、一次系统图组态与告警推送能力。'],
  ['形成后台 + 网关的产品组合', '存量改造中，数据通道成为瓶颈。边缘采集网关解决了多品牌设备接入与断网续传问题。'],
  ['进入能源管理与园区结算', '把配电监控积累延伸到分项计量、需量管理与分户结算，服务工厂与园区。'],
  ['面向新能源与多站集中监管', '将监控能力扩展到分布式光伏与工商业储能，支持多站点集中监视与收益分析。'],
].entries()) {
  const n = i + 1
  milestones.text('title-' + n, '第 ' + n + ' 项标题', '#milestone-title-' + n, title, 44)
  milestones.text('intro-' + n, '第 ' + n + ' 项介绍', '#milestone-description-' + n, description, 120)
  milestones.image('art-' + n, '第 ' + n + ' 项配图', '/assets/img/milestone-art/' + n + '.svg')
}
const values = section('about.html', '工作原则与联系', 'about-values')
values.text('title', '标题', '#principles-title', '六条我们不愿妥协的原则', 48)
values.text('intro', '说明', '#principles .sec-head p', '技术选型可以商量，这几件事不商量。')
for (const [i, content] of [
  '遥测精度、遥信变位、时标一致性是后台的底座。联调阶段逐点比对，宁可多花两天，也不把偏差留到运行期。',
  '每一条告警都要说清触发条件与关联测点，避免“狼来了”式的告警疲劳，让值班人员愿意相信屏幕上的提示。',
  '遥控、定值修改、权限变更全部留痕，谁在什么时间做了什么，事后能查得到，这是电力系统的基本要求。',
  '数据属于业主。我们提供标准接口与数据字典，支持向外监控中心等场景转发的需求。',
  '该用一块表解决的，不上整套平台；能在既有硬件上改造的，不鼓动全部更换。方案按需要给，不按预算给。',
  '系统上线只是开始。版本升级、点位调整、故障定位，我们在系统寿命周期内持续响应。',
].entries()) {
  values.text('copy-' + i, '第 ' + (i+1) + ' 条说明', '.value-grid .value:nth-child(' + (i+1) + ') p', content)
}
values.text('consult', '联系标题', '#consult h2', '想更具体地了解我们做过什么？', 48)
values.text('cta', '联系说明', '#consult .cta-band p', '可以约一次线上沟通，我们按你的场景讲讲同类项目的实施方式与可能遇到的问题。')

const contact = banner('contact', '把现场问题说清楚，', '方案就成型一半', '想改造配电房监控，或是了解产线能耗？留下需求，我们会结合现场情况与您沟通方案和报价。')
contact.text('note', '留言提示', '.contact__intro', '请留下称呼和电话或微信号，方便我们联系您。', 100)
const faq = section('contact.html', '常见问题', 'contact-faq')
faq.text('intro', '说明', '#contact-faq .sec-head p', '这些问题几乎每次沟通都会被问到，先放在这里。')
for (const [i, [label, reply]] of [
  ['一套电气监控后台大概需要多长时间？', '单配电房的标准化监控后台通常 4–6 周；含多站集中监视、定制报表或第三方对接的项目 8–12 周。实际周期取决于点位数量、规约复杂度和现场网络条件，签约前会给到带节点的实施计划。'],
  ['现场已有老系统，能不能只换后台不换设备？', '多数情况可以。只要设备通信接口可用（RS-485、以太网或光纤），我们通过规约对接把数据接进新后台，并设置并行运行期逐点比对，确认一致后再切换，避免出现监控盲区。'],
  ['不同品牌的设备能接进同一套系统吗？', '能。Modbus、DL/T 645、IEC 104、IEC 61850、OPC UA 等主流规约都在支持范围内；遇到厂家私有协议，我们做报文分析后开发解析模块，然后统一映射到同一套点位模型。'],
  ['上线之后出了问题怎么处理？', '常规问题 4 小时内远程响应，紧急故障 1 小时内介入；温州本地项目可安排现场支援。'],
].entries()) {
  faq.text('answer-' + i, label, '#faq-' + (i+1) + ' .faq__a p', reply, 300)
}

const app = section('download.html', '移动客户端', 'download')
app.text('title', '标题', '#app-name', '汇能智能移动端', 36)
app.text('intro', '简介', '.app-download .description', '随时查看站点运行情况、测点读数与告警记录。')
app.image('photo', '客户端界面', '/assets/img/android-preview.png')
app.text('first', '首次使用', '.app-guide div:nth-child(2) dd', '扫码、选择服务器或输入站点地址，核对域名后连接。', 100)
app.text('login', '日常登录', '.app-guide div:nth-child(3) dd', '应用会记住站点，使用单位分配的账号登录即可。', 100)
app.text('switch', '更换站点', '.app-guide div:nth-child(4) dd', '在「我的」中选择「切换站点」。内网站点需要连接所在网络。', 100)

const tour = section('tour.html', '数字园区', 'tour')
tour.text('title', '标题强调部分', '#journey .hero h1 em', '每一度电。', 18)
tour.text('intro', '园区介绍', '#journey .hero .copy p', '配电、光伏与储能，汇聚于一座数字园区。', 64)
