// A shared retail customer per company, created atomically with its first sale.
(function(root){
  'use strict';
  const retail='internal_retail',id='wow-walk-in-retail-v1',draft='@new-walk-in';
  const words={
    ar:['زبون عابر','بيع مفرق سريع','فاتورة مستقلة لكل عملية'],
    tr:['Geçici müşteri','Hızlı perakende satış','Her satış için ayrı fatura'],
    en:['Walk-in customer','Quick retail sale','A separate invoice for each sale'],
    fr:['Client de passage','Vente rapide au détail','Une facture par vente'],
    ru:['Разовый покупатель','Быстрая розничная продажа','Отдельный счёт на каждую продажу']
  };
  const labels=()=>words[S.lang]||words.en;
  const allowed=permission=>!root.WFAccountAccess||root.WFAccountAccess.can(permission);
  const find=()=>S.companies.find(c=>String(c.id)===id);
  function available(){
    if(!allowed('invoices.edit')||!allowed('customers.view'))return false;
    const current=find();
    return current?current.type===retail:allowed('customers.edit');
  }
  function pending(value){
    if(value!==draft||S.editInvId!=null||S.invType!==retail||find()||!available())return null;
    const name=labels()[0];
    return {id,name,buyerName:name,type:retail,country:'TR',province:'',city:'',phone:'',email:'',website:'',showrooms:0,logo:null};
  }
  function attach(select,previous){
    const btn=document.getElementById('wfWalkIn');
    if(!btn)return;
    btn.hidden=S.invType!==retail||S.editInvId!=null||!available();
    if(btn.hidden)return;
    const current=find();
    if(!current){
      const item=new Option(labels()[0],draft);
      select.add(item,1);
      if(previous===draft)select.value=draft;
    }
    btn.querySelector('span').textContent=current?.name||labels()[0];
    btn.setAttribute('aria-pressed',String(select.value===(current?id:draft)));
  }
  function choose(){
    if(S.editInvId!=null||S.invType!==retail||!available())return;
    const select=document.getElementById('invCoSel'),target=find()?id:draft;
    if(!Array.from(select.options).some(o=>o.value===target))root.populateCoSelect();
    select.value=target;
    if(select.value===target)select.dispatchEvent(new Event('change',{bubbles:true}));
  }
  function reflect(value){
    document.getElementById('wfWalkIn')?.setAttribute('aria-pressed',String(value===draft||value===id));
  }
  function refresh(){
    const card=document.getElementById('wfWalkInStart');
    if(!card)return;
    const [name,sale,detail]=labels();
    card.hidden=S.editInvId!=null||!available();
    card.querySelector('.ctsc-title').textContent=find()?.name||name;
    card.querySelector('.ctsc-desc').textContent=sale+' · '+detail;
  }
  function start(){
    if(!available()||S.editInvId!=null)return;
    root.selectInvTypeAndContinue(retail);
    if(document.getElementById('page-create-invoice')?.classList.contains('active'))choose();
  }
  root.WFWalkIn=Object.freeze({pending,attach,reflect,refresh,choose,start});
  const card=document.getElementById('wfWalkInStart');
  if(card){
    card.addEventListener('click',start);
    document.getElementById('wfWalkIn')?.addEventListener('click',choose);
    const page=document.getElementById('page-select-invoice-type');
    new MutationObserver(()=>{if(page.classList.contains('active'))refresh();}).observe(page,{attributes:true,attributeFilter:['class']});
    if(page.classList.contains('active'))refresh();
  }
})(window);
