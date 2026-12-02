/** Public literature and release metadata. Data from a project never enters this service. */
const topics = {
  nesting: {terms:"two dimensional irregular cutting packing nesting furniture panels", issn:"0377-2217", match:/cutting|packing|nesting/i},
  veneering: {terms:"wood veneer bonding laminated panels adhesive strength", issn:"1930-2126", match:/veneer|plywood|laminat/i},
  bending: {terms:"wood bending veneer laminated springback bent plywood", issn:"1930-2126", match:/bend|bent|spring.?back|curved/i},
  "furniture-cad": {terms:"parametric CAD design assembly feature modeling furniture", issn:"0010-4485", match:/assembl|parametric|solid model|feature.based|computer.aided design/i},
  finishes: {terms:"wood surface coating finish adhesion furniture lacquer", issn:"1930-2126", match:/coat|finish|lacquer|varnish/i}
} as const;
type Topic = keyof typeof topics;
const allowedOrigins=new Set(["https://markrobot.wowfurniture.com.tr","https://galeri.wowfurniture.com.tr","https://wowfurniture.com.tr","https://wowmobilya.github.io","https://localhost","capacitor://localhost"]);
function permits(origin:string){
  if(allowedOrigins.has(origin))return true;
  try{const u=new URL(origin);return u.origin===origin&&["http:","https:"].includes(u.protocol)&&["localhost","127.0.0.1","[::1]"].includes(u.hostname);}catch{return false;}
}
async function json(url:string){
  const response=await fetch(url,{headers:{Accept:"application/json","User-Agent":"MarkDesigner-public-reference/1.0"},signal:AbortSignal.timeout(6500),redirect:"error"});
  if(!response.ok||!response.body)throw Error("upstream");
  const reader=response.body.getReader(),chunks:Uint8Array[]=[];
  let size=0;
  try{for(;;){const {done,value}=await reader.read();if(done)break;size+=value.length;
    if(size>256000){await reader.cancel();throw Error("size");}chunks.push(value);}}
  finally{reader.releaseLock();}
  const bytes=new Uint8Array(size);let i=0;for(const part of chunks){bytes.set(part,i);i+=part.length;}
  return JSON.parse(new TextDecoder().decode(bytes));
}
const plain=(v:unknown,max:number)=>typeof v==="string"?v.replace(/<[^>]{0,250}>/g,"").trim().slice(0,max):"";
type Paper={title:string;publisher:string;journal:string;year:number;doi:string;url:string};
type EmbedSession={run:(input:string,opts:{mean_pool:boolean;normalize:boolean})=>Promise<ArrayLike<number>>};
async function rank(terms:string,items:Paper[]){
  const fallback={rankedBy:"Crossref",items:items.slice(0,3)};
  if(items.length<2)return fallback;
  const runtime=globalThis as typeof globalThis & {Supabase?:{ai?:{Session:new(name:string)=>EmbedSession}}};
  const Session=runtime.Supabase?.ai?.Session;if(!Session)return fallback;
  let timer:ReturnType<typeof setTimeout>|undefined;
  try{
    const session=new Session("gte-small");
    const vectors=await Promise.race([Promise.all([terms,...items.map(r=>r.title)].map(text=>session.run(text,{mean_pool:true,normalize:true}))),
      new Promise<never>((_,reject)=>{timer=setTimeout(()=>reject(Error("embedding timeout")),3000);})]);
    const norm=(v:number[])=>Math.sqrt(v.reduce((s,x)=>s+x*x,0));
    const [q,...docs]=vectors.map(v=>Array.from(v));
    if(!q.length||!q.every(Number.isFinite)||!norm(q))return fallback;
    const scored=docs.map((v,i)=>{
      if(v.length!==q.length||!v.every(Number.isFinite)||!norm(v))throw Error("embedding");
      return {i,score:v.reduce((sum,x,k)=>sum+x*q[k],0)/(norm(v)*norm(q))};
    });
    scored.sort((a,b)=>b.score-a.score||a.i-b.i);
    return {rankedBy:"gte-small",items:scored.slice(0,3).map(e=>items[e.i])};
  }catch{return fallback;}finally{if(timer!==undefined)clearTimeout(timer);}
}
async function articles(topic:Topic){
  try{
    const q=topics[topic],u=new URL("https://api.crossref.org/journals/"+q.issn+"/works");
    u.search=new URLSearchParams({"query.bibliographic":q.terms,filter:"type:journal-article",rows:"16",select:"DOI,title,publisher,published,container-title,type",sort:"relevance"}).toString();
    const payload=await json(u.href);if(!Array.isArray(payload.message?.items))throw Error("format");
    const items=[],seen=new Set<string>();
    for(const r of payload.message.items){
      const doi=plain(r.DOI,200),title=plain(r.title?.[0],320),year=r.published?.["date-parts"]?.[0]?.[0];
      if(r.type!=="journal-article"||!q.match.test(title)||/editorial|corrigendum|erratum|retraction|contents of|call for papers/i.test(title)
        ||!/^10\.\d{4,9}\/[^\s?#]+$/i.test(doi)||seen.has(doi.toLowerCase())||!Number.isInteger(year))continue;
      seen.add(doi.toLowerCase());items.push({title,publisher:plain(r.publisher,140),journal:plain(r["container-title"]?.[0],140),year,doi,url:"https://doi.org/"+doi.split("/").map(encodeURIComponent).join("/")});
      if(items.length===4)break;
    }
    return {status:items.length?"ok":"no_matches",...await rank(q.terms,items)};
  }catch{return {status:"unavailable",rankedBy:"Crossref",items:[]};}
}
async function release(name:string,repo:string){
  const base="https://github.com/"+repo;
  try{
    const r=await json("https://api.github.com/repos/"+repo+"/releases/latest");
    const version=plain(r.tag_name,100),date=plain(r.published_at,40);
    if(!version||!date||r.draft||r.prerelease)throw Error("release");
    return {name,status:"ok",version,url:base+"/releases/tag/"+encodeURIComponent(version),published_at:date};
  }catch{return {name,status:"unavailable",version:null,url:base+"/releases",published_at:null};}
}
async function lookup(topic:Topic){
  const [research,freecad,occt]=await Promise.all([articles(topic),release("FreeCAD","FreeCAD/FreeCAD"),release("Open CASCADE Technology","Open-Cascade-SAS/OCCT")]);
  const items=[freecad,occt],n=items.filter(r=>r.status==="ok").length;
  return {topic,checked_at:new Date().toISOString(),research,software:{status:n===2?"ok":n?"partial":"unavailable",items}};
}
type Report=Awaited<ReturnType<typeof lookup>>;
const cache=new Map<Topic,{expires:number;data:Report}>(),inflight=new Map<Topic,Promise<Report>>();
async function get(topic:Topic){
  const cached=cache.get(topic);if(cached&&cached.expires>Date.now())return cached.data;
  let pending=inflight.get(topic);
  if(!pending){pending=lookup(topic).then(data=>{
    const ttl=data.research.status==="unavailable"||data.software.status!=="ok"?60000:3600000;
    cache.set(topic,{expires:Date.now()+ttl,data});return data;
  }).finally(()=>inflight.delete(topic));inflight.set(topic,pending);}
  return await pending;
}
Deno.serve(async req=>{
  const origin=req.headers.get("Origin");
  const headers:Record<string,string>={"Content-Type":"application/json; charset=utf-8","Vary":"Origin","Cache-Control":"no-store","X-Content-Type-Options":"nosniff"};
  const reply=(status:number,body:unknown)=>new Response(body===null?null:JSON.stringify(body),{status,headers});
  if(origin&&!permits(origin))return reply(403,{error:"origin"});
  if(origin)headers["Access-Control-Allow-Origin"]=origin;
  if(req.method==="OPTIONS"){headers["Access-Control-Allow-Methods"]="GET, OPTIONS";headers["Access-Control-Allow-Headers"]="authorization, apikey";headers["Access-Control-Max-Age"]="600";return reply(204,null);}
  if(req.method!=="GET"){headers.Allow="GET, OPTIONS";return reply(405,{error:"method"});}
  const params=new URL(req.url).searchParams,topic=params.get("topic");
  if(!topic||!Object.prototype.hasOwnProperty.call(topics,topic)||Array.from(params).length!==1)return reply(400,{error:"invalid_topic"});
  return reply(200,await get(topic as Topic));
});
