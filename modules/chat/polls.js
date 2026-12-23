(function(root){
  'use strict';
  const words={
    ar:['استطلاع','السؤال','نعم','لا','إرسال الاستطلاع','الأصوات','اتصل بالإنترنت للتصويت.','تعذّر حفظ التصويت. حاول مجدداً.','تغيّر تصويتك. أعد فتح الاستطلاع لتحديثه.','تعذّر إرسال الاستطلاع. يمكنك المحاولة مجدداً.'],
    en:['Poll','Question','Yes','No','Send poll','Votes','Connect to vote.','Could not save your vote. Try again.','Your vote changed. Refresh the poll to see it.','Could not send the poll. You can try again.'],
    tr:['Anket','Soru','Evet','Hayır','Anketi gönder','Oylar','Oy vermek için internete bağlanın.','Oy kaydedilemedi. Tekrar deneyin.','Oyunuz değişti. Anketi yenileyin.','Anket gönderilemedi. Tekrar deneyin.'],
    fr:['Sondage','Question','Oui','Non','Envoyer le sondage','Votes','Connectez-vous pour voter.','Vote non enregistré. Réessayez.','Votre vote a changé. Actualisez le sondage.','Envoi du sondage impossible. Réessayez.'],
    ru:['Опрос','Вопрос','Да','Нет','Отправить опрос','Голоса','Для голосования нужен интернет.','Не удалось сохранить голос. Повторите попытку.','Ваш голос изменился. Обновите опрос.','Не удалось отправить опрос. Повторите попытку.']
  };
  const copy=lang=>words[lang]||words.en;
  function element(tag,cls,text){
    const node=root.document.createElement(tag);if(cls)node.className=cls;
    if(text!==undefined)node.textContent=text;return node;
  }
  function compose({lang,roomId,request,isCurrent,onSent,dialog}){
    const t=copy(lang),{d,body}=dialog(t[0]),form=element('form','wf-poll-compose');
    const label=element('label',null,t[1]),input=element('input');input.maxLength=240;input.required=true;input.autocomplete='off';input.dir='auto';
    label.append(input);const choices=element('div','wf-poll-choices');choices.append(element('span',null,t[2]),element('span',null,t[3]));
    const status=element('p','wf-poll-feedback'),send=element('button','wf-collab-primary',t[4]);
    status.setAttribute('role','status');send.type='submit';form.append(label,choices,status,send);body.append(form);
    let pending=false,lastQuestion='',requestId='';
    form.onsubmit=async event=>{
      event.preventDefault();const text=input.value.trim();
      if(!text||pending||!d.open||!isCurrent())return;
      if(text!==lastQuestion){lastQuestion=text;requestId=root.crypto.randomUUID();}
      pending=true;input.disabled=send.disabled=true;status.textContent='';
      try{
        const receipt=await request({roomId,text,poll:true,requestId});
        if(d.open)d.close();
        if(isCurrent())await onSent(receipt,requestId,text);
      }catch(_){if(d.open)status.textContent=t[9];}
      finally{pending=false;input.disabled=send.disabled=false;}
    };
    if(!root.WFChat?.needsFieldTap?.())input.focus();
    else form.addEventListener('invalid',event=>{
      event.preventDefault();input.setAttribute('aria-invalid','true');status.textContent=input.validationMessage;
      input.oninput=()=>{input.removeAttribute('aria-invalid');status.textContent='';input.oninput=null;};
    },true);
  }
  function percentage(result,choice){
    const total=result.yes+result.no,yes=total?Math.round(100*result.yes/total):0;
    return choice==='yes'?yes:total?100-yes:0;
  }
  function card({message,previous,lang,canVote,online,vote,refresh}){
    const t=copy(lang),card=element('section','wf-chat-poll'),title=element('strong','wf-poll-question',message.text);
    title.dir='auto';card.setAttribute('aria-label',t[0]);card.append(title);
    const count=element('small','wf-poll-total'),status=element('p','wf-poll-feedback');
    status.setAttribute('role','status');count.setAttribute('aria-live','polite');
    const format=new Intl.NumberFormat(lang,{numberingSystem:'latn'}),percent=new Intl.NumberFormat(lang,{numberingSystem:'latn',style:'percent',maximumFractionDigits:0});
    let result=message.poll,pending=false;
    const rows=['yes','no'].map((choice,i)=>{
      const button=element('button','wf-poll-option');button.type='button';
      const name=element('span','wf-poll-answer',t[i+2]),number=element('span','wf-poll-percentage');
      const track=element('span','wf-poll-track'),fill=element('span','wf-poll-fill');track.setAttribute('aria-hidden','true');track.append(fill);
      button.append(name,number,track);card.append(button);
      button.onclick=async()=>{
        if(pending||!canVote||!online||choice===result.mine)return;
        pending=true;status.textContent='';paint();
        try{
          const reply=await vote({roomId:message.roomId,messageId:message.id,choice,revision:result.revision});
          if(!reply?.poll)throw Error('INVALID_RESPONSE');
          result=reply.poll;
          Promise.resolve(refresh?.()).catch(()=>{});
        }catch(error){
          const conflict=error?.code==='CONFLICT';status.textContent=conflict?t[8]:error?.code==='NETWORK'?t[6]:t[7];
          if(conflict)Promise.resolve(refresh?.()).catch(()=>{});
        }finally{pending=false;paint();}
      };
      return {button,number,fill,choice,value:previous?percentage(previous,choice):null};
    });
    function paint(){
      const total=result.yes+result.no;
      const reduced=document.documentElement.dataset.wfMotion==='reduced'||root.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
      for(const row of rows){
        const {button,number,fill,choice}=row;
        const value=percentage(result,choice),from=row.value;
        number.textContent=percent.format(value/100);
        const target='scaleX('+(value/100)+')';
        fill.style.transform=target;
        if(reduced||from!==value){
          row.animation?.cancel();
          row.animation=null;
          if(!reduced&&from!==null)row.animation=fill.animate?.([{transform:'scaleX('+(from/100)+')'},{transform:target}],{duration:280,easing:'ease-out'});
        }
        row.value=value;
        button.setAttribute('aria-pressed',String(result.mine===choice));button.disabled=!canVote||!online||pending;
      }
      count.textContent=t[5]+' · '+format.format(total);
    }
    card.append(count,status);if(canVote&&!online)status.textContent=t[6];paint();return card;
  }
  root.WFChatPolls=Object.freeze({label:lang=>copy(lang)[0],compose,card});
})(typeof window==='object'?window:globalThis);
