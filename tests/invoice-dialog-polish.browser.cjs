const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const {chromium, webkit} = require('playwright');
const markShellPromptsSeen = require('./fixtures/seen-shell-prompts.cjs');
const root = path.resolve(__dirname, '..');

async function app(t, {width, height}) {
  const engine = process.env.BROWSER_ENGINE === 'webkit' ? webkit : chromium;
  const browser = await engine.launch(engine === chromium ? {executablePath: process.env.CHROMIUM_PATH} : {});
  t.after(() => browser.close());
  const page = await browser.newPage({viewport: {width, height}, hasTouch: width < 900, reducedMotion: 'reduce', serviceWorkers: 'block'});
  await markShellPromptsSeen(page);
  await page.route('**/*', async route => {
    const url = new URL(route.request().url());
    if (url.origin !== 'https://invoice-windows.test') return route.abort();
    const file = path.resolve(root, '.' + (url.pathname === '/' ? '/index.html' : url.pathname));
    if (!file.startsWith(root + path.sep)) return route.abort();
    try { return await route.fulfill({path: file}); }
    catch { return route.fulfill({status: 404, body: ''}); }
  });
  await page.goto('https://invoice-windows.test/');
  await page.locator('#wfStartupCover').waitFor({state: 'hidden'});
  await page.evaluate(() => { setLang('ar'); document.documentElement.dataset.theme = 'dark'; });
  return page;
}

async function withinViewport(locator, viewport) {
  const bounds = await locator.boundingBox();
  assert(bounds && bounds.x >= -1 && bounds.y >= -1 &&
    bounds.x + bounds.width <= viewport.width + 1 && bounds.y + bounds.height <= viewport.height + 1, JSON.stringify(bounds));
  return bounds;
}

test('invoice preview keeps its controls outside the scrollable paper on mobile, landscape and desktop', async t => {
  const viewport = {width: 320, height: 640};
  const page = await app(t, viewport);
  await page.evaluate(() => {
    const paper = document.createElement('div');
    paper.style.height = '2290px';
    paper.dataset.wfCanonical = 'fixture';
    paper.append(Object.assign(document.createElement('div'), {className: 'wf-pdf-page'}));
    document.getElementById('invoicePaperWrap').replaceChildren(paper);
    openModal('pdfModal');
  });
  const preview = page.locator('#pdfModal.wf-invoice-preview');
  const panel = preview.locator(':scope > .modal');
  const language = preview.locator('#wfInvoicePreviewLanguage');
  const viewportBox = preview.locator('.wf-invoice-preview-viewport');
  const footer = preview.locator('.wf-invoice-preview-footer');
  await preview.waitFor();
  await page.waitForFunction(() => Number(document.getElementById('invoicePaperWrap').style.getPropertyValue('--wf-invoice-preview-scale')) > 0);
  for (const view of [viewport, {width: 740, height: 380}, {width: 1440, height: 900}]) {
    await page.setViewportSize(view);
    const bounds = await withinViewport(panel, view);
    await withinViewport(footer, view);
    const area = await withinViewport(viewportBox, view);
    assert(area.height > 100, JSON.stringify([view, area]));
    const controls = await preview.locator('.wf-preview-control:visible, .wf-invoice-preview-actions > button:visible').evaluateAll(nodes => nodes.map(el => [el.getBoundingClientRect().width, el.getBoundingClientRect().height]));
    assert(controls.every(([width, height]) => width >= 44 && height >= 44), JSON.stringify(controls));
    assert.equal(await preview.locator('.wf-invoice-preview-actions > button').count(), 3);
    assert.equal(await preview.locator('button[onclick="printInvoice()"]').count(), 1);
    if (view.width === 1440) assert(bounds.width <= 1100 && bounds.x >= 100, JSON.stringify(bounds));
    await viewportBox.evaluate(el => { el.scrollTop = 10000; });
    await withinViewport(footer, view);
  }
  await language.click();
  assert.equal(await language.getAttribute('aria-expanded'), 'true');
  await withinViewport(preview.locator('#wf14PreviewLangControl'), {width: 1440, height: 900});
  assert.equal(await panel.evaluate(el => getComputedStyle(el).animationName), 'none');
});

