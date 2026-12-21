import {isIP} from 'node:net';

// The only external asset is the public app icon, without recipient identifiers.
// Variable text is restricted to the account username alphabet, IP literals and six digits.
const copy={
 ar:{
  login:'اسم الدخول',ip:'عنوان IP لآخر دخول',none:'غير متاح',
  brand:'إدارة واو',security:'أمان الحساب',
  verify:['تأكيد بريد الاسترداد','أدخل الرمز في التطبيق لتأكيد بريدك واسترداد حسابك عند الحاجة.'],
  reset:['إعادة تعيين كلمة المرور','أدخل الرمز في التطبيق لاختيار كلمة مرور جديدة.'],
  expires:'الرمز صالح لمدة 10 دقائق.',keep:'لا تشارك الرمز مع أي شخص، حتى فريق الدعم.',
  ignore:'إذا لم تطلب الرمز، تجاهل هذه الرسالة.'
 },
 en:{
  login:'Username',ip:'Last sign-in IP address',none:'Unavailable',
  brand:'WOW Management',security:'Account security',
  verify:['Verify your recovery email','Enter this code in the app to confirm this email address for account recovery.'],
  reset:['Reset your password','Enter this code in the app to choose a new password for your account.'],
  expires:'This code expires in 10 minutes.',keep:'Never share this code with anyone, including support.',
  ignore:'If you didn’t request this code, ignore this email.'
 },
 tr:{
  login:'Kullanıcı adı',ip:'Son giriş IP adresi',none:'Mevcut değil',
  brand:'WOW Yönetim',security:'Hesap güvenliği',
  verify:['Kurtarma e-postanızı doğrulayın','Bu e-posta adresini hesap kurtarma için doğrulamak üzere kodu uygulamaya girin.'],
  reset:['Şifrenizi sıfırlayın','Hesabınız için yeni bir şifre belirlemek üzere kodu uygulamaya girin.'],
  expires:'Kod 10 dakika geçerlidir.',keep:'Kodu destek ekibi dâhil kimseyle paylaşmayın.',
  ignore:'Bu kodu siz istemediyseniz bu e-postayı dikkate almayın.'
 },
 fr:{
  login:'Identifiant',ip:'Adresse IP de la dernière connexion',none:'Indisponible',
  brand:'WOW Gestion',security:'Sécurité du compte',
  verify:['Confirmez votre adresse de récupération','Saisissez ce code dans l’application pour confirmer votre adresse de récupération.'],
  reset:['Réinitialisez votre mot de passe','Saisissez ce code dans l’application pour choisir un nouveau mot de passe.'],
  expires:'Ce code est valable 10 minutes.',keep:'Ne communiquez ce code à personne, même à l’assistance.',
  ignore:'Si vous n’avez pas demandé ce code, ignorez cet e-mail.'
 },
 ru:{
  login:'Имя пользователя',ip:'IP-адрес последнего входа',none:'Нет данных',
  brand:'WOW Управление',security:'Безопасность аккаунта',
  verify:['Подтвердите резервную почту','Введите код в приложении, чтобы подтвердить адрес для восстановления доступа.'],
  reset:['Сброс пароля','Введите код в приложении, чтобы задать новый пароль для своего аккаунта.'],
  expires:'Код действует 10 минут.',keep:'Никому не сообщайте код, даже сотрудникам поддержки.',
  ignore:'Если вы не запрашивали код, проигнорируйте это письмо.'
 }
};

// Match the server’s username alphabet exactly. Never interpolate an arbitrary request value.
function accountInfo(username,loginIp,purpose,words){
 const valid=typeof username==='string'&&/^[\p{L}\p{N}._@-]{3,64}$/u.test(username);
 const login=valid?(purpose==='verify'?Array.from(username).slice(0,2).join('')+'•••':username):words.none;
 const ip=purpose==='reset'&&typeof loginIp==='string'&&/^[0-9A-Fa-f:.]{2,45}$/.test(loginIp)&&isIP(loginIp)?loginIp:words.none;
 return [[words.login,login,'auto'],[words.ip,ip,ip===words.none?'auto':'ltr']];
}

