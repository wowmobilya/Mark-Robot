// Small, isolated on-demand viewer. The frame never receives account data.
(()=>{
 'use strict';
 const params=new URLSearchParams(location.search),get=id=>document.getElementById(id);
 const copy={
  ar:['خريطة المعرض','تكبير','تصغير','العودة للموقع','الخريطة غير متاحة حاليًا'],
  en:['Venue map','Zoom in','Zoom out','Recenter','Map unavailable'],
  tr:['Fuar haritası','Yakınlaştır','Uzaklaştır','Konuma dön','Harita şu anda kullanılamıyor'],
  fr:['Plan du salon','Zoom avant','Zoom arrière','Recentrer','Carte indisponible'],
  ru:['Карта выставки','Приблизить','Отдалить','К месту выставки','Карта недоступна']
 };
 const root=document.documentElement,lang=Object.hasOwn(copy,params.get('lang'))?params.get('lang'):'ar';
 root.lang=lang;root.dir=lang==='ar'?'rtl':'ltr';root.classList.toggle('dark',params.get('theme')==='dark');
 const text=copy[lang];document.title=text[0];get('map').setAttribute('aria-label',text[0]);
 const lat=Number(params.get('lat')),lon=Number(params.get('lon')),city=params.get('city')==='1';
 const unavailable=()=>{get('status').textContent=text[4];get('status').hidden=false;};
 if(!params.has('lat')||!params.has('lon')||!(Math.abs(lat)<85&&Math.abs(lon)<=180)||!window.L)return unavailable();
 const center=[lat,lon],zoom=city?11:14;
 const view=L.map('map',{zoomControl:false,attributionControl:false,scrollWheelZoom:false,dragging:false,keyboard:false,touchZoom:false,doubleClickZoom:false,boxZoom:false,zoomAnimation:false,fadeAnimation:false,inertia:false,minZoom:zoom,maxZoom:zoom}).setView(center,zoom);
 const tiles=L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png',{referrerPolicy:'origin',updateWhenIdle:true,keepBuffer:1,maxZoom:19});
 let visible=false;const timer=setTimeout(()=>{if(!visible)unavailable();},7000);
 tiles.on('tileload',()=>{visible=true;get('status').hidden=true;clearTimeout(timer);}).addTo(view);
 const glyph='<span class="pin"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M2.5 6.5h19m-18 0v8h17v-8M6 14.5l-1 5m13-5 1 5M10.5 10.5h3M5 6.5l2-3h10l2 3"/></svg></span>';
 L.marker(center,{keyboard:false,interactive:false,icon:L.divIcon({className:city?'city':'venue',html:city?'':glyph,iconSize:city?[72,72]:[47,47],iconAnchor:city?[36,36]:[23,51]})}).addTo(view);
 addEventListener('pagehide',()=>{clearTimeout(timer);view.remove();},{once:true});
})();
