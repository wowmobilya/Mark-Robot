(() => {
  const root = document.documentElement;
  const select = document.getElementById('room-appearance');
  const storageKey = 'mark.room.appearance';
  let hostTheme;
  try {
    if (window.parent !== window && window.parent.location.origin === location.origin) hostTheme = window.parent.document.documentElement;
  } catch {}
  function apply(value) {
    select.value = ['light', 'dark', 'system'].includes(value) ? value : 'light';
    if (select.value === 'system') delete root.dataset.theme;
    else root.dataset.theme = select.value;
  }
  let saved;
  try { saved = localStorage.getItem(storageKey) || localStorage.getItem('wf_theme'); } catch {}
  const syncHostTheme = () => apply(hostTheme.dataset.theme === 'dark' ? 'dark' : 'light');
  if (hostTheme) {
    syncHostTheme();
    const observer = new MutationObserver(syncHostTheme);
    observer.observe(hostTheme, {attributes:true, attributeFilter:['data-theme']});
    window.addEventListener('pagehide', event => { if (!event.persisted) observer.disconnect(); });
  } else {
    apply(saved);
  }
  select.addEventListener('change', () => {
    apply(select.value);
    try { localStorage.setItem(storageKey, select.value); } catch {}
  });

  const share = document.getElementById('room-header-share');
  const panel = document.getElementById('room-share-panel');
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
