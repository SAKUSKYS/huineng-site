// Between stops, the two station displays travel on the same 16:10 plane.
// Keep the link targets in normal document flow; only their artwork moves.
(() => {
  'use strict';
  const stops = [...document.querySelectorAll('.field-stop')];
  const index = document.getElementById('solutions');
  const links = [...index.querySelectorAll('.sol')];
  const tour = document.querySelector('.field-tour');
  const workflow = document.querySelector('#workflows');
  const collection = document.querySelector('#products');
  const lineup = collection.querySelector('.horizon');
  const equipment = collection.querySelector('.equipment');
  const path = document.getElementById('power-path');
  const pin = path.querySelector('.path-stage');
  const mode = matchMedia('(min-width:961px) and (min-height:651px) and (orientation:landscape) and (prefers-reduced-motion:no-preference)');
  const frames = stops.map(stop=>({
    el:stop.querySelector('.on-site'), picture:stop.querySelector('.on-site__back'),
    container:stop.querySelector('.horizon'), monitor:stop.querySelector('.on-site__display')
  }));
  if (!frames.length || frames.length!==links.length) return;
  const clamp = value=>Math.max(0,Math.min(1,value));
  const ease = (x,a=0,b=1)=>{const u=clamp((x-a)/(b-a));return u*u*(3-2*u)};
  const px = v=>v.toFixed(2)+'px';
  const set = (el,k,v)=>el.style.setProperty('--'+k,v);
  const mix = (a,b,p)=>a+(b-a)*p;
  let enabled, bridge, raf, needsLayout=true, productArt, region, nav, fieldWidth, screenWidth, fieldsVisible;
  function schedule() { if(!raf) raf=requestAnimationFrame(draw); }
  function layout() { needsLayout=true;schedule(); }
  function artwork() {
    frames.forEach(({picture},i)=>{
      set(links[i],'picture','url("'+picture.src+'")');
    });
  }
  function measure(h) {
    needsLayout=false;
    region=null;
    fieldsVisible=undefined;
    index.classList.toggle('journey-index',mode.matches);
    tour.toggleAttribute('data-film',mode.matches);
    enabled=mode.matches && frames.every(({el})=>el.offsetHeight<=h+1);
    tour.toggleAttribute('data-film',enabled);
    fieldWidth=frames[0].container.offsetWidth;
    screenWidth=document.documentElement.clientWidth;
    nav=parseFloat(getComputedStyle(pin).top)||76;
    productArt=equipment.querySelector('.device-art');
    bridge=enabled && !!productArt && collection.hasAttribute('data-track') && path.classList.contains('is-track');
    for (const el of [collection,path]) {
      el.toggleAttribute('data-bridge',bridge);
      el.removeAttribute('data-away');
    }
    if(!enabled) {
      for(const {el} of frames) {
        el.style.clipPath=el.style.maskImage=el.style.opacity='';
        el.removeAttribute('data-passive');
      }
    }
    if(!mode.matches) {
      workflow.style.removeProperty('--depart');
      workflow.removeAttribute('data-depart');
    }
  }
  // The entry window grows from the real first thumbnail. Its photo is
  // shared with the back of the first instrument, including CMS edits.
  function aperture(x,y,w,h,screenW,screenH,t) {
    if(t>=1) return 'none';
    const inset=[y,screenW-x-w,screenH-y-h,x].map(v=>px((1-t)*Math.max(0,v)));
    return 'inset('+inset.join(' ')+' round '+px(16*Math.sin(Math.PI*t))+')';
  }
  function chapter(i,top,h,width,card,depart) {
    const frame=frames[i], el=frame.el;
    const d=top/h, offset=Math.abs(d);
    const first=i===0 && d>0;
    const last=i===frames.length-1 && d<0;
    const visible=first ? d<.92 : last ? (bridge?depart<1:offset<1) : offset<.94;
    set(el,'in-frame',visible?'visible':'hidden');
    if(!visible) return;
    const side=i%2?-1:1;
    const distance=first||last?0:ease(offset,.115,.885);
    const arch=Math.sin(Math.PI*distance);
    const screenFlight=first?1-ease(1-d,.39,.95):0;
    const copy=first?ease(1-d,.54,.94):last?1-ease(depart,.05,.42):1-ease(offset,.16,.415);
    const zoom=first?1-ease(1-d,.04,.9):last?ease(depart):arch;
    set(el,'pin',px(last&&!bridge?0:-top));
    set(el,'body-alpha',copy);
    set(el,'copy-x',px(-side*width*.085*(1-copy)));
    set(el,'lens',1+zoom*.17);
    set(el,'pan',px(-side*width*.038*zoom));
    set(el,'glass',(-20+distance*140)+'%');
    el.toggleAttribute('data-passive',copy<.34);
    // Sweep both monitors through exactly the same centre, matching their
    // normal, angle, reflection and scale on either side of the moving seam.
    const direction=d>0?-side:side;
    const dx=-side*width*.42*distance;
    const yaw=-side*6*(1-2*distance)+direction*arch*22;
    const pitch=arch*9;
    const zoomScreen=1+arch*.2;
    const shift=first?screenFlight*width*.27:0;
    set(el,'pose','perspective(1750px) translate3d('+px(dx+shift)+','+px(-arch*h*.026)+',0) rotateY('+
        (yaw+screenFlight*19)+'deg) rotateX('+pitch+'deg) scale('+(zoomScreen-screenFlight*.16)+')');
    set(el,'screen-alpha',first?ease(1-d,.36,.85):last?1-ease(depart,.31,.39):1);
    set(el,'detail',copy*ease(1-offset,.7,.96));
    el.style.opacity=first?ease(1-d,.08,.26):'';
    el.style.clipPath=first ? aperture(card.left,card.top,card.width,card.height,screenWidth,h,ease(1-d,.1,.84)):'';
    if(!first && d>0) {
      const reveal=ease(1-d,.24,.76)*126-13;
      el.style.maskImage='linear-gradient('+(side>0?270:90)+'deg,#000 '+(reveal-12)+'%,transparent '+(reveal+12)+'%)';
    } else el.style.maskImage='';
  }
  function products(box,h,enter,source) {
    const stageH=h-nav;
    const exit=clamp((h-box.bottom)/stageH);
    const leaves=ease(exit,.06,.94);
    const rise=ease(enter,.38,.96);
    const visibility=ease(enter,.45,.91)*(1-ease(exit,.03,.48));
    const atEnd=exit>=1;
    const dy=enter<1?nav-box.top:h-box.bottom;
    const device=equipment.getBoundingClientRect(), total=lineup.getBoundingClientRect();
    const art=equipment.querySelector('.device-plane:not([hidden]) .device-art')||productArt;
    const w=art.offsetWidth, rh=art.offsetHeight;
    const cx=device.left+device.width*.5, cy=device.top-total.top+device.height*.5;
    const screen=source.monitor.offsetWidth;
    const fromX=screenWidth*.5-source.container.offsetWidth*.21;
    const travel=1-rise;
    // Let native sticky positioning carry the entire product sequence.
    set(collection,'settle',px((enter<1 && enter>0) || (exit>0 && !atEnd)?dy:0));
    set(collection,'arrival','translate3d('+px((fromX-cx)*travel)+','+
        px((stageH*.5-cy)*travel)+',0) perspective(1750px) rotateY('+(travel*6)+'deg) scale('+mix(1,screen/Math.max(1,w),travel)+')');
    set(collection,'paper',ease(enter,.27,.88));
    set(collection,'dusk',ease(exit,.12,.71));
    set(collection,'ink-in',visibility);
    set(collection,'swing-x',px((1-visibility)*(exit>0?-72:75)));
    set(collection,'device-alpha',ease(enter,.14,.33));
    collection.toggleAttribute('data-away',visibility<.2);
    set(path,'pre-roll',px(exit>0 && !atEnd?nav-box.bottom:0));
    set(path,'aperture',aperture(cx-w*.5,cy-rh*.5,w,rh,screenWidth,stageH,leaves));
    set(path,'approach',1+(1-leaves)*.54);
    set(path,'interface',ease(exit,.59,.94));
    set(path,'lens-alpha',ease(exit,.035,.34));
    path.toggleAttribute('data-away',exit<.85);
  }
  function draw() {
    raf=0;
    const h=HNStoryViewport.height;
    if(needsLayout) measure(h);
    if(!mode.matches) return;
    const start=index.getBoundingClientRect();
    const box=collection.getBoundingClientRect();
    // The solutions index and product section already bound the field tour.
    // Avoid forcing a layout for each instrument while reading other sections.
    const panels=enabled && start.top<h*1.2 && box.top>-h && stops.map(stop=>stop.getBoundingClientRect());
    const within=start.top<h*1.45 && start.bottom>-h;
    const card=panels && panels[0].top>0 && panels[0].top<h ? links[0].getBoundingClientRect():null;
    const depart=bridge?clamp(1-(box.top-nav)/(h-nav)):0;
    // With a long caption or a shorter viewport, let the last station
    // scroll out normally instead of pinning it above a native accordion.
    const nextRegion=box.top>=h?'before':box.bottom<=nav?'after':
        box.top<=nav && box.bottom>=h?'inside':'transition';
    if(bridge && (nextRegion==='transition' || region!==nextRegion)) {
      products(box,h,depart,frames[frames.length-1]);
      region=nextRegion;
    }
    const amount=1-(start.top-nav)/(h-nav);
    const departure=ease(amount,.14,.91);
    set(workflow,'depart',departure);
    workflow.toggleAttribute('data-depart',departure>0);
    if(within) links.forEach((link,i)=>set(link,'approach',1-ease(amount,.09+i*.075,.65+i*.075)));
    if(!enabled) return;
    if(panels && panels[0].top<h*1.2) {
      fieldsVisible=true;
      frames.forEach((frame,i)=>chapter(i,panels[i].top,h,fieldWidth,card,depart));
    } else if (fieldsVisible!==false) {
      fieldsVisible=false;
      for(const {el} of frames) set(el,'in-frame','hidden');
    }
  }
  const assets=new MutationObserver(artwork);
  for(const {picture} of frames) assets.observe(picture,{attributes:true,attributeFilter:['src']});
  artwork();
  const sizes=new ResizeObserver(layout);
  for(const el of [collection,path,...stops]) sizes.observe(el);
  mode.addEventListener('change',layout);
  addEventListener('scroll',schedule,{passive:true});
  for(const e of ['pageshow','load','hn-story-resize','hn-language-change']) addEventListener(e,layout);
  document.fonts.ready.then(layout);
  draw();
})();
