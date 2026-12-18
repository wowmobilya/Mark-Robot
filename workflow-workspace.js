/* Tenant-scoped workflow workspace. Session and permission checks also run inside the cloud transport. */
(function (root) {
  'use strict';

  const doc = root.document,
    C = root.WFFlowCopy,
    scriptUrl = doc.currentScript?.src,
    faceSrc = root.WOWChatBrand?.icon || (root.WFBusinessApp === 'accounting' ? '/accounting/icon-192.png?v=626' :
      root.WFBusinessApp === 'showroom' ? '/showroom/icon-192.png' :
      scriptUrl ? new URL('assets/mark-face.svg', scriptUrl).href : 'assets/mark-face.svg');
  const glyphs = {
    design: 'M4 4h6v6H4zM15 15h5v5h-5zM7 10v7h8',
    recipes: 'M4 5h7l2 2h7v13h-7l-2-2H4z',
    work: 'M3 8h18v12H3zM8 8V5h8v3m-13 5h18',
    inbox: 'M3 15l3-9h12l3 9v5H3zm0 0h6l1 2h4l1-2h6',
    materials: 'M3 8l9-5 9 5-9 5zm0 1v8l9 5 9-5V9m-9 5v8',
    add: 'M12 4v16M4 12h16',
    start: 'M7 4l13 8-13 8z',
    finish: 'M5 21V4m0 1h13l-3 4 3 4H5',
    task: 'M5 3h14v18H5zm3 9 3 3 5-7',
    materialReview: 'M3 8l9-5 9 5-9 5zm0 1v8l9 5 9-5V9m-9 5v8',
    notify: 'M6 16h12l-2-3V9a4 4 0 0 0-8 0v4zm4 3h4',
    decision: 'M12 2l9 10-9 10-9-10z',
    connect: 'M5 7h7v10h7m-3-3 3 3-3 3',
    undo: 'M9 5 4 10l5 5m-5-5h9a5 5 0 0 1 5 5',
    redo: 'M15 5l5 5-5 5m5-5h-9a5 5 0 0 0-5 5',
    save: 'M4 4h13l3 3v13H4zM8 4v5h8V4m-8 16v-7h8v7',
    publish: 'M3 12l6 6L21 6',
    list: 'M8 6h13M8 12h13M8 18h13M3 6h1m-1 6h1m-1 6h1',
    board: 'M3 4h7v5H3zm11 10h7v5h-7zM7 9v7h7',
    help: 'M9 8a3 3 0 1 1 5 2c-2 1-2 2-2 4m0 3h.01',
    sound: 'M3 10h4l5-5v14l-5-5H3zm12-3q5 5 0 10m3-13q8 8 0 16',
    refresh: 'M20 9a8 8 0 1 0 0 7m0-12v5h-5',
    departments: 'M9 3h6v5H9zm-6 13h6v5H3zm12 0h6v5h-6zM6 16v-4h12v4m-6-8v4',
    remove: 'M4 6h16m-13 0 1 14h8l1-14m-7-3h4',
    close: 'M5 5l14 14M5 19 19 5',
    preview: 'M2 12q10-14 20 0-10 14-20 0zm7 0a3 3 0 1 0 6 0 3 3 0 1 0-6 0',
    earlier: 'M12 20V4m-6 6 6-6 6 6',
    later: 'M12 4v16m-6-6 6 6 6-6',
    open: 'M8 4h12v12m0-12L4 20',
    edit: 'M5 15 16 4l4 4L9 19l-5 1z',
    zoomIn: 'M4 10a6 6 0 1 0 12 0 6 6 0 1 0-12 0m11 5 6 6M7 10h6m-3-3v6',
    zoomOut: 'M4 10a6 6 0 1 0 12 0 6 6 0 1 0-12 0m11 5 6 6M7 10h6',
    fit: 'M3 9V3h6m6 0h6v6m0 6v6h-6m-6 0H3v-6',
    pan: 'M12 3v18M3 12h18M8 7l4-4 4 4M8 17l4 4 4-4M7 8l-4 4 4 4m10-8 4 4-4 4'
  };
  function icon(key) {
    const ns = 'http://www.w3.org/2000/svg',
      svg = doc.createElementNS(ns, 'svg'),
      path = doc.createElementNS(ns, 'path');
    for (const [a, v] of Object.entries({
      viewBox: '0 0 24 24',
      fill: 'none',
      stroke: 'currentColor',
      'stroke-width': '1.7',
      'stroke-linecap': 'round',
      'stroke-linejoin': 'round',
      'aria-hidden': 'true'
    })) svg.setAttribute(a, v);
    path.setAttribute('d', glyphs[key] || glyphs.open);
    svg.append(path);
    return svg;
  }
  function el(tag, cls = '', text = '') {
    const n = doc.createElement(tag);
    if (cls) n.className = cls;
    if (text != null) n.textContent = text;
    return n;
  }
  function scope() {
    const access = root.WFAccountAccess,
      local = access?.service?.getSnapshot?.().currentAccount,
      c = root.WFCloud?.getSnapshot?.();
    if (doc.documentElement.dataset.wfAccountState !== 'ready' || !local || local.status !== 'active' || !c?.authenticated || !c.workspaceId || c.currentAccount?.id !== c.userId || c.currentAccount?.status !== 'active' || !Number.isSafeInteger(c.sessionVersion) || !Number.isSafeInteger(local.sessionVersion) || c.sessionVersion !== c.currentAccount.sessionVersion || c.role !== c.currentAccount.role || !Number.isSafeInteger(c.authGeneration)) return '';
    if (access.isRemote?.() ? local.id !== c.userId || local.role !== c.role || local.sessionVersion !== c.sessionVersion : !c.linkedOwner || local.role !== 'owner' || c.currentAccount.role !== 'owner') return '';
    return JSON.stringify([c.workspaceId, c.userId, c.sessionVersion, c.authGeneration, local.id, local.sessionVersion, local.role, local.permissions]);
  }
  const locale = () => C.languages.includes(doc.documentElement.lang) ? doc.documentElement.lang : 'en';
  function mount(container, {
    initialTab = 'design',
    initialSource = null,
    initialRecipe = null,
    adapter = null,
    onClose = null
  } = {}) {
    if (adapter && (typeof adapter !== 'object' ||
        ['getScope', 'getWorkspaceId', 'request'].some(name => typeof adapter[name] !== 'function') ||
        ['getProducts', 'getTickets', 'subscribe'].some(name => adapter[name] !== undefined && typeof adapter[name] !== 'function'))) throw TypeError('INVALID_WORKFLOW_ADAPTER');
    const access = adapter || {
      getScope: scope,
      getWorkspaceId: () => root.WFCloud?.getSnapshot?.().workspaceId,
      request: (action, payload, options) => root.WFCloud.request(action, payload, options),
      getProducts: () => root.WFOperations?.state?.()?.products || [],
      getTickets: () => (root.WFOperations?.state?.()?.invoices || []).filter(i => root.WFManufacturingCore?.isTicket?.(i.manufacturingTicket))
    };
    const identity = () => {
      try { const value = access.getScope(); return typeof value === 'string' && value.length <= 32768 ? value : ''; }
      catch { return ''; }
    };
    const online = () => navigator.onLine !== false;
    let resolveReady;
    const ready = new Promise(resolve => { resolveReady = resolve; });
    let live = true,
      epoch = 0,
      key = identity(),
      status = null,
      tab = initialTab,
      serial = 0,
      busy = false,
      loading = false,
      feedback = '',
      feedbackError = false,
      context = null,
      sound = false,
      pendingRecipe = initialRecipe;
    let pendingIds = new Map(),
      currentLoads = 0;
    try {
      sound = localStorage.getItem('wf.workflow.sounds') === 'on';
    } catch {}
    const host = el('section', 'ww-shell'),
      top = el('div', 'ww-top'),
      nav = el('nav', 'ww-tabs'),
      body = el('div', 'ww-body'),
      message = el('p', 'ww-status');
    message.setAttribute('role', 'status');
    host.append(top, nav, message, body);
    container.append(host);
    const word = k => C.word(k, locale());
    function now() {
      return live && host.isConnected && !!key && key === identity();
    }
    function can(action) {
      if (action === 'status') return true;
      if (!status) return false;
      if (action.startsWith('definition.') || action === 'departments.save' || action === 'recipe.save' || action === 'automation.save' || action === 'run.advance') return status.canDesign;
      if (action === 'definitions' || action === 'run.start' || action === 'run.recalculate' || action === 'source.preview' || action === 'run.cancel') return status.canStart || status.canDesign;
      if (action === 'runs' || action === 'run') return status.canViewRuns || status.canStart || status.canDesign;
      if (action === 'materials' || action === 'recipes') return status.canViewMaterials || status.canDesign;
      if (action === 'inbox') return status.canViewInbox || status.canEditTasks;
      return action === 'task.complete' && status.canEditTasks;
    }
    async function request(action, payload = {}, extra = () => true) {
      const captured = epoch,
        who = key;
      const assertAuthorized = () => {
        if (captured !== epoch || who !== key || !now() || !can(action) || !extra()) throw Object.assign(Error('ACCESS_DENIED'), {
          code: 'ACCESS_DENIED',
          local: true
        });
        if (!online()) throw Object.assign(Error('OFFLINE'), {code: 'OFFLINE', local: true});
      };
      assertAuthorized();
      const result = await access.request('workflow.' + action, payload, {
        assertAuthorized
      });
      assertAuthorized();
      return result;
    }
    function note(value = '', error = false) {
      feedback = value;
      feedbackError = error;
      message.textContent = value;
      message.dataset.error = String(error);
      message.setAttribute('role', error ? 'alert' : 'status');
    }
    function gesture() {
      if (!sound || !navigator.userActivation?.isActive) return;
      try {
        const Audio = root.AudioContext || root.webkitAudioContext;
        if (Audio) {
          context ||= new Audio();
          if (context.state === 'suspended') context.resume().catch(() => {});
        }
      } catch {}
    }
    function tone(type) {
      if (!sound || context?.state !== 'running') return;
      try {
        const start = context.currentTime,
          notes = type === 'save' ? [520, 720] : type === 'warn' ? [265, 210] : [440, 610];
        notes.forEach((freq, i) => {
          const osc = context.createOscillator(),
            gain = context.createGain(),
            at = start + i * .065;
          osc.frequency.value = freq;
          gain.gain.setValueAtTime(.0001, at);
          gain.gain.exponentialRampToValueAtTime(.028, at + .012);
          gain.gain.exponentialRampToValueAtTime(.0001, at + .09);
          osc.connect(gain);
          gain.connect(context.destination);
          osc.start(at);
          osc.stop(at + .10);
        });
      } catch {}
    }
    function button(label, action, symbol, cls = '') {
      const b = el('button', 'ww-btn ' + cls);
      b.type = 'button';
      if (symbol) b.append(icon(symbol));
      b.append(el('span', '', label));
      b.onclick = () => {
        if (busy || !live) return;
        gesture();
        return action();
      };
      return b;
    }
    function keyButton(k, fn, symbol = k, cls = '') {
      const b = button(word(k), fn, symbol, cls);
      b.dataset.workflowAction = k;
      return b;
    }
    function field(title, input) {
      const l = el(['INPUT','TEXTAREA','SELECT'].includes(input.tagName)?'label':'div', 'ww-field');
      if (['INPUT','TEXTAREA','SELECT'].includes(input.tagName)) input.dataset.workflowFocus = title;
      l.append(el('span', '', title), input);
      return l;
    }
    function input(value = '', change, limit = 160) {
      const n = el('input');
      n.maxLength = limit;
      n.value = value ?? '';
      n.dir = 'auto';
      if (change) n.oninput = () => change(n.value);
      return n;
    }
    function pick(caption, items, value, change) {
      const box = el('details', 'ww-picker'),
        summary = el('summary', '', items.find(([v]) => v === value)?.[1] || caption);
      summary.setAttribute('aria-label', caption + ' · ' + summary.textContent);
      summary.dataset.workflowFocus = caption;
      const opts = el('div', 'ww-options');
      for (const [id, name] of items) {
        const b = button(name, () => {
          box.open = false;
          summary.focus();
          change(id);
        });
        b.setAttribute('aria-pressed', String(value === id));
        b.dataset.value = String(id);
        opts.append(b);
      }
      box.append(summary, opts);
      return box;
    }
    function check(caption, on, fn) {
      const n = el('input');
      n.type = 'checkbox';
      n.checked = !!on;
      n.dataset.workflowFocus = caption;
      n.onchange = () => fn(n.checked);
      const l = el('label', 'ww-check');
      l.append(n, el('span', '', caption));
      return l;
    }
    function section(title, ...children) {
      const n = el('section', 'ww-section');
      n.append(el('h3', '', title), ...children);
      return n;
    }
    function warn(err) {
      const code = err?.code || err?.message;
      note(word(code === 'OFFLINE' && !online() ? 'offlineDraft' : code === 'CONFLICT' ? 'conflict' : code === 'ACCESS_DENIED' || code === 'AUTH_REQUIRED' ? 'unavailable' : 'error'), true);
      tone('warn');
    }
    async function mutate(action, payload, onSaved, onFailed) {
      if (busy || !now()) return;
      const token = epoch,
        fingerprint = JSON.stringify([action, payload]);
      const requestId = pendingIds.get(fingerprint) || root.crypto.randomUUID();
      pendingIds.set(fingerprint, requestId);
      busy = true;
      host.setAttribute('aria-busy', 'true');
      body.inert = true;
      let committed = false;
      try {
        const result = await request(action, {
          ...payload,
          requestId
        });
        if (token !== epoch) return;
        committed = true;
        pendingIds.delete(fingerprint);
        await onSaved(result);
        if (now() && token === epoch) {
          note(word('saved'));
          tone('save');
        }
      } catch (error) {
        if (token === epoch && now()) {
          if (committed) {
            note(word('refreshAfterSave'));
            tone('save');
          } else {
            warn(error);
            onFailed?.(error);
          }
        }
      } finally {
        if (token === epoch) {
          busy = false;
          host.removeAttribute('aria-busy');
          body.inert = false;
        }
      }
    }
    let editor, ops;
    const view = {
      root,
      host,
      body,
      word,
      el,
      icon,
      faceSrc,
      button,
      keyButton,
      field,
      input,
      pick,
      check,
      section,
      request,
      mutate,
      note,
      tone,
      warn,
      locale,
      now,
      redraw: () => draw(),
      get status() {
        return status;
      },
      get tab() {
        return tab;
      },
      get busy() {
        return busy;
      },
      get products() {
        return access.getProducts?.() || [];
      },
      get tickets() {
        return access.getTickets?.() || [];
      },
      help: (topic, code) => {
        const actions = {};
        for (const [key, id] of [['designer', 'design'], ['recipes', 'recipes'], ['inbox', 'inbox'], ['materials', 'materials']]) if (tabs().includes(id)) actions[key] = () => go(id);
        if (root.WFMarkHelp?.open) root.WFMarkHelp.open({
          topic,
          code,
          actions
        });else note(word(topic === 'materials' || topic === 'materialTotals' ? 'recipeHint' : 'editHint'));
      }
    };
    editor = root.WFFlowEditor.create(view);
    ops = root.WFFlowOperationsUI.create(view);
    if (initialSource && key && initialSource.scope === key) ops.useSource(initialSource);
    function tabs() {
      return ['design', 'recipes', 'work', 'inbox', 'materials'].filter(id => id === 'design' ? status?.canDesign : id === 'recipes' ? status?.canDesign : id === 'work' ? can('runs') : id === 'inbox' ? can('inbox') : can('materials'));
    }
    function chrome() {
      top.replaceChildren();
      const brand = el('div', 'ww-brand');
      const face = el('img');
      face.src = faceSrc;
      face.alt = '';
      face.width = 40;
      face.height = 40;
      brand.append(face, el('strong', '', word('workflows')));
      const tools = el('div', 'ww-tools'),
        audio = keyButton('sound', () => {
          sound = !sound;
          try {
            localStorage.setItem('wf.workflow.sounds', sound ? 'on' : 'off');
          } catch {}
          gesture();
          if (sound) tone('connect');
          chrome();
        });
      audio.setAttribute('aria-pressed', String(sound));
      tools.append(audio, keyButton('help', () => view.help(tab === 'design' ? 'workflowDesign' : tab === 'recipes' ? 'materials' : tab === 'materials' ? 'materialTotals' : 'runs')));
      if (typeof onClose === 'function') tools.append(keyButton('close', () => { if (canLeave()) onClose(); }));
      top.append(brand, tools);
      nav.setAttribute('aria-label', word('workflows'));
      nav.replaceChildren();
      for (const id of tabs()) {
        const b = keyButton(id, () => go(id));
        b.dataset.tab = id;
        b.setAttribute('aria-current', id === tab ? 'page' : 'false');
        nav.append(b);
      }
    }
    function draw() {
      if (!live) return;
      editor.rememberView?.();
      const active = doc.activeElement;
      let focus;
      if (active && host.contains(active)) {
        const stage = active.closest('[data-stage-id]');
        if (stage) focus = {stage: stage.dataset.stageId, port: active.classList.contains('ww-port')};
        else for (const attr of ['workflowFocus', 'workflowAction']) if (active.dataset[attr]) {
          const nodes = [...host.querySelectorAll('[data-' + attr.replace(/[A-Z]/g, c => '-' + c.toLowerCase()) + ']')].filter(n => n.dataset[attr] === active.dataset[attr]);
          focus = {attr, value: active.dataset[attr], index: nodes.indexOf(active)};
          break;
        }
      }
      chrome();
      body.replaceChildren();
      if (!now() || !status) {
        body.append(el('p', 'ww-empty', word(loading ? 'loading' : 'unavailable')));
        return;
      }
      if (!online()) body.append(el('p', 'ww-offline ww-warning', word('offlineDraft')));
      if (currentLoads) {
        body.append(el('p', 'ww-empty', word('loading')));
        return;
      }
      if (tab === 'design') editor.draw();else if (tabs().includes(tab)) ops.draw(tab);else body.append(el('p', 'ww-empty', word('unavailable')));
      editor.restoreView?.();
      if (focus?.stage) {
        const stage = [...body.querySelectorAll('[data-stage-id]')].find(n => n.dataset.stageId === focus.stage);
        stage?.querySelector(focus.port ? '.ww-port' : '.ww-node-main,button')?.focus({preventScroll:true});
      } else if (focus) {
        const name = 'data-' + focus.attr.replace(/[A-Z]/g, c => '-' + c.toLowerCase());
        [...host.querySelectorAll('[' + name + ']')].filter(n => n.dataset[focus.attr] === focus.value)[focus.index]?.focus({preventScroll:true});
      }
    }
    async function go(next, force = false) {
      if (!now() || !status) return false;
      if (!tabs().includes(next)) next = tabs()[0];
      tab = next;
      note();
      const ticket = ++serial;
      currentLoads = ticket;
      draw();
      try {
        if (!online()) return false;
        if (tab === 'design') await editor.load();else if (tab) await ops.load(tab, force);
        return now() && ticket === serial;
      } catch (error) {
        if (ticket === serial && now()) warn(error);
        return false;
      } finally {
        if (ticket === serial) {
          currentLoads = 0;
          draw();
        }
      }
    }
    async function refresh() {
      const ticket = ++serial;
      loading = true;
      draw();
      try {
        if (!now() || !online()) { resolveReady(false); return; }
        const s = await request('status');
        if (ticket !== serial || s.workspaceId !== access.getWorkspaceId()) { resolveReady(false); return; }
        status = s;
        if (pendingRecipe) {
          if (pendingRecipe.scope === key && status.canDesign && ops.useRecipe(pendingRecipe.recipe)) tab = 'recipes';
          pendingRecipe = null;
        }
        loading = false;
        resolveReady(await go(tab, true));
      } catch (error) {
        resolveReady(false);
        if (now() && ticket === serial) warn(error);
      } finally {
        if (ticket === serial) {
          loading = false;
          draw();
        }
      }
    }
    function purge() {
      resolveReady(false);
      epoch++;
      serial++;
      currentLoads = 0;
      status = null;
      busy = false;
      loading = false;
      body.inert = false;
      host.removeAttribute('aria-busy');
      pendingIds.clear();
      pendingRecipe = null;
      editor.clear();
      ops.clear();
      note();
      body.replaceChildren();
      nav.replaceChildren();
    }
    function session() {
      const next = identity();
      if (next === key) {
        draw();
        if (next && online()) refresh();
        return;
      }
      purge();
      key = next;
      draw();
      if (key && online()) refresh();
    }
    function hasUnsavedChanges() { return !!(busy || editor.hasUnsavedChanges?.() || ops.hasUnsavedChanges?.()); }
    function canLeave() {
      if (busy) { note(word('waitSaving'), true); return false; }
      return !hasUnsavedChanges() || !!root.confirm?.(word('leaveDraft'));
    }
    function beforeUnload(event) { if (hasUnsavedChanges()) { event.preventDefault(); event.returnValue = ''; } }
    let unsubscribe;
    function destroy() {
      live = false;
      purge();
      for (const ev of ['wf-cloud-session-change', 'wf-account-access-change', 'offline', 'online']) root.removeEventListener(ev, session);
      observer.disconnect();
      unsubscribe?.();
      root.removeEventListener('beforeunload', beforeUnload);
      try {
        context?.close()?.catch(() => {});
      } catch {}
      host.remove();
    }
    const observer = new MutationObserver(session);
    observer.observe(doc.documentElement, {
      attributes: true,
      attributeFilter: ['data-wf-account-state']
    });
    for (const ev of ['wf-cloud-session-change', 'wf-account-access-change', 'offline', 'online']) root.addEventListener(ev, session);
    if (access.subscribe) unsubscribe = access.subscribe(session);
    root.addEventListener('beforeunload', beforeUnload);
    refresh();
    return {
      ready,
      dispose: destroy,
      refresh,
      go,
      updateLanguage: draw,
      hasUnsavedChanges,
      canLeave,
      openRecipeDraft(recipe) {
        if (!now() || !status?.canDesign || !canLeave()) return false;
        if (!ops.useRecipe?.(recipe)) return false;
        void go('recipes');
        return true;
      },
      openSource(source) {
        if (!source || source.scope !== identity() || !now() || !canLeave()) return false;
        ops.useSource(source);
        go('work');
        return true;
      }
    };
  }
  let page,
    instance,
    initial = 'design',
    incoming = null,
    incomingRecipe = null,
    preparation = 0;
  const titles = Object.fromEntries(C.languages.map(l => [l, C.word('workflows', l)]));
  if (root.WFOperations && root.WFAccountPolicy?.permissionForRoute('workflows')) {
    page = root.WFOperations.register({
      id: 'workflows',
      title: titles,
      subtitle: {},
      icon: 'factory',
      parent: 'dashboard',
      onEnter() {
        const selected = incoming;
        const recipe = incomingRecipe;
        incoming = null;
        incomingRecipe = null;
        if (!instance) instance = mount(page.body, {
          initialTab: initial,
          initialSource: selected,
          initialRecipe: recipe
        });else if (recipe) recipe.accepted = instance.openRecipeDraft(recipe.recipe);else if (selected) instance.openSource(selected);else instance.go(initial);
      },
      onLanguage: () => instance?.updateLanguage()
    });
    if (page) {
      const showPage = root.showPage;
      if (typeof showPage === 'function') root.showPage = function (id, ...args) {
        if (id !== 'workflows' && page.page.classList.contains('active') && instance && !instance.canLeave()) {
          root.history?.replaceState({...root.history.state, page:'workflows'}, '', '#workflows');
          return false;
        }
        return showPage.call(this, id, ...args);
      };
      root.WFAppUpdates?.registerGuard?.('workflows', () => !!instance?.hasUnsavedChanges());
      new MutationObserver(() => {
        if (!page.page.classList.contains('active') && instance && !instance.hasUnsavedChanges()) {
          instance.dispose();
          instance = null;
        }
      }).observe(page.page, {
        attributes: true,
        attributeFilter: ['class']
      });
    }
  }
  root.WFFlowWorkspace = {
    mount,
    hasUnsavedChanges: () => !!instance?.hasUnsavedChanges(),
    canLeave: () => !instance || instance.canLeave(),
    async prepareRecipeDraft(recipe) {
      const captured = scope(), before = instance, ticket = ++preparation;
      if (!page || !captured || navigator.onLine === false || root.WFCloud?.getSnapshot?.().role !== 'owner' || before && !before.canLeave()) return false;
      const holder = el('div', 'ww-staged-workspace'); holder.hidden = true; page.body.append(holder);
      const staged = mount(holder, {initialTab:'recipes'});
      let accepted = false;
      try {
        if (!await staged.ready || ticket !== preparation || captured !== scope() || instance !== before || !staged.openRecipeDraft(recipe)) return false;
        initial = 'recipes'; incoming = incomingRecipe = null; instance = staged; holder.hidden = false;
        root.WFOperations?.open('workflows');
        if (!page.page.classList.contains('active') || captured !== scope()) { instance = before; return false; }
        accepted = true; before?.dispose(); staged.updateLanguage(); return true;
      } finally {
        if (!accepted) { if (instance === staged) instance = before; staged.dispose(); holder.remove(); }
      }
    },
    openRecipeDraft(recipe) {
      const current = scope();
      if (!instance || !current || navigator.onLine === false || root.WFCloud?.getSnapshot?.().role !== 'owner') return false;
      const packet = {scope: current, recipe: structuredClone(recipe), accepted: false};
      incomingRecipe = packet; incoming = null; initial = 'recipes';
      const ok = root.WFOperations?.open('workflows') || false;
      incomingRecipe = null;
      return ok && packet.accepted && (!page || page.page.classList.contains('active'));
    },
    open(tab = 'design') {
      incoming = null;
      incomingRecipe = null;
      initial = tab;
      return root.WFOperations?.open('workflows') || false;
    },
    openSource({
      kind,
      id
    } = {}) {
      const key = scope();
      id = root.WFFlowOperationsUI.normalizeSourceId(kind, id);
      if (!key || id == null || navigator.onLine === false) return false;
      incoming = {
        scope: key,
        kind,
        id
      };
      initial = 'work';
      const ok = root.WFOperations?.open('workflows') || false;
      incoming = null;
      return ok;
    }
  };
})(window);
