import {atticProfile} from './bedroom-attic.mjs?v=592';
import {partBackShoulder} from './bedroom-rebate.mjs?v=592';
import {gridLayoutById} from './bedroom-module-library.mjs?v=555';
import {wardrobeLimits} from './bedroom-wardrobe.mjs?v=595';
import {wardrobeHangingBar} from './bedroom-rail-space.mjs?v=585';

export const shelfSpaceGuide = 180;
const templateKey = 'mark-wardrobe-layout-templates-v1';

export function measureBay(run, parts, index) {
  const find = id => parts.find(part => part.id === id);
  const base = find('base'), top = find('top');
  const left = find('upright-' + (index + 1)), right = find('upright-' + (index + 2));
  if (!base || !top || !left || !right) return null;
  const start = left.pose.origin[0] + left.thickness, end = right.pose.origin[0];
  const lift = base.pose.origin[2], floor = lift + base.thickness;
  const roof = atticProfile(run, base.thickness, lift, base.pose.origin[1], base.height);
  const ceiling = roof ? lift + roof.clear(start, end) : top.pose.origin[2];
  const prefix = 'bay-' + (index + 1) + '-';
  const shelves = parts.filter(part => /^bay-\d+-shelf-\d+$/.test(part.id) &&
    part.pose.origin[0] < end && part.pose.origin[0] + part.width > start);
  const rails = ['rail','upper-rail','starax-lift'].map(suffix=>find(prefix+suffix)).filter(Boolean).map(wardrobeHangingBar);
  const occupied = shelves.map(({pose,thickness}) => ({bottom:pose.origin[2], top:pose.origin[2] + thickness, shelf:true}));
  for (const front of parts.filter(part => part.id.startsWith(prefix + 'drawer-') && /^bay-\d+-drawer-\d+-front$/.test(part.id))) {
    const side = find(front.id.replace(/front$/, 'side-1'));
    occupied.push({bottom:front.pose.origin[2],top:Math.max(front.pose.origin[2] + front.height, side ? side.pose.origin[2] + side.height : 0)});
  }
  occupied.sort((a,b) => a.bottom - b.bottom);
  const tight = [];
  let lower = {top:floor};
  for (const upper of [...occupied, {bottom:ceiling,top:ceiling}]) {
    const gap = upper.bottom - lower.top;
    // Match the elevation. A drawer has a 2 mm reveal at each end, so a
    // drawer bank bounded by shelves does not create extra storage slots.
    if (gap > 4.001 && gap < shelfSpaceGuide && (upper.shelf || lower.shelf)) tight.push(gap);
    if (upper.top > lower.top) lower = upper;
  }
  const hanging = rails.map(rail => {
    const bottom = rail.low;
    const obstacles = [...occupied, ...rails.filter(other => other !== rail).map(other => ({
      bottom:other.low, top:other.high
    }))];
    const below = obstacles.filter(obstacle => obstacle.bottom < bottom).map(obstacle => obstacle.top);
    return Math.max(0, bottom - Math.max(floor, ...below));
  });
  return {width:end - start, height:ceiling - floor,
    depth:run.endAngle ? Math.min(left.width, right.width) : base.height-partBackShoulder(base), hanging, tight};
}

export function bayLayout(bay) {
  return {shelves:bay.shelves, drawers:bay.drawers, rail:bay.rail,
    ...(bay.moduleLayout ? {moduleLayout:bay.moduleLayout} : {})};
}

export function readBayTemplates(storage) {
  try {
    const stored = JSON.parse(storage().getItem(templateKey) || '[]');
    if (!Array.isArray(stored)) return [];
    return stored.filter(item => item && typeof item.name === 'string' && item.name.trim() && item.name.length <= 40 &&
      item.layout && ['shelves','drawers'].every(key => Number.isInteger(item.layout[key]) &&
        item.layout[key] >= wardrobeLimits[key][0] && item.layout[key] <= wardrobeLimits[key][1]) &&
      typeof item.layout.rail === 'boolean' && (!item.layout.moduleLayout || gridLayoutById(item.layout.moduleLayout)))
      .slice(0,20).map(item => ({name:item.name,layout:bayLayout(item.layout)}));
  } catch {
    return [];
  }
}

