/* One explicitly chosen attachment at a time. Never persists a handle or a payload. */
(function (root) {
  'use strict';
  if (root !== root.top || root.WOWChatPhoneFiles) return;
  const folders = new Set(['Images', 'Video', 'Audio', 'Documents']);
  const copy = {
    ar: [
      'جارٍ الحفظ…',
      'تم الحفظ في',
      'تعذّر الحفظ. تحقّق من المساحة المتاحة.',
      'تحقّق من مجلد واو شات قبل إعادة المحاولة.',
      'التنزيلات',
      'على جهازي',
    ],
    en: [
      'Saving…',
      'Saved to',
      'Could not save. Check the available space.',
      'Check the WOW CHAT folder before retrying.',
      'Downloads',
      'On My Device',
    ],
    tr: [
      'Kaydediliyor…',
      'Kayıt yeri',
      'Kaydedilemedi. Boş alanı kontrol edin.',
      'Tekrar denemeden önce WOW CHAT klasörüne bakın.',
      'İndirilenler',
      'Aygıtımda',
    ],
    fr: [
      'Enregistrement…',
      'Enregistré dans',
      'Enregistrement impossible. Vérifiez l’espace disponible.',
      'Vérifiez le dossier WOW CHAT avant de réessayer.',
      'Téléchargements',
      'Sur mon appareil',
    ],
    ru: [
      'Сохранение…',
      'Сохранено в',
      'Не удалось сохранить. Проверьте свободное место.',
      'Перед повтором проверьте папку WOW CHAT.',
      'Загрузки',
      'На устройстве',
    ],
  };
  let current = null;
  function take(id) {
    if (!current || current.id !== id || !current.ios || !current.live()) return null;
    const value = current.payload;
    current.payload = null;
    return value;
  }
  function done(id, folder) {
    if (!current || current.id !== id || !current.ios || current.payload) return;
    current.finish(folder);
  }
  function canStream() {
    return !!root.WFMarkChatApp &&
      typeof root.WowChatDownloads?.postMessage === 'function' &&
      /\bWowPartExport\/1\b/.test(root.navigator?.userAgent || '');
  }
  function save({ event, blob, source, name, dialog, host, allowed, signal }) {
    const android = root.WowChatDownloads,
      ios = !android && root.WOWChatExport;
    if (!root.WFMarkChatApp || typeof (android || ios)?.postMessage !== 'function') return false;
    if (source && !canStream()) return false;
    if (
      !event?.isTrusted ||
      current ||
      !dialog.contains(event.currentTarget) ||
      (source && (!dialog.open || !dialog.isConnected)) ||
      document.hidden ||
      !allowed() ||
      signal.aborted
    )
      return true;
    const lang = document.documentElement.lang.split('-')[0];
    const labels = Object.hasOwn(copy, lang) ? copy[lang] : copy.en;
    let status = host.querySelector('[data-wow-saved]');
    if (!status) {
      status = document.createElement('p');
      status.dataset.wowSaved = '';
      status.setAttribute('role', 'status');
      host.append(status);
    }
    const size = (source || blob)?.size;
    const stream = !!source || (canStream() && size > 1024 * 1024);
    if (!stream && size > 18 * 1024 * 1024) return false;
    if (!Number.isSafeInteger(size) || size <= 0 || (source && (blob || typeof source.read !== 'function'))) {
      status.textContent = labels[2];
      return true;
    }
    const id = Array.from(root.crypto.getRandomValues(new Uint8Array(16)), (n) =>
      n.toString(16).padStart(2, '0'),
    ).join('');
    const transfer = source ? new AbortController() : null;
    const button = event.currentTarget,
      reader = new FileReader();
    const live = () =>
      current?.id === id &&
      dialog.dataset.wowDownload === id &&
      !document.hidden &&
      !signal.aborted &&
      dialog.isConnected &&
      (!transfer || (dialog.open && !transfer.signal.aborted)) &&
      allowed();
    let sent = 0, pending = false;
    const cancel = () => finish(false, true);
    let timer = setTimeout(() => finish(null), 30000);
    function finish(folder, silent = false) {
      if (current?.id !== id) return;
      const visible = !silent && live();
      current.payload = null;
      current = null;
      clearTimeout(timer);
      signal.removeEventListener('abort', cancel);
      dialog.removeEventListener('close', cancel);
      document.removeEventListener('visibilitychange', checkVisibility);
      if (android && android.onmessage === reply) android.onmessage = null;
      if (dialog.dataset.wowDownload === id) delete dialog.dataset.wowDownload;
      if (reader.readyState === 1) reader.abort();
      button.disabled = false;
      if (stream && !folders.has(folder)) {
        try { android.postMessage(JSON.stringify({id, cancel:true})); } catch {}
      }
      transfer?.abort();
      if (!visible) {
        status.remove();
        return;
      }
      if (!folders.has(folder)) {
        status.textContent = labels[folder === null ? 3 : 2];
        return;
      }
      const path = document.createElement('bdi');
      path.dir = 'ltr';
      path.textContent = (ios ? root.WOWChatBrand?.name?.(lang) || 'WOW CHAT' : 'WOW CHAT') + ' / ' + folder;
      status.replaceChildren(labels[1] + ' ' + labels[ios ? 5 : 4] + ' / ', path);
    }
    function checkVisibility() {
      if (document.hidden) cancel();
    }
    async function reply(event) {
      if (current?.id !== id) return;
      let message;
      try {
        message = JSON.parse(event.data);
      } catch {
        return;
      }
      if (message?.id !== id) return;
      if (stream && !live()) return cancel();
      if (stream && Object.hasOwn(message,'next')) {
        const expected = Math.min(256 * 1024, size - sent);
        if (expected <= 0 || message.next !== sent || message.length !== expected || pending)
          return finish(false);
        // Reserve this slot across both the cache read and FileReader conversion.
        pending = true;
        clearTimeout(timer);
        timer = setTimeout(() => finish(null), 30000);
        status.textContent = labels[0] + ' ' + Math.floor(sent * 100 / size) + '%';
        try {
          const part = source ? await source.read(sent, expected, transfer.signal) : blob.slice(sent, sent + expected);
          if (!live()) return cancel();
          if (!(part instanceof Blob) || part.size !== expected) return finish(false);
          reader.readAsDataURL(part);
        } catch { finish(false); }
        return;
      }
      finish(message.ok === true && (!stream || sent === size) ? message.folder : false);
    }
    current = { id, live, finish, ios: !!ios, payload: null };
    dialog.dataset.wowDownload = id;
    button.disabled = true;
    status.textContent = labels[0];
    signal.addEventListener('abort', cancel, { once: true });
    if (transfer) dialog.addEventListener('close', cancel, { once: true });
    document.addEventListener('visibilitychange', checkVisibility);
    reader.onerror = () => finish(false);
    reader.onload = () => {
      if (!live()) {
        cancel();
        return;
      }
      try {
        const bytes = String(reader.result).split(',')[1];
        if (stream) {
          const offset = sent;
          sent += Math.min(256 * 1024, size - offset);
          pending = false;
          android.postMessage(JSON.stringify({ id, offset, bytes }));
          return;
        }
        const payload = { name, type: blob.type || 'application/octet-stream', bytes };
        if (android) {
          android.onmessage = reply;
          android.postMessage(JSON.stringify({ id, ...payload }));
        } else {
          current.payload = payload;
          ios.postMessage(id);
        }
      } catch {
        finish(false);
      }
    };
    try {
      if (stream) {
        android.onmessage = reply;
        android.postMessage(JSON.stringify({id, name, type:(source || blob).type || 'application/octet-stream', size, stream:true}));
      } else reader.readAsDataURL(blob);
    } catch {
      finish(false);
    }
    return true;
  }
  root.WOWChatPhoneFiles = Object.freeze({ save, canStream });
  root.WOWChatTakeExport = take;
  root.WOWChatExportDone = done;
})(globalThis);
