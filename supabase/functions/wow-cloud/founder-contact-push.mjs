import {normalizeLanguage,pushError} from './push-security.mjs';
import {formatPushPayload} from './push-events.mjs';

const uuid=/^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/;
const labels={
  ar:['رسالة خاصة جديدة','مكالمة صوتية خاصة','مكالمة فيديو خاصة','انتهى الرنين'],
  en:['New private message','Private voice call','Private video call','Ringing stopped'],
  tr:['Yeni özel mesaj','Özel sesli arama','Özel görüntülü arama','Zil durdu'],
  fr:['Nouveau message privé','Appel vocal privé','Appel vidéo privé','Sonnerie terminée'],
  ru:['Новое личное сообщение','Личный аудиозвонок','Личный видеозвонок','Звонок завершён']
};
export const isFounderNotice=kind=>['founder.message','founder.call','founder.cancel'].includes(kind);

// No company, sender, device details, text or signaling on this path. Admin
// and Management resolve current permissions and fetch the content on open.
export function formatDelivery(event,recipient){
  if(!isFounderNotice(event.kind))return formatPushPayload(event,recipient);
  const {kind,id:eventId,details:d}=event,language=normalizeLanguage(recipient.language);
  const management=d?.destination==='management',message=kind==='founder.message';
  const expiry=Math.min(Date.parse(recipient.validUntil),Date.parse(d?.expiresAt));
  if(!uuid.test(eventId)||!uuid.test(d?.contactId)||!uuid.test(d?.workspaceId)||
     !Number.isFinite(expiry)||(!message&&!['audio','video'].includes(d.mediaKind))||
     (management?(!uuid.test(recipient.bindingId)||recipient.workspaceId!==d.workspaceId):
       (d.destination!=='platform'||!recipient.deviceId?.startsWith('admin-approval-'))))
    throw pushError('INVALID_NOTICE');
  const params={contactId:d.contactId,...(message?{}:{mediaKind:d.mediaKind})};
  const index=message?0:kind==='founder.cancel'?3:d.mediaKind==='audio'?1:2;
  const response={eventId,kind,language,validUntil:new Date(expiry).toISOString(),route:'founder-contact',params};
  if(!management)return {...response,params:{...params,workspaceId:d.workspaceId}};
  return {...response,bindingId:recipient.bindingId,title:'WOW',body:labels[language][index]};
}
