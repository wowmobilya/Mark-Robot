// The company and founder shells declare their own ordered, versioned CAD assets.
const globals={
  'cad-core.js':'WFCadCore','cad-copy.js':'WFCadCopy','cad-recipe-core.js':'WFCadRecipe',
  'cad-workspace.js':'WFCadWorkspace','cad-cloud.js':'WFCadCloud'
};
const styleFiles=new Set(['cad-workspace.css','cad-photo-ui.css','cad-vector-ui.css']);
let loading=null;
function waitForAsset(node,insert,valid){
  return new Promise((resolve,reject)=>{
    let timer;
    const complete=()=>{
      clearTimeout(timer);
      node.removeEventListener('load',loaded);
      node.removeEventListener('error',failed);
    };
    function failed(){
      complete();node.remove();reject(Error('CAD_RUNTIME_UNAVAILABLE'));
    }
    function loaded(){
      if(!valid()){failed();return;}
      complete();resolve();
    }
    node.addEventListener('load',loaded);
    node.addEventListener('error',failed);
    timer=setTimeout(failed,30000);
    try{insert();}catch{failed();}
  });
}
export function loadCadRuntime(){
  if(loading)return loading;
  const template=document.getElementById('cad-runtime-scripts');
  if(!template?.content)throw Error('CAD_RUNTIME_MISSING');
  const scripts=Array.from(template.content.querySelectorAll('script[src]'),source=>{
    const url=new URL(source.getAttribute('src'),document.baseURI),name=globals[url.pathname.split('/').pop()];
    if(!name||url.origin!==location.origin)throw Error('CAD_RUNTIME_INVALID');
    return {url,name};
  });
  if(!scripts.some(item=>item.name==='WFCadWorkspace'))throw Error('CAD_RUNTIME_MISSING');
  const styles=Array.from(template.content.querySelectorAll('link[rel=stylesheet][href]'),source=>{
    const url=new URL(source.getAttribute('href'),document.baseURI);
    if(url.origin!==location.origin||!styleFiles.has(url.pathname.split('/').pop()))throw Error('CAD_RUNTIME_INVALID');
    return url.href;
  });
  const links=Array.from(template.parentNode.querySelectorAll('link[rel=stylesheet]'));
  const attachedStyles=styles.map(url=>links.find(node=>node.href===url));
  const styleLoads=styles.map((url,index)=>{
    let link=attachedStyles[index];
    if(link?.sheet)return Promise.resolve();
    const attach=!link;
    if(attach){
      link=document.createElement('link');
      link.rel='stylesheet';link.href=url;attachedStyles[index]=link;
    }
    return waitForAsset(link,()=>{
      if(!attach)return;
      const next=attachedStyles.slice(index+1).find(node=>node?.parentNode===template.parentNode);
      template.parentNode.insertBefore(link,next||template);
    },()=>true);
  });
  const loads=scripts.filter(item=>!globalThis[item.name]).map(({url,name})=>{
    const script=document.createElement('script');
    script.async=false;script.src=url.href;
    return waitForAsset(script,()=>document.head.append(script),()=>!!globalThis[name]);
  });
  loading=Promise.allSettled([...styleLoads,...loads]).then(results=>{
    if(results.some(result=>result.status==='rejected'))throw Error('CAD_RUNTIME_UNAVAILABLE');
    template.dataset.cadRuntimeReady='true';
  }).finally(()=>{loading=null;});
  return loading;
}
