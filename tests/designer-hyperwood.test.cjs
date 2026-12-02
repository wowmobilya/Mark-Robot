"use strict";
const { test } = require("node:test");
const assert = require("node:assert/strict");
const { parse, csv } = require("../mark-designer/web/hyperwood.js");

const header = [
  "Hyperwood Exchange Format", "Version 1", "https://hyperwood.org", "Bench",
  '{"width":17}', '{"x":0.06,"y":0.04,"z":0.06}', '{"width":1.02}', "3", "Seat", "Keel", '=2+"Leg"'
].join("\r\n");

test("converts HEF axis and diagonal lengths, groups repeated parts, and protects CSV text", () => {
  const data = parse("\uFEFF" + header + "\r\n0 0 7 17 0 0 0 0\r\n0 2 7 17 0 0 2 0\r\n0 0 0 3 4 0 -1 1\r\n3 1 0 0 0 7 1 2");
  assert.equal(data.model, "Bench");
  assert.equal(data.slats.length, 4);
  assert.deepEqual(data.cuts, [
    { name: "Seat", length: 1080, quantity: 2 },
    { name: "Keel", length: 288.998, quantity: 1 },
    { name: '=2+"Leg"', length: 480, quantity: 1 }
  ]);
  assert.match(csv(data.cuts), /"'=2\+""Leg""",480,1/);
});

test("rejects unsupported versions, non-finite values, zero vectors and missing parts", () => {
  for (const row of ["0 0 0 0 0 0 0 0", "0 0 0 4 0 0 0 3", "0 0 0 1e309 0 0 0 0"]) {
    assert.throws(() => parse(header + "\n" + row), /غير صالحة/);
  }
  assert.throws(() => parse(header.replace("Version 1", "Version 2")), /غير مدعوم/);
});
