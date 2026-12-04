const test=require('node:test');
const assert=require('node:assert/strict');
const {calculate,parseLocation,copy,fridayCountdown}=require('../prayer-card');
const adhan=require('../vendor/adhan/adhan.umd.min');
const timezone=require('../vendor/tz-lookup/tz');

test('the Friday timer uses the mosque location across weekdays, DST and fractional offsets',()=>{
  const count=(iso,zone,time)=>fridayCountdown(Date.parse(iso),zone,time);
  assert.equal(count('2026-12-03T20:59:59Z','Europe/Istanbul','13:30'),null);
  assert.deepEqual(count('2026-12-03T21:00:00Z','Europe/Istanbul','13:30'),{
    state:'counting',refreshAt:Date.parse('2026-12-04T10:30:00Z'),startAt:Date.parse('2026-12-03T21:00:00Z')
  });
  assert.equal(count('2026-12-04T10:30:00Z','Europe/Istanbul','13:30'),null);
  assert.deepEqual(count('2026-12-04T18:00:00Z','Europe/Istanbul',undefined),{
    state:'unset',refreshAt:Date.parse('2026-12-04T21:00:00Z')
  });
  assert.equal(count('2026-12-04T21:00:00Z','Europe/Istanbul','13:30'),null);
  for(const [day,zone,time,expected] of [
    ['2026-01-02','America/New_York','13:15','18:15'],
    ['2026-07-03','America/New_York','13:15','17:15'],
    ['2026-12-04','Asia/Kathmandu','13:15','07:30'],
    ['2026-12-04','Australia/Lord_Howe','13:15','02:15'],
    ['2026-07-03','Australia/Lord_Howe','13:15','02:45']
  ]){
    const target=Date.parse(day+'T'+expected+':00Z');
    const [hours,minutes]=time.split(':').map(Number);
    assert.deepEqual(fridayCountdown(target-3600000,zone,time),{
      state:'counting',refreshAt:target,startAt:target-(hours*60+minutes)*60000
    });
  }
  assert.equal(count('2026-12-04T06:00:00Z','Europe/Istanbul','24:30')?.state,'unset');
});

test('Ankara prayer times match the published Ankara reference within its two-minute tolerance',()=>{
  // Batoul Apps shared test data: Shared/Times/Ankara-Turkey.json, 2019-01-01.
  const cfg={lat:39.939382,lon:32.819713,method:'Turkey',school:'Shafi'};
  const {zone,rows}=calculate(cfg,new Date('2018-12-31T21:30:00Z'),adhan,timezone);
  assert.equal(zone,'Europe/Istanbul');
  const today=rows.filter(r=>r.offset===0);
  assert.deepEqual(today.map(r=>r.key),['fajr','dhuhr','asr','maghrib','isha']);
  const expected=[393,777,920,1060,1145];
  today.forEach((r,i)=>{
    const [h,m]=new Intl.DateTimeFormat('en-GB',{timeZone:zone,hour:'2-digit',minute:'2-digit'}).format(r.at).split(':').map(Number);
    assert.ok(Math.abs(h*60+m-expected[i])<=2);
  });
  assert.equal(rows.length,15);
});

test('the prayer card rejects incomplete locations, accepts the equator and covers five languages',()=>{
  for(const value of ['',',','0','NaN,0','91,0','0,-181'])assert.equal(parseLocation(value),null);
  assert.deepEqual(parseLocation('0، 0'),{lat:0,lon:0});
  assert.deepEqual(parseLocation('39.939382, 32.819713'),{lat:39.939,lon:32.82});
  for(const value of Object.values(copy))assert.equal(value.length,5);
});

test('Cairo schedule agrees within two minutes with the Egyptian General Authority of Survey city table',()=>{
  // https://www.esa.gov.eg/praytimes.aspx, Cairo, 2026-11-28; minutes from local midnight.
  const {zone,rows}=calculate({lat:30.044,lon:31.236,method:'Egyptian',school:'Shafi'},new Date('2026-11-28T10:00:00Z'),adhan,timezone);
  assert.equal(zone,'Africa/Cairo');
  const expected=[299,703,875,1015,1097];
  rows.filter(r=>r.offset===0).forEach((r,i)=>{
    const [h,m]=new Intl.DateTimeFormat('en-GB',{timeZone:zone,hour:'2-digit',minute:'2-digit'}).format(r.at).split(':').map(Number);
    assert.ok(Math.abs(h*60+m-expected[i])<=2);
  });
});
test('Makkah method calculates the seasonal Isha interval in the location’s calendar',()=>{
  const cfg={lat:21.422,lon:39.826,method:'UmmAlQura',school:'Shafi'};
  for(const [day,interval] of [['2026-02-24',120],['2026-11-28',90]]){
    const {zone,rows}=calculate(cfg,new Date(day+'T11:00:00Z'),adhan,timezone);
    assert.equal(zone,'Asia/Riyadh');const today=rows.filter(r=>r.offset===0);
    assert.equal((today.find(r=>r.key==='isha').at-today.find(r=>r.key==='maghrib').at)/60000,interval);
  }
});
test('all regional audio modes have source credit and Cairo morning recording is scoped to Fajr',()=>{
  const {soundsAt,recordings}=require('../prayer-card');
  for(const [key,source] of Object.entries(recordings)){
    assert.ok(source.url.startsWith('https://'));assert.ok(source.license.startsWith('CC'));assert.ok(source.author);
    assert.equal(soundsAt(key,'fajr'),true);assert.equal(soundsAt(key,'asr'),key!=='cairo');
  }
  assert.equal(soundsAt('off','fajr'),false);assert.equal(soundsAt('notice','fajr'),false);
});
