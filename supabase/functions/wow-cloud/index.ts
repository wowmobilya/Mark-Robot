import {createBrandActions} from './modules/platform-brand.mjs';
import {createFounderContactActions} from './modules/founder-contact.mjs';
import {withContactRelay} from './modules/founder-relay.mjs';
import {createSupportActions} from './modules/platform-support.mjs';
import {createAnnouncementActions} from './modules/platform-announcements.mjs';
import {createOperationsReportAction,createHostResourceReader} from './modules/platform-operations-report.mjs';
import {createRelayActions} from './modules/platform-relay.mjs';
import {createCentralBankActions} from './modules/platform-fx.mjs';
import {createHostingBillingActions} from './modules/hosting-billing.mjs';
import {createWorkflowService} from './modules/visual-workflows.mjs';
import {createPlatformWorkflowActions} from './modules/platform-workflows.mjs';
import {createLocationActions} from './modules/location-share.mjs';
import {createCompanyJoin} from './modules/company-join.mjs';
import {createFounderActivation} from './modules/founder-activation.mjs';
import {companyManifest} from './modules/company-manifest.mjs';
import {createOrderSms} from './modules/order-sms.mjs';
import {createStatementDelivery} from './modules/statement-delivery.mjs';
import {createCustomerAutomation} from './modules/customer-automation.mjs';
import {createMarkInvoice} from './modules/mark-invoice.mjs';
import {createPlatformActions} from './modules/platform-companies.mjs';
import './accounts-policy.js';
import './accounts-data-policy.js';
import './product-cost-core.js';
import {createHandler} from './core.mjs';
import {createAndroidFcm} from './android-fcm.mjs';
import {createRestDependencies} from './rest.mjs';
import {createGalleryActions} from './modules/gallery.mjs';
import {createChatProformaActions} from './modules/chat-proforma.mjs';
import {createChatActions,turnConfiguration} from './modules/chat.mjs';
import {createFilesActions} from './modules/files.mjs';
import {createBookActions} from './modules/company-books.mjs';
import {createFinanceActions} from './modules/finance.mjs';
import {createQuoteProvider} from './modules/quote-provider.mjs';
import {createOperationsActions} from './modules/operations.mjs';
import {createAssistantActions} from './modules/assistant.mjs';
import {createLabelActions} from './modules/label-translation.mjs';
import {createAssistantProvider} from './modules/assistant-provider.mjs';
import {createIndependentBot} from './modules/assistant-independent-provider.mjs';
import {createOfflineGrantActions} from './modules/offline-grant.mjs';
import {createStorageMaintenance} from './modules/maintenance.mjs';
import {createCustomerAuthActions,createCustomerAuthProvider} from './modules/customer-auth.mjs';
import {createPublicShareActions,createPublicShareAPI} from './modules/public-share.mjs';
import {createCommunications} from './modules/communications.mjs';
import {createAccountRecovery} from './modules/account-recovery.mjs';
import {createMailProvider} from './modules/mail-provider.mjs';
import {createOwnerActivationActions} from './modules/owner-activation.mjs';

// These are Supabase's built-in server variables. They are never emitted in a
// response, logged, placed in app configuration, or copied to the repository.
const secretKeys=JSON.parse(Deno.env.get('SUPABASE_SECRET_KEYS')||'{}');
const remote=createRestDependencies({url:Deno.env.get('SUPABASE_URL'),serviceKey:secretKeys.default||Deno.env.get('SUPABASE_SERVICE_ROLE_KEY'),companyFolders:true});
const origins=(Deno.env.get('WOW_ALLOWED_ORIGINS')||'https://markrobot.wowfurniture.com.tr,https://galeri.wowfurniture.com.tr')
  .split(',').map(value=>value.trim()).filter(Boolean);
