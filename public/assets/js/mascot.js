(function () {
  'use strict';

  const parkDiagram = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 360 156"><rect width="360" height="156" fill="#06192c"/><g fill="none" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><path d="M157 18V112" stroke="#234868" stroke-width="1.5"/><g><path d="M15 110H146" stroke="#65dfff"/>
       <path d="M25 108V57H60V108M60 108V23H102V108M102 108V70H134V108" fill="#163678" stroke="#95caff"/>
       <path d="M36 70H47M36 86H47M72 39H90M72 55H90M72 71H90M115 84H123" stroke="#63edff"/>
       <path d="M76 107V91H86V107" stroke="#ad96ff"/></g>
       <g transform="translate(252 65) rotate(-90)" stroke-width="21" stroke-linecap="butt">
         <circle r="40" stroke="#173e5c"/>
         <circle r="40" pathLength="100" stroke="#a99aff" stroke-dasharray="46 54"/>
         <circle r="40" pathLength="100" stroke="#30e5ec" stroke-dasharray="31 69" stroke-dashoffset="-48"/>
         <circle r="40" pathLength="100" stroke="#4889ff" stroke-dasharray="17 83" stroke-dashoffset="-81"/></g></g><g font-family="Microsoft YaHei, sans-serif" font-size="13" text-anchor="middle" fill="#d4eeff"><text x="81" y="140">分户计量</text><text x="256" y="140">园区用能分布</text></g></svg>`;
  // 从首页现有轮播读取整幅 SVG。分别在 img 内渲染，避免渐变、图案和 use 的 id 互相干扰。
  const screens = { scada: 'distribution', pv: 'solar', storage: 'storage', park: 'park' };
  const urls = new Map();
  function screenUrl(id) {
    if (!Object.hasOwn(screens, id)) return '';
    if (urls.has(id)) return urls.get(id);
    const name = screens[id];
    const original = document.querySelector('.screen__panel[id$="screen-panel-' + name + '"] .hero__svg');
    const source =
      id === 'park' ? parkDiagram : original && new XMLSerializer().serializeToString(original);
    const url = source
      ? 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(source)
      : 'assets/img/screens/' + name + '.svg';
    urls.set(id, url);
    return url;
  }
  function dashboard(id) {
    const img = document.createElement('img');
    img.src = screenUrl(id);
    img.alt = '';
    img.draggable = false;
    img.className = 'hn-screen-image';
    return img;
  }

  const reduce = matchMedia('(prefers-reduced-motion: reduce)');
  const canvas = document.createElement('canvas');
  canvas.width = 320;
  canvas.height = 400;
  const poses = new Set(['welcome', 'guide', 'thinking', 'processing', 'success', 'sorry', 'gateway']);
  let active,
    render,
    frame,
    last = 0,
    x = 0,
    y = 0,
    cursor;
  // 入口和对话面板互斥，始终只渲染可见的那一只。先显示同一模型的预渲染图。
  function tick(now) {
    if (document.hidden || reduce.matches || !render) return;
    frame = requestAnimationFrame(tick);
    const age = (now - active.start) / 1000;
    const interacting = cursor && now - cursor.time < 1800;
    if (now - last < (age < 2 || interacting ? 32 : 62)) return;
    last = now;
    if (cursor?.dirty) {
      const box = active.host.getBoundingClientRect();
      cursor.x = Math.tanh((cursor.left - box.left - box.width * 0.5) / 240);
      cursor.y = Math.tanh((cursor.top - box.top - box.height * 0.3) / 220);
      cursor.dirty = false;
    }
    x += ((interacting ? cursor.x : 0) - x) * 0.19;
    y += ((interacting ? cursor.y : 0) - y) * 0.19;
    render(active.asset, age, now / 1000, x, y);
    if (canvas.parentElement !== active.lift) active.lift.prepend(canvas);
  }
  function refresh() {
    cancelAnimationFrame(frame);
    if (!active || reduce.matches || !render || document.hidden) canvas.remove();
    else {
      last = -Infinity;
      tick(performance.now());
    }
  }
  function init() {
    if (reduce.matches || render || !window.HNRobot3D) return;
    try {
      render = HNRobot3D.create(canvas);
    } catch (e) {
      console.warn('小汇已切换至预渲染模式', e);
    }
    refresh();
  }
  canvas.addEventListener('webglcontextlost', (e) => {
    e.preventDefault();
    render = null;
    refresh();
  });
  canvas.addEventListener('webglcontextrestored', init);
  document.addEventListener('visibilitychange', refresh);
  reduce.addEventListener('change', () => {
    init();
    refresh();
  });
  window.addEventListener(
    'pointermove',
    (e) => {
      if (e.pointerType === 'mouse' && render && !reduce.matches)
        cursor = { left: e.clientX, top: e.clientY, time: performance.now(), dirty: true };
    },
    { passive: true },
  );
  function create(host) {
    const lift = document.createElement('span');
    lift.className = 'hn-mascot__lift';
    host.setAttribute('aria-hidden', 'true');
    const poster = new Image();
    poster.alt = '';
    poster.decoding = 'async';
    poster.className = 'hn-poster';
    lift.append(poster);
    host.append(lift);
    const instance = { host, lift, set, play, activate };
    function play() {
      instance.start = performance.now();
      if (!reduce.matches) {
        host.getAnimations().forEach((animation) => animation.cancel());
        host.animate(
          [
            { transform: 'translateY(2%) scale(.962)' },
            { transform: 'translateY(-1.3%) scale(1.02)' },
            { transform: 'none' },
          ],
          { duration: 420, easing: 'ease-out' },
        );
      }
    }
    function set(pose) {
      const screen = Object.hasOwn(screens, pose);
      if ((!screen && !poses.has(pose)) || pose === host.dataset.pose) return;
      host.dataset.pose = pose;
      instance.asset = screen ? 'tablet' : pose;
      instance.start = performance.now();
      poster.src = 'assets/img/assistant/' + instance.asset + '.webp';
      lift.querySelector('.hn-prop')?.remove();
      if (screen) {
        const display = document.createElement('span');
        display.className = 'hn-prop hn-tablet';
        display.dataset.screen = pose;
        display.append(dashboard(pose));
        lift.append(display);
      } else if (pose === 'gateway') {
        const device = new Image();
        device.className = 'hn-prop hn-device';
        device.alt = '';
        device.src = 'assets/img/gateway-front.webp';
        lift.append(device);
      }
      if (active === instance) refresh();
    }
    function activate() {
      active = instance;
      cursor = null;
      refresh();
    }
    set('welcome');
    return instance;
  }
  window.HNMascot = { create, dashboard, screenUrl };
  if ('requestIdleCallback' in window) requestIdleCallback(init, { timeout: 1000 });
  else setTimeout(init, 120);
})();