test('invoice tools navigate, fit, find Arabic text and copy permitted facts without modifying the paper', async t => {
  const view={width:320,height:640};
  const page=await app(t,view);
  const original=await page.evaluate(()=>{
    window.invoiceClipboard=[];
    Object.defineProperty(navigator,'clipboard',{configurable:true,value:{writeText:async value=>{window.invoiceClipboard.push(value);}}});
    _lastPreviewInv={id:'invoice-tools-fixture',invNo:'ALT-101',companyName:'شركة الأثاث',currency:'TRY',usdTry:32,grandTotal:160,depositUSD:20,payments:[],items:[{name:'كرسي'}]};
    const paper=document.createElement('div');paper.dataset.wfCanonical='fixture';
    for(const label of ['كُرْسي ١٢','طاولة','كرسي 12']){
      const panel=document.createElement('article');panel.className='wf-pdf-page';
      panel.style.cssText='box-sizing:border-box;height:1139px;padding:90px 40px;background:white;color:black';
      const line=document.createElement('p');line.dir='rtl';line.textContent=label;panel.append(line);paper.append(panel);
    }
    const wrap=document.getElementById('invoicePaperWrap');wrap.replaceChildren(paper);openModal('pdfModal');
    return wrap.innerHTML;
  });
  const modal=page.locator('#pdfModal'),tools=modal.locator('.wf-preview-tools'),pageNumber=tools.locator('.wf-preview-page-input');
  const toggle=modal.locator('.wf-preview-tools-toggle'), paper=modal.locator('#invoicePaperWrap');
  assert.equal(await tools.isVisible(),false);
  await toggle.click();await withinViewport(tools,view);
  await modal.getByRole('button',{name:'الصفحة التالية',exact:true}).click();
  assert.equal(await pageNumber.inputValue(),'2');
  await pageNumber.fill('٣');await pageNumber.press('Enter');
  assert.equal(await pageNumber.inputValue(),'3');
  await modal.getByRole('button',{name:'الصفحة السابقة',exact:true}).click();
  await modal.getByRole('button',{name:'تكبير',exact:true}).click();
  await page.waitForFunction(()=>document.getElementById('invoicePaperWrap').dataset.zoom==='manual');
  assert.match(await modal.locator('.wf-preview-page-count').textContent(),/2 \/ 3/);
  const whole=modal.getByRole('button',{name:'الصفحة كاملة',exact:true});
  await whole.click();
  await page.waitForFunction(()=>document.querySelector('.wf-preview-pagination > :last-child').getAttribute('aria-pressed')==='true');
  assert(await page.evaluate(()=>{
    const current=document.querySelectorAll('.wf-pdf-page')[1].getBoundingClientRect();
    const viewport=document.querySelector('.wf-invoice-preview-viewport').getBoundingClientRect();
    return current.top>=viewport.top&&current.bottom<=viewport.bottom;
  }));
  const query=modal.getByRole('searchbox',{name:'بحث داخل الفاتورة'});
  await query.fill('كرسي 12');
  await page.waitForFunction(()=>document.querySelector('.wf-preview-find > output').textContent==='1 / 2');
  const marker=modal.locator('.wf-preview-search-marker');
  assert.equal(await marker.isVisible(),true);
  await modal.getByRole('button',{name:'النتيجة التالية',exact:true}).click();
  assert.equal(await modal.locator('.wf-preview-find > output').textContent(),'2 / 2');
  await query.fill('غائب');
  await page.waitForFunction(()=>document.querySelector('.wf-preview-find > output').textContent==='لا توجد نتائج');
  assert.equal(await marker.isVisible(),false);
  await tools.locator('.wf-preview-summary > summary').click();
  const facts=tools.locator('.wf-preview-facts');
  assert.match(await facts.innerText(),/5,120\.00/);
  assert.match(await facts.innerText(),/640\.00/);
  assert.match(await facts.innerText(),/4,480\.00/);
  assert.deepEqual(await page.evaluate(()=>window.invoiceClipboard),[]);
  await tools.getByRole('button',{name:'نسخ الرقم',exact:true}).click();
  await tools.getByRole('button',{name:'نسخ الملخص',exact:true}).click();
  const [reference, summary]=await page.evaluate(()=>window.invoiceClipboard);
  assert.equal(reference,'ALT-101');assert.match(summary,/4,480\.00/);
  assert.equal(await paper.innerHTML(),original);
  await page.evaluate(()=>{
    const can=window.WFAccountAccess.can;
    window.WFAccountAccess.can=permission=>permission==='invoices.export'?false:can(permission);
    window.dispatchEvent(new Event('wf-account-access-change'));
  });
  const denied=tools.getByRole('button',{name:'نسخ الملخص',exact:true,includeHidden:true});
  assert.equal(await denied.isVisible(),false);
  await denied.evaluate(button=>button.click());
  assert.equal(await page.evaluate(()=>window.invoiceClipboard.length),2);
  await page.evaluate(()=>{
    const can=window.WFAccountAccess.can;
    window.WFAccountAccess.can=permission=>permission==='invoices.view'?false:can(permission);
    window.dispatchEvent(new Event('wf-account-access-change'));
  });
  assert.equal(await modal.isVisible(),false);
  assert.equal(await facts.innerText(),'');
});

