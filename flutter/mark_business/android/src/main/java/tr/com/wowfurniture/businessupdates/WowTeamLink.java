package tr.com.wowfurniture.businessupdates;

import android.app.Activity;
import android.app.AlertDialog;
import android.content.ContentProvider;
import android.content.ContentProviderClient;
import android.content.ContentValues;
import android.content.Context;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.content.pm.ProviderInfo;
import android.content.pm.Signature;
import android.database.Cursor;
import android.net.Uri;
import android.os.Binder;
import android.os.Bundle;
import android.os.Handler;
import android.os.Looper;
import android.os.Process;
import android.os.RemoteException;
import android.os.SystemClock;
import android.provider.Settings;
import android.util.AtomicFile;
import android.view.WindowManager;
import android.webkit.ValueCallback;

import java.io.DataInputStream;
import java.io.DataOutputStream;
import java.io.File;
import java.io.FileInputStream;
import java.io.FileNotFoundException;
import java.io.FileOutputStream;
import java.io.IOException;
import java.security.SecureRandom;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.atomic.AtomicBoolean;
import java.util.concurrent.atomic.AtomicReference;

/** An approved, short-lived employee invitation. No session or account data crosses packages. */
public final class WowTeamLink extends ContentProvider {
    private static final String PREFIX = "https://apps.wowfurniture.com.tr/team/#";
    private static final String LEGACY_PREFIX = "https://markrobot.wowfurniture.com.tr/wow/team/#";
    private static final String METHOD = "acceptTeamLink";
    private static final String LOOKUP = "knownTeamPhone";
    private static final String PHONE_READ = "readEmployeePhone", PHONE_CREATE = "createEmployeePhone";
    private static final long PHONE_MS = 4000;
    private static final String PERMISSION = ".permission.TEAM_PAIRING";
    private static final String[] PACKAGES = {"tr.com.wowfurniture.wowchat",
            "tr.com.wowfurniture.markaccounting", "tr.com.wowfurniture.markshowroom"};
    private static final long LOCAL = 120000, SIBLING = 600000;
    private static final Handler MAIN = new Handler(Looper.getMainLooper());
    private static final ExecutorService IO = Executors.newSingleThreadExecutor();
    private static final AtomicBoolean confirming = new AtomicBoolean();
    private static final AtomicBoolean phoneBusy = new AtomicBoolean();
    private static Activity foreground;
    private static Runnable onGrant;

    private static boolean hex(String value) {
        return value != null && value.length() == 64 && value.matches("[a-f0-9]{64}");
    }

    private static String token(String url) {
        if (url == null) return null;
        String prefix = url.startsWith(PREFIX) ? PREFIX : LEGACY_PREFIX;
        if (url.length() != prefix.length() + 64 || !url.startsWith(prefix)) return null;
        String value = url.substring(prefix.length());
        return hex(value) ? value : null;
    }

    private static String nonce() {
        byte[] random = new byte[32];
        new SecureRandom().nextBytes(random);
        StringBuilder value = new StringBuilder(64);
        for (byte b : random) value.append(Character.forDigit((b >>> 4) & 15, 16)).append(Character.forDigit(b & 15, 16));
        return value.toString();
    }

    public static boolean accept(Activity activity, Intent intent) {
        return accept(activity, intent, null);
    }

    public static boolean accept(Activity activity, Intent intent, Runnable approved) {
        if (intent == null || !Intent.ACTION_VIEW.equals(intent.getAction())) return false;
        String url = intent.getDataString();
        // Scrub incoming data before the framework can forward it to Flutter or the WebView.
        intent.setData(null);
        intent.setClipData(null);
        intent.setSelector(null);
        intent.replaceExtras((Bundle) null);
        intent.setAction(Intent.ACTION_MAIN);
        return scan(activity, url, approved);
    }

