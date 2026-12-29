(() => {
  const root = document.querySelector('.workflows');
  const group = root.querySelector('[role=tablist]');
  const tabs = [...group.querySelectorAll('button')];
  const small = matchMedia('(max-width:960px)');
  const orient = () => group.setAttribute('aria-orientation', small.matches ? 'horizontal' : 'vertical');
  orient();
  small.addEventListener('change', orient);
  function activate(target) {
    for (const tab of tabs) {
      const active = tab === target;
      tab.setAttribute('aria-selected', String(active));
      tab.tabIndex = active ? 0 : -1;
      document.getElementById(tab.getAttribute('aria-controls')).hidden = !active;
    }
  }
  tabs.forEach((tab, index) => {
    tab.addEventListener('click', () => activate(tab));
    tab.addEventListener('keydown', event => {
      const step = small.matches ? 3 : 1;
      const next = { ArrowDown: index + step, ArrowUp: index - step, ArrowRight: index + 1,
        ArrowLeft: index - 1, Home: 0, End: tabs.length - 1 }[event.key];
      if (next == null) return;
      event.preventDefault();
      const target = tabs[(next + tabs.length) % tabs.length];
      activate(target);
      target.focus();
    });
  });
})();
