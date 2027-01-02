// A reading travels through four pieces of equipment. One camera follows the
// same scene in both directions. Only the instrument clocks depend on time.
(() => {
  'use strict';
  const section = document.getElementById('power-path');
  if (!section) return;
  Object.assign(window.HNTranslations ||= Object.create(null), {
    '从现场读数到手机告警':['From the meter to a mobile alert','現場の計測からスマホへの通知まで'],
    '从一块电表开始':['It starts at the meter','電力計から始まる'],
    '配电房里，进线功率升到 86.4 kW。电表记录下这次变化。':['Incoming power rises to 86.4 kW. The meter records the change.','受電電力が 86.4 kW に上昇。電力計がその変化を記録します。'],
    '网关汇集读数':['Inside the gateway','ゲートウェイで集約'],
    '网关把功率、回路编号和采集时间一起传给平台。网络中断时先保存，恢复后再补传。':['The gateway sends the reading with its circuit ID and time. During outages, it stores readings and sends them when the connection returns.','電力値を回路番号、時刻と共に送信。通信が途切れた場合は一時保存し、復旧後に再送します。'],
    '定位越限时刻':['Spot the overload','しきい値の超過を検出'],
    '平台把读数连成负荷曲线。功率越过设定的 80 kW，曲线上标出告警发生的时刻。':['The platform plots the readings and marks the moment demand crosses the 80 kW threshold.','電力の推移をグラフにし、設定した 80 kW を超えた時刻に印を付けます。'],
    '告警到达手机':['An alert on your phone','スマホに届く通知'],
    '值班人员在手机上看到 1 号进线的告警，打开同一条功率曲线，核对异常前后的负荷。':['The operator receives an alert for Feeder 1 and opens the same chart to check the load before and after the event.','担当者は受電回路 1 の通知を受け取り、同じグラフで異常の前後の負荷を確認できます。'],
    '查看数据传递过程':['Follow the reading','データの流れ'],
    '现场采集':['Meter','現場計測'],'网关上报':['Gateway','データ転送'],
    '平台分析':['Analysis','電力分析'],'移动告警':['Alerts','通知'],
    '拖动旋转视角':['Drag to rotate','ドラッグして回転'],
    '暂停动画':['Pause animation','アニメーションを停止'],'继续动画':['Play animation','アニメーションを再生']
  });
  const canvas = section.querySelector('canvas');
  const ctx = canvas.getContext('2d');
  let drawable = Boolean(ctx && !ctx.isContextLost?.());
  function setDrawable(ready) {
    drawable = ready;
    section.classList.toggle('path-static', !ready);
  }
  setDrawable(drawable);
  canvas.addEventListener('contextlost', () => setDrawable(false));
  canvas.addEventListener('contextrestored', () => {
    setDrawable(Boolean(ctx));
    last = 0;
    resize();
  });
  const pin = section.querySelector('.path-stage');
  const chapters = [...section.querySelectorAll('.path-scenes > div')];
  const buttons = [...section.querySelectorAll('.path-rail button')];
  const counter = section.querySelector('.path-index b');
  const pause = section.querySelector('.path-pause');
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const compact = matchMedia('(max-width:850px), (max-aspect-ratio:1/1)');
  const clamp = x => Math.max(0, Math.min(1,x));
  const smooth = x => clamp(x)**2 * (3 - 2*clamp(x));
  const mix = (a,b,t) => a + (b-a)*t;
  const ice = '#74f8ed', sky = '#59c4ff', gold = '#ffbf69', white = '#edffff';
  const tau = Math.PI*2;
  let W, H, scale, pitch, yaw, center, origin, originY;
  let active = -1, tracked = false, running = false, paused = false, clock = 1.1;
  let progress = 0, wanted = 0, angle = 0, tilt = 0, drag, frame, last;
  const gear = [[-6,0,.7],[-2,0,-.24],[2,0,.22],[6,0,-.44]];
  const positions = [0,1,2,3];

  // Orthographic projection. Y is up, X follows the bus and Z points out
  // towards the operator. Front panel markings share the hardware transform.
  function project([x,y,z]) {
    const dx = x - center;
    return [origin + scale*(dx*Math.cos(yaw)+z*Math.sin(yaw)),
      originY + scale*((z*Math.cos(yaw)-dx*Math.sin(yaw))*Math.sin(pitch)-y*Math.cos(pitch))];
  }
  function line(points, color, weight=1, close=false, fill='') {
    ctx.beginPath();
    ctx.moveTo(...points[0]);
    for (let n=1;n<points.length;n++) ctx.lineTo(...points[n]);
    if (close) ctx.closePath();
    if (fill) {ctx.fillStyle=fill;ctx.fill()}
    if (color) {ctx.strokeStyle=color;ctx.lineWidth=weight;ctx.stroke()}
  }
  function light(x,y,r,c,alpha=1) {
    const halo=ctx.createRadialGradient(x,y,0,x,y,r);
    halo.addColorStop(0,c);halo.addColorStop(1,c+'00');
    ctx.save();ctx.globalAlpha*=alpha;ctx.fillStyle=halo;
    ctx.fillRect(x-r,y-r,2*r,2*r);ctx.restore();
  }
  function ramp(a,b,colors) {
    const g=ctx.createLinearGradient(...a,...b);
    colors.forEach((v,i)=>g.addColorStop(i/(colors.length-1),v));
    return g;
  }
  function face(points, colors, edge='#a7deee75') {
    const p=points.map(project);
    line(p,edge,.8,true,ramp(p[0],p[2],colors));
  }
  const steel = [['#578799','#274e63','#19394f'],['#193448','#081a2b'],['#cce5ef','#648fa4','#92baca']];
  const dark = [['#305166','#122d41','#0a1f30'],['#173343','#061522'],['#6d96ac','#36566a']];
  function box(x,y,z,w,h,d,style=dark) {
    const l=x-w/2,r=x+w/2,b=z-d/2,f=z+d/2,t=y+h;
    const side=yaw>0?l:r;
    face([[side,y,b],[side,y,f],[side,t,f],[side,t,b]],style[1]);
    face([[l,t,b],[r,t,b],[r,t,f],[l,t,f]],style[2]);
    face([[l,t,f],[r,t,f],[r,y,f],[l,y,f]],style[0]);
  }
  function panel(x,y,z,w,h,paint) {
    const [a,b]=project([x-w/2,y+h,z]);
    const [c,d]=project([x+w/2,y+h,z]);
    ctx.save();
    ctx.transform((c-a)/200,(d-b)/200,0,h*scale*Math.cos(pitch)/200,a,b);
    paint();
    ctx.restore();
  }
  function rect(x,y,w,h,color,r=0) {
    ctx.fillStyle=color;
    if (r && ctx.roundRect) {ctx.beginPath();ctx.roundRect(x,y,w,h,r);ctx.fill()}
    else ctx.fillRect(x,y,w,h);
  }
  function text(value,x,y,size,color,align='left') {
    ctx.fillStyle=color;ctx.textAlign=align;
    ctx.font='600 '+size+'px Consolas, monospace';ctx.fillText(value,x,y);
  }
  function graph(x,y,w,h,phase) {
    const curve=[.3,.32,.25,.4,.35,.5,.39,.44,.43,.57,.62,.81,.88,.76,.79,.53,.43,.4,.44];
    ctx.save();ctx.translate(x,y);ctx.scale(w,h);
    for (let i=0;i<5;i++) rect(0,i*.25,1,.008,'#649ec84f');
    for(let j=0;j<20;j++) rect(.05*j,.31,.028,.014,gold);
    const pts=curve.map((v,i)=>[i/(curve.length-1),1-v]);
    const end=.64+.36*smooth(phase*2);
    ctx.beginPath();ctx.rect(-.05,-.1,end+.05,1.2);ctx.clip();
    line([[0,1],...pts,[1,1]],null,0,true,ramp([0,0],[0,1],['#61f4fc86','#288ada06']));
    line(pts,ice,.026);
    line(pts.slice(10,16),gold,.033);
    ctx.restore();
    const X=x+w*12/18,Y=y+h*.12;
    light(X,Y,.23*h,gold,.8);rect(X-2,Y-2,4,4,white,2);
  }
  function meter(x,z,t) {
    box(x,.12,z,1.82,2.2,.84,steel);
    box(x,.27,z+.44,1.65,1.78,.14);
    panel(x,.27,z+.52,1.65,1.78,()=>{
      rect(3,3,194,194,'#142d42',4);
      text('HUINENG',14,23,12,white);
      rect(148,14,32,5,ice);
      rect(13,32,174,95,'#061724',5);
      text('P   /   kW',24,52,11,sky);
      text('86.4',170,99,54,ice,'right');
      for(let i=0;i<25;i++) rect(24+i*6,111,4,6,i<22?ice:'#314c5f');
      for(let i=0;i<4;i++) {
        rect(17+i*43,144,34,22,'#637f92',4);
        rect(18+i*43,146,32,18,i===3?'#038eac':'#233e4e',3);
        text(['◀','▶','M','↵'][i],34+i*43,159,11,white,'center');
      }
      text('L1   L2   L3',20,188,10,'#a4c7d8');
      for(let i=0;i<3;i++) rect(130+i*16,180,8,8,Math.sin(t*5+i)>0?ice:'#3d849b',4);
    });
    for(let n=0;n<6;n++) box(x-.65+n*.26,2.33,z,.17,.14,.32);
  }
  function gateway(x,z,t) {
    for(const dx of [-.9,.9]) {
      box(x+dx,1.31,z-.37,.095,1.08,.095);
      box(x+dx,1.32,z-.37,.17,.24,.17,steel);
    }
    box(x,.12,z,2.42,1.29,1.36,steel);
    for (let n=0;n<14;n++) box(x+(n-6.5)*.166,1.41,z,.087,.105,1.22);
    panel(x,.12,z+.68,2.42,1.29,()=>{
      rect(3,6,194,188,'#112f43',4);
      text('HUINENG',12,36,13,white);text('EDGE',184,35,11,ice,'right');
      rect(12,55,174,3,'#6398b5');
      for (let n=0;n<12;n++) rect(13+14.4*n,75,7,7,Math.cos(t*7+n*1.8)>.1?ice:'#285870');
      for (let i=0;i<4;i++) {
        const u=11+i*32;
        rect(u,102,29,55,'#a8c1c8',2);rect(u+3,107,23,45,'#030c15');
        for(let k=0;k<7;k++)rect(u+5+k*3,110,1.4,11,gold);
        rect(u+5,147,5,3,ice);rect(u+18,147,4,3,gold);
        text('0'+(i+1),u+14,176,9,sky,'center');
      }
      for (let i=0;i<3;i++) {
        rect(145+14*i,102,13.5,55,'#1c9c8a');rect(148+14*i,110,8,16,'#0c463f');
        rect(148+14*i,136,8,10,'#77c9cc',3);
      }
    });
  }
  function server(x,z,t) {
    box(x,.12,z,1.98,2.82,1.42);
    for(let i=0;i<6;i++) {
      const y=2.38-i*.43;
      box(x,y,z+.72,1.87,.38,.12,steel);
      panel(x,y,z+.79,1.87,.38,()=>{
        rect(2,8,196,184,'#0e2635');
        for(let j=0;j<17;j++) rect(17+6*j,28,3,144,'#31546a');
        for(let j=0;j<3;j++) rect(134+j*14,80,8,36,Math.sin(t*4+i+j)>.3?ice:'#23576d');
        rect(182,39,6,122,'#83b0c4');
      });
    }
  }
  function handset(x,z,t) {
    box(x,.12,z,1.47,2.95,.18,steel);
    panel(x,.12,z+.1,1.47,2.95,()=>{
      rect(0,0,200,200,'#04121c',7);
      rect(5,3,190,194,ramp([0,0],[0,200],['#104868','#09182d']),6);
      rect(76,7,48,4,'#02080e',2);
      text('HUINENG',17,28,11,white);
      rect(12,39,176,48,'#17394f',4);
      rect(12,39,4,48,gold);
      text('01   /   kW',26,53,11,gold);
      text('86.4',26,77,29,white);
      graph(18,106,162,52,t%3);
      rect(68,190,64,2,'#7990ac',1);
    });
  }
  function field() {
    ctx.save();
    const bound=compact.matches?13:17;
    for(let i=-bound;i<=bound;i++) {
      line([project([i,0,-bound]),project([i,0,bound])],'#5fbcdb23',.7);
      line([project([-bound,0,i]),project([bound,0,i])],'#5fbcdb23',.7);
      for (let j=-bound;j<=bound;j++) {
        const [a,b]=project([i,0,j]);
        if (a<0||b<0||a>W||b>H) continue;
        rect(a-.9,b-.8,1.8,1.6,'#98edff6b');
      }
    }
    ctx.restore();
  }
  function loop(x,z,r,color,width,from=0,len=tau,fill='') {
    const [a,b]=project([x,.04,z]);
    ctx.beginPath();ctx.ellipse(a,b,r*scale,r*scale*Math.sin(pitch),0,from,from+len);
    if(fill) {ctx.fillStyle=fill;ctx.fill()}
    ctx.strokeStyle=color;ctx.lineWidth=width;ctx.stroke();
  }
  function foundation(x,z,lightness,t,color) {
    const [a,b]=project([x,0,z]);
    ctx.save();
    ctx.translate(a,b);ctx.scale(1,Math.sin(pitch));
    light(0,0,scale*2.6,color,.06+.33*lightness);
    ctx.restore();
    loop(x,z,1.41,'#45758f',1.2,0,tau,'#071726');
    loop(x,z,1.36,'#1f465a',4,0,tau,'#123047');
    loop(x,z,1.27,'#6e9fba',.8,0,tau,'#0b2333');
    ctx.save();
    ctx.globalAlpha*=.27+.73*lightness;
    loop(x,z,1.39,color,1.2);
    for(let j=0;j<3;j++) loop(x,z,1.52,color,2,t*.6+j*tau/3,.78);
    if(lightness>.1) {
      const step=t*.6%1;
      ctx.globalAlpha*=(1-step)*lightness;
      loop(x,z,1.49+.7*step,color,1);
    }
    ctx.restore();
  }
  // Parallel copper traces on the floor and a ray of packets above them.
  function link(i,t,focus) {
    const [x,,z]=gear[i], [X,,Z]=gear[i+1];
    const color=i===2 && focus>1.62?gold:ice;
    function at(k,altitude=0,offset=0) {
      return project([mix(x,X,k),.08+Math.sin(k*Math.PI)*altitude,mix(z,Z,smooth(k))+offset]);
    }
    const route = (a,b,h,offset=0) => Array.from({length:33},(_,n)=>at(mix(a,b,n/32),h,offset));
    ctx.save();
    ctx.globalAlpha*=.55+.45*clamp(1.1-Math.abs(focus-i-.5));
    for(const s of [-.21,0,.21]) {
      line(route(0,1,0,s),s===0?'#45dacc88':'#318cacaa',1);
      const k=(t*.52+i*.3+s+.5)%1;
      line(route(Math.max(0,k-.25),k,0,s),color,1.6);
    }
    const height=[2.9,3.6,3.9][i];
    const flight=route(0,1,height);
    ctx.setLineDash([3,6]);line(flight,color+'99',1.2);ctx.setLineDash([]);
    for (let j=0;j<2;j++) {
      const k=(t*.39+i*.63+j*.5)%1;
      const streak=route(Math.max(0,k-.19),k,height);
      const [u,v]=streak[32];
      line(streak,ramp(streak[0],streak[32],[color+'00',color]),2);
      light(u,v,13,color,.7);
      rect(u-2,v-2,4,4,white,2);
    }
    ctx.restore();
  }
  function instrument(i,x,z,t,amount) {
    if(amount<.005) return;
    ctx.save();
    ctx.globalAlpha*=amount;
    const k=t%3.25/3.25;
    if(i===0) {
      const h=2.56-.25*(1-amount);
      panel(x,h,z,2.45,.79,()=>{
        rect(0,0,200,200,'#0b2b3be0',4);
        rect(0,196,200,4,ice);
        for(let j=0;j<3;j++) {
          const pts=Array.from({length:81},(_,n)=>[n*2.48,100+67*Math.sin(n*.21+j*tau/3-t*3)]);
          line(pts,[ice,sky,gold][j],3.5);
        }
        rect(k*199,0,1,200,white);
      });
    } else if(i===1) {
      for(const side of [-.9,.9]) {
        const [a,b]=project([x+side,2.35,z-.37]);
        for(let n=0;n<3;n++) {
          const r=((k*2+n/3)%1);
          ctx.strokeStyle=ice;ctx.lineWidth=1.1;ctx.globalAlpha=amount*(1-r);
          ctx.beginPath();ctx.arc(a,b,(.09+r*.44)*scale,Math.PI*1.21,Math.PI*1.79);ctx.stroke();
        }
      }
      ctx.globalAlpha=amount;
      panel(x,2.04,z+.3,1.56,1.13,()=>{
        ['01   IN','86.4 kW','14:32:06'].forEach((s,n)=>{
          const y=n*68+10*Math.sin(t*2+n);
          rect(0,y,200,56,'#093749ed',3);
          rect(0,y,3,56,ice);text(s,16,y+38,29,white);
          rect(178,y+23,8,8,ice,4);
        });
      });
    } else if(i===2) {
      panel(x,1.64+.28*amount,z+.98,3.52,1.75,()=>{
        rect(0,0,200,200,'#041828f5',3);
        rect(0,0,200,2,sky);
        text('86.4 kW',10,34,19,white);
        text('80 kW',188,34,15,gold,'right');
        graph(12,56,175,122,k);
        rect(12+175*k,50,1,136,'#95fcff8c');
      });
    } else {
      const [u,v]=project([x+.63,2.89,z+.2]);
      light(u,v,scale*.62,gold,.26);
      ctx.save();ctx.translate(u,v);ctx.scale(scale/100,scale/100);
      ctx.beginPath();ctx.arc(0,0,21,0,tau);ctx.fillStyle=gold;ctx.fill();
      text('!',0,10,32,'#092133','center');
      for(let n=0;n<2;n++) {
        const a=(k*2+.5*n)%1;
        ctx.strokeStyle=gold;ctx.lineWidth=1.3;ctx.globalAlpha=amount*(1-a);
        ctx.beginPath();ctx.arc(0,0,22+40*a,0,tau);ctx.stroke();
      }
      ctx.restore();
    }
    ctx.restore();
  }
  function draw(p,t) {
    // Keyframes overlap around chapter boundaries so reversing scroll
    // follows exactly the same orbit as scrolling forwards.
    const phone=compact.matches;
    const focus=positions.slice(1).reduce((n,i)=>n+smooth((p-i+.36)/.72),0);
    const a=Math.min(2,Math.floor(focus)), k=focus-a;
    const key = values=>mix(values[a],values[a+1],k);
    const zoom=phone ? key([1.56,1.89,1.88,1.74]) : key([1,1.36,1.55,1.48]);
    center=phone ? key([-4.18,-2,2,4.55]) : key([-.65,-1.8,2.03,3.94]);
    yaw=key([.47,.61,-.39,-.54])+angle+.09*(p-focus-.5);
    pitch=key([.43,.56,.35,.42])+tilt;
    scale=Math.min(W/(phone?13.5:17.5),H/(phone?10:9.8))*zoom;
    origin=W*(phone?.5:.535);
    originY=H*(phone?.48:.52)+scale*1.19;
    ctx.clearRect(0,0,W,H);
    field();
    for(let i=0;i<3;i++) link(i,t,focus);
    const order=yaw>0?[3,2,1,0]:positions;
    for (const i of order) {
      const [x,,z]=gear[i];
      const [u,v]=project([x,0,z]);
      if(u< -2.5*scale || u>W+2.5*scale) continue;
      const amount=1-smooth(Math.abs(focus-i));
      const color=i>1?gold:ice;
      ctx.save();
      ctx.globalAlpha=.28+.72*Math.max(amount,.68*clamp(1-focus),.5*clamp(p-3.1));
      foundation(x,z,amount,t,color);
      [meter,gateway,server,handset][i](x,z,t);
      instrument(i,x,z,t,amount);
      if (scale>=38 && v+scale*Math.sin(pitch)*1.58+22<H-24) {
        const label=['METER   01','GATEWAY   02','PLATFORM   03','MOBILE   04'][i];
        text(label,u,v+scale*Math.sin(pitch)*1.58+22,Math.min(13,scale*.2),amount>.6?color:'#a7cdde','center');
      }
      ctx.restore();
    }
  }

  function sync(p) {
    const index=Math.min(3,Math.floor(p));
    if(index!==active) {
      section.style.setProperty('--entry',index>active?'14px':'-14px');
      active=index;
      section.setAttribute('data-path-step', index);
      counter.textContent='0'+(index+1);
      chapters.forEach((el,n)=>{
        el.setAttribute('aria-hidden',n!==index);
        buttons[n].setAttribute('aria-pressed',n===index);
      });
    }
    buttons.forEach((el,i)=>el.style.setProperty('--fill',clamp(p-i).toFixed(4)));
  }
  function paint(now) {
    frame=0;
    if(!running||document.hidden||!W||!H) return;
    // Keep full-rate response to the wheel and pointer, but spare the GPU
    // while only LEDs and pulses are moving, particularly on phones.
    if(!paused && !reduced.matches && !drag && last && progress===wanted && now-last<31) {
      schedule();return;
    }
    const dt = last ? Math.min(.08,(now-last)/1000) : 0;
    last=now;
    if(!paused && !reduced.matches) clock+=dt;
    const moving=progress!==wanted;
    if(moving) {
      progress=Math.abs(wanted-progress)>.001 && !reduced.matches && !paused
        ? mix(progress,wanted,1-Math.exp(-dt*16)) : wanted;
      sync(progress);
    }
    if(drawable) draw(progress,clock);
    if(!reduced.matches && !paused && (drawable||moving)) schedule();
  }
  function schedule() {
    if(running && !document.hidden && !frame) frame=requestAnimationFrame(paint);
  }
  function measure() {
    if(!tracked) return;
    const rect=section.getBoundingClientRect();
    const offset=parseFloat(getComputedStyle(pin).top);
    wanted=4*clamp((offset-rect.top)/Math.max(1,rect.height-pin.offsetHeight));
    if(!running) progress=wanted;
    schedule();
  }
  function resize() {
    const available=(window.HNStoryViewport?.height || innerHeight)-parseFloat(getComputedStyle(section).getPropertyValue('--nav-height'));
    tracked=!reduced.matches && available >= (compact.matches?560:460);
    section.classList.toggle('is-track',tracked);
    W=canvas.clientWidth;H=canvas.clientHeight;
    const ratio=Math.min(devicePixelRatio||1,1.75,Math.sqrt(2900000/Math.max(1,W*H)));
    if(drawable && W && H) {
      // Reassigning the same dimensions clears the entire bitmap too.
      const width=Math.round(W*ratio), height=Math.round(H*ratio);
      if(canvas.width!==width) canvas.width=width;
      if(canvas.height!==height) canvas.height=height;
      ctx.setTransform(ratio,0,0,ratio,0,0);
    }
    if(tracked) measure();
    else wanted=progress=Math.max(0,active)+.45;
    sync(progress);schedule();
  }
  function select(i) {
    clock=.12;
    angle=tilt=0;
    if(tracked) {
      const rect=section.getBoundingClientRect();
      const top=scrollY+rect.top-parseFloat(getComputedStyle(pin).top);
      window.scrollTo({top:top+(rect.height-pin.offsetHeight)*(i+.22)/4,behavior:paused?'instant':'smooth'});
    } else {
      wanted=progress=i+.45;
      sync(progress);
    }
    schedule();
  }
  buttons.forEach((btn,i)=>btn.addEventListener('click',()=>select(i)));
  pause.addEventListener('click',()=>{
    paused=!paused;
    pause.classList.toggle('paused',paused);
    pause.setAttribute('aria-label',paused?'继续动画':'暂停动画');
    last=0;schedule();
  });
  canvas.addEventListener('pointerdown',e=>{
    if(e.button!==0 || !e.isPrimary) return;
    drag={id:e.pointerId,x:e.clientX,y:e.clientY,angle,tilt};
    canvas.setPointerCapture(e.pointerId);
  });
  canvas.addEventListener('pointermove',e=>{
    if(drag?.id!==e.pointerId) return;
    angle=Math.min(.45,Math.max(-.45,drag.angle+(e.clientX-drag.x)*1.8/W));
    tilt=Math.min(.2,Math.max(-.15,drag.tilt+(e.clientY-drag.y)/H));
    schedule();
  });
  canvas.addEventListener('pointerup',e=>{
    if(drag?.id!==e.pointerId || Math.hypot(drag.x-e.clientX,drag.y-e.clientY)>6) return;
    const bounds=canvas.getBoundingClientRect();
    gear.forEach(([x,,z],i)=>{
      const [a,b]=project([x,1.1,z]);
      if(Math.abs(e.clientX-bounds.left-a)<1.15*scale && Math.abs(e.clientY-bounds.top-b)<1.56*scale) select(i);
    });
  });
  canvas.addEventListener('lostpointercapture',()=>{drag=null});
  const visibility=new IntersectionObserver(([entry])=>{
    running=entry.isIntersecting;
    last=0;
    if(running) {measure();sync(progress);schedule()}
  },{rootMargin:'80px 0px'});
  resize();
  visibility.observe(pin);
  addEventListener('scroll',()=>{if(running)measure()},{passive:true});
  addEventListener('hn-story-resize',resize);
  addEventListener('pageshow',resize);
  addEventListener('hn-language-change',resize);
  reduced.addEventListener('change',resize);
  compact.addEventListener('change',resize);
  document.addEventListener('visibilitychange',()=>{last=0;schedule()});
  new ResizeObserver(resize).observe(canvas);
})();