async function checkInvoiceWindows(t, desktop) {
  const phone = {width: 320, height: 570};
  const wide = {width: 1440, height: 900};
  // Resizing does not change a Playwright context's pointer type.
  const viewport = desktop ? wide : phone;
  const page = await app(t, viewport);
  await page.evaluate(() => openPrintOptionsModal('general'));
  const print = page.locator('#printOptionsModal');
  const tools = print.locator('div:has(> #poSaveActionBtn)');
  const panel = print.locator(':scope > .modal');
  assert.equal(await page.evaluate(() => matchMedia('(pointer:coarse)').matches), !desktop);
  for (const view of desktop ? [wide] : [phone, {width: 740, height: 380}, {width: 768, height: 1138}, {width: 1138, height: 768}, wide]) {
    await page.setViewportSize(view);
    await panel.evaluate(node => { node.scrollTop = 0; });
    const languages = panel.locator('.wf14-print-language-card');
    assert.equal(await languages.locator('button[data-pl]').count(), 5);
    assert.ok(await languages.locator('.wf14-pl-name').evaluateAll(labels =>
      labels.length === 5 && labels.every(label => label.clientWidth > 0 && label.scrollWidth <= label.clientWidth + 1)),
    'language names should be legible without ellipsis');
    assert.ok(await languages.evaluate(card => card.scrollHeight <= card.clientHeight + 1 &&
      card.scrollWidth <= card.clientWidth + 1), 'every invoice language fits inside its card');
    await withinViewport(print.locator('.modal-close'), view);
    await withinViewport(tools, view);
    assert.equal(await tools.locator('button:visible').count(), 4);
    assert((await tools.locator('button').evaluateAll(nodes => nodes.map(el => el.getBoundingClientRect().height))).every(height => height >= 44));
    const bounds = await withinViewport(panel, view);
    if (desktop) assert(bounds.width <= 880 && bounds.x >= 200, JSON.stringify(bounds));
    else {
      const frame = await withinViewport(print, view);
      assert(Math.abs(bounds.width - frame.width) < 2 && Math.abs(bounds.height - view.height) < 2, JSON.stringify({view, frame, bounds}));
    }
    await panel.evaluate(node => { node.scrollTop = 10000; });
    await withinViewport(tools, view);
    await withinViewport(print.locator('.modal-close'), view);
  }
  await page.evaluate(() => {
    closeModal('printOptionsModal');
    const share = document.getElementById('wfUnifiedShareOverlay');
    share.classList.add('open');
    share.setAttribute('aria-hidden', 'false');
  });
  const sharePanel = page.locator('#wfUnifiedShareOverlay > .wf-share-panel');
  const shareOverlay = page.locator('#wfUnifiedShareOverlay');
  const centered = await withinViewport(sharePanel, {width: 1440, height: 900});
  const shade = await shareOverlay.boundingBox();
  assert(Math.abs(centered.x * 2 + centered.width - (shade.x * 2 + shade.width)) < 2, JSON.stringify(centered));
  await page.setViewportSize(phone);
  const docked = await withinViewport(sharePanel, phone);
  assert(Math.abs(docked.y + docked.height - phone.height) < 2);
  await withinViewport(sharePanel.locator('.wf-share-close'), phone);
  assert.equal(await sharePanel.locator('.wf-share-choice').count(), 2);
  await sharePanel.locator('.wf-share-close').click();
  assert.equal(await sharePanel.isVisible(), false);
}

