// 同一时间只展开一个交付节点，触屏通过点按切换。
(function () {
  const buttons = document.querySelectorAll('.work-flow .flow__dot');
  if (!buttons.length) return;
  let active = null;
  function show(next) {
    if (active === next) return;
    if (active) active.setAttribute('aria-expanded', 'false');
    active = next;
    if (active) active.setAttribute('aria-expanded', 'true');
  }
  for (const button of buttons) {
    button.addEventListener('pointerenter', e => {
      if (e.pointerType === 'mouse') show(button);
    });
    button.addEventListener('pointerleave', e => {
      if (e.pointerType === 'mouse' && active === button) show(null);
    });
    button.addEventListener('click', () => show(active === button ? null : button));
    button.addEventListener('blur', () => {
      if (active === button) show(null);
    });
  }
  document.addEventListener('pointerdown', e => {
    if (active && !active.contains(e.target)) show(null);
  });
  document.addEventListener('keydown', e => {
    if (active && e.key === 'Escape') show(null);
  });
  window.addEventListener('hashchange', () => show(null));
  window.addEventListener('popstate', () => show(null));
})();
