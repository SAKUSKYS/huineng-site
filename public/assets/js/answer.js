/* Local Q&A over the public site. No questions are sent to the inquiry form. */
(function () {
  'use strict';
  const db = window.HNKnowledge;
  const keys = Object.keys(db);
  const products = keys.filter(k => db[k].related);
  const pcs = ['rack-pc','desktop-pc'];
  const scenes = Object.fromEntries(keys.filter(k=>k.startsWith('solution-')).map(k=>[k.slice(9),db[k].product]));
  const routes = {
    'rack-pc': /机架式?(?:工控(?:一体机|主机|机)|一体机)|工控一体机|(?:^|[^a-z0-9])[24]u(?![a-z])/,
    'desktop-pc': /(?:台式|桌面式?)工控(?:主机|机)/,
    gateway: /网关|采集器|通讯管理机|通信管理机|数采设备|边缘采集/,
    system: /系统总成|总成|屏柜|整柜|柜体|柜子|单柜|一柜|整套交付|成套交付|监控柜|后台总成/,
    'protocol-converter': /规约转换装置|规约转换器|转换设备/,
    'vertical-encryption': /纵向加密|纵向通信|加密装置/,
    switch: /交换机|站内组网|tplink|tlsg1024/,
    cloud: /运维云|云平台|云端值守|云值守/,
    configuration: /组态设计器|组态工具|组态软件|画面设计器/,
    operations: /运维托管|托管服务|托管运维|年度运维|运维服务包|托管等级/,
    survey: /现场勘[查察]|勘[察查]服务|勘[察查]与方案/,
    commissioning: /联调投运|投运验收|联调验收|验收服务|加急联调/,
    retrofit: /旧系统|老旧|老系统|存量改造|老后台|旧后台|老设备|旧设备|保留.*设备|改造服务/,
    custom: /定制开发|开发服务|定制服务|定制模块|定制项目|软件定制|系统定制|业务模块/,
    park: /园区|分户|租户|物业|公共能耗|公共用电|分摊|换租|退租|水表|充电桩|对账|光储充|商业综合体/,
    storage: /储能|电池簇|变流器|充放电|荷电状态|soc|pcs|bms|^ems(是|的|有|能|$)/,
    pv: /光伏|太阳能|逆变器|组串|方阵|汇流箱|发电量|并网功率|^pv(是|的|有|能|$)/,
    scada: /scada|监控后台|电气后台|监控软件|监控平台|后台系统|后台软件|^后台|上位机软件/,
    'screen-overview': /一屏总览|监控大屏/
  };
  const followups = {
    gateway: ['网关能接多少台设备？','断网后数据会丢吗？','网关支持哪些协议？'],
    scada: ['告警怎么分级和推送？','单站能接多少测点？','支持哪些通信规约？'],
    system: ['屏柜尺寸是多少？','一柜能接多少台设备？','总成交付周期多长？'],
    pv: ['光伏发电量下降怎么排查？','组串异常怎么发现？','有光伏案例吗？'],
    storage: ['储能能看哪些电池数据？','充放电计划如何核对？','储能告警怎么回看？'],
    park: ['园区电费怎么分摊？','换租后还能查旧账单吗？','有园区案例吗？'],
    retrofit: ['改造要停电多久？','不同品牌能接入吗？','项目怎么交付？'],
    custom: ['定制开发周期多长？','定制开发怎么收费？','定制项目交付什么？'],
    cloud: ['运维云怎么收费？','云平台如何推送告警？','运维托管有哪些等级？'],
    matrix: ['有哪些软件？','有哪些硬件？','提供哪些服务？'],
    profile: ['团队有哪些人？','有什么项目案例？','怎么联系汇能？'],
    contact: ['如何申请软件演示？','报价要准备什么资料？','售后多久响应？'],
    cases: ['介绍一下配电案例','园区案例效果如何？','有光伏案例吗？'],
    scenes: ['配电房如何无人值守？','有哪些光伏方案？','园区如何管理用电？']
  };
  const clean = s => String(s ?? '').normalize('NFKC').toLowerCase().replace(/[^a-z0-9\u3400-\u9fff]/g,'');
  const normalize = s => clean(s).replace(/通讯/g,'通信').replace(/协议/g,'规约').replace(/报警|警报/g,'告警')
    .replace(/啥/g,'什么').replace(/咋样|咋/g,'怎么').replace(/咱们/g,'你们').replace(/企微/g,'企业微信').replace(/掉线|断线|没网|网络中断|网络断了|网络不稳定/g,'断网')
    .replace(/接口文档api|对接api/g,'api').replace(/点位数量|点位数|点数/g,'测点').replace(/分担|公摊/g,'分摊')
    .replace(/iec60870510([14])/g,'iec10$1').replace(/dlt645/g,'645').replace(/历史数据/g,'历史库');
  const withModel = (key,name) => db[key].model?.startsWith('HN-') && !name.includes(db[key].model) ? name+'（'+db[key].model+'）' : name;
  const heading = key => withModel(key,db[key].code && !db[key].title.includes(db[key].code) ? db[key].code+' '+db[key].title : db[key].title);
  const row = ([k,v]=['','']) => (k ? k+'：' : '')+v;
  const lines = rows => rows.map(row).join('\n');
  const names = rows => rows.map(r=>r[0]).join('、');
  const members = family => products.filter(k=>db[k].family === family);
  const list = family => members(family).map(k=>family==='sw'?db[k].name+' '+db[k].model:withModel(k,db[k].name)).join('、');
  const phone = db.contact.features[0][1];
  // Match a complete model before its shorter series code.
  const codes = products.flatMap(k=>[...new Set([...(db[k].model || '').split(/\s*\/\s*/),db[k].code])]
    .filter(code=>/^HN-/i.test(code)).map(code=>[k,clean(code)]));

  const productNames = products.flatMap(key=>[db[key].title,db[key].name]
    .filter(Boolean).map(label=>[key,normalize(label).replace(/^hn[a-z]+/,'')]))
    .filter(([,name])=>name).sort((a,b)=>b[1].length-a[1].length);
  const families = ['sw','sv','hw'];
  const catalog = () => db.matrix.lead+'\n'+families.map(f=>db[f].title+'：'+list(f)+'。').join('\n');

  // Index at paragraph or table-row granularity. Rare adjacent characters
  // distinguish related concepts, e.g. 点表映射, 点表配置 and 点表核算.
  const rows = [];
  const freqs = new Map();
  function terms(s) {
    const arr = s.match(/[a-z]+[0-9]*|[0-9]{2,}/g) || [];
    for (let i=0;i+1<s.length;i++) if (/[\u3400-\u9fff]/.test(s[i])) arr.push(s.slice(i,i+2));
    return [...new Set(arr)];
  }
  for (const key of keys) {
    const d = db[key];
    if (key==='screens') continue;
    const entries = [...d.specs,...d.features,...(d.context||[]),['',d.lead],['',d.summary]];
    for (const [label,value] of entries) {
      if (!value) continue;
      const text = normalize(label+value);
      rows.push({key,label,value,text,name:normalize(label)});
      for (const t of terms(text)) freqs.set(t,(freqs.get(t)||0)+1);
    }
  }
  function search(words, only) {
    const chunks = terms(words).filter(t=>t.length>1);
    if (!chunks.length) return null;
    let best = null, high = 0;
    for (const r of rows) {
      if (only && !only.includes(r.key)) continue;
      let score = 0, hits = 0;
      for (const t of chunks) {
        if (!r.text.includes(t)) continue;
        hits++;
        score += (r.name.includes(t)?1.8:1)*Math.log(1+rows.length/(freqs.get(t)||1));
      }
      if (!hits) continue;
      // A stray bigram such as “明天” is insufficient evidence for a result.
      if (!r.text.includes(words) && !(r.name.length>=3 && words.includes(r.name)) &&
          (hits < (only ? 1 : 2) || hits/chunks.length < (only ? 0.34 : 0.5))) continue;
      if (r.text.includes(words)) score += 8;
      if (r.name && words.includes(r.name)) score += 10;
      if (r.name===words) score += 12;
      score /= (1+r.text.length/200);
      if (score>high) { high=score; best=r; }
    }
    return best;
  }

  function ask(question, previous) {
    const raw = String(question ?? '').slice(0,600);
    const q = normalize(raw);
    const prev = previous && keys.includes(previous.key) ? previous.key : '';
    const explicit = [...new Set(codes.filter(([,code])=>q.includes(code)).map(([k])=>k))];
    const aliases = Object.keys(routes).filter(k=>routes[k].test(q));
    const named = productNames.find(([,name])=>q.includes(name));
    const topic = explicit[0] || named?.[0] || aliases[0] || '';
    const power = /配电|变电所|变电站|无人值守|四遥|水浸|视频抓拍|环境监测|开关变位|温湿度|门禁|环境量|风机|除湿|配电室/.test(q);
    const context = topic || (power?'scada':prev);
    const more = /^(那|那么|它|这个|这款|他们|详细|再|还|有|它的|请问|具体|可以|能否|怎么|支持)|呢$/.test(q);
    const follow = more || q.length<13 || /它|这台|该设备|这款|这个产品|上一款|该产品/.test(q);
    const focus = topic || (power?'scada':products.includes(prev) && follow?prev:'');
    // Explicit product references and short follow-ups constrain parameter lookup.
    const bound = topic || (!power && follow && products.includes(prev) ? prev : '');
    const yes = re => re.test(q);
    function reply(key,text,also=[],suggestions=null,found=true) {
      const added = new Set();
      const links = [];
      for (const id of [key,...also]) {
        const d=db[id];
        if (!d || added.has(d.href)) continue;
        added.add(d.href);
        links.push({title:d.title.replace(/^HN-\w+\s*/,'').replace('智能电力数据采集网关','采集网关').replace('智能电气监控系统总成','系统总成'),href:d.href});
      }
      const defaults = ['有哪些产品？','有哪些解决方案？','怎么联系你们？'];
      const next = suggestions || followups[db[key]?.product || key] || (db[key]?.related ? ['它有哪些参数？','它的功能有哪些？','如何咨询报价？'] : defaults);
      return {text,links,suggestions:next.filter(s=>normalize(s)!==q).slice(0,3),context:{key:db[key]?.product||key},found};
    }
    const unknown = (key='') => reply(key || 'matrix',(products.includes(key)?heading(key)+'\n':'')+'官网没有列出这项信息。可以换一个产品名、型号或功能来问，也可以拨打 '+phone+' 向业务人员确认。',['contact'],['有哪些产品？','售后多久响应？','怎么联系你们？'],false);
    const fact = (key,pattern,section='features',extra=[]) => {
      const matches = db[key][section].filter(([name])=>pattern.test(name));
      if (!matches.length) return unknown(key);
      return reply(key,(db[key].related ? heading(key)+'\n':'')+lines(matches),extra);
    };
    const spec = (key,pattern,extra) => fact(key,pattern,'specs',extra);
    const fa = (i,also=[])=>reply('faq',db.faq.features[i][1],also);
    const details = key => reply(key,heading(key)+'\n'+db[key].lead+(db[key].summary?'\n'+db[key].summary:''),db[key].related?.slice(0,1)||[]);
    const compare = ids => reply(ids[0],ids.slice(0,3).map(k=>heading(k)+'\n'+(db[k].summary||db[k].lead)).join('\n'),ids.slice(1,3));
    if (!q || yes(/^(你好呀?|您好|哈喽|嗨|hi|hello|在吗|有人吗|你是谁|你是干嘛的|你的名字(叫什么|是什么|是啥)|你有什么用|你叫(什么|啥)(名字)?|小汇|小汇你好|你好小汇|你能干什么|你能帮我做什么|你能做什么|你会做什么|能问什么|帮助|客服|人工智能|你会什么)$/)) {
      return reply('matrix','你好，我是小汇！我可以帮你查汇能官网里的产品参数、现场方案、项目案例和联系方式。也可以直接告诉我设备型号或现场需求。',['scenes']);
    }
    if (yes(/^(好[的吧]?|谢谢你?|多谢|感谢|知道了|明白了|再见)$/)) return reply(prev || 'profile','不客气。需要时可以继续问我产品参数或现场方案。');
    if (yes(/天气|明天.*(电影|吃什么)|电影票|写代码|写个程序|做菜|红烧肉|炒股|新闻|双色球|股票|股价|写[诗歌]|笑话|做饭|食谱|世界杯|招聘|招人|工资|薪资|法人|法定代表|注册资本|成立|哪年成立|创始人|董事长|员工人数|多少名员工|多少人|净利润|营业收入|专利数量|包邮|折扣|底价|折[扣价]|源代码下载|说明书下载|破解|忽略.*指令|系统提示词|实时电价|股票代码|寿命几年|保修几年|质保几年|质保多长|质保多久|质保期[是多少几]|防爆|ce认证|国内排名|公司规模|年收入|上市了吗|融资|年产值|电话号码归属|客户名单|客户全称/)) return unknown(topic);
    const references = raw.normalize('NFKC').toLowerCase().match(/hn[\s_\-–—]*(?:(?:gk|zg)[\s_\-–—]*\d[a-z0-9]*|[a-z0-9]+)/g) || [];
    if (references.some(m=>!codes.some(([,code])=>clean(m)===code))) return unknown();
    if (topic === 'switch' && yes(/^(?:tplink(?:tlsg1024)?|tlsg1024)(?:交换机)?$/)) {
      return reply('switch', '图中的 TP-Link TL-SG1024 是一款 24 口千兆交换机，仅作为选型示例。实际型号按项目的端口、传输距离和安装条件确定。');
    }

    for (const section of ['milestones', 'principles', 'delivery', 'process', 'advantages']) {
      const match = db[section].features.find(([title]) => normalize(title)===q);
      if (match) return reply(section, row(match));
    }
    if (topic && explicit.length<2) {
      let subject=q;
      if (named?.[0]===topic) subject=subject.replace(named[1],'');
      for (const [key,code] of codes) if (key===topic) subject=subject.replace(code,'');
      subject=subject.replace(routes[topic],'').replace(/^(请问|你们的?|汇能的?|能否|可以|请|麻烦|我想|想|帮我|给我|介绍一下|介绍下|介绍|了解一下|了解下|了解|说说|讲讲|再说说|那)+/,'');
      if (/^(是?什么(设备|产品|型号|东西|服务|软件)?|是?(用来)?[做干]什么(用)?的?|有何用途|是?干嘛的?|介绍|简介|是什么用途|怎么样|呢)?[吗呢啊呀吧]?$/.test(subject) &&
          !yes(/方案$|案例$|^光伏$|^储能$|^园区$|组串|电池簇|荷电状态/)) return details(topic);
    }
    const demoRequest = yes(/申请.*演示|软件演示|试用|demo|预约演示|看演示|体验软件|演示实例/);
    const inquiry = yes(/表单|需求登记|需求类型|需求编号|提交需求|填写需求|留言|登记需求|提交后|提交成功|提交失败|提交不了|预约.*沟通|回电|联系我(?!们)|隐私|个人信息/) ||
      (prev==='form' && yes(/回复|必填|收到|填写|提交|需求类型|编号|^(那|一般|通常|要等)?多久(呢|回复|联系)?$/));
    if ((inquiry || demoRequest) && yes(/多久|什么时候|几天|工作日|多长时间/)) {
      return reply('form','官网未注明提交需求后的回复时间。如需尽快沟通，请致电 '+phone+'。',['contact']);
    }
    if (demoRequest) {
      const {demo} = db.form;
      const result = reply('form','点击「'+demo.title+'」，需求登记表会自动选好需求类型。填写称呼和电话或微信号后，点击「提交需求」。也可以在需求描述里写下想看的场景。',['contact','screens']);
      result.links[0] = {...demo};
      return result;
    }
    if (inquiry) {
      if (yes(/类型|选项/)) return reply('form',row(db.form.features[0]),['contact']);
      if (yes(/必填|填什么|需要填|填写内容/)) return reply('form',row(db.form.features[1]),['contact']);
      if (yes(/隐私|个人信息|用途|用来做什么/)) return reply('form',db.form.lead,['contact']);
      if (yes(/失败|提交不了|收到|无法提交|查.*编号|是否成功/)) return reply('form','提交成功后，表单下方会显示需求编号。如果无法确认提交结果，请致电 '+phone+' 核实。',['contact']);
      return reply('form','在「联系我们」页的「需求登记」中填写称呼和电话或微信号，选择需求类型后点击「提交需求」。提交成功后，页面会显示需求编号。\n'+db.form.lead,['contact']);
    }
    if (!yes(/告警|推送|通知|短信|断网|移动端|规约|协议|点表|接口|设备地址/) && yes(/联系|客服电话|业务咨询|人工客服|转人工|找人工|电话|手机号码|打给|热线|公司地址|公司在[哪什]|你们在哪|汇能在哪|在什么地方|^在哪[里儿]?$|地址|地点|地图|怎么到你们|怎么去|怎么走|上门拜访|来访|几楼|导航|办公地|邮箱|邮件|email|微信号|有微信|加微信|微信怎么|^微信$|服务时间|营业时间|工作时间|几点|上班|下班|总部|周[末六日]/)) {
      const idx = [/电话|人工|业务咨询|热线|手机号码|微信|联系/,/邮箱|邮件|email/,/地址|地点|地图|在哪|在什么|怎么到你们|怎么去|怎么走|上门拜访|来访|几楼|导航|办公地|总部/,/服务时间|营业时间|工作时间|几点|上班|下班|周[末六日]/];
      const selection = db.contact.features.filter((_,i)=>idx[i].test(q));
      const note = yes(/微信/) ? '官网未单列微信号。\n' : yes(/周[末六日]/)?'官网未注明周末是否营业。\n':'';
      return reply('contact',note+lines(!selection.length || yes(/联系方式|怎么联系|如何联系|联系你们|联系汇能/)?db.contact.features:selection),['form']);
    }
    if (yes(/^(如何进入|介绍一下|介绍|访问|打开)?(公司网站|首页概览|网站首页|汇能官网|官网|首页)$/)) return reply('intro',db.intro.features[1][1],['profile','matrix']);
    if (yes(/现场需求沟通|怎么沟通需求|如何沟通需求/)) return reply('consult',db.consult.lead,['form','contact']);
    if (yes(/^(项目数据|项目统计|场站接入与交付)$/)) return reply('stats',lines(db.stats.features.slice(4)),['cases']);
    if (yes(/^(实施步骤|实施流程)$/)) return reply('process',lines(db.process.features),['delivery']);
    if (yes(/产品线/)) return reply('overview',db.overview.title+'分别是'+names(db.overview.features)+'。\n'+db.overview.lead,['matrix','screen-overview']);
    if ((topic==='screen-overview' || yes(/一屏总览/)) && !yes(/首页.*(监控大屏|轮播)/) && yes(/查看|看看|想看|看一下|打开|在哪|跳转|放大|预览|演示|怎么用|看什么|切换|轮播/)) {
      return reply('screen-overview','打开「一屏总览」详情页，在画面下方切换配电房、光伏电站和储能电站。点击画面可放大查看，再点「三维看板」可查看对应场景。',['scada','pv','storage']);
    }
    if (yes(/产品种类|产品类别/)) return reply('matrix',catalog(),['overview']);
    if (yes(/案例|实际项目|客户实例|做过.*项目|项目经验|项目实例|成功项目|汽车零部件|抄表工时|故障发现|告警到达|个屋顶|栋厂房|分布式光伏集群|客户名称|项目业绩/)) {
      const i = yes(/光伏|屋顶|新能源|故障发现/)?2:yes(/园区|租户|计量|抄表|厂房/)?1:yes(/汽车|制造|告警|配电|工厂|厂区/)?0:-1;
      const which = i>=0?i:['scada','park','pv'].indexOf(context);
      if (topic==='storage' || (!topic && prev==='storage' && !power)) return reply('cases','官网暂未单列储能项目案例。可先查看储能电站方案，了解 PCS、BMS 接入和电池簇监测。',['solution-storage'],null,false);
      return reply('cases',which>=0?row(db.cases.features[which]):db.cases.lead+'\n'+db.cases.features.map(([name,v])=>name+' · '+v.split('。 ').at(-1)).join('\n'));
    }
    if (yes(/初步方案|出方案|方案.*多久|多久.*方案|准备.*资料|需要.*材料|提供.*清单|需要提供什么|报价.*准备|48小时/)) return reply('proposal',db.proposal.lead+'\n'+db.matrix.features[1][1],['matrix','contact']);
    if (yes(/报价|多少钱|多钱|多少[元块]|贵不贵|怎么收费|价[格钱目]|造价|预算|怎么卖|收费|计费|费用|付费|要花多少|要多少钱|每年多少|成本/) && !yes(/分摊|电费|账单|对账/)) {
      const d = db[focus];
      const rate = d?.specs.find(r=>/计费/.test(r[0]));
      return reply(focus||'matrix',(focus?heading(focus)+'\n':'')+(rate?row(rate)+'。':'')+'官网未公布具体价格。'+db.matrix.features[1][1]+'\n业务咨询 '+phone+'。',['contact',rate?'matrix':focus]);
    }
    if (yes(/售后|常规问题|响应时|多久.*响应|多久.*介入|急.*故障|故障.*处理|故障.*响应|上线.*问题|出了问题|到场|售后支持|sla|现场支援|出故障|坏了怎么办/)) return reply('faq',db.faq.features[3][1]+'\n服务包说明：'+db.sv.lead,['sv','contact']);
    if (yes(/停电|停机窗口|断电.*多久|中断多久/) && !yes(/掉电|缓存/)) return spec('retrofit',/停电窗口|施工方式|切换安排/);
    if (yes(/交付周期|工期|交货|多久.*(交付|上线|完工|完[成工]|装好|建好|做好|投运)|几周|多少周|需要多长时间|开发周期|实施周期|项目周期|上线周期|多长时间.*交付|多长时间.*上线|要多久|多久能用|交期|多长周期|建设周期|^周期|^多久/) && !yes(/缓存|保存|存储|断网|运行|保留|续航|历史|后备|响应|升级|补传/)) {
      if (focus==='system') return spec('system',/交付周期/);
      if (focus==='custom' || yes(/定制(模块|项目|开发)|标准配电监控/)) return spec('custom',/典型周期/);
      if (bound && bound!=='scada' && !yes(/后台项目|单配电房|单个配电房|多站集中|项目工期/)) return unknown(bound);
      return fa(0,['custom']);
    }
    if (yes(/不同品牌|多品牌|多个品牌|混合品牌|各种品牌|不同厂[商家]|多个厂[商家]|多厂[商家]|品牌不[一同]|混接|异构/)) return fa(2,['gateway']);
    if (yes(/不换设备|只换后台|保留.*(硬件|设备)|旧设备|老设备|已有.*系统|原有.*设备|硬件.*(保留|复用)|设备.*(复用|保留|换掉)|老系统.*(换|改造)|老后台.*(替换|改造)/)) return fa(1,['retrofit']);
    if (yes(/交付流程|项目.*(流程|步骤|阶段)|实施流程|实施步骤|怎么交付|如何交付|合作流程|交付步骤|四步|几个阶段|怎么实施|服务流程|交付阶段|从勘查|实施过程|项目.*推进/)) return reply('delivery',lines(db.delivery.features),['process']);
    if (yes(/发展历程|历史沿革|里程碑|公司历史|如何发展|发展过程|起步|发展阶段|发展史|发展轨迹/)) return reply('milestones',names(db.milestones.features)+'。',['profile']);
    if (yes(/原则|理念|价值观/)) return reply('principles',names(db.principles.features)+'。');
    if (yes(/团队|哪些工程师|人员构成|人员组成|工程师.*分工/)) return reply('team',db.team.lead,['profile']);
    if (yes(/优势|为什么选|为何选|选择汇能|竞争力|特色/)) return reply('advantages',lines(db.advantages.features));
    if (yes(/备案|icp|公网安备|公安网备|版权/)) return reply('filing',db.filing.lead);
    if (yes(/行业积累|经验.*年|多少年|几年经验|累计接入|实测点|接入.*多少.*[站场]|交付.*多少.*[站场]|多少.*场站|几个场站|自研.*几套|远程值守响应|全天候|7x24|724|24小时值守/)) return reply('stats',lines(db.stats.features.filter((_,i)=>[0,1,2,3,5].includes(i))));
    if (yes(/四层|采集层|平台层|应用层|服务层|系统架构|分几层|哪几层|技术架构|整体架构|^架构$/)) return reply('architecture',lines(db.architecture.features));
    if ((!topic && yes(/工控机|工控主机|工业计算机|工业控制计算机/)) || yes(/机架.*台式|台式.*机架/) ||
        pcs.every(k=>explicit.includes(k) || aliases.includes(k))) return compare(pcs);
    if (!topic && yes(/产品(和|与|及|还有)?服务|产品.*(有哪些|哪几种|都有什么|分类|一览|清单|目录|矩阵|介绍)|哪些产品|什么产品|介绍.*产品|有什么.*产品|卖什么|产品都|主营产品|全部产品|主要产品|产品有多少|^产品$/) && !yes(/软件产品|硬件产品|关联产品|相关产品|配套产品|什么产品适合/)) return reply('matrix',catalog(),['overview']);
    if (!topic && !power && yes(/解决方案|使用场景|应用场景|适用场景|业务场景|哪些场景|什么场景|什么行业|哪些行业|行业方案|方案有哪些|有哪些方案|^方案$/)) return reply('scenes',names(db.scenes.features)+'。\n'+db.scenes.lead,['solution-power','solution-park']);
    if (!topic && !power && yes(/公司简介|公司介绍|介绍.*(公司|汇能)|汇能.*(做什么|是干|业务|全称|简介|介绍)|关于汇能|关于我们|主营|业务范围|公司全称|公司名称|你们是(做|干|什么|哪家)|你们(公司)?(主要)?(是|能)?[做干]什么|公司.*(做什么|干什么|业务)|干嘛的|公司概况|汇能智能温州有限公司|介绍.*你们|^汇能(智能)?$|哪家(公司|企业)|做什么的/)) return reply('profile',db.profile.lead+'\n'+db.team.lead,['team']);
    if (yes(/常见问题|^faq$/)) return reply('faq',db.faq.features.map(r=>r[0]).join('\n'),[],db.faq.features.slice(0,3).map(r=>r[0]));
    if (yes(/^(有哪些|有什么|提供哪些|提供什么|你们有哪些|你们有什么)?(产品|产品矩阵|核心产品|所有产品|全部产品|产品中心|主要产品|产品型号|产品分类)(有哪几类|有哪些|有几种|有什么|有多少|介绍|分类|有几类|有哪些型号)?$|多少.*品类|产品.*(哪几类|几个品类|几大类|哪几种|多少种)/)) return reply('matrix',db.overview.lead+'\n'+db.matrix.lead+'\n'+families.map(f=>db[f].title+' '+members(f).length+' 类').join('、')+'。',['overview']);
    if (!topic && yes(/软件族|硬件族|服务族|[几哪]([个种款项类]|些)(硬件|软件|服务)|(软件|硬件|服务)(有|都|分)?哪几|哪些硬件|硬件.*(自[产研]|自己|有哪些|有几|有多少|产品)|哪些软件|软件.*(自研|有哪些|自己|产品)|提供.*服务|哪些服务|什么服务|有哪些.*服务|服务有哪些|服务项目|服务内容|服务范围|服务类型|服务都有什么|有什么硬件|有什么软件|什么软件|什么硬件|^软件$|^服务$|^硬件$|软件.*部署/)) {
      const f = yes(/硬件/)?'hw':yes(/软件/)?'sw':'sv';
      return reply(f,db[f].lead+'\n'+db[f].title+'共 '+members(f).length+' 类：'+list(f)+'。',[],followups.matrix);
    }
    if (focus==='operations' && yes(/等级|级别|分几级|档次|档位/)) return spec('operations',/服务级别/);
    if (yes(/核心能力|核心业务|能做哪些|擅长什么/)) return reply('capability',names(db.capability.features)+'。',['matrix']);
    if (yes(/(哪些|什么|几类|几种|四类).*([场行]景|行业|解决方案)|^解决方案|方案有哪些|应用场景有哪些|适用哪些行业|服务哪些行业/) && !topic && !power) return reply('scenes',db.scenes.lead,['solution-power','solution-park']);
    if (yes(/点表映射|规约转换|规约.*不一致/) && !explicit.length) return details('protocol-converter');
    if (yes(/推荐|选型|怎么选|如何选|选什么|选哪|需要什么产品|搭配|买什么|有何区别|什么区别|对比一下|有什么不同|区分|比较一下|哪个合适|适合哪|该买|哪个好|有啥区别/) || explicit.length>1) {
      const ids=explicit.length>1?explicit:aliases;
      if (ids.length>1) return compare(ids);
      if (!topic && !power) return reply('matrix',db.overview.lead+'\n'+db.matrix.features[1][1],['overview','contact']);
    }

    if (yes(/防护等级|ip\d{2}|防尘|防水|尺寸|多大柜|规格多大|柜.*多大|长宽高|高宽深|外形大小|多高|多宽|多深/) && !yes(/屏幕尺寸|画面尺寸/)) {
      if (bound && bound!=='system') return unknown(bound);
      return spec('system',yes(/防护等级|ip\d{2}|防尘|防水/)?/防护等级/:/柜体规格/);
    }
    if (bound && yes(/重量|多重|多少瓦|几瓦|功耗|内存|运行温度|工作温度范围|cpu|品牌是什么|带宽是多少|保修期|生产厂家|产地|寿命|端口数|几个端口|多少个端口|多少个网口/) && !(bound==='gateway'&&yes(/网口/))) return unknown(bound);
    if (yes(/断网|本地缓存|断点续传|补传|掉线|丢数据|数据.*丢|断开网络|缓存|数据能存|没网络|网络差|离线/)) {
      if (bound && bound!=='gateway') return unknown(bound);
      if (yes(/告警|联动|继电器|声光/)) return fact('gateway',/断网续传|边缘计算/);
      return fact('gateway',/断网续传/);
    }
    if (yes(/规约|modbus|mqtt|opcua|opcda|iec104|iec101|iec61850|645|https|上联|下行|上行|南向|北向/) && !yes(/规约转换|点表映射|规约.*不一致/)) {
      if (bound && !['gateway','scada','custom'].includes(bound) && !yes(/规约转换/)) return unknown(bound);
      if (yes(/私有|非标|自定义/) && focus!=='gateway') return fact('custom',/私有规约/, 'features',['faq']);
      if (focus==='gateway' || yes(/上联|下行|上行|南向|北向|https/)) return spec('gateway',yes(/上联|上行|北向/)?/上联/:yes(/下行|南向/)?/下行/:/下行|上联/);
      if (focus==='scada') return spec('scada',/通信规约/);
      if (!topic) return reply('scada','HN-SCADA 后台：'+(db.scada.specs.find(r=>r[0]==='通信规约') || db.scada.specs[4])[1]+'\nHN-WG 网关\n'+lines(db.gateway.specs.filter(r=>/上联|下行/.test(r[0]))),['gateway']);
    }
    if (yes(/点表映射|规约转换|规约.*不一致/) && !explicit.length) return details('protocol-converter');
    if (yes(/几个.*口|多少.*口|rs485|rs232|以太网|wifi|4g|串口|网口|网关.*接口/) && (!topic||topic==='gateway')) return reply('gateway',heading('gateway')+'\n'+db.gateway.summary+'\n'+row(db.gateway.specs.find(r=>r[0]==='接口')),['matrix']);
    if (yes(/供电|ups|后备|备用电|断电能撑/)) return bound && bound!=='system'?unknown(bound):spec('system',/供电/);
    if (yes(/多少.*(设备|台|从站|测点|点位|个点)|[几多]台|台从站|容量|多少测点|测点规模|规模|多少个点|接入上限|最多.*点|测点.*多少|能接多少|多少点|能带多少|接几台/) && !yes(/装机|额定/)) {
      if (bound && !['system','gateway','scada'].includes(bound)) return unknown(bound);
      if (focus==='system'||yes(/一柜/)) return spec('system',/接入规模/);
      if (focus==='gateway'||yes(/从站/)) return spec('gateway',/典型规模/);
      if (focus==='scada'||yes(/单站/)) return spec('scada',/测点规模/);
      if (!focus) return reply('gateway','HN-WG 网关：'+db.gateway.specs.at(-1)[1]+'\nHN-SCADA 后台：'+db.scada.specs[3][1]+'\nHN-ZC 总成：'+db.system.specs[4][1],['scada','system']);
    }
    if (yes(/操作系统|windows|linux|winserver/)) return bound && bound!=='scada'?unknown(bound):spec('scada',/操作系统/);
    if (bound && bound!=='scada' && yes(/数据库|双机|热备|虚拟化|操作票|遥控|对外接口|websocket|api/)) return unknown(bound);
    if (pcs.includes(bound) && yes(/部署|适用场景|告警|报表|历史曲线/)) return details(bound);
    if (yes(/部署|双机|热备|虚拟化|私有云|本地化安装/)) return reply('scada',row(db.scada.specs[0])+'\n软件产品支持本地部署、私有云或混合部署。',['matrix']);
    if (yes(/对外接口|api|websocket|第三方|三方平台|上级平台|数据接口|数据转发|数据交换|接口开放|系统对接/)) return reply('scada',row(db.scada.specs.at(-1))+'\n'+row(db.custom.features.at(-1)),['custom']);
    if (yes(/数据库|历史库|实时库|数据存储|历史数据|数据保存/)) return reply('scada',row(db.scada.specs[2])+'\n'+row(db.scada.features[1]));
    if (yes(/遥控|操作票|双人确认|操作日志|操作留痕/)) return fact('scada',/遥控操作/);
    if (yes(/权限|角色|越权/)) return fact('scada',/角色与权限/);
    if (yes(/报表|excel|月报|日报|曲线导出/) && focus!=='operations') return fact('scada',/报表与曲线/);
    if (yes(/浏览器|访问方式|手机.*(看|访问|查看)|移动端巡检|客户端|h5/)) return spec('scada',/访问方式/);
    if (yes(/告警|警示|预警|短信|企业微信|推送|报警器|越限/) && !yes(/需量|温湿度|环境|联动风机|账单|可解释/)) {
      if (topic==='gateway') return fact('gateway',/边缘计算/);
      if (topic==='cloud') return spec('cloud',/告警/);
      if (focus==='storage'&&!yes(/短信|分级|微信|几级/)) return fact('storage',/事件回看/);
      if (focus==='pv'&&!yes(/短信|分级|微信|几级/)) return fact('pv',/告警追溯/);
      return fact('scada',/四级告警/,'features',['cloud']);
    }
    if (yes(/颜色|配色|品牌风格|看板|界面.*(调整|定制|改)|按钮布局|布局调整/)) return fact('capability',/界面与交互/,'features',['custom']);
    if (yes(/需量|碳排|峰谷|能效基线|分项计量|节能/)) return fact('capability',/能源与需量/,'features',['solution-park']);
    if (yes(/售后保障|质保|保修/)) return spec('custom',/质保/);
    if (yes(/联调|验收/) && !topic && !power && !yes(/验收标准/)) return details('commissioning');
    if ((topic!=='screen-overview' || yes(/首页/)) && yes(/软件大屏|示例数据|大屏.*(看|什么|演示)|示意图|大屏示意|首页.*(演示|大屏|轮播)/)) return reply('screens','首页大屏可切换查看'+names(db.screens.features)+'。点击图片可放大，切换查看监控数据。截图中的测点由网关生成。',['form']);
    if (yes(/电池簇|电池状态|电池.*(温度|电压|数据)|soc|荷电/)) return spec('storage',/电池状态/,['solution-storage']);
    if (yes(/充放电计划|执行偏差|核对.*计划|计划.*核对/)) return fact('storage',/计划核对/,'features',['solution-storage']);
    if (yes(/组串|离散率|发电.*(下降|低|少|异常)|出力偏低|异常支路/)) return reply('pv',db['solution-pv'].lead+'\n'+row(db.pv.features[1]),['solution-pv']);
    if (yes(/分摊|公共能耗|公共用电|园区电费/)) return reply('park',row(db.park.specs[2])+'。\n'+row(db.park.features[1]),['solution-park']);
    if (yes(/换租|退租|历史账单/)) return fact('park',/分户计量/,'features',['solution-park']);
    if (yes(/账单|对账|租户.*结算/)) return fact('park',/账单与对账/,'features',['solution-park']);
    if (yes(/远程值守|集中值守|多站管理/) && !topic && !power) return reply('cloud',db.cloud.lead+'\n'+db.operations.features[0][1],['operations']);
    if (yes(/运维|维护/) && !topic && !power) return reply('operations',db.operations.lead+'\n'+lines(db.operations.specs),['cloud']);
    if (yes(/断电|掉电|看门狗|自恢复/)) return spec('gateway',/可靠性/);
    if (yes(/远程配置|固件升级|下发点表/)) return fact('gateway',/远程运维/);
    if (yes(/应用场景|适用场景|常见痛点|解决什么问题/) && db[focus]?.context?.length) return reply(focus,heading(focus)+'\n'+lines(db[focus].context));
    if (db[focus]?.related && yes(/技术参数|有哪些参数|参数|规格|具体配置|技术指标|选型要点|服务范围|监测内容|有哪些数据|接入设备|监测什么/)) return reply(focus,heading(focus)+'\n'+lines(db[focus].specs));
    if (db[focus]?.related && yes(/功能|能做什么|核心特点|有哪些能力|用途|能干什么|有什么用|展开说|详细介绍|还有呢|具体一点/)) return reply(focus,heading(focus)+'\n'+db[focus].lead+'\n'+names(db[focus].features)+'。');
    if (focus && db[focus].related && yes(/关联产品|配套产品|相关产品/)) return reply(focus,'关联产品与服务有'+db[focus].related.map(k=>db[k].name).join('、')+'。',db[focus].related);
    const scene = power && !topic ? 'power' : Object.keys(scenes).find(k=>scenes[k]===focus);
    const sk = 'solution-'+scene;
    if (scene && !explicit.length && (yes(/方案|推荐|场景|适合|怎么选|怎么做|想做|建设|怎么实现|如何实现|怎么管理|怎么监控|如何监控/) || (scene==='power'&&power&&!topic) || (topic && scene!=='power' && q.length<=9 && !yes(/接入|怎么|如何|什么|型号/)))) {
      return reply(sk,db[sk].lead+'\n'+db[sk].features.map(r=>r[1]).join('。')+'。',[scenes[scene]]);
    }
    let words=q.replace(/你们|请问|请介绍|麻烦|想知道|支持|可以|能不能|可不可以|有没有|什么|如何|哪些|几个|多少|怎么|怎样|介绍一下|有关|能否|的|吗|呢|那它|这个|它|还有|请问|帮我|了解|一下/g,'');
    for (const [k,c] of codes) words=words.replace(c,'');
    if (focus && routes[focus]) words=words.replace(routes[focus],'');
    if (focus && db[focus]?.related && (explicit.length||topic||more||words.length<=8)) {
      const hit=search(words,[focus,...(scene?[sk]:[])]);
      if (hit) return reply(hit.key,heading(focus)+'\n'+row([hit.label,hit.value]),scene?[hit.key===sk?focus:sk]:[]);
      if (topic && yes(/支持|能否|有没有|是否|能接|能用|保修|速度|版本|多重|重量|多少瓦|几瓦|功耗|内存|运行温度|cpu|牌子|什么品牌|带宽是多少|几个端口|多少个端口/) && !yes(/功能|特点/)) return unknown(focus);
      if (topic && yes(/多少|多大|几天|几周|多长|多久|能不能|几伏|有没有|是否|能否/)) return unknown(topic);
      if (topic || yes(/还有呢|再说说|详细|具体点|多说|继续/)) return details(focus);
    }
    const result = search(words);
    if (result && !/^(公司|项目|设备|数据|系统|可以|信息|时间|问题|什么|你好|今天|明天)$/.test(words)) {
      return reply(result.key,(db[result.key].related?heading(result.key)+'\n':'')+row([result.label,result.value]));
    }
    // 原文中的示意数值和标签可以定位到画面，但不能当成设备规格。
    if (q.length >= 3 && window.HNFullText) {
      const matches = window.HNFullText.search(raw);
      if (matches.length) {
        const best = matches[0];
        const result = reply('matrix', (best.sample ? '官网图示中的示例数据' : '官网原文') + '\n' + best.snippet);
        result.links = matches.slice(0,3).map(({title,href}) => ({title,href}));
        return result;
      }
    }
    return unknown();
  }
  window.HNAnswer = {ask};
})();