    public static boolean scan(Activity activity, String url, Runnable approved) {
        String value = token(url);
        if (value == null || WowOwnerDiscovery.minimum(activity.getPackageName()) == 0) return false;
        if (!confirming.compareAndSet(false, true)) return false;
        long started = SystemClock.elapsedRealtime();
        MAIN.post(() -> {
            try {
                if (activity.isDestroyed() || activity.isFinishing() || !WowOwnerDiscovery.unlocked(activity)) {
                    confirming.set(false);
                    return;
                }
                String lang = activity.getResources().getConfiguration().getLocales().get(0).getLanguage();
                String[] words = prompt(lang);
                AtomicBoolean accepted = new AtomicBoolean();
                AlertDialog dialog = new AlertDialog.Builder(activity)
                        .setTitle(words[0]).setMessage(words[1]).setNegativeButton(android.R.string.cancel, null)
                        .setPositiveButton(words[2], (d, which) -> {
                            if (activity.isFinishing() || activity.isDestroyed() || !WowOwnerDiscovery.unlocked(activity)
                                    || SystemClock.elapsedRealtime() - started >= LOCAL) return;
                            accepted.set(true);
                            Context context = activity.getApplicationContext();
                            IO.execute(() -> issue(context, started, value, approved));
                        }).create();
                Runnable timeout = () -> {
                    if (!activity.isDestroyed() && dialog.isShowing()) dialog.dismiss();
                    if (!accepted.get()) confirming.set(false);
                };
                dialog.setOnDismissListener(d -> {
                    MAIN.removeCallbacks(timeout);
                    if (!accepted.get()) confirming.set(false);
                });
                if (dialog.getWindow() != null) dialog.getWindow().addFlags(WindowManager.LayoutParams.FLAG_SECURE);
                dialog.show();
                dialog.getButton(AlertDialog.BUTTON_POSITIVE).setFilterTouchesWhenObscured(true);
                MAIN.postDelayed(timeout, LOCAL);
            } catch (RuntimeException unavailable) {
                confirming.set(false);
            }
        });
        return true;
    }

    private static String[] prompt(String lang) {
        switch (lang) {
            case "ar": return new String[]{"ربط تطبيقات واو على هذا الهاتف؟",
                    "وافق فقط إذا استلمت الدعوة من شركتك. ستستخدم تطبيقات واو شات والمحاسبة والمعرض المثبّتة هذه الدعوة عند تسجيل الدخول خلال عشر دقائق. لن تفتح التطبيقات الأخرى تلقائيًا.", "موافقة وربط"};
            case "tr": return new String[]{"Bu telefondaki WOW uygulamaları bağlansın mı?",
                    "Yalnızca şirketinizden gelen davetleri onaylayın. Yüklü WOW Sohbet, Muhasebe ve Showroom uygulamaları on dakika içinde girişte bu daveti kullanabilir. Diğer uygulamalar açılmaz.", "Onayla ve bağla"};
            case "fr": return new String[]{"Associer les applications WOW de ce téléphone ?",
                    "Acceptez uniquement une invitation de votre entreprise. Les applications WOW Tchat, Comptabilité et Showroom installées pourront l’utiliser pour se connecter pendant dix minutes. Elles ne s’ouvriront pas automatiquement.", "Accepter et associer"};
            case "ru": return new String[]{"Связать приложения WOW на этом телефоне?",
                    "Подтверждайте только приглашения своей компании. Установленные приложения WOW Чат, Бухгалтерия и Выставочный зал смогут войти по приглашению в течение десяти минут. Другие приложения не откроются автоматически.", "Подтвердить"};
            default: return new String[]{"Link WOW apps on this phone?",
                    "Approve only an invitation from your company. Installed WOW Chat, Accounting and Showroom apps can use it to sign in for ten minutes. Other apps won’t open automatically.", "Approve and link"};
        }
    }

    public static void offer(Activity activity, Runnable approved) {
        foreground = activity;
        onGrant = approved;
        Context context = activity.getApplicationContext();
        IO.execute(() -> {
            previous(context, null);
            if (read(context, false) != null) notifyReady(context, null);
        });
    }

    public static void pause(Activity activity) {
        if (foreground == activity) {
            foreground = null;
            onGrant = null;
        }
    }

