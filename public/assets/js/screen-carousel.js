/* 首页与一屏总览共用轮播，各自维护播放状态。 */
document.querySelectorAll('[data-screen-carousel]').forEach(function (carousel) {
  'use strict';

  var viewport = carousel.querySelector('.hero__screen');
  var controls = carousel.querySelector('.screen__controls');
  var tabs = Array.from(carousel.querySelectorAll('[role="tab"]'));
  var panels = Array.from(carousel.querySelectorAll('[role="tabpanel"]'));
  var playback = carousel.querySelector('[data-screen-playback]');
  if (tabs.length < 2 || tabs.length !== panels.length || !playback) return;

  var motion = window.matchMedia('(prefers-reduced-motion: reduce)');
  var active = 0;
  var playing = !motion.matches;
  var hovered = false;
  var visible = !('IntersectionObserver' in window);
  var timer = 0;
  var touch = null;
  var swiped = false;
  viewport.addEventListener('click', function (event) {
    if (event.detail && swiped) event.preventDefault();
    swiped = false;
  });

  function setSlide(index) {
    active = (index + panels.length) % panels.length;
    tabs.forEach(function (tab, position) {
      var selected = position === active;
      tab.setAttribute('aria-selected', String(selected));
      tab.tabIndex = selected ? 0 : -1;
      panels[position].classList.toggle('is-active', selected);
      panels[position].setAttribute('aria-hidden', String(!selected));
    });
  }

  function canPlay() {
    return playing && visible && !carousel.hasAttribute('data-scroll-hold') && !hovered && !document.hidden && carousel.isConnected &&
      !carousel.closest('[hidden]') && !document.querySelector('.hn-viewer[open]') &&
      !carousel.contains(document.activeElement) &&
      !carousel.closest('.page:not(.is-active)');
  }

  function schedule() {
    window.clearTimeout(timer);
    if (!canPlay()) return;
    timer = window.setTimeout(function () {
      if (!canPlay()) return;
      setSlide(active + 1);
      schedule();
    }, 6000);
  }

  function updatePlayback() {
    var label = playing ? '暂停自动轮播' : '播放大屏轮播';
    playback.dataset.playing = String(playing);
    playback.setAttribute('aria-label', label);
    playback.title = label;
    schedule();
  }

  tabs.forEach(function (tab, index) {
    tab.addEventListener('click', function () {
      setSlide(index);
      schedule();
    });
    tab.addEventListener('keydown', function (event) {
      var next = index;
      switch (event.key) {
        case 'ArrowLeft': next -= 1; break;
        case 'ArrowRight': next += 1; break;
        case 'Home': next = 0; break;
        case 'End': next = tabs.length - 1; break;
        default: return;
      }
      event.preventDefault();
      setSlide(next);
      tabs[active].focus();
    });
  });

  playback.addEventListener('click', function () {
    playing = !playing;
    updatePlayback();
  });

  carousel.addEventListener('pointerenter', function (event) {
    if (event.pointerType !== 'mouse') return;
    hovered = true;
    schedule();
  });
  carousel.addEventListener('pointerleave', function (event) {
    if (event.pointerType !== 'mouse') return;
    hovered = false;
    schedule();
  });
  carousel.addEventListener('hn-scroll-hold', schedule);
  carousel.addEventListener('focusin', schedule);
  carousel.addEventListener('focusout', function (event) {
    if (!carousel.contains(event.relatedTarget)) window.setTimeout(schedule, 0);
  });
  document.addEventListener('visibilitychange', schedule);
  document.addEventListener('close', schedule, true);
  motion.addEventListener('change', function () {
    if (motion.matches) {
      playing = false;
      updatePlayback();
    }
  });

  viewport.addEventListener('pointerdown', function (event) {
    swiped = false;
    if (event.pointerType !== 'touch' && event.pointerType !== 'pen') return;
    touch = { id: event.pointerId, x: event.clientX, y: event.clientY };
  });
  // 横滑由轮播处理，阻止浏览器的惯性滚动吞掉紧接着的放大点击。
  viewport.addEventListener('touchmove', function (event) {
    if (!touch || !event.cancelable || event.touches.length !== 1) return;
    var point = event.touches[0];
    if (Math.abs(point.clientX - touch.x) > Math.abs(point.clientY - touch.y) * 1.25) event.preventDefault();
  }, { passive: false });
  viewport.addEventListener('pointercancel', function () { touch = null; });
  viewport.addEventListener('pointerup', function (event) {
    if (!touch || touch.id !== event.pointerId) return;
    var dx = event.clientX - touch.x;
    var dy = event.clientY - touch.y;
    touch = null;
    if (Math.abs(dx) < 45 || Math.abs(dx) < Math.abs(dy) * 1.25) return;
    swiped = true;
    setSlide(active + (dx < 0 ? 1 : -1));
    schedule();
  });

  if ('IntersectionObserver' in window) {
    var observer = new IntersectionObserver(function (entries) {
      visible = entries[0].intersectionRatio >= 0.1;
      schedule();
    }, { threshold: 0.1 });
    observer.observe(viewport);
  }

  controls.hidden = false;
  updatePlayback();
});
