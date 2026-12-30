/* 小汇 · 站内问答。所有查询都在访客的浏览器内完成。 */
(function () {
  'use strict';
  if (document.querySelector('.hn-help') || !window.HNMascot || !window.HNAnswer) return;

  const key = 'hn-assistant-v2:' + new URL('.', location.href).pathname;
  const phone = window.matchMedia('(max-width: 540px)');
  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)');
  const icons = {
    search: 'M17 10a7 7 0 1 1-14 0 7 7 0 1 1 14 0Zm-2 5 6 6',
    close: 'M6 6l12 12M6 18L18 6',
    arrow: 'M5 12h14m-6-6 6 6-6 6',
    previous: 'M15 5l-7 7 7 7',
    next: 'M9 5l7 7-7 7',
    send: 'M12 20V4m-7 7 7-7 7 7',
    chat: 'M21 12a8.5 8.5 0 0 1-9 8.5 11 11 0 0 1-4.2-.85L3 21l1.3-4.6A8.2 8.2 0 0 1 3 12a9 8.5 0 0 1 18 0ZM8 12h.2m3.7 0h.2m3.7 0h.2',
    trash: 'M4 6h16M9 6V3h6v3M6 6l1 15h10l1-15M10 10v7m4-7v7',
    swap: 'M20 10a8 8 0 0 0-14-3L4 9m0-5v5h5m-5 5a8 8 0 0 0 14 3l2-2m0 5v-5h-5',
    device: 'M4 5h16v6H4zM4 14h16v6H4zm3-6h.3M7 17h.3m5-9h5m-5 9h5',
    energy: 'M13 2 4 14h7l-1 8 10-12h-8Z',
    monitor: 'M3 4h18v13H3zM12 17v4m-4 0h8M6 13l4-4 3 3 5-5',
    service: 'M4 14v-3a8 8 0 0 1 16 0v7q0 3-4 3h-4M4 11h3v6H5q-2 0-2-2v-2q0-2 1-2Zm16 0h-3v6h3q1 0 1-2v-2q0-2-1-2Z',
    book: 'M5 3h10l4 4v14H5zM14 3v5h5M9 12h6m-6 4h4',
    call: 'M4 3h4l2 5-2.5 2a14 14 0 0 0 6.5 6.5l2-2.5 5 2v4q-1 2-5 1C9 19 5 15 3 8q-1-4 1-5Z'
  };
  function icon(id) {
    return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="' + icons[id] + '"/></svg>';
  }
  const groups = [
    ['网关断网后能缓存多久？', '园区电费怎么分摊？', '如何申请软件演示？', '售后多久响应？'],
    ['HN-JH 是什么设备？', '光伏电站怎么定位异常组串？', '告警怎么分级和推送？', '老设备能保留吗？'],
    ['HN-ZC 的标准屏柜尺寸是多少？', '储能电站能监测什么？', '你们有哪些项目案例？', '公司地址在哪里？']
  ];

  const help = document.createElement('div');
  help.className = 'hn-help';
  help.innerHTML = `
    <div class="hn-dock">
      <button class="hn-launch" type="button" aria-label="小汇推荐产品，可拖动换边" aria-controls="hn-chat" aria-expanded="false">
        <span class="hn-stage" aria-hidden="true"><i></i><i></i></span><span class="hn-mascot"></span>
        <span class="hn-tip" aria-hidden="true">点我看推荐，拖动可换边</span>
      </button>
      <button class="hn-badge" type="button" aria-label="打开小汇智能助手" aria-controls="hn-chat" aria-expanded="false">${icon('chat')}问小汇</button>
      <button class="hn-compact" type="button" title="缩小助手" aria-label="缩小助手">${icon('close')}</button>
    </div>
    <button type="button" class="hn-backdrop" tabindex="-1" aria-label="收起对话框"></button>
    <div class="hn-panel" id="hn-chat" role="dialog" aria-label="小汇智能助手" hidden>
      <div class="hn-head">
        <div class="hn-bar">
          <span class="hn-brand"><i></i><span>汇能智能助手</span></span>
          <button type="button" class="hn-reset hn-tool" aria-label="清空对话" title="清空对话" hidden>${icon('trash')}</button>
          <button type="button" class="hn-close hn-tool" aria-label="收起助手" title="收起助手">${icon('close')}</button>
        </div>
        <div class="hn-intro"><strong>你好，我是<span>小汇</span></strong><span class="hn-status" role="status"></span>
          <div class="hn-tools"><button class="hn-recommend" type="button">${icon('device')}推荐产品</button><button class="hn-action" type="button">${icon('swap')}看动作</button></div>
        </div>
        <div class="hn-pitch" aria-live="polite" hidden>
          <strong class="hn-pitch-title"></strong>
          <span class="hn-benefit"></span>
          <div class="hn-tools"><a class="hn-detail">查看详情 ${icon('arrow')}</a><button class="hn-next" type="button">${icon('swap')}换一款</button></div>
        </div>
        <button class="hn-actor" type="button" title="点我推荐下一款产品" aria-label="小汇推荐下一款产品"><span class="hn-stage" aria-hidden="true"><i></i><i></i></span><span class="hn-mascot"></span></button>
      </div>
      <div class="hn-scroll" tabindex="0" aria-label="问答记录">
        <div class="hn-preview" hidden></div>
        <div class="hn-ideas">
          <div class="hn-suggest-bar"><strong>你可以这样问</strong><button class="hn-refresh" type="button">${icon('swap')}换一换</button></div>
          <div class="hn-picks"></div>
        </div>
        <div class="hn-results" hidden></div>
        <div class="hn-log" role="log" aria-live="polite" aria-relevant="additions"></div>
        <div class="hn-wait" hidden aria-hidden="true"><i></i><i></i><i></i></div>
      </div>
      <div class="hn-bottom">
        <form class="hn-compose">
          <textarea rows="1" maxlength="300" aria-label="向小汇提问" placeholder="输入产品型号或你的问题…" enterkeyhint="send" autocomplete="off"></textarea>
          <button type="submit" class="hn-send" aria-label="发送问题" disabled>${icon('send')}</button>
        </form>
        <div class="hn-note"><button type="button" class="hn-mode">${icon('search')}搜原文</button><span>仅依据官网内容</span><a class="hn-contact">${icon('call')}联系业务</a></div>
      </div>
      <div class="hn-confirm" hidden><span>清空本次对话？</span><button type="button" class="hn-cancel">取消</button><button type="button" class="hn-erase">清空</button></div>
    </div>`;
  document.body.appendChild(help);
  const get = s => help.querySelector(s);
  const panel = get('.hn-panel'), launch = get('.hn-launch'), dock = get('.hn-dock');
  const input = get('textarea'), send = get('.hn-send'), scroll = get('.hn-scroll');
  const log = get('.hn-log'), ideas = get('.hn-ideas'), wait = get('.hn-wait');
  const confirmBox = get('.hn-confirm'), reset = get('.hn-reset');
  const mascot = HNMascot.create(get('.hn-actor .hn-mascot'));
  const floatingHost = get('.hn-launch .hn-mascot');
  const floating = HNMascot.create(floatingHost);
  floating.activate();
  let turns = [], busy = false, group = 0, timer, gesture;
  const states = {
    welcome: '帮你查产品、找方案、问服务',
    gateway: '我手上的是 HN-WG 采集网关',
    scada: '配电房后台 · 一次接线和负荷曲线', pv: '光伏后台 · 日间发电功率',
    storage: '储能后台 · 电量和充放电功率', park: '园区后台 · 分户计量和用能分布',
    guide: '选一个问题，或直接输入',
    thinking: '我在听，请继续说…',
    processing: '正在查阅官网资料…',
    success: '找到相关内容了，可以继续追问',
    sorry: '暂时没查到，试试换个问法'
  };
  function pose(value, label) {
    mascot.set(value);
    const actor = get('.hn-actor');
    actor.title = HNMascot.screenUrl(value) ? '点击放大手中的后台大屏' : '点我推荐下一款产品';
    actor.setAttribute('aria-label', actor.title);
    get('.hn-status').textContent = label || states[value];
  }
  function settled() {
    const last = turns.at(-1);
    if (last?.action) return last.action;
    if (last?.found && recommendations.some(item => item[0] === last.context?.key)) return last.context.key;
    return last ? (last.found ? 'success' : 'sorry') : 'welcome';
  }
  function showPicks(question) {
    const choices = question ? [question,...groups[group].slice(1)] : groups[group];
    get('.hn-picks').replaceChildren(...choices.map((text, i) => {
      const button = document.createElement('button');
      button.type = 'button';
      button.innerHTML = icon(['device','energy','monitor','service'][i]) + '<span></span>' + icon('arrow');
      button.querySelector('span').textContent = text;
      button.dataset.ask = text;
      return button;
    }));
  }
  // 只接受构建索引里的站内地址，不将问句或保存的对话直接当作 HTML。
  function address(href) {
    const match = /^(index|products|solutions|about|contact)\.html(?:#([a-z0-9-]+(?:\/[a-z0-9-]+)?)|\?subject=(software-demo))?$/.exec(href);
    return match ? href : '';
  }
  get('.hn-contact').href = address('contact.html#contact-details');

  function append(parent, tag, cls, text) {
    const el = document.createElement(tag);
    el.className = cls;
    el.textContent = text;
    parent.append(el);
    return el;
  }
  function userMessage(question) {
    log.querySelector('.hn-follow')?.remove();
    append(log, 'div', 'hn-you', question);
    ideas.hidden = true;
    reset.hidden = false;
  }
  function response(turn) {
    const entry = document.createElement('div');
    entry.className = 'hn-reply';
    const bubble = append(entry, 'div', 'hn-reply-box', '');
    append(bubble, 'div', 'hn-text', turn.text);
    const held = recommendations.find(([key]) => key === turn.action && key !== 'gateway');
    if (held) showScreen(append(bubble, 'div', 'hn-preview', ''), held[0], held[1]);
    const links = document.createElement('div');
    links.className = 'hn-sources';
    for (const source of turn.links || []) {
      let href = source.href;
      if (href === 'contact.html#contact-faq') {
        const index = HNKnowledge.faq.features.findIndex(([, answer]) => turn.text.includes(answer));
        if (index >= 0) href = 'contact.html#faq-' + (index + 1);
      }
      const url = address(href);
      if (!url) continue;
      const a = append(links, 'a', '', '');
      a.href = url;
      a.innerHTML = icon('book') + '<span></span>' + icon('arrow');
      const scope = href.includes('#detail/') ? '产品详情' : href.startsWith('solutions.html') ? '解决方案' : '';
      a.querySelector('span').textContent = scope ? scope + ' · ' + source.title : source.title;
    }
    if (links.childElementCount) bubble.append(links);
    const suggestions = turn.suggestions?.length ? turn.suggestions : groups[(group + 1) % groups.length];
    const next = append(entry, 'div', 'hn-follow', '');
    for (const q of suggestions.filter(q => q && q !== turn.question).slice(0, 2)) {
      const btn = append(next, 'button', '', q);
      btn.type = 'button';
      btn.dataset.ask = q;
    }
    if (!turn.found) {
      const find = append(next, 'button', '', '搜相关原文');
      find.type = 'button';
      find.addEventListener('click', () => setMode(true,turn.question));
    }
    log.append(entry);
  }
  function remember() {
    try { sessionStorage.setItem(key, JSON.stringify(turns)); } catch (_) { /* 隐私模式可继续使用内存对话 */ }
  }
  function restore() {
    try {
      const saved = JSON.parse(sessionStorage.getItem(key) || '[]');
      if (Array.isArray(saved) && saved.length) {
        turns = saved.slice(-15);
        turns.forEach(turn => { userMessage(turn.question); response(turn); });
      }
    } catch (_) { turns = []; log.replaceChildren(); ideas.hidden = false; reset.hidden = true; }
  }
  function resizeInput() {
    input.style.height = 'auto';
    input.style.height = Math.min(input.scrollHeight, 84) + 'px';
    send.disabled = busy || !input.value.trim();
  }
  // 原文搜索和对话共用输入框，分开保存草稿。搜索不改变问答上下文。
  const modeButton = get('.hn-mode'), results = get('.hn-results');
  let searching = false, draft = '', keywords = '';
  const placeholder = input.placeholder;
  function snippet(el, value, query) {
    const position = value.toLowerCase().indexOf(query.toLowerCase());
    if (!query || position < 0) { el.textContent = value; return; }
    el.append(value.slice(0,position));
    append(el, 'mark', '', value.slice(position,position+query.length));
    el.append(value.slice(position+query.length));
  }
  function displayMatches() {
    const words = input.value.trim();
    results.replaceChildren();
    scroll.scrollTop = 0;
    if (!words) {
      pose('guide', '输入一个词，直接查找网页原文');
      append(results, 'strong', 'hn-count','试试这些关键词');
      const example = append(results, 'div', 'hn-follow', '');
      for (const term of ['HN-WG','IEC 104','双机热备','光伏','充放电','交付周期','远程值守','案例']) {
        const btn = append(example, 'button', '', term);
        btn.type = 'button';
        btn.addEventListener('click', () => { input.value = term; resizeInput(); displayMatches(); });
      }
      return;
    }
    const matches = HNFullText.search(words);
    if (!matches.length) {
      pose('sorry', '没有找到对应原文');
      append(results,'div','hn-reply-box','试试更短的关键词，例如将“网关能接哪些设备”改成“网关”。也可以切回问答，直接向我提问。');
      return;
    }
    pose('guide','点击搜索结果查看官网原文');
    append(results,'strong','hn-count','找到 ' + matches.length + ' 处相关内容');
    for (const item of matches) {
      const url = address(item.href);
      if (!url) continue;
      const source = append(results,'a','hn-hit','');
      source.href = url;
      snippet(append(source,'strong','',''), item.title, words);
      snippet(append(source,'span','',''), item.snippet, words);
    }
  }
  function setMode(search, value) {
    if (busy || search === searching) return;
    finishPitch();
    clearTimeout(gesture);
    if (search) draft = input.value;
    else keywords = input.value;
    searching = search;
    reset.hidden = search || !turns.length;
    results.hidden = !search;
    ideas.hidden = search || !!turns.length;
    log.hidden = search;
    confirmBox.hidden = true;
    input.value = search ? (value ?? keywords) : draft;
    input.placeholder = search ? '输入关键词，搜索全站原文' : placeholder;
    input.setAttribute('aria-label', search ? '全站搜索' : '向小汇提问');
    input.enterKeyHint = search ? 'search' : 'send';
    modeButton.innerHTML = search ? icon('chat') + '回到问答' : icon('search') + '搜原文';
    send.innerHTML = icon(search ? 'search' : 'send');
    send.setAttribute('aria-label',search ? '搜索' : '发送问题');
    resizeInput();
    if (search) displayMatches();
    else {
      pose(input.value.trim() ? 'thinking' : settled());
      showLastTurn();
    }
    input.focus({preventScroll:true});
  }
  modeButton.addEventListener('click', () => setMode(!searching));
  function sendInput() {
    if (searching) {
      displayMatches();
      if (phone.matches) input.blur();
    } else ask(input.value);
  }
  function showLastTurn() {
    const last = log.lastElementChild;
    if (!last) { scroll.scrollTop = 0; return; }
    const user = last.previousElementSibling;
    scroll.scrollTop = user ? Math.max(user.offsetTop - 13,last.offsetTop - 86) : last.offsetTop - 13;
  }

  const gestures = [
    ['welcome','挥手','你好！很高兴为你服务'],
    ['guide','指路','点下方的“搜原文”就能查网页'],
    ['thinking','思考','让我想一想…'],
    ['processing','查阅','正在翻阅资料…'],
    ['success','点赞','给你点个赞！'],
    ['sorry','鞠躬','谢谢你的耐心！']
  ];
  let step = 0;
  function gestureAnswer(question, context) {
    const q = question.replace(/[，。！？、 ?!]/g,'');
    const showing = /手上|手里|手中|拿着|举着|托着/.test(q) && /什么|哪款|哪个/.test(q);
    const display = /展示|想看|看看|看下|看一看|看一下|拿出|拿个|拿起|拿来|拿取|举|托|演示一下|换成|切到|切换|来个|换个/.test(q);
    const kind = /光伏|太阳能|HN-?PV/i.test(q) ? 'pv' : /储能|电池|HN-?EMS/i.test(q) ? 'storage'
      : /园区|分户/.test(q) ? 'park' : /配电|电气|SCADA/i.test(q) ? 'scada' : '';
    if (/一屏总览/.test(q) || (!kind && /监控大屏/.test(q) && !/手上|手里|手中|拿|托|举|换成|切换/.test(q))) return null;
    const current = recommendations.find(item => item[0] === context?.key);
    const explicit = /后台|大屏|看板|界面|屏幕|平台/.test(q);
    const another = /^(?:请|再|帮我|给我|小汇)*(?:换一款|换一个|下一个|换个后台|换一款后台|下一个后台)[吧呀]?$/.test(q);
    const other = current && recommendations[recommendations.indexOf(current) + 1]?.[0];
    const id = kind || (another ? (other || 'scada') : explicit && (!current || current[0] === 'gateway') ? 'scada' : current?.[0]);
    if (id && id !== 'gateway' && (showing || another || (display && (kind || explicit) && !/网关|如何|怎么|哪些|能否|能不能|支持|多久|报价/.test(q)))) {
      const [,title,benefit,first] = recommendations.find(item => item[0] === id);
      return { action:id, found:true, context:{key:id},
        text:'我手上展示的是' + title + '的示意画面。' + benefit + '。',
        links:[{title, href:HNKnowledge[id].href}], suggestions:[first, '换成' + ({scada:'光伏后台',pv:'储能后台',storage:'园区后台',park:'配电房后台'})[id]] };
    }
    if (showing || /拿.*(产品|网关)|展示.*网关|举.*网关|托.*网关|换成.*网关/.test(question)) {
      return {action:'gateway', found:true, context:{key:'gateway'},text:'我手上的是 HN-WG 采集网关。它把现场仪表的数据送到后台，断网时还能在本地缓存 30 天。', links:[{title:'采集网关',href:HNKnowledge.gateway.href}],suggestions:['网关能接多少台设备？','网关支持哪些协议？']};
    }
    const actions = gestures.map(([,name]) => name);
    const index = [/挥挥手|挥手|招手|打个招呼/,/指个路|指路/,/思考一下|思考/,/查阅资料|翻资料|查阅/,/点个赞|点赞|赞一个/,/鞠个躬|鞠躬/]
      .findIndex(pattern => pattern.test(q));
    const all = /^(小汇)?(你|你会|你有|你会做|你能做|你都有)?(什么|哪些|几个|有几种|几种)?动作$/.test(q);
    if (!all && !(index >= 0 && /^(小汇)?(请|给我|帮我|来个|来|给我来个|跟我|向我|你会|你能)?(挥挥手|挥手|招手|打个招呼|指个路|指路|思考一下|思考|查阅资料|翻资料|查阅|点个赞|点赞|赞一个|鞠个躬|鞠躬)(吗|吧|呀)?$/.test(q))) return null;
    const [action, , label] = gestures[all ? 0 : index];
    return {text:all ? '我会' + actions.join('、') + '。点“看动作”可以依次查看，还可以说“拿出网关”或“展示光伏后台”。' : label,
      action, links:[], context: turns.at(-1)?.context, found:true,
      suggestions:[actions[(index + 1) % 6],actions[(index + 2) % 6]]};
  }
  function ask(raw) {
    const question = raw.trim().slice(0,300);
    if (busy || !question) return;
    const context = pitch.hidden ? turns.at(-1)?.context : { key:recommendations[Number(pitch.dataset.index)][0] };
    finishPitch();
    confirmBox.hidden = true;
    clearTimeout(gesture);
    busy = modeButton.disabled = true;
    userMessage(question);
    input.value = '';
    resizeInput();
    wait.hidden = false;
    scroll.scrollTop = scroll.scrollHeight;
    pose('thinking', '让我想一想…');
    timer = setTimeout(() => {
      pose('processing');
      let result;
      try { result = gestureAnswer(question, context) || HNAnswer.ask(question, context || null); }
      catch (error) {
        console.error('站内检索出错',error);
        result = { found: false, text: '这次查询没能完成，可以换个关键词重试，或直接联系业务人员。', links: [{ title: '联系方式',href: 'contact.html#contact-details' }] };
      }
      timer = setTimeout(() => {
        busy = modeButton.disabled = false;
        wait.hidden = true;
        const turn = { question, text: result.text, found: !!result.found, context: result.context,
          links: result.links, suggestions: result.suggestions, action: result.action };
        turns.push(turn);
        if (turns.length > 15) { turns.shift(); log.firstElementChild.remove(); log.firstElementChild.remove(); }
        remember();
        response(turn);
        pose(input.value.trim() ? 'thinking' : settled());
        resizeInput();
        showLastTurn();
      }, reduce.matches ? 0 : 480);
    }, reduce.matches ? 0 : 300);
  }
  function viewport() {
    const v = window.visualViewport;
    if (panel.hidden || !v || !phone.matches) return;
    panel.style.setProperty('--visible-height', v.height + 'px');
    panel.style.setProperty('--visible-top', v.offsetTop + 'px');
  }
  function toggle(open, focus = true) {
    clearTimeout(gesture);
    panel.hidden = !open;
    dock.hidden = open;
    launch.setAttribute('aria-expanded', String(open));
    get('.hn-badge').setAttribute('aria-expanded',String(open));
    (open ? mascot : floating).activate();
    finishPitch();
    clearTimeout(idleTimer);
    confirmBox.hidden = true;
    help.classList.toggle('is-open', open);
    if (open) {
      if (searching) displayMatches();
      else if (!busy) pose(input.value.trim() ? 'thinking' : settled());
      mascot.play();
      viewport();
      resizeInput();
      scroll.scrollTop = 0;
      if (!searching) showLastTurn();
      (phone.matches ? get('.hn-close') : input).focus({ preventScroll: true });
    } else {
      pointerOver = false;
      idle();
      if (focus) launch.focus({ preventScroll: true });
    }
  }

  const recommendations = [
    ['gateway','智能采集网关','断网时先缓存，联网后自动补传','采集网关断网后能缓存多久？'],
    ['scada','配电房后台','实时查看开关状态，分级推送告警','电气监控后台怎么分级推送告警？'],
    ['pv','光伏电站后台','对比组串电流，排查发电量下降原因','光伏发电量下降怎么排查？'],
    ['storage','储能电站后台','监测电池状态，核对充放电计划','储能充放电计划怎么核对？'],
    ['park','园区能源管理','分户计量，自动分摊公共电费','园区公共电费怎么分摊？']
  ];
  const pitch = get('.hn-pitch'), preview = get('.hn-preview');
  function startIndex() {
    // 在方案和产品页面先展示访客正在查看的设备或对应软件。
    const slug = window.HNPage.url().hash.match(/(?:detail\/|--|!|#)(power|pv|park|storage|scada|gateway)$/)?.[1];
    const active = document.querySelector('.screen__panel.is-active');
    const screen = active?.getClientRects().length && active.getBoundingClientRect().bottom > 0
      ? {distribution:'scada',solar:'pv',storage:'storage'}[active.id.split('-').pop()] : null;
    const key = slug === 'power' ? 'scada' : (slug || screen);
    return Math.max(0, recommendations.findIndex(item => item[0] === key));
  }
  function finishPitch() {
    if (pitch.hidden) return;
    pitch.hidden = true;
    preview.hidden = true;
    preview.replaceChildren();
    get('.hn-intro').hidden = false;
    get('.hn-brand span').textContent = '汇能智能助手';
    showPicks();
  }
  // 原生模态框隔离焦点。退出后由浏览器把焦点交还入口，原对话和页面不变。
  const viewer = document.createElement('dialog');
  viewer.className = 'hn-viewer';
  viewer.setAttribute('aria-labelledby', 'hn-viewer-title');
  viewer.innerHTML = `
    <div class="hn-viewer-bar">
      <strong id="hn-viewer-title" aria-live="polite" aria-atomic="true"></strong>
      <div class="hn-view-nav" role="group" aria-label="切换监控场景" hidden>
        <button type="button" class="hn-view-prev" aria-label="上一张大屏" aria-keyshortcuts="ArrowLeft">${icon('previous')}</button>
        <div class="hn-view-sites"></div>
        <button type="button" class="hn-view-next" aria-label="下一张大屏" aria-keyshortcuts="ArrowRight">${icon('next')}</button>
      </div>
      <button type="button" class="hn-view-alternate" hidden></button>
      <button type="button" data-scale="-1" aria-label="缩小画面">−</button>
      <button type="button" data-scale="0" aria-label="恢复适合窗口的大小">100%</button>
      <button type="button" data-scale="1" aria-label="放大画面">+</button>
      <button type="button" autofocus class="hn-viewer-close" aria-label="关闭大屏">${icon('close')}</button>
    </div>
    <div class="hn-viewport" tabindex="0" aria-label="后台大屏，放大后可以滚动查看"></div>`;
  document.body.append(viewer);
  const canvas = viewer.querySelector('.hn-viewport');
  const levels = [1,1.5,2,2.5,3];
  let zoom = 0;
  function zoomTo(index) {
    const x = (canvas.scrollLeft + canvas.clientWidth / 2) / canvas.scrollWidth;
    const y = (canvas.scrollTop + canvas.clientHeight / 2) / canvas.scrollHeight;
    zoom = Math.max(0, Math.min(levels.length - 1, index));
    const factor = levels[zoom];
    canvas.style.setProperty('--magnify', factor);
    viewer.querySelector('[data-scale="0"]').textContent = Math.round(factor * 100) + '%';
    viewer.querySelector('[data-scale="-1"]').disabled = zoom === 0;
    viewer.querySelector('[data-scale="1"]').disabled = zoom === levels.length - 1;
    canvas.scrollLeft = canvas.scrollWidth * x - canvas.clientWidth / 2;
    canvas.scrollTop = canvas.scrollHeight * y - canvas.clientHeight / 2;
  }
  const alternate = viewer.querySelector('.hn-view-alternate');
  const navigation = viewer.querySelector('.hn-view-nav');
  const sites = viewer.querySelector('.hn-view-sites');
  let gallery = null, swipe = null;
  const views = {
    scada: ['配电房', '三维看板', '监控大屏'],
    pv: ['光伏电站', '三维看板', '光伏监控'],
    storage: ['储能电站', '三维看板', '储能监控'],
    park: ['园区', '三维看板'],
    project: ['综合站', '项目总览'],
    devices: ['综合站', '设备台账'],
    history: ['综合站', '历史趋势'],
    orders: ['综合站', '工单中心'],
    reports: ['综合站', '运行报表'],
    editor: ['综合站', '组态工作台']
  };
  function renderScreen(id, detail) {
    if (gallery) {
      gallery.detail = detail;
      Array.from(sites.children).forEach((button, i) => {
        button.setAttribute('aria-pressed', String(i === gallery.index));
      });
    }
    const [site, first, second] = views[id];
    const img = HNMascot.dashboard(id, detail);
    const title = site + ' · ' + (detail ? second : first);
    img.alt = title + '界面截图';
    viewer.querySelector('strong').textContent = title;
    alternate.hidden = !second;
    alternate.textContent = second ? (detail ? first : second) : '';
    alternate.onclick = () => renderScreen(id, !detail);
    canvas.replaceChildren(img);
    if (!viewer.open) viewer.showModal();
    zoomTo(0);
    canvas.scrollTo(0, 0);
  }
  function selectScene(index) {
    if (!gallery) return;
    const count = gallery.links.length;
    const next = (index + count) % count;
    if (next === gallery.index) return;
    gallery.index = next;
    renderScreen(gallery.links[next].dataset.viewScreen, gallery.detail);
  }
  function stepScene(direction) {
    if (gallery) selectScene(gallery.index + direction);
  }
  navigation.querySelector('.hn-view-prev').onclick = () => stepScene(-1);
  navigation.querySelector('.hn-view-next').onclick = () => stepScene(1);

  function enlarge(id, detail = false, source = null) {
    if (!Object.hasOwn(views, id) || viewer.open) return;
    clearTimeout(idleTimer);
    // 只为一屏总览启用场景切换，顺序与详情页轮播一致。
    const carousel = source?.closest('.catalog-detail [data-screen-carousel]');
    if (detail && carousel) {
      const links = Array.from(carousel.querySelectorAll('a[data-view-detail]'));
      gallery = { links, index: links.indexOf(source), detail };
      links.forEach((link, i) => {
        const button = append(sites, 'button', '', views[link.dataset.viewScreen][0]);
        button.type = 'button';
        button.onclick = () => selectScene(i);
      });
      navigation.hidden = false;
    }
    renderScreen(id, detail);
  }

  // 整图时横滑换场景。放大细节时保留浏览器的双向滚动和双指缩放。
  canvas.addEventListener('touchstart', event => {
    swipe = gallery && !zoom && event.touches.length === 1 ? event.touches[0] : null;
  }, { passive: true });
  canvas.addEventListener('touchmove', event => {
    if (!swipe || zoom || !event.cancelable || event.touches.length !== 1) return;
    const { clientX, clientY } = event.touches[0];
    if (Math.abs(clientX - swipe.clientX) > Math.abs(clientY - swipe.clientY) * 1.25) event.preventDefault();
  }, { passive: false });
  canvas.addEventListener('touchcancel', () => { swipe = null; });
  canvas.addEventListener('touchend', event => {
    const start = swipe;
    swipe = null;
    if (!start || zoom || event.touches.length) return;
    const end = event.changedTouches[0];
    const dx = end.clientX - start.clientX;
    const dy = end.clientY - start.clientY;
    if (Math.abs(dx) < 45 || Math.abs(dx) < Math.abs(dy) * 1.25) return;
    if (event.cancelable) event.preventDefault();
    stepScene(dx < 0 ? 1 : -1);
  }, { passive: false });

  document.addEventListener('click', event => {
    const link = event.target.closest('a[data-view-screen]');
    if (!link || event.defaultPrevented || event.button !== 0 || event.ctrlKey || event.metaKey ||
        event.shiftKey || event.altKey || !viewer.showModal) return;
    event.preventDefault();
    enlarge(link.dataset.viewScreen, link.hasAttribute('data-view-detail'), link);
  });
  viewer.addEventListener('click', event => {
    const scale = event.target.closest('[data-scale]');
    if (scale) {
      const direction = Number(scale.dataset.scale);
      zoomTo(direction ? zoom + direction : 0);
    } else if (event.target.closest('.hn-viewer-close') || event.target === viewer) viewer.close();
    else if (event.target === canvas.firstElementChild) zoomTo(zoom ? 0 : 2);
  });
  viewer.addEventListener('close', () => {
    canvas.replaceChildren();
    swipe = null;
    if (gallery) {
      const link = gallery.links[gallery.index];
      const slide = link.closest('[role="tabpanel"]');
      if (link.isConnected && slide && !slide.classList.contains('is-active')) {
        // 交还焦点时让轮播自身更新选项、播放计时与无障碍状态。
        document.getElementById(slide.getAttribute('aria-labelledby'))?.click();
        link.focus({ preventScroll: true });
      }
      sites.replaceChildren();
      navigation.hidden = true;
      gallery = null;
    }
    if (panel.hidden) idle();
  });
  viewer.addEventListener('keydown', event => {
    if (event.ctrlKey || event.metaKey || event.altKey || event.isComposing) return;
    if (gallery && (event.key === 'ArrowLeft' || event.key === 'ArrowRight')) {
      event.preventDefault();
      stepScene(event.key === 'ArrowLeft' ? -1 : 1);
    } else if (['+','=','-','0'].includes(event.key)) {
      event.preventDefault();
      zoomTo(event.key === '0' ? 0 : zoom + (event.key === '-' ? -1 : 1));
    }
  });
  function showScreen(container, id, title) {
    const open = append(container, 'button', 'hn-preview-open', '');
    open.type = 'button';
    open.setAttribute('aria-label', '放大查看' + title);
    open.setAttribute('aria-haspopup','dialog');
    const header = append(open, 'span', 'hn-preview-label', '');
    append(header, 'strong', '', title);
    const hint = append(header, 'span', '', '点击放大');
    hint.insertAdjacentHTML('afterbegin', '<svg viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.7" aria-hidden="true"><path d="M3 8V3h5m4 0h5v5m0 4v5h-5m-4 0H3v-5"/></svg>');
    open.append(HNMascot.dashboard(id));
    open.addEventListener('click', () => enlarge(id));
  }
  function present(index) {
    if (busy) return;
    if (searching) setMode(false);
    clearTimeout(gesture);
    confirmBox.hidden = true;
    const [id,title,description,question] = recommendations[index];
    const item = HNKnowledge[id];
    pitch.dataset.index = index;
    get('.hn-intro').hidden = true;
    get('.hn-brand span').textContent = '小汇推荐 · ' + (item.code || '园区方案');
    get('.hn-pitch-title').textContent = title;
    get('.hn-benefit').textContent = description;
    get('.hn-detail').href = address(item.href);
    get('.hn-next').setAttribute('aria-label', '换一款，当前是' + title);
    pitch.hidden = false;
    if (!reduce.matches) pitch.animate([{opacity:0,transform:'translateY(5px)'},{opacity:1,transform:'none'}], {duration:230});
    preview.hidden = id === 'gateway';
    preview.replaceChildren();
    if (!preview.hidden) showScreen(preview, id, title);
    scroll.scrollTop = 0;
    pose(id);
    mascot.play();
    // 首条问题跟随产品，避开同一组里已有的同类提问。
    if ((group === 0 && id === 'park') || (group === 1 && ['scada','pv'].includes(id)) ||
        (group === 2 && id === 'storage')) group = (group + 1) % groups.length;
    showPicks(question);
  }
  function nextProduct() {
    const held = recommendations.findIndex(item => item[0] === get('.hn-actor .hn-mascot').dataset.pose);
    const current = pitch.hidden ? held : Number(pitch.dataset.index);
    const index = current < 0 ? startIndex() : (current + 1) % recommendations.length;
    present(index);
  }
  get('.hn-actor').addEventListener('click', () => {
    const screen = get('.hn-actor .hn-tablet');
    if (screen) enlarge(screen.dataset.screen);
    else nextProduct();
  });
  get('.hn-next').addEventListener('click', nextProduct);
  get('.hn-recommend').addEventListener('click', nextProduct);

  // 待机时交替招手、琢磨问题、翻阅手中的平板和展示样机。离开标签页就暂停。
  const resting = [['welcome',5500],['thinking',2900],['processing',3100],['welcome',6200],['showcase',4700],['success',2000]];
  let idleTimer, pointerOver = false, showcase = 0;
  function offeredIndex() {
    const held = floatingHost.dataset.pose;
    const index = recommendations.findIndex(item => item[0] === held);
    return index < 0 ? startIndex() : index;
  }
  function idle(index = 0) {
    clearTimeout(idleTimer);
    if (document.hidden || !panel.hidden || pointerOver || viewer.open) return;
    const [poseName, duration] = resting[index];
    floating.set(poseName === 'showcase' ? recommendations[(showcase++) % recommendations.length][0] : poseName);
    if (poseName === 'welcome') floating.play();
    if (reduce.matches || dock.classList.contains('is-small')) return;
    idleTimer = setTimeout(() => idle((index + 1) % resting.length), duration);
  }
  document.addEventListener('visibilitychange', () => {pointerOver = false; idle();});
  reduce.addEventListener('change', () => idle());

  let drag = null, dragged = false;
  // 浮在大屏上方，碰到轮播按钮或演示链接时只上移助手。用未移动的外框做碰撞判断。
  const controls = document.querySelector('.screen__controls');
  const demo = document.querySelector('.screen__demo');
  const lead = document.querySelector('.hero__lead');
  const actions = document.querySelector('.hero__actions');
  const productHighlights = document.querySelectorAll('#products .product-section-title, #products .product__visual--screen, .workflow-stage [role=tabpanel] img');
  function placeDock() {
    if (!controls || !demo || !panel.hidden || drag) return;
    const area = help.getBoundingClientRect();
    const row = controls.getBoundingClientRect();
    let dy = 0, peek = false;
    if (phone.matches && row.width && lead && actions && !help.classList.contains('is-left') && !dock.classList.contains('is-small')) {
      const middle = innerHeight / 2;
      const text = lead.getBoundingClientRect(), buttons = actions.getBoundingClientRect();
      if (text.top < middle + 80 && buttons.bottom > middle - 80) {
        // 优先用按钮右侧空位。短屏或按钮排满一行时，头像靠在正文旁的行间空白。
        const room = innerWidth - actions.lastElementChild.getBoundingClientRect().right;
        const beside = room >= 110;
        peek = !beside || text.bottom + 80 > innerHeight * .64 || innerWidth <= 430;
        const gap = room >= 60 ? (buttons.top + buttons.bottom) / 2 : (text.bottom + buttons.top) / 2;
        const y = peek ? (gap <= innerHeight * .64 ? gap : text.top - 10) : Math.max(middle, text.bottom + 80);
        dy = Math.round(Math.max(innerHeight * .34, y) - middle);
      }
      for (const item of productHighlights) {
        const box = item.getBoundingClientRect();
        if (!box.height || box.top >= middle + 80 || box.bottom <= middle - 80) continue;
        peek = true;
        const above = item.matches('h2') || box.top + box.bottom > innerHeight;
        dy = Math.round((above ? box.top - 30 : box.bottom + 36) - middle);
      }
    }
    dock.classList.toggle('is-peek', peek);
    if (row.width && area.left < row.right && area.right > row.left &&
        area.bottom + 14 > row.top && area.top < demo.getBoundingClientRect().bottom + 10) {
      dy = Math.round(Math.max(Math.min(92,area.top) - area.top, row.top - area.bottom - 14));
    }
    const style = help.style;
    if (dy) style.setProperty('--hn-dock-y', dy + 'px');
    else style.removeProperty('--hn-dock-y');
  }
  // 窄屏产品导航经过悬浮入口时，把头像收进导航与示意图之间的留白。
  const productLinks = document.querySelector('.product-hero__links');
  if (productLinks) {
    const detail = document.querySelector('[data-catalog-detail]');
    function avoidProductLinks() {
      const links = productLinks.getBoundingClientRect();
      const middle = innerHeight / 2;
      const near = phone.matches && links.width > 0 && links.top < middle + 90 && links.bottom > middle - 90;
      const action = phone.matches && !links.width && !help.classList.contains('is-left') && detail?.querySelector('.catalog-screen')
        ? detail.querySelector('.catalog-detail__intro .btn')?.getBoundingClientRect()
        : null;
      // 手机详情页将入口收至咨询按钮旁，避免遮住正文和大屏。
      const beside = action && Math.abs(action.top - middle) < 138;
      const gallery = phone.matches && !links.width && !beside
        ? detail?.querySelector('[data-screen-carousel]')?.closest('figure')?.getBoundingClientRect()
        : null;
      const overGallery = gallery && gallery.top < middle + 90 && gallery.bottom > middle - 90;
      dock.classList.toggle('is-peek', Boolean(near || beside || overGallery));
      let y = near ? links.bottom + 28 : beside ? action.top + action.height / 2 : middle;
      if (overGallery) y = gallery.top + gallery.bottom > innerHeight ? gallery.top - 30 : gallery.bottom + 30;
      if (y !== middle) help.style.setProperty('--hn-dock-y', Math.round(y - middle) + 'px');
      else help.style.removeProperty('--hn-dock-y');
    }
    window.addEventListener('scroll', avoidProductLinks, {passive:true});
    window.addEventListener('resize', avoidProductLinks);
    const observer = new ResizeObserver(avoidProductLinks);
    observer.observe(productLinks);
    if (detail) observer.observe(detail);
    avoidProductLinks();
  }
  if (controls && demo) {
    window.addEventListener('scroll', placeDock, {passive:true});
    window.addEventListener('resize', placeDock);
    const observer = new ResizeObserver(placeDock);
    observer.observe(help);
    observer.observe(controls);
    observer.observe(controls.parentElement);
    if (actions) observer.observe(actions);
  }

  // 拖到屏幕另一侧即可让开正文。鼠标或触屏拖动都不触发随后一次点击。
  launch.addEventListener('pointerdown', e => {
    dragged = false;
    if (e.button !== 0 || !e.isPrimary) return;
    const rect = dock.getBoundingClientRect();
    drag = { id:e.pointerId, x:e.clientX, y:e.clientY, offsetX:e.clientX-rect.left, offsetY:e.clientY-rect.top };
    launch.setPointerCapture(e.pointerId);
  });
  launch.addEventListener('pointermove', e => {
    if (!drag || e.pointerId !== drag.id) return;
    if (!dragged && Math.hypot(e.clientX-drag.x,e.clientY-drag.y) < 7) return;
    dragged = true;
    dock.classList.add('is-moving');
    const x = Math.max(14, Math.min(innerWidth-dock.offsetWidth-14,e.clientX-drag.offsetX));
    const y = Math.max(12, Math.min(innerHeight-dock.offsetHeight-12,e.clientY-drag.offsetY));
    const rect = help.getBoundingClientRect();
    dock.style.transform = 'translate(' + (x - rect.left) + 'px,' + (y - rect.top) + 'px)';
  });
  function drop(e) {
    if (!drag || drag.id !== e.pointerId) return;
    drag = null;
    if (!dragged) return;
    dock.style.transform = '';
    dock.classList.remove('is-moving');
    help.classList.toggle('is-left',e.clientX < innerWidth / 2);
    placeDock();
  }
  launch.addEventListener('pointerup',drop);
  launch.addEventListener('pointercancel',drop);

  launch.addEventListener('click', event => {
    if (event.detail && dragged) { dragged = false; return; }
    const compact = dock.classList.contains('is-small');
    if (compact) {
      dock.classList.remove('is-small');
      launch.setAttribute('aria-label','小汇推荐产品，可拖动换边');
    }
    const held = floatingHost.querySelector('.hn-tablet');
    if (held && event.detail && !compact && !dock.classList.contains('is-peek')) {
      const box = held.getBoundingClientRect();
      if (event.clientX >= box.left && event.clientX <= box.right && event.clientY >= box.top && event.clientY <= box.bottom) {
        enlarge(held.dataset.screen);
        return;
      }
    }
    const offer = offeredIndex();
    toggle(true);
    if (!compact && !busy && !searching) present(offer);
  });
  get('.hn-badge').addEventListener('click', () => toggle(true));
  launch.addEventListener('pointerenter', e => {
    if (e.pointerType === 'touch' || dock.classList.contains('is-small')) return;
    pointerOver = true;
    clearTimeout(idleTimer);
    const offer = recommendations[offeredIndex()][0];
    floating.set(offer);
    get('.hn-tip').textContent = offer === 'gateway' ? '点我看推荐，拖动可换边' : '点屏幕放大，点我看推荐';
  });
  launch.addEventListener('pointerleave', () => { pointerOver = false; idle(); });
  get('.hn-compact').addEventListener('click', () => {
    dock.classList.add('is-small');
    launch.setAttribute('aria-label','打开小汇智能助手');
    pointerOver = false;
    idle();
    launch.focus({ preventScroll: true });
  });
  get('.hn-close').addEventListener('click', () => toggle(false));
  // 在面板更新推荐内容前判断点击路径，手机遮罩和桌面空白处均可收起。
  document.addEventListener('click', event => {
    if (panel.hidden || viewer.open) return;
    const path = event.composedPath();
    if (!path.includes(panel) && !path.includes(dock)) toggle(false, false);
  }, true);
  get('.hn-action').addEventListener('click', () => {
    if (busy) return;
    clearTimeout(gesture);
    const [action, , label] = gestures[step];
    step = (step + 1) % gestures.length;
    pose(action, label);
    mascot.play();
    gesture = setTimeout(() => searching ? displayMatches() : pose(input.value.trim() ? 'thinking' : settled()), 2100);
  });
  get('.hn-refresh').addEventListener('click', () => {
    clearTimeout(gesture);
    finishPitch();
    group = (group + 1) % groups.length;
    showPicks();
    pose('guide');
    mascot.play();
  });
  get('.hn-picks').addEventListener('pointerover', () => { if (!busy && pitch.hidden) pose('guide'); });
  get('.hn-picks').addEventListener('pointerleave', () => {
    if (!busy && !turns.length && pitch.hidden) pose(input.value.trim() ? 'thinking' : 'welcome');
  });
  reset.addEventListener('click', () => {
    confirmBox.hidden = false;
    get('.hn-cancel').focus();
  });
  get('.hn-cancel').addEventListener('click', () => { confirmBox.hidden = true; reset.focus(); });
  get('.hn-erase').addEventListener('click', () => {
    clearTimeout(timer);
    clearTimeout(gesture);
    busy = modeButton.disabled = false;
    draft = keywords = '';
    finishPitch();
    group = step = 0;
    showPicks();
    results.replaceChildren();
    turns = [];
    remember();
    log.replaceChildren();
    wait.hidden = confirmBox.hidden = reset.hidden = true;
    ideas.hidden = false;
    input.value = '';
    resizeInput();
    pose('welcome');
    get('.hn-refresh').focus({ preventScroll: true });
  });
  function openFaq() {
    const match = /(?:!|#)faq-([1-4])$/.exec(window.HNPage.url().hash);
    if (!match) return;
    const items = document.querySelectorAll('.faq__item');
    items.forEach((item, i) => item.classList.toggle('is-open', i + 1 === Number(match[1])));
  }
  panel.addEventListener('click', event => {
    const btn = event.target.closest('[data-ask]');
    if (btn) {
      ask(btn.dataset.ask);
      if (!phone.matches) input.focus({ preventScroll: true });
      return;
    }
    const a = event.target.closest('a');
    if (!a || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
    toggle(false, false);
    // 多页版在产品详情内返回产品矩阵时交给目录自身的 hashchange 处理。
    if (document.body.classList.contains('catalog-showing') && a.hash === '#matrix') event.stopPropagation();
    if (/faq-\d$/.test(a.hash)) setTimeout(openFaq);
  });
  window.addEventListener('hashchange', openFaq);
  window.addEventListener('popstate', openFaq);
  window.addEventListener('pageshow', event => {
    if (event.persisted && !busy) {
      log.replaceChildren(); turns = []; ideas.hidden = false; reset.hidden = true;
      restore();
      if (searching) ideas.hidden = reset.hidden = true;
    }
  });
  document.addEventListener('keydown', event => {
    if (panel.hidden || viewer.open || event.isComposing) return;
    if (event.key === 'Escape') {
      if (!confirmBox.hidden) get('.hn-cancel').click();
      else if (searching) setMode(false);
      else toggle(false);
    }
    if (event.key === 'Tab' && phone.matches) {
      const controls = Array.from(panel.querySelectorAll('button:not(:disabled),textarea,a,[tabindex="0"]')).filter(el => el.getClientRects().length);
      if (event.shiftKey && document.activeElement === controls[0]) { event.preventDefault(); controls.at(-1).focus(); }
      else if (!event.shiftKey && document.activeElement === controls.at(-1)) { event.preventDefault(); controls[0].focus(); }
    }
  });
  input.addEventListener('input', () => {
    clearTimeout(gesture);
    resizeInput();
    if (searching) displayMatches();
    else if (!busy && pitch.hidden) pose(input.value.trim() ? 'thinking' : settled());
  });
  input.addEventListener('keydown', event => {
    if (event.key === 'Enter' && !event.shiftKey && !event.isComposing && event.keyCode !== 229) {
      event.preventDefault();
      sendInput();
    }
  });
  get('form').addEventListener('submit', event => { event.preventDefault(); sendInput(); });
  window.visualViewport?.addEventListener('resize', viewport);
  window.visualViewport?.addEventListener('scroll', viewport);
  showPicks();
  restore();
  openFaq();
  document.body.classList.add('hn-enabled');
  placeDock();
  idle();
})();
