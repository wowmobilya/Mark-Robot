export const wardrobeRoomPresets=[
  {id:'adaptive',name:{en:'Room',ar:'الغرفة',tr:'Oda',fr:'Pièce',ru:'Комната'}},
  {id:'linen',name:{en:'Modern Suite',ar:'الجناح المودرن',tr:'Modern Süit',fr:'Suite contemporaine',ru:'Современная спальня'}},
  {id:'walnut',name:{en:'Walnut Atelier',ar:'غرفة الجوز',tr:'Ceviz Atölye',fr:'Atelier noyer',ru:'Ореховое ателье'}},
  {id:'travertine',name:{en:'Travertine House',ar:'بيت الترافرتين',tr:'Traverten Ev',fr:'Maison travertin',ru:'Дом из травертина'}},
  {id:'sage',name:{en:'Sage Townhouse',ar:'منزل الميرمية',tr:'Adaçayı Evi',fr:'Maison sauge',ru:'Дом в цвете шалфея'}},
  {id:'loft',name:{en:'Urban Loft',ar:'لوفت المدينة',tr:'Şehir Loftu',fr:'Loft urbain',ru:'Городской лофт'}}
];

export function wardrobeRoomPresetId(value){
  return wardrobeRoomPresets.some(entry=>entry.id===value)?value:'linen';
}