const globals=globalThis as unknown as Record<string,unknown>;
const policy=globals.WFAccountPolicy as {permissionKeys:string[]};
const assistantProvider=createAssistantProvider({
  apiKey:Deno.env.get('OPENAI_API_KEY'),model:Deno.env.get('WOW_AI_MODEL'),
  receiptKey:Deno.env.get('WOW_AI_RECEIPT_KEY'),webSearchEnabled:Deno.env.get('WOW_AI_WEB_SEARCH')==='true',
  transcribeModel:Deno.env.get('WOW_AI_TRANSCRIBE_MODEL')
});
const independentBot=createIndependentBot({
  enabled:Deno.env.get('MARK_DAILY_COPILOT_FREE_TIER')==='true',
  geminiKey:Deno.env.get('MARK_DAILY_COPILOT_GEMINI_FREE_KEY'),
  privateAudioKey:Deno.env.get('MARK_DAILY_COPILOT_GEMINI_PRIVATE_AUDIO_KEY'),
  transcribeEnabled:Deno.env.get('MARK_DAILY_COPILOT_GEMINI_AUDIO')==='true',
  imageEnabled:Deno.env.get('MARK_DAILY_COPILOT_GEMINI_IMAGES')==='true',
  variantEnabled:Deno.env.get('MARK_DAILY_COPILOT_GEMINI_VARIANTS')==='true',
  variantKey:Deno.env.get('MARK_DAILY_COPILOT_GEMINI_VARIANT_KEY'),
  receipts:assistantProvider
});
const cadProvider=createAssistantProvider({
  apiKey:Deno.env.get('MARK_CAD_OPENAI_API_KEY'),model:Deno.env.get('MARK_CAD_OPENAI_MODEL'),
  company:{org:Deno.env.get('MARK_CAD_OPENAI_ORG_ID'),project:Deno.env.get('MARK_CAD_OPENAI_PROJECT_ID')},
  receiptKey:Deno.env.get('WOW_AI_RECEIPT_KEY')
});
const customerAuth=createCustomerAuthActions({
  provider:createCustomerAuthProvider({url:Deno.env.get('SUPABASE_URL'),serviceKey:secretKeys.default||Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')}),
  auth:remote.auth,completePasswordReset:remote.completePasswordReset,origins,requireCompanyApproval:true,enabled:Deno.env.get('WOW_CUSTOMER_AUTH_ENABLED')==='true'
});
const ownerActivation=createOwnerActivationActions({...remote,origins,productionOrigin:Deno.env.get('WOW_PUBLIC_APP_ORIGIN')||origins[0]});
const publicShareOptions={...remote,projectUrl:Deno.env.get('SUPABASE_URL'),publicOrigin:Deno.env.get('WOW_PUBLIC_APP_ORIGIN'),allowedOrigins:origins};
const publicShare=createPublicShareAPI(publicShareOptions);
const communications=createCommunications({moduleRpc:remote.moduleRpc,workerRpc:remote.communicationsRpc,
  provider:createMailProvider({apiKey:Deno.env.get('RESEND_API_KEY'),enabled:Deno.env.get('WOW_EMAIL_ENABLED')==='true',webhookSecret:Deno.env.get('RESEND_WEBHOOK_SECRET')})});
const statements=createStatementDelivery({...remote,config:{
  emailEnabled:Deno.env.get('WOW_STATEMENT_EMAIL_ENABLED')==='true',emailKey:Deno.env.get('RESEND_API_KEY'),
  emailFrom:Deno.env.get('WOW_STATEMENT_FROM_EMAIL'),emailWorkspace:Deno.env.get('WOW_STATEMENT_EMAIL_WORKSPACE'),
  waEnabled:Deno.env.get('WOW_STATEMENT_WHATSAPP_ENABLED')==='true',waToken:Deno.env.get('WOW_WHATSAPP_TOKEN'),
  waPhone:Deno.env.get('WOW_WHATSAPP_PHONE_ID'),waVersion:Deno.env.get('WOW_WHATSAPP_GRAPH_VERSION'),
  waTemplate:Deno.env.get('WOW_WHATSAPP_TEMPLATE'),waInvoiceTemplate:Deno.env.get('WOW_WHATSAPP_INVOICE_TEMPLATE'),waLocale:Deno.env.get('WOW_WHATSAPP_TEMPLATE_LANGUAGE'),
  waWorkspace:Deno.env.get('WOW_WHATSAPP_WORKSPACE')
}});
const customerAutomation=createCustomerAutomation({moduleRpc:remote.moduleRpc,delivery:statements,
  config:{enabled:Deno.env.get('WOW_INVOICE_SMS_ENABLED')==='true',tenants:Deno.env.get('WOW_INVOICE_SMS_TENANTS')}});
const markInvoice=createMarkInvoice({moduleRpc:remote.moduleRpc,delivery:statements,customerAutomation,
  renderPdf:async invoice=>{
    const [{renderInvoicePdf},{jsPDF},{encryptPDF}]=await Promise.all([import('./modules/mark-invoice-pdf.mjs'),import('npm:jspdf@4.2.1'),import('npm:@pdfsmaller/pdf-encrypt@1.2.0')]);
    return renderInvoicePdf(invoice,jsPDF,encryptPDF);
  },
  background:(task:Promise<unknown>)=>(globalThis as unknown as {EdgeRuntime?:{waitUntil:(task:Promise<unknown>)=>void}}).EdgeRuntime?.waitUntil(task)
});
const companyJoin=createCompanyJoin({...remote,origins});
const founderActivation=createFounderActivation({...remote,origin:origins[0],enabled:Deno.env.get('WOW_OWNER_RECOVERY_EMAIL_ENABLED')==='true'});
const orderSms=createOrderSms({...remote,config:{enabled:Deno.env.get('WOW_NETGSM_ENABLED')==='true',tenants:Deno.env.get('WOW_NETGSM_TENANTS'),signingKey:Deno.env.get('WOW_ORDER_LINK_SIGNING_KEY'),projectUrl:Deno.env.get('SUPABASE_URL')}});
const storageMaintenance=createStorageMaintenance(remote);
const workflow=createWorkflowService(remote);
const maintenance=async()=>{
  const results=await Promise.allSettled([storageMaintenance(),workflow.process(),communications.process(),statements.process(),markInvoice.process(),remote.organizeCompanyStorage()]);
  if(results.some(result=>result.status==='rejected'))throw new Error('MAINTENANCE_DEFERRED');
};
const voiceTurn={url:Deno.env.get('WOW_TURN_URL'),urls:Deno.env.get('WOW_TURN_URLS'),secret:Deno.env.get('WOW_TURN_SHARED_SECRET'),
  cloudflareKeyId:Deno.env.get('WOW_CF_TURN_KEY_ID'),cloudflareToken:Deno.env.get('WOW_CF_TURN_API_TOKEN')};
const relay=turnConfiguration(voiceTurn);
const relayActions=createRelayActions({...remote,managed:relay.managed,coturn:Boolean(relay.secret&&relay.urls.length),
  accountId:Deno.env.get('WOW_CF_ACCOUNT_ID'),
  analyticsToken:Deno.env.get('WOW_CF_ANALYTICS_TOKEN')});
const accountRecovery=createAccountRecovery({...remote,origins,enabled:Deno.env.get('WOW_RECOVERY_EMAIL_ENABLED')==='true',
  apiKey:Deno.env.get('RESEND_API_KEY'),otpKey:Deno.env.get('WOW_RECOVERY_OTP_KEY'),
  background:(task:Promise<unknown>)=>(globalThis as unknown as {EdgeRuntime?:{waitUntil:(task:Promise<unknown>)=>void}}).EdgeRuntime?.waitUntil(task)});
const moduleActions={...accountRecovery.actions,...workflow.actions,...createPlatformWorkflowActions(remote),...createLabelActions({...remote,provider:assistantProvider}),...createHostingBillingActions(remote),...createLocationActions(remote),...relayActions,...createCentralBankActions(remote),...companyJoin.actions,...founderActivation.actions,...orderSms.actions,...statements.actions,...customerAutomation.actions,...markInvoice.actions,...createPlatformActions(remote),...createSupportActions(remote),...withContactRelay(createFounderContactActions(remote),{voiceTurn,relayEnabled:remote.relayEnabled}),...createAnnouncementActions(remote),...createBrandActions(remote),...createGalleryActions(remote),...createChatActions({...remote,voiceTurn}),...createChatProformaActions(remote),...createFilesActions(remote),
  ...customerAuth.actions,...ownerActivation.actions,...createPublicShareActions(publicShareOptions),...communications.actions,
  ...createBookActions(remote),
  ...createFinanceActions({...remote,quoteProvider:createQuoteProvider({goldApiKey:Deno.env.get('GOLDAPI_KEY')})}),
  ...createOperationsActions({...remote,configuration:{aiConfigured:assistantProvider.configured===true}}),...createOperationsReportAction({...remote,readHostResources:createHostResourceReader({
    projectUrl:Deno.env.get('SUPABASE_URL'),secretKey:secretKeys.default||Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')
  })}),
  ...createAssistantActions({moduleRpc:remote.moduleRpc,provider:assistantProvider,independentBot,cadProvider,companyWorkspace:Deno.env.get('MARK_CAD_COMPANY_WORKSPACE_ID')}),
  ...createOfflineGrantActions({rpc:remote.rpc,offlineSessionTimes:remote.offlineSessionTimes,origins,permissionKeys:policy.permissionKeys,
    endpoint:(Deno.env.get('SUPABASE_URL')||'').replace(/\/$/,'')+'/functions/v1/wow-cloud',
    signingKey:Deno.env.get('WOW_OFFLINE_OWNER_SIGNING_JWK'),loadSigningKey:remote.offlineSigningKey})};
const unifiedPushOrigin=Deno.env.get('WOW_UNIFIEDPUSH_ORIGIN');
const androidFcm=createAndroidFcm({serviceAccount:Deno.env.get('WOW_FCM_SERVICE_ACCOUNT_JSON')});
const app=createHandler({...remote,fcmConfigured:androidFcm.configured,unifiedPushOrigin,origins,moduleActions,issueRecoveryReceipt:accountRecovery.issue,publicActions:{...accountRecovery.publicActions,...companyJoin.publicActions,...founderActivation.publicActions,...customerAuth.publicActions,...ownerActivation.publicActions},policy,dataPolicy:globals.WFAccountDataPolicy,costCore:globals.WFCostCore});
let worker: ((req:Request)=>Promise<Response>)|undefined;
Deno.serve(async(req:Request)=>{
  if(/^\/(?:functions\/v1\/)?wow-cloud\/company\.webmanifest$/.test(new URL(req.url).pathname))return companyManifest(req,origins);
  if(/^\/(?:functions\/v1\/)?wow-cloud\/order-download\//.test(new URL(req.url).pathname)||new URL(req.url).pathname.startsWith('/order-download/'))return orderSms.download(req);
  if(new URL(req.url).pathname.startsWith('/functions/v1/wow-cloud/public-share/'))return publicShare(req);
  if(new URL(req.url).pathname==='/functions/v1/wow-cloud/mail-webhook')return communications.webhook(req);
  if(new URL(req.url).pathname.endsWith('/health')){
    if(req.method!=='GET')return new Response(null,{status:405,headers:{Allow:'GET'}});
    try{
      const state=await remote.health();
      if(state?.ok!==true)throw new Error('UNAVAILABLE');
      const turnProvider=relay.secret&&relay.urls.length?'coturn':relay.managed&&await remote.relayEnabled().catch(()=>false)===true?'cloudflare':null;
      const turnConfigured=turnProvider!==null;
      return Response.json({ok:true,service:'mark-robot',checkedAt:state.checkedAt,turnConfigured,turnProvider,androidPushConfigured:Boolean(androidFcm.configured),orderSmsConfigured:orderSms.configured,statementChannels:statements.configured},{headers:{'Cache-Control':'no-store','Access-Control-Allow-Origin':'*'}});
    }catch(_){return Response.json({ok:false,service:'mark-robot'},{status:503,headers:{'Cache-Control':'no-store','Access-Control-Allow-Origin':'*'}});}
  }
  if(/^\/(?:functions\/v1\/)?wow-cloud\/native-reply$/.test(new URL(req.url).pathname)){
    const uuid=/^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/;
    const event=req.headers.get('X-Mark-Event')||'',binding=req.headers.get('X-Mark-Binding')||'',proof=req.headers.get('X-Mark-Proof')||'';
    if(req.method!=='POST'||req.headers.has('origin')||!uuid.test(event)||!uuid.test(binding)||!(/^[0-9a-f]{64}$/.test(proof)))return new Response(null,{status:400});
    const reader=req.body?.getReader();if(!reader)return new Response(null,{status:400});
    const bytes=new Uint8Array(4096);let length=0;
    try{
      for(;;){const {value,done}=await reader.read();if(done)break;if(length+value.length>4096){await reader.cancel();return new Response(null,{status:413});}bytes.set(value,length);length+=value.length;}
      const message=new TextDecoder('utf-8',{fatal:true}).decode(bytes.subarray(0,length));
      const sent=await remote.nativeReply(event,binding,proof,message);
      return new Response(null,{status:sent===true?204:403});
    }catch{return new Response(null,{status:503});}
  }
  if(/^\/(?:functions\/v1\/)?wow-cloud\/native-decline$/.test(new URL(req.url).pathname)){
    const uuid=/^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/;
    const event=req.headers.get('X-Mark-Event')||'',binding=req.headers.get('X-Mark-Binding')||'',proof=req.headers.get('X-Mark-Proof')||'';
    if(req.method!=='POST'||req.headers.has('origin')||!uuid.test(event)||!uuid.test(binding)||!(/^[0-9a-f]{64}$/.test(proof)))return new Response(null,{status:400});
    try{await remote.nativeDecline(event,binding,proof);return new Response(null,{status:204});}
    catch{return new Response(null,{status:503});}
  }
  if(new URL(req.url).pathname.endsWith('/push-worker')){
    if(!worker){
      const [{createPushWorker},{generateRequestDetails}]=await Promise.all([import('./push-worker.mjs'),import('npm:web-push@4.0.0')]);
      worker=createPushWorker({androidFcm,unifiedOrigin:unifiedPushOrigin,rpc:remote.pushRpc,generateRequestDetails,maintenance});
    }
    return worker(req);
  }
  return app(req);
});

