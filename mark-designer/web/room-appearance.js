(() => {
  const root = document.documentElement;
  const select = document.getElementById('room-appearance');
  const storageKey = 'mark.room.appearance';
  function apply(value) {
    select.value = ['light', 'dark', 'system'].includes(value) ? value : 'light';
    if (select.value === 'system') delete root.dataset.theme;
    else root.dataset.theme = select.value;
  }
  let saved;
  try { saved = localStorage.getItem(storageKey); } catch {}
  apply(saved);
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
