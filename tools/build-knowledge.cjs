/* Run node tools/build-knowledge.cjs after changing any public page or catalog. */
'use strict';
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const assert = require('node:assert/strict');
const file = name => path.resolve(__dirname, '..', 'public', name);
const read = name => fs.readFileSync(file(name), 'utf8').replace(/\r\n/g,'\n');

// A small reader for the site's balanced, hand-authored markup. Skip decorative
// artwork but keep dashboard text separately, always identified as example data.
function parse(source) {
  const stack = [{ children: [] }];
  const markup = source.replace(/<!--[\s\S]*?-->|<(script|style|head)\b[^>]*>[\s\S]*?<\/\1>/gi, '')
    .replace(/<svg\b[^>]*>[\s\S]*?<\/svg>/gi, svg =>
      [...svg.matchAll(/<text\b[^>]*>([\s\S]*?)<\/text>/gi)].map(m => '<sample>' + m[1].replace(/<[^>]+>/g, '') + '</sample>').join(''));
  for (const [part] of markup.matchAll(/<[^>]+>|[^<]+/g)) {
    const current = stack.at(-1);
    if (!part.startsWith('<')) { current.children.push(part); continue; }
    const tag = part.match(/^<\/?([a-z0-9-]+)/i)?.[1];
    if (!tag) continue;
    if (part[1] === '/') {
      const j = stack.findLastIndex(n => n.tag === tag);
      if (j > 0) stack.length = j;
      continue;
    }
    const attr = Object.fromEntries([...part.matchAll(/([\w-]+)=["']([^"']*)["']/g)].map(m => [m[1],m[2]]));
    const node = { tag, attr, children: [] };
    current.children.push(node);
    if (!/^(br|img|input|source|hr|link|meta|wbr|area)$/.test(tag) && !part.endsWith('/>')) stack.push(node);
  }
  return stack[0];
}
function all(parent, key) {
  const out = [];
  function visit(node) {
    for (const n of node?.children || []) {
      if (typeof n === 'string') continue;
      if (key.startsWith('.') ? n.attr.class?.split(/\s+/).includes(key.slice(1)) :
          key.startsWith('#') ? n.attr.id === key.slice(1) : n.tag === key) out.push(n);
      visit(n);
    }
  }
  visit(parent);
  return out;
}
const one = (node,key) => all(node,key)[0];
function txt(node) {
  if (typeof node === 'string') return node;
  if (!node) return '';
  if (node.attr?.['data-count']) return node.attr['data-count'] + (node.attr['data-suffix'] || '');
  return node.children.map(txt).join('').replace(/\s+/g,' ').replace(/&nbsp;/g,' ').replace(/&amp;/g,'&').trim();
}
const get = (node,key) => txt(one(node,key));
const list = (node,key) => all(node,key).map(txt).filter(Boolean);
const pairs = (node,key,a,b) => all(node,key).map(n => [get(n,a),get(n,b)]);
const homePage = read('index.html');
const pages = Object.fromEntries(['index','products','solutions','contact','about'].map(k => [k,parse(k === 'index' ? homePage : read(k + '.html'))]));
const {index,products,solutions,contact,about} = pages;
const docs = {};
function add(key,title,destination,lead='',features=[],specs=[],other={}) {
  const [page,anchor] = destination.split('#');
  assert(!anchor || anchor.startsWith('detail/') || one(pages[page],'#'+anchor), 'Missing section '+destination);
  const hash = anchor ? '#'+anchor : '';
  docs[key] = {title, href:page+'.html'+hash, lead, features, specs, ...other};
}

