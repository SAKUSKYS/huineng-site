(() => {
  'use strict';
  // Keep logical routes in per-entry history state. Existing public deep links
  // continue to resolve, including bookmarks created before the redesign.
  const files = /^\/(index|products|solutions|about|contact|download|tour)\.html$/;
  function filtered(url) {
    const path = files.test(url.pathname) ? url.pathname : '/index.html';
    const subject = path === '/contact.html' && url.searchParams.get('subject') === 'software-demo' ? '?subject=software-demo' : '';
    return path + subject + (/^#[\w!/-]{1,130}$/.test(url.hash) ? url.hash : '');
  }
  const actual = new URL(location.href);
  const saved = history.state?.hnPage;
  if (actual.pathname === '/' && !actual.hash && !actual.search && typeof saved === 'string' &&
      /^\/[a-z]+\.html[?#/a-zA-Z0-9_!=-]*$/.test(saved) && !saved.startsWith('/index.html') &&
      filtered(new URL(saved, location.origin)) === saved) {
    window.stop();
    location.replace(saved);
    return;
  }
  const initial = actual.pathname === '/' && !actual.hash && !actual.search && saved?.startsWith('/index.html')
    ? filtered(new URL(saved,location.origin)) : filtered(actual);
  history.replaceState({...history.state, hnPage:initial}, '', '/');
  const url = () => new URL(history.state?.hnPage || initial, location.origin);
  const targetOf = a => new URL(a.getAttribute('href'), url());
  const push = (state, href) => {
    const next = new URL(href, url());
    if (next.origin !== location.origin) return;
    history.pushState({...state,hnPage:filtered(next)}, '', '/');
    record();
  };
  window.HNPage = Object.freeze({url,targetOf,push});
  function jump() {
    const anchor = url().hash.slice(1);
    if (anchor && !anchor.startsWith('detail/')) document.getElementById(anchor)?.scrollIntoView({behavior:'instant'});
  }
  addEventListener('hashchange', () => {
    if (!location.hash) return;
    const next = url();
    next.hash = location.hash;
    history.replaceState({...history.state,hnPage:filtered(next)},'','/');
    jump();
  });
  const firstPage = url().pathname;
  const preference = 'hn.site.noAnalytics';
  const privateMode = () => navigator.doNotTrack === '1' || navigator.globalPrivacyControl === true;
  function disabled() {
    try { return privateMode() || localStorage.getItem(preference) === '1'; }
    catch { return true; }
  }
  function privacyControl() {
    const footer = document.querySelector('.site-footer .footer-bottom');
    if (!footer) return;
    const details = document.createElement('details');
    details.className = 'site-privacy';
    const summary = document.createElement('summary');
    summary.textContent = '访问统计设置';
    const note = document.createElement('p');
    note.textContent = '本站按浏览器随机标识统计访问页面、来源域名、设备类型、语言和大致地域。统计库不保存 IP 地址，保留近 90 天的记录。';
    const label = document.createElement('label');
    const checkbox = document.createElement('input');
    checkbox.type = 'checkbox';
    const sync = () => {
      checkbox.checked = !disabled();
      checkbox.disabled = privateMode();
    };
    sync();
    checkbox.addEventListener('change', () => {
      try {
        if (checkbox.checked) localStorage.removeItem(preference);
        else {
          localStorage.setItem(preference, '1');
          localStorage.removeItem('hn.site.visit');
        }
      } catch { checkbox.disabled = true; }
      sync();
    });
    addEventListener('storage', sync);
    addEventListener('pageshow', sync);
    label.append(checkbox,'允许此浏览器参与访问统计');
    details.append(summary,note,label);
    footer.before(details);
  }
  let lastView;
  function record() {
    if (disabled() || document.prerendering) return;
    const current = url();
    const page = current.pathname === '/products.html' && current.hash.startsWith('#detail/') ?
      'detail' : current.pathname.slice(1,-5);
    const view = page === 'detail' ? current.hash : page;
    if (view === lastView) return;
    let source = lastView ? 'internal' : '';
    if (!source && document.referrer) {
      try {
        const ref = new URL(document.referrer);
        source = ref.origin === location.origin ? 'internal' : ref.hostname;
      } catch {}
    }
    lastView = view;
    const device = matchMedia('(max-width: 600px)').matches ? 'mobile' :
      matchMedia('(pointer:coarse)').matches || /iPad|Tablet|Android/.test(navigator.userAgent) ? 'tablet' : 'desktop';
    const random = () => Array.from(crypto.getRandomValues(new Uint8Array(16)), n=>n.toString(16).padStart(2,'0')).join('');
    let visitor;
    try {
      const key = 'hn.site.visit';
      const saved = localStorage.getItem(key)?.split('.');
      if (saved && /^[a-f0-9]{32}$/.test(saved[0]) && +saved[1]>Date.now()) visitor=saved[0];
      else {
        visitor = random();
        localStorage.setItem(key,visitor+'.'+(Date.now()+90*86400000));
      }
    } catch { visitor = random(); }
    const body = {visitor,page,source,device,lang:document.documentElement.lang || 'zh-CN'};
    fetch('/api/visit',{method:'POST',headers:{'Content-Type':'application/json'},
      body:JSON.stringify(body),keepalive:true,credentials:'omit'}).catch(()=>{});
  }
  addEventListener('popstate', () => {
    if (location.hash) return;
    if (firstPage !== url().pathname) return location.replace(filtered(url()));
    record();
  });
  addEventListener('DOMContentLoaded', () => { privacyControl(); jump(); record(); }, {once:true});
  addEventListener('prerenderingchange', record, {once:true});
  addEventListener('pageshow', event => { if (event.persisted) { lastView=''; record(); } });
})();
