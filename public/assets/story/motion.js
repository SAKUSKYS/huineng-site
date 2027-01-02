(() => {
  'use strict';
  const root = document.querySelector('#narrative');
  const stack = root.querySelector('.landscape');
  const scene = stack.querySelector('.panorama');
  const text = [...scene.querySelectorAll('.verse')];
  const rail = [...scene.querySelectorAll('.chapters button')];
  const monitor = root.querySelector('.monitor');
  const stage = root.querySelector('.showroom');
  const notes = root.querySelector('.field-notes');
  const photo = notes.querySelector('.depth-photo');
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const clamp = (v, low = 0, high = 1) => Math.max(low, Math.min(high, v));
  const smooth = p => p * p * (3 - 2 * p);
  const end = text.length - 1;
  let active = -1, raf = 0;
  function setActive(index) {
    if (active === index) return;
    active = index;
    text.forEach((verse, i) => {
      verse.inert = i !== index;
      rail[i].setAttribute('aria-pressed', i === index);
    });
  }
  const plain = matchMedia('(max-height:650px) and (orientation:landscape), (prefers-reduced-motion:reduce)');
  const header = document.getElementById('header');
  const bar = scene.querySelector('.scene-bar');
  const next = root.querySelector('.workflows');
  const panel = next.querySelector('.workflow-stage');
  const menu = next.querySelector('.workflow-index');
  const dolly = stage.querySelector('.screen-stage');
  const caption = stage.querySelector('.display-caption');
  const toolbar = stage.querySelector('.screen__controls');
  const slot = stage.querySelector('.instrument');
  const contact = root.querySelector('.reach');
  const screen = monitor.querySelector('.hero__screen');
  const chapterIds = [stack.id,'solar-scene','storage-scene',stage.id];
  const heights = () => Math.max(1,stack.offsetHeight - (plain.matches ? 1 : 2) * scene.offsetHeight);
  const ease = (x, from, to) => smooth(clamp((x-from)/(to-from)));
  const offset = (el, dy, alpha, scale=1, dx=0) => {
    el.style.transform = 'translate3d(' + dx.toFixed(2) + 'px,' + dy.toFixed(2) + 'px,0) scale('+scale.toFixed(5)+')';
    el.style.opacity = alpha.toFixed(4);
  };
  const camera = window.createEnergyCamera(scene,screen,()=>schedule());
  const machine=scene.querySelector('.assembly');
  // A transformed horizon becomes an offset parent. Accumulate the layout
  // offsets up to each sticky section, independent of the current animation.
  function withinStage(node, boundary) {
    let left=0,top=0;
    for(;node && node!==boundary;node=node.offsetParent) {
      left+=node.offsetLeft;
      top+=node.offsetTop;
    }
    return {left,top};
  }
  const wide=matchMedia('(min-width:961px) and (min-height:651px) and (orientation:landscape) and (prefers-reduced-motion:no-preference)');
  let position=null, last=0;
  function paint() {
    raf = 0;
    const h = scene.offsetHeight, still = reduced.matches;
    const box = stack.getBoundingClientRect();
    const target = next.getBoundingClientRect();
    const inHandoff = target.bottom >= -h && target.top <= h * 2.25;
    // Measure in the stage's own coordinates. The live rect still includes
    // last frame's translation when the wheel skips over the section boundary.
    const source = inHandoff && {...withinStage(slot,stage),width:slot.offsetWidth};
    const lower = notes.getBoundingClientRect();
    const cta = contact.getBoundingClientRect();
    const span = heights();
    const raw = clamp(-box.top / span)*end + (plain.matches ? 0 : clamp((-box.top-span)/h));
    const now=performance.now();
    if (HNStoryViewport.phone || still || position===null || Math.abs(position-raw)>.38 || raw>=2.99 || box.top>=0) position=raw;
    else {
      // Slight damping for notched mouse wheels. The document always stays native.
      const dt=clamp(now-last,8,32);
      position+=(raw-position)*(1-Math.exp(-dt/46));
      if (Math.abs(position-raw)>.00045) schedule();
      else position=raw;
    }
    last=now;
    const pos=Math.min(end,position);
    const leaving=position-pos;
    const progress = plain.matches ? 0 : clamp(1-target.top/h);
    const enter = plain.matches ? 1 : ease(leaving, .15, 1);
    const cinematic=wide.matches;
    const blend = ease(progress,.09,cinematic?.82:.9);
    const flow = inHandoff && withinStage(panel,next);
    const flowWidth = inHandoff && panel.offsetWidth;
    setActive(Math.round(pos));
    document.body.classList.toggle('after-opening', plain.matches ? box.bottom <= 72 : progress > .55);
    if (HNStoryViewport.phone && !plain.matches) {
      header.style.setProperty('--bar-paper',ease(progress,.36,.74).toFixed(3));
    } else if (header.style.getPropertyValue('--bar-paper')) header.style.removeProperty('--bar-paper');
    let display;
    if (box.bottom >= 0) {
      scene.style.setProperty('--exposure',1-ease(leaving,cinematic?.49:.28,cinematic?.8:.74));
      display=camera.draw(position,h,still);
      offset(bar, -leaving*h*.56, 1-ease(leaving,0,.22));
      bar.inert = leaving > .2;
      if (leaving>.48) text[end].inert=true;
      else if (active===end) text[end].inert=false;
    }
    if (inHandoff) {
      // Match the monitor's pixel bounds to the feature pane, then hand off to the real controls.
      const delta = plain.matches ? 0 : clamp(target.top,0,h);
      const dx = (flow.left - source.left)*blend;
      const dy = (flow.top - source.top)*blend;
      const zoom = 1 + (flowWidth/Math.max(source.width,1) - 1)*blend;
      const dissolve = ease(progress,.745,.92);
      const paper = ease(progress,.22,.88);
      stage.style.setProperty('--light',paper);
      stage.style.setProperty('--darken',ease(enter,.91,1));
      // Start the assembly inside the outgoing model instead of waiting for
      // the next section to arrive from below.
      dolly.style.translate = '0 '+(plain.matches ? 0 : -clamp(3-raw)*h)+'px';
      // The first tiles emerge from the controller in the rendered cabinet.
      // Keep tracking it until the glass fills the frame, even when reversing.
      let x=dx,y=dy+(1-enter)*42,scale=zoom;
      const iris=cinematic && leaving<1;
      if(iris) {
        // Once the cabinet fades its screen is centred and the GPU is idle.
        // Continue the same curve on that centre until the panel has landed.
        const anchor=display || {x:.5,y:.5};
        const rect=machine.getBoundingClientRect();
        const follow=1-ease(leaving,.32,.87);
        const arc=Math.sin(Math.PI*follow);
        scale=1-.8*follow;
        x=(rect.left+rect.width*anchor.x-source.left-source.width*.1)*follow;
        y=(rect.top+rect.height*anchor.y-source.top-source.width*.0625)*follow-arc*h*.09;
      }
      camera.align(plain.matches ? 1 : iris ? .22+.78*ease(leaving,.28,.96) : leaving,source.width);
      offset(caption, -(1-enter)*h*.06-blend*h*.18, ease(enter,.71,.93)*(1-ease(progress,.04,.38)));
      offset(toolbar, 10*blend, ease(enter,.89,1)*(1-ease(progress,.05,.32)));
      monitor.style.transform = 'translate3d('+x+'px,'+y+'px,0) scale('+scale+')';
      monitor.style.opacity = (1-dissolve)*(iris?ease(leaving,.27,.42):1);
      const swing=cinematic ? Math.sin(Math.PI*blend) : 0;
      const framing='perspective(1600px) rotateY('+(-14*swing)+'deg) rotateX('+(swing*5)+'deg)';
      screen.style.transform =
        'perspective(1450px) rotateX('+(1-enter)*17+'deg) rotateY('+(iris?(1-enter)*25:0)+'deg) scale('+(.85+.15*enter)+')';
      monitor.style.setProperty('--trace',cinematic?Math.sin(Math.PI*ease(leaving,.36,1)):0);
      // Project the two 16:10 surfaces with the same origin during the wipe.
      // The interactive toolbar and the caption keep their own focus targets.
      if(cinematic) {
        const match=source.width*zoom/Math.max(flowWidth,1);
        const shiftX=source.left+dx-flow.left;
        const shiftY=source.top+dy-flow.top-delta;
        if(leaving>=1) screen.style.transform=framing;
        panel.style.transform='translate3d('+shiftX+'px,'+shiftY+'px,0) scale('+match+') '+framing;
        const reveal=ease(progress,.42,.84);
        panel.style.clipPath=reveal===1?'':'inset(0 0 0 '+(100-100*reveal)+'% round 11px)';
        panel.style.opacity=progress>.42?1:0;
      } else {
        panel.style.transform = 'translateY(' + (-delta) + 'px)';
        panel.style.opacity = plain.matches ? 1 : ease(progress,.64,.765);
        panel.style.clipPath='';
      }
      offset(menu, plain.matches ? 0 : -delta + (1-blend)*h*.18, plain.matches ? 1 : ease(progress,.42,.87));
      toolbar.toggleAttribute('data-away', enter<.9 || progress>.32);
      monitor.toggleAttribute('data-away', enter<.86 || progress>.68);
      next.toggleAttribute('data-away', !plain.matches && progress<.68);
      const hold = enter < .96 || progress > .04;
      if (monitor.hasAttribute('data-scroll-hold') !== hold) {
        monitor.toggleAttribute('data-scroll-hold',hold);
        monitor.dispatchEvent(new Event('hn-scroll-hold'));
      }
    }
    if (lower.bottom>=-h && lower.top<=2*h) {
      const t=clamp((h-lower.top)/(h+lower.height));
      photo.style.transform = still ? 'none' : 'translateY(' + ((t - .5) * 22) + '%)';
      const inset = still || HNStoryViewport.phone ? 0 : 1-ease(1-lower.top/h,0,.76);
      notes.style.setProperty('--edge',inset*5+'%');
      notes.style.setProperty('--curve',inset*22+'px');
    }
    if (cta.top<h) contact.style.setProperty('--crop',(still ? 62 : 45+clamp(1-cta.top/h)*36)+'%');
  }
  const schedule = () => { if (!raf) raf = requestAnimationFrame(paint); };
  function go(index) {
    const distance = heights();
    const hash = '#' + chapterIds[index];
    if (window.HNPage && window.HNPage.url().hash !== hash) window.HNPage.push({},hash);
    const top = index > end ? window.scrollY + stage.parentElement.getBoundingClientRect().top :
      window.scrollY + stack.getBoundingClientRect().top + distance * index / end;
    scrollTo({ top, behavior: reduced.matches ? 'instant' : 'smooth' });
  }
  rail.forEach((button, i) => button.addEventListener('click', () => go(i)));
  scene.querySelector('.continue').addEventListener('click', () => go(active + 1));
  // Keep native Tab order across the two superimposed sections. Mouse and touch never snap.
  stage.parentElement.addEventListener('focusin', event => {
    if (plain.matches || !event.target.matches(':focus-visible')) return;
    if (event.target.closest('[data-away]')) {
      const section = next.contains(event.target) ? next : stage.parentElement;
      window.scrollBy({top:section.getBoundingClientRect().top,behavior:'instant'});
      paint();
    }
  });
  function openSection() {
    const target = document.getElementById(window.HNPage?.url().hash.slice(1));
    const details = target?.closest('.briefs details');
    if (details) details.open = true;
  }
  document.addEventListener('click', event => {
    const link = event.target.closest('a[href]');
    if (link && window.HNPage?.targetOf(link).pathname === '/index.html') {
      const id = window.HNPage.targetOf(link).hash.slice(1);
      const details = document.getElementById(id)?.closest('.briefs details');
      if (details) details.open = true;
    }
  }, true);
  openSection();
  addEventListener('popstate', openSection);
  addEventListener('scroll', schedule, {passive:true});
  for (const ev of ['pageshow','hn-story-resize','load','hn-language-change']) addEventListener(ev, schedule);
  plain.addEventListener('change', schedule);
  reduced.addEventListener('change', schedule);
  new ResizeObserver(schedule).observe(next);
  paint();
})();
