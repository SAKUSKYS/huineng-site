/* 关于我们页发展历程轮播，供多页版和单文件版共用。 */
(function () {
  'use strict';

  const carousel = document.querySelector('[data-milestone-carousel]');
  if (!carousel) return;

  const picture = carousel.querySelector('.milestone-carousel__picture');
  const timeline = carousel.querySelector('[role="tablist"]');
  const tabs = [...timeline.querySelectorAll('[role="tab"]')];
  const panels = [...picture.querySelectorAll('[role="tabpanel"]')];
  const controls = carousel.querySelector('[data-milestone-controls]');
  const playback = controls.querySelector('[data-milestone-playback]');
  const playbackLabel = playback.querySelector('[data-milestone-playback-label]');
  const page = carousel.closest('.page');
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
  let active = 0;
  let playing = !reducedMotion.matches;
  let visible = false;
  let pointerOnTimeline = false;
  let timer;

  function select(index) {
    active = (index + tabs.length) % tabs.length;
    tabs.forEach((tab, position) => {
      const selected = position === active;
      tab.setAttribute('aria-selected', String(selected));
      tab.tabIndex = selected ? 0 : -1;
      panels[position].hidden = !selected;
    });
  }

  function canRotate() {
    return playing && visible && !document.hidden && !pointerOnTimeline &&
      !timeline.contains(document.activeElement) && (!page || page.classList.contains('is-active'));
  }

  function schedule() {
    window.clearTimeout(timer);
    if (!canRotate()) return;
    timer = window.setTimeout(() => {
      if (!canRotate()) return;
      select(active + 1);
      schedule();
    }, 5500);
  }

  function updatePlayback() {
    playback.dataset.playing = String(playing);
    playbackLabel.textContent = playing ? '暂停发展历程轮播' : '播放发展历程轮播';
    schedule();
  }

  tabs.forEach((tab, index) => {
    function activate() {
      select(index);
      schedule();
    }

    tab.addEventListener('click', activate);
    tab.addEventListener('pointerenter', event => {
      if (event.pointerType === 'mouse') activate();
    });
    tab.addEventListener('keydown', event => {
      let next;
      switch (event.key) {
        case 'ArrowUp': next = index - 1; break;
        case 'ArrowDown': next = index + 1; break;
        case 'Home': next = 0; break;
        case 'End': next = tabs.length - 1; break;
        default: return;
      }
      event.preventDefault();
      select(next);
      tabs[active].focus();
      schedule();
    });
  });

  timeline.addEventListener('pointerenter', event => {
    if (event.pointerType !== 'mouse') return;
    pointerOnTimeline = true;
    schedule();
  });
  timeline.addEventListener('pointerleave', event => {
    if (event.pointerType !== 'mouse') return;
    pointerOnTimeline = false;
    schedule();
  });
  timeline.addEventListener('focusin', schedule);
  timeline.addEventListener('focusout', () => window.setTimeout(schedule, 0));
  playback.addEventListener('click', () => {
    playing = !playing;
    updatePlayback();
  });
  reducedMotion.addEventListener('change', () => {
    if (reducedMotion.matches) {
      playing = false;
      updatePlayback();
    }
  });
  document.addEventListener('visibilitychange', schedule);

  const observer = new IntersectionObserver(([entry]) => {
    visible = entry.intersectionRatio >= 0.25;
    schedule();
  }, { threshold: 0.25 });
  observer.observe(picture);
  if (page) new MutationObserver(schedule).observe(page, { attributeFilter: ['class'] });

  controls.hidden = false;
  updatePlayback();
})();
