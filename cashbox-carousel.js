(function (root) {
  'use strict';

  const instances = new WeakMap();

  function mount(carousel, options = {}) {
    const track = carousel.querySelector('[data-cash-carousel-track]');
    if (!track) return null;
    instances.get(carousel)?.destroy();
    const previous = carousel.querySelector('[data-cash-prev]');
    const next = carousel.querySelector('[data-cash-next]');
    const status = carousel.querySelector('[data-cash-index]');
    const ownerWindow = carousel.ownerDocument.defaultView;
    const lifetime = new AbortController();
    const events = { signal: lifetime.signal };
    const reduced = ownerWindow.matchMedia?.('(prefers-reduced-motion: reduce)');
    let index = -1, scrollTimer, resizeFrame;

    function slides() {
      return [...track.children].filter(card => card.hasAttribute('data-cash-slide') && !card.hidden);
    }

    function syncControls(cards) {
      const count = cards.length;
      carousel.dataset.cashCarouselCount = String(count);
      if (previous) {
        previous.hidden = count < 2;
        previous.disabled = index <= 0;
      }
      if (next) {
        next.hidden = count < 2;
        next.disabled = index < 0 || index >= count - 1;
      }
      if (status) {
        status.hidden = count === 1;
        const text = count ? options.formatIndex?.(index + 1, count) ?? (index + 1) + ' / ' + count : options.emptyText || '';
        if (status.textContent !== text) status.textContent = text;
      }
      for (const [position, card] of cards.entries()) {
        if (position === index) card.setAttribute('aria-current', 'true');
        else if (card.hasAttribute('aria-current')) card.removeAttribute('aria-current');
      }
    }

    function reduceMotion() {
      const attrs = carousel.ownerDocument.documentElement.dataset;
      return reduced?.matches || attrs.wfMotion === 'reduced' ||
        carousel.ownerDocument.documentElement.hasAttribute('data-wf-calm');
    }

    function align(card, smooth) {
      if (!card || !track.clientWidth) return;
      const box = track.getBoundingClientRect();
      const slide = card.getBoundingClientRect();
      const difference = slide.left + slide.width / 2 - box.left - box.width / 2;
      if (Math.abs(difference) < 1) return;
      track.scrollBy({ left: difference, behavior: smooth && !reduceMotion() ? 'smooth' : 'instant' });
    }

    function apply(position, cards, notify) {
      const prior = index;
      index = cards.length ? Math.min(Math.max(position, 0), cards.length - 1) : -1;
      syncControls(cards);
      if (notify && index >= 0 && index !== prior) options.onChange?.(index, cards[index]);
    }

    function select(position, { smooth = true, notify = true } = {}) {
      const cards = slides();
      if (!Number.isInteger(position)) return index;
      ownerWindow.clearTimeout(scrollTimer);
      apply(position, cards, notify);
      align(cards[index], smooth);
      return index;
    }

    function settle() {
      ownerWindow.clearTimeout(scrollTimer);
      const cards = slides();
      if (!track.clientWidth || !cards.length) return;
      const frame = track.getBoundingClientRect();
      const center = frame.left + frame.width / 2;
      let nearest = -1, distance = Infinity;
      for (const [position, card] of cards.entries()) {
        const bounds = card.getBoundingClientRect();
        const offset = Math.abs(bounds.left + bounds.width / 2 - center);
        if (offset < distance) { distance = offset; nearest = position; }
      }
      apply(nearest, cards, true);
    }

    const refresh = () => select(Math.max(0, index), { smooth: false, notify: false });
    const controller = {
      select, refresh,
      get index() { return index; },
      destroy() {
        lifetime.abort();
        resize?.disconnect();
        ownerWindow.clearTimeout(scrollTimer);
        ownerWindow.cancelAnimationFrame(resizeFrame);
        if (instances.get(carousel) === controller) instances.delete(carousel);
      }
    };

    track.addEventListener('scroll', () => {
      ownerWindow.clearTimeout(scrollTimer);
      scrollTimer = ownerWindow.setTimeout(settle, 140);
    }, { ...events, passive: true });
    track.addEventListener('scrollend', settle, events);
    track.addEventListener('keydown', event => {
      if (event.target !== track || event.defaultPrevented || event.metaKey || event.ctrlKey || event.altKey) return;
      const cards = slides();
      if (cards.length < 2) return;
      const rtl = ownerWindow.getComputedStyle(track).direction === 'rtl';
      const direction = rtl ? -1 : 1;
      const keys = { ArrowRight: index + direction, ArrowLeft: index - direction, Home: 0, End: cards.length - 1 };
      if (!Object.hasOwn(keys, event.key)) return;
      event.preventDefault();
      select(keys[event.key]);
    }, events);
    previous?.addEventListener('click', () => select(index - 1), events);
    next?.addEventListener('click', () => select(index + 1), events);
    const resize = typeof ownerWindow.ResizeObserver === 'function' ? new ownerWindow.ResizeObserver(() => {
      ownerWindow.cancelAnimationFrame(resizeFrame);
      resizeFrame = ownerWindow.requestAnimationFrame(refresh);
    }) : null;
    resize?.observe(track);
    select(Number.isInteger(options.index) ? options.index : 0, { smooth: false, notify: false });
    instances.set(carousel, controller);
    return controller;
  }

  const api = Object.freeze({ mount });
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.WFCashCarousel = api;
})(typeof window === 'object' ? window : globalThis);
