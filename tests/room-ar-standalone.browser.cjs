"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const path = require("node:path");
const { chromium, webkit } = require("playwright");
const { handoff } = require("../mark-designer/web/room-ar.js");

const root = path.resolve(__dirname, "../mark-designer/web");
const origin = "https://room-preview.test";
const model = {parts: [{
  plane: "xy", origin: [345, -120, 250], finish: "oak",
  outline: [[0, 0], [2200, 0], [2200, 850], [0, 850]], thickness: 720
}]};
const modelUrl = handoff(model, origin + "/");

test("standalone room shows design measurements and keeps theme independent of model size", async t => {
  const engine = process.env.BROWSER_ENGINE === "webkit" ? webkit : chromium;
  const executablePath = engine === chromium ? process.env.CHROMIUM_PATH : undefined;
  const browser = await engine.launch({executablePath});
  t.after(() => browser.close());
  for (const width of [360, 834, 1440]) {
    await t.test(width + "px", async () => {
      const page = await browser.newPage({viewport: {width, height: 900}, hasTouch: width < 1000, reducedMotion: "reduce"});
      try {
        page.setDefaultTimeout(4000);
        await page.route(origin + "/**", route => {
          const filename = path.basename(new URL(route.request().url()).pathname);
          return route.fulfill({path: path.join(root, filename)});
        });
        await page.goto(modelUrl);
        const metrics = page.locator("#ar-measurements");
        const digits = text => text.replace(/[٠-٩]/g, char => String(char.charCodeAt(0) - 1632));
        const dimensions = digits(await metrics.innerText()).match(/[0-9]+/g);
        assert.deepEqual(dimensions, ["220", "85", "72"]);
        const theme = page.locator("#ar-theme");
        assert.equal(await theme.inputValue(), "auto");
        await theme.selectOption("dark");
        const background = () => page.evaluate(() => getComputedStyle(document.body).backgroundColor);
        const dark = await background();
        await theme.selectOption("light");
        assert.notEqual(await background(), dark);
        await theme.selectOption("auto");
        await page.locator("#ar-orbit").press("ArrowRight");
        assert.deepEqual(digits(await metrics.innerText()).match(/[0-9]+/g), dimensions);
        assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth));
      } finally {
        await page.close();
      }
    });
  }
});
