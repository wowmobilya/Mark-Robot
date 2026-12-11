import {endSetback} from './bedroom-end-angle.mjs?v=538';
import {cornerClearance} from './bedroom-corner.mjs?v=589';

// Plan coordinates use millimetres from the two outside wall faces.
export function drawWardrobePlan(svg,spec,{wall,selected,unit,lang,guide=true,dimensions,wallLabels}){
  const ns=svg.namespaceURI;
  function add(parent,tag,attrs,text){
    const element=document.createElementNS(ns,tag);
    for(const [key,value] of Object.entries(attrs))element.setAttribute(key,String(value));
    if(text!==undefined)element.textContent=text;
    parent.append(element);return element;
  }
  if(spec.endAngle){
    const width=spec.width,depth=spec.depth,offset=endSetback(spec),right=spec.endAngle==='right';
    const scale=Math.min(274/width,220/depth),left=(400-width*scale)/2,top=(340-depth*scale)/2;
    Object.assign(svg.dataset,{cadLeft:left,cadTop:top,cadScale:scale});
  const X=x=>left+x*scale,Y=y=>top+y*scale;
    const leftDepth=right?depth-offset:depth,rightDepth=right?depth:depth-offset;
    svg.replaceChildren();svg.setAttribute('viewBox','0 0 400 340');svg.setAttribute('preserveAspectRatio','xMidYMid meet');
    const g=add(svg,'g',{'data-bedroom-bay':0,'data-bedroom-wall':'main'});
    add(g,'polygon',{points:[[0,0],[width,0],[width,rightDepth],[0,leftDepth]].map(([x,y])=>X(x)+','+Y(y)).join(' '),
      fill:guide?'#c3d9dd':'#efe9e0',stroke:guide?'#295d70':'#7d7972','stroke-width':guide?2.4:1.4});
    if(guide)g.dataset.wardrobeBayGuide='main-0';
    add(g,'path',{d:'M '+X(0)+' '+Y(leftDepth)+' L '+X(width)+' '+Y(rightDepth),stroke:'#6f4e37','stroke-width':4});
    if(dimensions){
      const format=new Intl.NumberFormat(lang,{maximumFractionDigits:2}),mm=n=>format.format(n/({mm:1,cm:10,in:25.4}[unit]))+' '+unit;
      for(const [x,y,value,rotation] of [[X(width/2),top-10,width,0],[left-12,Y(leftDepth/2),leftDepth,-90],
        [X(width)+17,Y(rightDepth/2),rightDepth,-90],[X(width/2),Y((leftDepth+rightDepth)/2)+19,Math.hypot(width,offset),0]]){
        add(g,'text',{x,y,fill:'#273e42','text-anchor':'middle','font-size':13,direction:'ltr',
          transform:'rotate('+rotation+' '+x+' '+y+')'},mm(value));
      }
    }
    return;
  }
  const gap=cornerClearance,depth=spec.depth;
  const width=spec.width+gap+depth,height=spec.returnWing.width+gap+depth;
  const scale=Math.min(298/width,232/height),left=(400-width*scale)/2,top=(340-height*scale)/2;
  Object.assign(svg.dataset,{cadLeft:left,cadTop:top,cadScale:scale});
  const X=x=>left+x*scale,Y=y=>top+y*scale;
  const rect=(parent,x,y,w,h,attrs)=>add(parent,'rect',{x:X(x),y:Y(y),width:w*scale,height:h*scale,...attrs});
  svg.replaceChildren();svg.setAttribute('viewBox','0 0 400 340');svg.setAttribute('preserveAspectRatio','xMidYMid meet');
  add(svg,'path',{d:'M '+X(0)+' '+Y(0)+' H '+X(width)+' V '+Y(height),stroke:'#48565a','stroke-width':5,fill:'none'});
  rect(svg,spec.width,0,gap+depth,depth+gap,{fill:'#e4dfd6',stroke:'#a89d8e','stroke-width':1});
  function drawRun(key,run){
    const clear=run.width-18*(run.bays.length+1),total=run.bays.reduce((sum,b)=>sum+(b.weight??1),0);
    let start=0;
    run.bays.forEach((bay,index)=>{
      const end=index===run.bays.length-1?run.width:start+18+(bay.weight??1)*clear/total+(index===0?9:0);
      const along=end-start,main=key==='main',x=main?start:spec.width+gap,y=main?0:depth+gap+start;
      const w=main?along:depth,h=main?depth:along;
      const g=add(svg,'g',{'data-bedroom-bay':index,'data-bedroom-wall':key});
      const active=guide&&key===wall&&index===selected;
      if(active)g.dataset.wardrobeBayGuide=key+'-'+index;
      rect(g,x,y,w,h,{fill:active?'#c3d9dd':'#efe9e0',stroke:active?'#295d70':'#7d7972','stroke-width':active?2.4:1.4});
      const inset=2,face=main?'M '+(X(x)+inset)+' '+(Y(y+h)-3)+' h '+Math.max(0,scale*w-2*inset):
        'M '+(X(x)+3)+' '+(Y(y)+inset)+' v '+Math.max(0,scale*h-2*inset);
      if(bay.doors)add(g,'path',{d:face,stroke:'#716359','stroke-width':2,fill:'none'});
      const label=new Intl.NumberFormat(lang).format(index+1);
      add(g,'title',{},wallLabels[main?0:1]+' · '+label);
      if(Math.min(w,h)*scale>15)add(g,'text',{x:X(x+w/2),y:Y(y+h/2)+4,'text-anchor':'middle',fill:'#283e43','font-size':11},label);
      start=end;
    });
  }
  drawRun('main',spec);drawRun('return',spec.returnWing);
  if(dimensions){
    const format=new Intl.NumberFormat(lang,{maximumFractionDigits:2});
    const measurement=n=>format.format(n/({mm:1,cm:10,in:25.4}[unit]))+' '+unit;
    for(const [x,y,value,rotate] of [[X(width/2),top-9,width,0],[X(width)+15,Y(height/2),height,-90]]){
      add(svg,'text',{x,y,direction:'ltr','text-anchor':'middle',fill:'#33494e','font-size':12,transform:'rotate('+rotate+' '+x+' '+y+')'},measurement(value));
    }
  }
}
