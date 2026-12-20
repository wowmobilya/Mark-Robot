package tr.com.wowfurniture.businessupdates;

import android.app.Activity;
import android.app.AlertDialog;
import android.content.ActivityNotFoundException;
import android.content.ClipData;
import android.content.Context;
import android.content.SharedPreferences;
import android.content.Intent;
import android.content.pm.PackageInfo;
import android.content.pm.PackageManager;
import android.content.pm.Signature;
import android.net.Uri;
import android.os.Build;
import android.os.Handler;
import android.os.Looper;
import android.os.SystemClock;
import android.provider.Settings;
import android.widget.Toast;
import androidx.core.content.FileProvider;
import org.json.JSONObject;

import java.io.ByteArrayOutputStream;
import java.io.File;
import java.io.FileOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.lang.ref.WeakReference;
import java.net.URL;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.util.Arrays;
import java.util.HashSet;
import java.util.Set;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.function.BiConsumer;
import java.util.function.Consumer;
import javax.net.ssl.HttpsURLConnection;
import static tr.com.wowfurniture.businessupdates.Release.hex;
import static tr.com.wowfurniture.businessupdates.Release.invalid;

/** WOW CHAT update flow shared by the two independent business applications. */
public final class BusinessUpdates {
    private static final String ORIGIN = "https://markrobot.wowfurniture.com.tr/business-updates/";
    private static final int MAX_METADATA = 8192;
    private static final long CHECK_INTERVAL_MS = 5 * 60 * 1000L;
    private static final long CHECK_RETRY_MS = 30_000L;
    private static final String VERIFIED_MANIFEST = "verifiedManifest";
    private static final long REMIND_AFTER_MS = 24 * 60 * 60 * 1000L;
    private final Activity activity;
    private final BiConsumer<Boolean, Consumer<Boolean>> safety;
    private final Consumer<Boolean> visible;
    private final ExecutorService io = Executors.newSingleThreadExecutor();
    private final Handler main = new Handler(Looper.getMainLooper());
    private final String feed;
    private final String current;
    private final int installed;
    private boolean busy, checking, manualCheck, failedDownload;
    private boolean resumed, pending;
    private boolean checkFailed, checkQueued;
    private final Runnable retryCheck = () -> check(false);
    private final Runnable restore = this::restoreOffer;
    private int restoreAttempts;
    private int epoch;
    private volatile boolean closed;
    private long nextCheckAt;
    private Release available;
    private File verified;
    private AlertDialog dialog;
    private UpdateSheet panel;

    public BusinessUpdates(Activity activity, String current, int installed,
                           BiConsumer<Boolean, Consumer<Boolean>> safety, Consumer<Boolean> visible) {
        this.activity = activity;
        this.current = current;
        this.installed = installed;
        this.safety = safety;
        this.visible = visible;
        feed = Release.app(activity.getPackageName()) + ".json";
    }

    public void resume() {
        if (closed || resumed) return;
        resumed = true;
        if (active != null) {
            // Rejoin the process worker before a network check can race its completion.
            active.owner = new WeakReference<>(this);
            available = active.release;
            verified = null;
        }
        if (available != null) scheduleRestore();
    }

    public void pause() {
        resumed = false;
        checkQueued = false;
        main.removeCallbacks(retryCheck);
        main.removeCallbacks(restore);
        pending = false;
        epoch++;
        if (dialog != null) dialog.dismiss();
        // An accepted download may finish, but cannot open the installer itself.
    }

    private boolean foreground() {
        return resumed && !closed && !activity.isFinishing() && !activity.isDestroyed();
    }

    // The live page can be revalidating its session during the first resumed
    // frames. Retry only presentation, never a positive tap or a transfer.
    private void scheduleRestore() {
        main.removeCallbacks(restore);
        if (!foreground()) return;
        restoreAttempts = 0;
        main.postDelayed(restore, 250);
    }

    private void restoreOffer() {
        if (!foreground() || available == null || dialog != null || busy || postponed()) return;
        if (active != null && active.quiet) return;
        if (restoreAttempts < 4) main.postDelayed(restore, 1000L << restoreAttempts++);
        whenSafe(false, () -> {
            if (busy || dialog != null || available == null) return;
            main.removeCallbacks(restore);
            offerDownload(false);
        });
    }

    // Dismissing the sheet returns focus asynchronously. A positive tap never
    // crosses an activity pause or bypasses the live Dart draft/session guard.
    private void whenSafe(boolean manual, Runnable action) {
        if (pending || !foreground()) return;
        pending = true;
        int id = ++epoch;
        main.postDelayed(() -> finish(id, false, manual, action), 4500);
        sample(id, manual, action);
    }

