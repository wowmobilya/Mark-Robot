(function (window) {
  "use strict";

  const text = {
    ar: {local:"محفوظة على الجهاز",queued:"بانتظار المزامنة",sending:"جارٍ الإرسال",synced:"تمّت المزامنة",review:"تحتاج مراجعة"},
    en: {local:"Saved on device",queued:"Awaiting sync",sending:"Sending",synced:"Synced",review:"Needs review"},
    tr: {local:"Cihaza kaydedildi",queued:"Eşitleme bekleniyor",sending:"Gönderiliyor",synced:"Eşitlendi",review:"İnceleme gerekli"},
    fr: {local:"Enregistrée sur l’appareil",queued:"En attente de synchronisation",sending:"Transmission",synced:"Synchronisée",review:"À vérifier"},
    ru: {local:"Сохранено на устройстве",queued:"Ожидает синхронизации",sending:"Отправляется",synced:"Синхронизировано",review:"Требует проверки"}
  };
  const badgeClass = "wf-invoice-sync";
  const chunkSize = 160;

  function mount({pageId, listId, selector, rowSelector, store, idAttr, idKindAttr}) {
    const root = document.documentElement;
    const page = document.getElementById(pageId);
    const list = document.getElementById(listId);
    if (!page || !list) return;

    let frame = 0, epoch = 0;

    function canView() {
      const access = window.WFAccountAccess;
      return root.dataset.wfAccountState === "ready" && page.classList.contains("active") &&
        access?.can?.(store + ".view") === true && !access.isRevalidating?.();
    }

    function clear() {
      list.querySelectorAll("." + badgeClass).forEach(badge => badge.remove());
    }

    function render(card, state, lang) {
      const row = card.querySelector(rowSelector);
      if (!row) return;
      const label = text[lang]?.[state] || text.en[state];
      let badge = row.querySelector("." + badgeClass);
      if (!label) {
        badge?.remove();
        return;
      }
      if (!badge) {
        badge = document.createElement("span");
        badge.className = badgeClass;
        badge.dir = "auto";
        badge.dataset.syncState = state;
        badge.textContent = label;
        row.append(badge);
        return;
      }
      if (badge.dataset.syncState !== state) badge.dataset.syncState = state;
      if (badge.textContent !== label) badge.textContent = label;
    }

    function idFor(card) {
      const id = card.getAttribute(idAttr);
      return card.getAttribute(idKindAttr) === "number" ? Number(id) : id;
    }

    async function update(generation) {
      if (!canView()) {
        clear();
        return;
      }
      const engine = window.WFCloudSyncEngine;
      if (typeof engine?.recordStatuses !== "function") return;
      const lang = root.lang;
      const cards = Array.from(list.querySelectorAll(selector));
      try {
        for (let offset = 0; offset < cards.length; offset += chunkSize) {
          const group = cards.slice(offset, offset + chunkSize).map(card => [card, idFor(card)]);
          const states = await engine.recordStatuses(store, group.map(([,id]) => id));
          if (generation !== epoch || !canView() || lang !== root.lang) return;
          for (const [card,id] of group) {
            if (list.contains(card) && idFor(card) === id) render(card, states.get(id), lang);
          }
        }
      } catch {
        // No trustworthy receipt: never promote an unverified record to synced.
        if (generation === epoch) clear();
      }
    }

    function schedule() {
      const generation = ++epoch;
      if (frame) window.cancelAnimationFrame(frame);
      frame = 0;
      if (!canView()) {
        clear();
        return;
      }
      frame = window.requestAnimationFrame(() => {
        frame = 0;
        void update(generation);
      });
    }

    // Cards are direct list children in accounting. Ignore mutations inside a
    // card so painting a badge or toggling details cannot loop a database read.
    new MutationObserver(schedule).observe(list, {childList:true});
    new MutationObserver(schedule).observe(page, {attributes:true, attributeFilter:["class"]});
    new MutationObserver(schedule).observe(root, {
      attributes:true, attributeFilter:["lang", "data-wf-account-state"]
    });
    for (const event of ["wf-cloud-sync-change", "wf-cloud-record-status-change"]) {
      window.addEventListener(event, schedule);
    }
    for (const event of ["wf-account-access-change", "wf-cloud-session-change"]) {
      window.addEventListener(event, () => {
        clear();
        schedule();
      });
    }
    window.addEventListener("pagehide", () => {
      epoch++;
      if (frame) window.cancelAnimationFrame(frame);
      frame = 0;
      clear();
    });
    window.addEventListener("pageshow", schedule);
    schedule();
  }

  function init() {
    if (window.WFBusinessApp !== "accounting") return;
    mount({
      pageId:"page-invoices", listId:"invListContainer", selector:".inv-card[data-invoice-id]",
      rowSelector:".inv-card-badges", store:"invoices",
      idAttr:"data-invoice-id", idKindAttr:"data-invoice-id-kind"
    });
    mount({
      pageId:"page-payment-management", listId:"pmHistoryList", selector:".pay-item[data-payment-id]",
      rowSelector:".pay-item-info > div:first-child", store:"payments",
      idAttr:"data-payment-id", idKindAttr:"data-payment-id-kind"
    });
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init, {once:true});
  } else {
    init();
  }
})(window);
