/* Workflow designer. The diagram and ordered editor share one persisted graph. */
(function (root) {
  'use strict';

  function create(v) {
    const {
        el,
        word: w,
        keyButton: k,
        button: button,
        section,
        field,
        input,
        pick,
        check
      } = v,
      core = root.WowWorkflowCore;
    let items = [],
      draft = null,
      base = '',
      selected = '',
      mode = 'board',
      wizard = null,
      triggerDraft = 'manual',
      replace = null,
      connectFrom = '',
      when = 'otherwise',
      inspecting = false,
      preview = false;
    let conflicted = false,
      pulseUntil = 0,
      undo = [],
      redo = [],
      facts = {
        hasMaterials: true,
        materialsUnresolved: false
      },
      deptDraft = null,
      deptRev = 0,
      issues = [],
      adding = false;
    const assigned = ['task', 'materialReview', 'notify'],
      clone = structuredClone;
    function clear() {
      items = [];
      draft = null;
      base = '';
      selected = '';
      undo = [];
      redo = [];
      wizard = null;
      replace = null;
      connectFrom = '';
      preview = false;
      deptDraft = null;
      issues = [];
      adding = false;
    }
    async function load() {
      const result = await v.request('definitions');
      items = result.items || [];
      if (!draft && !wizard && items.length) select(items[0]);
    }
    function select(item) {
      conflicted = false;
      draft = clone(item);
      base = signature();
      selected = draft.graph.nodes[0]?.id || '';
      undo = [];
      redo = [];
      connectFrom = '';
      wizard = null;
      preview = false;
      issues = [];
      adding = false;
    }
    function signature() {
      return draft ? JSON.stringify([draft.title, draft.graph]) : '';
    }
    function dirty() {
      return !!draft && (!draft.revision || signature() !== base);
    }
    function point() {
      undo.push({
        title: draft.title,
        graph: clone(draft.graph)
      });
      if (undo.length > 40) undo.shift();
      redo = [];
      issues = [];
      preview = false;
    }
    function change(fn) {
      point();
      fn();
      v.redraw();
    }
    function resetEditor(act) {
      if (dirty()) {
        replace = act;
        v.redraw();
      } else act();
    }
    function starter() {
      const domain = root.WFLabelTranslationUI?.fallback?.().domain;
      const template = {
        'furniture-hardware': 'hardware',
        'sofa-manufacturing': 'sofa',
        kitchens: 'kitchen',
        'furniture-retail': 'retail',
        'bedroom-manufacturing': 'bedroom'
      }[domain] || 'general';
      return {
        template,
        title: w(template),
        trigger: 'manual'
      };
    }
    function goWizard() {
      wizard = starter();
      deptDraft = null;
      replace = null;
      v.redraw();
    }
    function templateGraph(id) {
      const graph = core.template(id);
      for (const node of graph.nodes) node.label = w(node.label);
      return graph;
    }
    function newDraft() {
      if (!wizard.title.trim()) return;
      const graph = templateGraph(wizard.template);
      graph.trigger = wizard.trigger;
      select({
        id: crypto.randomUUID(),
        title: wizard.title.trim(),
        revision: 0,
        publishedRevision: 0,
        graph
      });
      v.redraw();
    }
    function current() {
      return draft?.graph.nodes.find(n => n.id === selected);
    }
    function undoStep(reverse) {
      const from = reverse ? redo : undo,
        to = reverse ? undo : redo;
      if (!from.length) return;
      to.push({
        title: draft.title,
        graph: clone(draft.graph)
      });
      Object.assign(draft, from.pop());
      if (!current()) selected = draft.graph.nodes[0]?.id;
      issues = [];
      preview = false;
      connectFrom = '';
      v.redraw();
    }
    function recordText(node, target, key, max = 160) {
      node.maxLength = max;
      let captured = false;
      node.onfocus = () => {
        captured = false;
      };
      node.oninput = () => {
        if (!captured) {
          point();
          captured = true;
        }
        target[key] = node.value;
        const badge = v.body.querySelector('.ww-save-state');
        if (badge) badge.textContent = w(dirty() ? 'unsaved' : draft.revision === draft.publishedRevision ? 'active' : 'draft');
        const back = v.body.querySelector('[data-workflow-undo]'),
          forward = v.body.querySelector('[data-workflow-redo]');
        if (back) back.disabled = !undo.length;
        if (forward) forward.disabled = !redo.length;
        const label = [...v.body.querySelectorAll('[data-stage-id]')].find(x => x.dataset.stageId === target.id)?.querySelector('.ww-node-name');
        if (label) label.textContent = node.value;
      };
    }
    function validate() {
      const result = core.validateGraph(draft.graph);
      issues = result.errors || [];
      return result.ok;
    }
    function message(code) {
      return w(code === 'INVALID_RECIPIENTS' ? 'needRecipient' : code === 'INVALID_BRANCHES' ? 'badBranch' : code === 'CYCLE' ? 'noCycle' : code === 'INVALID_NODE' || code === 'INVALID_GRAPH' ? 'invalid' : 'noRoute');
    }
    function route(from, to, condition) {
      const g = draft.graph,
        source = g.nodes.find(n => n.id === from),
        target = g.nodes.find(n => n.id === to);
      if (!source || !target || from === to || source.type === 'finish' || target.type === 'start') {
        v.note(w('noRoute'), true);
        return;
      }
      pulseUntil = performance.now() + 480;
      change(() => {
        if (source.type === 'decision') {
          g.edges = g.edges.filter(edge => edge.from !== from || edge.when !== condition);
          const edge = {
              from,
              to,
              when: condition
            },
            last = g.edges.findIndex(e => e.from === from && e.when === 'otherwise');
          if (condition !== 'otherwise' && last >= 0) g.edges.splice(last, 0, edge);else g.edges.push(edge);
        } else {
          g.edges = g.edges.filter(edge => edge.from !== from);
          g.edges.push({
            from,
            to
          });
        }
        connectFrom = '';
        selected = from;
      });
      v.tone('connect');
    }
    function choose(id) {
      if (connectFrom) route(connectFrom, id, when);else {
        selected = id;
        inspecting = true;
        v.redraw();
      }
    }
    function beginConnect(id) {
      if (connectFrom === id) {
        connectFrom = '';
        v.redraw();
        return;
      }
      selected = id;
      connectFrom = id;
      when = current().type === 'decision' ? 'materialsUnresolved' : 'otherwise';
      inspecting = true;
      v.redraw();
      v.note(w('connectHint'));
    }
    function addStage(type) {
      const graph = draft.graph,
        origin = current(),
        node = {
          id: 'n-' + crypto.randomUUID(),
          type,
          label: w(type)
        };
      if (assigned.includes(type)) node.recipients = [{
        kind: 'owner'
      }];
      change(() => {
        graph.nodes.push(node);
        if (origin && origin.type !== 'finish' && origin.type !== 'decision') {
          const outgoing = graph.edges.find(e => e.from === origin.id);
          if (outgoing && type !== 'finish') {
            const next = outgoing.to;
            outgoing.to = node.id;
            graph.edges.push({
              from: node.id,
              to: next,
              ...(type === 'decision' ? {
                when: 'otherwise'
              } : {})
            });
          } else if (!outgoing) graph.edges.push({
            from: origin.id,
            to: node.id
          });
        }
        selected = node.id;
        adding = false;
        inspecting = true;
      });
    }
    function removeStage() {
      const node = current();
      if (!node || node.type === 'start') return;
      change(() => {
        const g = draft.graph,
          out = g.edges.filter(e => e.from === node.id),
          incoming = g.edges.filter(e => e.to === node.id);
        g.edges = g.edges.filter(e => e.from !== node.id && e.to !== node.id);
        if (out.length === 1) for (const e of incoming) if (e.from !== out[0].to) g.edges.push({
          ...e,
          to: out[0].to
        });
        g.nodes = g.nodes.filter(n => n.id !== node.id);
        if (g.layout) delete g.layout[node.id];
        selected = g.nodes[0]?.id;
      });
    }
    function linear() {
      const p = core.preview(draft.graph, facts);
      return p.ok && p.steps.length === draft.graph.nodes.length && !draft.graph.nodes.some(n => n.type === 'decision') ? p.steps.map(n => n.id) : null;
    }
    function reorder(id, delta) {
      const order = linear(),
        i = order?.indexOf(id),
        j = i + delta;
      if (!order || i < 1 || j < 1 || j >= order.length - 1) return;
      change(() => {
        [order[i], order[j]] = [order[j], order[i]];
        const g = draft.graph;
        g.nodes = order.map(key => g.nodes.find(n => n.id === key));
        g.edges = order.slice(1).map((to, k) => ({
          from: order[k],
          to
        }));
        delete g.layout;
      });
    }
    function renderWizard() {
      const choices = el('div', 'ww-presets');
      for (const id of core.templateKeys) {
        const b = button(w(id), () => {
          if (wizard.title === w(wizard.template)) wizard.title = w(id);
          wizard.template = id;
          v.redraw();
        }, id === 'general' ? 'design' : id === 'retail' ? 'work' : 'materials');
        const glyph = {
          hardware: 'hardware-hinge',
          sofa: 'sofa',
          kitchen: 'kitchen-cabinet',
          retail: 'store',
          bedroom: 'bedroom-wardrobe',
          general: 'building-2'
        }[id];
        if (root.WFLabelBusinessIcons?.has(glyph)) {
          const symbol = el('span', 'ww-preset-icon');
          symbol.innerHTML = root.WFLabelBusinessIcons.svg(glyph);
          b.firstElementChild.replaceWith(symbol);
        }
        b.dataset.template = id;
        b.setAttribute('aria-pressed', String(wizard.template === id));
        choices.append(b);
      }
      const title = input(wizard.title, value => wizard.title = value),
        actions = el('div', 'ww-actions');
      actions.append(k('create', newDraft, 'add', 'ww-primary'));
      if (draft || items.length) actions.append(k('cancel', () => {
        wizard = null;
        v.redraw();
      }, 'close'));
      v.body.append(section(w('choose'), el('p', 'ww-muted', w('wizard')), choices, field(w('title'), title), field(w('trigger'), pick(w('trigger'), core.triggers.map(id => [id, w(id)]), wizard.trigger, id => {
        wizard.trigger = id;
        v.redraw();
      })), actions));
    }
    function renderDept() {
      const list = el('div', 'ww-stack');
      for (const d of deptDraft) {
        const name = input(d.label, value => d.label = value, 80),
          row = el('fieldset', 'ww-subsection');
        row.append(el('legend', '', w('department')), field(w('name'), name));
        const members = el('div', 'ww-checks');
        for (const a of v.status.accounts || []) {
          members.append(check(a.name, d.accountIds.includes(a.id), on => {
            d.accountIds = on ? [...new Set([...d.accountIds, a.id])] : d.accountIds.filter(id => id !== a.id);
          }));
        }
        row.append(el('span', 'ww-label', w('members')), members, k('remove', () => {
          deptDraft = deptDraft.filter(x => x !== d);
          v.redraw();
        }, 'remove'));
        list.append(row);
      }
      const bar = el('div', 'ww-actions');
      bar.append(k('add', () => {
        deptDraft.push({
          id: crypto.randomUUID(),
          label: '',
          accountIds: []
        });
        v.redraw();
      }, 'add'), k('saveChanges', () => {
        if (deptDraft.some(d => !d.label.trim())) return v.note(w('name'), true);
        return v.mutate('departments.save', {
          expectedRevision: deptRev,
          departments: clone(deptDraft)
        }, result => {
          v.status.departments = clone(deptDraft);
          v.status.departmentRevision = result.revision;
          deptDraft = null;
          v.redraw();
        });
      }, 'save', 'ww-primary'), k('cancel', () => {
        deptDraft = null;
        v.redraw();
      }, 'close'));
      v.body.append(section(w('departments'), list, bar));
    }
    function inspector() {
      const n = current();
      if (!n) return el('aside');
      const aside = el('aside', 'ww-inspector');
      aside.dataset.inspector = n.id;
      const head = el('div', 'ww-inspector-title');
      head.append(v.icon(n.type), el('h3', '', w(n.type)));
      aside.append(head);
      const label = input(n.label);
      recordText(label, n, 'label');
      aside.append(field(w('stageName'), label));
      if (n.type !== 'start' && n.type !== 'finish') aside.append(field(w('type'), pick(w('type'), core.nodeTypes.filter(x => !['start', 'finish'].includes(x)).map(x => [x, w(x)]), n.type, value => change(() => {
        n.type = value;
        if (assigned.includes(value)) n.recipients ||= [{
          kind: 'owner'
        }];else delete n.recipients;
        for (const e of draft.graph.edges.filter(e => e.from === n.id)) {
          if (value === 'decision') e.when = 'otherwise';else delete e.when;
        }
      }))));
      if (assigned.includes(n.type)) {
        const recipients = el('fieldset', 'ww-recipients');
        recipients.append(el('legend', '', w('recipients')));
        const options = [[{
          kind: 'owner'
        }, w('owner')], ...(v.status.departments || []).map(d => [{
          kind: 'department',
          id: d.id
        }, d.label]), ...(v.status.accounts || []).map(a => [{
          kind: 'account',
          id: a.id
        }, a.name])];
        for (const [who, label] of options) {
          const same = item => item.kind === who.kind && item.id === who.id;
          recipients.append(check(label, n.recipients?.some(same), on => change(() => {
            n.recipients = (n.recipients || []).filter(r => !same(r));
            if (on) n.recipients.push(who);
          })));
        }
        aside.append(recipients);
        if (n.type === 'notify') {
          const channels = el('details', 'ww-card-details');
          channels.append(el('summary', '', w('services')));
          for (const key of ['inApp', 'push', 'email', 'whatsapp', 'phone']) channels.append(el('p', 'ww-muted', w(key) + ' · ' + w(v.status.channels?.[key] === true ? 'channelAvailable' : 'channelUnavailable')));
          aside.append(el('small', 'ww-muted', w('channelHint')), channels);
        }
      }
      if (n.type !== 'finish') {
        const available = draft.graph.nodes.filter(t => t.id !== n.id && t.type !== 'start').map(t => [t.id, t.label]);
        for (const cond of n.type === 'decision' ? core.conditions : ['otherwise']) {
          const edge = draft.graph.edges.find(e => e.from === n.id && (n.type !== 'decision' || e.when === cond));
          aside.append(field(n.type === 'decision' ? w(cond) : w('next'), pick(w('next'), available, edge?.to, to => route(n.id, to, cond))));
        }
        aside.append(k('connect', () => beginConnect(n.id), 'connect'));
      }
      for (const error of issues.filter(e => e.nodeId === n.id)) aside.append(el('p', 'ww-warning', message(error.code)));
      if (n.type !== 'start') aside.append(k('remove', removeStage, 'remove'));
      return aside;
    }
    function drawBoard() {
      const g = draft.graph,
        viewport = el('div', 'ww-viewport'),
        board = el('div', 'ww-board');
      viewport.tabIndex = 0;
      viewport.setAttribute('aria-label', w('board'));
      board.dir = 'ltr';
      if (performance.now() < pulseUntil) board.classList.add('ww-just-connected');
      viewport.append(board);
      const ns = 'http://www.w3.org/2000/svg',
        svg = document.createElementNS(ns, 'svg');
      svg.setAttribute('aria-hidden', 'true');
      svg.classList.add('ww-lines');
      board.append(svg);
      const points = {},
        width = 170,
        height = 76,
        rtl = v.locale() === 'ar';
      const parentWidth = v.body.clientWidth - 32,
        available = Math.max(208, parentWidth - (matchMedia('(min-width:851px)').matches ? 265 : 0));
      const columns = Math.min(4, Math.max(1, Math.floor((available - 20) / 208)));
      const stride = columns === 1 ? 0 : Math.min(258, Math.max(199, (available - width - 56) / (columns - 1)));
      const inset = Math.max(22, Math.round((available - (width + (columns - 1) * stride)) / 2));
      g.nodes.forEach((n, i) => {
        const row = Math.floor(i / columns),
          index = i % columns,
          col = row % 2 === 0 !== rtl ? index : columns - 1 - index;
        points[n.id] = g.layout?.[n.id] || {
          x: Math.round(inset + col * stride),
          y: 25 + row * 116
        };
      });
      function lines() {
        const px = Math.max(available, ...Object.values(points).map(p => p.x + width + 44)),
          py = Math.max(255, ...Object.values(points).map(p => p.y + height + 44));
        board.style.width = px + 'px';
        board.style.height = py + 'px';
        svg.setAttribute('viewBox', '0 0 ' + px + ' ' + py);
        svg.replaceChildren();
        for (const edge of g.edges) {
          const a = points[edge.from],
            b = points[edge.to];
          if (!a || !b) continue;
          const dx = b.x - a.x,
            dy = b.y - a.y,
            horiz = Math.abs(dx) > Math.abs(dy),
            sign = Math.sign(horiz ? dx : dy) || 1;
          const x1 = a.x + width / 2 + (horiz ? sign * width / 2 : 0),
            x2 = b.x + width / 2 - (horiz ? sign * width / 2 : 0),
            y1 = a.y + height / 2 + (horiz ? 0 : sign * height / 2),
            y2 = b.y + height / 2 - (horiz ? 0 : sign * height / 2);
          const path = document.createElementNS(ns, 'path'),
            bend = Math.max(24, Math.min(100, Math.abs(horiz ? x2 - x1 : y2 - y1) / 2));
          path.setAttribute('d', 'M' + x1 + ' ' + y1 + ' C' + [x1 + (horiz ? sign * bend : 0), y1 + (horiz ? 0 : sign * bend), x2 - (horiz ? sign * bend : 0), y2 - (horiz ? 0 : sign * bend), x2, y2].join(' '));
          svg.append(path);
          const arrow = document.createElementNS(ns, 'path');
          arrow.setAttribute('d', horiz ? 'M' + (x2 - 6 * sign) + ' ' + (y2 - 4) + 'l' + 6 * sign + ' 4 -' + 6 * sign + ' 4' : 'M' + (x2 - 4) + ' ' + (y2 - 6 * sign) + 'l4 ' + 6 * sign + ' 4 ' + -6 * sign);
          if (horiz) arrow.setAttribute('d', 'M' + (x2 - 6 * sign) + ' ' + (y2 - 4) + 'L' + x2 + ' ' + y2 + ' ' + (x2 - 6 * sign) + ' ' + (y2 + 4));
          svg.append(arrow);
        }
      }
      for (const n of g.nodes) {
        const card = el('div', 'ww-node');
        card.dataset.stageId = n.id;
        card.dataset.type = n.type;
        card.dataset.selected = String(n.id === selected);
        card.dataset.invalid = String(issues.some(e => e.nodeId === n.id));
        card.dir = rtl ? 'rtl' : 'ltr';
        const b = button('', () => {
          if (!b.dragged) choose(n.id);
        });
        b.className = 'ww-node-main';
        b.replaceChildren(v.icon(n.type), el('span', 'ww-node-name', n.label));
        b.setAttribute('aria-label', w(n.type) + ' · ' + n.label);
        card.append(b);
        function position() {
          card.style.left = points[n.id].x + 'px';
          card.style.top = points[n.id].y + 'px';
        }
        position();
        let drag = null;
        b.onpointerdown = e => {
          if (e.button !== 0 || connectFrom) return;
          b.dragged = false;
          drag = {
            id: e.pointerId,
            x: e.clientX,
            y: e.clientY,
            original: {
              ...points[n.id]
            }
          };
          b.setPointerCapture?.(e.pointerId);
        };
        b.onpointermove = e => {
          if (!drag || e.pointerId !== drag.id) return;
          const dx = e.clientX - drag.x,
            dy = e.clientY - drag.y;
          if (!b.dragged && Math.abs(dx) + Math.abs(dy) < 7) return;
          b.dragged = true;
          points[n.id] = {
            x: Math.max(0, Math.min(3980, Math.round(drag.original.x + dx))),
            y: Math.max(0, Math.min(3980, Math.round(drag.original.y + dy)))
          };
          position();
          lines();
        };
        b.onpointerup = e => {
          if (!drag || e.pointerId !== drag.id) return;
          drag = null;
          if (b.dragged && v.now()) {
            point();
            g.layout = {
              ...g.layout,
              [n.id]: {
                ...points[n.id]
              }
            };
            selected = n.id;
            setTimeout(() => {
              if (v.now() && board.isConnected) v.redraw();
            }, 0);
          }
        };
        b.onpointercancel = () => {
          if (drag) {
            points[n.id] = drag.original;
            position();
            lines();
          }
          drag = null;
          b.dragged = false;
        };
        if (n.type !== 'finish') {
          const pin = k('connect', () => beginConnect(n.id), 'connect', 'ww-port');
          pin.setAttribute('aria-label', w('connect') + ' · ' + n.label);
          let start = null;
          pin.onpointerdown = e => {
            start = [e.clientX, e.clientY];
            pin.setPointerCapture?.(e.pointerId);
          };
          pin.onpointerup = e => {
            if (!start) return;
            const moved = Math.abs(start[0] - e.clientX) + Math.abs(start[1] - e.clientY) > 8;
            start = null;
            if (!moved) return;
            const target = document.elementFromPoint(e.clientX, e.clientY)?.closest('[data-stage-id]');
            if (target && v.now()) route(n.id, target.dataset.stageId, n.type === 'decision' ? 'materialsUnresolved' : 'otherwise');
          };
          pin.onpointercancel = () => {
            start = null;
          };
          card.append(pin);
        }
        board.append(card);
      }
      lines();
      return viewport;
    }
    function drawList() {
      const list = el('ol', 'ww-ordered'),
        order = linear(),
        nodes = order ? order.map(id => draft.graph.nodes.find(n => n.id === id)) : draft.graph.nodes;
      for (const n of nodes) {
        const row = el('li', 'ww-list-row');
        row.dataset.stageId = n.id;
        const b = button(n.label, () => choose(n.id), n.type);
        b.setAttribute('aria-pressed', String(n.id === selected));
        row.append(b);
        if (order && n.type !== 'start' && n.type !== 'finish') {
          for (const [key, d] of [['earlier', -1], ['later', 1]]) {
            const move = k(key, () => reorder(n.id, d));
            move.disabled = order.indexOf(n.id) + d < 1 || order.indexOf(n.id) + d >= order.length - 1;
            row.append(move);
          }
        }
        list.append(row);
      }
      return list;
    }
    function draw() {
      if (replace) {
        const act = replace;
        v.body.append(section(w('unsaved'), k('discard', () => {
          replace = null;
          act();
        }, 'remove'), k('cancel', () => {
          replace = null;
          v.redraw();
        }, 'close')));
        return;
      }
      if (deptDraft) {
        renderDept();
        return;
      }
      const header = el('div', 'ww-actions');
      header.append(k('newFlow', () => resetEditor(goWizard), 'add', 'ww-primary'), k('departments', async () => {
        try {
          const s = await v.request('status', {}, () => v.tab === 'design');
          if (!s.canDesign) return;
          v.status.departments = s.departments;
          v.status.accounts = s.accounts;
          v.status.departmentRevision = s.departmentRevision;
          deptDraft = clone(s.departments || []);
          deptRev = s.departmentRevision;
          v.redraw();
        } catch (error) {
          if (v.now()) v.warn(error);
        }
      }));
      if (items.length) header.append(pick(w('workflows'), items.map(i => [i.id, i.title]), draft?.id, id => resetEditor(() => {
        select(items.find(x => x.id === id));
        v.redraw();
      })));
      v.body.append(header);
      if (wizard || !draft) {
        if (!wizard) wizard = starter();
        renderWizard();
        return;
      }
      const title = input(draft.title);
      recordText(title, draft, 'title');
      const head = el('div', 'ww-design-head'),
        badge = el('span', 'ww-save-state', w(dirty() ? 'unsaved' : draft.revision === draft.publishedRevision ? 'active' : 'draft'));
      head.append(field(w('title'), title), badge, field(w('trigger'), pick(w('trigger'), core.triggers.map(t => [t, w(t)]), draft.graph.trigger, t => change(() => draft.graph.trigger = t))));
      if (draft.publishedRevision) head.append(el('small', '', w('published') + ' ' + draft.publishedRevision));
      v.body.append(head);
      const actions = el('div', 'ww-actions');
      for (const [m, s] of [['board', 'board'], ['list', 'list']]) {
        const b = k(m, () => {
          mode = m;
          v.redraw();
        }, s);
        b.setAttribute('aria-pressed', String(mode === m));
        actions.append(b);
      }
      const back = k('undo', () => undoStep(false)),
        forward = k('redo', () => undoStep(true));
      back.dataset.workflowUndo = '';
      forward.dataset.workflowRedo = '';
      back.disabled = !undo.length;
      forward.disabled = !redo.length;
      actions.append(back, forward, k('addStage', () => {
        adding = !adding;
        v.redraw();
      }, 'add'), k('preview', () => {
        preview = !preview;
        if (preview) pulseUntil = performance.now() + 480;
        validate();
        v.redraw();
      }));
      v.body.append(actions);
      if (adding) {
        const palette = el('div', 'ww-options ww-palette');
        for (const type of core.nodeTypes.filter(n => n !== 'start')) palette.append(button(w(type), () => addStage(type), type));
        v.body.append(palette);
      }
      if (connectFrom) {
        const bar = el('div', 'ww-connection');
        bar.append(el('span', '', w('connectHint')));
        if (current()?.type === 'decision') bar.append(pick(w('condition'), core.conditions.map(c => [c, w(c)]), when, x => {
          when = x;
          v.redraw();
        }));
        bar.append(k('cancel', () => {
          connectFrom = '';
          v.note();
          v.redraw();
        }, 'close'));
        v.body.append(bar);
      }
      v.body.append(el('p', 'ww-muted', w('editHint')));
      const frame = el('div', 'ww-frame');
      frame.append(mode === 'board' ? drawBoard() : drawList(), inspector());
      v.body.append(frame);
      if (preview) {
        const simulation = section(w('preview'), el('p', 'ww-muted', w('simulation')));
        for (const key of ['hasMaterials', 'materialsUnresolved']) simulation.append(check(w(key), facts[key], value => {
          facts[key] = value;
          v.redraw();
        }));
        const result = core.preview(draft.graph, facts);
        const chain = el('ol', 'ww-path');
        for (const step of result.steps) {
          const row = el('li', '', step.label);
          if (step.recipients.length) {
            const names = step.recipients.map(r => r.kind === 'owner' ? w('owner') : (r.kind === 'department' ? v.status.departments : v.status.accounts)?.find(a => a.id === r.id)?.[r.kind === 'department' ? 'label' : 'name'] || r.id);
            row.append(el('small', 'ww-preview-recipients', names.join(' · ')));
          }
          chain.append(row);
        }
        simulation.append(chain);
        v.body.append(simulation);
      }
      if (issues.length) {
        const errors = el('div', 'ww-errors');
        for (const problem of issues.slice(0, 12)) {
          const name = draft.graph.nodes.find(n => n.id === problem.nodeId)?.label;
          errors.append(button((name ? name + ' · ' : '') + message(problem.code), () => {
            if (name) {
              selected = problem.nodeId;
              v.redraw();
            }
            v.help('workflowRules', problem.code);
          }, 'help'));
        }
        v.body.append(errors);
      }
      if (conflicted) v.body.append(k('reloadSaved', () => resetEditor(async () => {
        try {
          const id = draft.id,
            r = await v.request('definitions', {}, () => v.tab === 'design');
          items = r.items || [];
          const saved = items.find(d => d.id === id);
          if (saved) select(saved);else {
            draft = null;
            goWizard();
          }
          v.note();
          v.redraw();
        } catch (error) {
          if (v.now()) v.warn(error);
        }
      }), 'refresh'));
      const failed = e => {
        if ((e?.code || e?.message) === 'CONFLICT') {
          conflicted = true;
          v.redraw();
        }
      };
      const savebar = el('div', 'ww-actions ww-savebar');
      savebar.append(k('save', () => {
        if (!draft.title.trim()) return v.note(w('title'), true);
        const incompleteRoutes=new Set(['START_COUNT','FINISH_REQUIRED','START_HAS_INPUT','INVALID_OUTPUT','UNREACHABLE','CYCLE','INVALID_BRANCHES']);
        issues=core.validateGraph(draft.graph).errors.filter(issue=>!incompleteRoutes.has(issue.code));
        if(issues.length){selected=issues[0].nodeId||selected;v.note(message(issues[0].code),true);v.redraw();return;}
        return v.mutate('definition.save', {
          id: draft.id,
          title: draft.title.trim(),
          graph: clone(draft.graph),
          expectedRevision: draft.revision
        }, r => {
          draft.revision = r.revision;
          draft.publishedRevision = r.publishedRevision;
          const entry = items.find(x => x.id === draft.id);
          if (entry) Object.assign(entry, clone(draft));else items.push(clone(draft));
          base = signature();
          conflicted = false;
          v.redraw();
        }, failed);
      }, 'save', 'ww-primary'), k('publish', () => {
        if (dirty()) return v.note(w('beforeActivate'), true);
        if (!validate()) {
          v.note(w('invalid'), true);
          v.redraw();
          return;
        }
        return v.mutate('definition.publish', {
          id: draft.id,
          expectedRevision: draft.revision
        }, r => {
          draft.publishedRevision = r.publishedRevision;
          items.find(x => x.id === draft.id).publishedRevision = r.publishedRevision;
          v.redraw();
        }, failed);
      }, 'publish'));
      v.body.append(savebar);
    }
    return {
      clear,
      load,
      draw
    };
  }
  root.WFFlowEditor = {
    create
  };
})(window);
