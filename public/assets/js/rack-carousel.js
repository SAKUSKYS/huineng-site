(() => {
  'use strict';

  const models = ['2U · HN-GK6800', '4U · HN-GK9800'];
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');

  // A detail page is replaced in place when visitors follow a related product.
  // Keep each gallery's timer and observers tied to its actual lifetime.
  class RackGallery extends HTMLElement {
    static create(original, decorative = false) {
      const gallery = document.createElement('hn-rack-gallery');
      gallery.classList.toggle('rack-inline', decorative);
      if (original.classList.contains('pdetail__image')) gallery.classList.add('pdetail__image');
      original.classList.remove('pdetail__image', 'rack-photo', 'catalog-detail__image');
      const compact = new Image(1536, 1024);
      compact.alt = decorative ? '' : 'HN-GK6800 机架工控一体机正面外观';
      compact.loading = original.loading;
      compact.src = 'assets/img/catalog/hn-gk6800.webp';
      const stage = document.createElement('div');
      stage.className = 'rack-stage';
      gallery.slides = [compact, original];
      stage.append(...gallery.slides);
      gallery.append(stage);
      if (!decorative) gallery.createControls();
      gallery.show(0);
      return gallery;
    }

    createControls() {
      this.setAttribute('role', 'group');
      this.setAttribute('aria-label', '机架工控一体机型号');
      const bar = document.createElement('div');
      bar.className = 'rack-controls';
      this.buttons = models.map((model, i) => {
        const button = document.createElement('button');
        button.type = 'button';
        button.textContent = model;
        button.onclick = () => this.show(i);
        bar.append(button);
        return button;
      });
      const toggle = document.createElement('button');
      toggle.type = 'button';
      toggle.className = 'rack-toggle';
      toggle.onclick = () => {
        this.playing = !this.playing;
        if (this.playing) this.hovered = false;
        this.schedule();
      };
      this.toggle = toggle;
      bar.append(toggle);
      this.append(bar);
      this.onpointerenter = e => {
        if (e.pointerType !== 'mouse') return;
        this.hovered = true;
        this.schedule();
      };
      this.onpointerleave = () => { this.hovered = false; this.schedule(); };
      this.onkeydown = event => {
        if (!['ArrowLeft', 'ArrowRight'].includes(event.key)) return;
        event.preventDefault();
        this.show(1 - this.current);
        this.buttons[this.current].focus();
      };
      let start;
      this.ontouchstart = e => { start = e.touches.length === 1 ? e.touches[0] : null; };
      this.ontouchend = e => {
        if (!start) return;
        const dx = e.changedTouches[0].clientX - start.clientX;
        const dy = e.changedTouches[0].clientY - start.clientY;
        if (Math.abs(dx) > Math.max(40, Math.abs(dy))) this.show(1 - this.current);
        start = null;
      };
    }

    show(index) {
      this.current = index;
      this.slides.forEach((image, i) => {
        image.setAttribute('aria-hidden', String(i !== index));
        this.buttons?.[i].setAttribute('aria-pressed', String(i === index));
      });
      if (this.isConnected) this.schedule();
    }

    schedule = () => {
      clearTimeout(this.timer);
      if (this.toggle) {
        const label = this.playing ? '暂停机型轮播' : '播放机型轮播';
        this.toggle.setAttribute('aria-label', label);
        this.toggle.title = label;
        this.toggle.classList.toggle('is-playing', this.playing);
      }
      if (this.isConnected && this.playing && this.visible && !document.hidden && !this.hovered) {
        this.timer = setTimeout(() => this.show(1 - this.current), 4500);
      }
    };

    motionChanged = () => {
      this.playing = !reducedMotion.matches;
      this.schedule();
    };

    connectedCallback() {
      this.motionChanged();
      this.observer = new IntersectionObserver(entries => {
        const entry = entries[entries.length - 1];
        this.visible = entry.isIntersecting;
        this.schedule();
      });
      this.observer.observe(this);
      reducedMotion.addEventListener('change', this.motionChanged);
      document.addEventListener('visibilitychange', this.schedule);
    }

    disconnectedCallback() {
      clearTimeout(this.timer);
      this.visible = this.hovered = false;
      this.observer.disconnect();
      reducedMotion.removeEventListener('change', this.motionChanged);
      document.removeEventListener('visibilitychange', this.schedule);
    }
  }

  customElements.define('hn-rack-gallery', RackGallery);
  window.HNRackGallery = RackGallery;
  document.querySelectorAll('img[data-rack-carousel]').forEach(image => {
    const parent = image.parentElement;
    const next = image.nextSibling;
    const decorative = image.dataset.rackCarousel === 'inline';
    parent.insertBefore(RackGallery.create(image, decorative), next);
  });
})();
