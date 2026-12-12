(() => {
  'use strict';
  const motion = matchMedia('(prefers-reduced-motion: reduce)');
  const enabled = () => !document.hidden && !motion.matches && document.documentElement.dataset.wfMotion !== 'reduced';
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
    const managed = enabled() && !!window.Motion?.animate && page.id !== 'platform-page-settings';
    page.toggleAttribute('data-wf-motion-entry', managed);
    if (!managed || rapid) return;
    const original = page.style.opacity;
    const animation = window.Motion.animate(page, {opacity:[.94,1]}, {duration:.11,ease:'easeOut'});
    const handle = {cancel(){animation.cancel();page.style.opacity=original;}};
    entry = handle;
    animation.finished.then(() => {
      if (entry === handle) {page.style.opacity=original;entry=null;}
    }, () => {});
  }

  function animateTransform(element, from, to, duration) {
    if (!window.Motion?.animate) return element.animate([{transform:from},{transform:to}],
      {duration,easing:'cubic-bezier(.18,.72,.28,1)'});
    const original = element.style.transform;
    const animation = window.Motion.animate(element, {transform:[from,to]},
      {duration:duration/1000,ease:[.18,.72,.28,1]});
    let active = true;
    function release() {
      if (!active) return;
      active = false;
      element.style.transform = original;
    }
    return {finished:animation.finished.then(release,release),cancel(){animation.cancel();release();}};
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
    surfaces.get(element)?.cancel();
    if (!enabled() || !element.animate || !element.isConnected) return;
    const sign=document.documentElement.dir==='rtl'?-1:1;
    const from=direction?'translateX('+sign*direction*18+'px)':'translateY(10px)';
    const animation=animateTransform(element,from,'translate(0,0)',210);
    surfaces.set(element,animation);
    const release=()=>{if(surfaces.get(element)===animation)surfaces.delete(element);};
    animation.finished.then(release,release);
  }
  function stopInactiveMotion() {
    if (enabled()) return;
    entry?.cancel();
    entry = null;
    lastEntry = -Infinity;
    for (const animation of surfaces.values()) animation.cancel();
    for (const animation of orbitAnimations.values()) animation.cancel();
    for (const animation of glyphAnimations.values()) animation.cancel();
  }
  motion.addEventListener('change', stopInactiveMotion);
  document.addEventListener('visibilitychange', stopInactiveMotion);
  new MutationObserver(stopInactiveMotion).observe(document.documentElement, {attributes:true,attributeFilter:['data-wf-motion']});
  window.WFNavigationMotion = Object.freeze({moveDockMarker, glyphBox, handoffGlyph, enterPage, reveal});
})();
