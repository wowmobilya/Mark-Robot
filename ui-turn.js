(() => {
  let recipe;
  function current() {
    if (!recipe) {
      const style = getComputedStyle(document.documentElement);
      recipe = {
        offset: parseFloat(style.getPropertyValue('--wf-turn-offset')) || 4,
        opacity: parseFloat(style.getPropertyValue('--wf-turn-opacity')) || .86,
        timing: {
          duration: parseFloat(style.getPropertyValue('--wf-turn-time')) || 110,
          easing: style.getPropertyValue('--wf-turn-ease').trim() || 'cubic-bezier(.18,.72,.28,1)'
        }
      };
    }
    return recipe;
  }
  function transform(offset, axis = 'y') {
    return axis==='x'?`translateX(${offset}px)`:`translateY(${offset}px)`;
  }
  const opening = new WeakMap();
  function enter(panel, offset, axis = 'y') {
    opening.get(panel)?.cancel?.();
    opening.delete(panel);
    const root = document.documentElement;
    if (document.hidden || root.dataset.wfMotion === 'reduced' || root.hasAttribute?.('data-wf-calm') ||
        window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return null;
    if (offset === undefined) offset = current().offset;
    const active = panel.animate?.([
      {opacity: current().opacity, transform: transform(offset,axis)},
      {opacity: 1, transform: 'none'}
    ], current().timing) || null;
    if (active) opening.set(panel, active);
    return active;
  }
  window.WFTurn = Object.freeze({current, transform, enter});
})();
