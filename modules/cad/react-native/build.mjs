import { build } from 'esbuild';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { readFile, readdir, writeFile } from 'node:fs/promises';

const base = dirname(fileURLToPath(import.meta.url));
const result = await build({
  absWorkingDir:base, entryPoints:['shortcut-guide.jsx'], outfile:'../shortcut-guide.web.mjs',
  bundle:true, minify:true, format:'esm', target:'es2020', metafile:true, jsx:'automatic',
  alias:{'react-native':'react-native-web'}, define:{'process.env.NODE_ENV':'"production"'},
  banner:{js:'/* Bundled third-party licenses: shortcut-guide.LICENSE.txt */'}
});
const packages = new Set();
for (const [input,{bytesInOutput}] of Object.entries(Object.values(result.metafile.outputs)[0].inputs)) {
  if (!bytesInOutput) continue;
  const name = input.match(/^node_modules\/((?:@[^/]+\/)?[^/]+)/)?.[1];
  if (name) packages.add(name);
}
const licenses = [];
for (const name of [...packages].sort()) {
  const dir = join(base,'node_modules',name);
  const file = (await readdir(dir)).find(entry => /^licen[sc]e(?:\.(txt|md))?$/i.test(entry));
  const licensePath=file?join(dir,file):name==='@react-native/normalize-colors'?join(base,'normalize-colors.LICENSE.txt'):null;
  if (!licensePath) throw Error('Missing license for '+name);
  licenses.push(name+'\n'+(await readFile(licensePath,'utf8')).trim());
}
await writeFile(join(base,'../shortcut-guide.LICENSE.txt'), licenses.join('\n\n')+'\n');
