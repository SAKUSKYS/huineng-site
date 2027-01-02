(() => {
  'use strict';
  const chapters = [...document.querySelectorAll('.on-site')];
  const tour = document.querySelector('.field-tour');
  const services = document.getElementById('services');
  const homeLink = document.querySelector('.nav__links a[href="index.html"]');
  const serviceLink = document.querySelector('.nav-services');
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const ease = n => {
    const t = Math.min(1, Math.max(0, n));
    return t * t * (3 - 2 * t);
  };
  let frame, showing;
  function render() {
    frame = 0;
    const vh = HNStoryViewport.height;
    const bounds = tour.getBoundingClientRect();
    const panels = bounds.top < vh*2 && bounds.bottom > -vh && chapters.map(el => el.getBoundingClientRect());
    const rect = services.getBoundingClientRect();
    const atServices = rect.top <= vh * .48 && rect.bottom > vh * .48;
    if (atServices !== showing) {
      showing = atServices;
      for (const link of [serviceLink,homeLink]) {
        const active = atServices === (link === serviceLink);
        link.classList.toggle('is-active', active);
        if (active) link.setAttribute('aria-current', atServices ? 'location' : 'page');
        else link.removeAttribute('aria-current');
      }
    }
    if (!panels) return;
    chapters.forEach((el,i) => {
      const {top, bottom, height} = panels[i];
      if (bottom < -10 || top > vh+10) return;
      // Normalise from -1 to 1 around the centre of the visible chapter.
      const drift = reduced.matches ? 0 : (top + bottom - vh) / (vh + height);
      const weight = Math.abs(drift);
      el.style.setProperty('--drift', drift.toFixed(4));
      el.style.setProperty('--dim', ease(weight).toFixed(4));
      el.style.setProperty('--lift', ease((.51 - weight)/.42).toFixed(4));
    });
  }
  function schedule() {
    if (!frame) frame = requestAnimationFrame(render);
  }
  addEventListener('scroll', schedule, {passive:true});
  for (const event of ['pageshow','hn-story-resize','load','hn-language-change']) addEventListener(event,schedule);
  new ResizeObserver(schedule).observe(document.getElementById('narrative'));
  reduced.addEventListener('change', schedule);
  render();
})();
