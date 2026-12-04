/* Local task reminders. Only task identifiers and scheduled times go to Android. */
(() => {
  'use strict';
  const root = window, doc = document;
  const native = root.MarkDailyTasksPort;
  const states = new Set(['ready', 'approximate', 'permission', 'unavailable']);
  const pending = new Map();
  const messages = {
    ar:'حان موعد مهمة يومية. افتح المهام لمراجعتها.', en:'A daily task is due. Open your tasks to review it.',
    tr:'Günlük görev zamanı geldi. Görevlerinizi açın.', fr:'Une tâche est arrivée à échéance. Ouvrez vos tâches.',
    ru:'Наступил срок ежедневной задачи. Откройте список задач.'
  };
  let sequence = 0, state = 'unavailable', refreshTimer, revision = 0, forceRefresh = false;
  let synced = '', previousScope = '';
  let shown = new Map();
  let approvalsScope = '', approvals = new Map();

  function identity() {
    const access = root.WFAccountAccess;
    if (!access?.can?.('tasks.view') || access.isRevalidating?.()) return null;
    const actor = access.actor?.(), cloud = root.WFCloud?.getSnapshot?.();
    if (!actor?.id && cloud?.mode === 'remote') return null;
    return {
      actor: String(actor?.id || ''),
      device: actor?.id ? JSON.stringify([String(actor.id), String(cloud?.workspaceId || ''), String(cloud?.sessionVersion || '')]) : '',
      browser: JSON.stringify([String(actor?.id || 'local'), String(cloud?.workspaceId || '')])
    };
  }

  function report(next) {
    if (!states.has(next) || state === next) return;
    state = next;
    root.dispatchEvent(new CustomEvent('wf-daily-task-reminders-status', {detail:{status:state}}));
  }

  const approvalKey = owner => 'wf.daily-task-reminder.approvals.' + owner.browser;
  const scopeOf = owner => owner?.device || owner?.browser || '';
  const slot = row => `${row.dueDate}T${row.dueTime}`;

  function localApprovals(owner) {
    if (owner.browser !== approvalsScope) {approvalsScope = owner.browser; approvals = new Map();}
    try {
      const data = JSON.parse(root.localStorage.getItem(approvalKey(owner)) || '[]');
      if (Array.isArray(data)) approvals = new Map(data.filter(entry => Array.isArray(entry) &&
        typeof entry[0] === 'string' && typeof entry[1] === 'string').slice(-300));
    } catch (_) {}
    return approvals;
  }

  function authorize(row, savedScope) {
    const owner = identity();
    if (!row?.id || !owner || !savedScope || scopeOf(owner) !== savedScope || !root.WFAccountAccess?.can?.('tasks.edit')) return false;
    const approved = localApprovals(owner);
    approved.delete(row.id);
    if (row.remind && (row.reminderOwner || '') === owner.actor &&
        Number.isFinite(root.WFDailyTasksCore?.localDueAt(row))) approved.set(row.id, slot(row));
    try {root.localStorage.setItem(approvalKey(owner), JSON.stringify([...approved].slice(-300)));}
    catch (_) {return false;}
    queue(true);
    return true;
  }

  function request(action, payload = {}) {
    if (!native?.postMessage) return Promise.resolve(null);
    const id = 'task-reminder-' + (++sequence);
    return new Promise(resolve => {
      const timeout = setTimeout(() => {pending.delete(id); resolve(null);}, 4500);
      pending.set(id, reply => {clearTimeout(timeout); resolve(reply);});
      try {native.postMessage(JSON.stringify({id, action, ...payload}));}
      catch (_) {clearTimeout(timeout); pending.delete(id); resolve(null);}
    });
  }

  if (native) native.onmessage = event => {
    try {
      const response = JSON.parse(event.data);
      if (!states.has(response.status)) return;
      const finish = pending.get(response.id);
      pending.delete(response.id);
      finish?.(response);
    } catch (_) {}
  };

  function readSchedule(settings, owner) {
    const core = root.WFDailyTasksCore;
    const approved = localApprovals(owner);
    return core.data(settings).items.filter(task => task.status === 'open' && task.remind &&
      (task.reminderOwner || '') === owner.actor && approved.get(task.id) === slot(task))
      .map(task => ({id:task.id, at:core.localDueAt(task)}))
      .filter(entry => Number.isFinite(entry.at))
      .sort((left, right) => left.at - right.at || left.id.localeCompare(right.id));
  }

  function notifyInPage(entries, key, now) {
    if (doc.hidden || typeof root.showToast !== 'function') return;
    const storageKey = 'wf.daily-task-reminder.seen.' + key;
    for (const [id, at] of shown) if (at < now - 86400000) shown.delete(id);
    try {
      const saved = JSON.parse(root.localStorage.getItem(storageKey) || '[]');
      if (Array.isArray(saved)) for (const entry of saved.slice(-300)) {
        if (Array.isArray(entry) && typeof entry[0] === 'string' && Number.isFinite(entry[1]) && entry[1] >= now - 86400000) shown.set(...entry);
      }
    } catch (_) {}
    const due = entries.filter(entry => entry.at <= now && entry.at >= now - 300000 && !shown.has(entry.id + ':' + entry.at));
    if (!due.length) return;
    for (const entry of due) shown.set(entry.id + ':' + entry.at, entry.at);
    try {root.localStorage.setItem(storageKey, JSON.stringify([...shown].slice(-300)));} catch (_) {}
    root.showToast(messages[doc.documentElement.lang] || messages.en);
  }

  async function refresh(force = false) {
    const run = ++revision, owner = identity();
    const scope = owner?.device || '';
    if (scope !== previousScope) {
      synced = '';
      previousScope = scope;
      shown = new Map();
      report('unavailable');
    }
    if (!owner || typeof root.wfReadRaw !== 'function') {
      const locked = doc.documentElement.dataset.wfAccountState === 'locked';
      if (locked && native && synced !== 'cleared') {
        const response = await request('sync', {scope:'', entries:[]});
        if (run === revision && response && response.status !== 'unavailable') synced = 'cleared';
      }
      if (run === revision) report('unavailable');
      return;
    }
    try {
      const settings = await root.wfReadRaw('settings', 'get', 'main');
      const current = identity();
      if (run !== revision || current?.device !== owner.device || current?.browser !== owner.browser) return;
      const entries = readSchedule(settings, owner), now = Date.now();
      if (scope && native) {
        const upcoming = entries.filter(entry => entry.at >= now - 2 * 3600000).slice(0, 64);
        const key = JSON.stringify([scope, upcoming]);
        if (force || synced !== key) {
          const response = await request('sync', {scope, entries:upcoming});
          if (run !== revision || identity()?.device !== scope) return;
          if (response && response.status !== 'unavailable') {
            synced = key;
            report(response.status);
          } else synced = '';
        }
      }
      if (state !== 'ready' && state !== 'approximate') notifyInPage(entries, owner.browser, now);
    } catch (_) { /* Retain committed Android schedules when storage cannot be read. */ }
  }

  function queue(force = false) {
    forceRefresh ||= force;
    clearTimeout(refreshTimer);
    refreshTimer = setTimeout(() => {
      const requested = forceRefresh;
      forceRefresh = false;
      refresh(requested);
    }, 80);
  }

  async function enable() {
    if (!identity()?.device || !root.WFAccountAccess?.can?.('tasks.edit')) return state;
    const before = identity().device;
    const response = await request('enable', {scope:before});
    if (identity()?.device !== before) return state;
    if (response && response.status !== 'unavailable') report(response.status);
    queue(true);
    return state;
  }

  root.WFDailyTasksReminders = {status:() => state, scope:() => scopeOf(identity()), authorize, enable, refresh:() => queue(true)};
  for (const event of ['wf-daily-tasks-change', 'wf-cloud-engine-ready']) root.addEventListener(event, () => queue());
  for (const event of ['wf-account-access-change', 'wf-cloud-session-change']) root.addEventListener(event, () => queue(true));
  // Android emits a plain event on return from its notification and alarm settings.
  root.addEventListener('wf-daily-task-reminders-status', event => {if (!event.detail?.status) queue(true);});
  root.addEventListener('pageshow', () => queue(true));
  doc.addEventListener('visibilitychange', () => {if (!doc.hidden) queue(true);});
  new MutationObserver(() => queue(true)).observe(doc.documentElement, {attributes:true, attributeFilter:['data-wf-account-state']});
  setInterval(() => {if (!doc.hidden) queue();}, 15000);
  queue();
})();
