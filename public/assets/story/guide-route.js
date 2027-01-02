// Measure the natural scroll positions used by each scene. Pinned children
// move with the viewport, so only their parents provide document coordinates.
(() => {
  'use strict';
  const plain = matchMedia('(max-height:650px) and (orientation:landscape), (prefers-reduced-motion:reduce)');
  function measure() {
    const root = document.documentElement;
    const nav = parseFloat(getComputedStyle(root).getPropertyValue('--nav-height')) || 0;
    const byId = id => document.getElementById(id);
    const top = el => scrollY + el.getBoundingClientRect().top;
    const inset = el => {
      const value = parseFloat(getComputedStyle(el).top);
      return Number.isFinite(value) ? value : nav;
    };
    const end = Math.max(0, Math.min(root.scrollHeight-root.clientHeight, top(byId('proposal'))-nav));
    const clamp = y => Math.max(0, Math.min(y,end));
    const chapters = [], stops = new Set();
    const stop = y => stops.add(clamp(y));
    function chapter(el, y = top(el)-nav) {
      chapters.push({id:el.id, y:clamp(y)});
      stop(y);
    }
    function steps(start, range, count) {
      for(let i=1; i<count; i++) stop(start+range*i/(count-1));
    }

    const opening = byId('opening'), showroom = byId('software-demo');
    const crossing = showroom.closest('.crossing'), workflows = byId('workflows');
    const span = Math.max(1, opening.offsetHeight-(plain.matches ? 1 : 2)*opening.querySelector('.panorama').offsetHeight);
    const first = top(opening), software = top(crossing), platform = software+showroom.offsetHeight;
    chapter(opening, first);
    stop(first+span/2);
    stop(first+span);
    chapter(showroom, software);
    chapter(workflows, platform);
    if(crossing.hasAttribute('data-tour-steps')) {
      const range = crossing.getBoundingClientRect().height-showroom.offsetHeight-workflows.offsetHeight;
      steps(platform, range, workflows.querySelectorAll('[role=tab]').length);
    }
    chapter(byId('solutions'));
    for(const field of document.querySelectorAll('.field-stop')) stop(top(field));

    const products = byId('products');
    if(products.hasAttribute('data-track')) {
      const stage = products.querySelector('.horizon'), start = top(products)-inset(stage);
      chapter(products, start);
      steps(start, products.getBoundingClientRect().height-stage.offsetHeight, products.querySelectorAll('.product-stack details').length);
    } else chapter(products);

    const path = byId('power-path');
    if(path.classList.contains('is-track')) {
      const stage = path.querySelector('.path-stage'), start = top(path)-inset(stage);
      const count = path.querySelectorAll('.path-rail button').length;
      // Match the path buttons: stop on a device, clear of the turn between shots.
      const stride = (path.getBoundingClientRect().height-stage.offsetHeight)/Math.max(1,count);
      chapter(path, start+.31*stride);
      for(let i=1; i<count; i++) stop(start+(i+.31)*stride);
    } else chapter(path);

    const app = byId('mobile-app'), hand = app.querySelector('.hand-stage');
    // The phone starts turning inside the previous scene. Land after the turn.
    const lead = hand && app.classList.contains('from-meter') ? .68*hand.offsetHeight : 0;
    chapter(app, top(app)+lead-(hand ? inset(hand) : nav));
    chapter(byId('cases'));
    const services = byId('services');
    if(services.hasAttribute('data-reel')) {
      const stage = services.querySelector('.horizon'), start = top(services)-inset(stage);
      chapter(services, start);
      steps(start, services.offsetHeight-stage.offsetHeight, services.querySelectorAll('.flow__step').length);
    } else chapter(services);
    chapter(byId('about'));
    chapter(byId('proposal'), end);
    return {chapters, stops:[...stops].sort((a,b)=>a-b)};
  }
  window.HNGuideRoute = Object.freeze({measure});
})();
