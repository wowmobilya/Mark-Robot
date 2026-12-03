// The company and founder shells declare their own ordered, versioned CAD assets.
const globals={
  'cad-core.js':'WFCadCore','cad-copy.js':'WFCadCopy','cad-recipe-core.js':'WFCadRecipe',
  'cad-workspace.js':'WFCadWorkspace','cad-cloud.js':'WFCadCloud'
};
let loading=null;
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
  const loads=scripts.filter(item=>!globalThis[item.name]).map(({url,name})=>new Promise((resolve,reject)=>{
    const script=document.createElement('script');
    // Download together, execute in dependency order.
    script.async=false;script.src=url.href;
    script.onload=()=>{if(globalThis[name])resolve();else{script.remove();reject(Error('CAD_RUNTIME_UNAVAILABLE'));}};
    script.onerror=()=>{script.remove();reject(Error('CAD_RUNTIME_UNAVAILABLE'));};
    document.head.append(script);
  }));
  loading=Promise.allSettled(loads).then(results=>{
    if(results.some(result=>result.status==='rejected'))throw Error('CAD_RUNTIME_UNAVAILABLE');
  }).finally(()=>{loading=null;});
  return loading;
}
