/* The first smart-card face shows only tasks available to the current account. */
(() => {
  'use strict';
  const face = document.getElementById('greetingCard');
  const host = face?.querySelector('.wf-smart-daily');
  if (!host) return;
  const actions = window.WFDailyTasks;
  const words = {
    ar:['المهام اليومية','اليوم','متأخرة','منجزة','الموعد الأقرب','لا توجد مهام مفتوحة','فتح المهام','إضافة مهمة','إنجاز مهام اليوم','الوقت المتبقي'],
    en:['Daily tasks','Today','Overdue','Done','Next due','No open tasks','Open tasks','Add task','Today’s task progress','Time remaining'],
    tr:['Günlük görevler','Bugün','Geciken','Tamamlanan','Sıradaki','Açık görev yok','Görevleri aç','Görev ekle','Bugünkü görev ilerlemesi','Kalan süre'],
    fr:['Tâches quotidiennes','Aujourd’hui','En retard','Terminées','Prochaine échéance','Aucune tâche ouverte','Ouvrir les tâches','Ajouter','Progression du jour','Temps restant'],
    ru:['Ежедневные задачи','Сегодня','Просрочено','Готово','Ближайшая задача','Открытых задач нет','Открыть задачи','Добавить','Выполнение задач на сегодня','Оставшееся время']
  };
  const title = document.getElementById('wfSmartDailyTitle');
  const metricValues = [...host.querySelectorAll('.wf-smart-daily-metrics strong')];
  const metricLabels = [...host.querySelectorAll('.wf-smart-daily-metrics span')];
  const meter = host.querySelector('.wf-smart-daily-progress');
  const progressCount = host.querySelector('.wf-smart-daily-progress-count');
  const next = host.querySelector('.wf-smart-daily-next');
  const countdown = host.querySelector('.wf-smart-daily-countdown');
  const clockParts = countdown.querySelector('.wf-smart-clock-parts');
  const clockCells = [...clockParts.querySelectorAll('[data-task-clock-part]')];
  const relativeClock = countdown.querySelector('.wf-smart-clock-days');
  const dashboard = document.getElementById('page-dashboard');
  const add = host.querySelector('[data-task-new]');
  const open = host.querySelector('[data-task-open]');
  const set = (node, value) => {if (node.textContent !== value) node.textContent = value;};
  const access = () => window.WFAccountAccess;
  const canView = () => !!actions && !access()?.isRevalidating?.() && !!access()?.can?.('tasks.view');
  const canEdit = () => canView() && !!access()?.can?.('tasks.edit');
  let nextTaskId = '', dueAt = null, clockTimer, clockLocale = '';
  let clockDigits, clockDays;

  function priorityOf(task) {
    return {high:0, normal:1, low:2}[task.priority] ?? 1;
  }

  function setProgress(done, planned, label, number) {
    const fraction = planned ? done / planned : 0;
    const countLabel = `${number.format(done)} / ${number.format(planned)}`;
    meter.style.setProperty('--task-daily-fraction', String(fraction));
    meter.setAttribute('aria-label', label);
    meter.setAttribute('aria-valuenow', String(Math.round(fraction * 100)));
    meter.setAttribute('aria-valuetext', countLabel);
    progressCount.hidden = planned === 0;
    set(progressCount, planned ? countLabel : '');
  }

  function showNext(row, label, description = label) {
    nextTaskId = row?.id || '';
    next.disabled = !nextTaskId;
    set(next, label);
    next.title = description;
    if (row) next.setAttribute('aria-label', description);
    else next.removeAttribute('aria-label');
  }

  function tickClock() {
    if (dueAt === null || document.hidden || face.inert || !dashboard?.classList.contains('active')) return;
    const remaining = Math.ceil((dueAt - Date.now()) / 1000);
    if (remaining <= 0) {update(); return;}
    const urgency = remaining <= 300 ? 'soon' : remaining <= 900 ? 'near' : 'normal';
    if (countdown.dataset.urgency !== urgency) countdown.dataset.urgency = urgency;
    const useDays = remaining >= 86400;
    clockParts.hidden = useDays;
    relativeClock.hidden = !useDays;
    if (useDays) set(relativeClock, clockDays.format(Math.ceil(remaining / 86400), 'day'));
    else [Math.floor(remaining / 3600), Math.floor(remaining / 60) % 60, remaining % 60]
      .forEach((value, index) => set(clockCells[index], clockDigits.format(value)));
  }

  function syncClock() {
    const active = dueAt !== null && !document.hidden && !face.inert && dashboard?.classList.contains('active');
    if (active && !clockTimer) clockTimer = setInterval(tickClock, 1000);
    else if (!active && clockTimer) {clearInterval(clockTimer);clockTimer = undefined;}
    if (active) tickClock();
  }

  function setClock(target, lang, label) {
    dueAt = Number.isFinite(target) && target > Date.now() ? target : null;
    if (clockLocale !== lang) {
      clockLocale = lang;
      clockDigits = new Intl.NumberFormat(lang, {numberingSystem:'latn',minimumIntegerDigits:2,useGrouping:false});
      clockDays = new Intl.RelativeTimeFormat(lang, {numberingSystem:'latn',numeric:'always'});
    }
    countdown.hidden = dueAt === null;
    countdown.setAttribute('aria-label', label);
    if (dueAt === null) {
      set(relativeClock, '');
      clockCells.forEach(cell => set(cell, ''));
      delete countdown.dataset.urgency;
    }
    syncClock();
  }

  function update() {
    const visible = canView();
    if (host.hidden === visible) {
      host.hidden = !visible;
      face.toggleAttribute('data-wf-daily-face', visible);
      if (face.getAttribute('role') === 'group') face.setAttribute('aria-labelledby', visible ? title.id : 'greetingSub');
      window.dispatchEvent(new CustomEvent('wf-smart-daily-face-change'));
    }
    if (!visible) {
      showNext(null, '');
      metricValues.forEach(node => set(node, ''));
      setProgress(0, 0, words.ar[8], new Intl.NumberFormat('ar',{numberingSystem:'latn'}));
      setClock(null, 'ar', words.ar[9]);
      return;
    }
    const lang = document.documentElement.lang || 'ar', labels = words[lang] || words.en;
    const number = new Intl.NumberFormat(lang,{numberingSystem:'latn'});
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
      const core = window.WFDailyTasksCore;
      const agenda = pending.map(task => {
        const at = core.localDueAt(task);
        const late = !!task.dueDate && (task.dueDate < today || (at !== null && at <= now.getTime()));
        const rank = at !== null && !late ? 0 : late ? 2 : 1;
        return {task, at, late, rank};
      });
      const completed = items.filter(task => task.status === 'done');
      const todayOpen = pending.filter(task => task.dueDate === today).length;
      const todayDone = completed.filter(task => task.dueDate === today).length;
      const counts = [todayOpen, agenda.filter(entry => entry.late).length, completed.length];
      metricValues.forEach((node, index) => set(node, number.format(counts[index])));
      setProgress(todayDone, todayOpen + todayDone, labels[8], number);
      agenda.sort((a,b) => a.rank - b.rank || (a.task.dueDate || '9999').localeCompare(b.task.dueDate || '9999') ||
        (a.task.dueTime || '24:00').localeCompare(b.task.dueTime || '24:00') || priorityOf(a.task) - priorityOf(b.task));
      const first = agenda[0];
      const clock = Number.isFinite(first?.at) ? new Intl.DateTimeFormat(lang, {numberingSystem:'latn',hour:'numeric',minute:'2-digit',...(first.task.dueDate === today ? {} : {day:'numeric',month:'short'})}).format(first.at) : '';
      if (first) {
        const context = first.late ? labels[2] : clock ? labels[4] : '';
        showNext(first.task, [first.task.title, clock].filter(Boolean).join(' · '),
          [context, first.task.title, clock].filter(Boolean).join(' · '));
      } else showNext(null, labels[5]);
      setClock(first?.at, lang, labels[9]);
    } catch (_) {
      metricValues.forEach(node => set(node, '—'));
      setProgress(0, 0, labels[8], number);
      showNext(null, labels[5]);
      setClock(null, lang, labels[9]);
    }
  }

  open.addEventListener('click', () => {if (canView()) actions.open();});
  add.addEventListener('click', () => {if (canEdit()) actions.openNew();});
  next.addEventListener('click', () => {if (canView() && nextTaskId) actions.open(nextTaskId);});
  for (const metric of host.querySelectorAll('[data-task-metric]')) {
    metric.addEventListener('click', () => {if (canView()) actions.openMetric(metric.dataset.taskMetric);});
  }
  for (const event of ['wf-daily-tasks-change','wf-account-access-change','wf-cloud-engine-ready','pageshow']) window.addEventListener(event, update);
  new MutationObserver(update).observe(document.documentElement, {attributes:true, attributeFilter:['lang','data-wf-account-state']});
  const clockObserver = new MutationObserver(syncClock);
  clockObserver.observe(face, {attributes:true,attributeFilter:['inert']});
  if (dashboard) clockObserver.observe(dashboard, {attributes:true,attributeFilter:['class']});
  document.addEventListener('visibilitychange', () => {if (!document.hidden) update(); else syncClock();});
  setInterval(() => {if (!document.hidden && !face.inert) update();}, 30000);
  update();
})();
