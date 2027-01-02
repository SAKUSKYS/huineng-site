/* 产品详情、关联内容和全文检索 */
(function () {
  'use strict';

  const selection = {
    gateway: {
      source: 'gateway',
      imageAlt: '汇能智能 HN-WG 通信管理机，右侧双网口用于以太网上联，旁边的绿色双排端子接现场总线',
      caption: '',
      related: ['scada', 'system', 'protocol-converter']
    },
    'switch': {
      photo: 'tp-switch.jpg',
      imageAlt: 'TP-Link TL-SG1024 交换机前面板',
      caption: '选型示例 · TP-Link TL-SG1024 24 口千兆交换机',
      lead: '将分散在不同屏柜的采集网关和监控主机接入站内网络。新建项目可按设备清单规划端口，改造时先核对现有链路和可用端口。',
      specHeading: '选型要点',
      featureHeading: '项目应用',
      specs: [
        ['接入设备', '采集网关、监控主机及其他以太网设备'],
        ['端口规划', '统计设备接入、上联及扩容所需的端口'],
        ['传输介质', '根据布线路径、距离和对端接口确认光口或电口需求'],
        ['安装条件', '核对柜内空间、安装方式与供电条件']
      ],
      features: [
        ['站内互联', '按屏柜和设备位置规划接线，让后台主机通过站内网络接收各网关的数据。'],
        ['扩容与维护', '为新增间隔预留端口，在接线表上记录每个端口对应的设备和去向，便于检修时核对。']
      ],
      related: ['gateway', 'protocol-converter', 'system']
    },
    'protocol-converter': {
      photo: 'hn-gz.webp',
      imageAlt: '汇能智能 HN-GZ 规约转换装置前面板',
      caption: 'HN-GZ 规约转换装置外观示意',
      lead: '现场设备与后台使用不同通信规约时，按双方的点表对应测点地址、数据类型和单位，让原有设备接入新后台。',
      specHeading: '选型要点',
      featureHeading: '项目应用',
      specs: [
        ['设备侧', '设备品牌、通信接口、规约版本及地址表'],
        ['后台侧', '上位系统的接入规约、点号及数据格式'],
        ['点表内容', '遥测量、遥信状态、单位与倍率'],
        ['联调资料', '设备通信手册、样例报文和双方点表']
      ],
      features: [
        ['存量设备接入', '先核对设备与后台的规约差异，确定需要转换的数据项和传输方向。'],
        ['逐点核对', '联调时对照设备显示值与后台读数，检查倍率、单位和开关状态是否一致。']
      ],
      related: ['gateway', 'switch', 'retrofit']
    },
    'vertical-encryption': {
      photo: 'hn-7400.webp',
      imageAlt: '汇能智能 HN-7400 纵向加密装置前面板',
      caption: 'HN-7400 纵向加密装置外观示意',
      lead: 'HN-7400 用于场站与上级中心之间的纵向通信。选型时结合现有网络拓扑、对端设备和项目接入要求，明确需要加密的业务通道。',
      specHeading: '选型要点',
      featureHeading: '项目应用',
      specs: [
        ['产品型号', 'HN-7400'],
        ['通信两端', '场站侧系统与上级中心'],
        ['业务范围', '按项目接入清单核对通信业务与通道数量'],
        ['对端适配', '确认对端设备型号及互联要求'],
        ['现场条件', '核对网络接口、链路带宽、机柜空间与电源']
      ],
      features: [
        ['场站接入', '根据上级中心的接入方案，在网络拓扑图上标明装置位置、通信两端与业务通道。'],
        ['联调与交接', '与对端共同核对通信状态及业务数据，整理接线图、设备清单和联调记录。']
      ],
      related: ['switch', 'system', 'commissioning']
    },
    'rack-pc': {
      imageAlt: '汇能智能 HN-GK9800 机架工控一体机，前面板带双侧把手、门锁和通风格栅',
      caption: '',
      source: 'rack-pc',
      related: ['system', 'scada', 'desktop-pc']
    },
    'desktop-pc': {
      photo: 'hn-5400.webp',
      imageAlt: '汇能智能 HN-5400 台式工控主机',
      caption: 'HN-5400 台式工控主机外观示意',
      lead: 'HN-5400 台式工控机可作为值班室或中控室的工作站。值班人员可通过监控软件查看一次系统图、核对告警并查询运行报表。',
      specHeading: '选型要点',
      featureHeading: '项目应用',
      specs: [
        ['产品型号', 'HN-5400'],
        ['工位布置', '核对桌面或桌下的机箱空间、散热间距与线缆走向'],
        ['显示与外设', '按显示器数量、分辨率和现有外设确认接口需求'],
        ['主机配置', '结合监控画面数量、并行任务和软件运行环境确定配置']
      ],
      features: [
        ['值班监视', '通过站内网络连接监控后台，在值班工位查看设备状态，对照告警时间回看历史曲线。'],
        ['交接班核对', '在监控软件中调出当班运行报表和事件记录，核对尚未处理的告警，方便下一班继续跟进。']
      ],
      related: ['scada', 'rack-pc', 'switch']
    },
    scada: { source: 'scada', screen: 'distribution', caption: '配电房三维看板',
      imageAlt: '配电房三维全景、开关柜测点与进线负荷趋势', related: ['gateway', 'screen-overview', 'configuration', 'system'] },
    'screen-overview': {
      source: 'screen-overview', gallery: true,
      caption: '点击画面放大查看，也可切换至三维看板',
      related: ['scada', 'rack-pc', 'configuration']
    },
    pv: {
      screen: 'solar', caption: '光伏电站监控',
      imageAlt: '屋顶光伏阵列、逆变器测点和出力趋势',
      lead: '从全站发电功率逐级查看逆变器和组串数据。发现出力偏低时，可对照同一时段的电流曲线和设备告警，缩小现场排查范围。',
      specHeading: '监测内容', featureHeading: '核心功能',
      specs: [['接入设备', '逆变器、汇流箱、并网电表'], ['实时数据', '组串电流、逆变器功率、并网功率'], ['电量统计', '日、月及累计发电量'], ['监测层级', '电站、逆变器、组串']],
      features: [
        ['电站总览', '集中查看各站点的实时功率、当日发电量和设备在线状态。'],
        ['组串对比', '对比同一方阵内各组串的电流，按离散率筛查持续偏低的组串。'],
        ['发电趋势', '对照不同日期的功率曲线，查找出力下降的时段。'],
        ['告警追溯', '按站点和设备查看故障记录，结合告警前后的运行数据复核原因。']
      ],
      related: ['storage', 'gateway', 'cloud']
    },
    cloud: {
      workspace: 'project', caption: '项目总览', imageAlt: '项目总览操作界面',
      lead: '面向需要统一值守的多站点场景，集中查看站点运行，将告警推送给负责人员。',
      specs: [['管理范围', '多站集中'], ['计费依据', '按点位计费'], ['告警方式', '移动端告警推送']],
      features: [['多站值守', '把多站运行信息汇集到同一平台，减少在不同站点系统间切换。'], ['远程响应', '通过移动端推送获知告警，按站点安排后续处置。']],
      related: ['gateway', 'operations']
    },
    storage: {
      screen: 'storage', caption: '储能电站监控',
      imageAlt: '储能电池舱、变流器测点与荷电状态',
      lead: '在同一画面查看储能变流器（PCS）和电池管理系统（BMS）的运行数据。对照充放电计划、实际功率和电池荷电状态，核查各时段的运行情况。',
      specHeading: '监测内容', featureHeading: '核心功能',
      specs: [['接入设备', '储能变流器、电池管理系统、并网电表'], ['电池状态', '荷电状态（SOC）、电压、温度'], ['功率监测', '充电功率、放电功率、并网功率'], ['电量统计', '分时段充电量与放电量']],
      features: [
        ['能量流向', '查看电池簇、变流器和并网点之间的功率方向，区分充电、放电和待机状态。'],
        ['电池簇监测', '对比各簇的荷电状态、温度和电压，查找差异较大的电池簇。'],
        ['计划核对', '将实际功率曲线与充放电计划叠加，定位执行偏差发生的时段。'],
        ['事件回看', '按设备检索 PCS 和 BMS 告警，回看对应时段的功率与电池状态。']
      ],
      related: ['pv', 'gateway', 'cloud']
    },
    configuration: {
      workspace: 'editor', caption: '组态工作台', imageAlt: '组态工作台操作界面',
      lead: '用于配置配电监控画面，将电气图元、现场测点与一次系统图组合成可发布的操作界面。',
      specs: [['编辑方式', '拖拽图元'], ['典型画面', '一次系统图'], ['发布方式', 'Web 端发布'], ['配套场景', '移动巡检']],
      features: [['一次图组态', '用现场母线、开关、变压器对应的图元绘制并组织监控画面。'], ['画面布局', '按值班习惯安排重点回路、负荷趋势和告警的位置，用颜色标出异常状态。'], ['画面发布', '按值班大屏、桌面和手机的显示尺寸调整布局，通过 Web 端发布，供值守和移动巡检使用。']],
      related: ['scada', 'screen-overview', 'custom']
    },
    survey: {
      lead: '面向新建与改造项目，在设备选型和联调前梳理现场现状、测点需求、通信拓扑及交付边界。',
      specs: [['服务计费', '按项目'], ['现场梳理', '点位表、拓扑图'], ['方案交付', '选型清单、验收标准']],
      features: [['现场勘查', '核对供配电系统结构、已有设备和需要接入的测点。'], ['方案与验收对齐', '把勘查结论整理成点位表、拓扑图和选型清单，提前明确验收标准。']],
      related: ['commissioning', 'system', 'retrofit']
    },
    custom: { source: 'custom', billing: true, related: ['scada', 'retrofit', 'survey'] },
    commissioning: {
      lead: '面向设备安装后的现场投运，逐点核对数据采集与画面显示，并将调试结果和验收记录整理交付。',
      specs: [['服务档位', '标准 / 加急'], ['核验内容', '逐点比对、遥测精度核验'], ['交付物', '验收资料成册']],
      features: [['联调投运', '核对现场测点、采集端与监控后台的对应关系，开展逐点比对。'], ['验收交付', '核验遥测精度并整理验收资料，为业主接收系统保留记录。']],
      related: ['system', 'survey']
    },
    operations: {
      workspace: 'orders', caption: '工单中心', imageAlt: '工单中心操作界面',
      lead: '面向已投运的站点及监控系统，按所选服务级别安排运行维护、例行报告和版本升级。',
      specs: [['服务级别', 'A / B / C 级'], ['计费方式', '按点位·年计费'], ['服务交付', '月度运行报告、版本升级']],
      features: [['远程值守', '值班人员远程查看告警和历史曲线，核对设备状态，协助现场人员定位故障。'], ['运行跟踪', '将月度运行情况整理成报告，便于核对站点状态与待处理事项。'], ['版本维护', '依据服务级别安排系统版本升级和后续运维。']],
      related: ['cloud', 'custom']
    },
    retrofit: {
      lead: '面向仍在运行但难以扩展的老旧监控系统，评估原有硬件并安排分区分段改造。',
      specs: [['施工方式', '分区分段施工'], ['原有设备', '保留可用硬件'], ['切换安排', '设并行运行期'], ['停电窗口', '单段 ≤ 4 h']],
      features: [['存量设备复用', '核对仍可运行的设备和规约，将可复用的硬件纳入新方案。'], ['平稳切换', '通过并行运行及逐点比对核验数据，再按施工安排分段切换。']],
      related: ['custom', 'gateway', 'survey']
    },
    system: {
      imageAlt: 'HN-ZC 智能电气监控系统总成，五联屏柜正面实物',
      caption: '',
      lead: '面向需要“整套交付”的项目：屏柜、通信管理机、监控主机、交换与 UPS、上位机软件在厂内装配并预调试完成，现场只做外部接线与联调。对业主来说是一个责任方，对施工方来说是一批到场即装的柜子。',
      context: ['适用场景', '不想自己攒柜子、担心多家供货互相推诿、现场工期紧没时间逐台调试的项目。一套总成，柜内所有连接在出厂前就做完了。'],
      specHeading: '技术参数',
      featureHeading: '系统配套',
      specs: [
        ['柜体规格', '2200×800×600（H×W×D）标准屏柜，可按间隔数定制'],
        ['防护等级', 'IP54（室内），可选 IP65'],
        ['供电', 'AC 220V 双路输入，含 UPS 后备 ≥30 min'],
        ['单柜配置', '通信管理机 1 台 + 监控主机 1–2 台 + 交换机 1–2 台'],
        ['接入规模', '单柜可接 200–600 台现场设备，按点位规模扩容'],
        ['交付内容', '柜体、硬件、软件、点表、接线图、调试记录、操作手册'],
        ['交付周期', '标准配置 3–4 周；含柜型定制 5–6 周']
      ],
      features: [
        ['柜体定制', '标准 2200×800×600 屏柜，按间隔数量、进出线方式与安装空间调整尺寸与开孔。'],
        ['硬件成套', '通信管理机、监控主机、交换机、UPS、配线架统一选型，接口数量按点表核算。'],
        ['出厂预调试', '点表配置、规约联调、画面预置在厂内完成，出厂附调试记录。'],
        ['现场快装', '柜内线缆已预接并套标号管，到场只做外部电源与通信接入。'],
        ['软件预装', 'HN-SCADA 预装并完成授权，通电即可打开一次系统图。'],
        ['交付资料', '柜体图、接线图、点表、调试记录与操作手册成册交付。']
      ],
      related: ['gateway', 'scada', 'commissioning']
    }
  };

  const familyNames = { hw: '硬件', sw: '软件', sv: '服务' };
  const companyName = '汇能智能（温州）有限公司';
  const titles = new WeakMap();
  const catalogs = new WeakMap();
  const isSingle = Boolean(document.querySelector('.page[data-page="products"]'));
  const filterKey = 'huineng-product-filter:' + window.HNPage.url().pathname;

  function node(tag, className, text) {
    const element = document.createElement(tag);
    if (className) element.className = className;
    if (text) element.textContent = text;
    return element;
  }

  function textOf(scope, selector) {
    return scope.querySelector(selector)?.textContent.trim() || '';
  }

  function detailSource(scope, id) {
    const source = scope.querySelector('[id="' + (scope.dataset.pre || '') + id + '"]');
    if (!source) return {};
    return {
      title: textOf(source, '.pdetail__intro h2'),
      code: textOf(source, '.pdetail__no').split('/').pop().trim(),
      lead: textOf(source, '.pdetail__intro p'),
      context: [textOf(source, '.pdetail__context h3'), textOf(source, '.pdetail__context p')],
      painList: source.querySelector('.pdetail__pains'),
      featureHeading: textOf(source, '.pdetail__features .pdetail__heading'),
      features: Array.from(source.querySelectorAll('.pdetail__feature'), item => [textOf(item, 'h4'), textOf(item, 'p')]),
      specHeading: textOf(source, '.pdetail__specs .pdetail__heading'),
      specs: Array.from(source.querySelectorAll('.pdetail__table tr'), row => [textOf(row, 'th'), textOf(row, 'td')])
    };
  }

  function normalize(text) {
    return text.normalize('NFKC').toLowerCase().replace(/[\s\p{Dash_Punctuation}−_/／·（）()]/gu, '');
  }

  function searchFields(entry) {
    const painPoints = Array.from(entry.painList?.children || [], point => point.textContent.trim());
    const lines = [entry.name, entry.title, entry.code, entry.model, entry.summary, entry.lead, entry.caption, ...entry.context, ...painPoints,
      ...(entry.features || []).map(parts => parts.join('：'))];
    for (const product of entry.variants || [entry]) {
      const prefix = entry.variants ? product.name + ' · ' : '';
      lines.push(...product.specs.map(parts => prefix + parts.join('：')));
    }
    if (entry.slug === 'scada') lines.push('通信规约：IEC 60870-5-101、IEC 60870-5-104（IEC 104）');
    return lines.filter(Boolean).map(text => ({ text, key: normalize(text) }));
  }

  function matchingField(fields, keyword, pieces) {
    if (window.HNI18n && window.HNI18n.getLanguage() !== 'zh-CN') {
      fields = fields.map(field => ({ ...field, key:field.key + ' ' + normalize(window.HNI18n.t(field.text)) }));
    }
    const direct = fields.find(field => field.key.includes(keyword));
    if (direct) return direct;
    if (pieces.length < 2 || !pieces.every(piece => fields.some(field => field.key.includes(piece)))) return null;
    return fields.find(field => pieces.some(piece => field.key.includes(piece)));
  }

  function getCatalog(scope) {
    if (catalogs.has(scope)) return catalogs.get(scope);
    const matrix = scope.querySelector('.product-matrix');
    const entries = Array.from(matrix.querySelectorAll('[data-catalog-product]'), row => {
      const slug = row.dataset.catalogProduct;
      const definition = selection[slug];
      const name = textOf(row, '.mx-item__name');
      const family = row.closest('[data-mx-fam]').dataset.mxFam;
      const entry = {
        slug, row, family, name,
        title: name,
        model: textOf(row, '.mx-item__model'),
        summary: textOf(row, '.mx-item__meta'),
        featureHeading: family === 'sv' ? '服务内容' : '用途与功能',
        specHeading: family === 'sv' ? '服务范围与交付' : '产品数据',
        context: [],
        ...definition,
        ...(definition.source ? detailSource(scope, definition.source) : {})
      };
      if (family === 'hw' && entry.code) entry.title = entry.code + ' ' + entry.title;
      if (entry.billing) entry.specs.unshift(['计费方式', entry.model]);
      entry.fields = searchFields(entry);
      entry.match = node('p', 'mx-item__match');
      entry.match.hidden = true;
      row.querySelector('.mx-item__body').append(entry.match);
      return entry;
    });
    const entriesBySlug = new Map(entries.map(entry => [entry.slug, entry]));
    // 园区是方案专属详情，不额外增加产品矩阵的品类和筛选计数。
    entriesBySlug.set('park', {
      slug: 'park', screen: 'park', family: 'sw', model: '园区管理', context: [],
      name: '园区综合能源管理', title: '园区综合能源管理',
      lead: '将园区的电表、水表和充电桩关联到楼栋与租户。每期账单分列租户用量和公共分摊，物业可以从账单追溯到计量点和原始读数。',
      imageAlt: '园区三维总览与设备实时功率',
      caption: '园区三维看板',
      specHeading: '管理范围', featureHeading: '核心功能',
      specs: [
        ['计量对象', '分户电表、水表、公共空调和充电桩'],
        ['归集层级', '园区、楼栋、租户、计量点'],
        ['分摊依据', '面积、实际用量或约定比例'],
        ['结算资料', '抄表明细、分摊记录、租户账单和对账记录']
      ],
      features: [
        ['分户计量', '按租期关联租户和计量点，换租后仍可查阅原租户的历史读数与账单。'],
        ['公共能耗分摊', '按约定规则分配公共区域的用电量，保留分摊依据与各户明细。'],
        ['账单与对账', '按结算周期生成并推送账单。遇到费用差异时，逐项核对起止读数和分摊金额。'],
        ['光伏与储能', '对照光伏发电量、储能充放电量与充电桩用电量，查看园区各时段的用能情况。']
      ],
      related: ['gateway', 'pv', 'storage']
    });
    const view = scope.querySelector('[data-catalog-detail]');
    // 切换详情时复用同一个轮播节点，保留选中的场景和播放状态。
    const gallery = view.querySelector('[data-screen-carousel]');
    const catalog = { matrix, entries, entriesBySlug, view, gallery, active: null };
    catalogs.set(scope, catalog);
    setupSearch(catalog);
    return catalog;
  }

  function setupSearch(catalog) {
    const { matrix, entries, entriesBySlug } = catalog;
    const input = matrix.querySelector('input[type="search"]');
    const clear = matrix.querySelector('.mx-clear');
    const empty = matrix.querySelector('.mx-empty');
    const status = matrix.querySelector('[data-catalog-status]');
    const families = Array.from(matrix.querySelectorAll('[data-mx-fam]'));
    const tabs = Array.from(matrix.querySelectorAll('[data-mx-tab]'));
    let saved = {};
    try {
      saved = JSON.parse(sessionStorage.getItem(filterKey)) || {};
    } catch (_) {}
    let family = tabs.some(tab => tab.dataset.mxTab === saved.family) ? saved.family : 'all';
    if (typeof saved.query === 'string') input.value = saved.query;

    function apply() {
      try {
        sessionStorage.setItem(filterKey, JSON.stringify({ query: input.value, family }));
      } catch (_) {}
      const query = input.value.trim();
      const key = normalize(query);
      const pieces = query.split(/\s+/).map(normalize).filter(Boolean);
      const counts = new Map();
      let total = 0;
      const candidates = entries.filter(entry => family === 'all' || entry.family === family);
      const matches = new Map(candidates.map(entry => [entry.slug, key && matchingField(entry.fields, key, pieces)]));
      const foundOwn = Array.from(matches.values()).some(Boolean);

      entries.forEach(entry => {
        let field = matches.get(entry.slug);
        let relatedLabel = '';
        if (key && !foundOwn && matches.has(entry.slug)) {
          for (const slug of entry.related) {
            const related = entriesBySlug.get(slug);
            if (!matchingField(entry.fields.concat(related.fields), key, pieces)) continue;
            field = matchingField(related.fields, key, pieces) || related.fields.find(item => pieces.some(piece => item.key.includes(piece)));
            if (field) {
              relatedLabel = '关联 ' + related.name + '：';
              break;
            }
          }
        }
        const visible = matches.has(entry.slug) && (!key || Boolean(field));
        entry.row.hidden = !visible;
        const snippet = field && (relatedLabel || !normalize(entry.name + entry.model + entry.summary).includes(key));
        entry.match.hidden = !visible || !snippet;
        entry.match.textContent = snippet ? relatedLabel + field.text : '';
        if (visible) {
          counts.set(entry.family, (counts.get(entry.family) || 0) + 1);
          total++;
        }
      });

      families.forEach(card => {
        const count = counts.get(card.dataset.mxFam) || 0;
        card.hidden = count === 0;
        card.querySelector('.mx-fam__count').textContent = count + ' 类';
      });
      empty.hidden = total !== 0;
      clear.hidden = !query;
      status.textContent = query || family !== 'all' ? (total ? '显示 ' + total + ' 项匹配内容' : '没有匹配的产品') : '';
    }

    function clearSearch() {
      input.value = '';
      input.focus();
      apply();
    }

    window.addEventListener('hn-language-change', apply);
    input.addEventListener('input', apply);
    input.addEventListener('keydown', event => {
      if (event.key === 'Escape' && input.value) {
        event.preventDefault();
        clearSearch();
      }
    });
    clear.addEventListener('click', clearSearch);
    function updateTabs() {
      tabs.forEach(button => {
        const active = button.dataset.mxTab === family;
        button.classList.toggle('is-on', active);
        button.setAttribute('aria-pressed', active ? 'true' : 'false');
      });
    }
    tabs.forEach(tab => tab.addEventListener('click', () => {
      family = tab.dataset.mxTab;
      updateTabs();
      apply();
    }));
    updateTabs();
    apply();
  }

  function urlForDetail(slug) {
    return isSingle ? '#/products!detail/' + slug : 'products.html#detail/' + slug;
  }

  function backLink() {
    const link = node('a', 'catalog-detail__back', '返回产品中心');
    link.href = isSingle ? '#/products!matrix' : 'products.html#matrix';
    link.dataset.catalogBack = '';
    return link;
  }

  function specTable(heading, values) {
    const specs = node('section', 'catalog-detail__specs');
    const table = node('table', 'catalog-detail__table');
    table.append(node('caption', '', heading));
    const rows = node('tbody');
    values.forEach(([label, value]) => {
      const row = node('tr');
      const labelCell = node('th', '', label);
      labelCell.scope = 'row';
      row.append(labelCell, node('td', '', value));
      rows.append(row);
    });
    table.append(rows);
    specs.append(table);
    return specs;
  }

  function featureSection(entry) {
    const features = node('section', 'catalog-detail__uses');
    if (entry.featureHeading === '核心功能') features.classList.add('catalog-detail__uses--core');
    features.append(node('h2', '', entry.featureHeading));
    const featureList = node('ul', 'catalog-detail__features');
    entry.features.forEach(([label, value]) => {
      const li = node('li');
      li.append(node('h3', '', label), node('p', '', value));
      featureList.append(li);
    });
    features.append(featureList);
    return features;
  }

  function productImage(entry) {
    const image = node('img', 'catalog-detail__image');
    const screen = entry.workspace || entry.screen;
    if (screen) {
      image.classList.add('catalog-detail__image--screen');
      image.src = 'assets/img/screens/' + screen + (entry.workspace ? '.webp' : '.png');
    } else {
      if (entry.photo) image.classList.add('catalog-detail__image--photo');
      image.src = window.huinengCatalogImages?.[entry.slug] || 'assets/img/catalog/' + (entry.photo || entry.slug + '.svg');
    }
    image.alt = entry.imageAlt || entry.title + '示意图';
    image.width = screen ? 1440 : 640;
    image.height = screen ? 900 : 420;
    image.decoding = 'async';
    if (entry.slug === 'rack-pc') return window.HNRackGallery.create(image);
    if (!screen) return image;

    const open = node('a', 'catalog-screen');
    open.href = image.src;
    open.dataset.viewScreen = entry.workspace || entry.slug;
    open.setAttribute('aria-label', '放大查看' + entry.caption);
    open.setAttribute('aria-haspopup', 'dialog');
    open.append(image);
    return open;
  }

  function renderDetail(catalog, entry) {
    const { view, entriesBySlug } = catalog;
    const hero = node('section', 'catalog-detail__hero');
    const wrap = node('div', 'wrap');
    wrap.append(backLink());
    hero.append(wrap);
    const title = node('h1', '', entry?.title || '没有找到对应的产品');
    title.tabIndex = -1;
    title.dataset.catalogHeading = '';
    if (!entry) {
      wrap.append(title, node('p', '', '请返回产品中心，按产品名称或型号查询。'));
      view.replaceChildren(hero);
      return;
    }

    const headline = node('div', 'catalog-detail__intro');
    const code = entry.family === 'hw' ? entry.model : entry.code || entry.model;
    headline.append(node('p', 'catalog-detail__model', code ? familyNames[entry.family] + ' / ' + code : familyNames[entry.family]), title);
    headline.append(node('p', 'catalog-detail__lead', entry.lead));
    if (entry.context[1]) {
      const context = node('div', 'catalog-detail__context');
      context.append(node('strong', '', entry.context[0]), entry.painList?.cloneNode(true) || node('p', '', entry.context[1]));
      headline.append(context);
    }
    const contact = node('a', 'btn btn--primary', entry.family === 'sv' ? '咨询这项服务' : '咨询这款产品');
    contact.href = isSingle ? '#/contact' : 'contact.html';
    headline.append(contact);
    const demo = document.querySelector('a.site-demo');
    const route = { scada: 'power/#/twin', pv: 'solar/#/twin', storage: 'storage/#/twin',
      park: 'enterprise/#/twin', configuration: 'enterprise/#/editor', 'screen-overview': 'power/#/display',
      cloud: 'enterprise/#/project-hub', operations: 'enterprise/#/workorders' };
    if (demo && Object.hasOwn(route, entry.slug)) {
      const open = node('a', 'btn btn--ghost', '在线体验 ↗');
      open.href = new URL(route[entry.slug], demo.href).href;
      open.target = '_blank';
      open.rel = 'noopener noreferrer';
      headline.append(open);
    }

    const figure = node('figure', 'catalog-detail__figure');
    figure.append(entry.gallery ? catalog.gallery : productImage(entry));
    const caption = entry.caption ?? (entry.family === 'sv' ? '服务场景示意' : '产品示意图');
    if (caption) figure.append(node('figcaption', '', caption));

    const overview = node('div', 'catalog-detail__hero-grid');
    overview.append(headline, figure);
    wrap.append(overview);

    const info = node('div', 'wrap catalog-detail__info');
    if (entry.variants) {
      info.classList.add('catalog-detail__info--variants');
      info.style.setProperty('--spec-rows', entry.variants[0].specs.length + 1);
      entry.variants.forEach(product => info.append(specTable(product.name, product.specs)));
    } else {
      info.append(specTable(entry.specHeading, entry.specs), featureSection(entry));
    }

    const linked = node('section', 'wrap catalog-detail__related');
    linked.append(node('h2', '', '关联产品与服务'));
    const links = node('ul', 'catalog-detail__related-list');
    entry.related.forEach(slug => {
      const related = entriesBySlug.get(slug);
      const item = node('li');
      const link = node('a', '', related.name);
      link.href = urlForDetail(slug);
      link.dataset.catalogLink = slug;
      item.append(link);
      links.append(item);
    });
    linked.append(links);
    view.replaceChildren(hero, info, linked);
  }

  function show(scope, slug) {
    const catalog = getCatalog(scope);
    if (!slug) {
      scope.classList.remove('catalog-showing');
      if (catalog.active !== null) document.title = titles.get(scope);
      catalog.view.hidden = true;
      catalog.active = null;
      return null;
    }
    if (catalog.active === null) titles.set(scope, document.title);
    // 兼容原监控主机详情页的收藏链接。
    const aliases = { server: 'system', 'energy-management': 'pv', microgrid: 'storage' };
    const entry = catalog.entriesBySlug.get(aliases[slug] || slug);
    if (catalog.active !== slug) renderDetail(catalog, entry);
    catalog.active = slug;
    document.title = (entry ? entry.title + (/^HN(?:-|\d)/.test(entry.model) ? ' · ' + entry.model : '') : '没有找到产品') + ' — ' + companyName;
    scope.classList.add('catalog-showing');
    catalog.view.hidden = false;
    return catalog.view;
  }

  window.huinengCatalog = { show };

  if (isSingle) {
    getCatalog(document.querySelector('.page[data-page="products"]'));
    return;
  }

  const scope = document.body;
  if (!scope.querySelector('[data-catalog-detail]')) return;
  getCatalog(scope);
  let activeSlug = null;
  let lastHash = null;
  function slugFromLocation() {
    // 旧的第三栏书签仍然对应系统总成。
    if (/^#ems(?:-title|-specs)?$/.test(window.HNPage.url().hash)) return 'system';
    return window.HNPage.url().hash.startsWith('#detail/') ? window.HNPage.url().hash.slice('#detail/'.length) || 'unknown' : null;
  }

  function catalogLinks() {
    return Array.from(scope.querySelectorAll('[data-catalog-link]'));
  }

  function focusOrigin(origin, slug) {
    const links = catalogLinks();
    const link = links[origin]?.dataset.catalogLink === slug ? links[origin] : links.find(element => element.dataset.catalogLink === slug && element.getClientRects().length);
    if (link) link.focus({ preventScroll: true });
  }

  function synchronize(focusHeading) {
    if (window.HNPage.url().hash === lastHash) return;
    lastHash = window.HNPage.url().hash;
    const slug = slugFromLocation();
    const wasShowing = Boolean(activeSlug);
    const detail = show(scope, slug);
    activeSlug = slug;
    if (detail) {
      window.scrollTo({ top: 0, behavior: 'instant' });
      if (focusHeading) detail.querySelector('[data-catalog-heading]').focus({ preventScroll: true });
      return;
    }
    if (wasShowing && history.state?.catalogList) {
      const { y, origin, slug: previous } = history.state.catalogList;
      window.scrollTo({ top: y, behavior: 'instant' });
      focusOrigin(origin, previous);
    } else if (wasShowing && window.HNPage.url().hash === '#matrix') {
      scope.querySelector('.product-matrix').scrollIntoView({ behavior: 'instant' });
    }
  }

  document.addEventListener('click', event => {
    if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey || event.defaultPrevented) return;
    const link = event.target.closest('a[data-catalog-link],a[data-catalog-back],.site-header a[href="products.html"]');
    if (!link) return;
    if (link.hasAttribute('data-catalog-back') || !link.hasAttribute('data-catalog-link')) {
      if (!activeSlug) return;
      event.preventDefault();
      const back = link.hasAttribute('data-catalog-back');
      const depth = history.state?.catalogDepth;
      if (back && depth) {
        history.go(-depth);
      } else {
        if (!back) scope.querySelector('.nav__toggle.is-open')?.click();
        window.HNPage.push({}, back ? 'products.html#matrix' : 'products.html');
        synchronize(false);
        if (!window.HNPage.url().hash) window.scrollTo({ top: 0, behavior: 'instant' });
      }
      return;
    }
    const slug = link.dataset.catalogLink;
    if (slug === activeSlug) return;
    event.preventDefault();
    if (!activeSlug) {
      history.replaceState({ ...history.state, catalogList: { y: window.scrollY, origin: catalogLinks().indexOf(link), slug } }, '');
    }
    const previousDepth = history.state?.catalogDepth;
    const depth = activeSlug ? (previousDepth ? previousDepth + 1 : 0) : 1;
    window.HNPage.push({ catalogDepth: depth }, link.href);
    synchronize(true);
  }, true);
  window.addEventListener('popstate', () => synchronize(true));
  window.addEventListener('hashchange', () => synchronize(true));
  synchronize(false);
})();

