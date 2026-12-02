/* Dedicated company sidebar destination. Destroy drafts on account transitions. */
(function (root) {
  'use strict';
  if (!root.WFOperations) return;
  const title = {ar:'مارك ديزاينر',en:'Mark Designer',tr:'Mark Designer',fr:'Mark Designer',ru:'Mark Designer'};
  const unavailable = {
    ar:'تحتاج إلى حساب شركة نشط وصلاحية التصميم لفتح مارك ديزاينر.',
    en:'An active company account with design access is required.',
    tr:'Tasarım erişimi olan etkin bir şirket hesabı gerekir.',
    fr:'Un compte entreprise actif avec accès à la conception est requis.',
    ru:'Нужна активная корпоративная учётная запись с доступом к проектированию.'
  };
  let activeScope = '';
  const entry = root.WFOperations.register({id:'mark-designer', title, parent:'dashboard', onEnter:refresh, onLanguage:refresh});
  function refresh() {
    if (!entry.page.classList.contains('active')) {
      activeScope = '';
      entry.body.replaceChildren();
      return;
    }
    const lang = root.WFOperations.locale();
    const session = root.WFCloud?.getSnapshot?.();
    if (!root.WFCad?.canOpen() || !session) {
      activeScope = '';
      entry.body.textContent = unavailable[lang] || unavailable.en;
      return;
    }
    const scope = JSON.stringify([session.workspaceId,session.userId,session.sessionVersion,session.authGeneration]);
    if (scope === activeScope) return;
    activeScope = scope;
    const frame = document.createElement('iframe');
    frame.title = title[lang] || title.en;
    frame.src = './mark-designer/web/index.html';
    frame.style.cssText = 'display:block;width:100%;height:80vh;height:80dvh;border:none;background:transparent;';
    entry.body.replaceChildren(frame);
  }
  new MutationObserver(refresh).observe(entry.page, {attributes:true,attributeFilter:['class']});
  new MutationObserver(refresh).observe(document.documentElement,{attributes:true,attributeFilter:['data-wf-account-state']});
  for (const event of ['wf-cloud-session-change','wf-account-access-change']) root.addEventListener(event,refresh);
})(window);