export function writeBayTemplates(storage, templates) {
  try {
    storage().setItem(templateKey, JSON.stringify(templates));
    return true;
  } catch {
    return false;
  }
}

export function matchBayLighting(keys, mounts) {
  if (!keys.length) return {led:false};
  const available = mounts.filter(mount => keys.includes(mount.key)).map(mount => mount.key);
  return available.length ? {led:true,ledMounts:available} : null;
}

const captions = {
  space:['Clear space','المساحة الصافية','Net alan','Espace utile','Полезный проём'],
  hanging:['Clear hanging height','ارتفاع التعليق الصافي','Net askı yüksekliği','Hauteur utile sous tringle','Высота под штангой'],
  hangingHelp:['From each rail to the first obstruction below.','من أسفل كل قضيب إلى أول عائق تحته.','Her borudan altındaki ilk engele kadar.','De chaque tringle au premier obstacle en dessous.','От каждой штанги до ближайшего препятствия снизу.'],
  tight:['Smallest shelf opening: {gap}. For folded clothes, aim for {guide} or move a shelf.','أضيق فتحة بين الرفوف {gap}. للملابس المطوية، جرّب ترك {guide} أو غيّر موضع رف.','En dar raf boşluğu {gap}. Katlı giysiler için {guide} bırakmayı veya rafı taşımayı deneyin.','Plus petit espace entre tablettes : {gap}. Pour le linge plié, visez {guide} ou déplacez une tablette.','Наименьший проём полки: {gap}. Для сложенной одежды оставьте {guide} или переставьте полку.'],
  sloped:['Minimum clearance at the slope','أقل ارتفاع أو عمق عند الميل','Eğimdeki en küçük ölçü','Dimension minimale sous la pente','Минимальный размер на скосе'],
  layouts:['Templates and copy','قوالب ونسخ التوزيع','Şablonlar ve kopyalama','Modèles et copie','Шаблоны и копирование'],
  layoutHelp:['Reuse shelves, drawers and rails from this compartment.','أعد استخدام رفوف هذه الخانة وأدراجها وقضبانها.','Bu bölmenin raflarını, çekmecelerini ve askılarını yeniden kullanın.','Réutilisez les tablettes, les tiroirs et les tringles de ce module.','Используйте полки, ящики и штанги этой секции повторно.'],
  templateName:['Template name','اسم القالب','Şablon adı','Nom du modèle','Название шаблона'],
  save:['Save template','احفظ القالب','Şablonu kaydet','Enregistrer le modèle','Сохранить шаблон'],
  templates:['Saved templates','القوالب المحفوظة','Kayıtlı şablonlar','Modèles enregistrés','Сохранённые шаблоны'],
  choose:['Choose…','اختر…','Seçin…','Choisir…','Выберите…'],
  apply:['Apply to this compartment','طبّق على هذه الخانة','Bu bölmeye uygula','Appliquer à ce module','Применить к этой секции'],
  remove:['Delete template','احذف القالب','Şablonu sil','Supprimer le modèle','Удалить шаблон'],
  to:['Copy to compartment','انسخ إلى خانة','Bölmeye kopyala','Copier vers le module','Копировать в секцию'],
  copy:['Copy layout','انسخ التوزيع','Düzeni kopyala','Copier l’aménagement','Копировать компоновку'],
  light:['Apply lighting to more compartments','طبّق الإضاءة على خانات أخرى','Aydınlatmayı diğer bölmelere uygula','Appliquer l’éclairage à d’autres modules','Применить подсветку к другим секциям'],
  lightHelp:['Choose where to apply the current compartment’s lighting.','اختر الخانات التي تريد تطبيق إضاءة الخانة الحالية عليها.','Mevcut bölmenin aydınlatmasının uygulanacağı yerleri seçin.','Choisissez les modules qui reprennent l’éclairage actuel.','Выберите секции для применения текущей подсветки.'],
  applyLight:['Apply lighting','طبّق الإضاءة','Aydınlatmayı uygula','Appliquer l’éclairage','Применить подсветку'],
  applied:['Layout applied.','تم تطبيق التوزيع.','Düzen uygulandı.','Aménagement appliqué.','Компоновка применена.'],
  copied:['Layout copied.','تم نسخ التوزيع.','Düzen kopyalandı.','Aménagement copié.','Компоновка скопирована.'],
  noFit:['This layout does not fit the selected compartment. Try fewer shelves or drawers.','التوزيع لا يناسب مقاس الخانة. جرّب عدداً أقل من الرفوف أو الأدراج.','Düzen bu bölmeye sığmıyor. Daha az raf veya çekmece deneyin.','Cet aménagement ne tient pas dans le module. Essayez moins de tablettes ou de tiroirs.','Компоновка не помещается. Попробуйте меньше полок или ящиков.'],
  failed:['Templates could not be saved on this device.','تعذّر حفظ القوالب على هذا الجهاز.','Şablonlar bu cihaza kaydedilemedi.','Impossible d’enregistrer les modèles sur cet appareil.','Не удалось сохранить шаблоны на этом устройстве.'],
  saved:['Template saved on this device.','حُفظ القالب على هذا الجهاز.','Şablon bu cihaza kaydedildi.','Modèle enregistré sur cet appareil.','Шаблон сохранён на этом устройстве.'],
  deleted:['Template deleted.','حُذف القالب.','Şablon silindi.','Modèle supprimé.','Шаблон удалён.'],
  duplicate:['Use a different template name.','اختر اسماً آخر للقالب.','Farklı bir şablon adı kullanın.','Choisissez un autre nom.','Введите другое название.'],
  limit:['You can save up to 20 templates.','يمكنك حفظ 20 قالباً.','En fazla 20 şablon kaydedebilirsiniz.','Vous pouvez enregistrer 20 modèles.','Можно сохранить до 20 шаблонов.'],
  updated:['Compartments updated: {count}.','عدد الخانات التي طُبّقت عليها الإضاءة {count}.','Güncellenen bölme sayısı: {count}.','Modules mis à jour : {count}.','Обновлено секций: {count}.'],
  missing:['Some lighting positions were unavailable in {count} compartments.','بعض مواضع الإضاءة لا تتوفر في {count} من الخانات.','Bazı aydınlatma konumları {count} bölmede yok.','Certains emplacements sont indisponibles dans {count} modules.','В {count} секциях доступны не все позиции.'],
  noTarget:['Add another compartment to use this option.','أضف خانة أخرى لتستخدم هذا الخيار.','Bu seçenek için bir bölme daha ekleyin.','Ajoutez un module pour utiliser cette option.','Для этой функции добавьте секцию.']
};

