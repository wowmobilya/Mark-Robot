import { readFile, writeFile } from 'node:fs/promises';

const sqlRoot = new URL('../supabase/', import.meta.url);
const development = 'ghpcpfqxdpgufvpplwwc';
const readSql = path => readFile(new URL(path, sqlRoot), 'utf8');

export async function buildDevelopmentSql(projectRef) {
  if (projectRef !== development) throw new Error('Only Mark Development is allowed.');
  const manifest = JSON.parse(await readSql('release.json'));
  const modules = [...manifest.migrations,
    'modules/chat-presence.sql',
    'modules/platform-usage-meter.sql',
    'modules/smart-tasks.sql',
    'modules/furniture-scanner.sql'
  ];
  const blocks = await Promise.all(modules.map(async name => {
    const sql = (await readSql(name))
      .replaceAll(manifest.projectRef, development)
      // The source files wrap their own work. Here the caller owns one transaction.
      .replace(/^(begin|commit);[\t ]*\r?$/gim, '');
    return '-- Source: '+name+'\n'+sql;
  }));
  const before = `do $mark_dev_guard$
begin
  if exists(select from auth.users) or exists(select from public.wow_accounts)
    or exists(select from public.wow_workspaces) or exists(select from vault.secrets) then
    raise exception 'Expected the isolated empty development database with an empty Vault';
  end if;
end $mark_dev_guard$;`;
  const after = `select cron.alter_job(jobid, active := false)
from cron.job where active and jobname like 'wow-%';
do $mark_dev_verify$
begin
  if to_regprocedure('wow_collab.shared_file(uuid,uuid,uuid)') is null
    or to_regprocedure('public.wow_chat_service(text,jsonb)') is null
    or to_regclass('public.smart_tasks') is null
    or exists (select from cron.job where active and jobname like 'wow-%') then
    raise exception 'Development contracts or outbound-job isolation did not verify';
  end if;
end $mark_dev_verify$;`;
  return [before,...blocks,after].join('\n\n')+'\n';
}

if (process.argv[2] === '--write') {
  const [, , , projectRef, output] = process.argv;
  if (!output) throw new Error('Pass the development project ref and a local output file.');
  await writeFile(output, await buildDevelopmentSql(projectRef), {flag:'wx'});
}
