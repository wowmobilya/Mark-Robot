import {assessFactoryPart,isSawRectangle,routerBeds,sawModels,banderModels} from './bedroom-factory-fit.mjs?v=595';
import {recommendFactoryMachine} from './bedroom-factory-auto.mjs?v=595';
export {isSawRectangle} from './bedroom-factory-fit.mjs?v=595';

// Physical stations in the illustrative shop; metres in the glTF Y-up frame.
export const factoryStations={
  stock:{position:[-7.8,1,-2.75],labels:['Sheet intake','استلام الألواح','Levha kabul','Réception','Приём плит']},
  saw:{position:[-2.6,1,-2.75],labels:['Panel saw','منشار الألواح','Ebatlama','Scie à panneaux','Раскрой'],models:sawModels,source:'https://turanlar.com/urunler'},
  edge:{position:[2.6,1,-2.75],labels:['Edge banding','تلبيس الحواف','Kenar bantlama','Placage des chants','Кромление'],models:banderModels,source:'https://turanlar.com/urunler'},
  router:{position:[7.8,1,-2.75],labels:['CNC router','الفريزة CNC','CNC freze','Fraiseuse CNC','Фрезеровка'],models:Object.keys(routerBeds).sort((a,b)=>{
    const area=id=>routerBeds[id][0]*routerBeds[id][1];
    return area(a)-area(b);
  }),source:'https://www.aesgroup.com.tr/super-nova'},
  drill:{position:[7.8,1,2.75],labels:['Boring & bits','التثقيب والبنط','Delik ve matkap uçları','Perçage et forets','Сверление'],models:['AES SIRIUS'],source:'https://www.aesgroup.com.tr/sirius'},
  assembly:{position:[2.6,1,2.75],labels:['Assembly','التجميع','Montaj','Montage','Сборка']},
  quality:{position:[-2.6,1,2.75],labels:['Inspection','فحص الجودة','Son kontrol','Contrôle','Контроль']},
  pack:{position:[-7.8,1,2.75],labels:['Packing','التغليف','Paketleme','Emballage','Упаковка']}
};

export function stagesForCard(card){
  const stages=['stock'];
  if(card.cut){
    const rectangle=isSawRectangle(card.part);
    if(rectangle)stages.push('saw');
    if(!rectangle||card.part.rearRebate||card.part.rearGroove)stages.push('router');
    if(card.bands.length)stages.push('edge');
    if(card.operations.length)stages.push('drill');
  }
  return [...stages,'assembly','quality','pack'];
}

export function routeForCard(card,profile){
  const required=stagesForCard(card);
  const route=profile.stations.filter(s=>required.includes(s.id));
  // Shaped blanks use nested contours. Their finished edges must exist before
  // placing edge band or locating bores against those final edges.
  if(card.cut&&!isSawRectangle(card.part)){
    const router=route.findIndex(s=>s.id==='router');
    const finish=route.findIndex(s=>s.id==='edge'||s.id==='drill');
    if(finish>=0&&finish<router)route.splice(finish,0,route.splice(router,1)[0]);
  }
  return route;
}

const edgeLabels=['Y−','X+','Y+','X−'];
const statusLabels={within:'Katalog ölçüleri içinde · bağlama kontrolü',outside:'Katalog sınırı dışında',unverified:'Kapasite doğrulanmalı',na:''};
export function stationJobs(id,card){
  const {part}=card;
  const front='CNC-Panels/'+part.id+'-front.dxf',back='CNC-Panels/'+part.id+'-back.dxf';
  switch(id){
    case 'stock':return [{name:card.cut?'Levha kabul':'Hazır parça kabulü',file:card.cut?'Parts.csv':'Uretim/Satin-alma.csv'}];
    case 'saw':return [{name:'Dikdörtgen ebatlama',file:'Uretim/Ebatlama.csv'}];
    case 'router':{
      const jobs=[];
      if(!isSawRectangle(part))jobs.push({name:'Şekilli dış kontur',setup:'A',file:front});
      const pocket=part.rearRebate??part.rearGroove;
      if(pocket)jobs.push({pocket,name:part.rearRebate?'Arkalık lambası':'Arkalık kanalı',setup:pocket.face==='bottom'?'B':'A',width:pocket.recessMm??pocket.grooveWidthMm,
        depth:pocket.overlapMm??pocket.grooveDepthMm,startInset:pocket.startInsetMm,endInset:pocket.endInsetMm,file:pocket.face==='bottom'?back:front});
      return jobs;
    }
    case 'edge':return card.bands.map(b=>({band:b,name:'Kenar bandı',setup:isSawRectangle(part)?edgeLabels[b.index]:'Kenar '+(b.index+1),length:b.length,file:'Edge-banding.csv'}));
    case 'drill':return card.operations.map(op=>({name:'Delik',setup:op.setup==='edge'?'Kenar '+op.edge:op.setup==='back'?'B':'A',
      diameter:op.diameter,depth:op.depth,entry:op.entry,axis:op.axis,file:'Machining-setups.csv',hardware:op.hardware,role:op.role}));
    case 'assembly':return [{name:'Montaj',file:'Assembly-order.txt'}];
    case 'quality':return [{name:card.cut?'Ölçü ve montaj kontrolü':'Tedarik ve montaj kontrolü',file:card.cut?'Cut-inspection.csv':'Uretim/Satin-alma.csv'}];
    case 'pack':return [{name:'Etiketleme ve paketleme',file:card.purchaseOnly?'Uretim/Satin-alma.csv':'Parts.csv'}];
    default:throw new RangeError('factoryStation');
  }
}

