(() => {
  'use strict';
  const source = document.currentScript.src;
  const motion = matchMedia('(prefers-reduced-motion: reduce)');
  const enabled = () => !document.hidden && !motion.matches && document.documentElement.dataset.wfMotion !== 'reduced';
  const orbitAnimations = new WeakMap();

  function drawerAccent() {
    let dispose, generation = 0;
    return face => {
      const current = ++generation;
      dispose?.();
      dispose = null;
      if (!enabled() || !face?.isConnected) return;
      import(new URL('cad-home-motion.mjs?v=438', source).href).then(({mountCadHomeMotion}) => {
        if (current === generation && enabled() && face.isConnected) dispose = mountCadHomeMotion(face);
      }).catch(() => {});
    };
  }

  function moveDockMarker(marker, offset) {
    const previous = orbitAnimations.get(marker);
    previous?.cancel();
    if (!enabled() || !marker.animate || !Number.isFinite(offset) || Math.abs(offset) < 1) return;
    const motion = marker.animate([
      {transform:'translateX(-50%) translateX(' + offset + 'px)'},
      {transform:'translateX(-50%)'}
    ], {duration:170, easing:'cubic-bezier(.18,.72,.28,1)'});
    orbitAnimations.set(marker,motion);
  }

  // Connect matching artwork while its button stays in the final hit area.
  const glyphAnimations = new Map();
  function glyphBox(icon) {
    if (!enabled() || !icon?.getClientRects().length) return null;
    return icon.getBoundingClientRect();
  }
  function handoffGlyph(icon, origin) {
    if (!icon || !origin) return null;
    glyphAnimations.get(icon)?.cancel();
    const box = glyphBox(icon);
    if (!box?.width || !box.height || !icon.animate) return null;
    const limit = value => Math.max(-4, Math.min(4, value));
    const x = limit(origin.left + origin.width / 2 - box.left - box.width / 2);
    const y = limit(origin.top + origin.height / 2 - box.top - box.height / 2);
    const animation = icon.animate([
      {translate:x + 'px ' + y + 'px', scale:'.86', opacity:.62},
      {translate:'0px 0px', scale:'1', opacity:1}
    ], window.WFTurn?.current().timing || {duration:110, easing:'ease-out'});
    glyphAnimations.set(icon, animation);
    const clear = () => { if (glyphAnimations.get(icon) === animation) glyphAnimations.delete(icon); };
    animation.finished.then(clear, clear);
    return box;
  }
  function stopReducedGlyphs() {
    if (!enabled()) for (const animation of glyphAnimations.values()) animation.cancel();
  }
  motion.addEventListener('change', stopReducedGlyphs);
  new MutationObserver(stopReducedGlyphs).observe(document.documentElement, {attributes:true,attributeFilter:['data-wf-motion']});
  window.WFNavigationMotion = Object.freeze({drawerAccent, moveDockMarker, glyphBox, handoffGlyph});
})();