export function createLayoutAssist({lang,node,action,icon,label,getSource,getTargets,applyLayout,applyLighting,length,number}) {
  const langIndex = Math.max(0, ['en','ar','tr','fr','ru'].indexOf(lang));
  const text = (key, values = {}) => captions[key][langIndex].replace(/\{(\w+)\}/g, (_, name) => values[name]);
  const update = (element, value) => { if (element.textContent !== value) element.textContent = value; };
  const show = (element, visible) => { if (element.hidden === visible) element.hidden = !visible; };
  const storage = () => window.localStorage;
  const card = node('section','cad-wardrobe-editor-group cad-wardrobe-space-card');
  card.dataset.wardrobeSpace = '';
  const heading = node('h4','cad-wardrobe-group-heading'), headingText = node('span');
  heading.append(icon('grid'),headingText);
  const measures = node('dl','cad-wardrobe-space-measures');
  const values = ['width','height','depth'].map(key => {
    const row = node('div'), value = node('dd');
    row.append(node('dt','',label(key)),value);
    measures.append(row);
    return value;
  });
  const slope = node('p','cad-wardrobe-light-hint',text('sloped'));
  const rail = node('div','cad-wardrobe-space-rail'), railValue = node('bdi');
  rail.append(node('strong','',text('hanging')),railValue,node('p','cad-wardrobe-light-hint',text('hangingHelp')));
  const tight = node('p','cad-wardrobe-space-warning');
  tight.dataset.wardrobeShelfWarning = '';
  tight.setAttribute('aria-live','polite');
  card.append(heading,measures,slope,rail,tight);
  function disclosure(key, symbol, help) {
    const details = node('details','cad-wardrobe-door-section cad-wardrobe-assist');
    const summary = node('summary','',text(key));
    summary.prepend(icon(symbol));
    const body = node('div','cad-wardrobe-assist-body');
    body.append(node('p','cad-wardrobe-light-hint',text(help)));
    details.append(summary,body);
    return {details,body};
  }
  function control(parent, key, tag) {
    const row = node('label','cad-wardrobe-assist-field',text(key)), input = node(tag);
    row.append(input);
    parent.append(row);
    return input;
  }
  function feedback(parent) {
    const status = node('p','cad-wardrobe-assist-status');
    status.setAttribute('role','status');
    parent.append(status);
    return status;
  }
  function option(value, name) {
    const el = node('option','',name);
    el.value = value;
    return el;
  }
  const layouts = disclosure('layouts','copy','layoutHelp');
  const lighting = disclosure('light','light','lightHelp');
  layouts.details.dataset.wardrobeLayoutAssist = 'templates';
  lighting.details.dataset.wardrobeLayoutAssist = 'lighting';
  let templates = readBayTemplates(storage);
  const name = control(layouts.body,'templateName','input');
  name.type = 'text';
  name.maxLength = 40;
  name.dataset.wardrobeTemplateName = '';
  const save = action(text('save'),'check',saveTemplate);
  save.disabled = true;
  name.addEventListener('input',() => {save.disabled = !name.value.trim();});
  name.addEventListener('keydown',event => { if (event.key === 'Enter' && !save.disabled) saveTemplate(); });
  layouts.body.append(save);
  const saved = node('div','cad-wardrobe-assist-body');
  const template = control(saved,'templates','select');
  template.dataset.wardrobeTemplate = '';
  const apply = action(text('apply'),'check',() => {
    const item = templates[Number(template.value)];
    if (template.value && item) update(layoutStatus,text(applyLayout(null,item.layout)?'applied':'noFit'));
  });
  const remove = action(text('remove'),'delete',() => {
    if (template.value && store(templates.filter((_,index) => index !== Number(template.value)),'deleted')) {
      (templates.length ? template : name).focus({preventScroll:true});
    }
  });
  const templateActions = node('div','cad-wardrobe-assist-actions');
  templateActions.append(apply,remove);
  saved.append(templateActions);
  layouts.body.append(saved);
  const copyGroup = node('div','cad-wardrobe-assist-body');
  const target = control(copyGroup,'to','select');
  target.dataset.wardrobeCopyTarget = '';
  const copy = action(text('copy'),'copy',() => {
    const destination = getTargets().find(item => item.key === target.value);
    if (destination) update(layoutStatus,text(applyLayout(destination,bayLayout(getSource().bay))?'copied':'noFit'));
  });
  copyGroup.append(copy);
  const copyEmpty = node('p','cad-wardrobe-light-hint',text('noTarget'));
  layouts.body.append(copyGroup,copyEmpty);
  const layoutStatus = feedback(layouts.body);
  const choices = node('div','cad-wardrobe-assist-targets');
  choices.dataset.wardrobeLightTargets = '';
  const lightEmpty = node('p','cad-wardrobe-light-hint',text('noTarget'));
  const checkedTargets = () => Array.from(choices.querySelectorAll('input:checked'),input => input.value);
  const submit = action(text('applyLight'),'check',() => {
    const keys = checkedTargets(), targets = getTargets().filter(item => keys.includes(item.key));
    if (!targets.length) return;
    const {changed,adjusted} = applyLighting(targets);
    update(lightStatus,text('updated',{count:number(changed)}) +
      (adjusted ? ' ' + text('missing',{count:number(adjusted)}) : ''));
  });
  lighting.body.append(choices,lightEmpty,submit);
  const lightStatus = feedback(lighting.body);
  const syncActions = () => {
    apply.disabled = remove.disabled = !template.value;
    copy.disabled = !target.value;
    submit.disabled = !checkedTargets().length;
  };
  for (const input of [template,target,choices]) input.addEventListener('change',syncActions);
  function syncTemplates(selection = '') {
    template.replaceChildren(option('',text('choose')),...templates.map((item,index) => option(String(index),item.name)));
    template.value = selection;
    show(saved,templates.length > 0);
    syncActions();
  }
  function store(next, message, selection = '') {
    if (!writeBayTemplates(storage,next)) {
      update(layoutStatus,text('failed'));
      return false;
    }
    templates = next;
    syncTemplates(selection);
    update(layoutStatus,text(message));
    return true;
  }
  function saveTemplate() {
    const title = name.value.trim(), source = getSource();
    if (!title || !source.parts.length) return;
    templates = readBayTemplates(storage);
    if (templates.some(item => item.name.toLocaleLowerCase(lang) === title.toLocaleLowerCase(lang))) {
      update(layoutStatus,text('duplicate'));
    } else if (templates.length >= 20) {
      update(layoutStatus,text('limit'));
    } else if (store([...templates,{name:title,layout:bayLayout(source.bay)}],'saved',String(templates.length))) {
      name.value = '';
      save.disabled = true;
      name.focus({preventScroll:true});
    }
  }
  let targetSignature = null;
  let previousSource = '';
  function syncTargets(targets) {
    const signature = targets.map(({key,name}) => key + ' ' + name).join('|');
    if (signature === targetSignature) return;
    targetSignature = signature;
    target.replaceChildren(option('',text('choose')),...targets.map(item => option(item.key,item.name)));
    choices.replaceChildren(...targets.map(item => {
      const check = node('input');
      check.type = 'checkbox';
      check.value = item.key;
      const row = node('label','',item.name);
      row.prepend(check);
      return row;
    }));
    show(copyGroup,targets.length > 0);
    show(copyEmpty,targets.length === 0);
    show(lightEmpty,targets.length === 0);
    show(submit,targets.length > 0);
    syncActions();
  }
  for (const {details} of [lighting,layouts]) details.addEventListener('toggle',() => {
    if (details.open) syncTargets(getTargets());
  });
  syncTemplates();
  return {card,layouts:layouts.details,lighting:lighting.details,sync() {
    const {run,parts,index,side} = getSource(), measurements = measureBay(run,parts,index);
    const source = side + '-' + index;
    if (source !== previousSource) {
      previousSource = source;
      update(layoutStatus,'');
      update(lightStatus,'');
    }
    show(card,!!measurements);
    show(layouts.details,!!measurements);
    show(lighting.details,!!measurements);
    if (!measurements) return;
    update(headingText,text('space') + ' · ' + label('bay') + ' ' + number(index+1));
    ['width','height','depth'].forEach((key,i) => update(values[i],length(measurements[key])));
    show(slope,!!(run.endAngle || run.atticRoof));
    show(rail,measurements.hanging.length > 0);
    update(railValue,measurements.hanging.map(length).join(' · '));
    show(tight,measurements.tight.length > 0);
    update(tight,measurements.tight.length ? text('tight',{gap:length(Math.min(...measurements.tight)),guide:length(shelfSpaceGuide)}) : '');
    if (layouts.details.open || lighting.details.open) syncTargets(getTargets());
  }};
}