test('invoice print and share windows keep accessible controls inside short and compact viewports', t => checkInvoiceWindows(t, false));
test('invoice print and share windows stay centered and bounded on a mouse desktop', t => checkInvoiceWindows(t, true));

test('the shared slide stays short and yields to the app motion setting', async t => {
  const page=await app(t,{width:390,height:760});
  await page.emulateMedia({reducedMotion:'no-preference'});
  const motion=await page.evaluate(()=>{
    delete document.documentElement.dataset.wfMotion;
    openPrintOptionsModal('general');
    const panel=document.querySelector('#printOptionsModal > .modal');
    const animation=panel.getAnimations().find(item=>item.animationName==='wf-slide-in-bottom');
    if(!animation)return null;
    const frames=animation.effect.getKeyframes();
    document.documentElement.dataset.wfMotion='reduced';
    return {first:frames[0].transform,last:frames.at(-1).transform,duration:animation.effect.getTiming().duration,
      reduced:getComputedStyle(panel).animationName};
  });
  assert.deepEqual(motion,{first:'translateY(12px)',last:'translateY(0px)',duration:190,reduced:'none'});
});

test('closed delivery confirmation stays out of the tab order and the details fit a narrow Arabic screen', async t => {
  const viewport = {width: 320, height: 470};
  const page = await app(t, viewport);
  const modal = page.locator('#deliverModal');
  const confirm = modal.locator('#deliverModalConfirmBtn');
  const cancel = modal.locator('#deliverModalCancelBtn');
  assert.equal(await confirm.evaluate(node => { node.focus(); return node === document.activeElement; }), false);
  await page.evaluate(() => {
    S.invoices.push({
      id: 'delivery-ui-fixture', invNo: 'INV-112', companyName: 'شركة أثاث وتصميم وتصنيع بفرعها الرئيسي', currency: 'TRY',
      grandTotal: 930, loadDate: '2026-12-01', deliveryDate: '2026-12-04'
    });
    openDeliverModal('delivery-ui-fixture');
  });
  await withinViewport(cancel, viewport);
  await withinViewport(confirm, viewport);
  assert.equal(await modal.locator('#deliverModalInvNo').textContent(), 'INV-112');
  assert.match(await modal.locator('#deliverModalInvCo').textContent(), /تصنيع/);
  assert.equal(await confirm.evaluate(node => getComputedStyle(node).color), 'rgb(255, 255, 255)');
  await cancel.click();
  assert.equal(await confirm.isVisible(), false);
  assert.equal(await page.evaluate(() => S.invoices.find(inv => inv.id === 'delivery-ui-fixture').delivered ?? false), false);
});
