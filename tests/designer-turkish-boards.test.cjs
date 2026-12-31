'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const root = path.join(__dirname, '..');
const data = JSON.parse(fs.readFileSync(path.join(root, 'mark-designer/web/turkish-boards.json'), 'utf8'));
const doc = fs.readFileSync(path.join(root, 'docs/designer/turkish-boards-sources.md'), 'utf8');
const ISO = /^\d{4}-\d{2}-\d{2}$/;
const positive = n => typeof n === 'number' && Number.isFinite(n) && n > 0;
const isUrl = u => /^https?:$/.test(new URL(u).protocol);
const label = b => b.manufacturer + ' · ' + b.product;
const VERIFIED = ['page', 'search_excerpt'];

test('catalogue header and unique ids', () => {
  assert.equal(data.schema, 1);
  assert.match(data.checked, ISO);
  assert.ok(data.boards.length && data.fittings.length);
  const ids = [...data.boards, ...data.fittings].map(x => x.id);
  assert.equal(new Set(ids).size, ids.length);
  assert.equal(new Set(data.boards.map(label)).size, data.boards.length, 'the picker finds boards by label');
});

test('every entry has a source, a verification level and is documented', () => {
  for (const x of [...data.boards, ...data.fittings]) {
    assert.ok(isUrl(x.source_url), x.id);
    assert.ok(x.source_note && x.manufacturer && x.product, x.id);
    assert.ok(VERIFIED.includes(x.verification), x.id);
    assert.ok(doc.includes('`' + x.id + '`'), `${x.id} missing from sources doc`);
  }
});

test('boards carry plausible, sorted, unestimated figures', () => {
  for (const b of data.boards) {
    assert.ok(['mdf', 'mdflam', 'suntalam', 'hdf', 'plywood'].includes(b.kind), b.id);
    assert.ok(b.thicknesses_mm.length || b.thickness_range_mm, `${b.id} has no thickness data`);
    assert.ok(b.thicknesses_mm.every(t => positive(t) && t <= 50), b.id);
    if (b.thickness_range_mm) {
      const [low, high] = b.thickness_range_mm;
      assert.ok(low < high && b.thicknesses_mm.every(t => t >= low && t <= high), b.id);
    }
    for (const l of b.sheet_sizes_limited_to || []) {
      assert.ok(b.sheet_sizes_mm.some(s => String(s) === String(l.sheet_mm)), b.id);
      assert.ok(l.thicknesses_mm.every(t => b.thicknesses_mm.includes(t)), b.id);
    }
    assert.deepEqual(b.thicknesses_mm, [...new Set(b.thicknesses_mm)].sort((x, y) => x - y), b.id);
    for (const s of b.sheet_sizes_mm) assert.ok(s.length === 2 && s.every(n => n >= 1000 && n <= 6000), b.id);
    const densities = [b.density_kg_m3, ...(b.density_range_kg_m3 || []),
      ...(b.density_by_thickness || []).map(d => d.density_kg_m3)].filter(n => n !== null);
    assert.ok(densities.every(n => n >= 400 && n <= 1100), b.id);
    assert.equal(densities.length > 0, b.density_source_url !== null, b.id);
    if (b.density_source_url) assert.ok(isUrl(b.density_source_url), b.id);
    const rows = b.density_by_thickness || [];
    let previous = 0;
    for (const d of rows.filter(d => d.min < d.max)) {
      assert.ok(d.min >= previous, `${b.id} bands overlap`);
      previous = d.max;
    }
    // The panel takes the first matching row, so an exact thickness must come before a band that covers it.
    rows.forEach((d, i) => {
      assert.ok(d.min <= d.max, b.id);
      if (d.min === d.max) assert.ok(!rows.slice(0, i).some(e => e.min < d.min && d.min <= e.max), `${b.id} hides ${d.min} mm`);
    });
  }
});