// One hand-off per physical batch at each station. Keep per-operation
// rows separate so five bores never turn a single panel into five panels.
export function factoryHandoffRows(cards,profile,onBatch){
  const rows=[['Atölye','İstasyon','Makine / tezgâh','Uygulama','Parça ID','Parça','Adet','Önceki istasyon','Sonraki istasyon','Sonraki tezgâh','Teslim yeri','İşlem / parça','Ölçü kontrolü','Kontrol nedeni','Katalog']];
  const bins=new Map(profile.stations.map(stage=>[stage.id,[]]));
  const title=s=>s?factoryStations[s.id].labels[2]:'';
  const mode=s=>!s?'':s.mode==='external'?'Dış hizmet':'Fabrika içi';
  const review={'table-variant':'Tabla seçeneği','panel-thickness':'Panel kalınlığı','feed-orientation':'Besleme yönü','work-area':'Çalışma alanı',
    'pre-milling':'Ön freze','feed-width':'Besleme eni','feed-length':'Besleme boyu',dimensions:'Parça ölçüsü',machine:'Makine bilgisi'};
  for(const card of cards){
    const route=routeForCard(card,profile);
    route.forEach((s,i)=>{
      const next=route[i+1],fit=assessFactoryPart(s.id,s.machine,card);
      const check=fit.status==='unverified'&&!s.machine?'Atama bekliyor':statusLabels[fit.status];
      const jobCount=stationJobs(s.id,card).length;
      const row=[profile.name,title(s),s.machine,mode(s),card.part.id,card.part.name,card.quantity,
        title(route[i-1]),title(next),next?.machine,mode(next),jobCount,check,
        fit.reasons.map(key=>review[key]??key).join(' / '),fit.source];
      bins.get(s.id).push(row);
      onBatch?.({station:s,card,fit,jobCount,row});
    });
  }
  for(const group of bins.values())rows.push(...group);
  return rows;
}

export function factoryRouteRows(cards,profile,onOperation){
  const rows=[['Parça ID','İstasyon sırası','İstasyon','Makine / tezgâh','Uygulama','Parça adedi','Atölye',
    'Parça','Malzeme','Dekor','Bitmiş en X (mm)','Bitmiş boy Y (mm)','Kalınlık veya profil boyu (mm)',
    'İşlem','Bağlama / kenar','Delik çapı (mm)','İşleme derinliği (mm)','Frezeleme eni (mm)','Bant boyu (mm)',
    'Giriş X (mm)','Giriş Y (mm)','Giriş Z (mm)','Donanım','İşlev','Kaynak dosya','Kapasite kontrolü','Katalog','Ürün kodu',
    'Önerilen makine (atanmamış)','Öneri kapasite kontrolü','Yerel başlangıçta kalan pay (mm)','Yerel bitişte kalan pay (mm)']];
  for(const card of cards){
    const {part,width,height,quantity}=card;
    routeForCard(card,profile).forEach((station,index)=>{
      const {status,source}=assessFactoryPart(station.id,station.machine,card);
      const models=factoryStations[station.id].models;
      const suggestion=station.mode!=='external'&&!station.machine&&models?.length?recommendFactoryMachine(station.id,card,models):null;
      for(const job of stationJobs(station.id,card)){
        const row=[part.id,index+1,factoryStations[station.id].labels[2],station.machine,
          station.mode==='external'?'Dış hizmet':'Fabrika içi',quantity,profile.name,part.name,part.material,part.finish,card.purchaseOnly&&!width?'':width,card.purchaseOnly&&!height?'':height,part.thickness,
          job.name,job.setup,job.diameter,job.depth,job.width,job.length,...(job.entry??['','','']),job.hardware,job.role,job.file,statusLabels[status],source,part.code,
          suggestion?.machine,suggestion?statusLabels[suggestion.assessment.status]:undefined,job.startInset,job.endInset];
        rows.push(row);
        onOperation?.({station,card,job,row});
      }
    });
  }
  return rows;
}
