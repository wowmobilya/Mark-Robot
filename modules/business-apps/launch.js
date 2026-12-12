/* Same-origin launcher. Never copy query parameters or activation proofs to the shell request. */
(async()=>{
  const attempt=new AbortController(),timer=setTimeout(()=>attempt.abort(),18000);
  try {
    const result=await fetch('/index.html',{credentials:'same-origin',cache:'no-cache',redirect:'error',signal:attempt.signal});
    if(!result.ok||!/^text\/html\b/i.test(result.headers.get('content-type')||''))throw Error();
    const html=await result.text();
    if(!html.includes('id="wf-owner-activation-bootstrap"')||!html.includes('window.WFBusinessApp='))throw Error();
    if(document.readyState!=='complete')await new Promise(done=>window.addEventListener('load',done,{once:true}));
    document.open();document.write(html);document.close();
  } catch {
    document.querySelector('main').removeAttribute('aria-busy');
    document.querySelector('[role="status"]').textContent='تعذّر تحميل مارك. تحقّق من الاتصال ثم أعد المحاولة.';
    const retry=document.querySelector('button');retry.hidden=false;retry.onclick=()=>location.reload();
  } finally {clearTimeout(timer);}
})();
