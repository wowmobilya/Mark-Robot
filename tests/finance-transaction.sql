begin;
do $$ declare
 w uuid=gen_random_uuid();u uuid=gen_random_uuid();staff uuid=gen_random_uuid();sid uuid=gen_random_uuid();ss uuid=gen_random_uuid();
 actor jsonb;viewer jsonb;cmd jsonb;r jsonb;sample jsonb;items jsonb;other_w uuid=gen_random_uuid();income uuid=gen_random_uuid();quote uuid=gen_random_uuid();transfer uuid=gen_random_uuid();
 worker uuid=gen_random_uuid();worker2 uuid=gen_random_uuid();att uuid=gen_random_uuid();metal_quote uuid=gen_random_uuid();trade uuid=gen_random_uuid();pay uuid=gen_random_uuid();
 vend uuid=gen_random_uuid();salary uuid;
begin
 if has_function_privilege('anon','public.wow_finance_service(text,jsonb)','execute') or has_table_privilege('authenticated','wow_fin.attendance','select')
 or has_schema_privilege('authenticated','wow_fin','usage') then raise exception 'BROWSER_ACCESS';end if;
 insert into auth.users(id) values(u),(staff);
 insert into public.wow_workspaces(id,name) values(w,'Financial'),(other_w,'Other tenant');
 insert into public.wow_accounts(id,workspace_id,login_email,username,name,role,permissions) values
 (u,w,u||'@wow.invalid','finance.owner','Owner','owner','{}'),(staff,w,staff||'@wow.invalid','finance.read','Viewer','custom',array['finance.view']);
 insert into auth.sessions(id,user_id) values(sid,u),(ss,staff);
 insert into public.wow_sessions(session_id,account_id,session_version) values(sid,u,1),(ss,staff,1);
 actor=jsonb_build_object('userId',u,'sessionId',sid);viewer=jsonb_build_object('userId',staff,'sessionId',ss);
 insert into public.wow_records(workspace_id,store,record_id,payload,revision,updated_by) values
 (w,'companies','1','{"id":1,"name":"Canonical buyer"}',1,u),
 (w,'invoices','1','{"id":1,"invNo":"A1","companyId":1,"grandTotal":100,"dueDate":"2020-01-01","payments":[{"id":"p1","amount":"10.10","currency":"USD","receiptType":"cash"}]}',1,u),
 (w,'payments','"p1"','{"id":"p1","invoiceId":1,"amount":"10.10","currency":"USD","receiptType":"cash"}',1,u),
 (w,'settings','"cashbox-entry/old"','{"id":"cashbox-entry/old","legs":[{"currency":"USD","units":320}],"type":"income","date":"2025-01-01"}',1,u);
 if wow_fin.balance(w,'main:USD')<>13.30 then raise exception 'CANONICAL_DOUBLE_COUNT';end if;
 r=public.wow_finance_service('finance.list',actor||'{"tab":"invoices"}');
 if r->'items'->0->>'status'<>'overdue' or (r->'items'->0->>'remaining')::numeric<>89.90 then raise exception 'INVOICE_OUTSTANDING %',r;end if;
 cmd=jsonb_build_object('commandId',income,'kind','income','amount','1000.01','currency','USD','box','main:USD','day','2025-01-01','description','cash receipt','party',jsonb_build_object('type','customer','id',1));
 perform public.wow_finance_service('finance.transaction',actor||cmd);
 perform public.wow_finance_service('finance.transaction',actor||cmd);
 if wow_fin.balance(w,'main:USD')<>1013.31 then raise exception 'POST_OR_REPLAY';end if;
 begin perform public.wow_finance_service('finance.transaction',actor||cmd||'{"description":"different"}');raise exception 'FAIL';
 exception when others then if sqlerrm<>'IDEMPOTENCY_MISMATCH' then raise;end if;end;
 begin perform public.wow_finance_service('finance.transaction',viewer||cmd);raise exception 'FAIL';
 exception when others then if sqlerrm<>'ACCESS_DENIED' then raise;end if;end;
 begin perform public.wow_finance_service('payroll.list',viewer||'{"tab":"slips"}');raise exception 'FAIL';
 exception when others then if sqlerrm<>'ACCESS_DENIED' then raise;end if;end;
 perform public.wow_finance_service('finance.quote.manual',actor||jsonb_build_object('commandId',quote,'base','USD','counter','TRY','at','2025-01-01T00:00:00Z','source','desk','rate','31.005'));
 cmd=jsonb_build_object('commandId',transfer,'day','2025-01-02','fromBox','main:USD','toBox','main:TRY','amount','10.10','quote',quote);
 perform public.wow_finance_service('finance.transfer',actor||cmd);
 if wow_fin.balance(w,'main:TRY')<>313.15 or wow_fin.balance(w,'main:USD')<>1003.21 then raise exception 'FX_ROUNDING';end if;
 perform public.wow_finance_service('finance.reverse',actor||jsonb_build_object('commandId',gen_random_uuid(),'id',transfer,'day','2025-01-03','reason','return'));
 if wow_fin.balance(w,'main:TRY')<>0 or wow_fin.balance(w,'main:USD')<>1013.31 then raise exception 'REVERSAL';end if;
 begin perform public.wow_finance_service('finance.reverse',actor||jsonb_build_object('commandId',gen_random_uuid(),'id',transfer,'day','2025-01-03','reason','double'));raise exception 'FAIL';
 exception when others then if sqlerrm<>'INVALID_REVERSAL' then raise;end if;end;
 begin update public.wow_records set payload=payload||'{"note":"overwrite"}' where record_id=to_jsonb('cashbox-entry/finance/'||income);raise exception 'FAIL';
 exception when others then if sqlerrm<>'ACCESS_DENIED' then raise;end if;end;
 perform public.wow_finance_service('metals.quote.manual',actor||jsonb_build_object('commandId',metal_quote,'base','gold','counter','USD','at','2025-01-01T00:00:00Z','source','assayer','rate','25.12345678'));
 cmd=jsonb_build_object('commandId',trade,'metal','gold','kind','buy','grams','2.5000','box','main:USD','quote',metal_quote,'day','2025-01-04');
 perform public.wow_finance_service('metals.trade',actor||cmd);
 begin perform public.wow_finance_service('metals.trade',actor||cmd||jsonb_build_object('commandId',gen_random_uuid(),'kind','sell','grams','2.5001'));raise exception 'FAIL';
 exception when others then if sqlerrm<>'INVALID_METAL_HOLDINGS' then raise;end if;end;
 perform public.wow_finance_service('metals.reverse',actor||jsonb_build_object('commandId',gen_random_uuid(),'id',trade,'day','2025-01-05','reason','cancel'));
 if wow_fin.balance(w,'main:USD')<>1013.31 then raise exception 'METAL_COMPENSATION';end if;
 sample='{"name":"Private name","currency":"USD","active":true,"status":"active","model":"monthly","rate":"260","days":26,"hours":"8","absence":"10","lateRate":"2","overtimeRate":"0","multiplier":"1.5","box":"main:USD"}';
 perform public.wow_finance_service('payroll.employee',actor||jsonb_build_object('commandId',gen_random_uuid(),'kind','employee','id',worker,'version',0,'profile',sample));
 perform public.wow_finance_service('payroll.employee',actor||jsonb_build_object('commandId',gen_random_uuid(),'kind','employee','id',worker2,'version',0,'profile',sample||'{"rate":"10000"}'));
 cmd=jsonb_build_object('commandId',gen_random_uuid(),'rows',jsonb_build_array(
 jsonb_build_object('id',att,'version',0,'employee',worker,'day','2025-01-04','kind','advance','amount','20','hours','0','lateHours','0','quantity','0'),
 jsonb_build_object('id',gen_random_uuid(),'version',0,'employee',worker,'day','2025-01-04','kind','overtime','hours','2','lateHours','0','quantity','0'),
 jsonb_build_object('id',gen_random_uuid(),'version',0,'employee',worker,'day','2025-01-08','kind','absent','hours','0','lateHours','0','quantity','0')));
 perform public.wow_finance_service('payroll.attendance',actor||cmd);
 declare val numeric;begin val=(wow_fin.salary(w,worker,'2025-01-01')->>'net')::numeric;if val<>233.75 then raise exception 'SALARY_CALC %',val;end if;end;
 cmd=jsonb_build_object('commandId',pay,'period','2025-01','day','2025-01-31','employees',jsonb_build_array(jsonb_build_object('employee',worker,'box','main:USD','expected','233.75')));
 begin perform public.wow_finance_service('payroll.pay',actor||cmd||jsonb_build_object('employees',(cmd->'employees')||jsonb_build_array(jsonb_build_object('employee',worker2,'box','main:USD','expected','10000'))));raise exception 'FAIL';
 exception when others then if sqlerrm<>'INVALID_INSUFFICIENT_BALANCE' then raise;end if;end;
 if exists(select from wow_fin.slips where workspace=w) or wow_fin.balance(w,'main:USD')<>993.31 then raise exception 'PARTIAL_BULK';end if;
 r=public.wow_finance_service('payroll.pay',actor||cmd);salary=(r->'payments'->>0)::uuid;
 perform public.wow_finance_service('payroll.pay',actor||cmd);
 begin perform public.wow_finance_service('payroll.pay',actor||cmd||jsonb_build_object('commandId',gen_random_uuid()));raise exception 'FAIL';
 exception when others then if sqlerrm<>'INVALID_PAID_PERIOD' then raise;end if;end;
 begin perform public.wow_finance_service('payroll.remove',actor||jsonb_build_object('commandId',gen_random_uuid(),'id',att,'version',1));raise exception 'FAIL';
 exception when others then if sqlerrm<>'INVALID_PAID_PERIOD' then raise;end if;end;
 r=public.wow_finance_service('finance.list',viewer||'{"tab":"ledger"}');
 if r::text like '%Private name%' or r::text like '%'||worker::text||'%' then raise exception 'PRIVATE_EMPLOYEE_LEAK';end if;
 perform public.wow_finance_service('payroll.reverse',actor||jsonb_build_object('commandId',gen_random_uuid(),'id',salary,'day','2025-02-01','reason','reopened'));
 if wow_fin.balance(w,'main:USD')<>993.31 or (wow_fin.salary(w,worker,'2025-01-01')->>'paid')::boolean then raise exception 'REOPEN_PERIOD';end if;
 cmd=jsonb_build_object('commandId',gen_random_uuid(),'period','2025-01','day','2025-02-01','employees',jsonb_build_array(jsonb_build_object('employee',worker,'box','main:USD','expected','233.75','amount','50.00')));
 r=public.wow_finance_service('payroll.pay',actor||cmd);salary=(r->'payments'->>0)::uuid;
 r=wow_fin.salary(w,worker,'2025-01-01');
 if not (r->>'frozen')::boolean or (r->>'paid')::boolean or (r->>'remaining')::numeric<>183.75 then raise exception 'PARTIAL_SALARY %',r;end if;
 perform public.wow_finance_service('payroll.pay',actor||cmd||jsonb_build_object('commandId',gen_random_uuid(),'employees',jsonb_build_array(jsonb_build_object('employee',worker,'box','main:USD','expected','183.75'))));
 perform public.wow_finance_service('payroll.reverse',actor||jsonb_build_object('commandId',gen_random_uuid(),'id',salary,'day','2025-02-02','reason','undo first installment'));
 r=wow_fin.salary(w,worker,'2025-01-01');
 if (r->>'paidAmount')::numeric<>183.75 or (r->>'remaining')::numeric<>50.00 or not (r->>'frozen')::boolean then raise exception 'PARTIAL_REVERSAL %',r;end if;
 perform public.wow_finance_service('finance.transfer',actor||jsonb_build_object('commandId',gen_random_uuid(),'day','2025-01-04','fromBox','main:USD','toBox','main:TRY','amount','100.00','quote',quote));
 cmd=jsonb_build_object('commandId',gen_random_uuid(),'metal','gold','kind','buy','grams','1.25','box','main:TRY','quote',metal_quote,'fxQuote',quote,'day','2025-01-04');
 r=public.wow_finance_service('metals.trade',actor||cmd);
 if (r->>'total')::numeric<>round(1.25*25.12345678*31.005,2) then raise exception 'METAL_FX %',r;end if;
 cmd=jsonb_build_object('commandId',gen_random_uuid(),'kind','vendor','id',vend,'version',0,'profile','{"name":"Vendor","active":true}'::jsonb);
 sample=jsonb_build_object('scope','finance','workspace',w,'commandId',gen_random_uuid(),'preview',true,'commands',jsonb_build_array(jsonb_build_object('action','finance.resource','data',cmd)));
 r=public.wow_finance_service('finance.restore',actor||sample);
 if exists(select from wow_fin.resources where id=vend) or (r->>'new')::int<>1 then raise exception 'RESTORE_PREVIEW';end if;
 r=public.wow_finance_service('finance.restore',actor||sample||'{"preview":false}');
 perform public.wow_finance_service('finance.restore',actor||sample||'{"preview":false}');
 if not exists(select from wow_fin.resources where id=vend) then raise exception 'RESTORE_COMMIT';end if;
 sample=jsonb_build_object('scope','finance','workspace',w,'stage',gen_random_uuid(),'start',0,'total',1,'commands',
 jsonb_build_array(jsonb_build_object('action','finance.resource','data',cmd||jsonb_build_object('commandId',gen_random_uuid(),'id',gen_random_uuid()))));
 perform public.wow_finance_service('finance.restore.stage',actor||sample);
 perform public.wow_finance_service('finance.restore.stage',actor||sample);
 r=public.wow_finance_service('finance.restore',actor||jsonb_build_object('scope','finance','workspace',w,'stage',sample->'stage','commandId',gen_random_uuid(),'preview',true));
 if (r->>'new')::int<>1 then raise exception 'STAGE_PREVIEW';end if;
 r=public.wow_finance_service('finance.restore',actor||jsonb_build_object('scope','finance','workspace',w,'stage',sample->'stage','commandId',gen_random_uuid(),'preview',false));
 if exists(select from wow_fin.imports i where i.workspace=w and i.id=(sample->>'stage')::uuid) then raise exception 'STAGE_CLEANUP';end if;
 -- Every wage model calculates from actual attendance or production.
 declare e uuid;mode text;shiftId uuid;kind text;expected numeric;profile jsonb;begin
  foreach mode in array array['daily','hourly','piece'] loop
   e=gen_random_uuid();shiftId=gen_random_uuid();profile=jsonb_build_object('name',mode,'status','active','active',true,'currency','USD','model',mode,'rate','12.50','hours','8','days',26,
    'overtimeRate','0','multiplier','1.5','lateRate','0','absence','0','box','main:USD');
   perform public.wow_finance_service('payroll.employee',actor||jsonb_build_object('commandId',gen_random_uuid(),'id',e,'kind','employee','version',0,'profile',profile));
   kind=case mode when 'piece' then 'piece' else 'half' end;
   perform public.wow_finance_service('payroll.attendance',actor||jsonb_build_object('commandId',gen_random_uuid(),'rows',jsonb_build_array(jsonb_build_object('id',shiftId,'version',0,'employee',e,
    'day','2025-01-05','kind',kind,'hours','4','lateHours','0','quantity',case when mode='piece' then '3' else '0' end))));
   expected=case mode when 'daily' then 6.25 when 'hourly' then 50 else 37.50 end;
   if (wow_fin.salary(w,e,'2025-01-01')->>'net')::numeric<>expected then raise exception 'WAGE_MODEL %',mode;end if;
  end loop;
 end;
 declare hid uuid=gen_random_uuid();person uuid=gen_random_uuid();v jsonb;begin
  perform public.wow_finance_service('finance.legacy.record',actor||jsonb_build_object('commandId',hid,'table','suppliers','sourceId',17,'record',jsonb_build_object('id',17,'name','Legacy supplier')));
  perform public.wow_finance_service('finance.resource',actor||jsonb_build_object('commandId',gen_random_uuid(),'id',person,'kind','vendor','version',0,'legacy',hid,'profile',jsonb_build_object('name','Legacy supplier','active',true)));
  v=public.wow_finance_service('finance.legacy.detail',actor||jsonb_build_object('id',hid));
  if v->'record'->>'name'<>'Legacy supplier' or not exists(select from wow_fin.legacy_rows where workspace=w and id=hid and target=to_jsonb(person)) then raise exception 'HISTORICAL_LINK';end if;
  begin perform public.wow_finance_service('finance.list',viewer||'{"tab":"legacy"}');raise exception 'FAIL';
  exception when others then if sqlerrm<>'ACCESS_DENIED' then raise;end if;end;
  cmd=jsonb_build_object('commandId',gen_random_uuid(),'kind','expense','amount','1.00','currency','USD','box','main:TRY','day','2025-01-10','fxQuote',quote,'description','Supplier charges','party',jsonb_build_object('type','vendor','id',person));
  perform public.wow_finance_service('finance.transaction',actor||cmd);
  v=public.wow_finance_service('finance.list',actor||jsonb_build_object('tab','statement','from','2025-01-11','party',jsonb_build_object('type','vendor','id',person)));
  if jsonb_array_length(v->'items')<>1 or v->'items'->0->>'kind'<>'openingBalance' or (v->'items'->0->>'balance')::numeric<>-31.01 then raise exception 'SUPPLIER_STATEMENT %',v;end if;
  v=public.wow_finance_service('finance.archive',actor||'{"scope":"all","limit":100}');
  if not exists(select from jsonb_array_elements(v->'commands') a where a->>'action'='metals.trade') or
     not exists(select from jsonb_array_elements(v->'commands') a where a->>'action'='payroll.pay') or
     not exists(select from jsonb_array_elements(v->'commands') a where a->>'action'='finance.legacy.record') then raise exception 'FULL_ARCHIVE';end if;
  v=public.wow_finance_service('finance.restore',actor||jsonb_build_object('scope','all','workspace',w,'commandId',gen_random_uuid(),'preview',true,'commands',v->'commands'));
  if (v->>'new')::int<>0 or (v->>'existing')::int<10 then raise exception 'FULL_REPLAY %',v;end if;
 end;
 declare initial uuid=gen_random_uuid();before_balance numeric=wow_fin.balance(w,'main:USD');begin
  perform public.wow_finance_service('metals.opening',actor||jsonb_build_object('commandId',initial,'metal','silver','grams','4.9999','day','2025-01-01','reference','cutover'));
  if (select sum(grams) from wow_fin.journal where workspace=w and metal='silver')<>4.9999 or wow_fin.balance(w,'main:USD')<>before_balance then raise exception 'OPENING_METAL';end if;
  begin insert into public.wow_records(workspace_id,store,record_id,payload,revision,updated_by)
   values(w,'settings',to_jsonb('cashbox-entry/finance/'||initial),jsonb_build_object('id','cashbox-entry/finance/'||initial,'legs','[]'::jsonb),1,u);raise exception 'FAIL';
   exception when others then if sqlerrm<>'ACCESS_DENIED' then raise;end if;end;
  perform public.wow_finance_service('metals.reverse',actor||jsonb_build_object('commandId',gen_random_uuid(),'id',initial,'day','2025-01-02','reason','cutover correction'));
  if (select sum(grams) from wow_fin.journal where workspace=w and metal='silver')<>0 then raise exception 'UNDO_OPENING_METAL';end if;
 end;
 r=public.wow_finance_service('payroll.list',actor||'{"tab":"attendance","limit":1,"offset":0}');
 sample=public.wow_finance_service('payroll.list',actor||'{"tab":"attendance","limit":1,"offset":1}');
 if jsonb_array_length(r->'items')<>1 or (r->>'more')::boolean is not true or r->'items'->0->'id'=sample->'items'->0->'id' then raise exception 'PAGINATION';end if;
 update public.wow_sessions set closed_at=now() where session_id=sid;
 begin perform public.wow_finance_service('finance.list',actor||'{"tab":"ledger"}');raise exception 'FAIL';
 exception when others then if sqlerrm<>'SESSION_REVOKED' then raise;end if;end;
