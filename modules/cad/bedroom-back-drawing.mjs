// A3 paper coordinates in millimetres. Each elevation faces the back of its own run.
const labels = {
  en:['Back panel assembly','Main wall','Return wall','Rear elevation','Sheet','Width × height × thickness','Joint opening','Fixing centres','View from behind · floor below','Sheet envelope','Enlarged joint','Scale'],
  tr:['Arkalık montajı','Ana duvar','Dönüş duvarı','Arkadan görünüş','Levha','En × boy × kalınlık','Birleşim aralığı','Sabitleme merkezleri','Arkadan bakış · zemin aşağıda','Levha dış ölçüleri','Birleşim detayı','Ölçek'],
  ar:['تركيب ظهر الخزانة','الجدار الرئيسي','الجناح الجانبي','واجهة خلفية','اللوح','العرض × الارتفاع × السماكة','فراغ الوصلة','مراكز التثبيت','من خلف الخزانة · الأرضية في الأسفل','الأبعاد الخارجية للألواح','تكبير الوصلة','المقياس'],
  fr:['Montage du dos','Mur principal','Mur en retour','Élévation arrière','Panneau','Largeur × hauteur × épaisseur','Jeu du joint','Centres des fixations','Vue de derrière · sol en bas','Encombrement des panneaux','Détail du joint','Échelle'],
  ru:['Сборка задней стенки','Основная стена','Боковое крыло','Вид сзади','Панель','Ширина × высота × толщина','Зазор стыка','Центры крепежа','Вид сзади · пол внизу','Габариты панелей','Узел стыка','Масштаб']
};
const fmt=n=>String(Math.round(n*1000)/1000);
const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&apos;'}[c]));
function outline(part){
  const pose=part.wardrobeLocalPose??part.pose;
  if(!pose?.origin||!Number.isFinite(part.thickness)||part.thickness<=0)return null;
  const [x,,z]=pose.origin;
  const ring=part.type==='outline'?part.points:part.type==='panel'?[[0,0],[part.width,0],[part.width,part.height],[0,part.height]]:null;
  if(!ring||ring.length<3||!ring.every(p=>p.length>=2&&Number.isFinite(x+p[0])&&Number.isFinite(z+p[1])))return null;
  const points=ring.map(([u,v])=>[x+u,z+v]);
  const xx=points.map(p=>p[0]),zz=points.map(p=>p[1]);
  return {part,points,left:Math.min(...xx),right:Math.max(...xx),bottom:Math.min(...zz),top:Math.max(...zz)};
}
function elevation(sheets,marks,run,lang){
  const l=labels[lang],dir=lang==='ar'?'rtl':'ltr';
  sheets.sort((a,b)=>a.left-b.left);
  const left=Math.min(...sheets.map(p=>p.left)),right=Math.max(...sheets.map(p=>p.right));
  const bottom=Math.min(...sheets.map(p=>p.bottom)),top=Math.max(...sheets.map(p=>p.top));
  const w=right-left,h=top-bottom,minimum=Math.max(w/220,h/174);
  const scale=[1,2,5,10,15,20,25,30,40,50,75,100].find(s=>s>=minimum)??Math.ceil(minimum);
  const x=n=>132+(left+w/2-n)/scale,y=n=>139+(bottom+h/2-n)/scale;
  const text=(cx,cy,value,size=4,direction='ltr')=>'<text x="'+fmt(cx)+'" y="'+fmt(cy)+'" font-size="'+size+'" text-anchor="middle" direction="'+direction+'">'+esc(value)+'</text>';
  const line=(a,b,c,d,style='')=>'<line x1="'+fmt(a)+'" y1="'+fmt(b)+'" x2="'+fmt(c)+'" y2="'+fmt(d)+'" '+style+'/>';
  const gaps=[];
  for(let i=1;i<sheets.length;i++){
    const a=sheets[i-1],b=sheets[i],support=a.part.backSegment?.rightSupportId;
    if(support&&support===b.part.backSegment?.leftSupportId&&b.left>a.right)gaps.push({support,mm:b.left-a.right});
  }
  const ids=new Set(sheets.map(s=>s.part.id));
  const centres=marks.filter(m=>m.role==='rear-seam-screw'&&m.run===run&&ids.has(m.partId)&&ids.has(m.adjacentPartId)&&m.centerInRunMm?.length===3&&m.centerInRunMm.every(Number.isFinite));
  const title=l[0]+' · '+l[run==='main'?1:2]+' · '+l[3];
  let svg='<svg xmlns="http://www.w3.org/2000/svg" width="420mm" height="297mm" viewBox="0 0 420 297" role="img" lang="'+lang+'" aria-labelledby="title"><title id="title">'+esc(title)+'</title><style>text{font-family:Arial,sans-serif;fill:#152c37}line{stroke:#364e5a;stroke-width:.3}polygon{stroke:#243e4a;stroke-width:.38;fill:#f1efea}</style>';
  svg+='<rect width="420" height="297" fill="white"/>'+text(210,20,title,7,dir)+text(210,30,l[8],4,dir)+line(12,36,408,36)+line(254,43,254,262);
  for(const [index,s] of sheets.entries()){
    const coords=s.points.map(p=>fmt(x(p[0]))+','+fmt(y(p[1]))).join(' ');
    svg+='<g data-part-id="'+esc(s.part.id)+'" data-thickness-mm="'+fmt(s.part.thickness)+'"><title>'+esc(s.part.id)+'</title><polygon points="'+coords+'"/>'+text(x((s.left+s.right)/2),y(s.bottom)+(-4),String(index+1),3.6)+'</g>';
  }
  const labelled=new Set();
  for(const m of centres){
    const [cx,,cz]=m.centerInRunMm,px=x(cx),py=y(cz);
    if(!labelled.has(cx)){
      labelled.add(cx);
      svg+=text(px,y(top)-3,'X '+fmt(cx),2.8);
    }
    svg+='<g data-support="'+esc(m.supportId)+'" data-x-mm="'+fmt(cx)+'" data-z-mm="'+fmt(cz)+'"><title>'+esc(m.hardware)+' · X '+fmt(cx)+' · Z '+fmt(cz)+' mm</title><circle cx="'+fmt(px)+'" cy="'+fmt(py)+'" r="1.2" fill="white" stroke="#20596e" stroke-width=".35"/>'+line(px-1.65,py,px+1.65,py)+line(px,py-1.65,px,py+1.65)+'</g><text x="'+fmt(px+2.4)+'" y="'+fmt(py+0.9)+'" font-size="2.7">'+fmt(cz)+'</text>';
  }
  const dx=y(bottom)+7,dy=x(right)-6;
  svg+=line(x(right),dx,x(left),dx)+line(x(right),dx-2,x(right),dx+2)+line(x(left),dx-2,x(left),dx+2)+text(132,dx+6,fmt(w)+' mm');
  svg+=line(dy,y(top),dy,y(bottom))+line(dy-2,y(top),dy+2,y(top))+line(dy-2,y(bottom),dy+2,y(bottom))+'<g transform="translate('+fmt(dy-2)+' 139) rotate(-90)">'+text(0,0,fmt(h)+' mm')+'</g>';
  svg+=text(331,52,l[9],5.6,dir)+text(331,61,l[5]+' (mm)',3.8,dir);
  for(const [i,s] of sheets.entries()){
    const cy=76+i*Math.min(12,92/sheets.length);
    svg+=text(293,cy,(i+1)+' · '+s.part.id,3.8)+text(366,cy,[s.right-s.left,s.top-s.bottom,s.part.thickness].map(fmt).join(' × '),4);
  }
  if(gaps.length){
    const gap=gaps[0].mm, magnification=Math.min(5,16/gap), half=gap*magnification/2,mid=331;
    svg+=line(263,177,400,177)+text(mid,189,l[10]+' · '+fmt(magnification)+':1',4.7,dir);
    svg+='<path fill="#f1efea" stroke="#243e4a" stroke-width=".4" d="M 306 199 H '+fmt(mid-half)+' V 210 H 306 M 356 199 H '+fmt(mid+half)+' V 210 H 356"/>';
    svg+=text(mid,221,l[6]+' · '+fmt(gap)+' mm',4.5,dir);
  }
  const datum={ar:'X من يسار الواجهة الأمامية · Z من الأرضية',en:'X from front-view left · Z from floor',tr:'X önden sol kenardan · Z zeminden',fr:'X depuis la gauche en vue de face · Z depuis le sol',ru:'X от левого края спереди · Z от пола'};
  if(centres.length)svg+=text(132,254,datum[lang]+' (mm)',3.8,dir);
  svg+=text(331,249,l[7]+' · '+centres.length,4.3,dir)+line(12,268,408,268)+text(210,281,l[11]+' 1:'+scale+' · A3 · mm',4,dir)+'</svg>';
  return svg;
}
export function wardrobeBackDrawings(parts,plan,language='en'){
  const lang=Object.hasOwn(labels,language)?language:'en',files={};
  for(const run of ['main','return']){
    const rows=parts.filter(p=>(run==='main'?/^back(?:-\d+)?$/:/^wing-back(?:-\d+)?$/).test(p.id));
    const sheets=rows.map(outline);
    if(!rows.length||sheets.some(s=>!s))continue;
    const key=run==='main'?'Arkalik/01-main-rear.svg':'Arkalik/02-return-rear.svg';
    files[key]=elevation(sheets,plan?.issues?.length?[]:plan?.rearSeamMounts??[],run,lang);
  }
  return files;
}
