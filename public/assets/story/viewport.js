// One coordinate system for sticky panels and their scroll progress. Browser
// chrome can change innerHeight many times during one swipe. Never switch the
// layout underneath that gesture, even in webviews which resize 100svh too.
(() => {
  'use strict';
  const root = document.documentElement;
  const portrait = matchMedia('(max-width:740px) and (orientation:portrait)');
  const probe = document.createElement('div');
  probe.style.cssText = 'position:fixed;inset:0 auto auto 0;visibility:hidden;pointer-events:none;width:0;height:100vh;height:100svh';
  document.body.append(probe);
  let width, height, phone, frame;
  function measure() {
    frame = 0;
    const w = innerWidth, mobile = portrait.matches;
    const h = mobile ? Math.min(probe.offsetHeight || innerHeight, innerHeight) : innerHeight;
    if (phone === mobile && width === w && (height === h || (mobile && Math.abs(h-height) <= 160))) return;
    width = w;
    height = h;
    phone = mobile;
    if (phone) root.style.setProperty('--story-h', height + 'px');
    else root.style.removeProperty('--story-h');
    root.toggleAttribute('data-compact-intro',phone && height <= 690);
    root.toggleAttribute('data-compact-stage',phone && height <= 760);
    root.toggleAttribute('data-compact-products',width <= 740 && height <= 820);
    window.dispatchEvent(new Event('hn-story-resize'));
  }
  function schedule() { if (!frame) frame = requestAnimationFrame(measure); }
  window.HNStoryViewport = Object.freeze({
    get height() { return height; },
    get phone() { return phone; }
  });
  measure();
  addEventListener('resize',schedule);
  addEventListener('pageshow',schedule);
  portrait.addEventListener('change',schedule);
})();