    private static void notifyReady(Context context, Runnable approved) {
        MAIN.post(() -> {
            if (foreground == null || foreground.isFinishing() || foreground.isDestroyed()
                    || !WowOwnerDiscovery.unlocked(context)) return;
            Runnable callback = approved != null ? approved : onGrant;
            if (callback != null) callback.run();
        });
    }

    private static void issue(Context context, long started, String token, Runnable approved) {
        Phone phone;
        try {
            String digest = digest(token);
            phone = previous(context, digest);
            // An app installed after the scan can recover only the nonce for this exact invitation.
            for (String target : PACKAGES) {
                if (phone != null) break;
                if (target.equals(context.getPackageName())) continue;
                Bundle query = new Bundle();
                query.putString("digest", digest);
                Bundle answer = exchange(context, target, LOOKUP, query, started);
                if (answer != null) phone = validPhone(answer.getString("phone"), answer.getLong("until", 0));
            }
            if (phone == null) {
                phone = new Phone(nonce(), started + SIBLING);
                if (!store(context, token, phone.value, started, LOCAL)) return;
            } else if (!save(context, token, phone, started, LOCAL)) return;
        } finally {
            confirming.set(false);
        }
        notifyReady(context, approved);
        for (String target : PACKAGES) {
            if (target.equals(context.getPackageName())) continue;
            Bundle data = new Bundle();
            data.putString("token", token);
            data.putString("phone", phone.value);
            data.putLong("until", phone.until);
            data.putLong("started", started);
            exchange(context, target, METHOD, data, started);
        }
    }

    private static int boot(Context context) {
        return Settings.Global.getInt(context.getContentResolver(), Settings.Global.BOOT_COUNT, -1);
    }

    private static File file(Context context) {
        return new File(context.getNoBackupFilesDir(), "wow-team-once");
    }

    private static final class Phone {
        final String value;
        final long until;
        Phone(String value, long until) { this.value = value; this.until = until; }
    }

    private static Phone validPhone(String phone, long until) {
        long now = SystemClock.elapsedRealtime();
        return hex(phone) && until > now && until - now <= SIBLING ? new Phone(phone, until) : null;
    }

    private static String digest(String token) {
        try {
            byte[] hash = java.security.MessageDigest.getInstance("SHA-256")
                    .digest(token.getBytes(java.nio.charset.StandardCharsets.US_ASCII));
            StringBuilder out = new StringBuilder(64);
            for (byte b : hash) out.append(Character.forDigit((b >>> 4) & 15, 16)).append(Character.forDigit(b & 15, 16));
            return out.toString();
        } catch (java.security.NoSuchAlgorithmException impossible) {
            throw new IllegalStateException(impossible);
        }
    }

    // Separate from the one-shot invitation: a digest is not a redeemable credential.
    private static File receipt(Context context) {
        return new File(context.getNoBackupFilesDir(), "wow-team-receipt");
    }

    private static synchronized Phone previous(Context context, String digest) {
        if (!WowOwnerDiscovery.unlocked(context)) return null;
        File file = receipt(context);
        if (!file.exists()) return null;
        boolean keep = false;
        try (DataInputStream in = new DataInputStream(new FileInputStream(file))) {
            int id = in.readInt();
            long until = in.readLong();
            String saved = in.readUTF();
            Phone phone = validPhone(in.readUTF(), until);
            if (id < 0 || id != boot(context) || phone == null || !hex(saved) || in.read() != -1) return null;
            keep = true;
            return saved.equals(digest) ? phone : null;
        } catch (IOException invalid) {
            return null;
        } finally {
            if (!keep) file.delete();
        }
    }

    // No process has to remain alive. A stale, corrupt or previous-boot handoff is never offered.
    private static synchronized boolean store(Context context, String token, String phone, long started, long ttl) {
        return save(context, token, validPhone(phone, started + SIBLING), started, ttl);
    }

