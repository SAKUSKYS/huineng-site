// Ease discrete wheel steps on the home page. The document itself scrolls:
// sticky stages, the chapter guide, history and the scrollbar share one Y.
(() => {
  'use strict';
  const enabled = matchMedia('(any-pointer: fine) and (prefers-reduced-motion: no-preference)');
  const page = document.scrollingElement;
  if (!page || !document.getElementById('narrative')) return;
  const native = 'input, textarea, select, [contenteditable]:not([contenteditable=false]), [role=slider], dialog, [aria-modal=true], .hn-help, .nav__links.is-open';
  let frame = 0, time = 0, written = 0, destination = 0, direction = 0, preciseUntil = 0;
  const steps = [];

  function stop() {
    if (frame) cancelAnimationFrame(frame);
    frame = 0;
    steps.length = 0;
  }

  // Browser zoom can put an integral layout pixel between two device pixels.
  function moved(y) {
    return Math.abs(written-y) > Math.max(1, 1/(window.devicePixelRatio || 1));
  }

  function tick(now) {
    frame = 0;
    if (moved(scrollY)) return stop();
    const dt = Math.min(40, Math.max(0, now-time));
    time = Math.max(time, now);
    let y = destination;
    // Each notch contributes an independent, finite curve. Adding a second
    // notch never resets the speed of the first one. Both endpoints are flat.
    for (let i = steps.length-1; i >= 0; i--) {
      const step = steps[i];
      step.elapsed += dt;
      const u = step.elapsed/step.duration;
      if (u >= 1) steps.splice(i,1);
      else y -= step.distance * (1-u)**3 * (1+3*u);
    }
    written = y;
    window.scrollTo({top:y, behavior:'instant'});
    if (steps.length) frame = requestAnimationFrame(tick);
  }

  function localScroll(target) {
    if (target.closest(native)) return true;
    for (let el = target; el && el !== document.body && el !== page; el = el.parentElement) {
      if (el.scrollHeight > el.clientHeight && /^(auto|scroll|overlay)$/.test(getComputedStyle(el).overflowY)) return true;
    }
    return /^(hidden|clip)$/.test(getComputedStyle(page).overflowY) ||
      /^(hidden|clip)$/.test(getComputedStyle(document.body).overflowY);
  }

  function wheel(event) {
    const mode = event.deltaMode;
    const dy = event.deltaY;
    if (!event.cancelable || event.defaultPrevented || !dy || event.ctrlKey || event.metaKey ||
        event.shiftKey || event.altKey || Math.abs(event.deltaX) >= Math.abs(dy)) return stop();

    const now = performance.now();
    // Preserve small, high precision gestures including their momentum tail.
    if (mode === 0 && (Math.abs(dy) < 32 || now < preciseUntil)) {
      preciseUntil = now + 120;
      return stop();
    }
    if (!event.target?.closest || localScroll(event.target)) return stop();

    const y = scrollY, sign = Math.sign(dy);
    if (frame && (direction !== sign || moved(y))) stop();
    if (!frame) {
      written = destination = y;
      direction = sign;
      time = now;
    }
    const unit = mode === 1 ? 16 : mode === 2 ? page.clientHeight : 1;
    const limit = page.scrollHeight-page.clientHeight;
    const next = Math.max(0, Math.min(limit, destination + dy*unit));
    const distance = next-destination;
    if (!distance && !frame) return;
    event.preventDefault();
    if (!distance) return;
    destination = next;
    steps.push({distance, elapsed:0, duration:310 + Math.min(160, Math.abs(distance)*.2)});
    if (!frame) frame = requestAnimationFrame(tick);
  }

  function configure() {
    stop();
    preciseUntil = 0;
    window.removeEventListener('wheel',wheel);
    if (enabled.matches) window.addEventListener('wheel',wheel,{passive:false});
  }
  // Never let the tail of a wheel gesture pull a link, a keyboard jump,
  // an automatic tour or a scrollbar drag back to its old destination.
  for (const name of ['pointerdown','touchstart','keydown','click','focusin','popstate','hashchange','pagehide','resize']) {
    window.addEventListener(name,stop,{capture:true,passive:true});
  }
  window.addEventListener('blur',stop);
  document.addEventListener('visibilitychange',stop);
  enabled.addEventListener('change',configure);
  configure();
})();
