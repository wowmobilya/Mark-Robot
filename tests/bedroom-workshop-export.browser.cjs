'use strict';

const {test} = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const http = require('node:http');
const path = require('node:path');
const {chromium, webkit, devices} = require('playwright');

async function serveWorkshop(t) {
  const root = path.resolve(__dirname, '..');
  const server = http.createServer(async (req, res) => {
    const {pathname} = new URL(req.url, 'http://localhost');
    if (pathname === '/') {
      res.setHeader('Content-Type', 'text/html; charset=utf-8');
      res.end('<meta name="viewport" content="width=device-width,initial-scale=1"><script src="/cad-core.js"></script>');
      return;
    }
    const file = path.resolve(root, '.' + pathname);
    if (file.startsWith(root + path.sep) && /\.m?js$/.test(file)) {
      try {
        const bytes = await fs.readFile(file);
        res.setHeader('Content-Type', 'text/javascript; charset=utf-8');
        res.end(bytes);
        return;
      } catch { /* A missing module must produce a real HTTP error. */ }
    }
    res.writeHead(404);
    res.end();
  });
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  t.after(() => new Promise(resolve => { server.close(resolve); server.closeAllConnections(); }));
  return 'http://127.0.0.1:' + server.address().port;
}

for (const [engine, type] of Object.entries({webkit, chromium})) {
  if (process.env.BROWSER_ENGINE && process.env.BROWSER_ENGINE !== engine) continue;
  test(engine + ' exports the same workshop files off the UI thread and recovers after cancellation', async t => {
    const url = await serveWorkshop(t);
    const browser = await type.launch(engine === 'chromium' && process.env.CHROMIUM_PATH
      ? {executablePath:process.env.CHROMIUM_PATH} : {});
    t.after(() => browser.close());
    const page = await browser.newPage(engine === 'webkit' ? devices['iPhone 13'] : devices['Pixel 7']);
    const errors = [];
    const workers = [];
    page.on('pageerror', error => errors.push(error.message));
    page.on('worker', worker => workers.push(new URL(worker.url()).pathname));
    await page.goto(url);
    const result = await page.evaluate(async () => {
      const [{defaultWardrobe}, {buildConfiguredWardrobe}, {defaultRearRebate}, {factoryProfileStore},
        {workshopZip, workshopSawCsv, wardrobeFilename}, {prepareWorkshopExport}, {unzipSync}] = await Promise.all([
        import('/modules/cad/bedroom-wardrobe.mjs'), import('/modules/cad/bedroom-corner.mjs'),
        import('/modules/cad/bedroom-rebate.mjs'), import('/modules/cad/bedroom-factory-profile.mjs'),
        import('/modules/cad/bedroom-workshop.mjs'), import('/modules/cad/bedroom-workshop-export.mjs'),
        import('/vendor/fflate/0.8.4/browser.mjs')
      ]);
      const bays = Array.from({length:5}, (_, index) => ({
        weight:1, shelves:index % 2 ? 2 : 4, drawers:index % 2 ? 3 : 0, doors:1, rail:false
      }));
      const spec = {...defaultWardrobe(), width:3400, bays, returnWing:{width:1980, bays:bays.slice(0, 3)},
        backThicknessMm:8, backPanel:defaultRearRebate(18, 8), joinery:'minifix-15', joineryPilotDepth:11, led:true};
      const name = 'خزانة / Atölye';
      const lang = 'tr';
      const parts = buildConfiguredWardrobe(spec, lang);
      const profile = factoryProfileStore({}).create('Örnek atölye');
      profile.stations.find(station => station.id === 'drill').machine = 'AES SIRIUS';
      const job = {format:'zip', parts, spec, name, lang, profile};
      const start = performance.now();
      const reference = workshopZip(WFCadCore, parts, spec, name, lang, profile);
      const synchronousMs = performance.now() - start;
      const expectedSaw = workshopSawCsv(WFCadCore, parts, spec);

      // A fallback to the main-thread core would still create a valid file and mask a broken worker.
      const workerOnlyCore = new Proxy({}, {get() { throw Error('Unexpected synchronous export fallback'); }});
      let previous = performance.now();
      let longestGapMs = 0;
      let heartbeat = 0;
      function measureGap() {
        const now = performance.now();
        longestGapMs = Math.max(longestGapMs, now - previous);
        previous = now;
      }
      const timer = setInterval(() => { measureGap(); heartbeat++; }, 8);
      let exported;
      try {
        exported = await prepareWorkshopExport(workerOnlyCore, job);
        measureGap();
      } finally {
        clearInterval(timer);
      }
      if (!(exported.data instanceof Uint8Array)) throw Error('Expected transferred ZIP bytes');
      const expected = unzipSync(reference);
      const actual = unzipSync(exported.data);
      const paths = Object.keys(expected).sort();
      const mismatches = paths.filter(file => {
        const bytes = actual[file];
        return !bytes || bytes.length !== expected[file].length || expected[file].some((n, i) => n !== bytes[i]);
      });

      const controller = new AbortController();
      const cancellation = prepareWorkshopExport(workerOnlyCore, job, controller.signal)
        .then(() => 'resolved', error => error.name);
      setTimeout(() => controller.abort(), 0);
      const aborted = await cancellation;
      const saw = await prepareWorkshopExport(workerOnlyCore, {...job, format:'saw'});
      return {exportName:exported.filename, sawName:saw.filename, baseName:wardrobeFilename(name),
        sawEqual:saw.data === expectedSaw, paths, actualPaths:Object.keys(actual).sort(), mismatches,
        aborted, heartbeat, longestGapMs, synchronousMs, bytes:exported.data.byteLength, parts:parts.length};
    });
    assert.deepEqual(result.actualPaths, result.paths);
    assert.deepEqual(result.mismatches, []);
    assert.ok(result.paths.includes('Uretim/Fabrika-rotasi.csv'));
    assert.ok(result.paths.includes('Rear-rebate.json'));
    assert.ok(result.paths.some(file => file.startsWith('CNC-Panels/wing-')));
    assert.equal(result.exportName, result.baseName + '.zip');
    assert.equal(result.sawName, result.baseName + '-Ebatlama.csv');
    assert.equal(result.sawEqual, true);
    assert.equal(result.aborted, 'AbortError');
    assert.ok(result.heartbeat > 0, 'The document must process timer tasks while exporting a ZIP');
    assert.ok(workers.includes('/modules/cad/bedroom-workshop-worker.mjs'), workers.join(', '));
    assert.deepEqual(errors, []);
    t.diagnostic(result.parts + ' parts, ' + result.paths.length + ' matching files, ' + result.bytes +
      ' ZIP bytes; original synchronous call ' + Math.round(result.synchronousMs) +
      ' ms; worker export ' + result.heartbeat + ' heartbeats, largest observed gap ' +
      Math.round(result.longestGapMs) + ' ms.');
  });
}
