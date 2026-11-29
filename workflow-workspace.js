/* Tenant-scoped workflow workspace. Session and permission checks also run inside the cloud transport. */
(function (root) {
  'use strict';

  const doc = root.document,
    C = root.WFFlowCopy;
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
    edit: 'M5 15 16 4l4 4L9 19l-5 1z'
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
    if (navigator.onLine === false || doc.documentElement.dataset.wfAccountState !== 'ready' || !local || local.status !== 'active' || !c?.authenticated || !c.workspaceId || c.currentAccount?.id !== c.userId || c.currentAccount?.status !== 'active' || !Number.isSafeInteger(c.sessionVersion) || !Number.isSafeInteger(local.sessionVersion) || c.sessionVersion !== c.currentAccount.sessionVersion || c.role !== c.currentAccount.role || !Number.isSafeInteger(c.authGeneration)) return '';
    if (access.isRemote?.() ? local.id !== c.userId || local.role !== c.role || local.sessionVersion !== c.sessionVersion : !c.linkedOwner || local.role !== 'owner' || c.currentAccount.role !== 'owner') return '';
    return JSON.stringify([c.workspaceId, c.userId, c.sessionVersion, c.authGeneration, local.id, local.sessionVersion, local.role, local.permissions]);
  }
  const locale = () => C.languages.includes(doc.documentElement.lang) ? doc.documentElement.lang : 'en';
  function mount(container, {
    initialTab = 'design',
    initialSource = null
  } = {}) {
    let live = true,
      epoch = 0,
      key = scope(),
      status = null,
      tab = initialTab,
      serial = 0,
      busy = false,
      loading = false,
      feedback = '',
      feedbackError = false,
      context = null,
      sound = false;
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
      return live && host.isConnected && !!key && key === scope();
    }
    function can(action) {
      if (action === 'status') return true;
      if (!status) return false;
      if (action.startsWith('definition.') || action === 'departments.save' || action === 'recipe.save') return status.canDesign;
      if (action === 'definitions' || action === 'run.start' || action === 'source.preview' || action === 'run.cancel') return status.canStart || status.canDesign;
      if (action === 'runs' || action === 'run') return status.canViewRuns || status.canStart || status.canDesign;
      if (action === 'materials' || action === 'recipes') return status.canViewMaterials || status.canDesign;
      if (action === 'inbox') return status.canViewInbox || status.canEditTasks || status.canDesign;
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
      };
      assertAuthorized();
      const result = await root.WFCloud.request('workflow.' + action, payload, {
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
      return button(word(k), fn, symbol, cls);
    }
    function field(title, input) {
      const l = el(['INPUT','TEXTAREA','SELECT'].includes(input.tagName)?'label':'div', 'ww-field');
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
      note(word(code === 'CONFLICT' ? 'conflict' : code === 'ACCESS_DENIED' || code === 'AUTH_REQUIRED' ? 'unavailable' : 'error'), true);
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
        return root.WFOperations?.state?.()?.products || [];
      },
      get tickets() {
        return (root.WFOperations?.state?.()?.invoices || []).filter(i => root.WFManufacturingCore?.isTicket?.(i.manufacturingTicket));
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
      face.src = 'assets/mark-face.svg';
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
      chrome();
      body.replaceChildren();
      if (!now() || !status) {
        body.append(el('p', 'ww-empty', word(loading ? 'loading' : 'unavailable')));
        return;
      }
      if (currentLoads) {
        body.append(el('p', 'ww-empty', word('loading')));
        return;
      }
      if (tab === 'design') editor.draw();else if (tabs().includes(tab)) ops.draw(tab);else body.append(el('p', 'ww-empty', word('unavailable')));
    }
    async function go(next, force = false) {
      if (!now() || !status) return;
      if (!tabs().includes(next)) next = tabs()[0];
      tab = next;
      note();
      const ticket = ++serial;
      currentLoads = ticket;
      draw();
      try {
        if (tab === 'design') await editor.load();else if (tab) await ops.load(tab, force);
      } catch (error) {
        if (ticket === serial && now()) warn(error);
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
        if (!now()) return;
        const s = await request('status');
        if (ticket !== serial || s.workspaceId !== root.WFCloud.getSnapshot().workspaceId) return;
        status = s;
        loading = false;
        await go(tab, true);
      } catch (error) {
        if (now() && ticket === serial) warn(error);
      } finally {
        if (ticket === serial) {
          loading = false;
          draw();
        }
      }
    }
    function purge() {
      epoch++;
      serial++;
      currentLoads = 0;
      status = null;
      busy = false;
      loading = false;
      body.inert = false;
      host.removeAttribute('aria-busy');
      pendingIds.clear();
      editor.clear();
      ops.clear();
      note();
      body.replaceChildren();
      nav.replaceChildren();
    }
    function session() {
      const next = scope();
      if (next === key) return;
      purge();
      key = next;
      draw();
      if (key) refresh();
    }
    function destroy() {
      live = false;
      purge();
      for (const ev of ['wf-cloud-session-change', 'wf-account-access-change', 'offline', 'online']) root.removeEventListener(ev, session);
      observer.disconnect();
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
    refresh();
    return {
      dispose: destroy,
      refresh,
      go,
      updateLanguage: draw,
      openSource(source) {
        if (!source || source.scope !== scope() || !now()) return false;
        ops.useSource(source);
        go('work');
        return true;
      }
    };
  }
  let page,
    instance,
    initial = 'design',
    incoming = null;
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
        incoming = null;
        if (!instance) instance = mount(page.body, {
          initialTab: initial,
          initialSource: selected
        });else if (selected) instance.openSource(selected);else instance.go(initial);
      },
      onLanguage: () => instance?.updateLanguage()
    });
    if (page) {
      new MutationObserver(() => {
        if (!page.page.classList.contains('active') && instance) {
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
    open(tab = 'design') {
      incoming = null;
      initial = tab;
      return root.WFOperations?.open('workflows') || false;
    },
    openSource({
      kind,
      id
    } = {}) {
      const key = scope();
      id = root.WFFlowOperationsUI.normalizeSourceId(kind, id);
      if (!key || id == null) return false;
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
