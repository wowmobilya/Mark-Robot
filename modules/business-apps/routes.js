/* Focused installations use the same Mark session, controls and authorized routes. */
(function(root){
  'use strict';
  const common=['dashboard','companies','invoices','payment-management','invoice-archive','products','exchange','settings',
    'global-search','notifications','chat','communications','files','daily-tasks','prayer-times','weather-day',
    'wfAccountStatementNav','wfShowroomCardsNav'];
  const showroom=new Set([...common,'add-company','select-client-type','select-invoice-type','create-invoice','cart','quick-barcode',
    'gallery','gallery-orders','my-orders','gallery-studio','package-labels','print-history']);
  const accounting=new Set([...common,'finance','cashboxes','reports','payroll','metals','manufacturing','workflows','add-product',
    'product-costs','cost-analysis','material-library','purchase-planner','purchase-followup','review-center','cad','mark-designer',
    'smart-studio','assistant','server-admin','package-labels','print-history','gallery-orders','quick-barcode']);
  const names={
    showroom:['مارك الصالة','Mark Showroom','Mark Mağaza','Mark Showroom','Mark Салон'],
    accounting:['مارك المحاسبة','Mark Accounting','Mark Muhasebe','Mark Comptabilité','Mark Бухгалтерия']
  };
  const app=root.WFBusinessApp;
  const locale=()=>['ar','en','tr','fr','ru'].indexOf(root.document.documentElement.lang);
  const name=key=>names[key]?.[locale()]||names[key]?.[1]||'Mark Robot';
  const summaryName=()=>['موجز اليوم','Today at a glance','Gün özeti','Résumé du jour','Обзор дня'][locale()]||'Today at a glance';
  const directory=(route,id)=>{
    if(!app||!route&&!['wfShowroomCardsNav','wfAccountStatementNav'].includes(id))return true;
    return (app==='showroom'?showroom:accounting).has(route||id);
  };
  const keys=key=>key==='showroom'?['companies','products','invoices','gallery','cart','select-client-type']:
    ['finance','cashboxes','manufacturing','product-costs','reports','workflows','purchase-planner','payroll','metals','material-library','cost-analysis','cad','mark-designer','server-admin'];
  const available=key=>root.WFAccountAccess?.appAllowed?.(key)!==false&&keys(key).some(id=>root.WFAccountAccess?.canRoute(id));
  function initial(request){
    if(!app)return request;
    const allow=id=>root.WFAccountAccess?.canRoute(id);
    // No arbitrary redirect to a different company's page via the hash.
    if(request!=='payment-management'&&directory(request)&&allow(request))return request;
    return ['dashboard',...keys(app)].find(allow)||request;
  }
  function href(key){
    const url=new URL(key?'/'+key+'/':'/',root.location.origin);
    const params=new URLSearchParams(root.location.search);
    const mode=params.get('wf-cloud'),workspace=params.get('workspace');
    if(['owner','employee'].includes(mode)){
      url.searchParams.set('wf-cloud',mode);
      if(/^[a-f\d]{8}(?:-[a-f\d]{4}){3}-[a-f\d]{12}$/i.test(workspace))url.searchParams.set('workspace',workspace);
    }
    return url.href;
  }
  root.WFBusinessRoutes=Object.freeze({name,summaryName,directory,initial,available,href});
})(window);
