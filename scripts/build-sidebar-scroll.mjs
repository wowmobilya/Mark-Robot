// compute-scroll-into-view 4.0.0, MIT. https://github.com/scroll-into-view/compute-scroll-into-view
// The local deferred script precedes ui-navigation.js in index.html. The worker
// precaches it and the Android startup pack embeds the same code and notice.
// Rebuild the browser-only helper from the pinned npm source using esbuild 0.28.2.
// Set ESBUILD_BINARY_PATH to the development kit binary when it is not on PATH.
import {execFileSync} from 'node:child_process';
import {mkdirSync, readFileSync, writeFileSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import {join} from 'node:path';

const root=fileURLToPath(new URL('../',import.meta.url));
const packageDir=join(root,'node_modules','compute-scroll-into-view');
const output=join(root,'vendor','compute-scroll-into-view-4.0.0');
const meta=JSON.parse(readFileSync(join(packageDir,'package.json'),'utf8'));
if(meta.version!=='4.0.0'||meta.license!=='MIT')throw Error('Review the new scroll package before bundling');
const esbuild=process.env.ESBUILD_BINARY_PATH||'esbuild';
const run=(args,input)=>execFileSync(esbuild,args,{cwd:root,input,encoding:'utf8',windowsHide:true});
if(run(['--version']).trim()!=='0.28.2')throw Error('Use esbuild 0.28.2');
const license=readFileSync(join(packageDir,'LICENSE'),'utf8').trimEnd()+'\n';
const code=run(['--bundle','--format=iife','--minify','--target=es2020','--legal-comments=none'],
  'import { compute } from "compute-scroll-into-view";window.WFComputeScrollIntoView=compute;');
const expected=new Map([
  ['LICENSE.txt',license],
  ['compute.js','/*! compute-scroll-into-view 4.0.0\n'+license+'*/\n'+code]
]);
const verify=process.argv.includes('--check');
if(!verify)mkdirSync(output,{recursive:true});
for(const [name,content] of expected){
  const file=join(output,name);
  if(verify){
    if(readFileSync(file,'utf8')!==content)throw Error('Bundled sidebar asset differs from pinned source: '+name);
  }else writeFileSync(file,content);
}