// Read only the two literal definitions from our own catalog. Browser routing,
// session storage and the DOM-dependent rendering code never run in the build.
const catalog = read('assets/js/catalog.js');
function literal(pattern) {
  const match = catalog.match(pattern);
  assert(match, 'catalog.js layout changed, check the extraction pattern');
  return vm.runInNewContext('(' + match[1] + ')',Object.create(null),{timeout:1000});
}
const definitions = literal(/const selection\s*=\s*(\{[\s\S]*?\n  \});/);
const park = catalog.includes("entriesBySlug.set('park',") && literal(/entriesBySlug\.set\('park',\s*(\{[\s\S]*?\n    \})\);/);
for (const group of all(products,'.mx-fam')) {
  const family = group.attr['data-mx-fam'];
  add(family,get(group,'h3'),'products#matrix',get(group,'.mx-fam__lead'));
  for (const item of all(group,'.mx-item')) {
    const key = item.attr['data-catalog-product'];
    const name = get(item,'.mx-item__name');
    const model = get(item,'.mx-item__model');
    const summary = get(item,'.mx-item__meta');
    const { source, related, billing, ...entry } = definitions[key];
    let { lead, specs, features } = entry;
    let title = name, context = entry.context ? [entry.context] : [];
    if (source) {
      const detail = one(products,'#'+source);
      title = get(detail,'h2');
      lead = get(one(detail,'.pdetail__intro'),'p');
      specs = pairs(detail,'tr','th','td').filter(r => r[1]);
      if (billing) specs.unshift(['计费方式',model]);
      features = pairs(detail,'.pdetail__feature','h4','p');
      const extra = one(detail,'.pdetail__context');
      context = [[get(extra,'h3'),list(extra,'li').join('、') || get(extra,'p')]];
    }
    const code = (name+' '+model).match(/\bHN-[a-z]+/i)?.[0] || '';
    add(key,title,'products#detail/'+key,lead,features,specs,{family,code,model,name,summary,context,related});
  }
}
if(park)add('park',park.name,'products#detail/park',park.lead,park.features,park.specs,{related:park.related});
add('matrix','产品矩阵','products#matrix',get(one(products,'#matrix'),'p'),[['产品组合',get(one(products,'.product-hero__content'),'p')],['选型建议',get(one(products,'.cta-band'),'p')]]);
for (const n of all(solutions,'.solcase')) {
  const key = n.attr.id;
  const body = one(n,'.solcase__body');
  add('solution-'+key,get(body,'h3'),'solutions#'+key,get(body,'p'),list(body,'li').map(v=>['',v]),pairs(one(body,'.solcase__kpi'),'div','span','b'),{product:one(body,'.station-link').attr.href.split('/').at(-1)});
}
add('faq','常见问题','contact#contact-faq','',pairs(contact,'.faq__item','.faq__q','.faq__a'));
add('contact','联系方式','contact#contact-details','',pairs(contact,'.contact__row','h5','p'));
const form = one(contact,'#contactForm');
const demo = {
  title:txt(all(form,'option').find(option=>option.attr.value==='software-demo')),
  href:one(one(index,'#proposal'),'.explore').attr.href
};
assert(demo.title && demo.href === 'contact.html?subject=software-demo', 'Check the software demo link and form option');
add('form',get(contact,'#inquiry-title'),'contact#software-demo',get(form,'.form__note'),[
  ['需求类型',list(form,'option').join('、')],
  ['填写内容',list(form,'label').map(label=>label.replace(/\s*\*$/,'（必填）')).join('、')],
  ['登记说明',get(contact,'.contact__intro')]
],[],{demo});
add('profile','公司简介','about#profile',get(one(about,'.about__body'),'p'),[['团队协作',get(one(about,'.page-hero'),'p')],['线上沟通',get(one(about,'.cta-band'),'p')]]);
add('home','关于汇能','index#about',get(one(index,'#about'),'p'),[['业务范围',get(index,'.hero__lead')],['现场实施',list(one(index,'#about'),'p')[1]],['业务特点',list(one(index,'#capability'),'h3').join('、')]]);
add('intro','首页概览','index',get(index,'h1'),[['业务重点',get(index,'.hero__badge')],['主要业务',get(index,'.hero__lead')]]);
add('consult','现场需求沟通','solutions#consult',get(one(solutions,'.cta-band'),'p'),[['场景分类',get(one(solutions,'.page-hero'),'p')],['方案与报价',get(one(contact,'.page-hero'),'p')]]);
add('team','团队构成','about#team',get(one(about,'#team'),'p'));
add('milestones','发展历程','about#milestones',get(one(about,'#milestones'),'p'),pairs(about,'.milestone-carousel__tab','.milestone-carousel__title','.milestone-carousel__copy'));
add('principles','六条原则','about#principles','',pairs(about,'.value','h4','p').map(([k,v])=>[k.replace(/^\d+\s*/,'').trim(),v]));
add('capability','核心能力','index#capability',get(one(index,'#capability'),'p')||docs.matrix.lead,all(index,'.cap').map(n=>[get(n,'h3'),get(n,'p')+list(n,'li').join('、')]));
assert.equal(one(index,'#screen-overview').attr.href,docs['screen-overview'].href);
add('advantages','选择汇能','index#advantages','',pairs(index,'.edge','h4','p'));
add('stats','项目数据','index#stats','',[...pairs(one(index,'.hero__metrics'),'div','span','b'),...pairs(index,'.stats__item','span','b')]);
const legal = get(index,'.footer-legal');
assert(legal && Object.values(pages).every(page=>get(page,'.footer-legal')===legal), 'Inconsistent footer registration details');
add('filing','网站备案','index#footer',legal);
add('proposal','初步方案','index#proposal',get(one(index,'.cta-band'),'p'));
add('delivery','交付流程','index#delivery','',pairs(one(index,'#delivery'),'.flow__step','h4','p'));
add('process','实施步骤','solutions#process','',pairs(solutions,'.flow__step','h4','p'));
add('cases','项目案例','index#cases',get(one(index,'#cases'),'p'),all(index,'.case__body').map(n=>[get(n,'h3'),get(n,'p')+' '+pairs(one(n,'.case__kpi'),'div','span','b').map(r=>r.join(' ')).join('、')+'。']));
add('architecture','四层架构','index#about','',pairs(one(index,'.home-about-card__caption'),'div','dt','dd').map(([k,v])=>[k.replace(/^\d+/,''),v]));
add('overview',get(one(index,'.product-section-title'),'span').replace(/，$/,''),'index#products',get(one(index,'#products'),'p'),all(one(index,'#products'),'.product__body').map(n=>[get(n,'h3'),get(n,'p')+list(n,'li').join('。')]));
add('scenes',all(index,'.sol').length===4?'四类解决方案':'解决方案',one(index,'#solutions')?'index#solutions':'solutions',get(one(index,'#solutions'),'p')||get(one(solutions,'.page-hero'),'p'),all(index,'.sol').map(n=>[get(n,'h3'),get(n,'p')+list(one(n,'.sol__pills'),'span').join('、')]));
// Use the actual gallery images and descriptive text instead of indexing sample readings.
const screens = new Map();
for (const panel of all(index,'.screen__panel')) {
  const name = panel.attr.id.replace(/^screen-panel-/,'');
  const image = one(panel,'img').attr;
  assert.equal(image.src, 'assets/img/screens/'+name+'.png');
  assert(image.alt && !screens.has(name));
  const data = fs.readFileSync(file(image.src));
  assert.equal(data.toString('ascii',1,4),'PNG');
  assert.equal(data.readUInt32BE(16),Number(image.width));
  assert.equal(data.readUInt32BE(20),Number(image.height));
  screens.set(name,image.alt);
}
const screenProducts = {distribution:'scada',solar:'pv',storage:'storage'};
assert.deepEqual([...screens.keys()].sort(), Object.keys(screenProducts).sort());
const screenRows = all(index,'.screen__tab').map(tab=>{
  const panel = one(index,'#'+tab.attr['aria-controls']);
  const name = panel.attr.id.replace(/^screen-panel-/,'');
  assert.equal(panel.attr['aria-labelledby'],tab.attr.id);
  assert(screens.has(name) && docs[screenProducts[name]], 'Missing dashboard or product for '+name);
  assert.equal(definitions[screenProducts[name]].screen, name);
  return [txt(tab),screens.get(name)];
});
add('screens','平台界面','index#software-demo','',screenRows);
for (const [key,d] of Object.entries(docs)) {
  assert(d.title && (d.lead || d.features.length || d.specs.length), 'Missing content for '+key);
  if (d.related) assert(d.lead && d.features.length && d.specs.length && d.related.every(k=>docs[k]),'Incomplete catalog entry '+key);
}
assert.equal(Object.keys(definitions).length,Object.values(docs).filter(d=>d.family).length,'Missing catalog entry');
assert(docs.faq.features.length >= 4);
assert.deepEqual(all(one(index,'#products'),'.product__body').map(n=>one(n,'.detail-jump').attr.href),
  ['scada','gateway','rack-pc','screen-overview'].map(key=>docs[key].href));
