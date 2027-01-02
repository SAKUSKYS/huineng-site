// A guide to the real page. No duplicate slides, scroll lock or URL fragments.
(() => {
  'use strict';
  if (!window.HNGuideRoute || !window.HNGuidePlay) return;
  const story = document.getElementById('narrative');
  const compact = matchMedia('(max-width:960px), (max-height:650px), (pointer:coarse)');
  const reduced = matchMedia('(prefers-reduced-motion:reduce)');
  const words = {
    zh:['首页导览','播放导览','暂停导览','重新播放','播放速度','收起导览','展开导览',
      '能源现场','三维看板','平台功能','解决方案','产品中心','电力数据链路','移动巡检','项目现场','项目服务','关于汇能','联系我们'],
    en:['Page tour','Play tour','Pause tour','Replay tour','Speed','Collapse tour','Expand tour',
      'Energy sites','Digital twin','Platform','Solutions','Products','Power data','Mobile app','Projects','Services','About us','Contact'],
    ja:['サイトガイド','自動再生','一時停止','もう一度再生','再生速度','ガイドを閉じる','ガイドを開く',
      'エネルギー現場','3D 監視','プラットフォーム','ソリューション','製品','電力データ','モバイル点検','導入事例','サービス','会社概要','お問い合わせ']
  };
  const icon = path => '<svg aria-hidden="true" viewBox="0 0 24 24"><path d="'+path+'"/></svg>';
  let route = HNGuideRoute.measure();
  const guide = document.createElement('nav');
  guide.id='story-guide';
  guide.setAttribute('translate','no');
  guide.innerHTML =
    '<div id="guide-body"><button type="button" class="guide-play">'+
      icon('M7 4.9a1 1 0 0 1 1.5-.86l12 7.1a1 1 0 0 1 0 1.72l-12 7.1A1 1 0 0 1 7 19.1Z')+
      icon('M5.5 5H10v14H5.5zM14 5h4.5v14H14z')+'<span></span></button>'+
      '<div class="guide-stops">'+route.chapters.map(({id},i)=>
        '<button type="button" aria-controls="'+id+'"><span><small>'+String(i+1).padStart(2,'0')+'</small><b></b></span></button>'
      ).join('')+'</div><button type="button" class="guide-rate"></button></div>'+
    '<button type="button" aria-controls="guide-body" class="guide-fold">'+
      icon('M8 5l7 7-7 7')+icon('M4 6h2m4 0h10M4 12h2m4 0h10M4 18h2m4 0h10')+'</button>';
  const body = guide.firstElementChild;
  const play = body.querySelector('.guide-play'), speed = body.querySelector('.guide-rate');
  const fold = guide.lastElementChild;
  const buttons = [...body.querySelectorAll('.guide-stops button')];
  const speeds = [1,1.5,2,.75];
  const photoChapters = new Set(['opening','software-demo','power-path','mobile-app','cases','proposal']);
  let language, rate=0, current=-1, atEnd=false, dirty=true, frame=0;
  const player = HNGuidePlay.create({route:()=>route, onChange:status});
  function browse(open) {
    guide.toggleAttribute('data-browsing',!body.hidden && (open || guide.matches(':has(:focus-visible)')));
  }
  guide.addEventListener('pointerenter',()=>browse(true));
  guide.addEventListener('pointerleave',()=>browse(false));
  guide.addEventListener('focusin',()=>browse(guide.matches(':hover')));
  guide.addEventListener('focusout',()=>browse(guide.matches(':hover')));
  // Keep the image clear during playback, even if the pointer stays on Play.
  guide.addEventListener('pointermove',event=>{
    if(!guide.hasAttribute('data-browsing') && !play.contains(event.target)) browse(true);
  });
  function status(playing) {
    guide.toggleAttribute('data-playing',playing);
    if(playing) browse(false);
    const label = language[playing?2:atEnd?3:1];
    play.querySelector('span').textContent=label;
    play.setAttribute('aria-label',label);
    if(body.hidden) expand(false);
  }
  function expand(open) {
    body.hidden=!open;
    browse(guide.matches(':hover'));
    guide.toggleAttribute('data-folded',!open);
    fold.setAttribute('aria-expanded',String(open));
    fold.title=language[open?5:player.playing?2:6];
    fold.setAttribute('aria-label',fold.title);
  }
  function setRate() {
    const value=speeds[rate];
    player.setSpeed(value);
    speed.textContent=value+'×';
    speed.title=language[4]+' '+speed.textContent;
    speed.setAttribute('aria-label',speed.title);
  }
  function translate() {
    language=words[document.documentElement.lang.split('-')[0]] || words.zh;
    guide.setAttribute('aria-label',language[0]);
    buttons.forEach((button,i)=>{
      button.querySelector('b').textContent=language[7+i];
      button.setAttribute('aria-label',language[7+i]);
    });
    expand(!body.hidden);
    status(player.playing);
    setRate();
    layout();
  }
  function measure() {
    if (!dirty) return;
    route=HNGuideRoute.measure();
    dirty=false;
  }
  function draw() {
    frame=0;
    measure();
    const y=scrollY, stops=route.chapters, last=stops.length-1;
    let i=0;
    while (i<last && y>=stops[i+1].y-1) i++;
    const span=i<last ? stops[i+1].y-stops[i].y : 1;
    const p=i===last ? 1 : (i+Math.min(1,Math.max(0,(y-stops[i].y)/Math.max(1,span))))/last;
    guide.style.setProperty('--travel',p.toFixed(5));
    if (current!==i) {
      current=i;
      guide.toggleAttribute('data-photo',photoChapters.has(stops[i].id));
      buttons.forEach((button,n)=>{
        if(n===i) button.setAttribute('aria-current','location');
        else button.removeAttribute('aria-current');
        button.toggleAttribute('data-passed',n<i);
      });
    }
    if (atEnd!==(i===last)) {
      atEnd=i===last;
      status(player.playing);
    }
  }
  function schedule() { if (!frame) frame=requestAnimationFrame(draw); }
  function layout() { dirty=true; schedule(); }
  function pause() { player.pause(); schedule(); }
  function jump(i) {
    pause();
    browse(false);
    measure();
    window.scrollTo({top:route.chapters[i].y,behavior:reduced.matches?'instant':'smooth'});
    if (compact.matches) { expand(false); fold.focus({preventScroll:true}); }
  }
  play.addEventListener('click',()=>{
    if(player.playing) return pause();
    measure();
    player.play();
    if(compact.matches && player.playing) { expand(false); fold.focus({preventScroll:true}); }
    schedule();
  });
  speed.addEventListener('click',()=>{ rate=(rate+1)%speeds.length; setRate(); });
  fold.addEventListener('click',()=>{
    if(body.hidden && player.playing) return pause();
    expand(body.hidden);
  });
  buttons.forEach((button,i)=>{
    button.addEventListener('click',()=>jump(i));
    button.addEventListener('keydown',e=>{
      const n = buttons.length;
      const dest={ArrowDown:(i+1)%n,ArrowUp:(i+n-1)%n,Home:0,End:n-1}[e.key];
      if(dest===undefined) return;
      e.preventDefault();
      buttons[dest].focus({preventScroll:true});
    });
  });
  // Manual input always wins. Scroll events alone also come from the player.
  function outside(event) {
    if(guide.contains(event.target)) return;
    if(player.playing) pause();
    if(compact.matches && !body.hidden) expand(false);
  }
  addEventListener('keydown',event=>{
    if(event.key==='Escape') {
      pause();
      if(guide.contains(event.target)) {
        expand(false);
        fold.focus({preventScroll:true});
      }
    } else if (!guide.contains(event.target) || !['Enter',' '].includes(event.key)) {
      if(player.playing) pause();
    }
  },true);
  for(const type of ['pointerdown','touchstart','focusin']) addEventListener(type,outside,{capture:true,passive:true});
  addEventListener('wheel',pause,{capture:true,passive:true});
  for(const type of ['pagehide','blur','popstate']) addEventListener(type,pause);
  document.addEventListener('visibilitychange',()=>{ if(document.hidden) pause(); });
  reduced.addEventListener('change',pause);
  compact.addEventListener('change',()=>{ pause();expand(!compact.matches); });
  addEventListener('scroll',schedule,{passive:true});
  for(const type of ['pageshow','load','hn-story-resize']) addEventListener(type,layout);
  addEventListener('hn-language-change',translate);
  const sizes=new ResizeObserver(layout);
  sizes.observe(story);
  for(const section of story.children) sizes.observe(section);
  document.fonts.ready.then(layout);
  body.hidden=compact.matches;
  translate();
  document.body.append(guide);
})();