end $$;
rollback;

-- Memory-only provider fixture. The application guard is installed after finance in production.
begin;
create schema wow_apps;
create function wow_apps.permitted(uuid,text) returns boolean language sql as $$select $2 in ('chat','accounting')$$;
create function wow_apps.require_access(uuid,text) returns void language plpgsql as $$begin
 if not wow_apps.permitted($1,$2) then raise exception 'ACCESS_DENIED';end if;end $$;

-- Piecework assertions
do $test$
declare
 w uuid=gen_random_uuid(); owner_id uuid=gen_random_uuid(); staff uuid=gen_random_uuid(); editor uuid=gen_random_uuid();
 os uuid=gen_random_uuid(); ss uuid=gen_random_uuid(); es uuid=gen_random_uuid(); emp uuid=gen_random_uuid(); emp2 uuid=gen_random_uuid();
 admin jsonb=jsonb_build_object('userId',owner_id,'sessionId',os); member jsonb=jsonb_build_object('userId',staff,'sessionId',ss,'app','chat');
 manager jsonb=jsonb_build_object('userId',editor,'sessionId',es); cmd uuid=gen_random_uuid();
 profile jsonb='{"name":"Workshop","active":true,"status":"active","model":"piece","currency":"USD","rate":"5.25","days":26,"hours":"8","start":"2024-01-01"}';
 custom jsonb='{"selfPiecework":"custom","sectionName":"Carpentry","unitName":"Door"}';
 grant_data jsonb; v jsonb; ticket jsonb; post jsonb; reply jsonb; edit jsonb; removal jsonb; bad jsonb;
 today date=(now() at time zone 'UTC')::date; pay_id uuid; payment jsonb;
 work jsonb; config jsonb; team jsonb; candidate uuid;