export function renderRecoveryMail({purpose,code,locale,username,loginIp}={}){
 if(purpose!=='verify'&&purpose!=='reset')throw new TypeError('INVALID_RECOVERY_PURPOSE');
 if(typeof code!=='string'||!/^\d{6}$/.test(code))throw new TypeError('INVALID_RECOVERY_CODE');
 const language=typeof locale==='string'?locale.toLowerCase().split(/[-_]/,1)[0]:'';
 const lang=Object.hasOwn (copy,language)?language:'en',dir=lang==='ar'?'rtl':'ltr';
 const words=copy[lang],[title,instructions]=words[purpose];
 const help={ar:'اضغط مطوّلًا على الرمز لنسخه',en:'Press and hold the code to copy',tr:'Kopyalamak için koda basılı tut',fr:'Appui long sur le code pour le copier',ru:'Удерживайте код, чтобы скопировать'}[lang];
 const subject=title+' · '+words.brand;
 const info=accountInfo(username,loginIp,purpose,words);
 const lines=info.map(([label,value])=>label+' · \u2068'+value+'\u2069').join('\n');
 const text=[words.brand+' · '+words.security,title,instructions,code,words.expires,lines,words.keep,words.ignore].join('\n\n');
 // Keep the digits adjacent in the DOM for copying, and in one LTR run in plain text.
 const boxes=Array.from(code,digit=>`<span class="digit" style="display:inline-block;vertical-align:middle;box-sizing:border-box;width:14%;max-width:52px;margin:0 1%;border:1px solid #e6d4c9;border-radius:13px;background-color:#fdfbf9;background-image:linear-gradient(160deg,#ffffff,#faf8f6);box-shadow:inset 0 1px 0 #fff,0 3px 6px rgba(128,68,47,.07);text-align:center;font-family:Consolas,'Courier New',monospace;font-size:32px;font-weight:bold;line-height:58px;color:#80442f;">${digit}</span>`).join('');
 const details=info.map(([label,value,direction])=>`<p class="description" style="margin:3px 0;color:#6a5952;font-size:14px;line-height:23px;">${label} &nbsp;·&nbsp; <strong class="notice" dir="${direction}" style="display:inline-block;max-width:100%;unicode-bidi:isolate;vertical-align:top;overflow-wrap:anywhere;word-break:break-all;color:#392a26;">${value}</strong></p>`).join('');
 const html=`<!doctype html>
<html lang="${lang}" dir="${dir}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="color-scheme" content="light dark">
<title>${subject}</title>
<style>
 @media only screen and (max-width:520px){
  .outer{padding:16px 8px!important}
  .inset{padding-left:18px!important;padding-right:18px!important}
  .brand{font-size:22px!important;line-height:28px!important}
  .title{font-size:24px!important;line-height:33px!important}
  .digit{font-size:26px!important;line-height:46px!important;border-radius:8px!important}
 }
 @media (prefers-color-scheme:dark){
  .canvas{background-color:#1d1b1c!important}
  .paper,.mast,.digit,.canvas{background-image:none!important;box-shadow:none!important}
  .mast,.details{background-color:#40302a!important;border-color:#645048!important}
  .paper{background-color:#221f20!important;border-color:#645048!important}
  .title,.notice,.brand{color:#fff7f1!important}
  .description{color:#d8c9c0!important}
  .digit{background-color:#40302a!important;border-color:#645048!important}
  .digit,.expiry,.security{color:#f2bda3!important}
 }
</style>
</head>
<body class="canvas" style="margin:0;padding:0;background-color:#faf8f6;color:#392a26;font-family:Tahoma,Arial,Helvetica,sans-serif;-webkit-text-size-adjust:100%;">
<div style="display:none;max-height:0;overflow:hidden;opacity:0;mso-hide:all;">${words.expires} ${words.keep}</div>
<table role="presentation" class="canvas" width="100%" cellspacing="0" cellpadding="0" border="0" bgcolor="#faf8f6" style="background-color:#faf8f6;background-image:radial-gradient(ellipse at 80% 15%,#f8ebe4,rgba(248,235,228,0) 55%),radial-gradient(ellipse at 10% 100%,#f8ebe4,rgba(248,235,228,0) 55%);"><tr>
<td class="outer" align="center" style="padding:40px 12px;">
<!--[if mso]><table role="presentation" width="552" cellspacing="0" cellpadding="0" border="0"><tr><td><![endif]-->
<table role="presentation" class="paper" width="100%" cellspacing="0" cellpadding="0" border="0" bgcolor="#ffffff" style="max-width:552px;background-color:#ffffff;border:1px solid #e6d4c9;border-radius:24px;background-image:linear-gradient(140deg,rgba(248,235,228,.3),rgba(255,255,255,0) 60%);box-shadow:0 12px 42px rgba(128,68,47,.09);border-collapse:separate;">
<tr><td class="mast inset" align="center" bgcolor="#f8ebe4" style="padding:23px 22px;background-color:#f8ebe4;background-image:radial-gradient(circle at 4% 120%,rgba(255,255,255,.48) 0 48px,rgba(255,255,255,.88) 49px,transparent 50px 67px,rgba(255,255,255,.9) 68px,transparent 69px),radial-gradient(circle at 97% -26%,rgba(255,255,255,.4) 0 60px,rgba(255,255,255,.9) 61px,transparent 62px 77px,rgba(255,255,255,.9) 78px,transparent 79px),linear-gradient(115deg,#e6d4c9,#fdfbf9 47%,#f8ebe4 72%,#e6d4c9);border-radius:23px 23px 0 0;border-bottom:1px solid #e6d4c9;box-shadow:inset 0 1px 0 #fff;">
<table role="presentation" dir="${dir}" cellspacing="0" cellpadding="0" border="0"><tr>
<td width="72" valign="middle"><img src="https://markrobot.wowfurniture.com.tr/management/icon-192.png" width="72" height="72" alt="" style="display:block;border:0;"></td>
<td class="brand" valign="middle" align="${dir==='rtl'?'right':'left'}" style="padding:0 10px;font-family:Tahoma,Arial,Helvetica,sans-serif;font-size:25px;line-height:33px;font-weight:bold;color:#80442f;">${words.brand}<br>
<span class="security" style="font-size:14px;line-height:22px;font-weight:normal;color:#a3593d;"><span aria-hidden="true">🛡️</span> ${words.security}</span></td>
</tr></table>
</td></tr>
<tr><td class="inset" align="center" dir="${dir}" style="padding:30px 36px 22px;font-family:Tahoma,Arial,Helvetica,sans-serif;overflow-wrap:anywhere;">
<h1 class="title" style="margin:0 0 12px;font-size:29px;line-height:39px;color:#392a26;">${title}</h1>
<p class="description" style="margin:0 0 23px;color:#6a5952;font-size:17px;line-height:28px;">${instructions}</p>
<table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0"><tr>
<td dir="${dir}" align="center" style="padding:0 0 4px;">
<div dir="ltr" style="direction:ltr;unicode-bidi:isolate;-webkit-user-select:all;user-select:all;white-space:nowrap;text-align:center;">${boxes}</div>
<p class="expiry" style="margin:12px 0 0;color:#a3593d;font-size:15px;line-height:24px;"><span aria-hidden="true">⏱️</span> ${words.expires}</p>
<p class="description" style="margin:5px 0 0;font-size:13px;color:#6a5952;"><span aria-hidden="true">📋</span> ${help}</p>
</td></tr></table>
<div class="details" style="margin:14px 0;padding:7px 8px;background-color:#faf8f6;border-radius:14px;">${details}</div>
<p class="notice" style="margin:14px 0 5px;color:#392a26;font-size:15px;line-height:24px;font-weight:bold;"><span aria-hidden="true">🔒</span> ${words.keep}</p>
<p class="description" style="margin:0;color:#6a5952;font-size:15px;line-height:24px;">${words.ignore}</p>
</td></tr>
<tr><td dir="ltr" align="center" class="paper description" style="padding:16px 12px;border-top:1px solid #e6d4c9;border-radius:0 0 23px 23px;color:#80442f;font-family:Arial,Helvetica,sans-serif;font-size:12px;letter-spacing:1.5px;text-transform:uppercase;line-height:22px;"><strong>WOW</strong> Management</td></tr>
</table><!--[if mso]></td></tr></table><![endif]-->
</td></tr></table>
</body></html>`;
 return {subject,html,text};
}
