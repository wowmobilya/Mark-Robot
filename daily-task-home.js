/* The first smart-card face shows only tasks available to the current account. */
(() => {
  'use strict';
  const face = document.getElementById('greetingCard');
  const host = face?.querySelector('.wf-smart-daily');
  if (!host) return;
  const actions = window.WFDailyTasks;
  const words = {
    ar:['المهام اليومية','اليوم','متأخرة','منجزة','الموعد الأقرب','لا توجد مهام مفتوحة','فتح المهام','إضافة مهمة'],
    en:['Daily tasks','Today','Overdue','Done','Next due','No open tasks','Open tasks','Add task'],
    tr:['Günlük görevler','Bugün','Geciken','Tamamlanan','Sıradaki','Açık görev yok','Görevleri aç','Görev ekle'],
    fr:['Tâches quotidiennes','Aujourd’hui','En retard','Terminées','Prochaine échéance','Aucune tâche ouverte','Ouvrir les tâches','Ajouter'],
    ru:['Ежедневные задачи','Сегодня','Просрочено','Готово','Ближайшая задача','Открытых задач нет','Открыть задачи','Добавить']
  };
  const title = document.getElementById('wfSmartDailyTitle');
  const metricValues = [...host.querySelectorAll('.wf-smart-daily-metrics strong')];
  const metricLabels = [...host.querySelectorAll('.wf-smart-daily-metrics span')];
  const next = host.querySelector('.wf-smart-daily-next');
  const add = host.querySelector('[data-task-new]');
  const open = host.querySelector('[data-task-open]');
  const set = (node, value) => {if (node.textContent !== value) node.textContent = value;};
  const access = () => window.WFAccountAccess;
  const canView = () => !!actions && !access()?.isRevalidating?.() && !!access()?.can?.('tasks.view');
  const canEdit = () => canView() && !!access()?.can?.('tasks.edit');

  function priorityOf(task) {
    return {high:0, normal:1, low:2}[task.priority] ?? 1;
  }

  function update() {
    const visible = canView();
    if (host.hidden === visible) {
      host.hidden = !visible;
      face.toggleAttribute('data-wf-daily-face', visible);
      if (face.getAttribute('role') === 'group') face.setAttribute('aria-labelledby', visible ? title.id : 'greetingSub');
      window.dispatchEvent(new CustomEvent('wf-smart-daily-face-change'));
    }
    if (!visible) {set(next, ''); metricValues.forEach(node => set(node, '')); return;}
    const lang = document.documentElement.lang || 'ar', labels = words[lang] || words.en;
    const number = new Intl.NumberFormat(lang);
    set(title, labels[0]);
    metricLabels.forEach((node, index) => set(node, labels[index + 1]));
    set(open.lastElementChild, labels[6]);
    set(add.lastElementChild, labels[7]);
    add.hidden = !canEdit();
    try {
      const now = new Date();
      const today = [now.getFullYear(), String(now.getMonth() + 1).padStart(2,'0'), String(now.getDate()).padStart(2,'0')].join('-');
      const items = actions.getEntries();
      const pending = items.filter(task => task.status === 'open');
      const completeToday = items.filter(task => {
        if (task.status !== 'done') return false;
        const done = new Date(task.updatedAt);
        return done.getFullYear() === now.getFullYear() && done.getMonth() === now.getMonth() && done.getDate() === now.getDate();
      }).length;
      const isLate = task => !!task.dueDate && window.WFDailyTasksCore.isOverdue(task, today, now.getTime());
      const counts = [pending.filter(task => task.dueDate === today && !isLate(task)).length,
        pending.filter(isLate).length, completeToday];
      metricValues.forEach((node, index) => set(node, number.format(counts[index])));
      pending.sort((a,b) => (a.dueDate || '9999').localeCompare(b.dueDate || '9999') ||
        (a.dueTime || '24:00').localeCompare(b.dueTime || '24:00') || priorityOf(a) - priorityOf(b));
      const first = pending[0];
      const time = first && window.WFDailyTasksCore?.localDueAt(first);
      const clock = Number.isFinite(time) ? new Intl.DateTimeFormat(lang, {hour:'numeric',minute:'2-digit',...(first.dueDate === today ? {} : {day:'numeric',month:'short'})}).format(time) : '';
      set(next, first ? [clock ? labels[4] : '', clock, first.title].filter(Boolean).join(' · ') : labels[5]);
    } catch (_) {
      metricValues.forEach(node => set(node, '—'));
      set(next, '');
    }
  }

  open.addEventListener('click', () => {if (canView()) actions.open();});
  add.addEventListener('click', () => {if (canEdit()) actions.openNew();});
  for (const event of ['wf-daily-tasks-change','wf-account-access-change','wf-cloud-engine-ready','pageshow']) window.addEventListener(event, update);
  new MutationObserver(update).observe(document.documentElement, {attributes:true, attributeFilter:['lang','data-wf-account-state']});
  document.addEventListener('visibilitychange', () => {if (!document.hidden) update();});
  setInterval(() => {if (!document.hidden && !face.inert) update();}, 30000);
  update();
})();