    private void sample(int id, boolean manual, Runnable action) {
        if (!pending || id != epoch || !foreground()) return;
        if (dialog != null || !activity.hasWindowFocus()) {
            main.postDelayed(() -> sample(id, manual, action), 80);
            return;
        }
        safety.accept(manual, ok -> finish(id, Boolean.TRUE.equals(ok), manual, action));
    }

    private void finish(int id, boolean ok, boolean manual, Runnable action) {
        if (!pending || id != epoch) return;
        pending = false;
        if (foreground() && activity.hasWindowFocus()) {
            if (ok) action.run();
            else if (manual) notice(R.string.app_update_blocked);
        }
    }

    public boolean check(boolean manual) {
        if (!foreground() || dialog != null || pending) return false;
        if (active != null) {
            if (manual) whenSafe(true, () -> offerDownload(true));
            return true;
        }
        if (busy) {
            if (!manual && checking) checkQueued = true;
            if (manual && checking) { manualCheck = true; notice(R.string.app_update_checking); }
            else if (manual) notice(R.string.app_update_already_downloading);
            return true;
        }
        whenSafe(manual, () -> beginCheck(manual));
        return true;
    }

    private boolean canInstall() {
        return Build.VERSION.SDK_INT < 26 || activity.getPackageManager().canRequestPackageInstalls();
    }

    private void beginCheck(boolean manual) {
        if (active != null) { offerDownload(manual); return; }
        long remaining = nextCheckAt - SystemClock.elapsedRealtime();
        if (!manual && remaining > 0) {
            if (checkFailed) queueRetry(remaining);
            offerDownload(false);
            return;
        }
        main.removeCallbacks(retryCheck);
        checkQueued = false;
        busy = checking = true;
        manualCheck = manual;
        if (manual) notice(R.string.app_update_checking);
        io.execute(() -> {
            try {
                removeCompletedDownloads();
                HttpsURLConnection conn = connect(feed);
                Release found;
                try {
                    if (conn.getResponseCode() != 200) throw invalid();
                    try (InputStream input = conn.getInputStream()) {
                        found = new Release(activity.getPackageName(),
                                new JSONObject(new String(smallBody(input), StandardCharsets.UTF_8)));
                    }
                } finally { conn.disconnect(); }
                Release next = found.version > installed ? found : null;
                File cached = next == null ? null : cachedPackage(next);
                // Invalidate a superseded local offer even if the next launch is offline.
                rememberVerified(activity, cached == null ? null : next);
                activity.runOnUiThread(() -> {
                    busy = checking = false;
                    if (closed) return;
                    checkFailed = false;
                    nextCheckAt = SystemClock.elapsedRealtime() + CHECK_INTERVAL_MS;
                    if (active != null) return;
                    verified = cached;
                    available = next;
                    failedDownload = false;
                    boolean requested = manualCheck;
                    if (available != null) {
                        if (requested && foreground()) whenSafe(true, () -> offerDownload(true));
                        else scheduleRestore();
                    }
                    else if (requested && foreground()) notice(R.string.app_update_current);
                });
            } catch (Exception failure) {
                // Never fall back after a rejected feed, HTTP status or TLS error.
                Release offline = failure instanceof java.net.UnknownHostException ||
                        failure instanceof java.net.ConnectException ||
                        failure instanceof java.net.NoRouteToHostException ||
                        failure instanceof java.net.SocketTimeoutException ? lastVerified() : null;
                File cached = offline == null ? null : cachedPackage(offline);
                activity.runOnUiThread(() -> {
                    busy = checking = false;
                    if (closed || active != null) return;
                    available = cached == null ? null : offline;
                    verified = cached;
                    checkFailed = true;
                    nextCheckAt = SystemClock.elapsedRealtime() + CHECK_RETRY_MS;
                    if (checkQueued && foreground()) queueRetry(CHECK_RETRY_MS);
                    if (cached != null) {
                        if (manualCheck && foreground()) whenSafe(true, () -> offerDownload(true));
                        else scheduleRestore();
                    } else if (manualCheck && foreground()) whenSafe(true, () -> {
                        // A check failure must never suggest that the app is current.
                        notice(R.string.app_update_check_failed);
                    });
                });
            }
        });
    }

    // A reconnect during an in-flight failure or its cooldown must not be
    // dropped until the next five-minute tick. Coalesce it into a single retry.
    private void queueRetry(long delay) {
        main.removeCallbacks(retryCheck);
        main.postDelayed(retryCheck, delay);
    }

