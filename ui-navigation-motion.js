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

  window.WFNavigationMotion = Object.freeze({drawerAccent, moveDockMarker});
})();
