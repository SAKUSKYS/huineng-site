/* =========================================================
   汇能智能（温州）有限公司 · 站点交互
   ========================================================= */
(function () {
  'use strict';

  /* ---------- 导航滚动态 ---------- */
  var header = document.getElementById('header');
  var toTop = document.getElementById('toTop');
  var reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');

  function scrollBehavior() {
    return reducedMotion.matches ? 'instant' : 'smooth';
  }

  function onScroll() {
    var y = window.scrollY || window.pageYOffset;
    if (header) header.classList.toggle('is-solid', y > 24);
    if (toTop) toTop.classList.toggle('is-show', y > 600);
  }
  window.addEventListener('scroll', onScroll, { passive: true });
  onScroll();

  if (toTop) {
    toTop.addEventListener('click', function () {
      window.scrollTo({ top: 0, behavior: scrollBehavior() });
    });
  }

  /* ---------- 移动端菜单 ---------- */
  var toggle = document.getElementById('navToggle');
  var links = document.getElementById('navLinks');
  function closeMenu() {
    if (!links || !toggle || !links.classList.contains('is-open')) return;
    links.classList.remove('is-open');
    toggle.classList.remove('is-open');
    toggle.setAttribute('aria-expanded', 'false');
  }
  if (toggle && links) {
    toggle.addEventListener('click', function () {
      var open = links.classList.toggle('is-open');
      toggle.classList.toggle('is-open', open);
      toggle.setAttribute('aria-expanded', open ? 'true' : 'false');
    });
    links.addEventListener('click', function (e) {
      if (e.target.closest('a')) closeMenu();
    });
    document.addEventListener('keydown', function (e) {
      if (e.key !== 'Escape' || !links.classList.contains('is-open')) return;
      closeMenu();
      toggle.focus();
    });
  }

  /* ---------- 滚动入场 ---------- */
  var reveals = Array.prototype.slice.call(document.querySelectorAll('.reveal'));
  if ('IntersectionObserver' in window && reveals.length) {
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        if (entry.isIntersecting) {
          entry.target.classList.add('is-in');
          io.unobserve(entry.target);
        }
      });
    }, { rootMargin: '0px 0px -8% 0px', threshold: 0.08 });
    reveals.forEach(function (el, i) {
      el.style.transitionDelay = (Math.min(i % 6, 5) * 60) + 'ms';
      io.observe(el);
    });
  } else {
    reveals.forEach(function (el) { el.classList.add('is-in'); });
  }

  /* ---------- 数字滚动 ---------- */
  function animateCount(el) {
    var target = parseFloat(el.getAttribute('data-count'));
    var suffix = el.getAttribute('data-suffix') || '';
    var decimals = (String(target).split('.')[1] || '').length;
    var dur = 1400;
    var t0 = null;

    function frame(t) {
      if (t0 === null) t0 = t;
      var p = Math.min((t - t0) / dur, 1);
      var eased = 1 - Math.pow(1 - p, 3);
      var val = target * eased;
      el.textContent = (decimals ? val.toFixed(decimals) : Math.round(val).toLocaleString('zh-CN')) + suffix;
      if (p < 1) requestAnimationFrame(frame);
    }
    requestAnimationFrame(frame);
  }

  var counters = Array.prototype.slice.call(document.querySelectorAll('[data-count]'));
  if (counters.length) {
    if ('IntersectionObserver' in window) {
      var io2 = new IntersectionObserver(function (entries) {
        entries.forEach(function (entry) {
          if (entry.isIntersecting) {
            animateCount(entry.target);
            io2.unobserve(entry.target);
          }
        });
      }, { threshold: 0.4 });
      counters.forEach(function (el) { io2.observe(el); });
    } else {
      counters.forEach(animateCount);
    }
  }

  /* ---------- 联系我们 ---------- */
  var form = document.getElementById('contactForm');
  if (form) {
    var submit = form.querySelector('[type="submit"]');
    var feedback = document.getElementById('formOk');
    var fields = Array.from(form.querySelectorAll('input, select, textarea'));
    var pending = false;

    if (window.HNPage.url().searchParams.get('subject') === 'software-demo') {
      form.elements.type.querySelector('[value="software-demo"]').defaultSelected = true;
      var card = form.closest('.contact__card');
      card.focus({ preventScroll: true });
      card.scrollIntoView({ behavior: 'instant' });
      onScroll();
    }

    function fieldError(field, message) {
      var hint = document.getElementById(field.id + '-error');
      if (!message) {
        if (hint) hint.remove();
        field.removeAttribute('aria-invalid');
        field.removeAttribute('aria-describedby');
        return;
      }
      if (!hint) {
        hint = document.createElement('span');
        hint.id = field.id + '-error';
        hint.className = 'field__error';
        hint.setAttribute('role', 'alert');
        field.after(hint);
      }
      hint.textContent = message;
      field.setAttribute('aria-invalid', 'true');
      field.setAttribute('aria-describedby', hint.id);
    }

    function validationError(field, value) {
      if (field.maxLength > 0 && value.length > field.maxLength) {
        return '请控制在 ' + field.maxLength + ' 个字符以内。';
      }
      if (field.name === 'name' && !value) return '请填写称呼。';
      if (field.name === 'phone') {
        if (!value) return '请填写电话或微信号。';
        if (value.length < 5) return '电话或微信号至少需要 5 个字符。';
        var wechat = /^[a-z][a-z0-9_-]*$/i.test(value);
        var phone = /^\+?([\d ()（）.-]+?)(?:\s*(?:#|x|ext\.?|转|分机)\s*\d+)?$/i.exec(value);
        if (!wechat && (!phone || phone[1].replace(/\D/g, '').length < 5)) {
          return '请检查电话号码或微信号的格式。';
        }
      }
      if (field.name === 'email' && value && (field.validity.typeMismatch || !/@[^@]+\.[^@.]+$/.test(value))) {
        return '请填写有效邮箱，例如 name@example.com。';
      }
      if (field.name === 'type' && !value) return '请选择需求类型。';
      return '';
    }

    function showFeedback(message, failed) {
      feedback.textContent = message;
      feedback.classList.toggle('is-error', failed);
      if (failed) {
        feedback.append(' 也可致电 ', document.querySelector('#contact-details a[href^="tel:"]').cloneNode(true));
      }
      feedback.focus({ preventScroll: true });
      feedback.scrollIntoView({ behavior: scrollBehavior(), block: 'center' });
    }

    function setPending(busy) {
      pending = busy;
      fields.forEach(function (field) { field.disabled = busy; });
      submit.disabled = busy;
      submit.querySelector('span').textContent = busy ? '正在提交…' : '提交需求';
    }

    form.addEventListener('input', function (e) {
      if (fields.includes(e.target)) fieldError(e.target, '');
      feedback.textContent = '';
    });

    form.addEventListener('submit', async function (e) {
      e.preventDefault();
      if (pending) return;
      feedback.textContent = '';
      var data = {};
      fields.forEach(function (field) {
        data[field.name] = field.value.trim();
        fieldError(field, validationError(field, data[field.name]));
      });
      var invalid = form.querySelector('[aria-invalid="true"]');
      if (invalid) {
        invalid.focus();
        return;
      }

      var controller = new AbortController();
      var timer = setTimeout(function () { controller.abort(); }, 15000);
      var unconfirmed = '暂时无法确认提交结果，请稍后重试。';
      setPending(true);
      try {
        var response = await fetch(form.action, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(data),
          redirect: 'error',
          signal: controller.signal
        });
        var result = await response.json();
      } catch (error) {
        showFeedback(unconfirmed, true);
        return;
      } finally {
        clearTimeout(timer);
        setPending(false);
      }

      if ((response.status === 201 || response.status === 200) && result &&
          result.ok === true && typeof result.id === 'string' && result.id.trim()) {
        form.reset();
        showFeedback('提交成功，需求编号为 ' + result.id + '。', false);
      } else if (result && typeof result.error === 'string' && result.error.trim()) {
        var field = fields.find(function (item) { return item.name === result.field; });
        if (field) {
          fieldError(field, result.error);
          field.focus();
        } else {
          showFeedback(result.error, true);
        }
      } else {
        showFeedback(unconfirmed, true);
      }
    });
    submit.disabled = false;
  }

  /* ---------- 同页导航 ---------- */
  document.addEventListener('click', function (e) {
    if (e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.defaultPrevented) return;
    var a = e.target.closest('a[href]');
    if (!a || a.hasAttribute('download') || (a.target && a.target !== '_self')) return;
    if (document.body.classList.contains('catalog-showing') && a.closest('.site-header')) return;
    var destination = window.HNPage.targetOf(a);
    var current = window.HNPage.url();
    if (destination.origin !== location.origin || destination.pathname !== current.pathname || destination.search !== current.search) return;
    var target = destination.hash && document.getElementById(decodeURIComponent(destination.hash.slice(1)));
    if (destination.hash ? !target : !a.closest('.site-header')) return;
    e.preventDefault();
    closeMenu();
    if (destination.href !== current.href) window.HNPage.push({}, destination.href);
    if (target) {
      if (target.hasAttribute('tabindex')) target.focus({ preventScroll: true });
      target.scrollIntoView({ behavior: scrollBehavior() });
    } else window.scrollTo({ top: 0, behavior: 'instant' });
  });

  /* ---------- FAQ 手风琴 ---------- */
  var faqQ = Array.prototype.slice.call(document.querySelectorAll('.faq__q'));
  faqQ.forEach(function (btn) {
    btn.addEventListener('click', function () {
      var item = btn.parentElement;
      var isOpen = item.classList.contains('is-open');
      faqQ.forEach(function (o) { o.parentElement.classList.remove('is-open'); });
      if (!isOpen) item.classList.add('is-open');
    });
  });

  /* ---------- 内页锚点高亮（滚动监听） ---------- */
  var hashLinks = Array.prototype.slice.call(document.querySelectorAll('.nav__links a:not(.nav__cta)'));
  var sections = hashLinks
    .map(function (a) {
      var h = a.getAttribute('href') || '';
      if (h.indexOf('.html') === -1) return null;
      return { link: a, href: h };
    })
    .filter(Boolean);
  if (sections.length) {
    var path = window.HNPage.url().pathname.split('/').pop() || 'index.html';
    sections.forEach(function (s) {
      var active = s.href.split('#')[0] === path;
      s.link.classList.toggle('is-active', active);
      if (active) s.link.setAttribute('aria-current', 'page');
    });
  }

})();
