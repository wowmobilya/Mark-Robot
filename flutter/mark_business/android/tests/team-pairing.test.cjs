const {test}=require('node:test');
const assert=require('node:assert/strict');
const {readFileSync,writeFileSync,mkdtempSync,rmSync}=require('node:fs');
const {spawnSync}=require('node:child_process');
const path=require('node:path'),{tmpdir}=require('node:os');
const dir=path.resolve(__dirname,'../src/main/java/tr/com/wowfurniture/businessupdates');
const team=readFileSync(path.join(dir,'WowTeamLink.java'),'utf8');
const owner=readFileSync(path.join(dir,'WowOwnerDiscovery.java'),'utf8');
test('Lookup requires a digest, signed peers and an unlocked, same-user profile',()=>{
  assert.ok(team.includes('!peer(context, getCallingPackage(), Binder.getCallingUid()'));
  assert.ok(team.includes('checkCallingPermission(context.getPackageName() + PERMISSION)'));
  assert.ok(team.includes('extras.size() != 1 || !hex(extras.getString("digest"))'));
  assert.ok(team.includes('result.putString("phone", phone.value)'));
  assert.ok(team.includes('query.putString("digest", digest)'));
  assert.ok(owner.includes('currentSigner(pm, MANAGEMENT, managerUid, 10)'));
  assert.doesNotMatch(team,/startActivity|sendBroadcast|Log\.|System\.out/);
});
test('Actual Android invitation parser and one-shot store under synthetic package, clock, and lock state',()=>{
 const folder=mkdtempSync(path.join(tmpdir(),'wow-phone-')),file=path.join(folder,'PairingProbe.java');
 function fragment(source,from,to){
  const start=source.indexOf(from),end=source.indexOf(to,start+1);assert.ok(start>=0&&end>start);return source.slice(start,end);
 }
 try{
  writeFileSync(file,`import java.io.*;
   import java.security.SecureRandom;
   import java.util.concurrent.atomic.AtomicBoolean;
   class PairingProbe {
    static class Context {
     File getNoBackupFilesDir(){return new File(".");}
     String getPackageName(){return "tr.com.wowfurniture.wowchat";}
    }
    static class WowOwnerDiscovery {
     static boolean open=true;
     static boolean unlocked(Context c){return open;}
     ${fragment(owner,'static int minimum(','/** Caller')}
    }
    static class SystemClock {static long now=25; static long elapsedRealtime(){return now;}}
    static int bootId=1;
    static int boot(Context c){return bootId;}
    static AtomicBoolean confirming=new AtomicBoolean();
    static class MAIN {static void postDelayed(Runnable r,long when){}}
    static class IO {static void execute(Runnable r){}}
    ${fragment(team,'private static final String PREFIX','private static final Handler MAIN')}
    ${fragment(team,'private static boolean hex','public static boolean accept(')}
    ${fragment(team,'private static File file','/** Worker thread')}
    static void check(boolean condition){if(!condition)throw new AssertionError();}
    public static void main(String[] args) throws Exception {
      Context c=new Context();String t=nonce(),p=nonce();
      check(t.length()==64 && !t.equals(p));
      for(String prefix:new String[]{"https://apps.wowfurniture.com.tr/team/#","https://markrobot.wowfurniture.com.tr/wow/team/#"}){
        check(t.equals(token(prefix+t)));
        for(String bad:new String[]{null,prefix,prefix+t+"?",prefix+t+"#x",prefix.replace("#","?x#")+t,
            prefix.replace("https:","http:")+t,prefix.replace(".com.tr",".com.tr.bad.test")+t,
            prefix.replace("/team/","/team/%2e/")+t,prefix+"F".repeat(64),prefix+"0".repeat(63),
            "https://apps.wowfurniture.com.tr/wow/team/#"+t,"https://markrobot.wowfurniture.com.tr/team/#"+t}){
          check(token(bad)==null);
        }
      }
      check(WowOwnerDiscovery.minimum("tr.com.wowfurniture.wowchat")==28);
      check(WowOwnerDiscovery.minimum("tr.com.wowfurniture.markaccounting")==41);
      check(WowOwnerDiscovery.minimum("tr.com.wowfurniture.markshowroom")==38);
      check(WowOwnerDiscovery.minimum(null)==0);
      check(WowOwnerDiscovery.minimum("tr.com.wowfurniture.wowmanagement")==0);
      check(WowOwnerDiscovery.minimum("tr.com.wowfurniture.wowchat.clone")==0);
      check(LOCAL==120000 && SIBLING==600000);
      check(!store(c,t,p,50,LOCAL));
      check(store(c,t,p,25,LOCAL));
      confirming.set(true);check("null".equals(claim(c)));confirming.set(false);
      WowOwnerDiscovery.open=false;check("null".equals(claim(c)));WowOwnerDiscovery.open=true;
      String first=claim(c);check(first.contains(t)&&first.contains(p));check(claim(c)==null);
      check(previous(c,digest(t)).value.equals(p));
      check(previous(c,digest(nonce()))==null);
      check(!store(c,t,nonce(),25,LOCAL));
      check(!new String(java.nio.file.Files.readAllBytes(receipt(c).toPath()),java.nio.charset.StandardCharsets.ISO_8859_1).contains(t));
      WowOwnerDiscovery.open=false;check(previous(c,digest(t))==null);WowOwnerDiscovery.open=true;
      SystemClock.now+=500;
      check(save(c,t,previous(c,digest(t)),SystemClock.now,LOCAL));
      check(claim(c).contains(p));
      check(previous(c,digest(t)).until==25+SIBLING);
      Context installed=new Context(){
        File getNoBackupFilesDir(){File folder=new File("other");folder.mkdir();return folder;}
      };
      Phone signedReply=previous(c,digest(t));
      check(previous(installed,digest(t))==null);
      check(save(installed,t,validPhone(signedReply.value,signedReply.until),SystemClock.now,SIBLING));
      check(claim(installed).contains(p));
      check(previous(installed,digest(t)).until==25+SIBLING);
      SystemClock.now=25+SIBLING;
      check(previous(installed,digest(t))==null&&previous(c,digest(t))==null);
      check(!save(installed,t,signedReply,SystemClock.now,SIBLING));
      check(!receipt(c).exists()&&!receipt(installed).exists());
      SystemClock.now=25;
      check(store(c,t,p,25,LOCAL));SystemClock.now+=LOCAL;check(claim(c)==null);
      check(!store(c,t,p,25,SIBLING));
      check(store(c,t,p,SystemClock.now,SIBLING));bootId++;check(claim(c)==null);
      check(store(c,t,p,SystemClock.now,SIBLING));SystemClock.now+=SIBLING;check(claim(c)==null);
      check(!file(c).exists());
    }
   }`);
  const java=process.env.JAVA_HOME?path.join(process.env.JAVA_HOME,'bin','java'):'java';
  const result=spawnSync(java,['-ea',file],{encoding:'utf8',cwd:folder,timeout:20000});
  assert.equal(result.status,0,result.stderr||result.error?.message);
 }finally{rmSync(folder,{recursive:true,force:true});}
});
