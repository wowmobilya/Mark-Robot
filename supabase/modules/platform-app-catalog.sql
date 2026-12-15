-- Generated from install manifests. New applications require explicit activation.
begin;
update wow_apps.catalog set listed=false where listed;
insert into wow_apps.catalog(app_id,listed,initially_enabled) values
  ('mark',true,true),
  ('chat',true,true),
  ('showroom',true,true),
  ('accounting',true,true),
  ('management',true,false)
on conflict (app_id) do update set listed=true;
commit;
