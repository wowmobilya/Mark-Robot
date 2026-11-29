import {context,demand,integer,short,uuid} from './files.mjs';

function sourceId(value){
  demand(typeof value==='string'&&value.length>0&&value.length<=180&&!/[\u0000-\u001f]/.test(value));
  return value;
}

export function normalizeProductionRef(value){
  demand(value&&typeof value==='object'&&!Array.isArray(value)&&Object.keys(value).every(k=>['invoiceId','ticketId','lineId'].includes(k)));
  const invoiceId=Number.isSafeInteger(value.invoiceId)?value.invoiceId:sourceId(value.invoiceId);
  return {invoiceId,ticketId:sourceId(value.ticketId),...(Object.hasOwn(value,'lineId')?{lineId:sourceId(value.lineId)}:{})};
}

export function createProductionActions({moduleRpc}){
  const action=(name,fields)=>({actor,body})=>moduleRpc('wow_chat_service',name,{
    ...fields(body),roomId:uuid(body.roomId),...context(actor)
  });
  return {
    'chat.production.orders':action('production.orders',b=>({query:short(b.query??'',100,true),offset:integer(b.offset??0,0,100000)})),
    'chat.production.order':action('production.order',b=>({ref:normalizeProductionRef(b.ref)}))
  };
}
