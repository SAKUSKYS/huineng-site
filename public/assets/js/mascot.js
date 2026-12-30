(function () {
  'use strict';

  // 首页、产品中心和小汇共用同一组平台截图。
  const screens = { scada: 'distribution', pv: 'solar', storage: 'storage', park: 'park' };
  const details = { scada: 'display', pv: 'solar-monitor', storage: 'storage-monitor' };
  function screenUrl(id, detail = false) {
    if (['project', 'devices', 'history', 'orders', 'reports', 'editor'].includes(id)) {
      return 'assets/img/screens/' + id + '.webp';
    }
    if (!Object.hasOwn(screens, id)) return '';
    const file = detail && details[id] || screens[id];
    return 'assets/img/screens/' + file + '.png';
  }
  function dashboard(id, detail = false) {
    const img = document.createElement('img');
    img.src = screenUrl(id, detail);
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
    // Keep the small guide on its matching poster during the phone tour.
    // This avoids a second continuously rendering WebGL canvas on a swipe.
    if (window.HNStoryViewport?.phone || reduce.matches || render || !window.HNRobot3D) return;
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
