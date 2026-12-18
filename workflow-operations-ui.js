/* Reviewed recipes, order snapshots and individual assignments. Amounts remain exact decimal strings. */
(function (root) {
  'use strict';

  const decimal = /^(?:0|[1-9]\d{0,17})(?:\.\d{1,6})?$/,
    positive = s => typeof s === 'string' && decimal.test(s) && /[1-9]/.test(s);
  function normalizeSourceId(kind, value) {
    if (kind === 'invoiceTicket') return root.WowWorkflowMaterialsCore.isRecordId(value) ? value : null;
    if (kind === 'galleryAcceptance' && typeof value === 'string' && /^[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}$/i.test(value)) return value.toLowerCase();
    return null;
  }
  function create(v) {
    const {
        el,
        word: w,
        keyButton: k,
        button,
        section,
        field,
        input,
        pick,
        check
      } = v,
      core = root.WowWorkflowMaterialsCore;
    let detailTicket = 0,
      data = {},
      draft = null,
      savedRecipe = null,
      requestDraft = null,
      detail = null,
      confirmCancel = false,
      scope = 0,
      selection = [],
      materialMode = 'allActive',
      validation = [],
      recipeBase = '',
      repairDraft = null,
      advanceDraft = null,
      replacementRecipe = null;
    const blankRequest = () => ({
      manualId: crypto.randomUUID(),
      definitionId: '',
      sourceKind: 'manual',
      sourceId: '',
      sourceType: 'textId',
      preview: null,
      lines: [],
      overrides: []
    });
    function useSource(source) {
      requestDraft = blankRequest();
      requestDraft.sourcePreset = {
        kind: source.kind,
        id: source.id
      };
      requestDraft.sourceKind = source.kind;
      requestDraft.sourceId = String(source.id);
      requestDraft.sourceType = typeof source.id === 'number' ? 'numberId' : 'textId';
    }
    function clear() {
      data = {};
      draft = null;
      requestDraft = null;
      detail = null;
      scope++;
      savedRecipe = null;
      selection = [];
      materialMode = 'allActive';
      confirmCancel = false;
      validation = [];
      recipeBase = '';
      repairDraft = null;
      advanceDraft = null;
      replacementRecipe = null;
    }
    const allowedStart = () => v.status.canStart || v.status.canDesign;
    const modelName = id => v.products.find(p => p.id === id)?.name || String(id ?? '—');
    const strip = r => ({
      productId: r.productId,
      variantKey: r.variantKey,
      yieldQuantity: r.yieldQuantity,
      yieldUnit: r.yieldUnit,
      components: r.components.map(c => ({
        id: c.id,
        catalogId: c.catalogId,
        label: c.label,
        quantity: c.quantity,
        unit: c.unit
      }))
    });
    function freshness(tab, id) {
      return v.now() && v.tab === tab && id === scope;
    }
    async function load(tab) {
      const id = ++scope;
      if (tab === 'recipes') {
        const result = await v.request('recipes');
        if (freshness(tab, id)) {
          data.recipes = result.items || [];
          data.catalog = result.catalog || [];
        }
      }
      if (tab === 'work') {
        const promises = [v.request('runs', {
          offset: 0
        })];
        if (allowedStart()) promises.push(v.request('definitions'));
        if (v.status.canViewMaterials || v.status.canDesign) promises.push(v.request('recipes'));
        const all = await Promise.all(promises);
        if (!freshness(tab, id)) return;
        data.runs = all[0].items || [];
        data.moreRuns = all[0].hasMore;
        let i = 1;
        if (allowedStart()) {
          data.definitions = (all[i++].items || []).filter(d => d.publishedRevision > 0 && d.publishedTrigger && d.publishedTitle);
          if (requestDraft?.definitionId && !requestDraft.heldRun) {
            const selected = data.definitions.find(d => d.id === requestDraft.definitionId);
            if (selected?.publishedTrigger !== requestDraft.sourceKind) {
              if (requestDraft.sourcePreset) useSource(requestDraft.sourcePreset);
              else requestDraft = null;
            }
          }
        }
        if (i < all.length) {
          data.recipes = all[i].items || [];
          data.catalog = all[i].catalog || [];
        }
        const reviewedId = detail?.run?.id;
        if (!reviewedId || repairDraft?.id !== reviewedId && advanceDraft?.id !== reviewedId) detail = null;
      }
      if (tab === 'inbox') {
        const result = await v.request('inbox', {
          offset: 0
        });
        if (freshness(tab, id)) {
          data.inbox = result.items || [];
          data.moreInbox = result.hasMore;
        }
      }
      if (tab === 'materials') {
        const mode = materialMode;
        const ids = selection.slice();
        const current = () => freshness(tab, id) && mode === materialMode &&
          ids.length === selection.length && ids.every((runId, i) => runId === selection[i]);
        const reads = [mode === 'selected' && !ids.length ? Promise.resolve(null) :
          v.request('materials', mode === 'selected' ? {runIds: ids} : {}, current)];
        if (v.status.canViewRuns || allowedStart()) reads.push(v.request('runs', {offset: 0}, current));
        try {
          const [result, runs] = await Promise.all(reads);
          if (!current()) return;
          data.materials = result;
          if (runs) {
            data.runs = runs.items;
            data.moreRuns = runs.hasMore;
          }
        } catch (error) {
          if (current()) throw error;
        }
      }
    }
    async function more(kind) {
      const tab = v.tab,
        id = scope,
        key = kind === 'runs' ? 'moreRuns' : 'moreInbox';
      try {
        const r = await v.request(kind, {
          offset: data[kind].length
        });
        if (freshness(tab, id)) {
          const ids = new Set(data[kind].map(row => row.id));
          data[kind].push(...r.items.filter(row => !ids.has(row.id)));
          data[key] = r.hasMore;
          v.redraw();
        }
      } catch (error) {
        if (freshness(tab, id)) v.warn(error);
      }
    }
    function newRecipe(id) {
      const product = v.products.find(p => p.id === id);
      if (!product) return;
      draft = core.seedRecipe(product);
      savedRecipe = null;
      recipeBase = '';
      replacementRecipe = null;
      validation = [];
      v.redraw();
    }
    function useRecipe(recipe) {
      if (!core.isRecordId(recipe?.productId) || !Array.isArray(recipe.components) || recipe.components.length > 500 ||
          !['variantKey','yieldQuantity','yieldUnit'].every(key => typeof recipe[key] === 'string' && recipe[key].length <= 128) ||
          !recipe.components.every(c => c && ['id','label','quantity','unit'].every(key => typeof c[key] === 'string' && c[key].length <= 180) &&
            (c.catalogId == null || typeof c.catalogId === 'string' && c.catalogId.length <= 128))) return false;
      draft = strip(structuredClone(recipe)); savedRecipe = null; recipeBase = ''; replacementRecipe = null; validation = [];
      return true;
    }
    function recipeFields(r, {
      isOrder = false,
      fixedVariant = false,
      redraw = v.redraw
    } = {}) {
      const form = el('div', 'ww-recipe-fields');
      const variant = input(r.variantKey, fixedVariant ? null : s => r.variantKey = s, 128);
      variant.dataset.recipeVariant = '';
      variant.readOnly = fixedVariant;
      form.append(field(w('variant'), variant), field(w('yield'), input(r.yieldQuantity, s => r.yieldQuantity = s, 30)), field(w('unit'), input(r.yieldUnit, s => r.yieldUnit = s, 48)));
      for (const c of r.components) {
        const row = el('fieldset', 'ww-subsection');
        row.append(el('legend', '', c.label || w('component')));
        const choices = (data.catalog || []).map(m => [m.id, m.label + ' · ' + m.unit]);
        row.append(field(w('material'), pick(w('chooseMaterial'), choices, c.catalogId, id => {
          const m = data.catalog.find(x => x.id === id);
          c.catalogId = m.id;
          c.unit = m.unit;
          c.label = m.label;
          redraw();
        })), field(w('name'), input(c.label, s => c.label = s)), field(w('quantity'), input(c.quantity, s => c.quantity = s, 30)), field(w('unit'), input(c.unit, s => c.unit = s, 48)), k('remove', () => {
          r.components = r.components.filter(row => row !== c);
          redraw();
        }, 'remove'));
        form.append(row);
      }
      form.append(k('component', () => {
        r.components.push({
          id: crypto.randomUUID(),
          catalogId: null,
          label: '',
          quantity: '',
          unit: ''
        });
        redraw();
      }, 'add'));
      if (isOrder) {
        for (const node of form.querySelectorAll('input')) node.autocomplete = 'off';
      }
      return form;
    }
    function recipeProblem(error) {
      const key = error.code || '';
      if (key.includes('QUANTITY') || key.includes('YIELD') && !key.includes('UNIT')) return w('invalidQty');
      if (key.includes('VARIANT')) return w('variant');
      if (key.includes('COUNT')) return w('component');
      return w('unmapped');
    }
    function errorsFor(recipe) {
      return core.validateRecipe(recipe, data.catalog || []).errors || [];
    }
    function recipes() {
      const block = section(w('recipes'), el('p', 'ww-muted', w('recipeHint'))),
        rows = el('div', 'ww-records');
      for (const r of data.recipes || []) {
        rows.append(button(modelName(r.productId) + ' · ' + r.variantKey + ' · ' + r.yieldQuantity + ' ' + r.yieldUnit, () => {
          draft = strip(r);
          recipeBase = JSON.stringify(draft);
          replacementRecipe = null;
          savedRecipe = {productId: r.productId, variantKey: r.variantKey, revision: r.revision};
          validation = [];
          v.redraw();
        }, 'recipes'));
      }
      if (!rows.children.length) rows.append(el('p', 'ww-empty', w('empty')));
      block.append(rows);
      const choices = v.products.map((p, i) => [i, p.name || String(p.id)]);
      block.append(field(w('chooseModel'), pick(w('chooseModel'), choices, null, i => newRecipe(v.products[i].id))));
      v.body.append(block);
      if (!draft) return;
      const fields = recipeFields(draft, {fixedVariant: !!savedRecipe}), review = el('div', 'ww-recipe-review'),
        form = section(modelName(draft.productId), review, fields);
      for (const e of validation) form.append(el('p', 'ww-warning', recipeProblem(e)));
      const accept = k('acceptRecipe', () => {
        validation = errorsFor(draft);
        if (validation.length) {
          v.redraw();
          v.note(w('recipeHint'), true);
          return;
        }
        const recipe = strip(draft);
        if (savedRecipe) {
          recipe.productId = savedRecipe.productId;
          recipe.variantKey = savedRecipe.variantKey;
        }
        return v.mutate('recipe.save', {
          recipe,
          expectedRevision: savedRecipe?.revision || 0
        }, async () => {
          draft = null;
          recipeBase = '';
          replacementRecipe = null;
          savedRecipe = null;
          validation = [];
          await load('recipes');
          v.redraw();
        });
      }, 'save', 'ww-primary');
      function replacementReview() {
        review.replaceChildren();
        const previous = data.recipes?.find(r => r.productId === draft.productId && r.variantKey === draft.variantKey);
        accept.disabled = !savedRecipe && !!previous;
        if (replacementRecipe) review.append(el('p', 'ww-warning', w('replacementSelected') + ' · ' + savedRecipe.revision));
        else if (!savedRecipe && previous) {
          const current = section(w('recipeExists'), el('p', 'ww-muted', w('replacementHint')));
          current.append(el('strong', '', w('capturedRecipe') + ' · ' + previous.yieldQuantity + ' ' + previous.yieldUnit));
          for (const c of previous.components || []) current.append(el('p', 'ww-muted', c.label + ' · ' + c.quantity + ' ' + c.unit));
          current.append(k('replaceRecipe', () => {
            const selected = data.recipes.find(r => r.productId === draft.productId && r.variantKey === draft.variantKey);
            if (!selected) return v.redraw();
            savedRecipe = {productId:selected.productId, variantKey:selected.variantKey, revision:selected.revision};
            replacementRecipe = strip(selected); v.redraw();
          }, 'edit'), k('newVariant', () => {
            draft.variantKey = ''; savedRecipe = null; replacementRecipe = null; v.redraw();
            v.body.querySelector('[data-recipe-variant]')?.focus();
          }, 'add'));
          review.append(current);
        }
      }
      const variant = fields.querySelector('[data-recipe-variant]'), changeVariant = variant.oninput;
      variant.oninput = event => { changeVariant?.(event); replacementReview(); };
      replacementReview();
      form.append(accept, k('cancel', () => {
        draft = null;
        recipeBase = '';
        replacementRecipe = null;
        savedRecipe = null;
        validation = [];
        v.redraw();
      }, 'close'));
      v.body.append(form);
    }
    function demand(report, perRun = false) {
      const box = section(w('demand'));
      if (!report) {
        box.append(el('p', 'ww-muted', w('preparing')));
        return box;
      }
      const rows = perRun ? report.requirements : report.totals;
      if (!Array.isArray(rows)) {
        box.append(el('p', 'ww-warning', w('unresolved')));
        return box;
      }
      function materialRow(row) {
        const item = el('article', 'ww-material-row');
        item.append(el('strong', '', row.label || row.catalogId), el('bdi', 'ww-amount', row.quantity + ' ' + row.unit));
        if (row.sources?.length) {
          const sources = el('details', 'ww-card-details');
          sources.append(el('summary', '', w('source') + ' · ' + row.sources.length));
          for (const s of row.sources) {
            const source = el('p', 'ww-material-source');
            source.append(el('bdi', '', String(s.sourceId)), el('span', '', modelName(s.productId) + ' · ' + s.variantKey),
              el('bdi', '', s.quantity + ' ' + row.unit), el('small', 'ww-muted', s.lineId));
            sources.append(source);
          }
          item.append(sources);
        }
        return item;
      }
      if (perRun && report.lines?.length) {
        for (const line of report.lines) {
          const group = el('section', 'ww-material-model');
          group.dataset.lineId = line.lineId;
          group.append(el('h4', '', line.label || modelName(line.productId)), el('p', 'ww-muted', line.quantity + ' ' + line.unit + ' · ' + line.variantKey));
          if (line.recipe) {
            const basis = el('div', 'ww-material-basis');
            basis.append(el('strong', '', w('capturedRecipe') + ' · ' + w('recipeBasis') + ' ' + line.recipe.yieldQuantity + ' ' + line.recipe.yieldUnit));
            for (const component of line.recipe.components || []) basis.append(el('p', '', component.label + ' · ' + component.quantity + ' ' + component.unit));
            group.append(basis);
          }
          const needs = rows.filter(row => row.lineId === line.lineId);
          group.append(el('strong', 'ww-label', w('lineDemand')));
          for (const row of needs) group.append(materialRow(row));
          if (!needs.length) group.append(el('p', 'ww-warning', w('unresolved')));
          box.append(group);
        }
        const totals = core.aggregateOrders([report]).totals;
        if (totals.length) box.append(section(w('orderTotal'), ...totals.map(materialRow)));
      } else {
        for (const row of rows) box.append(materialRow(row));
      }
      if (!rows.length && !report.unresolved?.length) box.append(el('p', 'ww-empty', w('empty')));
      for (const warning of report.unresolved || []) {
        const msg = el('div', 'ww-warning');
        const line = report.lines?.find(l => l.lineId === warning.lineId);
        msg.append(el('strong', '', w('unmapped')), el('bdi', '', [warning.sourceId, line?.label || warning.lineId, warning.componentId].filter(x => x != null).join(' · ')), button(w('help'), () => v.help('materials', warning.code), 'help'));
        box.append(msg);
      }
      box.append(el('small', 'ww-muted', w('availability')));
      return box;
    }
    function labelLine(l) {
      return [l.label || modelName(l.productId), l.quantity + ' ' + l.unit, l.variantKey].filter(Boolean).join(' · ');
    }
    function sourceContext(record) {
      const box = el('div', 'ww-source-context');
      if (record.sourceId != null) box.append(el('bdi', '', w(record.sourceKind || 'source') + ' · ' + String(record.sourceId)));
      if (record.lines?.length) {
        const list = el('ul', 'ww-source-lines');
        for (const line of record.lines) list.append(el('li', '', labelLine(line)));
        box.append(list);
      }
      if (record.linesTruncated) box.append(el('small', 'ww-muted', w('moreLines')));
      return box;
    }
    function orderGuide(record) {
      const guide = el('div', 'ww-stage-guide'), face = el('img');
      face.src = v.faceSrc; face.alt = ''; face.width = 34; face.height = 34;
      const text = el('div'); text.append(el('strong', '', w('markExplains')), el('p', '', w('orderGuide')));
      if (record.currentNode?.label) text.append(el('p', '', w('task') + ' · ' + record.currentNode.label));
      guide.append(face, text); return guide;
    }
    function scopeSource(d) {
      if (d.sourceKind === 'invoiceTicket' && d.sourceType === 'numberId') {
        const n = Number(d.sourceId);
        return /^-?(?:0|[1-9]\d*)$/.test(d.sourceId) ? normalizeSourceId(d.sourceKind, n) : null;
      }
      return normalizeSourceId(d.sourceKind, d.sourceId);
    }
    function resetSource(d) {
      d.preview = null;
      d.overrides = [];
      d.manualId = crypto.randomUUID();
    }
    function lineOptions(d, l, box) {
      const prior = d.overrides.find(o => o.lineId === l.lineId),
        stored = data.recipes?.find(r => r.productId === l.productId && r.variantKey === l.variantKey);
      if (!stored || !v.status.canViewMaterials && !v.status.canDesign) return;
      box.append(k(prior ? 'reset' : 'override', () => {
        if (prior) d.overrides = d.overrides.filter(o => o !== prior);else d.overrides.push({
          lineId: l.lineId,
          recipe: strip(stored)
        });
        v.redraw();
      }, prior ? 'undo' : 'edit'));
      if (prior) {
        const fields = recipeFields(prior.recipe, {
          isOrder: true,
          fixedVariant: true
        });
        box.append(fields);
      }
    }
    function startPanel() {
      const d = requestDraft ||= blankRequest();
      const box = section(w('begin'));
      if (d.heldRun) {
        box.append(el('strong', 'ww-label', d.heldRun.title), k('close', () => {
          requestDraft = null;
          v.redraw();
        }, 'close'));
      } else {
        const flows = (data.definitions || []).filter(f => !d.sourcePreset || f.publishedTrigger === d.sourcePreset.kind);
        if (!flows.length) {
          box.append(el('p', 'ww-empty', w('chooseFlow')));
          return box;
        }
        box.append(field(w('chooseFlow'), pick(w('chooseFlow'), flows.map(f => [f.id, f.publishedTitle]), d.definitionId, id => {
          d.definitionId = id;
          d.sourceKind = flows.find(f => f.id === id).publishedTrigger;
          d.sourceId = d.sourcePreset ? String(d.sourcePreset.id) : '';
          d.lines = [];
          resetSource(d);
          v.redraw();
        })));
      }
      if (!d.definitionId) return box;
      box.append(el('strong', 'ww-label', w(d.sourceKind)));
      if (d.sourceKind === 'manual') {
        const models = (data.recipes || []).map(r => ({
          productId: r.productId, variantKey: r.variantKey, unit: r.yieldUnit
        }));
        const configured = new Set(models.map(r => r.productId));
        for (const product of v.products) {
          if (core.isRecordId(product.id) && !configured.has(product.id)) {
            models.push({productId: product.id, variantKey: 'base', unit: 'pc'});
          }
        }
        if (models.length) box.append(field(w('line'), pick(w('chooseModel'),
          models.map((r, i) => [i, modelName(r.productId) + ' · ' + r.variantKey]), null, i => {
            const r = models[i];
            d.lines.push({
              lineId: crypto.randomUUID(),
              productId: r.productId,
              variantKey: r.variantKey,
              label: modelName(r.productId),
              quantity: '1',
              unit: r.unit
            });
            v.redraw();
          })));
        for (const line of d.lines) {
          const item = section(line.label + ' · ' + line.variantKey, field(w('quantity') + ' · ' + line.unit, input(line.quantity, s => line.quantity = s, 30)), k('remove', () => {
            d.lines = d.lines.filter(x => x !== line);
            d.overrides = d.overrides.filter(x => x.lineId !== line.lineId);
            v.redraw();
          }, 'remove'));
          lineOptions(d, line, item);
          box.append(item);
        }
      } else {
        box.append(el('p', 'ww-muted', w('sourceHint')));
        if (!d.heldRun && d.sourceKind === 'invoiceTicket') box.append(field(w('sourceType'), pick(w('sourceType'), ['textId', 'numberId'].map(id => [id, w(id)]), d.sourceType, id => {
          d.sourceType = id;
          d.edited = true;
          resetSource(d);
          v.redraw();
        })));
        if (!d.heldRun && d.sourceKind === 'invoiceTicket' && v.tickets.length) {
          const tickets = v.tickets;
          box.append(field(w('savedTicket'), pick(w('savedTicket'), tickets.map((r, i) => [i, String(r.invNo || r.id)]), null, i => {
            const r = tickets[i];
            d.sourceId = String(r.id);
            d.sourceType = typeof r.id === 'number' ? 'numberId' : 'textId';
            d.edited = true;
            resetSource(d);
            v.redraw();
          })));
        }
        const source = input(d.sourceId, d.heldRun ? null : s => {
          d.sourceId = s;
          d.edited = true;
          resetSource(d);
          box.querySelector('.ww-import-preview')?.remove();
        }, d.sourceKind === 'invoiceTicket' ? 180 : 36);
        source.readOnly = !!d.heldRun;
        box.append(field(w('sourceId'), source), k('importPreview', async () => {
          const sourceId = scopeSource(d);
          if (sourceId == null) return v.note(w('sourceId'), true);
          const key = [d.definitionId, d.sourceKind, sourceId],
            id = scope;
          try {
            const payload = {
                definitionId: key[0],
                sourceKind: key[1],
                sourceId
              },
              result = await v.request('source.preview', payload, () => freshness('work', id) && d === requestDraft && key[0] === d.definitionId && key[1] === d.sourceKind && scopeSource(d) === sourceId);
            if (result.sourceKind !== d.sourceKind || result.sourceId !== sourceId || !Number.isSafeInteger(result.sourceRevision) || !Array.isArray(result.lines)) throw Error('INVALID_RESPONSE');
            d.preview = result;
            d.overrides = [];
            v.redraw();
          } catch (error) {
            if (freshness('work', id)) v.warn(error);
          }
        }, 'preview'));
        if (d.preview) {
          const preview = el('div', 'ww-import-preview');
          for (const line of d.preview.lines) {
            const item = section(labelLine(line));
            lineOptions(d, line, item);
            preview.append(item);
          }
          box.append(preview);
        }
      }
      const begin = k('begin', () => {
        if (d.sourceKind !== 'manual' && (!d.preview || scopeSource(d) !== d.preview.sourceId)) return v.note(w('importPreview'), true);
        if (d.sourceKind === 'manual' && d.lines.some(l => !positive(l.quantity))) return v.note(w('invalidQty'), true);
        if (d.overrides.some(o => errorsFor(o.recipe).length)) return v.note(w('recipeHint'), true);
        const payload = {
          definitionId: d.definitionId,
          sourceKind: d.sourceKind,
          sourceId: d.sourceKind === 'manual' ? d.manualId : d.preview.sourceId,
          sourceRevision: d.sourceKind === 'manual' ? 1 : d.preview.sourceRevision
        };
        if (d.sourceKind === 'manual') payload.lines = structuredClone(d.lines);
        if (d.overrides.length) payload.overrides = structuredClone(d.overrides);
        return v.mutate('run.start', payload, async result => {
          requestDraft = null;
          await load('work');
          if (result.runId) detail = await v.request('run', {
            id: result.runId
          });
          v.redraw();
        });
      }, 'start', 'ww-primary');
      begin.disabled = d.sourceKind !== 'manual' && !d.preview;
      box.append(begin);
      return box;
    }
    async function show(id) {
      const ticket = scope,
        selection = ++detailTicket;
      try {
        const result = await v.request('run', {
          id
        }, () => freshness('work', ticket) && selection === detailTicket);
        if (freshness('work', ticket) && selection === detailTicket) {
          detail = result;
          repairDraft = null;
          advanceDraft = null;
          confirmCancel = false;
          v.redraw();
        }
      } catch (error) {
        if (freshness('work', ticket)) v.warn(error);
      }
    }
    function repairPanel(record, materials) {
      const panel = section(w('repairMaterials'), el('p', 'ww-muted', w('repairHint')));
      panel.classList.add('ww-repair');
      const draft = repairDraft;
      for (const line of materials.lines || []) {
        const current = draft.overrides.find(row => row.lineId === line.lineId),
          stored = data.recipes?.find(recipe => recipe.productId === line.productId && recipe.variantKey === line.variantKey),
          recipe = current?.recipe || line.recipe || stored;
        const row = section(labelLine(line));
        if (current) row.append(recipeFields(current.recipe, {isOrder:true, fixedVariant:true}));
        else if (recipe) {
          const basis = el('div', 'ww-material-basis');
          basis.append(el('strong', '', w(line.recipe ? 'capturedRecipe' : 'recipes') + ' · ' + w('recipeBasis') + ' ' + recipe.yieldQuantity + ' ' + recipe.yieldUnit));
          for (const c of recipe.components || []) basis.append(el('p', '', c.label + ' · ' + c.quantity + ' ' + c.unit));
          row.append(basis);
        } else row.append(el('p', 'ww-warning', w('unmapped')));
        row.append(k(current ? 'reset' : 'override', () => {
          if (current) draft.overrides = draft.overrides.filter(item => item !== current);
          else draft.overrides.push({lineId:line.lineId, recipe:recipe ? strip(recipe) : {
            productId:line.productId, variantKey:line.variantKey, yieldQuantity:'1', yieldUnit:line.unit, components:[]
          }});
          v.redraw();
        }, current ? 'undo' : 'edit'));
        panel.append(row);
      }
      panel.append(k('recalculate', () => {
        if (draft.overrides.some(row => errorsFor(row.recipe).length)) return v.note(w('recipeHint'), true);
        const payload = {id:record.id, expectedRevision:draft.revision};
        if (draft.overrides.length) payload.lineOverrides = structuredClone(draft.overrides);
        return v.mutate('run.recalculate', payload, async () => {
          repairDraft = null; await load('work');
          detail = await v.request('run', {id:record.id}); v.redraw();
        });
      }, 'refresh', 'ww-primary'), k('cancel', () => { repairDraft = null; v.redraw(); }, 'close'));
      return panel;
    }
    function runs() {
      if (allowedStart()) v.body.append(startPanel());
      const list = section(w('work'));
      if (!data.runs?.length) list.append(el('p', 'ww-empty', w('empty')));
      for (const row of data.runs || []) {
        const item = el('div', 'ww-record-row');
        item.append(button(row.title, () => show(row.id), 'work'), el('span', 'ww-badge', w(row.state)));
        if (row.currentNode?.label) item.append(el('span', '', row.currentNode.label));
        item.append(sourceContext(row));
        list.append(item);
      }
      if (data.moreRuns) list.append(k('more', () => more('runs'), 'add'));
      v.body.append(list);
      if (v.status.backgroundConfigured === false) v.body.append(el('small', 'ww-muted', w('automatic')));
      if (!detail) return;
      const record = detail.run,
        history = el('ol', 'ww-path');
      for (const h of record.history || []) {
        const node = record.path?.find(n => n.id === h.nodeId);
        const event = el('li', '', [node?.label || h.nodeId, h.at ? new Date(h.at).toLocaleString(v.locale(),{numberingSystem:'latn'}) : ''].filter(Boolean).join(' · '));
        if (h.reason) event.append(el('p', 'ww-muted', w('advanceReason') + ' · ' + h.reason));
        history.append(event);
      }
      const focus = section(record.title, sourceContext(record), el('strong', '', w(record.state)), orderGuide(record), section(w('history'), history));
      if (allowedStart() && ['SOURCE_CHANGED','SOURCE_NOT_ACCEPTED'].includes(record.reviewCode) && record.definitionId &&
          normalizeSourceId(record.sourceKind, record.sourceId) != null) {
        focus.append(el('p', 'ww-warning', w(record.reviewCode === 'SOURCE_NOT_ACCEPTED' ? 'notAccepted' : 'sourceChanged')), k('reviewSource', () => {
          useSource({kind: record.sourceKind, id: record.sourceId});
          requestDraft.definitionId = record.definitionId;
          requestDraft.heldRun = {title: record.title};
          v.redraw();
        }, 'preview'));
      }
      if (allowedStart() && ['active', 'preparing', 'needsReview'].includes(record.state)) {
        if (confirmCancel) focus.append(k('confirm', () => v.mutate('run.cancel', {
          id: record.id,
          expectedRevision: record.revision
        }, async () => {
          confirmCancel = false;
          await load('work');
          v.redraw();
        }), 'remove'), k('close', () => {
          confirmCancel = false;
          v.redraw();
        }, 'close'));else focus.append(k('cancelRun', () => {
          confirmCancel = true;
          v.redraw();
        }, 'remove'));
      }
      if (v.status.canDesign && record.state === 'active' && ['task','materialReview'].includes(record.currentNode?.type)) {
        const blocked = record.currentNode.type === 'materialReview' && (!detail.materials || detail.materials.unresolved?.length > 0 || record.materialsUnresolved);
        if (blocked) focus.append(el('p', 'ww-warning', w('stageGuidematerialReview')));
        else if (advanceDraft?.id === record.id) {
          const form = section(w('managerAdvance'), el('p', 'ww-muted', w('managerAdvanceHint')));
          const confirm = k('confirmAdvance', () => {
            const reason = advanceDraft.reason.trim();
            if (reason.length < 3) return;
            return v.mutate('run.advance', {id:record.id, expectedRevision:advanceDraft.revision, reason}, async () => {
              advanceDraft = null; await load('work'); detail = await v.request('run', {id:record.id}); v.redraw();
            });
          }, 'publish', 'ww-primary');
          confirm.disabled = advanceDraft.reason.trim().length < 3;
          form.append(field(w('advanceReason'), input(advanceDraft.reason, text => { advanceDraft.reason = text; confirm.disabled = text.trim().length < 3; }, 300)),
            confirm, k('cancel', () => { advanceDraft = null; v.redraw(); }, 'close'));
          focus.append(form);
        } else focus.append(k('managerAdvance', () => { advanceDraft = {id:record.id, revision:record.revision, reason:''}; v.redraw(); }, 'publish'));
      }
      v.body.append(focus);
      if (v.status.canViewMaterials || v.status.canDesign) {
        v.body.append(demand(detail.materials, true));
        if (allowedStart() && ['active','needsReview'].includes(record.state) &&
            !['SOURCE_CHANGED','SOURCE_NOT_ACCEPTED'].includes(record.reviewCode) && detail.materials?.unresolved?.length) {
          if (repairDraft?.id === record.id) v.body.append(repairPanel(record, detail.materials));
          else v.body.append(k('repairMaterials', () => {
            repairDraft = {id:record.id, revision:record.revision, overrides:[]}; v.redraw();
          }, 'materials', 'ww-primary'));
        }
      }
    }
    function inbox() {
      const list = section(w('inbox'));
      if (!data.inbox?.length) list.append(el('p', 'ww-empty', w('empty')));
      for (const i of data.inbox || []) {
        const row = section(i.label, el('p', '', i.title), sourceContext(i), el('span', 'ww-badge', w(i.state)));
        if (i.state === 'open') row.append(el('p', 'ww-muted', w('orderGuide')));
        if (i.type === 'materialReview' && i.materialsUnresolved) row.append(el('p', 'ww-warning', w('stageGuidematerialReview')));
        if (i.state === 'open' && v.status.canEditTasks) {
          const complete = k('complete', () => v.mutate('task.complete', {
          id: i.id,
          expectedRevision: i.revision
        }, async () => {
          await load('inbox');
          v.redraw();
          }), 'publish', 'ww-primary');
          complete.disabled = i.type === 'materialReview' && i.materialsUnresolved === true;
          row.append(complete);
        }
        list.append(row);
      }
      if (data.moreInbox) list.append(k('more', () => more('inbox'), 'add'));
      v.body.append(list);
    }
    function materials() {
      const reload = async () => {
        data.materials = null;
        v.redraw();
        try {
          await load('materials');
          if (v.tab === 'materials') v.redraw();
        } catch (error) {
          if (v.tab === 'materials') v.warn(error);
        }
      };
      if (v.status.canViewRuns || allowedStart()) {
        const box = section(w('materials'), pick(w('materials'), ['allActive', 'selected'].map(k => [k, w(k)]), materialMode, mode => {
          materialMode = mode;
          selection = [];
          reload();
        }));
        if (materialMode === 'selected') {
          for (const run of data.runs || []) {
            box.append(check(run.title + ' · ' + String(run.sourceId), selection.includes(run.id), on => {
              if (on && selection.length >= 100) return v.note(w('unresolved'), true);
              selection = on ? [...selection, run.id] : selection.filter(id => id !== run.id);
              scope++;
              data.materials = null;
              v.redraw();
            }));
          }
          if (data.moreRuns) box.append(k('more', () => more('runs'), 'add'));
          box.append(k('demand', reload, 'materials', 'ww-primary'));
        }
        v.body.append(box);
      }
      if (data.materials) v.body.append(demand(data.materials));else v.body.append(el('p', 'ww-muted', w(materialMode === 'selected' ? 'selectionHint' : 'loading')));
    }
    function draw(tab) {
      const refresh = k('refresh', async () => {
        try {
          await load(tab);
          if (v.tab === tab) v.redraw();
        } catch (error) {
          v.warn(error);
        }
      }, 'refresh');
      v.body.append(refresh);
      if (tab === 'recipes') recipes();
      if (tab === 'work') runs();
      if (tab === 'inbox') inbox();
      if (tab === 'materials') materials();
    }
    return {
      clear,
      load,
      draw,
      useSource,
      useRecipe,
      hasUnsavedChanges: () => !!(draft && JSON.stringify(draft) !== recipeBase || repairDraft || advanceDraft?.reason ||
        requestDraft?.definitionId && (requestDraft.lines.length || requestDraft.edited || requestDraft.overrides.length))
    };
  }
  root.WFFlowOperationsUI = {
    normalizeSourceId,
    create
  };
})(window);
