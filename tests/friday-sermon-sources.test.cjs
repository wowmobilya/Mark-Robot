'use strict';

const assert = require('node:assert/strict');
const {test} = require('node:test');
const {readFileSync} = require('node:fs');
const {runInNewContext} = require('node:vm');
const path = require('node:path');
const sources = require('../friday-sermon-sources.js');

test('the browser registry uses the selected prayer time zone without guessing from its UTC offset', () => {
  const browser = {window:{}};
  const code = readFileSync(path.join(__dirname,'../friday-sermon-sources.js'),'utf8');
  runInNewContext(code,browser);
  assert.equal(browser.window.WFFridaySources.forZone('Asia/Damascus'),'SY');
  assert.equal(sources.forZone('Europe/Istanbul'),'TR');
  assert.equal(sources.forZone('Africa/Cairo'),'EG');
  assert.equal(sources.forZone('Asia/Dubai'),'AE');
  assert.equal(sources.forZone('Asia/Qatar'),'QA');
  assert.equal(sources.forZone('Africa/Casablanca'),'MA');
  for (const zone of [null,'UTC','EET','GMT+03:00','Europe/Athens','Asia/Muscat','America/Los_Angeles','__proto__']) {
    assert.equal(sources.forZone(zone),null);
  }
});

test('language selection chooses verified variants and preserves the original language for a fallback', () => {
  const tr = sources.get('tr');
  assert.equal(tr.country,'TR');
  assert.deepEqual(sources.link('TR','ar-SY'),{url:tr.translations.ar,language:'ar',translated:true});
  assert.deepEqual(sources.link('TR','en-US'),{url:tr.translations.en,language:'en',translated:true});
  assert.deepEqual(sources.link('TR','fr'),{url:tr.url,language:'tr',translated:false});
  assert.equal(sources.link('AE','en').translated,false);
  assert.equal(sources.get('AE').publishedLanguages.includes('en'),true);
  assert.equal(sources.get('SY').kind,'guidance');
  assert.equal(sources.link('SY','__proto__').language,'ar');
  for (const code of [undefined,'USA','DE','__proto__','https://outside.invalid',{country:'TR'}]) {
    assert.equal(sources.get(code),null);
    assert.equal(sources.link(code,'ar'),null);
  }
});

test('documentation labels source formats and all navigations target approved official HTTPS hosts', () => {
  const approvedHosts = new Set(['t.me','mow.gov.sy','www.turkiye.gov.tr','dinhizmetleri.diyanet.gov.tr',
    'awkafonline.gov.eg','www.awqaf.gov.ae','rafed.prh.gov.sa','islam.gov.qa','www.habous.gov.ma']);
  assert.deepEqual(sources.countries,['SY','TR','EG','AE','SA','QA','MA']);
  for (const country of sources.countries) {
    const source = sources.get(country);
    assert.equal(Object.isFrozen(source),true);
    assert.deepEqual(Object.keys(source.name),['ar','en','tr','fr','ru']);
    for (const value of [source.url, source.agencyUrl, ...Object.values(source.translations)]) {
      const url = new URL(value);
      assert.equal(url.protocol,'https:');
      assert.equal(url.username+url.password,'');
      assert.equal(approvedHosts.has(url.hostname),true);
      assert.deepEqual([...url.searchParams.keys()],url.hostname==='t.me'?['q']:[]);
    }
  }
});
