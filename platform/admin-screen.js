(() => {
  'use strict';
  // The Android launcher sets this referrer only for the official dashboard.
  // It controls display behavior only and is never an authorization signal.
  if (window.top !== window || !navigator.wakeLock ||
      !/^android-app:\/\/tr\.com\.wowfurniture\.markrobot\.admin\/?$/.test(document.referrer)) return;
  let lock, pending = false, epoch = 0;
  async function visible() {
    if (document.visibilityState !== 'visible') {
      epoch++;
      if (lock) { void lock.release().catch(() => {}); lock = null; }
      return;
    }
    if (pending || (lock && !lock.released)) return;
    pending = true;
    const requested = epoch;
    try {
      const held = await navigator.wakeLock.request('screen');
      if (document.visibilityState !== 'visible' || epoch !== requested) await held.release();
      else lock = held;
    } catch { /* Android or the browser may decline in battery saver. */ }
    finally {
      pending = false;
      if (epoch !== requested && document.visibilityState === 'visible') void visible();
    }
  }
  document.addEventListener('visibilitychange', visible);
  window.addEventListener('pageshow', visible);
  void visible();
})();