test('product prices are complete and dated', () => {
  for (const x of [...data.boards, ...data.fittings]) for (const p of x.prices) {
    assert.ok(positive(p.price_try) && isUrl(p.url), x.id);
    assert.match(p.seen_on, ISO);
    assert.ok([true, false, null].includes(p.vat_included), x.id);
    if (x.thicknesses_mm) assert.ok(x.thicknesses_mm.includes(p.thickness_mm), x.id);
  }
});

test('market price ranges are dated and ordered', () => {
  for (const p of data.market_prices) {
    assert.ok(positive(p.price_try_min) && p.price_try_min <= p.price_try_max);
    assert.ok(isUrl(p.url) && VERIFIED.includes(p.verification));
    assert.match(p.page_updated, ISO);
    assert.match(p.seen_on, ISO);
    assert.ok(p.page_updated <= p.seen_on);
  }
});

test('fittings never claim complete drilling while a dimension is missing', () => {
  const required = {
    minifix_cam: ['cam_bore_diameter', 'cam_bore_depth', 'bolt_axis_from_drilled_face', 'edge_bore_diameter'],
    threaded_insert: ['pilot_diameter', 'pilot_depth'],
    minifix_bolt: ['cam_center_to_edge', 'pilot_diameter', 'pilot_depth'],
  };
  for (const f of data.fittings) {
    assert.ok(required[f.kind], f.id);
    const missing = required[f.kind].filter(k => f.drill_mm[k] === null);
    assert.deepEqual(f.missing_drill_dimensions, missing, f.id);
    assert.equal(f.drill_complete, missing.length === 0, f.id);
    for (const v of Object.values(f.drill_mm)) assert.ok(v === null || positive(v), f.id);
    if (f.min_panel_thickness_mm && f.drill_mm.cam_bore_depth) {
      assert.ok(f.drill_mm.cam_bore_depth < f.min_panel_thickness_mm, `${f.id} breaks through`);
    }
  }
});

test('drilling sets agree with their parts and stay inside the panel', () => {
  const byId = new Map(data.fittings.map(f => [f.id, f]));
  for (const s of data.drill_sets) {
    const cam = byId.get(s.cam_id), bolt = byId.get(s.bolt_id), d = s.drill_mm;
    assert.ok(isUrl(s.source_url) && VERIFIED.includes(s.verification) && doc.includes('`' + s.id + '`'), s.id);
    assert.ok(cam.manufacturer === s.manufacturer && bolt.manufacturer === s.manufacturer, `${s.id} mixes makers`);
    assert.equal(cam.min_panel_thickness_mm, s.panel_thickness_mm, s.id);
    assert.ok(cam.cam_center_to_edge_options.includes(d.cam_center_to_edge), s.id);
    for (const k of ['cam_bore_diameter', 'cam_bore_depth', 'bolt_axis_from_drilled_face', 'edge_bore_diameter']) assert.equal(d[k], cam.drill_mm[k], s.id);
    assert.equal(d.cam_center_to_edge, bolt.drill_mm.cam_center_to_edge, s.id);
    // A set with its own insert takes the hole of that insert, not of the dowel the bolt is usually sold with.
    const anchor = s.insert_id ? byId.get(s.insert_id) : bolt;
    assert.equal(anchor.manufacturer, s.manufacturer, s.id);
    for (const k of ['pilot_diameter', 'pilot_depth']) assert.equal(d[k], anchor.drill_mm[k], s.id);
    const missing = Object.keys(d).filter(k => d[k] === null);
    assert.deepEqual(s.missing_drill_dimensions, missing, s.id);
    assert.equal(s.drill_complete, missing.length === 0, s.id);
    assert.ok(d.cam_bore_depth < s.panel_thickness_mm && (d.pilot_depth ?? 0) < s.panel_thickness_mm, `${s.id} breaks through`);
    if (s.drill_complete) assert.equal(cam.verification === 'page' && bolt.verification === 'page', true, s.id);
  }
});