begin
 insert into auth.users(id) values(owner_id),(staff),(editor);
 insert into public.wow_workspaces(id,name) values(w,'Workshop test');
 insert into public.wow_accounts(id,workspace_id,login_email,username,name,role,permissions) values
 (owner_id,w,owner_id||'@wow.invalid','piece.owner','Owner','owner','{}'),
 (staff,w,staff||'@wow.invalid','piece.worker','Same name','carpentry','{}'),
 (editor,w,editor||'@wow.invalid','piece.manager','Same name','manager',array['payroll.view','payroll.edit']);
 insert into auth.sessions(id,user_id) values(os,owner_id),(ss,staff),(es,editor);
 insert into public.wow_sessions(session_id,account_id,session_version) values(os,owner_id,1),(ss,staff,1),(es,editor,1);
 if public.wow_finance_service('workerPiecework.summary',member)<>'{"enabled":false}'::jsonb then raise exception 'IMPLICIT_GRANT';end if;
 if (public.wow_finance_service('payroll.list',manager||'{"tab":"resources"}') ? 'pieceworkAccounts')
   or jsonb_array_length(public.wow_finance_service('payroll.list',admin||'{"tab":"resources"}')->'pieceworkAccounts')<>2
   then raise exception 'ACCOUNT_DIRECTORY_SCOPE';end if;
 begin perform public.wow_finance_service('payroll.list',member||'{"tab":"resources"}');raise exception 'PAYROLL_LEAK';
 exception when others then if sqlerrm<>'ACCESS_DENIED' then raise;end if;end;
 grant_data=jsonb_build_object('commandId',gen_random_uuid(),'kind','employee','id',emp,'version',0,'profile',profile||
   jsonb_build_object('rewardAccountId',staff,'selfPiecework','cnc'));
 begin perform public.wow_finance_service('payroll.employee',manager||grant_data);raise exception 'UNAUTHORIZED_BINDING';
 exception when others then if sqlerrm<>'ACCESS_DENIED' then raise;end if;end;
 perform public.wow_finance_service('payroll.employee',admin||grant_data);
 ticket=public.wow_finance_service('workerPiecework.summary',member);
 if not ticket @> '{"enabled":true,"rate":"5.25","selfPiecework":"cnc","items":[]}' or ticket ?| array['employee','accountId','rewardAccountId']
 then raise exception 'UNSAFE_SUMMARY %',ticket;end if;
 post=member||jsonb_build_object('commandId',cmd,'day',today,'quantity',3,'version',ticket->'version','note','batch');
 if not ticket @> '{"fields":{"model":"auto"},"productsAvailable":false,"productRequired":false}' then raise exception 'DEFAULT_MODEL';end if;
 if not (select relrowsecurity from pg_class where oid='wow_fin.capture_windows'::regclass)
    or has_table_privilege('anon','wow_fin.capture_windows','select')
    or has_table_privilege('authenticated','wow_fin.capture_windows','insert') or ticket->>'offlineVersion' is null
    or ticket->'offlineVersion' is distinct from public.wow_finance_service('workerPiecework.summary',member)->'offlineVersion'
    then raise exception 'CAPTURE_SCOPE';end if;
 begin
  bad=post||jsonb_build_object('day',today-4,'version',ticket->'offlineVersion');
  begin perform public.wow_finance_service('workerPiecework.record',bad);raise exception 'OUTSIDE_PERMIT';
  exception when others then if sqlerrm<>'CONFLICT' then raise;end if;end;
  update wow_fin.capture_windows set capture_day=today-4 where workspace=w and actor=staff;
  v=public.wow_finance_service('workerPiecework.record',bad);
  if v is distinct from public.wow_finance_service('workerPiecework.record',bad)
   or v->>'day'<>(today-4)::text or (select count(*) from wow_fin.attendance where workspace=w and id=cmd)<>1
   then raise exception 'OFFLINE_REPLAY';end if;
  raise exception using errcode='ZF770',message='rollback delayed capture';
 exception when sqlstate 'ZF770' then null;end;
 -- The owner's explicit requirement survives removal of the last model.
 begin
  config=jsonb_set(ticket->'fields','{model}','"required"');
  perform public.wow_finance_service('payroll.sectionFields',admin||jsonb_build_object('commandId',gen_random_uuid(),
    'selfPiecework','cnc','fields',config,'employees',jsonb_build_array(jsonb_build_object('id',emp,'version',1))));
  v=public.wow_finance_service('workerPiecework.summary',member);
  if not v @> '{"fields":{"model":"required"},"productsAvailable":false,"productRequired":true}' then raise exception 'EXPLICIT_MODEL';end if;
  begin perform public.wow_finance_service('workerPiecework.record',post||jsonb_build_object('version',v->'version'));raise exception 'NO_CATALOG_BYPASS';
  exception when others then if sqlerrm<>'CONFLICT' then raise;end if;end;
  raise exception using errcode='ZF771',message='rollback empty catalog case';
 exception when sqlstate 'ZF771' then null;end;
 begin perform public.wow_finance_service('workerPiecework.record',post||jsonb_build_object('day',today-2));raise exception 'BACKDATE';
 exception when others then if sqlerrm<>'INVALID_ATTENDANCE' then raise;end if;end;
 for bad in select value from jsonb_array_elements('[{"quantity":0},{"quantity":1.5},{"quantity":1000000},{"unit":"99"},{"employee":"other"},{"rate":"1"}]') loop
  begin perform public.wow_finance_service('workerPiecework.record',post||bad);raise exception 'BAD_INPUT %',bad;
  exception when others then if sqlerrm<>'INVALID_FINANCE_INPUT' then raise;end if;end;
 end loop;
 begin perform public.wow_finance_service('workerPiecework.record',post||'{"app":"not-an-app"}');raise exception 'APP_BYPASS';
 exception when others then if sqlerrm<>'ACCESS_DENIED' then raise;end if;end;
 reply=public.wow_finance_service('workerPiecework.record',post);
 if reply is distinct from public.wow_finance_service('workerPiecework.record',post) or
   not reply @> '{"quantity":"3","value":"15.75","unit":"5.25","selfPiecework":"cnc"}' or reply ?| array['_pieceAccount','employee']
   or (wow_fin.salary(w,emp,date_trunc('month',today)::date)->>'net')::numeric<>15.75 then raise exception 'INCORRECT_WAGE %',reply;end if;
 begin perform public.wow_finance_service('workerPiecework.record',post||'{"quantity":4}');raise exception 'DUPLICATE';
 exception when others then if sqlerrm<>'IDEMPOTENCY_MISMATCH' then raise;end if;end;
 v=public.wow_finance_service('payroll.list',admin||'{"tab":"attendance"}')->'items';
 if jsonb_array_length(v)<>1 or not v->0 @> reply or v->0 ? '_pieceAccount' then raise exception 'REVIEW %',v;end if;
 perform public.wow_finance_service('payroll.employee',admin||jsonb_build_object('id',emp,'version',1,'kind','employee',
   'commandId',gen_random_uuid(),'profile',profile||'{"rate":"6","selfPiecework":"paint"}'));
 if public.wow_finance_service('workerPiecework.record',post)<>reply then raise exception 'RETRY_PRICE_DRIFT';end if;
 post=post||jsonb_build_object('commandId',gen_random_uuid());
 begin perform public.wow_finance_service('workerPiecework.record',post);raise exception 'STALE_PRICE';
 exception when others then if sqlerrm<>'CONFLICT' then raise;end if;end;
 ticket=public.wow_finance_service('workerPiecework.summary',member);
 if ticket->'items'->0<>reply or ticket->>'selfPiecework'<>'paint' then raise exception 'CHANGED_HISTORY';end if;
 post=post||jsonb_build_object('version',ticket->'version');
 begin perform public.wow_finance_service('workerPiecework.record',post);raise exception 'MISSING_PAINT';
 exception when others then if sqlerrm<>'INVALID_FINANCE_INPUT' then raise;end if;end;
 post=post||'{"materialsUsed":[{"name":"Dolgu","kgPerPiece":"0.125"},{"name":"Son Kat","kgPerPiece":"2"}]}';
 for bad in select value from jsonb_array_elements('[{"name":"sONkAT","kgPerPiece":"1"},{"name":"Primer","kgPerPiece":"0.0012"},{"name":"Primer","kgPerPiece":"0"},{"name":"Primer","kgPerPiece":"1","totalKg":"3"}]') loop
  begin perform public.wow_finance_service('workerPiecework.record',jsonb_insert(post,'{materialsUsed,2}',bad));raise exception 'INVALID_MATERIAL_ACCEPTED';
  exception when others then if sqlerrm<>'INVALID_FINANCE_INPUT' then raise;end if;end;
 end loop;
 v=public.wow_finance_service('workerPiecework.record',post);
 if v->>'value'<>'18.00' or v#>>'{materialsUsed,0,totalKg}'<>'0.375' or v#>>'{materialsUsed,1,totalKg}'<>'6'
   then raise exception 'PAINT_PRICE %',v;end if;
 -- Run a product/section scenario in a subtransaction to keep the existing
 -- independent payroll, settlement and reassignment fixtures unchanged.
 begin
  insert into public.wow_records(workspace_id,store,record_id,payload,revision,updated_by) values
   (w,'products','7','{"id":7,"name":"Table","barcode":"TW-123","priceA":100,"pricing":"hidden","image":"wfmedia:img","costing":{"unitCostUSD":20,"materials":[{"name":"Oil","cost":42},{"name":"Primer"},{"name":"Oil"},{"name":{"cost":99}}]}}',1,owner_id),
   (w,'products','"7"','{"id":"7","name":"Seat","barcode":"ST-1","image":"https://invalid.test/bad.jpg"}',1,owner_id),
   (w,'products','8','{"id":8,"name":"Inactive","active":false}',1,owner_id),
   (w,'media','"img"',jsonb_build_object('id','img','kind','image','contentType','image/png','size',300,'storagePath',
    w::text||'/'||encode(sha256(convert_to('"img"','UTF8')),'hex')||'/'||repeat('f',64)||'.png'),1,owner_id);
  insert into public.wow_media_links(workspace_id,media_key,store,record_id) values(w,'img','products','7');
  v=public.wow_finance_service('workerPiecework.products',member||'{"search":"tw-1"}');
  if v<>'{"items":[{"id":7,"name":"Table","barcode":"TW-123"}],"more":false}'
    or jsonb_array_length(public.wow_finance_service('workerPiecework.products',member)->'items')<>2
    then raise exception 'PICKER_LEAK %',v;end if;
  insert into public.wow_records(workspace_id,store,record_id,payload,revision,updated_by)
   select w,'products',to_jsonb(n),jsonb_build_object('id',n,'name','TW-123 series','barcode','TW-123-'||n),1,owner_id
     from generate_series(-30,-1) n;
  v=public.wow_finance_service('workerPiecework.products',member||'{"search":"tw-123"}');
  if v->'items'->0->>'barcode' is distinct from 'TW-123' or v->'more' is distinct from 'true'::jsonb then raise exception 'BARCODE_FIRST';end if;
  delete from public.wow_records where workspace_id=w and store='products' and payload->>'name'='TW-123 series';
  v=public.wow_finance_service('workerPiecework.product',member||'{"productId":"7"}');
  if v->>'name'<>'Seat' or v->'image'<>'null' then raise exception 'TYPE_OR_IMAGE_CONFUSION';end if;
  v=public.wow_finance_service('workerPiecework.product',member||'{"productId":7}');
  if v-array['image','workspaceId','productVersion']<>'{"id":7,"name":"Table","materials":["Oil","Primer"]}' or
    v->>'image' is null or v->>'workspaceId'<>w::text then raise exception 'UNSAFE_PRODUCT %',v;end if;
  ticket=public.wow_finance_service('workerPiecework.summary',member);
  if not ticket @> '{"productRequired":true,"productsAvailable":true}' then raise exception 'MISSING_CATALOG';end if;
  work=post||jsonb_build_object('commandId',gen_random_uuid());
  begin perform public.wow_finance_service('workerPiecework.record',work);raise exception 'NO_MODEL';
  exception when others then if sqlerrm<>'CONFLICT' then raise;end if;end;
  work=work||jsonb_build_object('productId',7,'productVersion',v->'productVersion');
  reply=public.wow_finance_service('workerPiecework.record',work);
  if not reply @> '{"productId":7,"productName":"Table","materials":["Oil","Primer"]}' or reply ?| array['image','priceA','costing','workspaceId']
   then raise exception 'BAD_SNAPSHOT %',reply;end if;
  update public.wow_records set payload=payload||'{"name":"Other","image":"data:image/png;base64,iVBORw0KGgoAAAAN"}',revision=2
   where workspace_id=w and store='products' and record_id='7';
  if public.wow_finance_service('workerPiecework.product',member||'{"productId":7}')->>'image' is distinct from 'data:image/png;base64,iVBORw0KGgoAAAAN'
   then raise exception 'INLINE_PHOTO_LOST';end if;
  if public.wow_finance_service('workerPiecework.record',work)<>reply then raise exception 'RETRY_CHANGED_PRODUCT';end if;
  begin perform public.wow_finance_service('workerPiecework.record',work||jsonb_build_object('commandId',gen_random_uuid()));raise exception 'STALE_PRODUCT';
  exception when others then if sqlerrm<>'CONFLICT' then raise;end if;end;
  perform public.wow_finance_service('payroll.attendance',admin||jsonb_build_object('commandId',gen_random_uuid(),'rows',jsonb_build_array(jsonb_build_object(
    'id',work->'commandId','employee',emp,'kind','piece','day',today,'quantity','7','unit','6','version',1,'note','reviewed'))));
  if not exists(select from wow_fin.attendance a where a.workspace=w and a.id=(work->>'commandId')::uuid and
      a.entry @> '{"productName":"Table","materials":["Oil","Primer"],"value":"42.00"}' and a.entry#>>'{materialsUsed,0,totalKg}'='0.875')
    then raise exception 'WORK_CORRECTION_DRIFT';end if;
  config='{"model":"hidden","photo":false,"materials":"hidden","note":"required","extra":[{"label":"Layers","required":true,"type":"number"}]}';
  edit=jsonb_build_object('selfPiecework','paint','fields',config,'commandId',gen_random_uuid(),
     'employees',jsonb_build_array(jsonb_build_object('id',emp,'version',2)));
  begin perform public.wow_finance_service('payroll.sectionFields',manager||edit);raise exception 'UNAUTHORIZED_TEMPLATE';
  exception when others then if sqlerrm<>'ACCESS_DENIED' then raise;end if;end;
  begin perform public.wow_finance_service('payroll.sectionFields',admin||jsonb_set(edit,'{employees,0,version}','1'));raise exception 'STALE_TEMPLATE';
  exception when others then if sqlerrm<>'CONFLICT' then raise;end if;end;
  v=public.wow_finance_service('payroll.sectionFields',admin||edit);
  if v<>'{"count":1}' or public.wow_finance_service('payroll.sectionFields',admin||edit)<>v then raise exception 'TEMPLATE_RETRY';end if;
  ticket=public.wow_finance_service('workerPiecework.summary',member);
  if ticket->'fields'<>config or not ticket @> '{"productRequired":false,"productsAvailable":false,"rate":"6"}'
     then raise exception 'CONFIG_IGNORED';end if;
  begin perform public.wow_finance_service('workerPiecework.products',member);raise exception 'HIDDEN_PICKER';
  exception when others then if sqlerrm<>'ACCESS_DENIED' then raise;end if;end;
  work=(post-'materialsUsed')||jsonb_build_object('commandId',gen_random_uuid(),'version',ticket->'version');
  begin perform public.wow_finance_service('workerPiecework.record',work);raise exception 'MISSING_EXTRA';
  exception when others then if sqlerrm<>'INVALID_FINANCE_INPUT' then raise;end if;end;
  work=work||'{"extraValues":[{"label":"Layers","value":"2.15"}]}';
  for bad in select value from jsonb_array_elements('[{"materialsUsed":[{"name":"Oil","kgPerPiece":"1"}]},{"note":""},{"extraValues":[{"label":"Layers","value":"x"}]},{"extraValues":[{"label":"Unknown","value":"1"}]}]') loop
   begin perform public.wow_finance_service('workerPiecework.record',work||bad);raise exception 'BAD_FIELDS %',bad;
   exception when others then if sqlerrm<>'INVALID_FINANCE_INPUT' then raise;end if;end;
  end loop;
  v=public.wow_finance_service('workerPiecework.record',work);
  if v->'extraValues'<>'[{"label":"Layers","value":"2.15","type":"number"}]' then raise exception 'EXTRA_SNAPSHOT';end if;
  perform public.wow_finance_service('payroll.employee',admin||jsonb_build_object('id',emp2,'version',0,'kind','employee',
    'commandId',gen_random_uuid(),'profile',profile||jsonb_build_object('selfPiecework','paint','rewardAccountId',editor)));
  ticket=public.wow_finance_service('workerPiecework.summary',manager||'{"app":"chat"}');
  if ticket->'fields'<>config or ticket->>'rate'<>'5.25' then raise exception 'ASSIGNMENT_NOT_INHERITED';end if;
  raise exception using errcode='ZF769',message='rollback product scenario';
 exception when sqlstate 'ZF769' then null;end;
 edit=jsonb_build_object('commandId',gen_random_uuid(),'rows',jsonb_build_array(jsonb_build_object(
   'id',cmd,'employee',emp,'kind','piece','day',today,'quantity','4','unit','5.25','version',1,'note','reviewed')));
 update public.wow_accounts set permissions=array['payroll.view','payroll.edit','payroll.delete'] where id=staff;
 ss=gen_random_uuid();
 insert into auth.sessions(id,user_id) values(ss,staff);
 insert into public.wow_sessions(session_id,account_id,session_version) select ss,id,session_version from public.wow_accounts where id=staff;
 member=member||jsonb_build_object('sessionId',ss);post=post||member;
 begin perform public.wow_finance_service('payroll.employee',member||jsonb_build_object('id',emp,'version',2,'kind','employee',
   'commandId',gen_random_uuid(),'profile',profile||'{"rate":"75"}'));raise exception 'SELF_PRICE';
 exception when others then if sqlerrm not in ('ACCESS_DENIED','APP_ACCESS_DENIED') then raise;end if;end;
 begin perform public.wow_finance_service('payroll.attendance',member||edit);raise exception 'SELF_CORRECTION';
 exception when others then if sqlerrm not in ('ACCESS_DENIED','APP_ACCESS_DENIED') then raise;end if;end;
 begin perform public.wow_finance_service('payroll.attendance',admin||jsonb_set(edit,'{rows,0,unit}','"7"'));raise exception 'PRICE_REWRITE';
 exception when others then if sqlerrm<>'INVALID_ATTENDANCE' then raise;end if;end;
 perform public.wow_finance_service('payroll.attendance',manager||edit);
 if not exists(select from wow_fin.attendance where workspace=w and id=cmd and entry @> '{"selfPiecework":"cnc","value":"21.00"}')
   then raise exception 'ADMIN_REVIEW_LOST_HISTORY';end if;
 perform public.wow_finance_service('finance.transaction',admin||jsonb_build_object('commandId',gen_random_uuid(),
  'kind','income','amount','500','currency','USD','box','main:USD','day','2024-01-01','description','test'));
 payment=jsonb_build_object('commandId',gen_random_uuid(),'period',to_char(today,'YYYY-MM'),
  'day',today,'employees',jsonb_build_array(jsonb_build_object('employee',emp,'box','main:USD','expected','39.00')));
 begin perform public.wow_finance_service('payroll.pay',member||payment);raise exception 'SELF_PAYMENT';
 exception when others then if sqlerrm not in ('ACCESS_DENIED','APP_ACCESS_DENIED') then raise;end if;end;
 pay_id=(public.wow_finance_service('payroll.pay',admin||payment)#>>'{payments,0}')::uuid;
 begin perform public.wow_finance_service('workerPiecework.record',post||jsonb_build_object('commandId',gen_random_uuid()));raise exception 'PAID_PERIOD_CHANGED';
 exception when others then if sqlerrm<>'INVALID_PAID_PERIOD' then raise;end if;end;
 payment=jsonb_build_object('commandId',gen_random_uuid(),'id',pay_id,'day',today,'reason','correction');
 begin perform public.wow_finance_service('payroll.reverse',member||payment);raise exception 'SELF_REVERSAL';
 exception when others then if sqlerrm not in ('ACCESS_DENIED','APP_ACCESS_DENIED') then raise;end if;end;
 perform public.wow_finance_service('payroll.reverse',admin||payment);
 perform public.wow_finance_service('payroll.employee',admin||jsonb_build_object('id',emp,'version',2,'kind','employee',
  'commandId',gen_random_uuid(),'profile',profile||custom));
 ticket=public.wow_finance_service('workerPiecework.summary',member);
 post=(post-'materialsUsed')||jsonb_build_object('commandId',gen_random_uuid(),'version',ticket->'version','day',today);
 if not public.wow_finance_service('workerPiecework.record',post) @> custom then raise exception 'CUSTOM_MISSING';end if;
 removal=custom||jsonb_build_object('commandId',gen_random_uuid(),'employees',jsonb_build_array(jsonb_build_object('id',emp,'version',3)));
 perform public.wow_finance_service('payroll.employee',admin||jsonb_build_object('id',emp2,'version',0,'kind','employee',
   'commandId',gen_random_uuid(),'profile',profile||custom||jsonb_build_object('rewardAccountId',editor)));
 if public.wow_finance_service('workerPiecework.summary',manager||'{"app":"chat"}')->'items'<>'[]'::jsonb then raise exception 'PRIVATE_WORK_LEAK';end if;
 begin perform public.wow_finance_service('payroll.removeSection',admin||removal);raise exception 'PARTIAL_DELETE';
 exception when others then if sqlerrm<>'CONFLICT' then raise;end if;end;
 removal=jsonb_insert(removal,'{employees,1}',jsonb_build_object('id',emp2,'version',1));
 -- The owner designates an employee, never an arbitrary account or payee.
 begin
  config='{"model":"hidden","photo":false,"materials":"required","note":"optional","extra":[{"label":"Layer","type":"number","required":true}]}';
  team=removal||jsonb_build_object('commandId',gen_random_uuid(),'fields',config,'teamLeaderId',emp);
  begin perform public.wow_finance_service('payroll.sectionFields',admin||team||jsonb_build_object('teamLeaderId',staff));raise exception 'ACCOUNT_AS_LEADER';
  exception when others then if sqlerrm<>'INVALID_EMPLOYEE' then raise;end if;end;
  begin perform public.wow_finance_service('payroll.sectionFields',admin||jsonb_set(team,'{employees,1,version}','2'));raise exception 'STALE_TEAM';
  exception when others then if sqlerrm<>'CONFLICT' then raise;end if;end;
  v=public.wow_finance_service('payroll.sectionFields',admin||team);
  if v<>'{"count":2}' or v<>public.wow_finance_service('payroll.sectionFields',admin||team) then raise exception 'LEADER_RETRY';end if;
  if public.wow_finance_service('workerPiecework.summary',manager||'{"app":"chat"}')<>'{"enabled":false}' then raise exception 'DUPLICATE_MEMBER';end if;
  ticket=public.wow_finance_service('workerPiecework.summary',member);
  if ticket->'teamLeaderId' is distinct from to_jsonb(emp) or ticket->>'teamSize'<>'2' or position(emp2::text in ticket::text)>0
    or position(editor::text in ticket::text)>0 then raise exception 'ROSTER_LEAK %',ticket;end if;
  foreach candidate in array array[emp,emp2] loop
   bad=jsonb_build_object('id',gen_random_uuid(),'employee',candidate,'kind','piece','day',today,'quantity','1','unit','5.25','version',0);
   begin perform public.wow_finance_service('payroll.attendance',admin||jsonb_build_object('commandId',gen_random_uuid(),'rows',jsonb_build_array(
     jsonb_set(bad,'{kind}','"present"'),bad||jsonb_build_object('id',gen_random_uuid()))));raise exception 'MANUAL_TEAM_PIECE';
   exception when others then if sqlerrm<>'ACCESS_DENIED' then raise;end if;end;
   if exists(select from wow_fin.attendance a where a.workspace=w and a.id=(bad->>'id')::uuid) then raise exception 'PARTIAL_TEAM_BATCH';end if;
   perform public.wow_finance_service('payroll.attendance',admin||jsonb_build_object('commandId',gen_random_uuid(),'rows',jsonb_build_array(
      jsonb_set(bad,'{kind}','"present"'))));
   begin perform public.wow_finance_service('payroll.attendance',admin||jsonb_build_object('commandId',gen_random_uuid(),'rows',jsonb_build_array(
     jsonb_set(bad,'{version}','1'))));raise exception 'CONVERTED_TO_TEAM_PIECE';
   exception when others then if sqlerrm<>'ACCESS_DENIED' then raise;end if;end;
  end loop;
  work=post||jsonb_build_object('commandId',gen_random_uuid(),'version',ticket->'version')||
    '{"materialsUsed":[{"name":"Oil","kgPerPiece":"0.125"}],"extraValues":[{"label":"Layer","value":"3"}]}';
  begin perform public.wow_finance_service('workerPiecework.record',work||manager);raise exception 'MEMBER_POSTED';
  exception when others then if sqlerrm<>'ACCESS_DENIED' then raise;end if;end;
  reply=public.wow_finance_service('workerPiecework.record',work);
  if reply->'teamLeaderId' is distinct from to_jsonb(emp) or reply->>'value'<>'15.75'
    or public.wow_finance_service('workerPiecework.record',work)<>reply
    or (wow_fin.salary(w,emp2,date_trunc('month',today)::date)->>'net')::numeric<>0
    then raise exception 'TEAM_WAGE %',reply;end if;
  -- A company employee/client cannot write the private ledger directly,
  -- obtain a coworker's statement or include these payments in company cash.
  declare
   month_start date=date_trunc('month',today)::date;
   query jsonb=member||jsonb_build_object('period',to_char(today,'YYYY-MM'),'employeeId',emp2);
   review jsonb=query||admin||jsonb_build_object('leaderId',emp,'app','accounting');
   prev_query jsonb=query||jsonb_build_object('period',to_char(month_start-1,'YYYY-MM'));
   read_op text='workerPiecework.team';write_op text='workerPiecework.teamRecord';
   state jsonb;req jsonb;baseline jsonb;variant jsonb;earn_id uuid;adv_id uuid;payment_id uuid;initial_ticket jsonb;
   before_cash numeric=wow_fin.balance(w,'main:USD');before_leader jsonb=wow_fin.salary(w,emp,month_start);
   before_worker jsonb=wow_fin.salary(w,emp2,month_start);
   before_counts bigint[] =array[(select count(*) from wow_fin.receipts),(select count(*) from wow_fin.attendance),
     (select count(*) from wow_fin.slips),(select count(*) from wow_fin.journal),(select count(*) from wow_fin.legs)];
  begin
   if not (select relrowsecurity from pg_class where oid='wow_fin.team_ledger'::regclass)
    or has_table_privilege('anon','wow_fin.team_ledger','select') or has_table_privilege('authenticated','wow_fin.team_ledger','insert')
    or has_function_privilege('authenticated','wow_fin.team_payroll(text,jsonb)','execute') then raise exception 'TEAM_DIRECT_GRANT';end if;
   state=public.wow_finance_service(read_op,query);
   if not state @> '{"readOnly":false,"production":"15.75","members":[{"active":true,"rate":null,"model":null,"balance":"0.00"}],"items":[]}'
    or jsonb_array_length(state->'members')<>1 or state#>>'{members,0,id}'<>emp2::text
    or state::text like '%'||editor::text||'%' or state::text like '%5.25%'
    or public.wow_finance_service(read_op,review)->>'readOnly'<>'true' then raise exception 'UNSAFE_TEAM %',state;end if;
   for variant in select value from jsonb_array_elements(jsonb_build_array(query||manager,query||admin,
      query||jsonb_build_object('leaderId',emp),query||'{"app":"mark"}',query||jsonb_build_object('employeeId',emp),
      query||jsonb_build_object('employeeId',gen_random_uuid()),review||jsonb_build_object('leaderId',emp2))) loop
    begin perform public.wow_finance_service(read_op,variant);raise exception 'UNAUTHORIZED_TEAM_READ %',variant;
    exception when others then if sqlerrm<>'ACCESS_DENIED' then raise;end if;end;
   end loop;
   begin perform public.wow_finance_service(read_op,query||jsonb_build_object('sessionId',es));raise exception 'WRONG_SESSION';
   exception when others then if sqlerrm<>'AUTH_REQUIRED' then raise;end if;end;
   baseline=query||jsonb_build_object('day',today,'note','','commandId',gen_random_uuid(),'version',state->'version');
   req=baseline||'{"kind":"rate","model":"piece","rate":"2.01"}';
   foreach variant in array array[req||admin||jsonb_build_object('leaderId',emp),req||manager,
    req||jsonb_build_object('employeeId',emp),req||jsonb_build_object('employeeId',gen_random_uuid())] loop
    begin perform public.wow_finance_service(write_op,variant);raise exception 'TEAM_WRITE_BYPASS';
    exception when others then if sqlerrm<>'ACCESS_DENIED' then raise;end if;end;
   end loop;
   for variant in select value from jsonb_array_elements(jsonb_build_array(req||'{"rate":"0"}',req||'{"rate":"1.234"}',
    req||'{"rate":"10000000000"}',req||'{"rate":1}',req||'{"model":"hourly"}',req||'{"amount":"7"}',
    req||jsonb_build_object('day',month_start-1),req||jsonb_build_object('day',today+2,'period',to_char(today+2,'YYYY-MM')),
    req||jsonb_build_object('note',repeat('x',501)),baseline||'{"kind":"earn","quantity":2}',baseline||'{"kind":"payment","amount":"-1"}'
    )) loop
    begin perform public.wow_finance_service(write_op,variant);raise exception 'TEAM_BAD_PAYLOAD %',variant;
    exception when others then if sqlerrm<>'INVALID_FINANCE_INPUT' then raise;end if;end;
   end loop;
   initial_ticket=state->'version';
   begin
    perform public.wow_finance_service('payroll.attendance',admin||jsonb_build_object('commandId',gen_random_uuid(),
     'rows',jsonb_build_array(jsonb_build_object('id',work->'commandId','employee',emp,'kind','piece','day',today,
          'quantity','4','unit','5.25','version',1))));
    if public.wow_finance_service(read_op,query)->>'production'<>'21.00' then raise exception 'TEAM_PRODUCTION_CHANGE';end if;
    begin perform public.wow_finance_service(write_op,req);raise exception 'TEAM_STALE_PRODUCTION';
    exception when others then if sqlerrm<>'CONFLICT' then raise;end if;end;
    raise exception using errcode='ZF776',message='rollback changed production';
   exception when sqlstate 'ZF776' then null;end;
   req=prev_query||jsonb_build_object('day',month_start-1,'note','','commandId',gen_random_uuid(),
     'version',public.wow_finance_service(read_op,prev_query)->'version')||'{"kind":"rate","model":"daily","rate":"8.50"}';
   if public.wow_finance_service(write_op,req)<>jsonb_build_object('id',req->'commandId')
     or public.wow_finance_service(write_op,req)<>jsonb_build_object('id',req->'commandId') then raise exception 'TEAM_RETRY';end if;
   begin perform public.wow_finance_service(write_op,req||'{"rate":"2"}');raise exception 'TEAM_RETRY_ALTERED';
   exception when others then if sqlerrm<>'IDEMPOTENCY_MISMATCH' then raise;end if;end;
   begin perform public.wow_finance_service(write_op,baseline||'{"kind":"earn","quantity":1}');raise exception 'TEAM_STALE';
   exception when others then if sqlerrm<>'CONFLICT' then raise;end if;end;
   state=public.wow_finance_service(read_op,query);
   if state->'version'=initial_ticket or not state @> '{"members":[{"model":"daily","rate":"8.50","openingModel":"daily","openingRate":"8.50"}],"items":[]}'
    then raise exception 'TEAM_OPENING %',state;end if;
   for variant in select value from jsonb_array_elements('[
    {"kind":"earn","quantity":1},{"kind":"rate","model":"monthly","rate":"90.00"},{"kind":"earn","quantity":1},
    {"kind":"rate","model":"piece","rate":"2.01"},{"kind":"earn","quantity":3},{"kind":"payment","amount":"2.00"},
    {"kind":"advance","amount":"105.00"}]') loop
    state=public.wow_finance_service(read_op,query);
    req=baseline||variant||jsonb_build_object('version',state->'version','commandId',gen_random_uuid());
    perform public.wow_finance_service(write_op,req);
    perform public.wow_finance_service(write_op,req);
    v=public.wow_finance_service(read_op,query);
    if v->'scopeVersion' is null or v->'scopeVersion' is distinct from state->'scopeVersion'
      or v#>'{members,0,lastCommandId}' is distinct from req->'commandId'
      or not public.wow_finance_service(read_op,query-'employeeId')->'offlineItems' @>
        jsonb_build_array(jsonb_build_object('id',req->'commandId','employeeId',emp2)) then raise exception 'TEAM_OFFLINE_BASE';end if;
    if variant->>'kind'='earn' and variant->>'quantity'='1' then
     req=req||jsonb_build_object('version',public.wow_finance_service(read_op,query)->'version','commandId',gen_random_uuid());
     begin perform public.wow_finance_service(write_op,req);raise exception 'TEAM_DUPLICATE_EARNING';
     exception when others then if sqlerrm<>'CONFLICT' then raise;end if;end;
     begin perform public.wow_finance_service(write_op,req||'{"quantity":2}');raise exception 'TEAM_MULTIPLE_DAYS';
     exception when others then if sqlerrm<>'INVALID_FINANCE_INPUT' then raise;end if;end;
    elsif variant->>'kind'='earn' then earn_id=(req->>'commandId')::uuid;
    elsif variant->>'kind'='payment' then payment_id=(req->>'commandId')::uuid;
    elsif variant->>'kind'='advance' then adv_id=(req->>'commandId')::uuid;end if;
   end loop;
   state=public.wow_finance_service(read_op,query);
   if not state @> '{"members":[{"rate":"2.01","earned":"104.53","paid":"107.00","balance":"-2.47"}],"items":[{"kind":"earn","model":"piece","quantity":3,"rate":"2.01","amount":"6.03"}]}'
    or state#>>'{items,0,id}'<>adv_id::text or jsonb_array_length(state->'items')<>7
    or public.wow_finance_service(read_op,query-'employeeId')->'items'<>'[]'::jsonb
    or public.wow_finance_service(read_op,review)->'items'<>state->'items' then raise exception 'TEAM_TOTALS %',state;end if;
   foreach variant in array array['{"quantity":0}'::jsonb,'{"quantity":1.5}','{"quantity":1000000}',
    '{"quantity":1,"amount":"200"}','{"quantity":1,"rate":"5"}'] loop
    begin perform public.wow_finance_service(write_op,baseline||'{"kind":"earn"}'||variant||jsonb_build_object('version',state->'version'));
     raise exception 'BAD_TEAM_EARN';
    exception when others then if sqlerrm<>'INVALID_FINANCE_INPUT' then raise;end if;end;
   end loop;
   begin perform public.wow_finance_service(write_op,baseline||jsonb_build_object('version',state->'version',
    'kind','void','targetId',state#>'{items,3,id}'));raise exception 'TEAM_VOID_RATE';
   exception when others then if sqlerrm<>'CONFLICT' then raise;end if;end;
   begin perform public.wow_finance_service(write_op,prev_query||jsonb_build_object('version',public.wow_finance_service(read_op,prev_query)->'version',
     'commandId',gen_random_uuid(),'day',month_start-1,'kind','void','targetId',payment_id,'note','wrong month'));raise exception 'TEAM_VOID_MONTH';
   exception when others then if sqlerrm<>'CONFLICT' then raise;end if;end;
   foreach variant in array array[to_jsonb(adv_id),to_jsonb(payment_id),to_jsonb(earn_id)] loop
    req=baseline||jsonb_build_object('version',state->'version','commandId',gen_random_uuid(),'kind','void','targetId',variant,'note','fix');
    perform public.wow_finance_service(write_op,req);
    state=public.wow_finance_service(read_op,query);
    if state#>'{items,0,targetId}'<>variant or not state->'items' @> jsonb_build_array(jsonb_build_object('id',variant,'voided',true))
      then raise exception 'TEAM_VOID_HISTORY';end if;
    begin perform public.wow_finance_service(write_op,req||jsonb_build_object('version',state->'version','commandId',gen_random_uuid()));
      raise exception 'TEAM_DOUBLE_VOID';
    exception when others then if sqlerrm<>'CONFLICT' then raise;end if;end;
   end loop;
   if not state @> '{"members":[{"balance":"98.50","paid":"0.00","earned":"98.50"}]}' or jsonb_array_length(state->'items')<>10
    or before_cash<>wow_fin.balance(w,'main:USD') or before_leader<>wow_fin.salary(w,emp,month_start)
    or before_worker<>wow_fin.salary(w,emp2,month_start)
    or before_counts<>array[(select count(*) from wow_fin.receipts),(select count(*) from wow_fin.attendance),
     (select count(*) from wow_fin.slips),(select count(*) from wow_fin.journal),(select count(*) from wow_fin.legs)]
     then raise exception 'TEAM_COMPANY_EFFECT %',state;end if;
   begin
    update public.wow_accounts set status='suspended' where id=editor;
    if public.wow_finance_service(read_op,query)#>>'{members,0,active}'<>'false' then raise exception 'DISABLED_WORKER';end if;
    begin perform public.wow_finance_service(write_op,req);raise exception 'DISABLED_TEAM_RETRY';
    exception when others then if sqlerrm<>'ACCESS_DENIED' then raise;end if;end;
    raise exception using errcode='ZF773',message='rollback disabled account';
   exception when sqlstate 'ZF773' then null;end;
   begin
    perform public.wow_finance_service('payroll.employee',admin||jsonb_build_object('id',emp2,'version',2,'kind','employee',
     'commandId',gen_random_uuid(),'profile',profile||'{"selfPiecework":"paint"}'));
    if public.wow_finance_service(read_op,query-'employeeId')->'members'<>'[]'::jsonb
      or not public.wow_finance_service(read_op,review) @> '{"members":[{"active":false,"balance":"98.50"}]}'
      then raise exception 'TEAM_MOVED_HISTORY';end if;
    begin perform public.wow_finance_service(write_op,req);raise exception 'TEAM_MOVED_RETRY';
    exception when others then if sqlerrm<>'ACCESS_DENIED' then raise;end if;end;
    perform public.wow_finance_service('payroll.employee',admin||jsonb_build_object('id',emp2,'version',3,'kind','employee',
     'commandId',gen_random_uuid(),'profile',profile||custom));
    if public.wow_finance_service(read_op,query)->'version'=state->'version' then raise exception 'UNCHANGED_TEAM_VERSION';end if;
    begin perform public.wow_finance_service(write_op,baseline||jsonb_build_object('commandId',gen_random_uuid(),
      'version',state->'version','kind','payment','amount','98.50'));raise exception 'TEAM_CHANGED_RATE_WINDOW';
    exception when others then if sqlerrm<>'CONFLICT' then raise;end if;end;
    raise exception using errcode='ZF774',message='rollback worker transfer';
   exception when sqlstate 'ZF774' then null;end;
   declare replacement uuid=gen_random_uuid();fresh jsonb;begin
    insert into auth.users(id) values(replacement);
    insert into public.wow_accounts(id,workspace_id,login_email,username,name,role,permissions) values
      (replacement,w,replacement||'@wow.invalid','piece.replacement','New member','carpentry','{}');
    perform public.wow_finance_service('payroll.employee',admin||jsonb_build_object('id',emp2,'version',2,'kind','employee',
      'commandId',gen_random_uuid(),'profile',profile||custom||jsonb_build_object('rewardAccountId',replacement)));
    fresh=public.wow_finance_service(read_op,query);
    if not fresh @> '{"members":[{"balance":"0.00","rate":null,"openingRate":null}],"items":[]}' then raise exception 'RELINKED_MEMBER_HISTORY';end if;
    begin perform public.wow_finance_service(write_op,req);raise exception 'RELINKED_MEMBER_RETRY';
    exception when others then if sqlerrm<>'IDEMPOTENCY_MISMATCH' then raise;end if;end;
    begin perform public.wow_finance_service(write_op,baseline||jsonb_build_object('commandId',gen_random_uuid(),
      'version',fresh->'version','kind','void','targetId',state#>'{items,8,id}'));raise exception 'RELINKED_MEMBER_VOID';
    exception when others then if sqlerrm<>'CONFLICT' then raise;end if;end;
    raise exception using errcode='ZF775',message='rollback reassignment';
   exception when sqlstate 'ZF775' then null;end;
  end;
  edit=jsonb_build_object('id',work->'commandId','employee',emp,'kind','piece','day',today,'quantity','80','unit','5.25','version',1);
  begin perform public.wow_finance_service('payroll.attendance',manager||jsonb_build_object('commandId',gen_random_uuid(),'rows',jsonb_build_array(edit)));
   raise exception 'TEAMMATE_QUANTITY_BYPASS';
  exception when others then if sqlerrm<>'ACCESS_DENIED' then raise;end if;end;
  begin perform public.wow_finance_service('payroll.employee',manager||jsonb_build_object('id',emp,'version',4,'kind','employee',
    'commandId',gen_random_uuid(),'profile',profile||'{"rate":"500"}'));raise exception 'TEAMMATE_RATE_BYPASS';
  exception when others then if sqlerrm<>'ACCESS_DENIED' then raise;end if;end;
  for bad in select value from jsonb_array_elements('[{"active":false},{"status":"inactive"},{"selfPiecework":null},{"selfPiecework":"paint"},{"rewardAccountId":null}]') loop
   begin perform public.wow_finance_service('payroll.employee',admin||jsonb_build_object('id',emp,'version',4,'kind','employee',
     'commandId',gen_random_uuid(),'profile',profile||custom||bad));raise exception 'ORPHAN_TEAM %',bad;
   exception when others then if sqlerrm<>'CONFLICT' then raise;end if;end;
  end loop;
  perform public.wow_finance_service('payroll.employee',admin||jsonb_build_object('id',emp2,'version',2,'kind','employee',
    'commandId',gen_random_uuid(),'profile',profile||'{"selfPiecework":"paint"}'));
  if public.wow_finance_service('workerPiecework.summary',manager||'{"app":"chat"}') ? 'teamLeaderId'
     or public.wow_finance_service('workerPiecework.summary',member)->>'teamSize'<>'1' then raise exception 'DETACH_MEMBER';end if;
  perform public.wow_finance_service('payroll.employee',admin||jsonb_build_object('id',emp2,'version',3,'kind','employee',
    'commandId',gen_random_uuid(),'profile',profile||custom||'{"rate":"7.00"}'));
  if public.wow_finance_service('workerPiecework.summary',manager||'{"app":"chat"}')<>'{"enabled":false}' then raise exception 'TEAM_NOT_INHERITED';end if;
  team=(team-'teamLeaderId')||jsonb_build_object('commandId',gen_random_uuid(),'employees',jsonb_build_array(
   jsonb_build_object('id',emp,'version',4),jsonb_build_object('id',emp2,'version',4)));
  perform public.wow_finance_service('payroll.sectionFields',admin||team);
  if public.wow_finance_service('workerPiecework.summary',member)->'teamLeaderId' is distinct from to_jsonb(emp) then raise exception 'IMPLICIT_TEAM_REMOVAL';end if;
  team=jsonb_set(jsonb_set(team,'{employees,0,version}','5'),'{employees,1,version}','5')||jsonb_build_object('commandId',gen_random_uuid(),'teamLeaderId',emp2);
  perform public.wow_finance_service('payroll.sectionFields',admin||team);
  ticket=public.wow_finance_service('workerPiecework.summary',manager||'{"app":"chat"}');
  if ticket->'teamLeaderId' is distinct from to_jsonb(emp2) or ticket->>'rate'<>'7.00' or ticket->'items'<>'[]'
   or public.wow_finance_service('workerPiecework.summary',member)<>'{"enabled":false}' then raise exception 'HANDOVER %',ticket;end if;
  begin perform public.wow_finance_service('workerPiecework.team',member||jsonb_build_object('period',to_char(today,'YYYY-MM')));
    raise exception 'FORMER_LEADER_READ';
  exception when others then if sqlerrm<>'ACCESS_DENIED' then raise;end if;end;
  if not public.wow_finance_service('workerPiecework.team',admin||jsonb_build_object('app','accounting','period',to_char(today,'YYYY-MM'),
    'leaderId',emp,'employeeId',emp2)) @> '{"readOnly":true,"members":[{"active":false,"balance":"98.50"}]}'
    or not public.wow_finance_service('workerPiecework.team',manager||jsonb_build_object('app','chat','period',to_char(today,'YYYY-MM')))
      @> '{"members":[{"rate":null,"balance":"0.00"}]}' then raise exception 'LEADER_TRANSFER_LEDGER';end if;
  begin perform public.wow_finance_service('workerPiecework.record',work||jsonb_build_object('commandId',gen_random_uuid()));raise exception 'OLD_LEADER';
  exception when others then if sqlerrm<>'ACCESS_DENIED' then raise;end if;end;
  edit=jsonb_build_object('id',work->'commandId','employee',emp,'kind','piece','day',today,'quantity','8','unit','5.25','version',1);
  perform public.wow_finance_service('payroll.attendance',admin||jsonb_build_object('commandId',gen_random_uuid(),'rows',jsonb_build_array(edit)));
  if not exists(select from wow_fin.attendance a where a.workspace=w and a.id=(work->>'commandId')::uuid and a.employee=emp
      and a.entry->'teamLeaderId'=to_jsonb(emp) and a.entry->>'value'='42.00' and a.entry#>>'{materialsUsed,0,totalKg}'='1.000'
      and a.entry#>>'{extraValues,0,value}'='3') then raise exception 'LEADER_HISTORY_LOST';end if;
  team=jsonb_set(jsonb_set(team,'{employees,0,version}','6'),'{employees,1,version}','6')||jsonb_build_object('commandId',gen_random_uuid(),'teamLeaderId',null);
  perform public.wow_finance_service('payroll.sectionFields',admin||team);
  if public.wow_finance_service('workerPiecework.summary',member)->>'enabled'<>'true'
   or public.wow_finance_service('workerPiecework.summary',manager||'{"app":"chat"}') ? 'teamLeaderId' then raise exception 'TEAM_NOT_CLEARED';end if;
  team=jsonb_set(jsonb_set(team,'{employees,0,version}','7'),'{employees,1,version}','7')||jsonb_build_object('commandId',gen_random_uuid(),'teamLeaderId',emp);
  perform public.wow_finance_service('payroll.sectionFields',admin||team);
  team=jsonb_set(jsonb_set(team,'{employees,0,version}','8'),'{employees,1,version}','8')||jsonb_build_object('commandId',gen_random_uuid());
  perform public.wow_finance_service('payroll.removeSection',admin||(team-array['fields','teamLeaderId']));
  if exists(select from wow_fin.resources r where r.workspace=w and r.profile ? 'teamLeaderId') then raise exception 'STALE_TEAM_TAG';end if;
  raise exception using errcode='ZF770',message='rollback team scenario';
 exception when sqlstate 'ZF770' then null;end;
 begin perform public.wow_finance_service('payroll.removeSection',manager||removal);raise exception 'NON_OWNER_DELETE';
 exception when others then if sqlerrm<>'ACCESS_DENIED' then raise;end if;end;
 v=public.wow_finance_service('payroll.removeSection',admin||removal);
 if v<>'{"count":2}' or v<>public.wow_finance_service('payroll.removeSection',admin||removal)
   or public.wow_finance_service('workerPiecework.summary',member)<>'{"enabled":false}'
   or not exists(select from wow_fin.resources r where workspace=w and id=emp and version=4 and r.profile->>'rewardAccountId'=staff::text)
   or not exists(select from wow_fin.attendance where workspace=w and id=(post->>'commandId')::uuid and entry @> custom)
   then raise exception 'REMOVE_SECTION_DAMAGED_LEDGER';end if;
 -- Swap the linked accounts. emp2 reaches version 3 with the same price and
 -- labels as emp had at submission, so a bare resource version would be unsafe.
 perform public.wow_finance_service('payroll.employee',admin||jsonb_build_object('id',emp,'version',4,'kind','employee',
   'commandId',gen_random_uuid(),'profile',profile||'{"rewardAccountId":null}'));
 perform public.wow_finance_service('payroll.employee',admin||jsonb_build_object('id',emp2,'version',2,'kind','employee',
   'commandId',gen_random_uuid(),'profile',profile||custom||jsonb_build_object('rewardAccountId',staff)));
 perform public.wow_finance_service('payroll.employee',admin||jsonb_build_object('id',emp,'version',5,'kind','employee',
   'commandId',gen_random_uuid(),'profile',profile||custom||jsonb_build_object('rewardAccountId',editor)));
 if public.wow_finance_service('workerPiecework.summary',manager||'{"app":"chat"}')->'items'<>'[]'::jsonb
   then raise exception 'PREVIOUS_WORKER_HISTORY_LEAK';end if;
 begin perform public.wow_finance_service('workerPiecework.record',post||jsonb_build_object('commandId',gen_random_uuid()));raise exception 'STALE_ACCOUNT_BINDING';
 exception when others then if sqlerrm<>'CONFLICT' then raise;end if;end;
 begin perform public.wow_finance_service('workerPiecework.record',post);raise exception 'REPLAY_ON_NEW_BINDING';
 exception when others then if sqlerrm<>'IDEMPOTENCY_MISMATCH' then raise;end if;end;
 begin perform public.wow_finance_service('payroll.remove',member||jsonb_build_object('id',cmd,'commandId',gen_random_uuid(),'version',2));
  raise exception 'FORMER_WORKER_DELETE';
 exception when others then if sqlerrm not in ('ACCESS_DENIED','APP_ACCESS_DENIED') then raise;end if;end;
 update public.wow_sessions set closed_at=now() where session_id=ss;
 begin perform public.wow_finance_service('workerPiecework.summary',member);raise exception 'EXPIRED';
 exception when others then if sqlerrm<>'SESSION_REVOKED' then raise;end if;end;
end $test$;
rollback;
