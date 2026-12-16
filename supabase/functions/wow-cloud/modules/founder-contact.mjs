import {failure} from '../core.mjs';

const id=/^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i;
const actions={
  'message.list':['before'], 'message.send':['requestId','text'],
  'call.ice':[], 'call.start':['requestId','kind','offer'], 'call.inbox':[],
  'call.status':['callId'], 'call.heartbeat':['callId'], 'call.accept':['callId','answer'],
  'call.reject':['callId'], 'call.hangup':['callId']
};
function check(ok){if(!ok)throw failure('INVALID_INPUT',422);}

// One gathered offer and one gathered answer. Never accept a data channel,
// out-of-band candidate streams or a client-selected peer.
function description(sdp,kind){
  check(typeof sdp==='string'&&sdp.length<=65536&&/^[\x20-\x7e\r\n]+$/.test(sdp));
  const lines=sdp.split(/\r?\n/);
  if(lines.at(-1)==='')lines.pop();
  check(lines[0]==='v=0'&&lines.every(line=>/^[a-z]=[ -~]+$/.test(line)));
  const media=lines.filter(line=>line.startsWith('m='));
  check(media.length>=1&&media.length<=2&&media.every(line=>/^m=(audio|video) [1-9]\d* UDP\/TLS\/RTP\/SAVPF \d/.test(line)));
  check(media.filter(line=>line.startsWith('m=audio ')).length===1);
  if(kind)check(media.length===(kind==='audio'?1:2));
  for(const field of ['ice-ufrag:','ice-pwd:','fingerprint:sha-','candidate:'])
    check(lines.some(line=>line.startsWith('a='+field)&&line.length>field.length+2));
  return sdp;
}

export function createFounderContactActions({founderContactRpc}){
  const handlers={};
  for(const prefix of ['founder.','platform.founder.']){
    for(const [operation,fields] of Object.entries(actions)){
      const action=prefix+operation;
      const keys=prefix==='platform.founder.'&&['message.list','message.send','call.ice','call.start'].includes(operation)
        ? [...fields,'workspaceId'] : fields;
      handlers[action]=async({actor,body})=>{
        check(body&&Object.keys(body).every(k=>keys.includes(k)||k==='action'&&body.action===action));
        const data={};
        for(const key of keys){
          const value=body[key];
          if(key==='before'&&value==null)continue;
          if(key==='text'){
            check(typeof value==='string'&&value.length<=6000&&!/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/.test(value));
            data.text=value.trim();
            check(data.text&&[...data.text].length<=3000);
          }else if(key==='kind'){
            check(value==='audio'||value==='video');
            data.kind=value;
          }else if(key==='offer'||key==='answer'){
            data[key]=description(value,data.kind);
          }else{
            check(typeof value==='string'&&id.test(value));
            data[key]=value;
          }
        }
        return founderContactRpc(actor,action,data);
      };
    }
  }
  return handlers;
}
