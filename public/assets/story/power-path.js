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
  canvas.addEventListener('contextlost', () => {
    setDrawable(false);
    resize();
  });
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
  let W, H, scale, pitch, yaw, center, origin, originY, aimY, aimZ, distance;
  let sinY,cosY,sinP,cosP,joined=false;
  const mobile = window.HNMobileIntro;
  let active = -1, tracked = false, running = false, paused = false, clock = 1.1;
  let progress = 0, wanted = 0, angle = 0, tilt = 0, drag, frame, last;
  const gear = [[-6,0,.7],[-2,0,-.24],[2,0,.22],[6,0,-.44]];
  const positions = [0,1,2,3];

  // Scroll, target XYZ, orbit and elevation in radians, vertical and horizontal
  // framing in world units. The lens clears the front of each instrument before
  // following the packet. Portrait view starts closer to the incoming circuit.
  const shots = [
    [0,    -.92,1.22,  0,   .49,.42, 9.6,17.1],
    [.24, -4.56,1.51, .45,  .62,.36, 6.5,10.6],
    [.52, -6.02,1.60,1.05,  .09,.16, 4.06,4.2],
    [.69, -5.61,1.61,1.12, -.27,.23, 4.4,5.1],
    [.94, -3.95,1.14,1.54, -.64,.67, 5.8,7.3],
    [1.19,-2.18,1.38, .08, -.41,.32, 5.5,6.4],
    [1.44,-1.96,1.60, .14,  .23,.44, 4.61,4.8],
    [1.68,-1.73,1.69, .14,  .56,.72, 5.5,6.2],
    [1.94, -.05,2.46, .38,  .77,.82, 6.6,8.6],
    [2.19, 1.91,1.86, .46,  .48,.39, 6.2,7.8],
    [2.49, 2.15,2.67,1.41,  .03,.09, 3.53,4.6],
    [2.67, 2.44,2.83,1.54, -.19,.17, 3.42,4.3],
    [2.95, 4.18,2.48, .87, -.66,.53, 6.6,8.3],
    [3.18, 5.73,1.57,-.16, -.48,.37, 5.7,6.1],
    [3.39, 6,   1.57,-.38, -.14,.12, 4.5,3.9],
    [3.65, 6,   1.59,-.44,  0,  0,   3.9,3.1],
    [4,    5.62,1.54,-.44,  .33,.23, 5.1,5.4]
  ];
  const narrowShots = [[0,-4.22,1.35,.1,.44,.4,7.7,8.5],
    [.24,-5.18,1.53,.5,.58,.36,6.2,6.5], ...shots.slice(2)];
  // Monotone cubic interpolation shares one tangent between adjacent shots.
  // It softens direction changes without overshooting the device on a rewind.
  function pose(path,p) {
    let i=0;
    while(i<path.length-2 && path[i+1][0]<p) i++;
    const a=path[i],b=path[i+1],span=b[0]-a[0],u=clamp((p-a[0])/span);
    function tangent(j,n) {
      if(!j||j===path.length-1) return 0;
      const left=path[j-1],mid=path[j],right=path[j+1];
      const v=(mid[n]-left[n])/(mid[0]-left[0]),w=(right[n]-mid[n])/(right[0]-mid[0]);
      return v*w>0 ? 2*v*w/(v+w) : 0;
    }
    return a.map((v,n)=>mix(v,b[n],smooth(u))+
      span*u*(1-u)*((1-u)*tangent(i,n)-u*tangent(i+1,n)));
  }
  function orient(azimuth,elevation) {
    yaw=azimuth;pitch=elevation;
    sinY=Math.sin(yaw);cosY=Math.cos(yaw);sinP=Math.sin(pitch);cosP=Math.cos(pitch);
  }
  function camera(p) {
    const portrait=compact.matches;
    const [,x,y,z,azimuth,elevation,height,width]=pose(portrait?narrowShots:shots,p);
    center=x;aimY=y;aimZ=z;
    const lock=joined?smooth((p-3.29)/.31):0;
    orient(mix(azimuth+angle,0,lock),mix(Math.max(.055,elevation+tilt),0,lock));
    scale=framing(width,height);
    distance=5+height*2.65;
    origin=W*(portrait?.50:.647);
    originY=H*(portrait?.46:.438);
  }
  function framing(width,height) {
    return compact.matches?Math.min(W/width,H/height):Math.min(W*.72/width,H*.84/height);
  }
  function connectMobile() {
    if(!mobile) return;
    const rect=canvas.getBoundingClientRect(),stage=pin.getBoundingClientRect();
    const portrait=compact.matches;
    joined=mobile.connect(tracked && drawable && {
      x:rect.left-stage.left+W*(portrait?.5:.647),
      y:rect.top-stage.top+H*(portrait?.46:.438),
      height:framing(3.1,3.9)*2.95,stageHeight:pin.offsetHeight
    });
  }
  // A perspective camera, Y up. The same projection positions geometry,
  // traces, and the targets used by pointer picking.
  function perspective(dx,dy,dz) {
    return distance/Math.max(1,distance-((dz*cosY-dx*sinY)*cosP+dy*sinP));
  }
  function project([x,y,z]) {
    const dx=x-center,dy=y-aimY,dz=z-aimZ;
    const s=scale*perspective(dx,dy,dz);
    return [origin+s*(dx*cosY+dz*sinY),originY+s*((dz*cosY-dx*sinY)*sinP-dy*cosP)];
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
    const eyeX=center-distance*sinY*cosP;
    const side=eyeX<l?l:r;
    if(eyeX<l||eyeX>r) face([[side,y,b],[side,y,f],[side,t,f],[side,t,b]],style[1]);
    if(aimY+distance*sinP>t) face([[l,t,b],[r,t,b],[r,t,f],[l,t,f]],style[2]);
    face([[l,t,f],[r,t,f],[r,y,f],[l,y,f]],style[0]);
  }
  function panel(x,y,z,w,h,paint) {
    const [a,b]=project([x-w/2,y+h/2,z]), [c,d]=project([x+w/2,y+h/2,z]);
    const [e,f]=project([x,y+h,z]),[g,j]=project([x,y,z]);
    const [u,v]=project([x,y+h/2,z]);
    ctx.save();
    ctx.transform((c-a)/200,(d-b)/200,(g-e)/200,(j-f)/200,u,v);
    ctx.translate(-100,-100);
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
    ctx.lineJoin='round';
    line(pts,ice,.014);
    ctx.beginPath();ctx.rect(0,-.1,1,.41);ctx.clip();
    line(pts,gold,.018);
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
  function gateway(x,z,t,p) {
    const lift=smooth((p-1.11)/.33)*(1-smooth((p-1.54)/.35));
    for(const dx of [-.9,.9]) {
      box(x+dx,1.31,z-.37,.095,1.08,.095);
      box(x+dx,1.32,z-.37,.17,.24,.17,steel);
    }
    box(x,.12,z,2.42,1.29,1.36,steel);
    // Lift the heat sink and show the signal travelling through the PCB.
    if(lift>0) {
      const y=1.41+.41*lift;
      for(const dx of [-1.06,1.06]) for(const dz of [-.53,.53]) {
        line([project([x+dx,1.4,z+dz]),project([x+dx,1.41+1.03*lift,z+dz])],'#85e3ff9c',1);
        box(x+dx,1.4,z+dz,.056,.18*lift,.056,steel);
      }
      box(x,y,z,2.32,.052,1.29,[['#0a756a','#0b474c'],['#124953','#122436'],['#15777b','#053d48']]);
      for(let j=0;j<14;j++) {
        const dx=(j-6.5)*.143;
        const path=[[dx,.63],[dx,.43],[dx*.58,.25],[dx*.4,.02]];
        const points=path.map(([u,v])=>project([x+u,y+.06,z+v]));
        line(points,j%3?ice:gold,1);
        const [a,b]=points[0];rect(a-1.5,b-1,3,2,gold);
      }
      for(const sign of [-1,1]) {
        for(let j=0;j<6;j++) box(x+sign*(.54+.084*j),y+.05,z-.18,.055,.075,.24,steel);
        for(let j=0;j<4;j++) box(x+sign*.33,y+.05,z-.06-j*.09,.14,.048,.038,steel);
      }
      box(x,y+.05,z-.17,.58,.1,.46);
      const [a,b]=project([x,y+.16,z-.17]);
      light(a,b,scale*.5,ice,.4+.15*Math.cos(5*t));rect(a-2,b-2,4,4,white);
    }
    const lid=1.41+1.03*lift;
    ctx.save();
    ctx.globalAlpha*=1-.56*lift;
    box(x,lid,z,2.4,.042,1.34,steel);
    for (let n=0;n<14;n++) box(x+(n-6.5)*.166,lid+.04,z,.087,.105,1.22);
    ctx.restore();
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
    box(x,.12,z,1.44,2.95,.12,steel);
    if(cosY<.04) return;
    panel(x,.12,z+.065,1.44,2.95,()=>{
      ctx.scale(1,.5);
      rect(0,0,200,400,'#04121c',11);
      rect(5,5,190,390,ramp([0,0],[0,400],['#103651','#081629']),9);
      rect(76,10,48,7,'#02080e',4);
      text('HUINENG',16,44,11,white);
      text('14:32',181,44,10,sky,'right');
      rect(13,60,174,92,'#193b54',5);
      rect(13,60,3,92,gold);
      text('01   /   kW',26,83,11,gold);
      text('86.4',24,132,40,white);
      text('+8.0%',176,127,12,gold,'right');
      text('80 kW',18,179,10,gold);
      text('14:32:06',181,179,10,white,'right');
      graph(18,196,162,91,.6);
      for(let j=0;j<18;j++) {
        const h=7+Math.abs(Math.cos(j*.58-t*.47))*16;
        rect(18+j*9,348-h,5,h,j===12?gold:'#4581a8',1);
      }
      rect(68,381,64,3,'#7990ac',1.5);
    });
  }
  function field() {
    ctx.save();
    // Keep the closest corners of the floor in front of the near plane.
    const bound=Math.min(compact.matches?13:19,Math.floor(distance*.65));
    const x=Math.round(center),z=Math.round(aimZ);
    for(let i=-bound;i<=bound;i++) {
      line([project([x+i,0,z-bound]),project([x+i,0,z+bound])],'#5fbcdb23',.7);
      line([project([x-bound,0,z+i]),project([x+bound,0,z+i])],'#5fbcdb23',.7);
      for (let j=-bound;j<=bound;j++) {
        const [a,b]=project([x+i,0,z+j]);
        if (a<0||b<0||a>W||b>H) continue;
        rect(a-1,b-.8,2,1.6,'#98edff75');
        if((i+x)%4===0 && (j+z)%4===0) {
          rect(a-4,b-.5,8,1,'#98edff88');rect(a-.5,b-4,1,8,'#98edff88');
        }
      }
    }
    // Secondary feeders recede with the grid. Fixed geometry, no random
    // positions or time-dependent paths when the visitor scrolls back.
    for(const d of [-1,1]) for(let n=0;n<9;n++) {
      const offset=(2.6+n*.26)*d;
      const turn=-6+(n%4)*4;
      const pins=[[-11,offset*.8],[turn-2,offset*.8],[turn-1,offset*.8+d],
        [turn+1,offset*.8+d],[turn+1.8,offset*.8+1.8*d],[11,offset*.8+1.8*d]];
      const path=pins.map(([a,b])=>project([a,0,b]));
      line(path,n%3?'#50cae723':'#52ccf042',n%3?.8:1.25);
      for(const k of [2,3]) {
        const [a,b]=path[k];rect(a-1.5,b-1,3,2,'#73d1de96');
      }
    }
    ctx.restore();
  }
  function loop(x,z,r,color,width,from=0,len=tau,fill='') {
    const count=Math.ceil(len*12);
    const rim=[];
    for(let n=0;n<=count;n++) {
      const theta=from+len*n/count;
      rim.push(project([x+r*Math.cos(theta),.04,z+r*Math.sin(theta)]));
    }
    line(rim,color,width,len===tau,fill);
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
    if(lightness>.25 && scale>42) {
      ctx.save();
      ctx.globalAlpha*=smooth((lightness-.25)/.65);
      ctx.beginPath();
      for(let n=0;n<72;n++) {
        const theta=n*tau/72,dx=Math.cos(theta),dz=Math.sin(theta),r=n%6?1.58:1.64;
        ctx.moveTo(...project([x+1.55*dx,.04,z+1.55*dz]));
        ctx.lineTo(...project([x+r*dx,.04,z+r*dz]));
      }
      ctx.lineWidth=1;ctx.strokeStyle=color+'bc';ctx.stroke();
      ctx.restore();
    }
    for(let j=0;j<3;j++) loop(x,z,1.52,color,2,t*.6+j*tau/3,.78);
    if(lightness>.1) {
      const step=t*.6%1;
      ctx.globalAlpha*=(1-step)*lightness;
      loop(x,z,1.49+.7*step,color,1);
    }
    ctx.restore();
  }
  // One highlighted reading follows the same three physical routes in either
  // direction. Continuous, low intensity traffic still flows when scrolling stops.
  const routes=[
    [[-5.8,1.33,1.24],[-4.8,1.52,2.1],[-3.4,.45,1.68],[-2.91,.58,.45]],
    [[-1.2,2.38,-.44],[-.38,3.2,.72],[.73,3.4,1.12],[1.7,2.36,1.03]],
    [[2.6,3.06,1.85],[3.7,3.55,2.3],[5.18,2.4,1.42],[6,2.04,-.32]]
  ];
  function packet(i,k) {
    const [a,b,c,d]=routes[i],m=1-k;
    return a.map((v,n)=>v*m*m*m+3*b[n]*m*m*k+3*c[n]*m*k*k+d[n]*k*k*k);
  }
  function reading(p,t) {
    const i=Math.floor(p-.68);
    if(i<0||i>2) return;
    const u=clamp((p-i-.68)/.52);
    const intensity=smooth(u*6)*smooth((1-u)*6);
    if(!intensity) return;
    const k=smooth(u),color=i===2?gold:ice;
    ctx.save();
    ctx.globalAlpha*=intensity;
    const [a,b]=project(packet(i,k));
    const radius=Math.min(21,Math.max(9,scale*.12));
    const tail=Array.from({length:22},(_,j)=>project(packet(i,Math.max(0,k-.32*(1-j/21)))));
    line(tail,ramp(tail[0],tail[21],[color+'00',color]),3);
    light(a,b,radius*3.8,color,.48);
    for(let n=0;n<2;n++) {
      const d=(t*.64+n*.5)%1;
      ctx.strokeStyle=color;ctx.lineWidth=1.4;ctx.globalAlpha=intensity*(1-d);
      ctx.beginPath();ctx.arc(a,b,radius*(.58+1.5*d),0,tau);ctx.stroke();
    }
    ctx.globalAlpha=intensity;
    rect(a-4,b-4,8,8,white,4);
    const dir=a>W*.79?-1:1;
    const y=b<.21*H?b+42:b-42;
    line([[a,b],[a+dir*32,y],[a+dir*126,y]],color+'b0');
    rect(a+(dir>0?32:-126),y-27,94,26,'#041625ef',2);
    text('86.4 kW',a+dir*79,y-8,15,color,'center');
    ctx.restore();
  }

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
    const flight=Array.from({length:33},(_,n)=>project(packet(i,n/32)));
    ctx.setLineDash([3,6]);line(flight,color+'99',1.2);ctx.setLineDash([]);
    for (let j=0;j<2;j++) {
      const k=(t*.39+i*.63+j*.5)%1;
      const streak=Array.from({length:12},(_,n)=>project(packet(i,Math.max(0,k-.19*(1-n/11)))));
      const [u,v]=streak[11];
      line(streak,ramp(streak[0],streak[11],[color+'00',color]),2);
      light(u,v,13,color,.7);
      rect(u-2,v-2,4,4,white,2);
    }
    ctx.restore();
  }
  function instrument(i,x,z,t,amount,p) {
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
      const lift=smooth((p-1.11)/.33)*(1-smooth((p-1.54)/.35));
      panel(x+1.22*lift,2.04+.43*lift,z+.3,1.56,1.13,()=>{
        ['01   IN','86.4 kW','14:32:06'].forEach((s,n)=>{
          const y=n*68+10*Math.sin(t*2+n);
          rect(0,y,200,56,'#093749ed',3);
          rect(0,y,3,56,ice);text(s,16,y+38,29,white);
          rect(178,y+23,8,8,ice,4);
        });
      });
    } else if(i===2) {
      const pop=smooth((p-2.08)/.4)*(1-smooth((p-2.68)/.35));
      const front=z+.98+.61*pop;
      for(const side of [-1,1]) {
        const tx=x+side*1.76;
        line([project([x+side*.9,2.57,z+.78]),project([tx,2.57,front])],'#50bdde99',1);
      }
      panel(x,1.64+.28*amount,front,3.52,1.75,()=>{
        ctx.scale(.5,1);
        rect(0,0,400,200,ramp([0,0],[0,200],['#0b2c40fa','#031423f5']),4);
        rect(0,0,400,1.5,sky);
        text('86.4',16,33,23,white);
        text('kW',82,33,11,sky);
        text('+8.0%',115,33,12,gold);
        text('80 kW',384,33,13,gold,'right');
        graph(18,54,364,114,.55);
        const cursor=18+364*mix(k,2/3,pop);
        rect(cursor,46,.8,126,'#95fcff8c');
        rect(cursor-3,64,6,6,white,3);
        for(let j=0;j<37;j++) rect(18+j*364/36,168,.7,j%3?2:5,'#7eacc6');
        text('14:32:06',18+364*2/3,190,10,white,'center');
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
  // Unwind the alert into a bundle of phase traces. Their waist is fixed to
  // the turning edge, so the mobile wave can open out from the same point.
  function release(p) {
    const u=clamp((p-3.43)/.47);
    if(!u||u===1) return;
    const size=Math.min(W,H), strength=Math.sin(Math.PI*u);
    const color=ramp([0,0],[W,0],['#348df6','#65e9ff','#bbfffb','#449efd']);
    const count=compact.matches?14:26;
    ctx.save();
    ctx.globalAlpha=strength*.5;
    light(origin,originY,size*.54,sky,.42);
    light(origin,originY,size*.23,ice,.34);
    for(let n=0;n<count;n++) {
      const v=n/(count-1)-.5;
      const curve=[];
      for(let j=0;j<=80;j++) {
        const x=W*j/80,d=(x-origin)/W;
        const offset=Math.sin(d*9+v*2-u*5)-Math.sin(v*2-u*5);
        const fan=d*(v*1.16+offset*.21)*size;
        curve.push([x,originY+fan+size*v*.014]);
      }
      line(curve,color,n%6?.75:1.55);
      const point=curve[Math.floor(80*((n*.382+u*.97)%1))];
      light(point[0],point[1],6,ice);
    }
    // A slim reflected highlight covers the change of rendering surface.
    ctx.globalAlpha=smooth(1-Math.abs(p-3.65)/.065);
    const h=scale*2.95,w=scale*.11;
    rect(origin-w/2,originY-h/2,w,h,ramp([origin-w/2,0],[origin+w/2,0],
      ['#25415c','#acebfc','#356185','#0a2334']),w*.32);
    light(origin,originY-h*.4,size*.13,white,.43);
    ctx.restore();
  }

  function draw(p,t) {
    camera(p);
    const focus=positions.slice(1).reduce((n,i)=>n+smooth((p-i+.29)/.48),0);
    const fade=joined?smooth((p-3.35)/.3):0;
    ctx.clearRect(0,0,W,H);
    ctx.save();
    ctx.globalAlpha=1-fade;
    if(fade<1) {
      field();
      for(let i=0;i<3;i++) link(i,t,focus);
    }
    if(joined) release(p);
    if(fade===1) {ctx.restore();return}
    const depth=i=>gear[i][2]*cosY-gear[i][0]*sinY;
    const order=positions.slice().sort((a,b)=>depth(a)-depth(b));
    for (const i of order) {
      const [x,,z]=gear[i];
      const [u,v]=project([x,0,z]);
      if(u< -2.5*scale || u>W+2.5*scale) continue;
      const amount=1-smooth(Math.abs(focus-i));
      const color=i>1?gold:ice;
      ctx.save();
      ctx.globalAlpha*=.24+.76*Math.max(amount,.74*clamp(1-p*2),.46*clamp(p-3.1));
      foundation(x,z,amount,t,color);
      if(i===3 && joined && p>=3.35) {
        // The canvas draws the front half of the turn. At the silhouette
        // the existing Android screen takes the second half in CSS.
        const turn=clamp((p-3.35)/.3);
        if(turn<1) {
          const oldY=yaw,oldP=pitch;
          orient(yaw+Math.PI/2*turn**1.6,pitch);
          ctx.globalAlpha=1;
          handset(x,z,t);
          instrument(i,x,z,t,1-smooth(turn*2.3),p);
          orient(oldY,oldP);
        }
        ctx.globalAlpha=1-fade;
      } else {
        [meter,gateway,server,handset][i](x,z,t,p);
        instrument(i,x,z,t,amount,p);
      }
      if (scale>=38 && v+scale*Math.sin(pitch)*1.58+22<H-24) {
        const label=['METER   01','GATEWAY   02','PLATFORM   03','MOBILE   04'][i];
        text(label,u,v+scale*Math.sin(pitch)*1.58+22,Math.min(13,scale*.2),amount>.6?color:'#a7cdde','center');
      }
      ctx.restore();
    }
    reading(p,t);
    ctx.restore();
  }

  function handoff(p) {
    const exit=joined?smooth((p-3.42)/.24):0;
    section.style.setProperty('--path-ui',1-exit);
    section.style.setProperty('--path-exit',(-exit*38)+'px');
    const hidden=exit===1;
    if(pin.inert!==hidden) pin.inert=hidden;
    if(joined) mobile.follow(p);
  }

  function sync(p) {
    handoff(p);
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
    if(drawable && (!joined||progress<3.99)) draw(progress,clock);
    if(!reduced.matches && !paused && (moving || (drawable && !(joined && progress>=3.65)))) schedule();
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
    if(joined && Math.abs(wanted-progress)>.36 && Math.max(wanted,progress)>3.32) {
      // A wheel fling can move either stage outside its sticky range before
      // damping has settled. Keep the two renderers within their shared span.
      progress=wanted+Math.sign(progress-wanted)*.36;
    }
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
    connectMobile();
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
      window.scrollTo({top:top+(rect.height-pin.offsetHeight)*(i+.31)/4,behavior:paused?'instant':'smooth'});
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
    if(running) {measure();progress=wanted;sync(progress);schedule()}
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
