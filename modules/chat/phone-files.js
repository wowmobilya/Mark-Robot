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
  function save({ event, blob, name, dialog, host, allowed, signal }) {
    const android = root.WowChatDownloads,
      ios = !android && root.WOWChatExport;
    if (!root.WFMarkChatApp || typeof (android || ios)?.postMessage !== 'function') return false;
    if (
      !event?.isTrusted ||
      current ||
      !dialog.contains(event.currentTarget) ||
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
    if (!blob?.size || blob.size > 18 * 1024 * 1024) {
      status.textContent = labels[2];
      return true;
    }
    const id = Array.from(root.crypto.getRandomValues(new Uint8Array(16)), (n) =>
      n.toString(16).padStart(2, '0'),
    ).join('');
    const button = event.currentTarget,
      reader = new FileReader();
    const live = () =>
      current?.id === id &&
      dialog.dataset.wowDownload === id &&
      !document.hidden &&
      !signal.aborted &&
      dialog.isConnected &&
      allowed();
    const cancel = () => finish(false, true);
    const timer = setTimeout(() => finish(null), 30000);
    function finish(folder, silent = false) {
      if (current?.id !== id) return;
      const visible = !silent && live();
      current.payload = null;
      current = null;
      clearTimeout(timer);
      signal.removeEventListener('abort', cancel);
      document.removeEventListener('visibilitychange', checkVisibility);
      if (android && android.onmessage === reply) android.onmessage = null;
      delete dialog.dataset.wowDownload;
      if (reader.readyState === 1) reader.abort();
      button.disabled = false;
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
    function reply(event) {
      let message;
      try {
        message = JSON.parse(event.data);
      } catch {
        return;
      }
      if (message?.id === id) finish(message.ok === true ? message.folder : false);
    }
    current = { id, live, finish, ios: !!ios, payload: null };
    dialog.dataset.wowDownload = id;
    button.disabled = true;
    status.textContent = labels[0];
    signal.addEventListener('abort', cancel, { once: true });
    document.addEventListener('visibilitychange', checkVisibility);
    reader.onerror = () => finish(false);
    reader.onload = () => {
      if (!live()) {
        cancel();
        return;
      }
      try {
        const bytes = String(reader.result).split(',')[1];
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
      reader.readAsDataURL(blob);
    } catch {
      finish(false);
    }
    return true;
  }
  root.WOWChatPhoneFiles = Object.freeze({ save });
  root.WOWChatTakeExport = take;
  root.WOWChatExportDone = done;
})(globalThis);
