// The pylon drawing follows the geometry of ridge.webp. Its structure, suspended
// cables and insulators have separate draw times, then leave on a nearer plane.
(() => {
  'use strict';
  const limit = x => Math.min(1, Math.max(0, x));
  const ramp = (t,a,b) => { const x = limit((t-a)/(b-a)); return x*x*(3-2*x); };
  const px = n => n.toFixed(2)+'px';
  const alpha = (el,v) => { el.style.opacity = limit(v).toFixed(3); };
  const translate = (x,y) => 'translate3d('+px(x)+','+px(y)+',0)';
  function pylon(film) {
    const ns = 'http://www.w3.org/2000/svg';
    const svg = document.createElementNS(ns,'svg');
    svg.setAttribute('viewBox','0 0 1881 836');
    svg.classList.add('lattice');
    const girder = [], lattice = [], chains = [];
    const wires = [
      'M-140 558 Q291 717 655 576 Q718 621 824 578 Q958 629 1329 232 Q1432 241 1635 157 L2100 -50',
      'M-140 598 Q251 737 656 596 Q712 629 824 596 Q948 626 1318 366 Q1450 339 1638 246 Q1745 259 2100 74',
      'M-140 633 Q290 765 651 610 Q700 642 824 607 Q960 678 1352 458 Q1526 414 1648 364 Q1735 389 2100 288'
    ];
    // Four legs taper to the apex. Cross-bracing alternates on the near and far faces.
    const levels = [[707,1380,1449,1547,1625],[596,1401,1457,1540,1591],
      [542,1410,1460,1537,1577],[490,1419,1462,1532,1563],
      [435,1428,1465,1528,1551],[390,1438,1467,1526,1541],[353,1444,1469,1524,1536],
      [290,1451,1471,1520,1529],[251,1454,1472,1518,1524],[176,1458,1474,1516,1519],[134,1461,1475,1509,1513]];
    for (let k=1;k<levels.length;k++) {
      const a=levels[k-1], b=levels[k];
      for (let j=1;j<=4;j++) girder.push('M'+a[j]+' '+a[0]+' L'+b[j]+' '+b[0]);
      lattice.push('M'+a[1]+' '+a[0]+'H'+a[4]);
      for (const [l,r] of [[1,2],[2,4],[1,3]]) {
        lattice.push('M'+a[l]+' '+a[0]+' L'+b[r]+' '+b[0]+' M'+a[r]+' '+a[0]+' L'+b[l]+' '+b[0]);
      }
    }
    for (const [y,left,right,tip,h] of [[390,1340,1643,350,66],[290,1306,1666,246,77],[164,1314,1656,125,72]]) {
      girder.push('M'+left+' '+y+' L1498 '+tip+' L'+right+' '+y+' Z');
      let points='';
      for(let i=0;i<=24;i++) {
        const x=left+(right-left)*i/24;
        const top = i%2===0 ? y : y-(y-tip)*(1-Math.abs(i/12-1));
        points+=(i?' L':'M')+x+' '+top;
      }
      lattice.push(points);
      for(const cx of [left+15,left+27,right-27,right-15]) {
        chains.push('M'+cx+' '+y+'v'+h);
        for(let j=7;j<h;j+=5) chains.push('M'+(cx-2.4)+' '+(y+j)+'h4.8');
      }
    }
    const strokes=[];
    function draw(cls,paths,start,duration) {
      paths.forEach((path,i)=>{
        const line=document.createElementNS(ns,'path');
        line.setAttribute('d',path);
        line.setAttribute('pathLength','1');
        line.setAttribute('stroke-dasharray',cls==='surge'?'.06 1':'1 1');
        line.setAttribute('class',cls);
        svg.append(line);
        strokes.push([line,start+((i*7)%13)*.004,duration,cls==='surge']);
      });
    }
    draw('braces',[lattice.join(' ')],.13,.29);
    draw('truss',[girder.join(' ')],.06,.25);
    draw('insulators',[chains.join(' ')],.2,.2);
    draw('feed',wires,.025,.35);
    draw('surge',wires,.07,.47);
    film.append(svg);
    return (t,h,scale,dy) => {
      alpha(svg, ramp(t,.018,.1)*(1-ramp(t,.33,.615)));
      if(t<=0 || t>.70) return;
      const lift=ramp(t,.2,.65);
      svg.style.transformOrigin='79% 50%';
      svg.style.transform=translate(-lift*h*.08,-lift*h*.64)+' scale('+(1+lift*.65)+')';
      for(const [line,start,duration,pulse] of strokes) {
        const p=limit((t-start)/duration);
        line.style.strokeDashoffset = pulse ? .06-1.06*p : 1-p;
      }
      // Follow the insulator at the end of the lowest suspension arm.
      // Reuse the film transform instead of reading layout after each write.
      const width=Math.max(innerWidth,h*2.25), u=width/1881;
      return {
        x:(innerWidth-width)*.88+width*.5+((1352-940.5+(1352-1881*.79)*lift*.65)*u-lift*h*.08)*scale,
        y:h*.5+dy+((458-418)*u*(1+lift*.65)-lift*h*.64)*scale
      };
    };
  }

  // The three phase paths pass behind the machines. The moving terminals
  // come from the actual camera projection, including each assembly offset.
  function energyTransfer(machine) {
    const ns='http://www.w3.org/2000/svg';
    const svg=document.createElementNS(ns,'svg');
    svg.setAttribute('viewBox','0 0 1000 720');
    svg.setAttribute('preserveAspectRatio','none');
    svg.setAttribute('aria-hidden','true');
    svg.style.cssText='overflow:visible;display:none;fill:none;stroke-linecap:round';
    const cables=[-1,0,1].map(i=>{
      const lanes=[];
      for (const [width,opacity,dash] of [[9,.083,''],[1.25,.65,''],[5,.42,'.12 1'],[2.3,1,'.063 1']]) {
        const path=document.createElementNS(ns,'path');
        path.setAttribute('stroke',dash==='.063 1'?'#ecffff':'currentColor');
        path.setAttribute('stroke-width',width);
        path.setAttribute('opacity',opacity);
        path.setAttribute('pathLength','1');
        if(dash) path.setAttribute('stroke-dasharray',dash);
        svg.append(path);
        lanes.push(path);
      }
      return {i,lanes};
    });
    machine.prepend(svg);
    return (t,h,socket,anchors,enabled)=>{
      const pv=t<1;
      const progress=pv?(t-.24)/.46:(t-1.21)/.56;
      if(!enabled || progress<=0 || progress>=1) {
        if(svg.style.display!=='none') svg.style.display='none';
        return;
      }
      const w=innerWidth;
      const planeWidth=Math.min(.55*w,1.11*h);
      const axis=w/h<=1.25 ? .72 : .71;
      const solar=anchors.solar || (pv?{x:.62,y:1.25}:{x:.61,y:-.34});
      const a=pv?(socket?{x:(socket.x-w*axis)/planeWidth+.5,y:(socket.y-.09*h)/(.74*h)}:{x:.08,y:-.59}):solar;
      const b=pv?solar:(anchors.storage||{x:.53,y:1.38});
      svg.style.display='block';
      svg.style.color=pv?'#59cbff':'#58ffdb';
      alpha(svg,ramp(progress,0,.24)*(1-ramp(progress,.62,1)));
      const x=a.x*1000,y=a.y*720,tx=b.x*1000,ty=b.y*720;
      const bend=pv?-1:1;
      for (const {i,lanes} of cables) {
        const spread=i*51;
        const path='M'+x+' '+y+' C'+(x+bend*169+spread)+' '+(y+214)+' '+
          (tx+bend*196+spread)+' '+(ty-165)+' '+tx+' '+ty;
        const phase=ramp(progress,.04+i*.07,.93+i*.07);
        for(const [j,line] of lanes.entries()) {
          line.setAttribute('d',path);
          if(j>1) line.setAttribute('stroke-dashoffset',.11-1.15*phase);
        }
      }
    };
  }

  // Plot only samples supplied with the site's site-tour replay. No invented measurements.
  function replay(scene, schedule) {
    const band = scene.querySelector('.replay');
    const metric=band.querySelector('strong'), unit=band.querySelector('small');
    const clock=band.querySelector('time'), point=band.querySelector('circle');
    const line=band.querySelector('.wave'), baseline=band.querySelector('.wave-back');
    let data, previous='';
    import('../tour/energy.js').then(({solar,storage}) => {
      data=[solar,storage].map(({history,sampledAt})=>{
        const values=history.map(p=>p[1]);
        const a=Math.min(...values), b=Math.max(...values);
        const points=values.map((value,i)=>[230*i/(history.length-1),37-32*(value-a)/Math.max(1,b-a)]);
        return {history,points,day:sampledAt.slice(0,10)};
      });
      schedule();
    }).catch(()=>{band.hidden=true;});
    return (t,still) => {
      if(!data) return;
      const key=t<1.5?0:1, at=t-key;
      const vis=ramp(at,.64,.86)*(1-ramp(at,1.14,1.4));
      alpha(band,vis);
      band.style.transform=translate(0,(1-vis)*(at<1?18:-18));
      if(!vis) return;
      const {history,points,day}=data[key];
      const index=Math.round((history.length-1)*(still?1:ramp(at,.655,.995)));
      if(previous===key+'-'+index) return;
      previous=key+'-'+index;
      const [tm,value]=history[index], [x,y]=points[index];
      const d='M'+points.join(' L');
      baseline.setAttribute('d',d);
      line.setAttribute('d','M'+points.slice(0,index+1).join(' L'));
      point.setAttribute('cx',x); point.setAttribute('cy',y);
      metric.textContent=value.toFixed(1);
      unit.textContent='kW';
      clock.textContent=day.replaceAll('-','.')+' · '+tm;
      clock.dateTime=day+'T'+tm+':00+08:00';
    };
  }

  // Assemble four separate physical planes using the actual active screen.
  // Each sample comes from a single PNG so there are no seams at the join.
  function instrument(screen) {
    const layers=document.createElement('div');
    layers.className='dashboard-parts';
    layers.setAttribute('aria-hidden','true');
    screen.append(layers);
    const slices=[
      // left, top, width, height, initial x/y/z in percent, Y rotation, timing
      [0,116,1085,648,-19,19,-14,19,.19],
      [1085,116,355,648,18,6,13,-29,.29],
      [0,0,1440,116,0,-15,7,0,.33],
      [0,764,1440,136,-7,15,9,0,.40]
    ].map(([x,y,w,h,dx,dy,dz,yaw,from])=>{
      const piece=document.createElement('i');
      Object.assign(piece.style,{
        left:x/14.4+'%',top:y/9+'%',width:w/14.4+'%',height:h/9+'%',
        backgroundSize:144000/w+'% '+90000/h+'%',
        backgroundPosition:(w===1440 ? 0 : x/(1440-w)*100)+'% '+y/(900-h)*100+'%'
      });
      layers.append(piece);
      return {piece,dx,dy,dz,yaw,from};
    });
    let url;
    return (t, width)=>{
      const solid=ramp(t,.83,.96);
      screen.style.setProperty('--complete',solid);
      screen.style.setProperty('--bezel',ramp(t,.8,.98));
      layers.hidden=t<=.16||solid>=1;
      if(layers.hidden) return;
      const current=screen.querySelector('.screen__panel.is-active img').src;
      if(url!==current) {
        url=current;
        for(const {piece} of slices) piece.style.backgroundImage='url("'+url+'")';
      }
      for(const {piece,dx,dy,dz,yaw,from} of slices) {
        const k=1-ramp(t,from,.84+from*.26);
        const scale=width*.01*k;
        piece.style.transform='translate3d('+px(scale*dx)+','+px(scale*dy)+','+px(scale*dz)+') rotateY('+(yaw*k)+'deg) rotateX('+(dy*k*.8)+'deg)';
        piece.style.borderRadius=px(k*20);
        alpha(piece,ramp(t,from,from+.26)*(1-ramp(t,.94,.98)));
      }
    };
  }

  function camera(scene, screen, schedule) {
    const film=scene.querySelector('.sky');
    const picture=film.querySelector('img');
    const wires=film.querySelector('svg');
    const structure=pylon(film);
    const trace=replay(scene, schedule);
    const align=instrument(screen);
    const studio=scene.querySelector('.studio');
    const machine=studio.querySelector('.assembly');
    const canvas=machine.querySelector('canvas');
    const transfer=energyTransfer(machine);
    const dial=studio.querySelector('.bearing');
    const letters=[...studio.querySelectorAll('.back-type span')];
    const fallback=[...machine.querySelectorAll('img')];
    const chapters=[...scene.querySelectorAll('.chapters button')];
    const copy=[...scene.querySelectorAll('.verse')].map(el=>[...el.children]);
    let engine, loading=false, posterPass=false;
    const reduced=matchMedia('(prefers-reduced-motion:reduce)');
    const idle=cb=>'requestIdleCallback' in window ? requestIdleCallback(cb,{timeout:900}) : setTimeout(cb,100);
    function loadModels() {
      if (loading || reduced.matches) return;
      loading=true;
      import('./machines.js').then(module=>{
        if(reduced.matches) {loading=false;return;}
        const mobile=HNStoryViewport.phone;
        const pending=module.createMachines(canvas,mobile);
        function warmStorage() {
          try {
            pending.render(1.8);
            pending.render(0);
            engine=pending;
            schedule();
          } catch {pending.dispose(); unavailable();}
        }
        // Avoid compiling both sets of shaders during the first scroll.
        try {
          pending.render(.75);
          if(mobile) idle(warmStorage);
          else warmStorage();
        } catch {pending.dispose(); unavailable();}
      }).catch(unavailable);
    }
    function unavailable() {
      engine?.dispose();
      engine=null;
      machine.classList.remove('is-3d');
      schedule();
    }
    canvas.addEventListener('webglcontextlost',unavailable);
    window.addEventListener('pagehide',e=>{ if(!e.persisted) unavailable(); });
    if (!reduced.matches) idle(loadModels);
    reduced.addEventListener('change',()=>{ if(!reduced.matches) idle(loadModels); });

    let machineX=0;
    function draw(t,h,still,project) {
      const phone = HNStoryViewport.phone;
      if(still) t=Math.round(t);
      const drop=ramp(t,.04,.47);
      const firstExit=ramp(t,.03,.67);
      const seconds=ramp(t,1.13,1.86);
      const desktop=!phone && !still;
      const leave=desktop?ramp(t,2.49,2.75):ramp(t,2.21,2.57);
      const visible=ramp(t,.16,.58)*(1-leave);
      // Read the canvas and cabinet before any CSS changes. The live rect
      // includes last frame's translation, which we replace in the projection.
      const rect=project && machine.getBoundingClientRect();
      const oldX=machineX;
      if (visible===0) posterPass=false;
      if (phone && !engine && visible>.04 && !still) posterPass=true;
      let displayUV;
      if (visible>0 && engine && !still && !posterPass) {
        try { displayUV=engine.render(t); }
        catch { unavailable(); }
      }
      // Pull the skyline back before the line drawing rises off the horizon.
      film.style.visibility=t>.62?'hidden':'visible';
      alpha(picture,1-drop);
      alpha(wires,1-ramp(t,.06,.21));
      const scale=1.045+firstExit*.12, dy=-firstExit*h*.08;
      film.style.transform=translate(0,dy)+' scale('+scale+')';
      const socket=structure(t,h,scale,dy);

      alpha(studio,visible);
      if (visible>0 || project) {
        machineX=-Math.min(innerWidth*.12,h*.21)*leave;
        machine.style.transform=translate(machineX,0);
      }
      if (visible>0) {
        // If the user has already started swiping, never swap the artwork
        // for a differently posed model in the middle of that gesture.
        const useModel=!!engine && !still && !posterPass;
        const light=[80+seconds*14,174+seconds*74,255-seconds*46].map(Math.round);
        studio.style.setProperty('--light-rgb',light.join(' '));
        const arc=desktop?Math.sin(Math.PI*ramp(t,1.08,1.94)):0;
        if(!phone) studio.style.setProperty('--spin',(-19+t*26+14*arc)+'deg');
        dial.style.transform='rotateZ('+(t*132+46*arc)+'deg) scale('+(.48+.52*ramp(t,.21,.83)+.6*leave+.17*arc)+')';
        if(!phone) machine.style.setProperty('--edge',(2.5+17*ramp(t,2.1,2.35))+'%');
        const projected={};
        for (let i=0;i<2;i++) {
          const age=t-i-1;
          const word=letters[i];
          alpha(word,ramp(age,-.72,-.12)*(1-ramp(age,.09,.53)));
          word.style.transform=translate(h*.09*age,-h*.135*age);
          if (!useModel && desktop && t<2) {
            // The same camera path in poster mode. Keep the two silhouettes
            // on opposite sides of the transfer even while scrolling back.
            const approach=1-ramp(t,.28,.91);
            const swap=ramp(t,1.22,1.78);
            const off=i?1-swap:swap;
            const slide=i?off*.65:approach*.6-off*.65;
            const card=fallback[i];
            alpha(card,1-ramp(off,.64,1));
            card.style.transform='translate3d(0,'+(slide*100)+'%,0) perspective(1200px) rotateY('+
              (i?-31*off:39*approach+27*off)+'deg) rotateZ('+(-10*approach+off*9)+
              'deg) scale('+(1-.26*approach-.68*off)+')';
            projected[i?'storage':'solar']={x:i ? .48 : .74,y:(i ? .34 : .48)+slide};
          } else if (!useModel) {
            const mix=ramp(t,1.28,1.72), card=fallback[i];
            alpha(card,i?mix:1-mix);
            card.style.transform=translate(0,-age*h*.14)+' scale('+(1-.18*Math.abs(age))+')';
          }
        }
        machine.classList.toggle('is-3d',useModel);
        transfer(t,h,socket,useModel && engine ? engine.connectors : projected,desktop);
        trace(t,still);
      }
      // Move the title, lead, and actions in sequence. The current text remains real
      // DOM so language switches, focus, and links do not depend on canvas.
      for (const [index, lines] of copy.entries()) {
        const d=t-index;
        const entering=d<0;
        const verse=lines[0].parentElement;
        // A touch gesture can stop at any fraction. Keep one entire caption
        // and its matching controls readable, even on the exact boundary.
        const fade=phone || still ? +(index===Math.round(t)) :
          ramp(d,-.64,-.56)*(1-ramp(d,.56,.64));
        alpha(verse,fade);
        verse.style.visibility=fade?'visible':'hidden';
        chapters[index].style.setProperty('--fill',1-limit(Math.abs(d)));
        if (!fade) continue;
        for (const [j,el] of lines.entries()) {
          if(phone) {
            const shift = index===2 ? ramp(d,.02,.38) : 0;
            const edge = still ? 0 : ramp(Math.abs(d),.22,.5);
            const offset = (entering?1:-1)*edge;
            el.style.transform=translate(0,offset*(4+j)-shift*24);
            alpha(el,(1-shift)*(1-edge*.22));
            continue;
          }
          const lag=j*.024;
          const k=still?0:entering?1-ramp(d,-.62+lag,-.25+lag):-ramp(d,.14+lag,.51+lag);
          const shift=index===2 && d>0 ? ramp(d,.01,.33) : 0;
          const dy=(j===1?74:51)*k - d*h*.046 - shift*h*.045;
          el.style.transform=translate(0,dy)+' rotateX('+(-k*(j===1?30:13))+'deg) scale('+(1-.052*Math.abs(k))+')';
          // Clear the old actions before the next heading crosses their line.
          const show=entering?ramp(d,-.5+lag,-.32+lag):(1-ramp(d,.235+lag,.408+lag));
          alpha(el,show*(1-shift));
        }
      }
      if (rect) return {
        x:rect.left+(machineX-oldX)+rect.width*(displayUV?.x ?? .5),
        y:rect.top+rect.height*(displayUV?.y ?? .5)
      };
    }
    return {draw,align};
  }
  window.createEnergyCamera=camera;
})();