    private static HttpsURLConnection connect(String relative) throws IOException {
        HttpsURLConnection conn = (HttpsURLConnection)new URL(ORIGIN + relative).openConnection();
        conn.setInstanceFollowRedirects(false);
        conn.setUseCaches(false);
        conn.setConnectTimeout(12_000);
        conn.setReadTimeout(30_000);
        conn.setRequestProperty("Accept-Encoding", "identity");
        conn.setRequestProperty("Cache-Control", "no-cache");
        return conn;
    }

    private static byte[] smallBody(InputStream input) throws IOException {
        ByteArrayOutputStream body = new ByteArrayOutputStream();
        byte[] buffer = new byte[1024];
        for (int n; (n = input.read(buffer)) >= 0;) {
            if (body.size() + n > MAX_METADATA) throw invalid();
            body.write(buffer, 0, n);
        }
        return body.toByteArray();
    }

    private void postpone() {
        main.removeCallbacks(restore);
        if (available != null) activity.getSharedPreferences("android-updates", 0).edit()
                .putLong("postponedVersion", available.version)
                .putLong("postponedAt", System.currentTimeMillis()).apply();
    }

    private boolean postponed() {
        SharedPreferences prefs = activity.getSharedPreferences("android-updates", 0);
        long age = System.currentTimeMillis() - prefs.getLong("postponedAt", 0);
        return prefs.getLong("postponedVersion", -1) == available.version &&
                age >= 0 && age < REMIND_AFTER_MS;
    }

    private void clearPostponement() {
        activity.getSharedPreferences("android-updates", 0).edit()
                .remove("postponedVersion").remove("postponedAt").apply();
    }

    private void offerDownload(boolean manual) {
        if (available == null || dialog != null || !foreground() || busy) return;
        if (!manual && postponed()) return;
        Release choice = available;
        if (active != null) {
            if (manual) active.quiet = false;
            showProgress(active);
            return;
        }
        if (verified != null && verified.exists()) {
            offerInstallation();
            return;
        }
        UpdateSheet choicePanel = new UpdateSheet(activity, current, choice.label, choice.bytes);
        choicePanel.message(failedDownload ? R.string.app_update_verify_failed : R.string.app_update_size, true);
        choicePanel.whatsNew(choice.notes);
        show(choicePanel, failedDownload ? R.string.app_update_retry : R.string.app_update_download,
                () -> download(choice), R.string.app_update_later, this::postpone);
    }

    private void show(UpdateSheet sheet, int positive, Runnable accept, int negative, Runnable later) {
        if (closed || !foreground()) return;
        main.removeCallbacks(restore);
        panel = sheet;
        AlertDialog current = sheet.dialog(positive, () -> whenSafe(true, accept), negative, later);
        dialog = current;
        current.setOnCancelListener(d -> later.run());
        current.setOnDismissListener(d -> {
            if (dialog == d) { dialog = null; panel = null; visible.accept(false); }
        });
        current.show();
        visible.accept(true);
        sheet.fit(current);
    }

    // One accepted transfer per application process. The worker owns no Activity
    // or Flutter engine. A fresh screen can rejoin without fetching the APK twice.
    private static Download active;

    private static void rememberVerified(Context context, Release release) {
        SharedPreferences prefs = context.getSharedPreferences("android-updates", 0);
        String value = release == null ? "" : release.manifest;
        if (!prefs.contains("requestedRelease") && value.equals(prefs.getString(VERIFIED_MANIFEST, ""))) return;
        prefs.edit().remove("requestedRelease").remove("requestedAt")
                .putString(VERIFIED_MANIFEST, value).apply();
    }

    private Release lastVerified() {
        String value = activity.getSharedPreferences("android-updates", 0).getString(VERIFIED_MANIFEST, "");
        if (value.isEmpty()) return null;
        try {
            Release saved = new Release(activity.getPackageName(), new JSONObject(value));
            return saved.version > installed ? saved : null;
        } catch (Exception invalid) {
            return null;
        }
    }

    private static final class Download implements Runnable {
        final Context app;
        final Release release;
        int loaded;
        boolean validating, quiet;
        final Handler main = new Handler(Looper.getMainLooper());
        WeakReference<BusinessUpdates> owner;

        Download(BusinessUpdates updates, Release release) {
            this.release = release;
            app = updates.activity.getApplicationContext();
            owner = new WeakReference<>(updates);
        }

