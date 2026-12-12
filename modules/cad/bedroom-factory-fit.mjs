// Nominal part-size screening. The manufacturer sheets describe machine ranges;
// these checks do not establish tooling, clamping, feeds, stack or postprocessor setup.
// AES lists the second number of the 36 models as 3700 mm, not 3600.
// Keep these nominal bed sizes separate from sheet-stock presets.
export const routerBeds = Object.freeze({
  'AES SUPER NOVA 1325':[1300,2500],
  'AES SUPER NOVA 1336':[1300,3700],
  'AES SUPER NOVA 1632':[1600,3200],
  'AES SUPER NOVA 1640':[1600,4000],
  'AES SUPER NOVA 2128':[2100,2800],
  'AES SUPER NOVA 2132':[2100,3200],
  'AES SUPER NOVA 2136':[2100,3700],
  'AES SUPER NOVA 2142':[2100,4200]
});
// Model names without a table size deliberately stay conservative above 2800.
// A saved named variant is checked against that table, including after CSV export.
const sawTables=[2800,3660,4200];
export const sawModels=['433','434','435','436',...[433,434].flatMap(n=>sawTables.map(t=>n+' · '+t+' mm'))].map(v=>'Turanlar T-PE '+v);
const edgeModels=['601','601 N','157','156','155','153'];
export const banderModels=[edgeModels[0],'701',...edgeModels.slice(1)].map(v=>'Turanlar T-EB '+v);
const catalogue = new Map([
  ['turanlar t-pe 434',{station:'saw',maxLength:4200,commonLength:2800,maxThickness:72,source:'https://turanlar.com/urun/t-pe-434'}],
  ['turanlar t-pe 436',{station:'saw',maxLength:4200,maxThickness:108,source:'https://turanlar.com/urun/t-pe-436'}],
  ...[433,434].flatMap(n=>sawTables.map(t=>['turanlar t-pe '+n+' · '+t+' mm',
    {station:'saw',maxLength:t,maxThickness:n===433?54:72,source:'https://turanlar.com/urun/t-pe-'+n}])),
  ['turanlar t-pe 433', {station:'saw', maxLength:4200, commonLength:2800, maxThickness:54, source:'https://turanlar.com/urun/t-pe-433'}],
  ['turanlar t-pe 435', {station:'saw', maxLength:4200, maxThickness:90, source:'https://turanlar.com/urun/t-pe-435'}],
  ...edgeModels.map(code=>['turanlar t-eb '+code.toLowerCase(),{station:'edge',minFeed:120,minCross:70,minThickness:10,maxThickness:50,standardThickness:46,source:'https://turanlar.com/urun/t-eb-'+code.toLowerCase().replace(' ','-')}]),
  ['turanlar t-eb 701', {station:'edge', minFeed:120, minCross:70, minThickness:8, maxThickness:60, standardThickness:50, source:'https://turanlar.com/urun/t-eb-701'}],
  ...Object.entries(routerBeds).map(([model,[shortSide,maxLength]])=>[
    model.toLowerCase(),{station:'router',shortSide,maxLength,source:'https://aesgroup.com.tr/super-nova'}
  ]),
  ['aes sirius', {station:'drill', minFeed:250, minCross:80, shortSide:950, minThickness:6, maxThickness:70, source:'https://www.glade-cnc.de/cnc-maschine/sirius.html'}]
]);
const positive = value => Number.isFinite(value) && value > 0;

export function isSawRectangle(part){
  return part.type==='panel'&&(!part.profile||part.profile==='panel');
}

export function assessFactoryPart(stationId, machineName, card) {
  const result = (status,reasons=[],source='') => ({status,reasons,source});
  if (!card?.cut || !['saw','router','drill','edge'].includes(stationId)) return result('na');
  const machine = catalogue.get(String(machineName ?? '').trim().toLowerCase());
  if (!machine || machine.station !== stationId) return result('unverified',['machine']);
  const {width,height,part,bands=[]} = card;
  const thickness = part?.thickness;
  if (![width,height,thickness].every(positive)) return result('unverified',['dimensions'],machine.source);

  const reasons = new Set(), checks = new Set();
  const longSide = Math.max(width,height), shortSide = Math.min(width,height);
  if (longSide > machine.maxLength || shortSide > machine.shortSide) reasons.add('work-area');
  if (stationId === 'drill') {
    if (longSide < machine.minFeed) reasons.add('feed-length');
    if (shortSide < machine.minCross) reasons.add('feed-width');
    // SIRIUS locates the stock with a side aligner and gripper. Bounds of a
    // tapered/curved blank do not establish where either fixture can bear.
    if (!isSawRectangle(part)) checks.add('feed-orientation');
  }
  if (thickness < machine.minThickness || thickness > machine.maxThickness) reasons.add('panel-thickness');
  if (longSide > machine.commonLength) checks.add('table-variant');
  if (thickness > machine.standardThickness) checks.add('pre-milling');
  if (stationId === 'edge') {
    if (!bands.length) return result('na');
    for (const band of bands) {
      if (positive(band.length) && band.length < machine.minFeed) reasons.add('feed-length');
      if (!isSawRectangle(part) || !Number.isInteger(band.index) || band.index < 0 || band.index > 3) {
        checks.add('feed-orientation');
        continue;
      }
      const alongX = band.index % 2 === 0;
      if ((alongX ? width : height) < machine.minFeed) reasons.add('feed-length');
      if ((alongX ? height : width) < machine.minCross) reasons.add('feed-width');
    }
  }
  if (reasons.size) return result('outside',[...reasons,...checks],machine.source);
  return checks.size ? result('unverified',[...checks],machine.source) : result('within',[],machine.source);
}
