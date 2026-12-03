const {test} = require('node:test');
const assert = require('node:assert/strict');
const {at, holidays, describe, countryCodes, deviceCountry, externalSource, externalRows} = require('../turkey-calendar.js');
const keys = entries => entries.map(event => event.key);

test('Istanbul date and weekday change at civil midnight, across the calendar year', () => {
  const before = at('2026-12-31T20:59:59.999Z'), after = at('2026-12-31T21:00:00Z');
  assert.equal(before.date, '2026-12-31');
  assert.equal(before.weekday, 4);
  assert.equal(before.next.date, '2027-01-01');
  assert.equal(before.daysUntil, 1);
  assert.deepEqual([after.date, after.weekday, after.hour], ['2027-01-01', 5, 0]);
  assert.deepEqual(keys(after.active), ['newYear']);
  assert.deepEqual(after.next.events, [{key:'saturday', following:'newYear', hour:0}]);
});

test('every eve starts at exactly 13:00, including the October national holiday', () => {
  for (const [date, key] of [['2026-03-19','ramadanEve'],['2027-05-15','sacrificeEve'],['2028-10-28','republicEve']]) {
    const morning = at(date + 'T09:59:59.999Z'), afternoon = at(date + 'T10:00:00Z');
    assert.deepEqual(keys(morning.active), []);
    assert.deepEqual(keys(morning.pending), [key]);
    assert.equal(morning.daysUntil, 0);
    assert.deepEqual(keys(afternoon.active), [key]);
    assert.deepEqual(afternoon.pending, []);
    assert.equal(afternoon.daysUntil, 1);
  }
});

test('verified Eid spans and the 2027 overlapping observances retain their names', () => {
  for (const [year, ramadan, sacrifice] of [[2026,'03-20','05-27'],[2027,'03-09','05-16'],[2028,'02-26','05-05']]) {
    const rows = holidays(year);
    for (const [key, monthDay, count] of [['ramadan',ramadan,3],['sacrifice',sacrifice,4]]) {
      const matching = rows.filter(row => row.events.some(event => event.key === key));
      assert.equal(matching[0].date, year + '-' + monthDay);
      assert.equal(matching.length, count);
      assert.deepEqual(matching.map(row => row.events.find(event => event.key === key).day), Array.from({length:count}, (_,i) => i + 1));
    }
    assert.equal(new Set(rows.map(row=>row.date)).size, rows.length);
  }
  assert.deepEqual(keys(at('2027-05-19T12:00:00Z').active), ['youth','sacrifice']);
  assert.equal(at('2027-05-19T12:00:00Z').active[1].day, 4);
});

test('statutory Saturday follows a Friday ending; a Friday inside a festival does not create another holiday', () => {
  assert.deepEqual(keys(at('2027-10-30T07:00:00Z').active), ['saturday']);
  assert.deepEqual(keys(at('2026-03-21T07:00:00Z').active), ['ramadan']);
  assert.deepEqual(keys(at('2028-05-06T07:00:00Z').active), ['sacrifice']);
  assert.deepEqual(keys(at('2027-07-17T07:00:00Z').active), []);
});

test('bounded religious coverage and meaningful localized weekday and countdown for every UI language', () => {
  const known = '2026-12-31T19:00:00Z';
  for (const [lang,weekday,countdown] of [
    ['en','Thursday','tomorrow'], ['ar','الخميس','غد'], ['tr','Perşembe','yarın'],
    ['fr','jeudi','demain'], ['ru','четверг','завтра']
  ]) {
    assert.ok(describe(known, lang).includes(weekday));
    assert.ok(describe(known, lang).includes(countdown));
  }
  assert.equal(at('2029-01-02T00:00:00Z').verifiedReligiousDates, false);
  assert.match(describe('2029-01-02T00:00:00Z', 'en'), /Next listed holiday/);
  assert.ok(holidays(2029).every(row=>row.events.every(event=>!['ramadan','sacrifice','ramadanEve','sacrificeEve'].includes(event.key))));
});

test('all ISO choices are available and device matching uses only local configuration', () => {
  assert.equal(new Set(countryCodes).size, 249);
  assert.equal(deviceCountry(['ar-SA'], 'Europe/Istanbul'), 'TR');
  assert.equal(deviceCountry(['ar', 'ar-SY'], 'UTC'), 'SY');
  assert.equal(deviceCountry(['und-001', 'invalid_bad'], 'Etc/UTC'), null);
});

test('international rows preserve source scope, valid dates and estimated holidays', () => {
  assert.equal(externalSource('GB',2027,'en').url, 'https://www.gov.uk/bank-holidays.json');
  assert.equal(externalSource('FR',2027,'fr').kind, 'fr');
  assert.equal(externalSource('SY',2027,'ar').url, 'https://api.holibase.org/v1/public-holidays/SY/2027?lang=ar');
  const rows = externalRows({holidays:[
    {date:'2027-03-09', name:'عيد الفطر', category:'public', scope:'national', is_estimated:true},
    {date:'2027-03-09', name:'عيد الفطر', category:'public', scope:'national', is_estimated:true},
    {date:'2027-04-01', name:'Excluded local event', category:'public', scope:'regional'},
    {date:'2027-02-30', name:'Invalid calendar date', category:'public', scope:'national'},
    {date:'2028-01-01', name:'Outside selected year', category:'public', scope:'national'}
  ]}, 'global', 2027);
  assert.deepEqual(rows.map(({date,events})=>[date, events.map(({name,estimated})=>[name,estimated])]),
    [['2027-03-09', [['عيد الفطر',true]]]]);
  assert.throws(() => externalRows({}, 'uk', 2027), /calendar schema/);
});