        void progress(int bytes, boolean verifying) {
            main.post(() -> {
                loaded = bytes;
                validating = verifying;
                BusinessUpdates target = owner.get();
                if (active == this && target != null && target.foreground()
                        && !quiet && target.panel != null) {
                    target.panel.progress(bytes, release.bytes, verifying);
                }
            });
        }

        @Override public void run() {
            try {
                File file = fetchAndVerify(this);
                rememberVerified(app, release);
                main.post(() -> complete(file));
            } catch (Exception failure) {
                main.post(() -> complete(null));
            }
        }

        void complete(File file) {
            if (active != this) return;
            active = null;
            BusinessUpdates target = owner.get();
            if (target != null && !target.closed) target.downloadFinished(release, file);
        }
    }

    private void download(Release release) {
        if (busy || !foreground() || active != null || available != release) return;
        clearPostponement();
        failedDownload = false;
        Download transfer = new Download(this, release);
        active = transfer;
        showProgress(transfer);
        io.execute(transfer);
    }

    private void showProgress(Download transfer) {
        if (transfer != active || transfer.quiet || !foreground() || dialog != null) return;
        transfer.owner = new WeakReference<>(this);
        Release release = available = transfer.release;
        UpdateSheet downloading = new UpdateSheet(activity, current, release.label, release.bytes);
        downloading.progress(transfer.loaded, release.bytes, transfer.validating);
        show(downloading, 0, null, R.string.app_update_background, () -> transfer.quiet = true);
    }

    private void downloadFinished(Release release, File file) {
        if (dialog != null) dialog.dismiss();
        available = release;
        verified = file;
        failedDownload = file == null;
        scheduleRestore();
    }

    private static File fetchAndVerify(Download transfer) throws Exception {
        Release release = transfer.release;
        File dir = new File(transfer.app.getCacheDir(), "verified-android-updates");
        if (!dir.mkdirs() && !dir.isDirectory()) throw invalid();
        File staging = new File(transfer.app.getCacheDir(), "staged-android-updates");
        if (!staging.mkdirs() && !staging.isDirectory()) throw invalid();
        File temp = File.createTempFile("mark-update-", ".apk", staging);
        try {
            HttpsURLConnection conn = connect(release.file);
            MessageDigest digest = MessageDigest.getInstance("SHA-256");
            int total = 0;
            try {
                if (conn.getResponseCode() != 200) throw invalid();
                long length = conn.getContentLengthLong();
                if (length >= 0 && length != release.bytes) throw invalid();
                try (InputStream input = conn.getInputStream(); FileOutputStream out = new FileOutputStream(temp)) {
                    byte[] buffer = new byte[64 * 1024];
                    long lastPaint = 0;
                    for (int n; (n = input.read(buffer)) >= 0;) {
                        if (Thread.currentThread().isInterrupted() || (total += n) > release.bytes) throw invalid();
                        digest.update(buffer, 0, n);
                        out.write(buffer, 0, n);
                        long now = SystemClock.elapsedRealtime();
                        if (now - lastPaint >= 100 || total == release.bytes) { transfer.progress(total, false); lastPaint = now; }
                    }
                    out.getFD().sync();
                }
            } finally { conn.disconnect(); }
            transfer.progress(total, true);
            if (total != release.bytes || !hex(digest.digest()).equals(release.hash)) throw invalid();
            verifyPackage(transfer.app, temp, release);
            File result = release.cacheFile(dir);
            android.system.Os.rename(temp.getAbsolutePath(), result.getAbsolutePath());
            return result;
        } finally { if (temp.exists()) temp.delete(); }
    }

    private void removeCompletedDownloads() {
        File[] packages = new File(activity.getCacheDir(), "verified-android-updates").listFiles();
        if (packages != null) for (File file : packages) {
            String name = file.getName();
            if (!name.matches("[0-9]{1,10}-[0-9a-f]{64}\\.apk")) continue;
            long version = Long.parseLong(name.substring(0, name.indexOf('-')));
            if (version <= installed) file.delete();
        }
        File[] interrupted = new File(activity.getCacheDir(), "staged-android-updates").listFiles();
        if (interrupted != null) for (File file : interrupted) {
            if (file.getName().matches("mark-update-[0-9-]+\\.apk") &&
                    System.currentTimeMillis() - file.lastModified() > REMIND_AFTER_MS) file.delete();
        }
    }

