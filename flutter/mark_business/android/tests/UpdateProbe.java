package tr.com.wowfurniture.businessupdates;

import java.io.*;
import java.net.UnknownHostException;
import java.nio.file.*;
import java.util.*;
import java.util.concurrent.*;
import java.util.function.Consumer;

/** Deterministic host for update-lifecycle.test.cjs. No device, accounts, or network. */
public final class UpdateProbe {
    static String app;
    static Activity activity;
    static AlertDialog sheet;
    static boolean allowed, safe, offline, wrongSigner, broken;
    static int requests, launches, shown, checks;
    static class SystemClock { static long elapsedRealtime() { return now; } }
    static long now;
    record Job(Handler owner, Runnable task, long due, long order) {}
    static long order;
    static final PriorityBlockingQueue<Job> queue = new PriorityBlockingQueue<>(16,
            Comparator.comparingLong(Job::due).thenComparingLong(Job::order));
    // Worker completions reach the UI only when drain() releases the barrier.
    static final Queue<Runnable> posted = new ConcurrentLinkedQueue<>();
    static class Looper { static Looper getMainLooper() {return null;} }
    static class Handler {
        Handler(Looper ignored) {}
        void post(Runnable run) {posted.add(run);}
        void postDelayed(Runnable run, long ms) {queue.add(new Job(this,run,now+ms,order++));}
        void removeCallbacks(Runnable run) {queue.removeIf(j -> j.owner==this && run==j.task);}
        void removeCallbacksAndMessages(Object token) {queue.removeIf(j -> j.owner==this);}
    }
    static void advance(long ms) {
        long end=now+ms;
        while(!queue.isEmpty() && queue.peek().due<=end) {
            Job job=queue.remove(); now=job.due; job.task.run();
        }
        now=end;
    }
    static class SharedPreferences extends HashMap<String, Object> {
        long getLong(String k,long d){return (long)getOrDefault(k,d);}
        String getString(String k,String d){return (String)getOrDefault(k,d);}
        boolean contains(String k){return containsKey(k);}
        SharedPreferences edit(){return this;}
        SharedPreferences remove(String k){super.remove(k);return this;}
        SharedPreferences putLong(String k,long v){put(k,v);return this;}
        SharedPreferences putString(String k,String v){put(k,v);return this;}
        void apply(){}
    }
    static class Context {
        SharedPreferences prefs=new SharedPreferences();
        SharedPreferences getSharedPreferences(String n, int mode){return prefs;}
        File getCacheDir(){return new File(app);}
        String getPackageName(){return "tr.com.wowfurniture.mark"+app;}
        String getString(int r){return ""+r;}
        PackageManager getPackageManager(){return new PackageManager();}
    }
    static class Activity extends Context {
        boolean isFinishing(){return false;}
        boolean isDestroyed(){return false;}
        boolean hasWindowFocus(){return sheet==null;}
        Context getApplicationContext(){return this;}
        String getTitle(){return app;}
        void startActivity(Intent i){launches++;}
        void runOnUiThread(Runnable r){new Handler(null).post(r);}
    }
    static class AlertDialog {
        Runnable accept, later;
        Consumer<AlertDialog> onDismiss;
        int primary;
        void show(){check(sheet==null);sheet=this;shown++;}
        void setOnDismissListener(Consumer<AlertDialog> c){onDismiss=c;}
        void setOnCancelListener(Consumer<AlertDialog> c){}
        void dismiss(){if(sheet==this){sheet=null;onDismiss.accept(this);}}
        void press(boolean positive){(positive?accept:later).run();dismiss();advance(100);}
    }
    static class UpdateSheet {
        UpdateSheet(Activity a,String current,String label,int bytes){}
        void progress(int value,int bytes,boolean verify){}
        void message(int id,boolean size){}
        void whatsNew(JSONObject j){}
        void fit(AlertDialog d){}
        static Context localized(Activity a){return a;}
        AlertDialog dialog(int positive,Runnable accept,int negative,Runnable later){
            AlertDialog d=new AlertDialog();d.primary=positive;d.accept=accept;d.later=later;return d;
        }
    }
    static class Toast{
        static int LENGTH_SHORT;
        static Toast makeText(Context c,String text,int n){return new Toast();}
        void show(){}
    }
    static class Build { static class VERSION {static int SDK_INT=35;} }
    static class PackageManager {
        static int GET_SIGNING_CERTIFICATES, GET_SIGNATURES;
        boolean canRequestPackageInstalls(){return allowed;}
        PackageInfo getPackageArchiveInfo(String file,int flags){return new PackageInfo(2,wrongSigner);}
        PackageInfo getPackageInfo(String n,int flags){return new PackageInfo(1,false);}
    }
    record Signature(boolean wrong){byte[] toByteArray(){return new byte[]{(byte)(wrong?1:2)};}}
    static class PackageInfo {
        String packageName=activity.getPackageName(),versionName="v2";
        int versionCode;
        Signature[] signatures;
        PackageInfo signingInfo=this;
        PackageInfo(int v,boolean wrong){versionCode=v;signatures=new Signature[]{new Signature(wrong)};}
        Signature[] getApkContentsSigners(){return signatures;}
        long getLongVersionCode(){return versionCode;}
    }
    static class Uri { static Uri fromParts(String k,String name,Object fragment){return new Uri();} }
    static class ClipData { static ClipData newRawUri(String n,Uri uri){return null;} }
    static class Intent {
        static int ACTION_VIEW,FLAG_GRANT_READ_URI_PERMISSION;
        Intent(int type, Uri... data){}
        Intent setDataAndType(Uri uri, String type){return this;}
        void setClipData(ClipData d){}
        void addFlags(int flags){}
    }
    static class Settings {static int ACTION_MANAGE_UNKNOWN_APP_SOURCES;}
    static class ActivityNotFoundException extends RuntimeException {}
    static class FileProvider {static Uri getUriForFile(Context c,String name,File f){return new Uri();}}
    static void rename(String from,String to)throws IOException{Files.move(Path.of(from),Path.of(to));}
    static class JSONObject {
        JSONObject(String manifest){if(!manifest.equals(app))throw new IllegalArgumentException();}
        public String toString(){return app;}
        Object get(String key){return switch(key){
            case "packageName" -> activity.getPackageName();case "channel" -> "test";
            case "versionCode" -> 2;case "versionName" -> "v2";case "size" -> 3;
            case "sha256" -> "ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad";
            case "url" -> "/business-updates/releases/mark-"+app+"-2.apk";
            default -> throw new IllegalArgumentException();};}
        JSONObject optJSONObject(String k){return null;}
        String getString(String k){return (String)get(k);}
    }
    static HttpsURLConnection connect(String path)throws IOException{
        if(offline)throw new UnknownHostException();
        if(path.endsWith(".apk")){requests++;return new HttpsURLConnection(broken?"bad":"abc");}
        return new HttpsURLConnection(app);
    }
    record HttpsURLConnection(String payload){
        InputStream getInputStream(){return new ByteArrayInputStream(payload.getBytes());}
        int getResponseCode(){return 200;}
        long getContentLengthLong(){return payload.length();}
        void disconnect(){}
    }
    static BusinessUpdates start(){
        BusinessUpdates updates=new BusinessUpdates(activity,"v1",1,(manual,done)->done.accept(safe),open->{});
        updates.resume();return updates;
    }
    static void drain(BusinessUpdates u)throws Exception {
        var field=BusinessUpdates.class.getDeclaredField("io");
        field.setAccessible(true);
        ExecutorService io=(ExecutorService)field.get(u);
        if(io.isShutdown()) check(io.awaitTermination(5,TimeUnit.SECONDS));
        else io.submit(()->{}).get(5,TimeUnit.SECONDS);
        for(Runnable r;(r=posted.poll())!=null;)r.run();
        advance(500);
    }
    static void check(boolean ok){checks++;if(!ok)throw new AssertionError(app+" check "+checks);}
    static void expect(int action){check(sheet!=null&&sheet.primary==action);}
    static void exercise()throws Exception {
        activity=new Activity();safe=true;allowed=offline=wrongSigner=broken=false;
        requests=launches=shown=0;
        BusinessUpdates u=start();
        check(u.check(false));u.pause();drain(u);check(sheet==null);
        safe=false;u.resume();advance(500);check(sheet==null);
        safe=true;advance(1000);expect(R.string.app_update_download);
        u.pause();u.resume();advance(500);expect(R.string.app_update_download);
        check(requests==0);
        sheet.press(true);u.close();
        BusinessUpdates fresh=start();
        drain(u);u=fresh;
        expect(R.string.app_update_settings);check(launches==0&&requests==1);
        sheet.press(true);check(launches==1);
        u.pause();u.resume();advance(500);expect(R.string.app_update_settings);
        sheet.press(true);u.pause();allowed=true;u.resume();advance(500);
        expect(R.string.app_update_install);check(launches==2);
        sheet.press(true);u.pause();drain(u);check(launches==2);
        u.resume();advance(500);expect(R.string.app_update_install);
        sheet.press(true);drain(u);check(launches==3);
        u.pause();u.resume();advance(400);expect(R.string.app_update_install);
        int previous=shown;u.resume();advance(20000);check(shown==previous && launches==3);
        sheet.press(false);u.pause();u.resume();advance(20000);check(sheet==null);
        u.close();offline=true;u=start();u.check(false);drain(u);check(sheet==null);
        u.check(true);drain(u);expect(R.string.app_update_install);check(requests==1);
        wrongSigner=true;sheet.press(true);drain(u);expect(R.string.app_update_retry);
        check(launches==3);u.close();
        u=start();u.check(true);drain(u);check(sheet==null);
        wrongSigner=false;offline=false;
        Path apk=new Release(activity.getPackageName(),new JSONObject(app))
                .cacheFile(new File(activity.getCacheDir(),"verified-android-updates")).toPath();
        Files.writeString(apk,"bad");u.check(true);drain(u);expect(R.string.app_update_download);
        broken=true;sheet.press(true);u.pause();drain(u);check(sheet==null);
        u.resume();advance(500);expect(R.string.app_update_retry);
        check(launches==3&&requests==2);
        Files.deleteIfExists(apk);
        broken=false;sheet.press(true);
        u.pause();u.resume();advance(500);expect(0);
        sheet.press(false);u.pause();u.resume();advance(500);check(sheet==null);
        drain(u);expect(R.string.app_update_install);check(requests==3&&launches==3);
        u.close();
    }
    public static void main(String[] args){
        try{
            for(String name:new String[]{"accounting","showroom"}){app=name;exercise();}
            System.out.println(checks+" lifecycle checks passed");
        }catch(Throwable t){t.printStackTrace();System.exit(1);}
    }
}
