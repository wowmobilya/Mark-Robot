import {writeFileSync, mkdirSync, readFileSync} from 'node:fs';
import {createRequire} from 'node:module';
const require=createRequire(import.meta.url);
const target=new URL('../vendor/sortable/',import.meta.url);
const pkg=require('sortablejs/package.json');
if(pkg.license!=='MIT'||pkg.version!==require('../package.json').devDependencies.sortablejs)throw Error('Check SortableJS version and license');
mkdirSync(target,{recursive:true});
for(const name of ['Sortable.min.js','LICENSE']){
 const source=require.resolve('sortablejs/'+name),dest=new URL(name,target);
 const original=readFileSync(source);
 const expected=name==='LICENSE'?original:Buffer.concat([
  Buffer.from('/*!\n'),readFileSync(require.resolve('sortablejs/LICENSE')),Buffer.from('\n*/\n'),original
 ]);
 if(!process.argv.includes('--check'))writeFileSync(dest,expected);
 if(!expected.equals(readFileSync(dest)))throw Error('Rebuild '+name);
}
console.log('Verified SortableJS '+pkg.version+' · '+pkg.license);
