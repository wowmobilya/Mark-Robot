(() => {
  'use strict';
  const motion = matchMedia('(prefers-reduced-motion: reduce)');
  const enabled = () => !document.hidden && !motion.matches && document.documentElement.dataset.wfMotion !== 'reduced';
  const business = ['showroom','accounting'].includes(window.WFBusinessApp);
  // The UI has already switched state. A missing or interrupted animation must
  // never block navigation, leave an inline style behind or retain its caller.
  function play(element, frames, duration, ease) {
    const saved = {};
    for (const key of Object.keys(frames)) saved[key] = element.style[key];
    let controls, restore = false, timer, done;
    const finished = new Promise(resolve => { done = resolve; });
    function stop() {
      try { controls?.cancel?.(); } catch { /* The provider may already have disposed it. */ }
      if (restore) Object.assign(element.style,saved);
      controls = null;
    }
    function cancel() {
      if (!done) return;
      const settle = done;
      done = null;
      clearTimeout(timer);
      stop();
      settle();
    }
    function watch() {
      const end = controls?.finished;
      if (typeof end?.then !== 'function') return false;
      if (typeof controls.cancel !== 'function') { end.then(()=>{},()=>{});return false; }
      end.then(cancel,cancel);
      if (done) timer = setTimeout(cancel,duration + 180);
      return true;
    }
    const handle = {finished,cancel};
    try {
      if (typeof window.Motion?.animate === 'function') {
        restore = true;
        controls = window.Motion.animate(element,frames,{duration:duration/1000,ease});
        if (watch()) return handle;
      }
    } catch { /* Fall back to native keyframes. */ }
    stop();
    restore = false;
    try {
      const easing = Array.isArray(ease) ? 'cubic-bezier('+ease.join(',')+')' : 'ease-out';
      controls = element.animate(frames,{duration,easing});
      if (watch()) return handle;
    } catch { /* No Web Animations support. Keep the final state. */ }
    cancel();
    return handle;
  }
  const orbitAnimations = new Map();
  let entry, lastEntry = -Infinity;
  function enterPage(page) {
    if (!page) return;
    entry?.cancel();
    entry = null;
    const now = performance.now();
    const rapid = now - lastEntry < 200;
    lastEntry = now;
    page.toggleAttribute('data-wf-rapid-entry', rapid);
    const managed = enabled() && (business || typeof window.Motion?.animate === 'function') && page.id !== 'platform-page-settings';
    page.toggleAttribute('data-wf-motion-entry', managed);
    if (!managed || rapid) return;
    const handle = entry = play(page,{opacity:[.94,1]},business ? 85 : 110,'easeOut');
    handle.finished.then(() => {if (entry === handle) entry=null;});
  }

  function animateTransform(element, from, to, duration) {
    return play(element,{transform:[from,to]},duration,[.18,.72,.28,1]);
  }

  function moveDockMarker(marker, offset) {
    const previous = orbitAnimations.get(marker);
    previous?.cancel();
    if (!enabled() || !marker.animate || !Number.isFinite(offset) || Math.abs(offset) < 1) return;
    const motion = animateTransform(marker,'translateX(-50%) translateX(' + offset + 'px)','translateX(-50%)',170);
    orbitAnimations.set(marker,motion);
    const clear = () => { if (orbitAnimations.get(marker) === motion) orbitAnimations.delete(marker); };
    motion.finished.then(clear, clear);
  }

  // Connect matching artwork while its button stays in the final hit area.
  const glyphAnimations = new Map();
  function glyphBox(icon) {
    if (!enabled() || !icon?.getClientRects().length) return null;
    return icon.getBoundingClientRect();
  }
  function handoffGlyph(icon, origin) {
    if (!icon || !origin) return null;
    const previous = glyphAnimations.get(icon);
    const interrupted = previous && getComputedStyle(icon).transform;
    previous?.cancel();
    const box = glyphBox(icon);
    if (!box?.width || !box.height || !icon.animate) return null;
    const limit = value => Math.max(-4, Math.min(4, value));
    const x = limit(origin.left + origin.width / 2 - box.left - box.width / 2);
    const y = limit(origin.top + origin.height / 2 - box.top - box.height / 2);
    const base = getComputedStyle(icon).transform;
    const start = 'translate(' + x + 'px,' + y + 'px) scale(.86)' + (base === 'none' ? '' : ' ' + base);
    const animation = animateTransform(icon, interrupted || start, base, window.WFTurn?.current().timing.duration || 110);
    glyphAnimations.set(icon, animation);
    const clear = () => { if (glyphAnimations.get(icon) === animation) glyphAnimations.delete(icon); };
    animation.finished.then(clear, clear);
    return box;
  }
  // Shared, interruptible entrance. No layout work or focus delay.
  const surfaces = new Map();
  function reveal(element, direction = 0) {
    if (!element) return;
    const previous=surfaces.get(element);
    previous?.cancel();
    if (business && previous) return;
    if (!enabled() || !element.animate || !element.isConnected) return;
    const sign=document.documentElement.dir==='rtl'?-1:1;
    const from=direction?'translateX('+sign*direction*18+'px)':'translateY(10px)';
    // Login controls and the tool grid keep their touch targets stationary.
    const animation=business ? play(element,{opacity:[.9,1]},110,'easeOut')
      : animateTransform(element,from,'translate(0,0)',210);
    surfaces.set(element,animation);
    const release=()=>{if(surfaces.get(element)===animation)surfaces.delete(element);};
    animation.finished.then(release,release);
  }
  function stopInactiveMotion() {
    if (enabled()) return;
    entry?.cancel();
    entry = null;
    lastEntry = -Infinity;
    for (const active of [surfaces,orbitAnimations,glyphAnimations]) {
      for (const animation of active.values()) animation.cancel();
      active.clear();
    }
  }
  motion.addEventListener('change', stopInactiveMotion);
  document.addEventListener('visibilitychange', stopInactiveMotion);
  new MutationObserver(stopInactiveMotion).observe(document.documentElement, {attributes:true,attributeFilter:['data-wf-motion']});
  window.WFNavigationMotion = Object.freeze({play, moveDockMarker, glyphBox, handoffGlyph, enterPage, reveal});
})();
