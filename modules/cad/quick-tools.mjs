export function quickTools({surface,commands,title,close,language,active}){
  const existing=surface.querySelector('dialog[data-cad-quick-tools]');
  if(existing?.open)return;
  const dialog=document.createElement('dialog'),heading=document.createElement('h3'),list=document.createElement('div');
  dialog.className='cad-photo-dialog cad-dimension-dialog';dialog.dataset.cadQuickTools='';
  dialog.setAttribute('aria-label',title);heading.textContent=title;list.className='cad-quick-pick-list';
  const abort=new AbortController();let frame,timer;
  const buttons=new Map(commands.filter(button=>button?.isConnected&&!button.disabled)
    .map(button=>[button.dataset.cadAction,button]));
  function choose(key){
    if(!dialog.open||!active())return;
    if(key==='close'){dialog.close();return;}
    const actual=buttons.get(key);if(!actual?.isConnected||actual.disabled)return;
    dialog.close();actual.click();
  }
  function button(text,fn){
    const element=document.createElement('button');
    element.type='button';element.className='cad-button';element.textContent=text;element.onclick=fn;return element;
  }
  for(const [key,item] of buttons)list.append(button(item.getAttribute('aria-label'),()=>choose(key)));
  list.append(button(close,()=>choose('close')));dialog.append(heading,list);surface.append(dialog);dialog.showModal();
  const cancelFrame=()=>{
    abort.abort();clearTimeout(timer);frame?.remove();frame=null;
    heading.hidden=false;list.hidden=false;
    if(window.MarkCadQuickHost===host)delete window.MarkCadQuickHost;
  };
  const host={
    config(source){
      if(frame?.contentWindow!==source||!active()||!dialog.open)throw Error('Inactive picker');
      return {title,close,language,commands:Object.fromEntries(Array.from(buttons,([key,b])=>[key,b.getAttribute('aria-label')]))};
    },
    ready(source){if(frame?.contentWindow!==source||!active()||!dialog.open)return;clearTimeout(timer);heading.hidden=true;list.hidden=true;frame.style.visibility='visible';frame.focus();},
    run(source,key){if(frame?.contentWindow===source)choose(key);}
  };
  for(const event of ['keydown','pointerdown'])dialog.addEventListener(event,e=>{
    if(!frame||frame.style.visibility==='hidden'){if(e.target!==frame)cancelFrame();}
  });
  dialog.addEventListener('close',()=>{cancelFrame();dialog.remove();},{once:true});
  async function load(){
    const entry='/device-tools-flutter/cad.html';
    try{
      const response=await fetch(entry,{mode:'same-origin',redirect:'error',signal:abort.signal});
      if(!response.ok||!(await response.text()).includes('name="mark-cad-screen" content="flutter"'))return;
      if(abort.signal.aborted||!dialog.open||!active())return;
      frame=document.createElement('iframe');frame.title=title;frame.style.visibility='hidden';frame.src=entry;
      window.MarkCadQuickHost=host;dialog.append(frame);
    }catch{/* HTML commands remain usable when local rendering assets are unavailable. */}
  }
  if(window.WebAssembly){timer=setTimeout(cancelFrame,12000);void load();}
}