    @SuppressWarnings("deprecation")
    private static void verifyPackage(Context app, File file, Release release) throws Exception {
        PackageManager pm = app.getPackageManager();
        int flags = Build.VERSION.SDK_INT >= 28 ? PackageManager.GET_SIGNING_CERTIFICATES : PackageManager.GET_SIGNATURES;
        PackageInfo archive = pm.getPackageArchiveInfo(file.getAbsolutePath(), flags);
        PackageInfo installed = pm.getPackageInfo(app.getPackageName(), flags);
        if (archive == null || !installed.packageName.equals(archive.packageName) ||
                code(archive) != release.version || !release.label.equals(archive.versionName) ||
                code(archive) <= code(installed)) throw invalid();
        Set<String> expected = signers(installed);
        if (expected.isEmpty() || !expected.equals(signers(archive))) throw invalid();
    }

    @SuppressWarnings("deprecation")
    private static long code(PackageInfo info) {
        return Build.VERSION.SDK_INT >= 28 ? info.getLongVersionCode() : info.versionCode;
    }

    @SuppressWarnings("deprecation")
    private static Set<String> signers(PackageInfo info) throws Exception {
        Signature[] sigs = Build.VERSION.SDK_INT >= 28
                ? (info.signingInfo == null ? null : info.signingInfo.getApkContentsSigners()) : info.signatures;
        Set<String> values = new HashSet<>();
        if (sigs == null || Arrays.asList(sigs).contains(null)) return values;
        for (Signature sig : sigs) values.add(hex(MessageDigest.getInstance("SHA-256").digest(sig.toByteArray())));
        return values;
    }

    private File cachedPackage(Release release) {
        File candidate = release.cacheFile(new File(activity.getCacheDir(), "verified-android-updates"));
        try {
            if (!release.matchesBytes(candidate)) return null;
            verifyPackage(activity, candidate, release);
            return candidate;
        } catch (Exception invalidCache) {
            return null;
        }
    }

    private void prepareInstaller(Release release) {
        if (!foreground() || busy || release != available) return;
        busy = true;
        int accepted = epoch;
        io.execute(() -> {
            File checked = cachedPackage(release);
            activity.runOnUiThread(() -> {
                busy = false;
                if (closed || release != available) return;
                verified = checked;
                if (accepted != epoch || !foreground()) {
                    scheduleRestore();
                    return;
                }
                if (checked == null) {
                    notice(R.string.app_update_verify_failed);
                    failedDownload = true;
                    scheduleRestore();
                    return;
                }
                // Revalidate the live document after disk I/O. A pause or a
                // draft opened meanwhile must cancel this tap.
                whenSafe(true, () -> openInstaller(checked));
            });
        });
    }

    private void openInstaller(File checked) {
        if (!foreground() || verified != checked) return;
        try {
            if (!canInstall() || !checked.isFile()) { notice(R.string.app_update_install_failed); return; }
            Uri uri = FileProvider.getUriForFile(activity, activity.getPackageName() + ".updates", checked);
            Intent intent = new Intent(Intent.ACTION_VIEW).setDataAndType(uri, "application/vnd.android.package-archive");
            intent.setClipData(ClipData.newRawUri(activity.getTitle(), uri));
            intent.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);
            activity.startActivity(intent);
        } catch (ActivityNotFoundException | SecurityException | IllegalArgumentException failure) {
            notice(R.string.app_update_install_failed);
        }
    }

    private void offerInstallation() {
        if (!foreground() || dialog != null || verified == null) return;
        boolean allowed = canInstall();
        UpdateSheet ready = new UpdateSheet(activity, current, available.label, available.bytes);
        ready.message(allowed ? R.string.app_update_ready : R.string.app_update_permission, false);
        ready.whatsNew(available.notes);
        show(ready, allowed ? R.string.app_update_install : R.string.app_update_settings,
                     () -> {
                        if (!foreground()) return;
                        clearPostponement();
                        try {
                            if (allowed) {
                                prepareInstaller(available);
                            } else {
                                activity.startActivity(new Intent(Settings.ACTION_MANAGE_UNKNOWN_APP_SOURCES,
                                        Uri.fromParts("package", activity.getPackageName(), null)));
                            }
                        } catch (ActivityNotFoundException | SecurityException | IllegalArgumentException failure) {
                            notice(R.string.app_update_install_failed);
                        }
                     }, R.string.app_update_later, this::postpone);
    }

    void notice(int resource) {
        if (closed) return;
        Toast.makeText(activity, UpdateSheet.localized(activity).getString(resource), Toast.LENGTH_SHORT).show();
    }

    public void close() {
        closed = true;
        pause();
        main.removeCallbacksAndMessages(null);
        // A verified download may complete after the UI closes while Android
        // keeps this process alive. Never start an installer in the background.
        if (active != null && active.owner.get() == this) active.owner.clear();
        io.shutdown();
    }
}
