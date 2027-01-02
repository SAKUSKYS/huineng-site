// Run before the first paint. The homepage remains fully usable without JS.
(() => {
  const root = document.documentElement;
  const reduce = matchMedia('(prefers-reduced-motion: reduce)');
  const nav = performance.getEntriesByType('navigation')[0];
  if (reduce.matches || scrollY > 1 || window.HNPage?.url().hash || nav?.type === 'back_forward') return;

  const events = new AbortController();
  const signal = events.signal;
  let timer;
  function finish() {
    root.removeAttribute('data-arrival');
    clearTimeout(timer);
    events.abort();
  }
  for (const type of ['pagehide','pointerdown','wheel','touchstart','keydown','focusin']) {
    addEventListener(type, finish, { capture:true, passive:true, signal });
  }
  addEventListener('scroll', () => { if (scrollY > 1) finish(); }, { passive:true, signal });
  reduce.addEventListener('change', finish, { signal });
  // No loading overlay or scroll lock. A slow, missing or cached resource
  // cannot keep the text hidden or replay the entrance on a history restore.
  root.setAttribute('data-arrival','');
  timer = setTimeout(finish, 2600);
  document.addEventListener('animationend', event => {
    if (event.animationName === 'hn-settle-grid') finish();
  }, {signal});
})();
