import { build } from 'esbuild';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { readFile, readdir, writeFile } from 'node:fs/promises';

const base = dirname(fileURLToPath(import.meta.url));
const result = await build({
  absWorkingDir:base, entryPoints:{'shortcut-guide.web':'shortcut-guide.jsx','floating-picker.web':'anchor-picker.js'}, outdir:'..', outExtension:{'.js':'.mjs'},
  bundle:true, minify:true, format:'esm', target:'es2020', metafile:true, jsx:'automatic',
  alias:{'react-native':'react-native-web'}, define:{'process.env.NODE_ENV':'"production"'},
  banner:{js:'/* Bundled third-party licenses: shortcut-guide.LICENSE.txt */'}
});
const packages = new Set();
for (const output of Object.values(result.metafile.outputs)) for (const [input,{bytesInOutput}] of Object.entries(output.inputs)) {
  if (!bytesInOutput) continue;
  const name = input.match(/^node_modules\/((?:@[^/]+\/)?[^/]+)/)?.[1];
  if (name) packages.add(name);
}
const licenses = [];
for (const name of [...packages].sort()) {
  const dir = join(base,'node_modules',name);
  const file = (await readdir(dir)).find(entry => /^licen[sc]e(?:\.(txt|md))?$/i.test(entry));
  const licensePath=file?join(dir,file):name==='@react-native/normalize-colors'?join(base,'normalize-colors.LICENSE.txt'):name==='react-remove-scroll-bar'?join(base,'react-remove-scroll-bar.LICENSE.txt'):null;
  if (!licensePath) throw Error('Missing license for '+name);
  const license = (await readFile(licensePath,'utf8')).replace(/\r\n?/g,'\n').trim();
  licenses.push(name+'\n'+license);
}
await writeFile(join(base,'../shortcut-guide.LICENSE.txt'), licenses.join('\n\n')+'\n');
