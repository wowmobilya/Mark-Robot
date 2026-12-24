"use strict";

const assert = require("node:assert/strict");
const { test } = require("node:test");
const { readFileSync } = require("node:fs");
const path = require("node:path");
const { chromium } = require("playwright");
const seen = require("./fixtures/seen-shell-prompts.cjs");

const root = path.resolve(__dirname, "..");
const origin = "https://workspace.test";
const total = 42;
const bridge=readFileSync(path.join(root,"flutter/mark_business/lib/src/workspace.dart"),"utf8");
const nativeBack=bridge.split("const _dismissSurface = r'''")[1].split("'''")[0];

for(const width of [390, 777]) test("Accounting keeps Back position across a same-session resume at " + width, async t => {
  const browser = await chromium.launch();
  t.after(() => browser.close());
  const p = await browser.newPage({
    viewport: { width, height: width === 390 ? 824 : 1067 },
    hasTouch: true, serviceWorkers: "block", locale: "ar", reducedMotion: "no-preference",
  });
  p.setDefaultTimeout(8000);

  const errors = [];
  p.on("pageerror", e => errors.push(e.message));
  await seen(p);
  await p.addInitScript(()=>localStorage.setItem("wf_touch_keyboard_mode","device"));
  await p.route("**/*", async route => {
    const url = new URL(route.request().url());
    if (url.origin !== origin || route.request().method() !== "GET") return route.abort();
    if (url.pathname.endsWith("/wow-cloud-config.js")) return route.fulfill({
      contentType: "text/javascript", body: "window.WOW_CLOUD_CONFIG={enabled:false};",
    });
    const file = path.resolve(root, "." + decodeURIComponent(url.pathname) + (url.pathname.endsWith("/") ? "index.html" : ""));
    if (!file.startsWith(root + path.sep)) return route.abort();
    try { await route.fulfill({ path: file }); }
    catch { await route.fulfill({ status: 404, body: "" }); }
  });
  await p.goto(origin + "/accounting/");
  await p.locator("#wfStartupCover").waitFor({ state: "hidden" });
  await p.locator("#mkWork").waitFor();
  await p.evaluate(() => WFAccountAccess.service.bootstrapOwner({
    name: "Demo", username: "record_window_demo", password: "Local-Only-Record-662",
  }));
  await p.locator("#wfHomeQuickTools").waitFor();
  await p.evaluate(count => {
    const today = WOWStatementCore.today();
    S.companies = [{ id: "demo", name: "عميل اختبار", type: "external" }];
    S.payments = [];
    S.invoices = Array.from({ length: count }, (_, i) => ({
      id: "row-" + i, companyId: "demo", companyName: "عميل اختبار", companyType: "external",
      invNo: "CELL-" + i + "-END", currency: "USD", grandTotal: i + 100,
      regDate: today, date: today, paymentDueDate: today, items: [],
    }));
    updateDash();
    dispatchEvent(new Event("wf-cloud-session-change"));
  }, total);
  await p.context().setOffline(true);
  // Simulate connectivity and the authority revision delivered by the
  // session providers. Leave their storage and the real route guards alone.
  await p.evaluate(()=>{
    const cloud=window.WFCloud,access=window.WFAccountAccess,service=access.service;
    const local=service.getSnapshot();
    const scope={...cloud?.getSnapshot?.(),sessionVersion:local.currentAccount.sessionVersion};
    window.WFCloud={...cloud,getSnapshot:()=>({...scope})};
    window.WFAccountAccess={...access,service:{...service,getSnapshot:()=>({
      ...local,currentAccount:{...local.currentAccount,sessionVersion:scope.sessionVersion},
    })}};
    window.changeNavigationFixtureScope=connection=>{
      if(connection==="new-scope")scope.sessionVersion++;
      // Offline grants can change the client generation string without
      // changing session authority or the revision of the ledger.
      scope.authGeneration=connection==="offline"?"saved-"+scope.sessionVersion:scope.sessionVersion;
      scope.connection=connection==="new-scope"?"online":connection;
      window.dispatchEvent(new CustomEvent("wf-cloud-session-change",{detail:{...scope}}));
    };
    window.changeNavigationFixtureScope("online");
  });
  const dock=p.locator("#wowHomeDock");
  const invoiceButton=dock.locator('[data-wow-route="invoices"]');
  const settle=()=>p.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))));
  await p.evaluate(()=>window.scrollTo({top:620,behavior:"instant"}));
  await settle();
  const original=await p.evaluate(()=>Math.round(scrollY));
  assert(original>40,"fixture must scroll before opening a section");
  await invoiceButton.tap();
  await p.locator("#page-invoices.active").waitFor();

  // Same-account connectivity transitions are implemented by the cloud client
  // as session-change events as well. No user, permission or workspace changed.
  for(const connection of ["checking","offline","online"]){
    await p.evaluate(connection=>changeNavigationFixtureScope(connection),connection);
  }
  if(width===390)await p.locator("#page-invoices.active .sct-back-btn").first().tap();
  else assert.equal(await p.evaluate(nativeBack),true,"the native WebView bridge handles the return");
  await p.locator("#page-dashboard.active").waitFor();
  await settle();
  const returned=await p.evaluate(()=>Math.round(scrollY));
  assert.ok(Math.abs(returned-original)<2,JSON.stringify({original,returned}));
  assert.equal(await invoiceButton.evaluate(el=>document.activeElement===el),true);
  await p.evaluate(()=>window.scrollTo({top:460,behavior:"instant"}));
  await invoiceButton.tap();
  await p.locator("#page-invoices.active").waitFor();
  await p.evaluate(()=>changeNavigationFixtureScope("new-scope"));
  await p.locator("#page-invoices.active .sct-back-btn").first().tap();
  await p.locator("#page-dashboard.active").waitFor();
  await settle();
  assert.equal(await p.evaluate(()=>scrollY),0,"the previous scope's position cannot follow the new scope");

  await p.evaluate(()=>showPage("create-invoice"));
  const notes=p.locator("#page-create-invoice.active #invNotes").first();
  const options=notes.locator("xpath=ancestor::details[1]");
  if(await options.count()&&await options.getAttribute("open")===null){
    await options.locator("summary").first().tap();
  }
  await p.evaluate(()=>{
    document.addEventListener("input",event=>{
      if(event.target.id==="invNotes")window.fixtureDraftInputTrusted=event.isTrusted;
    },true);
  });
  await notes.pressSequentially("unsaved local regression fixture");
  assert.equal(await p.evaluate(()=>window.fixtureDraftInputTrusted),true);
  await p.evaluate(()=>changeNavigationFixtureScope("checking"));
  await p.evaluate(()=>goBack());
  const confirm=p.locator("#wfDraftReturn[open]");
  await confirm.waitFor();
  assert.equal(await notes.inputValue(),"unsaved local regression fixture");

  // Invalidate the prior draft confirmation when authority really changes.
  await p.evaluate(()=>changeNavigationFixtureScope("new-scope"));
  await confirm.waitFor({state:"hidden"});
  assert.deepEqual(errors,[]);
});
