import {failure} from '../core.mjs';

const uuid=/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i;
const fields={
  'location.mine':[],
  'location.share':['generation','requestId','latitude','longitude','accuracy','sampledAt','address'],
  'location.revoke':['generation'],
  'location.list':['offset'],
  'platform.locations.list':['workspaceId','offset']
};
const addressLimits={country:120,region:120,city:120,district:120,street:200,postalCode:32,details:300};
function validAddress(address){
  return address!==null&&typeof address==='object'&&!Array.isArray(address)&&Object.entries(address).every(([key,value])=>
    Object.hasOwn(addressLimits,key)&&typeof value==='string'&&value.length<=addressLimits[key]*2&&Array.from(value).length<=addressLimits[key]&&
    !/[\u0000-\u001f\u007f-\u009f\u202a-\u202e\u2066-\u2069\ud800-\udfff]/u.test(value));
}
function numberBetween(value,min,max){return typeof value==='number'&&Number.isFinite(value)&&value>=min&&value<=max;}

export function createLocationActions({locationRpc}){
  return Object.fromEntries(Object.entries(fields).map(([action,allowed])=>[action,({body,actor})=>{
    const invalid=()=>{throw failure('INVALID_REQUEST',422);};
    if(Object.keys(body).some(key=>key!=='action'&&!allowed.includes(key)))invalid();
    if(action==='location.share'||action==='location.revoke'){
      if(!Number.isSafeInteger(body.generation)||body.generation<0)invalid();
    }
    if(action==='location.share'){
      if('address' in body&&!validAddress(body.address))invalid();
      if(typeof body.requestId!=='string'||!uuid.test(body.requestId)||!numberBetween(body.latitude,-90,90)||
        !numberBetween(body.longitude,-180,180)||!numberBetween(body.accuracy,0,40100000)||
        typeof body.sampledAt!=='string'||!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/.test(body.sampledAt)||
        !Number.isFinite(Date.parse(body.sampledAt))||new Date(body.sampledAt).toISOString()!==body.sampledAt)invalid();
    }
    if(action==='platform.locations.list'&&(typeof body.workspaceId!=='string'||!uuid.test(body.workspaceId)))invalid();
    if('offset' in body&&(!Number.isSafeInteger(body.offset)||body.offset<0||body.offset>2147483600))invalid();
    const data=Object.fromEntries(allowed.filter(key=>Object.hasOwn(body,key)).map(key=>[key,body[key]]));
    return locationRpc(actor,action,data);
  }]));
}
