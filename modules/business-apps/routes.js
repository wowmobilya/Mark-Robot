/* Focused installations use the same Mark session, controls and authorized routes. */
(function(root){
  'use strict';
  const common=['dashboard','companies','invoices','payment-management','invoice-archive','products','exchange','settings',
    'global-search','notifications','communications','files','daily-tasks','prayer-times','weather-day',
    'wfAccountStatementNav','wfShowroomCardsNav'];
  const showroom=new Set([...common,'add-company','select-client-type','select-invoice-type','create-invoice','cart','quick-barcode',
    'gallery','gallery-orders','my-orders','gallery-studio','package-labels','print-history']);
  const accounting=new Set([...common,'finance','cashboxes','reports','payroll','metals','manufacturing','workflows','add-product',
    'product-costs','cost-analysis','material-library','purchase-planner','purchase-followup','review-center',
    'assistant','server-admin','package-labels','print-history','gallery-orders','quick-barcode',
    'select-client-type','select-invoice-type']);
  const names={
    showroom:['واو للمبيعات','WOW Sales','WOW Satış','WOW Ventes','WOW Продажи'],
    accounting:['واو للمحاسبة','WOW Accounting','WOW Muhasebe','WOW Comptabilité','WOW Бухгалтерия']
  };
  const app=root.WFBusinessApp;
  const management=root.WFAndroidEdition?.management===true;
  // Keep this edition opt-in for new routes, including future Mark modules.
  const company=new Set(['dashboard','companies','invoices','payment-management','invoice-archive','products','exchange','settings',
    'global-search','notifications','chat','communications','files','daily-tasks','wfAccountStatementNav','wfShowroomCardsNav',
    'add-company','select-client-type','select-invoice-type','create-invoice','cart','quick-barcode','gallery','gallery-orders',
    'my-orders','gallery-studio','package-labels','print-history','finance','cashboxes','reports','payroll','metals','manufacturing',
    'workflows','add-product','product-costs','cost-analysis','material-library','purchase-planner','purchase-followup','review-center']);
  const directories=new Map([['showroom',showroom],['accounting',accounting]]);
  const locale=()=>['ar','en','tr','fr','ru'].indexOf(root.document.documentElement.lang);
  const name=key=>names[key]?.[locale()]||names[key]?.[1]||'Mark Robot';
  const summaryName=()=>['موجز اليوم','Today at a glance','Gün özeti','Résumé du jour','Обзор дня'][locale()]||'Today at a glance';
  const directory=(route,id)=>{
    if((app||management||root.WFMarkChatApp)&&['cad','mark-designer','mark-designer-collection','smart-studio'].includes(String(route||id).replace(/^#/,'')))return false;
    if(management)return !route&&(!id||id==='wfSidebarAppPermissions')||company.has(route||id);
    if(!app)return true;
    const routes=directories.get(app);
    if(!routes)return false;
    if(!route&&String(id).replace(/^#/,'')==='chat')return false;
    if(!route&&!['wfShowroomCardsNav','wfAccountStatementNav'].includes(id))return true;
    return routes.has(route||id);
  };
  const keys=key=>key==='showroom'?['companies','products','invoices','gallery','cart','select-client-type']:
    key==='accounting'?['finance','cashboxes','manufacturing','product-costs','reports','workflows','purchase-planner','payroll','metals','material-library','cost-analysis','server-admin']:[];
  const available=key=>directories.has(key)&&root.WFAccountAccess?.appAllowed?.(key)===true&&keys(key).some(id=>root.WFAccountAccess.canRoute(id));
  function initial(request){
    if(!app)return request;
    if(!directories.has(app)||root.WFAccountAccess?.appAllowed?.(app)!==true)return '';
    const allow=id=>root.WFAccountAccess?.canRoute(id);
    // No arbitrary redirect to a different company's page via the hash.
    if(request!=='payment-management'&&directory(request)&&allow(request))return request;
    return ['dashboard',...keys(app)].find(allow)||'';
  }
  function href(key){
    const url=new URL(directories.has(key)?'/'+key+'/':'/',root.location.origin);
    const params=new URLSearchParams(root.location.search);
    const state=root.WFCloud?.getSnapshot?.(),mode=params.get('wf-cloud');
    const workspace=state?.mode==='remote'&&(state.authenticated||state.offlineVerified)?state.workspaceId:params.get('workspace');
    if(['owner','employee'].includes(mode)){
      url.searchParams.set('wf-cloud',mode);
      if(/^[a-f\d]{8}(?:-[a-f\d]{4}){3}-[a-f\d]{12}$/i.test(workspace))url.searchParams.set('workspace',workspace);
    }
    return url.href;
  }
  root.WFBusinessRoutes=Object.freeze({management,name,summaryName,directory,initial,available,href});
  if(app||management)root.WFAccountAccess?.prepareBusinessEntry?.();
})(window);
