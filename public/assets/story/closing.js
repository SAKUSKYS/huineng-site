// Four joins, one set of geometry reads. The existing sticky sections still
// own their cameras, links, content and the whole scroll distance.
(() => {
  'use strict';
  const root = document.getElementById('narrative');
  const phone = document.getElementById('mobile-app');
  const field = document.getElementById('cases');
  const list = field?.querySelector('.installations');
  const services = document.getElementById('services');
  const about = document.getElementById('about');
  const stats = document.getElementById('stats');
  const contact = document.getElementById('proposal');
  if (!root || !phone || !field || !list || !services || !about || !stats || !contact) return;

  const cards = [...list.querySelectorAll('.case__body')];
  const desktop = matchMedia('(min-width:961px) and (min-height:651px) and (orientation:landscape) and (prefers-reduced-motion:no-preference)');
  const ease = value => {
    const t = Math.min(1,Math.max(0,value));
    return t*t*(3-2*t);
  };
  function set(node, name, n, unit='') {
    const value = n.toFixed(4) + unit;
    if (node.style.getPropertyValue(name) !== value) node.style.setProperty(name,value);
  }

  function trace(section, t) {
    set(section,'--pulse',.06-1.1*t);
    set(section,'--wire-drift',18*(t-.5),'px');
  }

  function conductors(section) {
    const svg = document.createElementNS('http://www.w3.org/2000/svg','svg');
    svg.setAttribute('class','closing-lines');
    svg.setAttribute('aria-hidden','true');
    svg.setAttribute('viewBox','0 0 1600 100');
    svg.setAttribute('preserveAspectRatio','none');
    const wires = [
      'M-10 28 Q435 117 945 36 Q1270 -13 1610 33',
      'M-10 19 Q435 110 945 32 Q1270 -14 1610 24',
      'M-10 38 Q435 125 945 40 Q1270 -12 1610 42'
    ];
    for (const [i, d] of [...wires, wires[0]].entries()) {
      const path = document.createElementNS(svg.namespaceURI,'path');
      path.setAttribute('d', d);
      if (i === wires.length) {
        path.setAttribute('class','pulse');
        path.setAttribute('pathLength','1');
      } else path.setAttribute('opacity', i ? '.36' : '.72');
      svg.append(path);
    }
    section.append(svg);
  }

  let frame = 0;
  function render() {
    frame = 0;
    if (!desktop.matches) return;
    const h = window.HNStoryViewport?.height || innerHeight;
    const scene = field.getBoundingClientRect();
    if (scene.top > h + 120) return;
    const row = list.getBoundingClientRect();
    const company = about.getBoundingClientRect();
    const numbers = stats.getBoundingClientRect();
    const last = contact.getBoundingClientRect();
    const enter = (y, distance) => ease((h - y) / (distance * h));

    set(phone,'--field-height',scene.height,'px');
    set(field,'--field-rise',42*(1-enter(scene.top,.75)),'px');
    cards.forEach((card,i) => {
      const lift = 1-enter(row.top+h*i*.045,.44);
      set(card,'--case-rise',(26+6*i)*lift,'px');
    });
    trace(field,enter(scene.bottom-h*.08,.98));

    // The board comes to rest before the first service step. Keep its own
    // SVG camera free to zoom between steps and ease away only after the last.
    const into = 1-enter(scene.bottom,.84);
    const out = enter(company.top,.94);
    set(services,'--plan-rise',46*into+40*out,'px');
    set(services,'--plan-scale',1-.08*into-.11*out);
    set(about,'--profile-rise',36*(1-enter(company.top,.67)),'px');
    const sweep = enter(numbers.top,.66);
    set(stats,'--readout',sweep);
    set(stats,'--line-light',Math.sin(Math.PI*sweep));
    trace(contact,enter(last.top,.74));
    set(contact,'--reach-rise',28*(1-enter(last.top,.56)),'px');
  }

  function schedule() {
    if (desktop.matches && !frame) frame = requestAnimationFrame(render);
  }
  const resize = new ResizeObserver(schedule);
  function configure() {
    root.toggleAttribute('data-closing',desktop.matches);
    if (!desktop.matches) {
      resize.disconnect();
      removeEventListener('scroll',schedule);
      return;
    }
    if (!field.querySelector('.closing-lines')) {
      conductors(field);
      conductors(contact);
    }
    for (const node of [field,services,about]) resize.observe(node);
    addEventListener('scroll',schedule,{passive:true});
    schedule();
  }
  desktop.addEventListener('change',configure);
  for (const event of ['hn-story-resize','hn-language-change','pageshow','load']) addEventListener(event,schedule);
  configure();
})();
