(() => {
  'use strict';
  const section = document.querySelector('.delivery-story');
  const stage = section?.querySelector('.horizon');
  const steps = [...section?.querySelectorAll('.flow__step') || []];
  if (!stage || steps.length !== 5) return;
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const repeat = (n,template) => Array.from({length:n},(_,i)=>template(i)).join('');
  const clamp = value => Math.min(1, Math.max(0, value));
  const ease = (t,a,b) => {
    const v = clamp((t-a)/(b-a));
    return v*v*(3-2*v);
  };
  const controls = document.createElement('div');
  controls.className = 'service-controls';
  const tabs = steps.map((step,i) => {
    const title = step.querySelector('h4');
    title.id ||= 'service-heading-'+i;
    const button = document.createElement('button');
    button.type = 'button';
    button.setAttribute('aria-labelledby',title.id);
    button.textContent = String(i+1).padStart(2,'0');
    controls.append(button);
    return button;
  });
  // Cabinet faces are local drawings in two oblique planes, built on the
  // floor's 1:2 projection. The survey and the finished plant share outlines.
  function bay(i,legacy=false) {
    return `<g transform="translate(${180+90*i} ${329+45*i})">
      <path d="M0 -221l53 -26.5 88 44 -53 26.5Z" fill="${legacy?'#d8dce5':'#e1f2ff'}"/>
      <path d="M88 44v-221l53 -26.5v221Z" fill="${legacy?'#aab1bc':'url(#del-side)'}"/>
      <g transform="skewY(26.565)">
        <rect y="-221" width="88" height="221" fill="${legacy?'#e4e8ed':'url(#del-door)'}"/>
        <path d="M4 -214h80v70H4ZM4 -139h80v125H4Z" fill="none"/>
        <path d="M0 -10h88V0H0Z" fill="#204163"/>
        <path d="M11 -211h62M6 -136H81" stroke="#fff"/>
        ${legacy ? '<circle cx="43" cy="-182" r="19" fill="#fff"/><path d="M25 -185h5m14 -16v6m16 10h-5m-12 3l-8 -8" fill="none"/>' :
          '<rect x="12" y="-204" width="64" height="43" rx="2" fill="#123559"/><rect x="17" y="-199" width="41" height="30" rx="1" fill="#1263a5"/><path d="M19 -184h8l4 -8 5 16 5 -11 4 3h10" stroke="#77e2f9" stroke-width="2" fill="none"/><path d="M62 -196h8m-8 6h8m-8 6h8m-8 6h8" stroke="#b9e9fc"/>'}
        ${repeat(3,j => `<circle cx="${19+16*j}" cy="-152" r="3.2" fill="${j===0?'#2dcdae':'#abc5e1'}"/>`)}
        <path d="M44 -128v25m0 20v32m-11 -71h22m-11 39l-10 -16" fill="none" stroke="#1971cb" stroke-width="2"/>
        <circle cx="44" cy="-103" r="3" fill="#fff"/><circle cx="44" cy="-83" r="3" fill="#fff"/>
        <rect x="71" y="-106" width="5" height="28" rx="2.5" fill="#234d76"/>
        ${repeat(6,j => `<path d="M17 ${-41+j*4}h54" stroke-width="1.6"/>`)}
      </g>
      <g transform="translate(88 -177) skewY(-26.565)" stroke="#426e9e">
        ${repeat(7,j => `<path d="M9 ${21+j*5}h35"/>`)}
        ${repeat(6,j => `<path d="M9 ${171+j*5}h35"/>`)}
      </g></g>`;
  }
  const art = document.createElement('div');
  art.className = 'service-visual';
  art.setAttribute('aria-hidden','true');
  art.innerHTML = `<svg viewBox="0 0 900 660" fill="none" stroke-linecap="round" stroke-linejoin="round">
    <defs>
      <linearGradient id="del-door" x1="0" x2="1" y1="0" y2=".2">
        <stop stop-color="#fff"/><stop offset="1" stop-color="#b6d7f8"/>
      </linearGradient>
      <linearGradient id="del-side" x1="0" x2=".6" y1=".14" y2=".74">
        <stop stop-color="#4d8fcf"/><stop offset="1" stop-color="#7eb5ed"/>
      </linearGradient>
      <linearGradient id="del-floor" x1=".5" x2=".5" y1="0" y2="1">
        <stop stop-color="#c6e3ff"/><stop offset="1" stop-color="#ffffff"/>
      </linearGradient>
    </defs>
    <g data-layer="world">
      <g stroke="#598bc3" stroke-width="1.3">
        <path d="M34 331l418 -209 414 207v12L448 550 34 343Z" fill="#a7c6e8"/>
        <path d="M34 331l418 -209 414 207 -418 209Z" fill="url(#del-floor)"/>
        <g stroke="#93bbdf" opacity=".61" stroke-width=".85">
          ${repeat(19,i=>`<path d="M${34+(i+1)*20.9} ${331-(i+1)*10.45}l414 207 M${34+(i+1)*20.7} ${331+(i+1)*10.35}l418 -209"/>`)}
        </g>
        <path d="M205 377l253 126 247 -123M320 206l125 -62 148 74" stroke-dasharray="7 7"/>
      </g>
      <g data-layer="extension" stroke="#598bc3" stroke-width="1.3">
        <path d="M502 535l221 -111 151 76v11L653 622l-151 -76Z" fill="#a7c6e8"/>
        <path d="M502 535l221 -111 151 76 -221 111Z" fill="url(#del-floor)"/>
        <g stroke="#93bbdf" opacity=".61" stroke-width=".85">
          ${repeat(10,i=>`<path d="M${502+(i+1)*20.1} ${535-(i+1)*10.09}l151 76"/>`)}
          ${repeat(6,i=>`<path d="M${502+(i+1)*21.57} ${535+(i+1)*10.86}l221 -111"/>`)}
        </g>
      </g>
      <g data-layer="measure" stroke="#3283db" stroke-width="1.5">
        <path d="M31 361l416 208m-18 -28v39M51 338v42m-9 -8h19m359 182h19M481 552l397 -199m-2 -12v24m-391 176v26"/>
        <path d="M275 169V55l184 -37 331 167v195M180 313V81m0 242h-40m0 -215h40M155 98v240" stroke-dasharray="5 7"/>
        ${repeat(3,i=>`<g transform="translate(${180+90*i} ${329+45*i})">
          <path d="M0 0v-221l53 -26.5 88 44v221L88 44Z M0 -221l88 44 53 -26.5M88 -177V44 M0 -134l88 44"/>
          <path d="M53 -247V-26L0 0M53 -26l88 44" stroke-dasharray="4 6"/></g>`)}
        <path d="M241 164v-77l125 -62h80M676 361v-79l102 -51" stroke-width="2.5"/>
        <circle cx="241" cy="164" r="5" fill="#087aff"/><circle cx="676" cy="361" r="5" fill="#087aff"/>
        <circle cx="241" cy="164" r="13"/><circle cx="676" cy="361" r="13"/>
      </g>
      <g data-layer="bays" stroke="#386998" stroke-width="1.05">${repeat(3,i=>bay(i))}</g>
      <g data-layer="routes" stroke-linecap="round">
        ${repeat(3,i=>`<path d="M${220+90*i} ${348+45*i}l${-47+i*6} ${23.5-i*3}L443 ${506.5-i*6} ${650-i*6} ${403-i*3} 525 340.5" stroke="#117ce7" stroke-width="4" pathLength="1"/>`)}
      </g>
      <g data-layer="gateway" transform="translate(510 326)" stroke="#20517e">
        <path d="M0 0l72 -36 111 55.5L111 56Z" fill="#fff"/>
        <path d="M111 56l72 -36V-8l-72 36Z" fill="#78b4ed"/>
        <path d="M0 -28l72 -36 111 56 -72 36Z" fill="url(#del-door)"/>
        <g transform="skewY(26.565)">
          <rect x="0" y="-28" width="111" height="28" fill="#214d7c"/>
          ${repeat(6,i=>`<rect x="${6+i*13}" y="-19" width="10" height="12" fill="#051939"/><circle cx="${9+i*13}" cy="-22" r="1.5" stroke="none" fill="#66fcd8"/>`)}
          <path d="M89 -17h15v8H89Z" fill="#56b5ff"/>
        </g>
        ${repeat(8,i=>`<path d="M${50+i*5} ${-39+i*2.5}l37 18.5" stroke="#5d87b0" stroke-width="2"/>`)}
      </g>
      <path data-layer="uplink" d="M617 314l59 -30v-42l30 -15v-59" stroke="#0d82ea" stroke-width="4" pathLength="1"/>
      <g data-layer="display">
        <g transform="translate(493 39) skewY(6)">
          <rect width="343" height="218" rx="9" stroke="#84cbff" stroke-width="3" fill="#122f53"/>
          <image x="7" y="7" width="329" height="204" href="/assets/img/screens/park.png" preserveAspectRatio="xMidYMid slice"/>
        </g>
      </g>
      <g data-layer="signoff">
            <circle cx="0" cy="0" r="29" fill="#047c76" stroke="white" stroke-width="4"/>
            <path d="M-13 0l9 10 18 -21" fill="none" stroke="white" stroke-width="5"/>
      </g>
      <g data-layer="refresh" stroke="#6c839c" stroke-width="1.2" transform="translate(677 438) scale(.85)">
        ${bay(-2,true)}
      </g>
      <path data-layer="retrofit" d="M706 573l-48 24 -126 -63 118 -59v-72" pathLength="1" stroke="#09a9a4" stroke-width="4"/>
    </g>
  </svg>`;
  stage.append(controls,art);
  const layer = name => art.querySelector('[data-layer="'+name+'"]');
  const world = layer('world'), survey=layer('measure'), gateway=layer('gateway');
  const display=layer('display'), older=layer('refresh'), mark=layer('signoff');
  const routes = [...layer('routes').children], uplink = layer('uplink'), retrofit = layer('retrofit');
  const bays=[...layer('bays').children], extension=layer('extension');
  const strokes = [...survey.querySelectorAll('path:not([stroke-dasharray])')];
  for (const path of [...routes,uplink,retrofit,...strokes]) {
    path.setAttribute('pathLength','1');
    path.setAttribute('stroke-dasharray','1');
  }
  function renderPlan(t) {
    const build = ease(t,.02,.97), connect=ease(t,1.06,1.72);
    const handover=ease(t,2.14,3), expand=ease(t,3.03,4);
    const panX=21*build-64*connect+36*handover-13*expand;
    const panY=4+35*build-6*connect+32*handover-47*expand;
    const zoom=1+.08*build-.06*connect-.08*handover+.045*expand;
    world.setAttribute('transform','translate('+(450+panX)+' '+(300+panY)+') scale('+zoom+') translate(-450 -300)');
    survey.style.opacity=1-ease(t,.04,.87);
    strokes.forEach((path,i)=>{path.style.strokeDashoffset=1-ease(t,-.82+i*.02,-.25+i*.018);});
    bays.forEach((bay,i)=>{
      const lift=ease(t,.045+.11*i,.76+.11*i);
      bay.setAttribute('transform','translate('+(180+90*i)+' '+(329+45*i-72*(1-lift))+')');
      bay.style.opacity=ease(lift,.1,.78);
    });
    gateway.style.opacity=ease(t,1.14,1.65);
    gateway.setAttribute('transform','translate(510 '+(326-56*(1-connect))+')');
    routes.forEach((path,i)=>{path.style.strokeDashoffset=1-ease(t,1.24+i*.08,1.77+i*.08);});
    uplink.style.strokeDashoffset=1-ease(t,2.05,2.54);
    display.style.opacity=ease(t,2.38,2.88);
    const screen=1.1-.16*expand;
    display.setAttribute('transform','translate('+(660-27*handover+19*expand)+' '+(163-111*(1-handover)-12*expand)+') scale('+screen+') translate(-660 -163)');
    mark.style.opacity=ease(t,1.69,1.98)*(1-ease(t,2.14,2.48));
    mark.setAttribute('transform','translate(678 '+(330-40*(1-connect))+')');
    extension.style.opacity=ease(t,3.03,3.39);
    extension.setAttribute('transform','translate(0 '+(38*(1-expand))+')');
    older.style.opacity=ease(t,3.13,3.66);
    older.setAttribute('transform','translate(681 '+(366-83*(1-expand))+') scale(.85)');
    retrofit.style.strokeDashoffset=1-ease(t,3.49,3.96);
  }
  let active=-1, raf=0, track=false;
  function frame() {
    raf=0;
    if(!track) return;
    const rect=section.getBoundingClientRect();
    const top=parseFloat(getComputedStyle(stage).top);
    const distance=Math.max(1,section.offsetHeight-stage.offsetHeight);
    const t=4*(top-rect.top)/distance;
    const index=Math.round(clamp(t/4)*4);
    if(index===active && (t < -1.05 || t > 5.05)) return;
    if(index!==active) {
      active=index;
      for(const [i,step] of steps.entries()) {
        const current=i===active;
        if(!current && step.contains(document.activeElement)) tabs[i].focus({preventScroll:true});
        step.inert=!current;
        step.setAttribute('aria-hidden',String(!current));
        if (current) tabs[i].setAttribute('aria-current','step');
        else tabs[i].removeAttribute('aria-current');
      }
    }
    controls.style.setProperty('--step',clamp(t/4)*4);
    for(const [i,step] of steps.entries()) {
      const relative=i-clamp(t/4)*4;
      const delta=Math.sign(relative)*ease(Math.abs(relative),.25,.75);
      const alpha=1-ease(Math.abs(relative),.38,.73);
      step.style.opacity=alpha;
      step.style.visibility=alpha?'visible':'hidden';
      if(alpha) {
        step.style.transform='translateY('+(delta*108)+'%)';
      }
    }
    renderPlan(t);
  }
  function schedule() {
    if(!raf) raf=requestAnimationFrame(frame);
  }
  function layout() {
    section.toggleAttribute('data-reel', !reduced.matches);
    const top=parseFloat(getComputedStyle(stage).top);
    track=!reduced.matches && stage.offsetHeight+top<=HNStoryViewport.height+2;
    section.toggleAttribute('data-reel',track);
    active=-1;
    if(!track) {
      renderPlan(steps.length-1);
      for(const step of steps) {
        step.inert=false;
        step.removeAttribute('aria-hidden');
        step.style.opacity=step.style.transform=step.style.visibility='';
      }
      return;
    }
    frame();
  }
  tabs.forEach((button,i)=>{
    button.addEventListener('click',()=>{
      const top=section.getBoundingClientRect().top-parseFloat(getComputedStyle(stage).top);
      const distance=section.offsetHeight-stage.offsetHeight;
      scrollBy({top:top+distance*i/(steps.length-1),behavior:'smooth'});
    });
  });
  addEventListener('scroll',schedule,{passive:true});
  for(const type of ['hn-story-resize','load','pageshow','hn-language-change']) addEventListener(type,layout);
  reduced.addEventListener('change',layout);
  document.fonts?.ready.then(layout);
  layout();
})();
