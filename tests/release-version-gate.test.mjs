import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,readFile,writeFile,readdir,mkdir,stat,symlink,link,copyFile,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {spawnSync} from 'node:child_process';

const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');
test('release verification rejects a stale page update guard before publication',async()=>{
  async function mirror(source,target){
    if((await stat(source)).isDirectory())return symlink(source,target,'junction');
    try{await link(source,target);}
    catch(error){if(error.code!=='EXDEV')throw error;await copyFile(source,target);}
  }
  const fixture=await mkdtemp(path.join(tmpdir(),'mark-release-gate-'));
  try{
    for(const name of await readdir(root)){
      if(name==='scripts'||name==='index.html'||name.startsWith('.git'))continue;
      const source=path.join(root,name),target=path.join(fixture,name);
      if((await stat(source)).isDirectory()&&(await readdir(source)).includes('manifest.webmanifest')){
        // Registry discovery deliberately ignores linked app roots. Keep the
        // same top-level layout in the fixture without copying entire bundles.
        await mkdir(target);
        for(const child of await readdir(source))await mirror(path.join(source,child),path.join(target,child));
      }else await mirror(source,target);
    }
    await mkdir(path.join(fixture,'scripts'));
    for(const script of ['verify-release.mjs','build-release-notes.mjs','build-app-registry.mjs'])
      await copyFile(path.join(root,'scripts',script),path.join(fixture,'scripts',script));
    const html=await readFile(path.join(root,'index.html'),'utf8');
    const sw=await readFile(path.join(root,'sw.js'),'utf8');
    const release=/wow-furniture-v(\d+)-/.exec(sw)?.[1];
    assert(release,'fixture requires the real deployment cache identity');
    await writeFile(path.join(fixture,'index.html'),html.replace(/data-release="\d+"/,'data-release="'+release+'"'));
    const run=()=>spawnSync(process.execPath,['scripts/verify-release.mjs'],{cwd:fixture,encoding:'utf8'});
    const matching=run();
    assert.equal(matching.status,0,matching.stderr);
    await writeFile(path.join(fixture,'index.html'),html.replace(/data-release="\d+"/,'data-release="0"'));
    const stale=run();
    assert.notEqual(stale.status,0,'stale release metadata must fail the publishing gate');
    assert.match(stale.stderr,/release.*mismatch/i);
  }finally{await rm(fixture,{recursive:true,force:true});}
});
