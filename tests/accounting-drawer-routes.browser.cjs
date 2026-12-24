"use strict";

const assert = require("node:assert/strict");
const { test } = require("node:test");
const path = require("node:path");
const { chromium } = require("playwright");
const seen = require("./fixtures/seen-shell-prompts.cjs");

const root = path.resolve(__dirname, "..");
const origin = "https://workspace.test";
const total = 3;

for(const width of [390, 777]) test("Accounting drawer opens routes from inside sections on touch at " + width, async t => {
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
  const drawer=p.locator("#sidebar");
  const nav=drawer.locator("#wf-nav-main");
  const group=(key)=>nav.locator('[data-wf-section="'+key+'"]>.wf-group-toggle');
  const menu=()=>p.locator(".page.active .wf-section-menu:visible,#desktopSidebarToggle:visible").first();
  const settle=()=>p.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))));
  const open=async()=>{
    await menu().tap();
    await p.locator("#sidebar.open").waitFor();
    await settle();
    assert.equal(await nav.locator('[data-wf-group-open]').count(),0);
  };
  const route=async key=>{
    await p.locator("#page-"+key+".active").waitFor();
    await p.locator("#sidebar.open").waitFor({state:"hidden"});
  };
  await p.locator('#wowHomeDock [data-wow-route="invoices"]').tap();
  await route("invoices");
  await p.locator("#page-invoices .wow-refine").tap();
  assert(await p.locator("#page-invoices .wow-status-bar").isVisible());
  await open();
  await group("finance").tap();
  await nav.locator('.nav-item[data-page="reports"]:visible').tap();
  await route("reports");
  await open();
  await group("catalog").tap();
  await nav.locator('.wf-destination-toggle[aria-controls="actions-nav_products"]').tap();
  await nav.locator('#actions-nav_products button[data-page="products"]:visible').tap();
  await route("products");
  await open();
  await group("home").tap();
  await nav.locator('#actions-nav_companies').waitFor({state:"hidden"});
  const clients=nav.locator('.nav-item[data-page="companies"]:visible');
  if(!await clients.count()){
    await group("sales").tap();
  }
  await clients.tap();
  await nav.locator('#actions-nav_companies button[data-page="companies"]:visible').tap();
  await route("companies");
  await open();
  await group("finance").tap();
  await p.locator("#sideOv.open").tap({position:{x:4,y:208}});
  await route("companies");
  await open();
  await group("home").tap();
  await group("finance").tap();
  await group("finance").press("Escape");
  await route("companies");
  await open();
  await group("finance").tap();
  // Native back can close the drawer while a reopen is queued. The next
  // open should start with the same unselected directory as a slow reopen.
  await p.evaluate(()=>{
    closeSidebar();
    toggleSidebar();
  });
  await settle();
  assert.equal(await nav.locator("[data-wf-group-open]").count(),0,"rapid close and reopen cleared the accordion");
  assert.equal(await nav.getAttribute("data-wf-directory-selection"),null);
  await group("finance").tap();
  const finance=nav.locator('.nav-item[data-page="finance"]:visible');
  await finance.tap();
  await route("finance");
  await open();
  await group("finance").tap();
  await p.evaluate(()=>goBack());
  await route("finance");
  await open();
  await p.locator("#wfSidebarClose").tap();
  await route("finance");
  assert.equal(await p.evaluate(()=>document.documentElement.dir),"rtl");
  assert.deepEqual(errors,[]);
});