assert.equal(docs.architecture.features.length,4);
assert.equal(docs.cases.features.length,3);
assert.equal(screenRows.length,screens.size);
assert.equal(docs.delivery.features.length,4);
assert.equal(docs.process.features.length,4);
assert.equal(docs.principles.features.length,6);
assert.equal(docs.milestones.features.length,4);
assert(Object.entries(docs).every(([,d]) => [...d.features,...d.specs].every(r => r[1])), 'Empty table row or feature');
assert.equal(docs.contact.features.length,4);
// Keep the full-text corpus separate from the answer engine's curated facts.
// Each record has one real destination. Unanchored sections share a page URL
// but remain separate records, so unrelated paragraphs cannot satisfy a query.
const corpus = [];
const pageNames = {index:'首页',products:'产品中心',solutions:'解决方案',about:'关于我们',contact:'联系我们'};
const sources = new Map(Object.entries(definitions).filter(([,d])=>d.source).map(([k,d])=>[d.source,k]));
const detailText = new Map();
const footerText = new Set();
const clean = value => value.replace(/\s+/g,' ').replace(/&nbsp;/g,' ').replace(/&amp;/g,'&').trim();
function svgText(src) {
  // Some illustrations contain nested SVG viewports.
  return [...read(src).matchAll(/<text\b[^>]*>([\s\S]*?)<\/text>/gi)]
    .map(m=>clean(m[1].replace(/<[^>]+>/g,''))).join(' ');
}
function collect(page, root) {
  function walk(node, group) {
    if (typeof node === 'string') {
      if (group && node.trim()) group.words.push(clean(node));
      return;
    }
    const {tag,attr={},children} = node;
    const id = attr.id || '';
    if (['header','script','style','template','noscript'].includes(tag) || ['mxEmpty','mxClear','toTop'].includes(id)) return;
    const key = attr['data-catalog-product'] || (page === 'products' && sources.get(id)) ||
      (page === 'index' && id === 'screen-overview' && id);
    const boundary = key || tag === 'section' || tag === 'footer' ||
      (id && (tag === 'article' || /^(?:software-demo|team|contact-details|faq-\d+)$/.test(id)));
    if (boundary) group = {words:[], headings:[], samples:[]};
    if (group) {
      if (tag === 'sample') { group.samples.push(txt(node)); return; }
      if (/^h[1-6]$/.test(tag) || tag === 'option') group.headings.push(txt(node));
      if (page==='contact' && attr.href?.startsWith('tel:')) group.headings.push('业务咨询电话','联系电话','手机号码');
      if (attr['data-count']) group.words.push(txt(node));
      else if (tag === 'img' && /^assets\/img\/[\w/-]+\.svg$/.test(attr.src)) group.samples.push(svgText(attr.src));
      else if (page!=='contact' && attr.placeholder) group.words.push(attr.placeholder);
    }
    if (!attr['data-count']) for (const child of children) walk(child, group);
    if (!boundary) return;
    const body = clean(group.words.join(' '));
    const illustration = clean(group.samples.join(' '));
    if (!body && !illustration) return;
    if (key) {
      if (!detailText.has(key)) detailText.set(key,{text:[],art:[]});
      detailText.get(key).text.push(body);
      detailText.get(key).art.push(illustration);
      return;
    }
    const href = page+'.html'+(id ? '#'+id : '');
    const footer = tag === 'footer';
    if (footer) {
      if (footerText.has(body)) return;
      footerText.add(body);
    }
    const label = id === 'matrix' ? docs.matrix.title : Object.values(docs).find(d=>d.href===href && id)?.title;
    const title = footer ? docs.filing.title+'与页脚' : id.startsWith('faq-') ? get(node,'.faq__q') :
      label || group.headings[0] || attr['aria-label'] || pageNames[page];
    corpus.push({title, href, headings:group.headings, body, illustration:illustration || undefined, ...(footer ? {footer:true,legal} : {})});
  }
  walk(root, null);
}
for (const [page,root] of Object.entries(pages)) collect(page,root);

