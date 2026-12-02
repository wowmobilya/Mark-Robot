"use strict";
const pieceFields=["pieceW","pieceD","pieceT","pieceX","pieceY","pieceZ"];
let selectedPartList=[],pieceDirty=false;
function pieceBounds(p){
  const values=[0,1].map(i=>p.outline.map(pt=>pt[i]));
  return values.map(v=>[Math.min(...v),Math.max(...v)]);
}
function pieceForm(){
  pieceDirty=false;
  const p=selectedPartList.find(part=>part.id===$("pieceId").value);
  if(!p){pieceFields.forEach(key=>$(key).value="");return;}
  const [w,d]=pieceBounds(p);
  [w[1]-w[0],d[1]-d[0],p.thickness,...p.origin].forEach((n,i)=>$(pieceFields[i]).value=Number(n.toFixed(4)));
}
function listPieces(parts,selected=$("pieceId").value){
  selectedPartList=parts;
  $("pieceId").replaceChildren(...parts.map(p=>new Option(p.id,p.id)));
  if(parts.some(p=>p.id===selected))$("pieceId").value=selected;
  pieceForm();
}
function pieceAction(action){
  try{
    const parts=structuredClone(model().parts),i=parts.findIndex(p=>p.id===$("pieceId").value),p=parts[i];
    if(!p)throw Error("اختر قطعة موجودة أولاً.");
    let selected=p.id;
    if(action==="remove"){
      if(parts.length===1)throw Error("يحتاج الموديل إلى قطعة واحدة على الأقل.");
      parts.splice(i,1);selected=parts[Math.min(i,parts.length-1)].id;
    }else{
      const [w,d,t,...origin]=pieceFields.map(key=>$(key).valueAsNumber);
      if(![w,d,t,...origin].every(Number.isFinite)||Math.min(w,d,t)<=0)throw Error("راجع أبعاد القطعة وموقعها.");
      const [a,b]=pieceBounds(p),edited={...p,thickness:t,origin,outline:p.outline.map(([u,v])=>[a[0]+(u-a[0])*w/(a[1]-a[0]),b[0]+(v-b[0])*d/(b[1]-b[0])])};
      if(action==="copy"){
        if(origin.every((v,index)=>v===p.origin[index]))edited.origin[{xy:2,xz:1,yz:0}[p.plane]]+=p.thickness;
        let j=2;while(parts.some(other=>other.id===p.id+"-"+j))j++;
        edited.id=p.id+"-"+j;selected=edited.id;parts.push(edited);
      }else{parts[i]=edited;}
    }
    customParts=parts;updateGeometry(true);listPieces(parts,selected);$("review").checked=false;tab(true);
    $("pieceStatus").textContent=action==="copy"?"أُضيفت نسخة من القطعة. راجع موضعها في المنظور.":"حُدّثت قطع الموديل.";
  }catch(e){$("pieceStatus").textContent=e.message;}
}
function piecesInit(){
  $("pieceId").onchange=pieceForm;
  for(const id of pieceFields)$(id).addEventListener("input",()=>{pieceDirty=true;$("review").checked=false;});
  $("pieceApply").onclick=()=>pieceAction("apply");$("pieceCopy").onclick=()=>pieceAction("copy");$("pieceRemove").onclick=()=>pieceAction("remove");
}

