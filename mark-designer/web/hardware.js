"use strict";
let hardwareItems=[], restoredHardware=[];
const hwKey=item=>item.id||JSON.stringify([item.kind,item.label,item.reference]);
function selectedHardware(){
  const boxes=[...$("hardwareList").querySelectorAll("input[type=checkbox]")];
  return boxes.length?boxes.filter(box=>box.checked).map(box=>hardwareItems[Number(box.value)]):restoredHardware;
}
function drawHardware(selected){
  hardwareItems=[...hardwareItems,...selected.filter(item=>!hardwareItems.some(other=>hwKey(other)===hwKey(item)))];
  $("hardwareList").replaceChildren(...hardwareItems.map((item,index)=>{
    const label=document.createElement("label"),box=document.createElement("input");
    label.className="check";box.type="checkbox";box.value=String(index);box.checked=selected.some(saved=>hwKey(saved)===hwKey(item));
    box.onchange=()=>{$("review").checked=false;};
    label.append(box,[item.label,item.manufacturer,item.reference].filter(Boolean).join(" · "));return label;
  }));
  if(!hardwareItems.length)$("hardwareList").textContent="يمكنك إضافة مواصفة الإكسسوار واختيارها لهذا الموديل.";
}
async function loadHardware(){
  const selected=selectedHardware();
  try{hardwareItems=(await(await api("hardware")).json()).items||[];drawHardware(selected);}
  catch{$("hwStatus").textContent="تعذّر تحميل مكتبة الإكسسوارات.";drawHardware(selected);}
}
function restoreHardware(items){
  restoredHardware=Array.isArray(items)?items:[];drawHardware(restoredHardware);
}
function hardwareInit(){
  $("hwSave").onclick=async()=>{
    const label=$("hwLabel").value.trim(),kind=$("hwKind").value.trim(),manufacturer=$("hwMaker").value.trim(),reference=$("hwRef").value.trim();
    try{
      if(!label||!kind||!$("hwApproved").checked)throw Error("أدخل الاسم والنوع وأكّد مراجعة القياسات.");
      const measurements_mm={};
      for(const line of $("hwMeasures").value.trim().split(/\n+/)){
        const pair=line.split(/\s*[=:]\s*/);
        if(pair.length!==2||!pair[0].trim())throw Error("اكتب كل قياس بصيغة اسم القياس = الرقم.");
        const digits=pair[1].trim().replace(/[٠-٩]/g,d=>String("٠١٢٣٤٥٦٧٨٩".indexOf(d))).replace(/[٫,]/,".");
        const n=Number(digits);
        if(!Number.isFinite(n)||n<=0)throw Error("أدخل قياسات رقمية موجبة بالملّيمتر.");
        measurements_mm[pair[0].trim()]=n;
      }
      $("hwSave").disabled=true;
      await api("hardware",jsonPost({label,kind,manufacturer,reference,measurements_mm,approved:true}));
      $("hwApproved").checked=false;await loadHardware();$("hwStatus").textContent="حُفظ الإكسسوار ويمكنك تحديده ضمن الموديل.";
    }catch(e){$("hwStatus").textContent=e.message;}finally{$("hwSave").disabled=false;}
  };
}
