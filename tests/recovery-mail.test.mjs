import test from 'node:test';
import assert from 'node:assert/strict';
import {renderRecoveryMail} from '../supabase/functions/wow-cloud/modules/recovery-mail.mjs';

const languages={
 ar:['إدارة واو','تأكيد بريد الاسترداد','إعادة تعيين كلمة المرور','10 دقائق','لا تشارك'],
 en:['WOW Management','Verify your recovery email','Reset your password','10 minutes','Never share'],
 tr:['WOW Yönetim','Kurtarma e-postanızı doğrulayın','Şifrenizi sıfırlayın','10 dakika','paylaşmayın'],
 fr:['WOW Gestion','Confirmez votre adresse de récupération','Réinitialisez votre mot de passe','10 minutes','Ne communiquez'],
 ru:['WOW Управление','Подтвердите резервную почту','Сброс пароля','10 минут','Никому']
};
for(const [locale,[brand,verify,reset,expiry,warning]] of Object.entries(languages)){
 for(const purpose of ['verify','reset']){
  test('WOW Management email '+locale+' '+purpose+' keeps the code in a single LTR group',()=>{
   const code='031792',title=purpose==='verify'?verify:reset;
   const {subject,html,text}=renderRecoveryMail({locale,purpose,code});
   assert.equal(subject,title+' · '+brand);
   assert.doesNotMatch(subject,/[\d\r\n]/);
   for(const item of [brand,title,expiry,warning]){
    assert.ok(html.includes(item));assert.ok(text.includes(item));
   }
   assert.ok(html.includes('<html lang="'+locale+'" dir="'+(locale==='ar'?'rtl':'ltr')+'">'));
   assert.match(html,/<div dir="ltr"[^>]*><span class="digit"/);
   const boxes=[...html.matchAll(/<span class="digit"[^>]*>(\d)<\/span>/g)];
   assert.equal(boxes.length,6);assert.equal(boxes.map(match=>match[1]).join(''),code);
   assert.deepEqual(text.match(/\d{6}/g),[code]);
   assert.doesNotMatch(html,/<(?:script|iframe|form|a)\b|url\s*\(/i);
   assert.deepEqual(html.match(/https?:\/\/[^"]+/g),['https://markrobot.wowfurniture.com.tr/management/icon-192.png']);
   assert.ok(html.indexOf('<span class="digit"')>html.indexOf('<h1'));
   assert.doesNotMatch(html.slice(0,html.indexOf('<h1')),new RegExp(code));
   for(const color of ['#a3593d','#80442f','#faf8f6','#f8ebe4','#e6d4c9','#392a26','#6a5952']){
    assert.ok(html.includes(color));
   }
   assert.doesNotMatch(html,/grayscale|admin-icon/);
   assert.match(html,/bgcolor="#f8ebe4"[^>]*background-color:#f8ebe4;background-image:/);
   assert.ok(html.length<10000);
  });
 }
}
test('recovery mail normalizes regional languages and keeps unknown input out of headers and content',()=>{
 const render=locale=>renderRecoveryMail({locale,purpose:'verify',code:'000000'});
 assert.deepEqual(render('AR-SY'),render('ar'));
 assert.deepEqual(render('tr_TR'),render('tr'));
 for(const locale of [null,undefined,'constructor','<img>','__proto__','en\nBcc: address',{}]){
  assert.deepEqual(render(locale),render('en'));
 }
});
test('recovery mail rejects malformed codes and unsupported actions without echoing them',()=>{
 for(const code of ['','12345','1234567','123456\n','01234<','٠١٢٣٤٥','abcdef',123456,null,undefined,['123456']]){
  assert.throws(()=>renderRecoveryMail({code,purpose:'verify'}),{message:'INVALID_RECOVERY_CODE'});
 }
 for(const purpose of [null,undefined,'constructor','login','verify\r\nBcc: address']){
  assert.throws(()=>renderRecoveryMail({code:'123456',purpose}),{message:'INVALID_RECOVERY_PURPOSE'});
 }
});

test('sign-in details are isolated and visible only in the message body',()=>{
 for(const locale of Object.keys(languages)){
  for(const purpose of ['verify','reset']){
   const {subject,html,text}=renderRecoveryMail({locale,purpose,code:'031792',username:'مهندس.واو',loginIp:'2001:db8::8'});
   for(const target of [html,text]){
    assert.ok(target.includes(purpose==='verify'?'مه•••':'مهندس.واو'));
    if(purpose==='verify')assert.ok(!target.includes('مهندس.واو'));
    assert.equal(target.includes('2001:db8::8'),purpose==='reset');
    if(locale==='ar')assert.ok(target.includes('اسم الدخول')&&target.includes('عنوان IP لآخر دخول'));
   }
   assert.doesNotMatch(subject+html.slice(0,html.indexOf('<h1')),/مه|2001:db8/);
   if(purpose==='verify')continue;
   assert.match(html,/dir="ltr"[^>]*unicode-bidi:isolate[^>]*>2001:db8::8<\/strong>/);
   assert.match(text,/\u20682001:db8::8\u2069/);
  }
 }
});
test('only exact valid sign-in values appear in either format',()=>{
 const render=(username,loginIp)=>renderRecoveryMail({locale:'ar',purpose:'reset',code:'031792',username,loginIp});
 const absent=render();
 assert.equal(absent.text.split('غير متاح').length,3);
 for(const username of ['xy','name '.repeat(50),'foo\n','foo\u202e','<img src=x>','aaa"','a'.repeat(65),['name'],{}]){
  assert.deepEqual(render(username),absent);
 }
 for(const loginIp of ['192.0.2.1<script>','127.0.0.1, 192.0.2.8','999.0.0.1','192.0.2.8/32','fe80::2%eth0','2001:::8',[],{}]){
  assert.deepEqual(render(undefined,loginIp),absent);
 }
 const {html,text}=render('Wow.1_É-test@demo','192.0.2.8');
 for(const target of [html,text])assert.ok(target.includes('192.0.2.8')&&target.includes('Wow.1_É-test@demo'));
});
