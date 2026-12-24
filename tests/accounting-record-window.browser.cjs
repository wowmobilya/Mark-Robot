"use strict";

const assert = require("node:assert/strict");
const { test } = require("node:test");
const path = require("node:path");
const { chromium } = require("playwright");
const seen = require("./fixtures/seen-shell-prompts.cjs");

const root = path.resolve(__dirname, "..");
const origin = "https://workspace.test";
const accounting = "#page-invoices";
const cards = "#invListContainer .inv-card";
const total = 600;

test("long accounting list uses bounded pages on a touch tablet and keeps full filters and navigation", async t => {
  const browser = await chromium.launch();
  t.after(() => browser.close());
  const p = await browser.newPage({
    viewport: { width: 1067, height: 712 },
    hasTouch: true, serviceWorkers: "block", locale: "ar", reducedMotion: "reduce",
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
  await p.locator('#wowHomeDock [data-wow-route="invoices"]').tap();
  await p.locator(accounting + ".active").waitFor();

  const list = p.locator(cards);
  const bar = p.locator(accounting + " .wow-range").first();
  const status = bar.getByRole("status");
  const waitForRange = label => p.waitForFunction(
    ({ accounting, label }) => document.querySelector(accounting + ' .wow-range:not([hidden]) [role="status"]')?.textContent === label,
    { accounting, label },
  );

  assert.equal(await list.count(), 12);
  assert.equal(await list.first().getAttribute("data-invoice-id"), "row-599");
  assert.match(await list.first().textContent(), /699[.,]00/);
  assert.equal(await status.textContent(), "1–12 / 600");
  const next = bar.getByRole("button").last();
  await next.press("Enter");
  await waitForRange("13–24 / 600");
  assert.equal(await list.first().getAttribute("data-invoice-id"), "row-587");
  assert.equal(await status.evaluate(el => document.activeElement === el), true);

  // Portrait, tablet landscape and a larger surface redraw without losing
  // the record anchor. The smaller page can be searched past its last row.
  await p.setViewportSize({ width: 712, height: 1067 });
  await waitForRange("13–24 / 600");
  assert.equal(await list.count(), 12);
  const cardButton = list.first().locator("button:visible").first();
  await cardButton.focus();
  await p.setViewportSize({ width: 1366, height: 980 });
  await p.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))));
  assert.equal(await list.count(), 12, "resize preserves the mounted, focused record");
  assert.equal(await cardButton.evaluate(button => document.activeElement === button), true);
  await cardButton.blur();
  await p.setViewportSize({ width: 712, height: 1067 });
  await waitForRange("13–24 / 600");
  await p.setViewportSize({ width: 1366, height: 980 });
  await waitForRange("1–36 / 600");
  assert.equal(await list.count(), 36);
  assert.equal(await p.locator('#invListContainer [data-invoice-id="row-587"]').count(), 1);
  await p.setViewportSize({ width: 1067, height: 712 });
  await waitForRange("1–12 / 600");
  assert.equal(await list.count(), 12);

  await p.locator("#invSearch").fill("CELL-4-END");
  await p.locator('#invListContainer [data-invoice-id="row-4"]').waitFor();
  assert.equal(await list.count(), 1);
  assert.equal(await bar.isHidden(), true);
  assert.match(await list.first().textContent(), /104[.,]00/);
  await p.locator(accounting + " .sct-back-btn").first().tap();
  await p.locator("#page-dashboard.active").waitFor();
  await p.locator('#wowHomeDock [data-wow-route="invoices"]').tap();
  await p.locator(accounting + ".active").waitFor();
  assert.equal(await p.locator("#invSearch").inputValue(), "CELL-4-END");
  assert.equal(await list.first().getAttribute("data-invoice-id"), "row-4");

  await p.locator("#invSearch").fill("");
  await waitForRange("1–12 / 600");
  assert.equal(await list.first().getAttribute("data-invoice-id"), "row-599");
  assert(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1));
  assert.deepEqual(errors, []);
});
