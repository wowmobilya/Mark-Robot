(() => {
  const root = document.documentElement;
  let hostTheme;
  try {
    if (window.parent !== window && window.parent.location.origin === location.origin) hostTheme = window.parent.document.documentElement;
  } catch {}
  function apply(value) {
    if (value === 'light' || value === 'dark') root.dataset.theme = value;
    else delete root.dataset.theme;
  }
  const syncHostTheme = () => apply(hostTheme.dataset.theme);
  if (hostTheme) {
    syncHostTheme();
    const observer = new MutationObserver(syncHostTheme);
    observer.observe(hostTheme, {attributes:true, attributeFilter:['data-theme']});
    window.addEventListener('pagehide', event => { if (!event.persisted) observer.disconnect(); });
  } else {
    function syncSavedTheme() {
      let saved;
      try { saved = localStorage.getItem('wf_theme') || localStorage.getItem('wow.platform.theme'); } catch {}
      apply(saved);
    }
    syncSavedTheme();
    window.addEventListener('storage', event => {
      if (event.key === null || ['wf_theme','wow.platform.theme'].includes(event.key)) syncSavedTheme();
    });
  }

  const share = document.getElementById('room-header-share');
  const panel = document.getElementById('room-share-panel');
  if (!share || !panel) return;
  // The viewer resolves guest permissions and checks the model before exposing its tools.
  function syncShare() {
    share.hidden = panel.hidden || !document.getElementById('room-share-link').value;
    share.setAttribute('aria-expanded', String(panel.open));
  }
  document.addEventListener('DOMContentLoaded', syncShare);
  panel.addEventListener('toggle', syncShare);
  share.addEventListener('click', () => {
    if (share.hidden || panel.hidden) return;
    panel.open = true;
    panel.querySelector('summary').focus();
    panel.scrollIntoView({ block: 'center' });
  });
})();
