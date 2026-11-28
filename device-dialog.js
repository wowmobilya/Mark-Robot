/* Shared device tools stay inside the active sign-in surface. */
(() => {
  'use strict';
  const paths = {
    iphone: 'M9 5h6 M11 19h2 M8 2.5h8a2 2 0 0 1 2 2v15a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2v-15a2 2 0 0 1 2-2Z',
    ipad: 'M5 2.5h14a1.5 1.5 0 0 1 1.5 1.5v16a1.5 1.5 0 0 1-1.5 1.5H5A1.5 1.5 0 0 1 3.5 20V4A1.5 1.5 0 0 1 5 2.5Z M10 18.5h4',
    android: 'M8 8.2 6.4 5.8 M16 8.2l1.6-2.4 M4 15a8 8 0 0 1 16 0v1H4Z M8.5 12.5h.01 M15.5 12.5h.01 M5.5 19h13',
    desktop: 'M3 4h18v13H3Z M12 17v4 M8.5 21h7',
    share: 'M12 15V3m-4 4 4-4 4 4 M7 10H4v11h16V10h-3',
    add: 'M5 3h14a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2Z M12 8v8 M8 12h8',
    check: 'm4.5 12.5 5 5 10-11',
    menu: 'M5 6h14 M5 12h14 M5 18h14',
    install: 'M12 3v12m-4-4 4 4 4-4 M4 16v5h16v-5',
    close: 'm6 6 12 12 M18 6 6 18',
    settings: 'M4 6h7m5 0h4M4 12h2m5 0h9M4 18h10m5 0h1M11 3v6m-5 0v6m8 0v6',
    camera: 'M3 7h4l2-3h6l2 3h4v13H3Z M15.5 13a3.5 3.5 0 1 1-7 0 3.5 3.5 0 0 1 7 0Z',
    microphone: 'M9 5a3 3 0 0 1 6 0v6a3 3 0 0 1-6 0Z M5 11a7 7 0 0 0 14 0 M12 18v3 M8.5 21h7',
    bell: 'M5 16h14l-2-3V9a5 5 0 0 0-10 0v4Z M10 20h4',
    files: 'M3 6h7l2 2h9v12H3Z',
    location: 'M19 10c0 5-7 11-7 11S5 15 5 10a7 7 0 1 1 14 0Z M14 10a2 2 0 1 1-4 0 2 2 0 0 1 4 0Z'
  };
  function element(tag, className, text) {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text !== undefined) node.textContent = text;
    return node;
  }
  function icon(key) {
    const ns = 'http://www.w3.org/2000/svg', svg = document.createElementNS(ns, 'svg');
    for (const [k,v] of Object.entries({viewBox:'0 0 24 24',fill:'none',stroke:'currentColor','stroke-width':'1.7','stroke-linecap':'round','stroke-linejoin':'round','aria-hidden':'true',focusable:'false'})) svg.setAttribute(k,v);
    const path = document.createElementNS(ns, 'path');
    path.setAttribute('d', paths[key]);
    svg.append(path);
    return svg;
  }
  function language(value) {
    const tag = (value || document.documentElement.lang || 'ar').toLowerCase().split('-')[0];
    return ['ar','en','tr','fr','ru'].includes(tag) ? tag : 'en';
  }
  function device(nav) {
    const ua = nav.userAgent || '', platform = nav.userAgentData?.platform || nav.platform || '';
    if (/Android/i.test(ua + ' ' + platform)) return 'android';
    if (/iPad/i.test(ua) || (/Mac/i.test(ua + ' ' + platform) && nav.maxTouchPoints > 1 && !/iPhone|iPod/i.test(ua))) return 'ipad';
    if (/iPhone|iPod/i.test(ua)) return 'iphone';
    return 'desktop';
  }
  function dialog(trigger, id, lang, closeLabel, onClose) {
    const node = element('dialog', 'wf-device-dialog');
    node.id = id;
    node.lang = lang;
    node.dir = lang === 'ar' ? 'rtl' : 'ltr';
    node.setAttribute('aria-modal', 'true');
    node.setAttribute('aria-labelledby', id + 'Title');
    const panel = element('div', 'wf-device-panel');
    const close = element('button', 'wf-device-close');
    close.type = 'button';
    close.setAttribute('aria-label', closeLabel);
    close.append(icon('close'));
    const title = element('h2', 'wf-device-title');
    title.id = id + 'Title';
    title.tabIndex = -1;
    let active = true;
    function dismiss() {
      if (!active) return;
      active = false;
      if (node.open && typeof node.close === 'function') node.close();
      node.remove();
      onClose?.();
      if (trigger?.isConnected && !trigger.hidden) trigger.focus({preventScroll:true});
    }
    close.addEventListener('click', dismiss);
    node.addEventListener('cancel', event => { event.preventDefault(); dismiss(); });
    node.addEventListener('close', dismiss);
    node.addEventListener('click', event => {
      if (event.target !== node) return;
      const box = node.getBoundingClientRect();
      if (event.clientX < box.left || event.clientX >= box.right || event.clientY < box.top || event.clientY >= box.bottom) dismiss();
    });
    node.addEventListener('keydown', event => {
      if (event.target.closest?.('dialog[open]') !== node) return;
      if (event.key === 'Escape') { event.preventDefault(); event.stopPropagation(); dismiss(); }
      if (event.key !== 'Tab') return;
      const controls = [...panel.querySelectorAll('button,input,textarea,select,a[href],[tabindex]')]
        .filter(item => item.tabIndex >= 0 && !item.matches(':disabled') && !item.closest('[inert],[hidden]') && item.getClientRects().length);
      const first = controls[0], last = controls.at(-1);
      if (event.shiftKey && [first,title].includes(document.activeElement)) { event.preventDefault(); last?.focus(); }
      if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first?.focus(); }
    });
    panel.append(close, title);
    node.append(panel);
    (trigger?.closest('#wfAccountLock,dialog[open]') || document.body).append(node);
    if (typeof node.showModal === 'function') node.showModal();
    else node.setAttribute('open', '');
    title.focus({preventScroll:true});
    return {node, panel, title, close, dismiss};
  }
  window.WFDeviceUI = Object.freeze({element, icon, language, device, dialog});
})();