// Only include artwork and content for active entries and the optional
// park detail. The asset directory also contains unpublished illustrations.
for (const [key,definition] of Object.entries(park?{...definitions,park}:definitions)) {
  const d = docs[key];
  const title = d.code && !d.title.includes(d.code) ? d.code+' '+d.title : d.title;
  const names = [...new Set([d.name,d.title,d.code,d.model,definition.model].filter(Boolean))];
  if (key === 'rack-pc') names.push('机架式工控机');
  const service = d.family === 'sv';
  const featureHeading = definition.featureHeading || (!definition.source && (service ? '服务内容' : '用途与功能'));
  const specHeading = definition.specHeading || (!definition.source && (service ? '服务范围与交付' : '产品数据'));
  const caption = definition.caption ?? (service ? '服务场景示意' : '产品示意图');
  const headings = [specHeading,featureHeading,...d.specs.map(r=>r[0]),...d.features.map(r=>r[0])].filter(Boolean);
  const {text,art} = detailText.get(key) || {text:[],art:[]};
  const fields = [d.name || d.title,d.model || definition.model,d.summary,d.name && d.name !== d.title && d.title,d.lead,
    ...(d.context || []).flat(),specHeading,...d.specs.flat(),featureHeading,...d.features.flat(),
    ...text,caption,definition.imageAlt];
  if (definition.photo) assert(fs.existsSync(file('assets/img/catalog/'+definition.photo)), 'Missing photo for '+key);
  if (definition.workspace) assert(fs.existsSync(file('assets/img/screens/'+definition.workspace+'.webp')), 'Missing screenshot for '+key);
  const illustration = key === 'rack-pc' ? d.name+' '+d.specs[0][1]
    : definition.photo || definition.workspace ? definition.imageAlt
    : definition.gallery ? all(products,'.screen__panel').map(panel=>one(panel,'img').attr.alt).join(' ')
    : definition.screen ? (screens.get(definition.screen) || definition.imageAlt)
    : clean([...art,svgText('assets/img/catalog/'+key+'.svg')].join(' '));
  corpus.push({title,href:d.href,names,headings,body:clean(fields.filter(Boolean).join(' ')),illustration:illustration || undefined});
}
assert.equal(corpus.filter(r=>r.names).length,Object.keys(definitions).length+Number(Boolean(park)));
assert.equal(corpus.filter(r=>r.href.startsWith('contact.html#faq-')).length,docs.faq.features.length);
assert(Object.keys(pages).every(page=>corpus.some(r=>r.href.startsWith(page+'.html'))));
const serialize = (value,indent) => JSON.stringify(value,null,indent).replace(/</g,'\\u003c').replace(/\u2028/g,'\\u2028').replace(/\u2029/g,'\\u2029');
function output(name, data) {
  if (process.argv.includes('--check')) {
    assert(read(name) === data, name + ' 需重新生成，请运行 node tools/build-knowledge.cjs');
    return;
  }
  fs.mkdirSync(path.dirname(file(name)), { recursive:true });
  fs.writeFileSync(file(name), data);
}
output('assets/js/knowledge.js','/* Generated by tools/build-knowledge.cjs. */\nwindow.HNKnowledge = '+serialize(docs,2)+';\nwindow.HNFullTextIndex = '+serialize(corpus)+';\n');
console.log(Object.keys(docs).length+' sections, '+Object.values(docs).reduce((n,d)=>n+d.specs.length+d.features.length,0)+' searchable facts, '+corpus.length+' full-text records, '+screens.size+' dashboards');
