const {test} = require('node:test');
const assert = require('node:assert/strict');
const {readFileSync, writeFileSync, mkdtempSync, rmSync} = require('node:fs');
const {spawnSync} = require('node:child_process');
const path = require('node:path');
const {tmpdir} = require('node:os');
const dir = path.resolve(__dirname, '../src/main/java/tr/com/wowfurniture/businessupdates');
const source = readFileSync(path.join(dir, 'WowTeamLink.java'), 'utf8');
function fragment(from, to) {
  const i = source.indexOf(from), j = source.indexOf(to, i + 1);
  assert.ok(i >= 0 && j > i);
  return source.slice(i, j);
}

test('Employee phone cold start, mixed upgrades and persistence using synthetic Android providers', () => {
  const folder = mkdtempSync(path.join(tmpdir(), 'wow-employee-phone-'));
  try {
    writeFileSync(path.join(folder, 'PhoneProbe.java'), `import java.io.*;
import java.util.*;
import java.util.concurrent.*;
import java.security.SecureRandom;
class PhoneProbe {
  ${fragment('private static final String PREFIX','private static final Handler MAIN')}
  ${fragment('private static boolean hex','public static boolean accept(')}
  ${fragment('private static synchronized String phoneFile','/** At most one background')}
  static class SystemClock { static long elapsedRealtime(){return 5000;} }
  static class Process { static int myUid(){return 5;} }
  static class WowOwnerDiscovery { static boolean unlocked(Context c){return !c.locked;} }
  static class AtomicFile {
    final File file;
    AtomicFile(File file){this.file=file;}
    FileInputStream openRead() throws IOException{return new FileInputStream(file);}
    File getBaseFile(){return file;}
    FileOutputStream startWrite() throws IOException{return new FileOutputStream(file);}
    void finishWrite(FileOutputStream out) throws IOException{out.close();}
    void failWrite(FileOutputStream out) throws IOException{out.close();}
  }
  static Map<String, Context> apps = new HashMap<>();
  static class PackageManager {
    static class NameNotFoundException extends Exception {}
    Context getPackageInfo(String name,int flags) throws NameNotFoundException {
      if (!apps.containsKey(name)) throw new NameNotFoundException();
      return apps.get(name);
    }
  }
  static class Context {
    final String app;
    final File dir;
    int versionCode;
    boolean locked, stalled, untrusted;
    Context(int id, int version){
      app=PACKAGES[id];versionCode=version;dir=new File(UUID.randomUUID().toString());
      check(dir.mkdir());apps.put(app,this);
    }
    String getPackageName(){return app;}
    PackageManager getPackageManager(){return new PackageManager();}
    File getNoBackupFilesDir(){return dir;}
    String get() throws IOException{return phoneForGroup(this, 5000);}
  }
  static class Bundle {
    static final Bundle EMPTY = new Bundle("");
    final String value;
    Bundle(String value){this.value=value;}
    String getString(String key){check(key.equals("nonce"));return value;}
  }
  static boolean peer(Context c,String app,int uid,String target){return !apps.get(target).untrusted;}
  static Bundle exchange(Context c,String target,String method,Bundle data,long started) throws IOException {
    Context p=apps.get(target);
    check(!p.untrusted && p!=c && data==Bundle.EMPTY);
    check(PHONE_CREATE.equals(method) || PHONE_READ.equals(method));
    return p.stalled ? null : new Bundle(phoneFile(p, PHONE_CREATE.equals(method), null));
  }
  static void check(boolean condition){if (!condition) throw new AssertionError();}
  public static void main(String[] args) throws Exception {
    ExecutorService pool=Executors.newFixedThreadPool(3);
    String last=null;
    try {
      for (int round=0;round<12;round++) {
        Context chat=new Context(0,49), accounts=new Context(1,63), showroom=new Context(2,59);
        CyclicBarrier start=new CyclicBarrier(3);
        List<Future<String>> ids=new ArrayList<>();
        for(Context client:apps.values()) ids.add(pool.submit(()->{start.await();return client.get();}));
        String value=ids.get(0).get();
        check(hex(value) && !value.equals(last));
        for(Future<String> id:ids) check(value.equals(id.get()));
        last=value;
      }
    } finally { pool.shutdownNow(); }
    apps.clear();
    Context showroom=new Context(2,59), accounts=new Context(1,62);
    String original=showroom.get();
    check(hex(original) && accounts.get()==null);
    accounts.versionCode=63;
    check(original.equals(accounts.get()));
    Context chat=new Context(0,49);
    accounts.stalled=true;
    check(chat.get()==null && chat.dir.list().length==0);
    accounts.stalled=false;
    check(original.equals(chat.get()));
    apps.remove(showroom.app);
    check(original.equals(new Context(2,59).get()));
    check(original.equals(new Context(0,49).get()));
    accounts.locked=true;
    try { accounts.get(); throw new AssertionError(); } catch(IOException expected){}
    accounts.locked=false;
    try { phoneFile(accounts,true,nonce()); throw new AssertionError(); } catch(IOException expected){}
    check(original.equals(accounts.get()));
    try (FileOutputStream f=new FileOutputStream(accounts.dir.listFiles()[0])) { f.write(0); }
    try { accounts.get(); throw new AssertionError(); } catch(IOException expected){}
    apps.clear();
    Context fake=new Context(0,49);
    fake.untrusted=true;
    String isolated=fake.get();
    check(!isolated.equals(new Context(1,63).get()));
  }
}`);
    const java = process.env.JAVA_HOME ? path.join(process.env.JAVA_HOME, 'bin', 'java') : 'java';
    const result = spawnSync(java, ['-ea', 'PhoneProbe.java'], {cwd: folder, encoding: 'utf8', timeout: 20000});
    assert.equal(result.status, 0, result.stderr || result.error?.message);
  } finally {
    rmSync(folder, {recursive:true, force:true});
  }
});