    private static synchronized boolean save(Context context, String token, Phone device, long started, long ttl) {
        long now = SystemClock.elapsedRealtime();
        if (!hex(token) || device == null || device.until <= now || device.until > started + SIBLING
                || started < 0 || started > now || now - started >= LOCAL || !WowOwnerDiscovery.unlocked(context)) return false;
        String phone = device.value, key = digest(token);
        Phone known = previous(context, key);
        if (known != null && !known.value.equals(phone)) return false;
        long expiry = known == null ? device.until : Math.min(known.until, device.until);
        int bootId = boot(context);
        if (bootId < 0) return false;
        try (DataOutputStream out = new DataOutputStream(new FileOutputStream(receipt(context)))) {
            out.writeInt(bootId);
            out.writeLong(expiry);
            out.writeUTF(key);
            out.writeUTF(phone);
        } catch (IOException unavailable) {
            receipt(context).delete();
            return false;
        }
        MAIN.postDelayed(() -> IO.execute(() -> previous(context, null)), expiry - now + 1);
        File file = file(context);
        try (DataOutputStream out = new DataOutputStream(new FileOutputStream(file))) {
            out.writeInt(bootId);
            out.writeLong(Math.min(expiry, started + ttl));
            out.writeUTF(token);
            out.writeUTF(phone);
        } catch (IOException unavailable) {
            file.delete();
            return false;
        }
        MAIN.postDelayed(() -> IO.execute(() -> read(context, false)), Math.min(expiry, started + ttl) - now + 1);
        return true;
    }

    private static synchronized String read(Context context, boolean consume) {
        if (WowOwnerDiscovery.minimum(context.getPackageName()) == 0) return null;
        File file = file(context);
        if (!file.exists()) return null;
        boolean keep = false;
        String token, phone;
        try (DataInputStream in = new DataInputStream(new FileInputStream(file))) {
            int id = in.readInt();
            long remaining = in.readLong() - SystemClock.elapsedRealtime();
            if (id < 0 || id != boot(context) || remaining <= 0 || remaining > SIBLING) return null;
            token = in.readUTF();
            phone = in.readUTF();
            if (!hex(token) || !hex(phone) || in.read() != -1) return null;
            keep = true;
        } catch (IOException unavailable) {
            return null;
        } finally {
            if (!keep) file.delete();
        }
        if (!consume) return "pending";
        if (!WowOwnerDiscovery.unlocked(context) || !file.delete()) return null;
        return "{\"team\":true,\"tokenHash\":\"" + token + "\",\"phone\":\"" + phone + "\"}";
    }

    static String claim(Context context) {
        if (confirming.get() || !WowOwnerDiscovery.unlocked(context)) return "null";
        return read(context, true);
    }

    /** Worker thread, team only. Never falls back to the owner's session. */
    public static String take(Context context) {
        if (Looper.myLooper() == Looper.getMainLooper()) return "null";
        try {
            String value = claim(context);
            if (value != null) return value;
        } catch (RuntimeException unavailable) {
            // Keep ordinary sign-in available.
        }
        return "null";
    }

    // This random installation-group identifier is independent of invitation receipts and logins.
    // Never hold the file lock across an IPC. No caller can supply a value for a peer to write.
    private static synchronized String phoneFile(Context context, boolean create, String adopt) throws IOException {
        if (!WowOwnerDiscovery.unlocked(context)) throw new IOException();
        AtomicFile file = new AtomicFile(new File(context.getNoBackupFilesDir(), "wow-employee-phone-v1"));
        try (DataInputStream in = new DataInputStream(file.openRead())) {
            String saved = in.readUTF();
            if (!hex(saved) || in.read() != -1 || (adopt != null && !saved.equals(adopt))) throw new IOException();
            return saved;
        } catch (FileNotFoundException missing) {
            if (file.getBaseFile().exists()) throw missing;
            if (!create) return "";
        }
        String value = adopt == null ? nonce() : adopt;
        if (!hex(value)) throw new IOException();
        FileOutputStream out = file.startWrite();
        try {
            new DataOutputStream(out).writeUTF(value);
            file.finishWrite(out);
        } catch (IOException | RuntimeException failure) {
            file.failWrite(out);
            throw failure;
        }
        // Only return a committed value, even on storage exhaustion.
        if (!value.equals(phoneFile(context, false, null))) throw new IOException();
        return value;
    }

