import {failure} from '../core.mjs';

const validKey=id=>/^[a-f0-9-]{36}$/.test(id)||(/^[1-9]\d{0,18}$/.test(id)&&BigInt(id)<=9223372036854775807n);
const HASH=/^[a-f0-9]{64}$/;
async function fingerprint(value){
  const digest=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(JSON.stringify(value)));
  return Array.from(new Uint8Array(digest),x=>x.toString(16).padStart(2,'0')).join('');
}
// Accounting rows can repeat and a number and a string are different product IDs.
// Compare ordered groups after SQL authorization, without transmitting private keys.
// Older clients and small responses retain the original full-page contract.
export async function projectPage(result,body){
  if(body?._pageBlocks!==1||!Array.isArray(result?.items)||result.items.length>100)return result;
  const {items,...meta}=result,known=body._known,width=8;
  if(JSON.stringify(result).length<512+Math.ceil(items.length/width)*75)return result;
  if(known!=null&&(!known||typeof known!=='object'||Array.isArray(known)||known.width!==width||
    !known.rows||typeof known.rows!=='object'||Array.isArray(known.rows)||
    ![known.meta,known.revision].every(v=>typeof v==='string'&&HASH.test(v))||
    Object.entries(known.rows).some(([i,h])=>!/^([0-9]|1[0-2])$/.test(i)||typeof h!=='string'||!HASH.test(h))))
    throw failure('INVALID_DELTA',422);
  const blocks=[];
  for(let i=0;i<items.length;i+=width)blocks.push(items.slice(i,i+width));
  const [header,...hashes]=await Promise.all([meta,...blocks].map(fingerprint));
  const revision=await fingerprint([width,header,hashes]);
  if(known?.revision===revision)return {_delta:{field:'items',base:revision,unchanged:true}};
  const rows=Object.fromEntries(hashes.entries()),state={width,rows,meta:header,revision};
  const full={...result,_deltaState:state};
  if(!known)return full;
  const changed={};
  for(const [i,part] of blocks.entries())if(known.rows[i]!==hashes[i])changed[i]=part;
  const delta={_delta:{field:'items',base:known.revision,count:items.length,changed,
    ...(header!==known.meta?{meta}:{})},_deltaState:state};
  return JSON.stringify(delta).length<JSON.stringify(full).length?delta:full;
}
// The SQL projection already enforced all account/row/expiry checks. Compare this
// fresh page with the caller's private previous snapshot. Unknown hashes can
// only change how much of its own authorized page the caller receives.
export async function projectDelta(result,field,known){
  const { [field]:rows,...meta }=result,order=rows.map(row=>String(row.id));
  const hashes=Object.fromEntries(await Promise.all(rows.map(async row=>[String(row.id),await fingerprint(row)])));
  const [metaHash,orderHash]=await Promise.all([fingerprint(meta),fingerprint(order)]);
  const revision=await fingerprint([hashes,metaHash,orderHash]);
  const state={rows:hashes,meta:metaHash,order:orderHash,revision};
  if(known==null)return {...result,_deltaState:state};
  if(typeof known!=='object'||Array.isArray(known)||!known.rows||Array.isArray(known.rows)||typeof known.rows!=='object'||
     Object.keys(known).length!==4||![known.revision,known.meta,known.order].every(x=>typeof x==='string'&&HASH.test(x)))throw failure('INVALID_DELTA',422);
  const previous=Object.entries(known.rows);
  if(previous.length>500||previous.some(([id,hash])=>!validKey(id)||typeof hash!=='string'||!HASH.test(hash)))throw failure('INVALID_DELTA',422);
  if(revision===known.revision)return {_delta:{field,base:known.revision,unchanged:true}};
  const upsert=rows.filter(row=>known.rows[row.id]!==hashes[row.id]),removed=Object.keys(known.rows).filter(key=>!(key in hashes));
  return {_delta:{field,base:known.revision,upsert,removed,...(orderHash!==known.order?{order}:{}),...(metaHash!==known.meta?{meta}:{})},
    _deltaState:state};
}
