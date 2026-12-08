(() => {
  'use strict';
  const motion = matchMedia('(prefers-reduced-motion: reduce)');
  const enabled = () => !document.hidden && !motion.matches && document.documentElement.dataset.wfMotion !== 'reduced';
  const orbitAnimations = new Map();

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
  function stopInactiveMotion() {
    if (enabled()) return;
    for (const animation of orbitAnimations.values()) animation.cancel();
    for (const animation of glyphAnimations.values()) animation.cancel();
  }
  motion.addEventListener('change', stopInactiveMotion);
  document.addEventListener('visibilitychange', stopInactiveMotion);
  new MutationObserver(stopInactiveMotion).observe(document.documentElement, {attributes:true,attributeFilter:['data-wf-motion']});
  window.WFNavigationMotion = Object.freeze({moveDockMarker, glyphBox, handoffGlyph});
})();