    // Earlier releases support invitations only. Do not mistake a failed read for an empty store.
    @SuppressWarnings("deprecation")
    private static boolean phoneVersion(Context context, String name) {
        int min = PACKAGES[0].equals(name) ? 49 : PACKAGES[1].equals(name) ? 63 : PACKAGES[2].equals(name) ? 59 : 0;
        if (min == 0) return false;
        try {
            return context.getPackageManager().getPackageInfo(name, 0).versionCode >= min;
        } catch (PackageManager.NameNotFoundException absent) {
            return false;
        }
    }

    private static String phoneForGroup(Context context, long started) throws IOException {
        String app = context.getPackageName();
        if (!phoneVersion(context, app)) return null;
        String known = phoneFile(context, false, null);
        if (hex(known)) return known;
        // All callers use the same order. First recover an existing installation's nonce, even
        // when a newly installed app now comes first. Only one provider can mint on cold start.
        String first = null;
        for (String target : PACKAGES) {
            if (!app.equals(target) && (!phoneVersion(context, target)
                    || !peer(context, app, Process.myUid(), target))) continue;
            if (first == null) first = target;
            if (app.equals(target)) continue;
            if (SystemClock.elapsedRealtime() - started >= PHONE_MS) return null;
            Bundle result = exchange(context, target, PHONE_READ, Bundle.EMPTY, started);
            String value = result == null ? null : result.getString("nonce");
            if ("".equals(value)) continue;
            if (!hex(value)) return null;
            return phoneFile(context, true, value);
        }
        if (SystemClock.elapsedRealtime() - started >= PHONE_MS) return null;
        if (app.equals(first)) return phoneFile(context, true, null);
        Bundle result = exchange(context, first, PHONE_CREATE, Bundle.EMPTY, started);
        String value = result == null ? null : result.getString("nonce");
        return hex(value) ? phoneFile(context, true, value) : null;
    }

    /** At most one background lookup per process. Expire the frame even if a provider stalls. */
    public static void requestPhone(Context source, ValueCallback<String> callback) {
        Context context = source.getApplicationContext();
        if (!phoneBusy.compareAndSet(false, true)) return;
        long started = SystemClock.elapsedRealtime();
        AtomicReference<ValueCallback<String>> pending = new AtomicReference<>(callback);
        Runnable expire = () -> pending.set(null);
        MAIN.postDelayed(expire, PHONE_MS);
        new Thread(() -> {
            try {
                String value = phoneForGroup(context, started);
                MAIN.post(() -> {
                    MAIN.removeCallbacks(expire);
                    ValueCallback<String> frame = pending.getAndSet(null);
                    if (frame != null && hex(value) && SystemClock.elapsedRealtime() - started < PHONE_MS
                            && WowOwnerDiscovery.unlocked(context)) frame.onReceiveValue(value);
                });
            } catch (IOException | RuntimeException unavailable) {
                pending.set(null);
            } finally {
                phoneBusy.set(false);
            }
        }, "wow-employee-phone").start();
    }

