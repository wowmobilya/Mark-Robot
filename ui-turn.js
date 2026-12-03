(() => {
  let recipe;
  function current() {
    if (!recipe) {
      const style = getComputedStyle(document.documentElement);
      recipe = {
        angle: parseFloat(style.getPropertyValue('--wf-turn-angle')) || -28,
        opacity: parseFloat(style.getPropertyValue('--wf-turn-opacity')) || .52,
        depth: style.getPropertyValue('--wf-turn-depth').trim() || '1100px',
        timing: {
          duration: parseFloat(style.getPropertyValue('--wf-turn-time')) || 110,
          easing: style.getPropertyValue('--wf-turn-ease').trim() || 'cubic-bezier(.18,.72,.28,1)'
        }
      };
    }
    return recipe;
  }
  function transform(angle) {
    return `perspective(${current().depth}) rotateX(${angle}deg)`;
  }
  function enter(panel, angle = current().angle) {
    return panel.animate?.([
      {opacity: current().opacity, transform: transform(angle)},
      {opacity: 1, transform: 'none'}
    ], current().timing) || null;
  }
  window.WFTurn = Object.freeze({current, transform, enter});
})();
