// Load the player and its WASM only after the home face comes into view.
const runtime = './vendor/cad-motion-0.12.2/dotlottie-wc.js';
const wasm = new URL('./vendor/cad-motion-0.12.2/dotlottie-player.wasm', import.meta.url).href;

function ring(accent) {
  const color = accent.match(/[\d.]+/g)?.slice(0,3).map(value => Number(value) / 255);
  const key = (t, s) => ({ t, s, i: { x: [.4], y: [1] }, o: { x: [.2], y: [0] } });
  const fixed = k => ({ a: 0, k });
  return JSON.stringify({
    v: '5.12.2', fr: 30, ip: 0, op: 13, w: 96, h: 96, layers: [{
      ty: 4, ind: 1, ip: 0, op: 13, st: 0, sr: 1,
      ks: { p: fixed([48,48]), a: fixed([0,0]), r: fixed(0),
        o: { a: 1, k: [key(0,[0]), key(3,[68]), key(12,[0])] },
        s: { a: 1, k: [key(0,[81,81]), key(12,[100,100])] } },
      shapes: [{ ty: 'el', p: fixed([0,0]), s: fixed([91,91]), d: 1 },
        { ty: 'st', c: fixed(color?.length === 3 ? [...color,1] : [.19,.5,.47,1]), o: fixed(100), w: fixed(2), lc: 2, lj: 2 }]
    }]
  });
}

export function mountCadHomeMotion(face) {
  if (!face?.parentElement || !window.IntersectionObserver) return () => {};
  const preference = matchMedia('(prefers-reduced-motion: reduce)');
  let active = true, inView = false, started = false, host, timer;
  function allowed() {
    return active && inView && face.isConnected && !document.hidden && !preference.matches &&
      document.documentElement.dataset.wfMotion !== 'reduced' && face.getClientRects().length &&
      getComputedStyle(face).visibility === 'visible';
  }
  function dispose() {
    active = false;
    clearTimeout(timer);
    view.disconnect();
    changes.disconnect();
    preference.removeEventListener('change', refresh);
    document.removeEventListener('visibilitychange', refresh);
    host?.remove();
    face.parentElement?.classList.remove('cad-home-motion-anchor');
  }
  async function refresh() {
    if (!allowed()) { if (started) dispose(); return; }
    if (started) return;
    started = true;
    try {
      const { setWasmUrl } = await import(runtime);
      if (!allowed()) { dispose(); return; }
      setWasmUrl(wasm);
      const anchor = face.parentElement;
      anchor.classList.add('cad-home-motion-anchor');
      host = document.createElement('dotlottie-wc');
      host.className = 'cad-home-ring';
      host.setAttribute('aria-hidden','true');
      host.autoplay = true;
      host.loop = false;
      host.renderConfig = { devicePixelRatio: Math.min(devicePixelRatio || 1,2) };
      host.style.left = (face.offsetLeft + face.offsetWidth / 2) + 'px';
      host.style.top = (face.offsetTop + face.offsetHeight / 2) + 'px';
      host.style.width = Math.max(face.offsetWidth,face.offsetHeight) * 1.16 + 'px';
      host.data = ring(getComputedStyle(anchor.querySelector('.cad-welcome-title svg') || face).color);
      anchor.append(host);
      await host.updateComplete;
      if (!active) return;
      host.dotLottie?.addEventListener('complete',dispose);
      host.dotLottie?.addEventListener('loadError',dispose);
      timer = setTimeout(dispose,6000);
    } catch { dispose(); }
  }
  const view = new IntersectionObserver(entries => {
    inView = entries.some(entry => entry.isIntersecting);
    refresh();
  });
  const changes = new MutationObserver(refresh);
  for (let node = face.parentElement; node; node = node.parentElement) {
    changes.observe(node,{ attributes: true, attributeFilter: ['class','hidden','inert','data-cad-tools-open','data-wf-motion'] });
  }
  view.observe(face);
  preference.addEventListener('change',refresh);
  document.addEventListener('visibilitychange',refresh);
  return dispose;
}