    // Pin the provider and verify the actual calling UID. The sibling package is never an IPC parameter.
    private static boolean peer(Context context, String caller, int uid, String target) {
        int sourceVersion = WowOwnerDiscovery.minimum(caller);
        int targetVersion = WowOwnerDiscovery.minimum(target);
        if (sourceVersion == 0 || targetVersion == 0 || target.equals(caller)) return false;
        try {
            PackageManager pm = context.getPackageManager();
            ProviderInfo info = pm.resolveContentProvider(target + ".team", 0);
            if (info == null || !info.enabled || !info.exported || info.grantUriPermissions
                    || !target.equals(info.packageName) || !info.authority.equals(target + ".team")
                    || !(target + PERMISSION).equals(info.readPermission) || !(target + PERMISSION).equals(info.writePermission)
                    || info.applicationInfo == null || uid == info.applicationInfo.uid) return false;
            int targetUid = info.applicationInfo.uid;
            if (target.equals(context.getPackageName())) {
                if (targetUid != Process.myUid()) return false;
            } else if (!caller.equals(context.getPackageName()) || uid != Process.myUid()) return false;
            if (pm.checkSignatures(caller, target) != PackageManager.SIGNATURE_MATCH) return false;
            Signature signer = WowOwnerDiscovery.currentSigner(pm, caller, uid, sourceVersion);
            return signer != null && signer.equals(WowOwnerDiscovery.currentSigner(pm, target, targetUid, targetVersion));
        } catch (PackageManager.NameNotFoundException | RuntimeException denied) {
            return false;
        }
    }

    private static Bundle exchange(Context context, String target, String method, Bundle data, long started) {
        try {
            String caller = context.getPackageName();
            if (!WowOwnerDiscovery.unlocked(context) || !peer(context, caller, Process.myUid(), target)
                    || context.checkSelfPermission(target + PERMISSION) != PackageManager.PERMISSION_GRANTED) return null;
            Uri uri = Uri.parse("content://" + target + ".team");
            try (ContentProviderClient client = context.getContentResolver().acquireUnstableContentProviderClient(uri)) {
                if (client == null || !peer(context, caller, Process.myUid(), target)
                        || !WowOwnerDiscovery.unlocked(context) || SystemClock.elapsedRealtime() - started >= LOCAL) return null;
                Bundle result = client.call(method, null, data);
                return WowOwnerDiscovery.unlocked(context) && peer(context, caller, Process.myUid(), target) ? result : null;
            }
        } catch (RemoteException | RuntimeException unavailable) {
            // Each sibling is independent. Never launch an app to complete the transfer.
            return null;
        }
    }

    @Override public boolean onCreate() { return true; }

    @Override public Bundle call(String method, String arg, Bundle extras) {
        boolean phoneRequest = PHONE_READ.equals(method) || PHONE_CREATE.equals(method);
        if (arg != null || extras == null || (!phoneRequest && (confirming.get()
                || (!METHOD.equals(method) && !LOOKUP.equals(method))))) return null;
        try {
            Context context = getContext();
            if (context == null || !WowOwnerDiscovery.unlocked(context)
                    || context.checkCallingPermission(context.getPackageName() + PERMISSION) != PackageManager.PERMISSION_GRANTED
                    || !peer(context, getCallingPackage(), Binder.getCallingUid(), context.getPackageName())) return null;
            if (phoneRequest) {
                if (!extras.isEmpty() || !phoneVersion(context, getCallingPackage())) return null;
                Bundle result = new Bundle();
                result.putString("nonce", phoneFile(context, PHONE_CREATE.equals(method), null));
                return result;
            }
            if (LOOKUP.equals(method)) {
                if (extras.size() != 1 || !hex(extras.getString("digest"))) return null;
                Phone phone = previous(context, extras.getString("digest"));
                if (phone == null) return null;
                Bundle result = new Bundle();
                result.putString("phone", phone.value);
                result.putLong("until", phone.until);
                return result;
            }
            if (extras.size() != 4 || !save(context, extras.getString("token"),
                    validPhone(extras.getString("phone"), extras.getLong("until", 0)),
                    extras.getLong("started", -1), SIBLING)) return null;
            notifyReady(context, null);
            return Bundle.EMPTY;
        } catch (IOException | RuntimeException denied) {
            return null;
        }
    }

    @Override public Cursor query(Uri uri, String[] fields, String where, String[] args, String order) { return null; }
    @Override public String getType(Uri uri) { return null; }
    @Override public Uri insert(Uri uri, ContentValues values) { return null; }
    @Override public int update(Uri uri, ContentValues values, String where, String[] args) { return 0; }
    @Override public int delete(Uri uri, String where, String[] args) { return 0; }
}
