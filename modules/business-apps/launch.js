/* One verified shell request, never forward activation parameters or proof data. */
(()=>{
  'use strict';
  const root=document.documentElement;
  const controller=new AbortController(),timeout=setTimeout(()=>controller.abort(),10000);
  const shell=fetch('/index.html',{credentials:'same-origin',cache:'no-cache',redirect:'error',signal:controller.signal})
    .then(async response=>{
      if(!response.ok||!/^text\/html\b/i.test(response.headers.get('content-type')||''))return null;
      return response.text();
    }).catch(()=>null).finally(()=>clearTimeout(timeout));
  let lang='ar';
  try{
    lang=localStorage.getItem('wf_lang')||lang;
    if(localStorage.getItem('wf_theme')==='dark')root.dataset.theme='dark';
    if(localStorage.getItem('wf_motion_preference')==='reduced')root.dataset.wfMotion='reduced';
    if(root.dataset.markApp==='accounting'&&localStorage.getItem('wf.accounting.tone.v1')==='teal')root.style.setProperty('--brand','#0b756e');
  }catch{}
  const words={
    ar:['واو للمبيعات','واو للمحاسبة','تحقّق من الاتصال ثم أعد المحاولة.','إعادة المحاولة'],
    en:['WOW Sales','WOW Accounting','Check your connection and retry.','Retry'],
    fr:['WOW Ventes','WOW Comptabilité','Vérifiez votre connexion et réessayez.','Réessayer'],
    tr:['WOW Satış','WOW Muhasebe','Bağlantınızı kontrol edip yeniden deneyin.','Tekrar dene'],
    ru:['WOW Продажи','WOW Бухгалтерия','Проверьте соединение и повторите попытку.','Повторить']
  };
  if(!Object.hasOwn(words,lang))lang='ar';
  root.lang=lang;root.dir=lang==='ar'?'rtl':'ltr';
  const copy=words[lang];
  document.title=copy[root.dataset.markApp==='accounting'?1:0];
  document.querySelector('meta[name=apple-mobile-web-app-title]').content=document.title;
  document.querySelector('meta[name=theme-color]').content=root.dataset.theme==='dark'?'#111215':'#ffffff';
  addEventListener('DOMContentLoaded',async()=>{
    document.querySelector('h1').textContent=document.title;
    const ready=new Promise(done=>{
      if(document.readyState==='complete')requestAnimationFrame(done);
      else addEventListener('load',()=>requestAnimationFrame(done),{once:true});
    });
    const html=await shell;
    if(html?.includes('id="wf-owner-activation-bootstrap"')&&html.includes('window.WFBusinessApp=')){
      await ready;
      document.open();document.write(html);document.close();
      return;
    }
    document.querySelector('main').removeAttribute('aria-busy');
    document.querySelector('[role="status"]').textContent=copy[2];
    const retry=document.getElementById('retry');
    retry.textContent=copy[3];retry.hidden=false;retry.onclick=()=>location.reload();
  },{once:true});
})();
