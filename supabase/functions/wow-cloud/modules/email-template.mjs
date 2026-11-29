// This version is part of the immutable correspondence payload sent under a Resend idempotency key.
const languages={
 ar:{message:'مراسلات العملاء',subject:'رسالة من WOW Furniture',statement:'كشف الحساب',attachment:'كشف حسابك مرفق مع هذه الرسالة بصيغة PDF. يمكنك فتح المرفق أو حفظه للرجوع إليه لاحقًا.',file:'المرفق',reply:'مراسلة WOW Furniture',open:'فتح Mark Robot',help:'للاستفسار، يمكنك الردّ مباشرة على هذه الرسالة.'},
 en:{message:'Customer correspondence',subject:'A message from WOW Furniture',statement:'Account Statement',attachment:'Your account statement is attached as a PDF. Open the attachment to review it or save a copy for your records.',file:'Attachment',reply:'Email WOW Furniture',open:'Open Mark Robot',help:'For help, reply directly to this email.'},
 tr:{message:'Müşteri yazışmaları',subject:'WOW Furniture’dan bir mesaj',statement:'Hesap Ekstresi',attachment:'Hesap ekstrenizi PDF olarak ekte bulabilirsiniz. İncelemek için eki açabilir veya bir kopyasını saklayabilirsiniz.',file:'Ek',reply:'WOW Furniture’a yazın',open:'Mark Robot’u aç',help:'Sorularınız için bu e-postayı doğrudan yanıtlayabilirsiniz.'},
 fr:{message:'Correspondance client',subject:'Un message de WOW Furniture',statement:'Relevé de compte',attachment:'Votre relevé de compte est joint au format PDF. Ouvrez la pièce jointe pour le consulter ou en conserver une copie.',file:'Pièce jointe',reply:'Écrire à WOW Furniture',open:'Ouvrir Mark Robot',help:'Pour toute question, répondez directement à cet e-mail.'},
 ru:{message:'Переписка с клиентами',subject:'Сообщение от WOW Furniture',statement:'Выписка по счёту',attachment:'К письму приложена выписка по вашему счёту в формате PDF. Откройте вложение, чтобы просмотреть или сохранить документ.',file:'Вложение',reply:'Написать в WOW Furniture',open:'Открыть Mark Robot',help:'Если у вас есть вопросы, ответьте на это письмо.'}
};
const escaped=value=>String(value).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
// The statement composer freezes its localized report title in the consented job.
export function statementLanguage(title){
 return Object.keys(languages).find(code=>languages[code].statement===title)||'en';
}
const currentCopy={
 ar:{subject:'رسالة من مارك ربوت',reply:'مراسلة مارك ربوت'},en:{subject:'A message from Mark Robot',reply:'Email Mark Robot'},
 tr:{subject:'Mark Robot’tan bir mesaj',reply:'Mark Robot’a yazın'},fr:{subject:'Un message de Mark Robot',reply:'Écrire à Mark Robot'},
 ru:{subject:'Сообщение от Mark Robot',reply:'Написать в Mark Robot'}
};
export const mailFormat='mark-mail-v2';
export const renderEmailV1=options=>renderEmail(options,false);
export const renderEmailV2=options=>renderEmail(options,true);
function renderEmail({language,subject,text='',statement=false},current){
 const lang=Object.hasOwn(languages,language)?language:'en',copy=current?{...languages[lang],...currentCopy[lang]}:languages[lang];
 const rtl=lang==='ar',dir=rtl?'rtl':'ltr',align=rtl?'right':'left';
 const title=escaped(subject||copy.subject);
 const body=statement?copy.attachment:escaped(text).replace(/\r\n?|\n/g,'<br>');
 const link=statement?'https://markrobot.wowfurniture.com.tr/':'mailto:info@wowfurniture.com.tr';
 const file=statement?`<p style="margin:0 0 24px;padding:14px 16px;border:1px solid #cbdcdb;border-radius:8px;color:#254846;font-size:14px;line-height:22px;">${copy.file} &nbsp;·&nbsp; <span dir="ltr" style="display:inline-block;font-weight:bold;">statement.pdf</span></p>`:'';
 return `<!doctype html>
<html lang="${lang}" dir="${dir}">
<head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><meta name="color-scheme" content="light"><title>${title}</title>
<style>@media only screen and (max-width:600px){.outer{padding:18px 8px!important}.inset{padding-left:23px!important;padding-right:23px!important}.headline{font-size:28px!important;line-height:38px!important}}</style></head>
<body style="margin:0;padding:0;background-color:#edf2f2;color:#192f39;font-family:Arial,Tahoma,Helvetica,sans-serif;-webkit-text-size-adjust:100%;">
<table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" bgcolor="#edf2f2"><tr><td class="outer" align="center" style="padding:42px 12px;">
<!--[if mso]><table role="presentation" width="600" cellspacing="0" cellpadding="0" border="0"><tr><td><![endif]-->
<table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" bgcolor="#ffffff" style="max-width:600px;background-color:#ffffff;border:1px solid #d4dfdf;border-radius:12px;border-collapse:separate;">
<tr><td bgcolor="#16313e" class="inset" align="${align}" style="padding:25px 34px;background-color:#16313e;border-radius:11px 11px 0 0;border-bottom:4px solid #31968e;color:#ffffff;">
<span dir="ltr" style="display:inline-block;white-space:nowrap;"><span style="display:inline-block;color:#ffffff;font-family:Georgia,'Times New Roman',serif;font-size:34px;line-height:38px;font-weight:bold;">${current?'Mark':'WOW'}</span>
<span dir="ltr" style="display:inline-block;color:#cce4df;font-family:Arial,sans-serif;font-size:12px;line-height:20px;font-weight:bold;letter-spacing:1.6px;">${current?'Robot':'FURNITURE'}</span></span>
</td></tr>
<tr><td class="inset" dir="${dir}" align="${align}" style="padding:31px 34px 28px;font-family:Arial,Tahoma,Helvetica,sans-serif;">
<p style="margin:0 0 8px;color:#306860;font-size:13px;line-height:22px;font-weight:bold;">${statement?copy.file+' · PDF':copy.message}</p>
<h1 class="headline" style="margin:0 0 22px;color:#16313e;font-size:32px;line-height:43px;font-weight:bold;word-break:break-word;overflow-wrap:anywhere;">${title}</h1>
<p style="margin:0 0 25px;color:#29414a;font-size:16px;line-height:28px;overflow-wrap:anywhere;word-break:break-word;">${body}</p>
${file}<table role="presentation" cellspacing="0" cellpadding="0" border="0"><tr><td align="center" bgcolor="#12685f" style="background-color:#12685f;border-radius:7px;mso-padding-alt:12px 22px;">
<a href="${link}" style="display:inline-block;padding:12px 22px;font-size:15px;line-height:22px;color:#ffffff;background-color:#12685f;border-radius:7px;text-decoration:none;font-weight:bold;mso-padding-alt:0;">${statement?copy.open:copy.reply}</a></td></tr></table>
</td></tr>
<tr><td class="inset" dir="${dir}" align="${align}" bgcolor="#f5f8f7" style="padding:18px 34px 20px;border-top:1px solid #d4dfdf;border-radius:0 0 11px 11px;color:#475e65;font-size:13px;line-height:21px;">${copy.help}</td></tr>
</table><!--[if mso]></td></tr></table><![endif]--></td></tr></table></body></html>`;
}
