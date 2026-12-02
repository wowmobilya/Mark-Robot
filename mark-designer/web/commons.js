"use strict";
(()=>{
  const make=(tag,text)=>Object.assign(document.createElement(tag),{textContent:text||""});
  function safe(raw,host){
    try{const url=new URL(raw);return url.protocol==="https:"&&url.hostname===host&&!url.port&&!url.username&&!url.password?url.href:null;}catch{return null;}
  }
  const media=url=>safe(url,"upload.wikimedia.org");
  function plain(value){
    const text=make("textarea");text.innerHTML=String(value||"").replace(/<[^>]*>/g,"");return text.value.replace(/\s+/g," ").trim();
  }
  function mount(){
    const panel=document.getElementById("modelPanel");if(!panel||document.getElementById("commonsSearch"))return;
    const details=make("details"),summary=make("summary","البحث عن صورة في Wikimedia Commons"),label=make("label","موضوع الصورة"),q=make("input");
    q.type="search";q.id="commonsSearch";label.append(q);
    const search=make("button","بحث عن صور"),notice=make("p"),results=make("div"),credit=make("p");search.type="button";search.className="secondary";notice.setAttribute("role","status");credit.hidden=true;
    results.style.cssText="display:grid;gap:8px;margin-block:8px";details.append(summary,label,search,notice,results,credit);panel.append(details);
    let controller,revision=0;
    const source=(title)=>"https://commons.wikimedia.org/wiki/"+encodeURIComponent(title.replace(/ /g,"_"));
    function link(url,text){const a=make("a",text);a.href=url;a.target="_blank";a.rel="noopener noreferrer";return a;}
    function attribution(info,title){
      const author=plain(info.extmetadata?.Artist?.value)||"راجع صفحة الملف لمعرفة المصوّر";
      const license=plain(info.extmetadata?.LicenseShortName?.value)||"راجع الترخيص";
      const text=make("small",author+" · ");text.append(link(source(title),license+" · صفحة المصدر"));return text;
    }
    async function choose(page,info,url,button,id){
      button.disabled=true;notice.textContent="جارٍ جلب الصورة…";
      try{
        const res=await fetch(url,{signal:controller.signal,redirect:"error",credentials:"omit",referrerPolicy:"no-referrer"});
        if(!res.ok)throw Error();const blob=await res.blob();if(id!==revision)return;
        const ext={"image/jpeg":"jpg","image/png":"png","image/webp":"webp"}[blob.type];
        if(!ext||!blob.size||blob.size>20*1024*1024)throw Error();
        const file=new File([blob],page.title.replace(/^File:/,"").replace(/\.[^.]+$/,"")+"."+ext,{type:blob.type});
        credit.replaceChildren(make("strong","مرجع الصورة المستخدمة "),attribution(info,page.title));credit.hidden=false;
        await selectImage(file);if(id===revision)notice.textContent="أُضيفت صورة المرجع إلى الموديل.";
      }catch(e){if(e.name!=="AbortError"&&id===revision)notice.textContent="تعذّر جلب الصورة. افتح صفحة المصدر أو اختر صورة أخرى.";}finally{button.disabled=false;}
    }
    async function run(){
      const query=q.value.trim();if(!query){q.focus();return;}
      controller?.abort();controller=new AbortController();const id=++revision;results.replaceChildren();notice.textContent="جارٍ البحث…";
      try{
        const url=new URL("https://commons.wikimedia.org/w/api.php");
        url.search=new URLSearchParams({action:"query",format:"json",origin:"*",generator:"search",gsrsearch:query+" filetype:bitmap",gsrnamespace:"6",gsrlimit:"8",prop:"imageinfo",iiprop:"url|mime|extmetadata",iiextmetadatafilter:"Artist|LicenseShortName",iiurlwidth:"960"});
        const res=await fetch(url,{signal:controller.signal,credentials:"omit",redirect:"error"});if(!res.ok)throw Error();
        const data=await res.json();if(data.error)throw Error();if(id!==revision)return;
        for(const page of Object.values(data.query?.pages||{}).sort((a,b)=>a.index-b.index)){
          const info=page.imageinfo?.[0];if(!info)continue;
          const image=media(info.thumburl)||(["image/jpeg","image/png","image/webp"].includes(info.mime)&&media(info.url));if(!image)continue;
          const row=make("article"),img=make("img"),name=page.title.replace(/^File:/,""),button=make("button","استخدام الصورة");
          row.style.cssText="display:grid;gap:5px;overflow-wrap:anywhere;padding-block:6px;border-bottom:1px solid var(--edge,#ddd)";
          img.loading="lazy";img.referrerPolicy="no-referrer";img.alt=name;img.src=image;img.style.cssText="width:100%;height:110px;object-fit:contain";
          button.type="button";button.className="secondary";button.onclick=()=>choose(page,info,image,button,id);
          row.append(img,link(source(page.title),name),attribution(info,page.title),button);results.append(row);
        }
        notice.textContent=results.childElementCount?"اختر صورة لاستخدامها مرجعًا.":"لم نجد صورًا. جرّب اسمًا آخر، مثل coffee table.";
      }catch(e){if(e.name!=="AbortError"&&id===revision)notice.textContent="تعذّر الاتصال بـ Wikimedia Commons. أعد البحث أو ارفع صورة من جهازك.";}
    }
    search.onclick=run;q.onkeydown=e=>{if(e.key==="Enter"){e.preventDefault();run();}};
    details.ontoggle=()=>{if(details.open&&!q.value)q.value=document.getElementById("family")?.value.replace(/_/g," ")||"furniture";};
  }
  if(document.readyState==="loading") document.addEventListener("DOMContentLoaded",mount,{once:true});else mount();
})();
