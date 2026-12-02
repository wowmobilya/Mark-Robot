import { createHash } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { resolve, relative, isAbsolute } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../', import.meta.url));
const origin = 'https://markrobot.wowfurniture.com.tr/';
const files = process.argv.slice(2);
if (!files.length) files.push('index.html', 'platform/index.html', 'sw.js', 'release-notes.js');
function digest(source) {
  return createHash('sha256').update(source.replace(/\r\n/g, '\n')).digest('hex');
}
for (const name of files) {
  try {
    const local = resolve(root, name);
    const path = relative(root, local);
    if (path.startsWith('..') || isAbsolute(path) || !/\.(html|js|css|mjs|json)$/i.test(path)) throw Error('Expected a project text asset');
    const url = new URL(path.split(/[\\/]/).map(encodeURIComponent).join('/'), origin);
    url.searchParams.set('verify', String(Date.now()));
    const response = await fetch(url, { signal: AbortSignal.timeout(20000), redirect: 'error' });
    if (!response.ok) throw Error('HTTP ' + response.status);
    if (digest(await response.text()) !== digest(await readFile(local, 'utf8'))) throw Error('Content differs');
    console.log('Verified', name);
  } catch (error) {
    console.error(name, error.message);
    process.exitCode = 1;
  }
}
