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
  function enter(panel, offset = current().offset, axis = 'y') {
    return panel.animate?.([
      {opacity: current().opacity, transform: transform(offset,axis)},
      {opacity: 1, transform: 'none'}
    ], current().timing) || null;
  }
  window.WFTurn = Object.freeze({current, transform, enter});
})();
