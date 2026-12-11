// Published outer dimensions in millimetres. The diffuser and exposed lips are
// preview surfaces; the workshop must use the chosen extrusion's routing drawing.
export const wardrobeLedProfiles=Object.freeze({
  surface:{code:'D02-N',width:16.7,height:8,source:'https://divoaydinlatma.com/urun/d02-siva-ustu-led-profil'},
  recessed:{code:'DG01-N',width:17,source:'https://divoaydinlatma.com/urun/dg01-siva-alti-led-profil'},
  angled:{code:'DL1616',width:16,height:16,source:'https://www.ledarmy.com.tr/urun/dl1616-kose-led-profil-2-metre-16x16-mm-45-eloksalli-aluminyum-kavisli-opal-difuzorlu-siva-ustu-serit-led-kanali/'}
});

export function ledProfileAt(selection,mount){
  if(selection&&selection!=='auto')return selection;
  if(mount==='left'||mount==='right')return 'recessed';
  return mount==='top'?'angled':'surface';
}

// Cross-section across the mounting surface (positive toward the back) and
// out from the panel. Each end-cap and each metal rim stops at the opal lens.
export function ledSection(profile){
  const {width,height}=wardrobeLedProfiles[profile],a=width/2;
  if(profile==='angled')return {outline:[[-a,0],[a,0],[a,1],[-a+1,height],[-a,height]],lens:2};
  const h=profile==='recessed'?.65:height;
  return {outline:[[-a,0],[a,0],[a,h],[a-1,h],[-a+1,h],[-a,h]],lens:3};
}
