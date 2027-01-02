// The browser owns navigation, scroll restoration and the two page snapshots.
// Only carry the shape of a clicked action across documents in this tab.
(() => {
  'use strict';
  const page = window.HNPage;
  if (!page) return; // site-page is restoring a bookmarked history entry.
  const root = document.documentElement;
  const reduce = matchMedia('(prefers-reduced-motion: reduce)');
  const key = 'hn.actionOrigin';

  function destination(url) {
    if (url.origin !== location.origin) return;
    if (url.pathname === '/download.html') return 'app';
    if (url.pathname === '/contact.html' &&
        (url.searchParams.get('subject') === 'software-demo' || url.hash === '#software-demo')) return 'inquiry';
  }

  addEventListener('click', event => {
    if (reduce.matches || event.defaultPrevented || event.button !== 0 ||
        event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    const link = event.target.closest?.('a[href]');
    if (!link || link.hasAttribute('download') || (link.target && link.target !== '_self')) return;
    const url = page.targetOf(link);
    const action = destination(url);
    if (!action || url.pathname === page.url().pathname) return;
    const { top, right, bottom, left } = link.getBoundingClientRect();
    if (right <= left || bottom <= top) return;
    const box = [top/innerHeight, 1-right/innerWidth, 1-bottom/innerHeight, left/innerWidth]
      .map(n => Math.max(0, Math.min(1, n)));
    try { sessionStorage.setItem(key, JSON.stringify({action, box, time:Date.now()})); } catch {}
  }, {passive:true});

  function takeOrigin() {
    try {
      const saved = sessionStorage.getItem(key);
      sessionStorage.removeItem(key);
      return JSON.parse(saved);
    } catch { return null; }
  }

  const origin = takeOrigin();
  const action = destination(page.url());
  const nav = performance.getEntriesByType('navigation')[0];
  if (reduce.matches || nav?.type !== 'navigate' || !action) return;

  // This runs in the head, before first paint. No waiting for the APK check,
  // and no scrolling here: main.js positions the existing inquiry form.
  root.dataset.entry = action;
  if (origin?.action === action && Date.now() - origin.time < 8000 &&
      Array.isArray(origin.box) && origin.box.length === 4 &&
      origin.box.every(n => Number.isFinite(n) && n >= 0 && n <= 1)) {
    const [t,r,b,l] = origin.box;
    root.style.setProperty('--entry-box', origin.box.map(n => n*100+'%').join(' '));
    root.style.setProperty('--entry-center', (1+l-r)*50+'% '+(1+t-b)*50+'%');
  }

  const events = new AbortController();
  let transition, timer;
  function settle() {
    events.abort();
    clearTimeout(timer);
    transition?.skipTransition();
    delete root.dataset.entry;
    root.style.removeProperty('--entry-beat');
    root.style.removeProperty('--entry-box');
    root.style.removeProperty('--entry-center');
  }
  const { signal } = events;
  addEventListener('pagereveal', event => {
    transition = event.viewTransition;
    // Hold the same beat past the snapshot so the last rows don't jump.
    if (transition) root.style.setProperty('--entry-beat', '205ms');
  }, { signal });
  for (const type of ['pointerdown','wheel','touchstart','keydown','pagehide']) {
    addEventListener(type, settle, { capture:true, passive:true, signal });
  }
  reduce.addEventListener('change', settle, { signal });
  document.addEventListener('DOMContentLoaded', () => { timer = setTimeout(settle, 1300); }, { signal, once:true });
})();
