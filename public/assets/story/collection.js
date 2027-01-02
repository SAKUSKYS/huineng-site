(() => {
  'use strict';
  const section = document.getElementById('products');
  const scene = section?.querySelector('.horizon');
  if (!scene) return;
  const rows = [...scene.querySelectorAll('.product-stack details')];
  const stage = scene.querySelector('.equipment');
  const images = [...stage.querySelectorAll('img')];
  if (!rows.length || rows.length !== images.length) return;
  const planes = images.map((image, i) => {
    const plane = document.createElement('div');
    const art = document.createElement('div');
    plane.hidden = !rows[i].open;
    const model = ['','HN-WG','HN-GK9800',''][i];
    if (model) plane.dataset.model = model;
    plane.className = 'device-plane' + (i === 1 || i === 2 ? ' hardware' : '');
    art.className = 'device-art';
    image.replaceWith(plane);
    plane.append(art);
    art.append(image);
    return {plane, art};
  });
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const clamp = value => Math.max(0, Math.min(1, value));
  const ease = value => clamp(value) ** 2 * (3 - 2 * clamp(value));
  let active = Math.max(0, rows.findIndex(row => row.open));
  let pin = null, last = active, frame = 0, tween, track = false;
  function layout() {
    // Measure all four translations in the real column. Reserving the longest
    // description keeps the sticky stage still as the active product changes.
    const probe = rows[0].cloneNode(true);
    probe.removeAttribute('name');
    probe.open = true;
    probe.setAttribute('aria-hidden','true');
    probe.style.cssText = 'position:absolute;visibility:hidden;pointer-events:none;width:'+rows[0].offsetWidth+'px';
    const copies = rows.map(row => row.querySelector('p').cloneNode(true));
    copies.forEach(copy => { copy.style.minHeight = '0'; });
    probe.replaceChildren(...copies);
    rows[0].parentElement.append(probe);
    const reserve = Math.max(...copies.map(copy => copy.offsetHeight));
    probe.remove();
    section.style.setProperty('--copy-height', reserve+'px');
    section.toggleAttribute('data-track', !reduced.matches);
    const usable = parseFloat(getComputedStyle(scene).top) || 0;
    track = !reduced.matches && scene.offsetHeight + usable <= HNStoryViewport.height + 1;
    section.toggleAttribute('data-track',track);
    schedule();
  }
  function select(i) {
    if (i === active && rows[i].open) return;
    active = i;
    rows.forEach((row, index) => {
      row.open = index === i;
      images[index].classList.toggle('featured', index === i);
    });
  }
  function manual(i) {
    pin = {index:i, y:scrollY};
    tween = {start:performance.now(), from:last};
    select(i);
    schedule();
  }
  rows.forEach((row, i) => {
    const summary = row.querySelector('summary');
    summary.addEventListener('click', event => {
      event.preventDefault();
      manual(i);
    });
    summary.addEventListener('keydown', event => {
      const next = {ArrowDown:(i+1)%rows.length,ArrowUp:(i+rows.length-1)%rows.length,Home:0,End:rows.length-1}[event.key];
      if (next === undefined) return;
      event.preventDefault();
      rows[next].querySelector('summary').focus({preventScroll:true});
      manual(next);
    });
  });
  function draw(time) {
    frame = 0;
    const rect = section.getBoundingClientRect();
    if (rect.bottom < -80 || rect.top > HNStoryViewport.height + 80) {
      pin = tween = null;
      return;
    }
    const top = parseFloat(getComputedStyle(scene).top) || 0;
    const range = Math.max(1,rect.height - scene.offsetHeight);
    if (!section.hasAttribute('data-loaded')) {
      images.forEach(img => img.loading = 'eager');
      section.setAttribute('data-loaded','');
    }
    const progress = (top - rect.top) / range;
    const scroll = clamp(progress) * (rows.length-1);
    let value = track ? scroll : active;
    if (pin && track) {
      if (Math.abs(scrollY-pin.y) < HNStoryViewport.height*.2) value = pin.index;
      else {
        pin = null;
        tween = {start:time,from:last};
      }
    }
    if (rows[active].querySelector('a:focus-visible')) value = active;
    select(Math.round(value));
    // A direct choice travels exactly one step, even for the first to last jump.
    const from = tween?.from ?? value;
    const step = !tween || reduced.matches ? 1 : ease((time-tween.start)/460);
    if (step < 1) schedule();
    else tween = null;
    last = value;
    // During the two handoffs the adjacent monitor owns the camera pose.
    const drift = reduced.matches || !track || section.hasAttribute('data-bridge') ? 0 :
      Math.max(-.5,Math.min(.5,progress - clamp(progress)));
    stage.style.setProperty('--luster', (-51 + value*54) + '%');
    planes.forEach(({plane,art},i) => {
      const d = Math.max(-1,Math.min(1,i-from))*(1-step) + Math.max(-1,Math.min(1,i-value))*step;
      const between = (i-from)*(i-value) < 0 && Math.min(Math.abs(i-from),Math.abs(i-value)) >= .86;
      const blend = ease((Math.abs(d)-.14)/.72);
      plane.hidden = blend >= 1 || between;
      if (plane.hidden) return;
      const signed = Math.sign(d)*blend;
      const y = signed*67 + d*6 - drift*23;
      const yaw = d*(i%2 ? -15 : 15) + drift*11;
      plane.style.transform = 'translate3d(0,'+y+'%,'+(-165*blend)+'px) rotateX('+(signed*23)+'deg) rotateY('+yaw+'deg)';
      plane.style.opacity = 1-ease((blend-.3)/.7);
      plane.style.setProperty('--weight',1-blend);
      if (plane.dataset.model) plane.style.setProperty('--engrave',(64*d + drift*30)+'%');
      art.style.setProperty('--shine', ((-.24-d)*183+drift*200) + '%');
    });
  }
  function schedule() { if (!frame) frame = requestAnimationFrame(draw); }
  addEventListener('scroll',schedule,{passive:true});
  for (const event of ['hn-story-resize','load','pageshow','hn-language-change']) addEventListener(event,layout);
  reduced.addEventListener('change',layout);
  document.fonts.ready.then(layout);
  layout();
})();
