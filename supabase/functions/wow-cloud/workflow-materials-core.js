/* Physical demand from accepted recipes and captured source lines. No prices or stock balances. */
(function (root, factory) {
  'use strict';
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.WowWorkflowMaterialsCore = factory();
})(typeof globalThis === 'object' ? globalThis : this, function () {
  'use strict';
  const scale = 1000000n;
  const decimal = /^(?:0|[1-9][0-9]{0,17})(?:\.[0-9]{1,6})?$/;
  // Two 18-digit factors divided by a yield as small as 0.000001 can produce 42 integer digits.
  const calculatedDecimal = /^(?:0|[1-9][0-9]{0,41})(?:\.[0-9]{1,6})?$/;
  const hasText = (v,max) => typeof v === 'string' && v.length > 0 && v.length <= max && v.trim() === v && !/[\u0000-\u001f\u007f]/.test(v);
  const id = value => hasText(value,128);
  // Business record IDs follow cloud sync's opaque ID contract. Workflow graph,
  // variant, component and catalog keys keep their own stricter limits.
  const typedId = value => Number.isSafeInteger(value) ||
    (typeof value === 'string' && value.length > 0 && value.length <= 180 && !/[\u0000-\u001f]/.test(value));
  const revision = value => Number.isSafeInteger(value) && value > 0;
  const unit = value => hasText(value,48);
  const label = value => typeof value === 'string' ? value.slice(0,160) : '';
  const sourceKinds = ['manual','invoiceTicket','galleryAcceptance'];
  const indexKey = (...parts) => JSON.stringify(parts);
  const byText = (a,b) => a < b ? -1 : a > b ? 1 : 0;
  function units(value) {
    const [whole,fraction = ''] = value.split('.');
    return BigInt(whole + fraction.padEnd(6,'0'));
  }
  function positive(value) {
    return typeof value === 'string' && decimal.test(value) && units(value) > 0n;
  }
  function format(amount) {
    const fraction = String(amount % scale).padStart(6,'0').replace(/0+$/,'');
    return String(amount / scale) + (fraction ? '.' + fraction : '');
  }
  function demand(planned,component,yieldQuantity) {
    const numerator = units(planned) * units(component), denominator = units(yieldQuantity);
    return format((numerator + denominator - 1n) / denominator);
  }

  function seedRecipe(product) {
    const rows = Array.isArray(product?.costing?.materials) ? product.costing.materials : [];
    // Legacy costing quantities can be numbers. Copy their decimal spelling for explicit review.
    // The local row ID is only a component identity within this recipe.
    return {productId:typedId(product?.id) ? product.id : null,variantKey:'',yieldQuantity:'',yieldUnit:'',
      components:rows.map(row => ({id:id(row?.id) ? row.id : '',catalogId:id(row?.catalogId) ? row.catalogId : null,
        label:label(row?.name),unit:unit(row?.unit) ? row.unit : '',
        quantity:typeof row?.quantity === 'string' || Number.isFinite(row?.quantity) ? String(row.quantity) : ''}))};
  }

  function collect(rows,key) {
    const grouped = new Map();
    for (const row of rows) {
      const value = key(row);
      if (!grouped.has(value)) grouped.set(value,[]);
      grouped.get(value).push(row);
    }
    return grouped;
  }
  function catalogIndex(catalog,workspaceId) {
    if (!Array.isArray(catalog)) throw Error('INVALID_CATALOG');
    return collect(catalog.filter(row => id(row?.id) && (row.workspaceId === undefined || row.workspaceId === workspaceId)),row => row.id);
  }
  function recipeErrors(recipe) {
    const errors = [];
    if (!typedId(recipe?.productId) || !id(recipe?.variantKey)) errors.push({code:'MODEL_OR_VARIANT_REQUIRED'});
    if (recipe?.workspaceId !== undefined && !id(recipe.workspaceId)) errors.push({code:'INVALID_WORKSPACE'});
    if (recipe?.revision !== undefined && !revision(recipe.revision)) errors.push({code:'INVALID_RECIPE_REVISION'});
    if (!positive(recipe?.yieldQuantity)) errors.push({code:'INVALID_YIELD'});
    if (!unit(recipe?.yieldUnit)) errors.push({code:'YIELD_UNIT_REQUIRED'});
    if (!Array.isArray(recipe?.components) || !recipe.components.length || recipe.components.length > 256) errors.push({code:'INVALID_COMPONENT_COUNT'});
    return errors;
  }
  function inspectComponents(recipe,catalog) {
    const components = [];
    for (const [componentId,rows] of collect(recipe.components,r => r?.id)) {
      const row = rows[0], errors = [];
      const report = code => errors.push(id(componentId) ? {code,componentId} : {code});
      if (!id(componentId)) report('COMPONENT_ID_REQUIRED');
      if (rows.length !== 1) report('DUPLICATE_COMPONENT');
      if (!positive(row?.quantity)) report('INVALID_COMPONENT_QUANTITY');
      if (!unit(row?.unit)) report('COMPONENT_UNIT_REQUIRED');
      if (!id(row?.catalogId)) report('CATALOG_LINK_REQUIRED');
      let entry = null;
      if (catalog && id(row?.catalogId)) {
        const matches = catalog.get(row.catalogId) || [];
        if (matches.length !== 1) report(matches.length ? 'AMBIGUOUS_CATALOG_LINK' : 'CATALOG_MATERIAL_MISSING');
        else {
          entry = matches[0];
          if (!unit(entry.unit) || entry.unit !== row.unit) report('INCOMPATIBLE_MATERIAL_UNIT');
        }
      }
      components.push({row,entry,errors});
    }
    return components;
  }
  function validateRecipe(recipe,catalog) {
    const errors = recipeErrors(recipe);
    if (catalog !== undefined && !Array.isArray(catalog)) errors.push({code:'INVALID_CATALOG'});
    else if (Array.isArray(recipe?.components) && recipe.components.length <= 256) {
      const index = catalog === undefined ? null : catalogIndex(catalog,recipe.workspaceId);
      for (const component of inspectComponents(recipe,index)) errors.push(...component.errors);
    }
    return {ok:errors.length === 0,errors};
  }

  // Use positive allowlists for every persisted/projected field, even for trusted historical records.
  function copyRecipe(recipe) {
    return {workspaceId:recipe.workspaceId,productId:recipe.productId,variantKey:recipe.variantKey,revision:recipe.revision,
      yieldQuantity:typeof recipe.yieldQuantity === 'string' ? recipe.yieldQuantity : null,
      yieldUnit:unit(recipe.yieldUnit) ? recipe.yieldUnit : null,
      components:(Array.isArray(recipe.components) && recipe.components.length <= 256 ? recipe.components : []).map(row => ({
        id:id(row?.id) ? row.id : null,catalogId:id(row?.catalogId) ? row.catalogId : null,label:label(row?.label),
        quantity:typeof row?.quantity === 'string' ? row.quantity : null,unit:unit(row?.unit) ? row.unit : null}))};
  }
  function sourceLine(row) {
    return {lineId:id(row?.lineId) ? row.lineId : null,productId:typedId(row?.productId) ? row.productId : null,
      variantKey:id(row?.variantKey) ? row.variantKey : null,label:label(row?.label),
      quantity:typeof row?.quantity === 'string' ? row.quantity : null,unit:unit(row?.unit) ? row.unit : null,
      recipe:null,override:false};
  }
  function acceptedRecipes(recipes,workspaceId) {
    const index = new Map();
    for (const recipe of recipes) {
      if (recipe?.workspaceId !== workspaceId || !revision(recipe.revision) || !typedId(recipe.productId) || !id(recipe.variantKey)) continue;
      const key = indexKey(recipe.productId,recipe.variantKey), previous = index.get(key);
      if (!previous || recipe.revision > previous.revision) index.set(key,{revision:recipe.revision,recipe});
      else if (recipe.revision === previous.revision) previous.recipe = null;
    }
    return index;
  }
  function sourceIdentity(value) {
    if (!id(value?.workspaceId) || !sourceKinds.includes(value.sourceKind) || !typedId(value.sourceId) || !revision(value.sourceRevision)) {
      return null;
    }
    return {workspaceId:value.workspaceId,sourceKind:value.sourceKind,sourceId:value.sourceId,sourceRevision:value.sourceRevision};
  }
  function snapshotOrder(input) {
    const source = sourceIdentity(input);
    if (!source) throw Error('INVALID_SOURCE');
    const result = {...source,lines:[],requirements:[],unresolved:[],availability:'unknown'};
    if (!Array.isArray(input.lines) || input.lines.length > 500 || !Array.isArray(input.recipes) ||
        !Array.isArray(input.overrides ?? []) || (input.overrides?.length || 0) > 500) throw Error('INVALID_ORDER_INPUT');
    const catalog = catalogIndex(input.catalog,source.workspaceId);
    const recipes = acceptedRecipes(input.recipes,source.workspaceId);
    const lines = collect(input.lines,row => row?.lineId), overrides = collect(input.overrides || [],row => row?.lineId);
    for (const lineId of overrides.keys()) if (!id(lineId) || !lines.has(lineId)) {
      result.unresolved.push(id(lineId) ? {code:'UNKNOWN_OVERRIDE_LINE',lineId} : {code:'UNKNOWN_OVERRIDE_LINE'});
    }
    for (const [lineId,rows] of lines) {
      if (!id(lineId)) { result.unresolved.push({code:'LINE_ID_REQUIRED'}); continue; }
      const report = code => result.unresolved.push({code,lineId});
      if (rows.length > 1) {report('DUPLICATE_LINE'); continue;}
      const line = sourceLine(rows[0]);
      result.lines.push(line);
      if (!typedId(line.productId) || !id(line.variantKey)) {report('MODEL_OR_VARIANT_REQUIRED'); continue;}
      if (!positive(line.quantity)) {report('INVALID_LINE_QUANTITY'); continue;}
      if (!unit(line.unit)) {report('LINE_UNIT_REQUIRED'); continue;}
      const overrideRows = overrides.get(lineId);
      let recipe;
      if (overrideRows) {
        if (overrideRows.length !== 1) {report('AMBIGUOUS_OVERRIDE'); continue;}
        recipe = overrideRows[0].recipe;
        if (!recipe || recipe.productId !== line.productId || recipe.variantKey !== line.variantKey ||
            (recipe.workspaceId !== undefined && recipe.workspaceId !== source.workspaceId)) {report('OVERRIDE_MISMATCH'); continue;}
        recipe = {...recipe,workspaceId:source.workspaceId,revision:source.sourceRevision};
        line.override = true;
      } else {
        const accepted = recipes.get(indexKey(line.productId,line.variantKey));
        if (!accepted?.recipe) {report(accepted ? 'AMBIGUOUS_RECIPE' : 'RECIPE_MISSING'); continue;}
        recipe = accepted.recipe;
      }
      line.recipe = copyRecipe(recipe);
      const errors = recipeErrors(recipe);
      if (errors.length) {
        result.unresolved.push(...errors.map(error => ({...error,lineId})));
        continue;
      }
      if (line.unit !== recipe.yieldUnit) {report('INCOMPATIBLE_YIELD_UNIT'); continue;}
      for (const {row,entry,errors} of inspectComponents(recipe,catalog)) {
        if (errors.length) {
          result.unresolved.push(...errors.map(error => ({...error,lineId})));
          continue;
        }
        result.requirements.push({lineId,componentId:row.id,catalogId:row.catalogId,label:label(entry.label || entry.name || row.label),
          unit:row.unit,quantity:demand(line.quantity,row.quantity,recipe.yieldQuantity),productId:line.productId,
          variantKey:line.variantKey,recipeRevision:recipe.revision});
      }
    }
    return result;
  }

  function canonical(value) {
    if (Array.isArray(value)) return value.map(canonical);
    if (!value || typeof value !== 'object') return value;
    return Object.fromEntries(Object.keys(value).sort().map(key => [key,canonical(value[key])]));
  }
  function latestSnapshots(snapshots,unresolved) {
    const selected = new Map();
    let workspaceId;
    for (const snapshot of snapshots) {
      if (id(snapshot?.workspaceId)) {
        if (workspaceId !== undefined && workspaceId !== snapshot.workspaceId) throw Error('MIXED_WORKSPACES');
        workspaceId = snapshot.workspaceId;
      }
      const source = sourceIdentity(snapshot);
      if (!source) {unresolved.push({code:'INVALID_SOURCE'}); continue;}
      const key = indexKey(source.sourceKind,source.sourceId);
      const previous = selected.get(key);
      if (!previous || source.sourceRevision > previous.source.sourceRevision) selected.set(key,{source,snapshot,conflict:false});
      else if (source.sourceRevision === previous.source.sourceRevision && snapshot !== previous.snapshot && !previous.conflict) {
        previous.conflict = JSON.stringify(canonical(snapshot)) !== JSON.stringify(canonical(previous.snapshot));
      }
    }
    return [...selected.entries()].sort(([left],[right]) => byText(left,right)).map(([,entry]) => entry);
  }
  function aggregateOrders(snapshots) {
    if (!Array.isArray(snapshots)) throw Error('INVALID_ORDER_INPUT');
    const groups = new Map(), unresolved = [];
    for (const {source,snapshot,conflict} of latestSnapshots(snapshots,unresolved)) {
      const {sourceKind,sourceId,sourceRevision} = source;
      const location = {sourceKind,sourceId,sourceRevision};
      if (conflict) {unresolved.push({...location,code:'SOURCE_REVISION_CONFLICT'}); continue;}
      if (!Array.isArray(snapshot.unresolved) || !Array.isArray(snapshot.requirements)) {
        unresolved.push({...location,code:'INVALID_SNAPSHOT'}); continue;
      }
      for (const error of snapshot.unresolved) {
        const code = typeof error?.code === 'string' && /^[A-Z_]{1,64}$/.test(error.code) ? error.code : 'INVALID_REQUIREMENT';
        const issue = {...location,code};
        if (id(error?.lineId)) issue.lineId = error.lineId;
        if (id(error?.componentId)) issue.componentId = error.componentId;
        unresolved.push(issue);
      }
      // A persisted component activation has exactly one source line and component identity.
      // Corrupt or duplicated rows cannot silently inflate an otherwise valid material total.
      const activations = collect(snapshot.requirements,row => indexKey(row?.lineId,row?.componentId));
      for (const rows of activations.values()) {
        const row = rows[0];
        if (!id(row?.lineId) || !id(row.componentId)) {unresolved.push({...location,code:'INVALID_REQUIREMENT'}); continue;}
        const {catalogId,unit:materialUnit,quantity,lineId,componentId,productId,variantKey} = row;
        if (rows.length !== 1) {unresolved.push({...location,lineId,componentId,code:'DUPLICATE_REQUIREMENT'}); continue;}
        if (!id(catalogId) || !unit(materialUnit) || !typedId(productId) || !id(variantKey) ||
            typeof quantity !== 'string' || !calculatedDecimal.test(quantity) || units(quantity) <= 0n) {
          unresolved.push({...location,lineId,componentId,code:'INVALID_REQUIREMENT'});
          continue;
        }
        const key = indexKey(catalogId,materialUnit);
        if (!groups.has(key)) groups.set(key,{catalogId,label:label(row.label),unit:materialUnit,amount:0n,sources:[]});
        const group = groups.get(key);
        group.amount += units(quantity);
        group.sources.push({...location,lineId,componentId,productId,variantKey,quantity});
      }
    }
    const totals = [...groups.values()].sort((a,b) => byText(a.catalogId,b.catalogId) || byText(a.unit,b.unit))
      .map(({catalogId,label,unit,amount,sources}) => ({catalogId,label,unit,quantity:format(amount),sources}));
    return {totals,unresolved,availability:'unknown'};
  }
  return Object.freeze({isRecordId:typedId,seedRecipe,validateRecipe,snapshotOrder,aggregateOrders});
});
