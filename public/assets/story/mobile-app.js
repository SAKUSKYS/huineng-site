// The three surfaces share one Android screen. The two foreground crops return to
// their original pixel positions so the same reading is visible throughout.
(() => {
  'use strict';
  const section = document.getElementById('mobile-app');
  if (!section) return;
  Object.assign(window.HNTranslations ||= Object.create(null), {
    '现场巡检，随手查': ['Site checks on the go', '現場の点検を手元で'],
    '打开手机，查看进线功率和各支路负荷。遇到异常，调出设备测点和告警记录。': [
      'Check incoming power and circuit loads on your phone. Review device readings and alarm history when something changes.',
      'スマートフォンで受電電力と各回路の負荷を確認。異常時には機器の計測値とアラーム履歴を確認できます。'
    ],
    'Android 客户端': ['Android app', 'Android アプリ'],
    '手机端的配电房功率曲线与支路负荷排行': ['Power trend and circuit load ranking in the mobile app', 'モバイルアプリの電力推移と分岐回路別負荷ランキング']
  });

  const image = 'assets/img/android-preview.png';
  const lines = Array.from({length:34}, (_, n) => {
    const y = n * 4;
    return '<path d="M-50 ' + (402-y*.6) + ' C345 ' + (212+y*2) + ' 470 ' + (544-y) +
      ' 790 ' + (358+y*.4) + ' S1120 ' + (70+y*3.1) + ' 1480 ' + (201-y*.85) + '"/>';
  });
  section.setAttribute('aria-labelledby','mobile-app-title');
  section.innerHTML = `
    <div class="hand-stage">
      <svg class="hand-wave" aria-hidden="true" viewBox="0 0 1440 520" preserveAspectRatio="none" fill="none">
        <defs><linearGradient id="hand-light">
          <stop stop-color="#235cb2"/><stop offset=".42" stop-color="#4e9fff"/>
          <stop offset=".66" stop-color="#a3f9ff"/><stop offset="1" stop-color="#3283fa"/>
        </linearGradient></defs>
        <g stroke="url(#hand-light)" stroke-width=".77" opacity=".53">${lines.join('')}</g>
      </svg>
      <div class="horizon">
        <div class="hand-copy">
          <div class="overline">HUINENG MOBILE</div>
          <h2 id="mobile-app-title">现场巡检，随手查</h2>
          <p>打开手机，查看进线功率和各支路负荷。遇到异常，调出设备测点和告警记录。</p>
          <a class="explore" href="download.html">Android 客户端</a>
        </div>
        <div class="hand-stage-right">
          <div class="hand-body">
            <div class="hand-display">
              <img loading="lazy" width="390" height="844" src="${image}" alt="手机端的配电房功率曲线与支路负荷排行">
              <i class="hand-glass"></i>
            </div>
            <div class="hand-float hand-power" aria-hidden="true"><img loading="lazy" src="${image}" alt=""></div>
            <div class="hand-float hand-branch" aria-hidden="true"><img loading="lazy" src="${image}" alt=""></div>
          </div>
        </div>
      </div>
    </div>`;

  const query = selector => section.querySelector(selector);
  const stage = query('.hand-stage');
  const phone = query('.hand-body');
  const wave = query('.hand-wave');
  const top = query('.hand-power');
  const lower = query('.hand-branch');
  const copy = [...query('.hand-copy').children];
  const motion = matchMedia('(prefers-reduced-motion:reduce)');
  const compact = matchMedia('(max-width:740px), (max-aspect-ratio:4/5)');
  const ease = value => {const x=Math.max(0,Math.min(1,value));return x*x*(3-2*x)};
  let frame = 0;

  function render() {
    frame = 0;
    const rect = section.getBoundingClientRect();
    if (rect.bottom < -30 || rect.top > HNStoryViewport.height + 30) return;
    const tall = compact.matches;
    const height = stage.offsetHeight;
    const still = motion.matches;
    const sticky = Math.max(0,rect.height-height);
    const y = rect.top - (sticky ? parseFloat(getComputedStyle(stage).top) || 0 : 0);
    const progress = still ? 1 : ease((height*.72 - y)/(height*.72+sticky));
    const travel = still ? 0 : (Math.max(0,y) + Math.min(0,y+sticky))/height;
    const reach = 1-ease((progress-.36)/.62);
    const spread = 1-ease((progress-.52)/.48);
    const turn = still ? 0 : (1-progress)*-24;
    const roll = still ? 0 : (progress-1)*(tall?5:10);

    phone.style.transform = 'translate3d(0,' + (travel*22) + '%,0) rotateY(' + turn +
      'deg) rotateX(' + (-turn*.36) + 'deg) rotateZ(' + roll + 'deg)';
    phone.style.setProperty('--shine', (-85+190*progress)+'%');
    phone.style.setProperty('--power-mask',Math.min(1,reach*10));
    phone.style.setProperty('--branch-mask',Math.min(1,spread*10));
    top.style.transform = 'translate3d(' + (-reach*(tall?18:39)) + '%,' + (-reach*4) +
        '%,' + reach*(tall?48:100) + 'px) scale(' + (1+reach*.12) + ')';
    lower.style.transform = 'translate3d(' + spread*(tall?25:39) + '%,' + (-spread*7) +
        '%,' + spread*(tall?42:84) + 'px) scale(' + (1+spread*.16) + ')';
    for(const [piece,d] of [[top,reach],[lower,spread]]) {
      piece.style.opacity = Math.min(1,d*12);
      piece.style.setProperty('--lift',d);
    }
    wave.style.transform = 'translate3d('+((progress-.5)*12)+'%,' + (travel*-22) + '%,0) rotate(' + (4-progress*8) + 'deg)';
    for (const [i,el] of copy.entries()) {
      el.style.transform = 'translateY(' + (travel*(i+1)*(tall?6:15)) + 'px)';
    }
  }
  function next() { if(!frame) frame=requestAnimationFrame(render); }
  addEventListener('scroll',next,{passive:true});
  addEventListener('hn-story-resize',next);
  addEventListener('pageshow',next);
  motion.addEventListener('change',next);
  new ResizeObserver(next).observe(stage);
  render();
})();
