(() => {
  'use strict';
  const section = document.getElementById('workflows');
  const crossing = section?.closest('.crossing');
  if (!crossing) return;
  const lead = crossing.querySelector('.showroom');
  const group = section.querySelector('[role=tablist]');
  const tabs = [...group.querySelectorAll('[role=tab]')];
  const panes = tabs.map(tab => document.getElementById(tab.getAttribute('aria-controls')));
  const cards = panes.map(el => ({
    el, surface:el.querySelector('a'), image:el.querySelector('img'), text:el.querySelector('div')
  }));
  const small = matchMedia('(max-height:650px) and (orientation:landscape), (prefers-reduced-motion:reduce)');
  const clamp = x => Math.min(1,Math.max(0,x));
  const ease = x => clamp(x)**2 * (3-2*clamp(x));
  const selected = () => tabs.findIndex(tab=>tab.getAttribute('aria-selected')==='true');
  let current=selected(), pin, tween, frame=0, position=current, active=false, marks;
  let warmed=false, lastScroll=0, lastDraw=0;

  function schedule() {
    if (!frame) frame=requestAnimationFrame(draw);
  }
  function layout() {
    current=selected();
    section.toggleAttribute('data-tour', !small.matches);
    crossing.toggleAttribute('data-tour-steps', !small.matches);
    const height=lead.offsetHeight;
    active=!small.matches && section.offsetHeight<=height+1;
    crossing.toggleAttribute('data-tour-steps',active);
    section.toggleAttribute('data-tour',active);
    marks=tabs.map(el=>[el.offsetLeft,el.offsetTop,el.offsetWidth/group.clientWidth]);
    if (!active) {
      cards.forEach(clear);
      pin=tween=null;
    }
    schedule();
  }
  function clear({el,surface,image,text}) {
    el.removeAttribute('data-glide');
    el.inert=false;
    el.style.zIndex='';
    surface.style.clipPath=surface.style.transform=image.style.transform='';
    text.style.opacity=text.style.transform='';
  }
  function select(i) {
    if(current===i) return;
    const oldAnchor=document.activeElement;
    const tabFocused=tabs.includes(oldAnchor);
    const linkFocused=panes[current].contains(oldAnchor);
    current=i;
    tabs.forEach((tab,n)=>{
      const show=n===i;
      tab.tabIndex=show ? 0 : -1;
      tab.setAttribute('aria-selected',String(show));
      panes[n].hidden=!show;
    });
    if(tabFocused) tabs[i].focus({preventScroll:true});
    if(linkFocused) {
      panes[i].inert=false;
      panes[i].querySelector(oldAnchor.classList.contains("workflow-link")?".workflow-link":"a")?.focus({preventScroll:true});
    }
  }
  // The native tab handler has already selected its destination by the time
  // these events bubble. Keep the selection until the visitor resumes the trip.
  function manual() {
    if(!active) return;
    const i=selected();
    if(i<0) return;
    // Inside the sticky span all six anchors share the same visual origin.
    // Start the next wheel gesture from the requested tab, in either direction.
    const rect=crossing.getBoundingClientRect(), height=lead.offsetHeight;
    const range=rect.height-height-section.offsetHeight;
    if(-rect.top>=height-1 && -rect.top<=height+range+1) {
      scrollTo({top:scrollY+rect.top+height+range*i/(tabs.length-1),behavior:'instant'});
    }
    pin={index:i,y:scrollY};
    tween={from:tween ? current : position,start:performance.now()};
    current=i;
    schedule();
  }
  group.addEventListener('click',event=>{
    if(event.target.closest('[role=tab]')) manual();
  });
  group.addEventListener('keydown',event=>{
    if(event.defaultPrevented && event.target.matches('[role=tab]')) manual();
  });

  // The two planes share a moving horizontal seam. Images track more slowly
  // than their masks; a separate line carries the caption and action.
  function glide(i,d) {
    const {el,surface,image,text}=cards[i];
    if(Math.abs(d)<.006) d=0;
    const distance=Math.abs(d)>.994 ? 1 : Math.abs(d);
    el.toggleAttribute('data-glide',distance<1);
    el.inert=i!==current;
    if(distance>=1) return;
    const incoming=d>0;
    el.style.zIndex=incoming?'2':'1';
    // Keep an opaque base throughout the wipe. A second moving mask can
    // expose a bright strip when the compositor rounds to device pixels.
    if(HNStoryViewport.phone) {
      surface.style.clipPath=incoming?'inset('+(distance*100)+'% 0 0 0)':'none';
      surface.style.transform='none';
      image.style.transform='translate3d(0,'+(d*5)+'%,0) scale('+(1+distance*.11)+')';
      text.style.opacity=i===current?'1':'0';
      text.style.transform='translate3d(0,'+(d*10)+'px,0)';
      return;
    }
    const cut=distance*100+'%';
    surface.style.clipPath=distance===0?'none':incoming?'inset('+cut+' 0 0 round 10px)':'inset(0 0 '+cut+' round 10px)';
    surface.style.transform='translateY('+(d*1.4)+'%)';
    image.style.transform='translateY('+(d*23)+'%) scale('+(1+distance*.085)+')';
    text.style.opacity=1-ease(distance*2);
    text.style.transform='translateY('+(d*22)+'px)';
  }
  function draw(now) {
    frame=0;
    if (!active) return;
    const rect=crossing.getBoundingClientRect();
    const height=lead.offsetHeight;
    if(rect.top>height*1.2 || rect.bottom<-height) {
      pin=tween=null;
      return;
    }
    if (!warmed) {
      warmed=true;
      cards.forEach(({image})=>{image.loading='eager';});
    }
    const range=Math.max(1,rect.height-height-section.offsetHeight);
    const fraction=clamp((-rect.top-height)/range)*(tabs.length-1);
    let next=Math.floor(fraction)+ease((fraction%1-.18)/.64);
    if(pin) {
      if(Math.abs(pin.y-scrollY)<height*.19) next=pin.index;
      else {
        pin=null;
        if(Math.abs(next-position)>1) tween={from:position,start:now};
      }
    }
    if (document.querySelector('.hn-viewer[open]')) next=current;
    // Finish framing a complete page if the wheel stops mid-reveal.
    if(!HNStoryViewport.phone && next!==Math.round(next)) {
      if(now-lastScroll>150) next=Math.round(next);
      else schedule();
    }
    const elapsed=Math.max(1,now-lastDraw);
    lastDraw=now;
    if(!HNStoryViewport.phone && !tween && Math.abs(position-next)<1 && Math.abs(position-next)>.0005) {
      next=position+(next-position)*(1-Math.exp(-Math.min(40,elapsed)/62));
      schedule();
    }
    select(Math.round(next));
    const mix=tween?ease((now-tween.start)/420):1;
    const from=tween?tween.from:next;
    if(mix<1) schedule(); else tween=null;
    position=from+(next-from)*mix;
    // For a direct jump only show the source and target, not intermediate tabs.
    const a=Math.round(from), b=Math.round(next);
    if(mix<1 && Math.abs(a-b)>1) {
      const sign=Math.sign(b-a);
      cards.forEach((card,i)=>glide(i,i===a ? -mix*sign : i===b ? (1-mix)*sign : 1));
    } else {
      cards.forEach((card,i)=>glide(i,i-position));
    }
    const start=marks[Math.floor(position)], end=marks[Math.ceil(position)];
    if(!start || !end) return;
    const [x,y,w]=start.map((v,k)=>v+(end[k]-v)*(position%1));
    group.style.setProperty('--mark-x',x+'px');
    group.style.setProperty('--mark-y',y+'px');
    group.style.setProperty('--mark',w);
  }
  addEventListener('scroll',()=>{lastScroll=performance.now();schedule();},{passive:true});
  for (const ev of ['load','hn-story-resize','pageshow','hn-language-change']) addEventListener(ev,layout);
  small.addEventListener('change',layout);
  document.fonts.ready.then(layout);
  layout();
})();
