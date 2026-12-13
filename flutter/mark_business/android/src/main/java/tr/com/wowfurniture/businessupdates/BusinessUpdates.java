package tr.com.wowfurniture.businessupdates;

import android.app.Activity;
import android.app.AlertDialog;
import android.content.ActivityNotFoundException;
import android.content.ClipData;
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
import java.net.URL;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.util.Arrays;
import java.util.HashSet;
import java.util.Set;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.function.Consumer;
import javax.net.ssl.HttpsURLConnection;
import static tr.com.wowfurniture.businessupdates.Release.invalid;

/** WOW CHAT update flow shared by the two independent business applications. */
public final class BusinessUpdates {
    private static final String ORIGIN = "https://markrobot.wowfurniture.com.tr/business-updates/";
    private static final int MAX_METADATA = 8192;
    private static final long CHECK_INTERVAL_MS = 5 * 60 * 1000L;
    private static final long CHECK_RETRY_MS = 30_000L;
    private static final long REMIND_AFTER_MS = 24 * 60 * 60 * 1000L;
    private final Activity activity;
    private final Consumer<Consumer<Boolean>> safety;
    private final Consumer<Boolean> visible;
    private final ExecutorService io = Executors.newSingleThreadExecutor();
    private final Handler main = new Handler(Looper.getMainLooper());
    private final String feed;
    private final String current;
    private final int installed;
    private boolean busy, checking, manualCheck, quietDownload, openingSettings;
    private boolean resumed, pending;
    private int epoch;
    private volatile boolean closed;
    private long nextCheckAt;
    private Release available;
    private File verified;
    private AlertDialog dialog;
    private UpdateSheet panel;

    public BusinessUpdates(Activity activity, String current, int installed,
                           Consumer<Consumer<Boolean>> safety, Consumer<Boolean> visible) {
        this.activity = activity;
        this.current = current;
        this.installed = installed;
        this.safety = safety;
        this.visible = visible;
        feed = Release.app(activity.getPackageName()) + ".json";
    }

    public void resume() { resumed = true; }

    public void pause() {
        resumed = false;
        pending = false;
        epoch++;
        if (dialog != null) dialog.dismiss();
        // An accepted download may finish, but cannot open the installer itself.
    }

    private boolean foreground() {
        return resumed && !closed && !activity.isFinishing() && !activity.isDestroyed();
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
        safety.accept(ok -> finish(id, Boolean.TRUE.equals(ok), manual, action));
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
        if (busy) {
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
        if (openingSettings) {
            openingSettings = false;
            if (!canInstall()) postpone();
            else if (verified != null && verified.exists()) { offerInstallation(); return; }
        }
        if (!manual && SystemClock.elapsedRealtime() < nextCheckAt) {
            offerDownload(false);
            return;
        }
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
                activity.runOnUiThread(() -> {
                    busy = checking = false;
                    if (closed) return;
                    nextCheckAt = SystemClock.elapsedRealtime() + CHECK_INTERVAL_MS;
                    if (available == null || next == null || !available.hash.equals(next.hash)
                            || available.version != next.version || !available.label.equals(next.label)
                            || available.bytes != next.bytes) verified = null;
                    available = next;
                    boolean requested = manualCheck;
                    if (available != null) whenSafe(requested, () -> offerDownload(requested));
                    else if (requested && foreground()) notice(R.string.app_update_current);
                });
            } catch (Exception failure) {
                activity.runOnUiThread(() -> {
                    busy = checking = false;
                    available = null;
                    verified = null;
                    nextCheckAt = SystemClock.elapsedRealtime() + CHECK_RETRY_MS;
                    if (manualCheck && foreground()) whenSafe(true, () -> {
                        // A check failure must never suggest that the app is current.
                        notice(R.string.app_update_check_failed);
                    });
                });
            }
        });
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
        if (available != null) activity.getSharedPreferences("android-updates", 0).edit()
                .putLong("postponedVersion", available.version)
                .putLong("postponedAt", System.currentTimeMillis()).apply();
    }

    private void offerDownload(boolean manual) {
        if (available == null || dialog != null || !foreground()) return;
        android.content.SharedPreferences prefs = activity.getSharedPreferences("android-updates", 0);
        long age = System.currentTimeMillis() - prefs.getLong("postponedAt", 0);
        if (!manual && prefs.getLong("postponedVersion", -1) == available.version &&
                age >= 0 && age < REMIND_AFTER_MS) return;
        Release choice = available;
        if (verified != null && verified.exists()) {
            offerInstallation();
            return;
        }
        UpdateSheet choicePanel = new UpdateSheet(activity, current, choice.label, choice.bytes);
        choicePanel.message(R.string.app_update_size, true);
        choicePanel.whatsNew(choice.notes);
        show(choicePanel, R.string.app_update_download, () -> download(choice), R.string.app_update_later, this::postpone);
    }

    private void show(UpdateSheet sheet, int positive, Runnable accept, int negative, Runnable later) {
        if (closed || !foreground()) return;
        panel = sheet;
        AlertDialog current = sheet.dialog(positive, () -> whenSafe(true, accept), negative, later);
        dialog = current;
        current.setOnCancelListener(d -> later.run());
        current.setOnDismissListener(d -> {
            if (dialog == d) { dialog = null; panel = null; }
            visible.accept(false);
        });
        current.show();
        visible.accept(true);
        sheet.fit(current);
    }

    private void progress(Release release, int bytes, boolean verifying) {
        activity.runOnUiThread(() -> {
            if (closed || !busy || release != available || quietDownload || panel == null) return;
            panel.progress(bytes, release.bytes, verifying);
        });
    }

    private void download(Release release) {
        if (busy || closed) return;
        busy = true;
        quietDownload = false;
        activity.getWindow().getDecorView().post(() -> {
            if (!busy || closed || !foreground() || quietDownload) return;
            UpdateSheet downloading = new UpdateSheet(activity, current, release.label, release.bytes);
            downloading.progress(0, release.bytes, false);
            show(downloading, 0, null, R.string.app_update_background, () -> { quietDownload = true; postpone(); });
        });
        io.execute(() -> {
            try {
                File file = fetchAndVerify(release);
                activity.runOnUiThread(() -> {
                    busy = false;
                    if (closed) return;
                    verified = file;
                    if (dialog != null) dialog.dismiss();
                    if (!quietDownload) whenSafe(false, this::offerInstallation);
                });
            } catch (Exception failure) {
                activity.runOnUiThread(() -> {
                    busy = false;
                    if (closed) return;
                    postpone();
                    if (dialog != null) dialog.dismiss();
                    if (!quietDownload) whenSafe(true, () -> {
                        UpdateSheet retry = new UpdateSheet(activity, current, release.label, release.bytes);
                        retry.message(R.string.app_update_verify_failed, false);
                        show(retry, R.string.app_update_retry, () -> download(release),
                                R.string.app_update_later, this::postpone);
                    });
                });
            }
        });
    }

    private File fetchAndVerify(Release release) throws Exception {
        File dir = new File(activity.getCacheDir(), "verified-android-updates");
        if (!dir.mkdirs() && !dir.isDirectory()) throw invalid();
        File staging = new File(activity.getCacheDir(), "staged-android-updates");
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
                        if (closed || (total += n) > release.bytes) throw invalid();
                        digest.update(buffer, 0, n);
                        out.write(buffer, 0, n);
                        long now = SystemClock.elapsedRealtime();
                        if (now - lastPaint >= 100 || total == release.bytes) { progress(release, total, false); lastPaint = now; }
                    }
                    out.getFD().sync();
                }
            } finally { conn.disconnect(); }
            progress(release, total, true);
            if (total != release.bytes || !hex(digest.digest()).equals(release.hash)) throw invalid();
            verifyPackage(temp, release);
            File result = new File(dir, release.version + "-" + release.hash + ".apk");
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
    private void verifyPackage(File file, Release release) throws Exception {
        PackageManager pm = activity.getPackageManager();
        int flags = Build.VERSION.SDK_INT >= 28 ? PackageManager.GET_SIGNING_CERTIFICATES : PackageManager.GET_SIGNATURES;
        PackageInfo archive = pm.getPackageArchiveInfo(file.getAbsolutePath(), flags);
        PackageInfo installed = pm.getPackageInfo(activity.getPackageName(), flags);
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

    private static String hex(byte[] bytes) {
        char[] chars = new char[bytes.length * 2];
        final String alphabet = "0123456789abcdef";
        for (int i = 0; i < bytes.length; i++) {
            chars[i * 2] = alphabet.charAt((bytes[i] & 255) >>> 4);
            chars[i * 2 + 1] = alphabet.charAt(bytes[i] & 15);
        }
        return new String(chars);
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
                        try {
                            if (allowed) {
                                Uri uri = FileProvider.getUriForFile(activity, activity.getPackageName() + ".updates", verified);
                                Intent intent = new Intent(Intent.ACTION_VIEW).setDataAndType(uri, "application/vnd.android.package-archive");
                                intent.setClipData(ClipData.newRawUri(activity.getTitle(), uri));
                                intent.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);
                                postpone();
                                activity.startActivity(intent);
                            } else {
                                openingSettings = true;
                                activity.startActivity(new Intent(Settings.ACTION_MANAGE_UNKNOWN_APP_SOURCES,
                                        Uri.fromParts("package", activity.getPackageName(), null)));
                            }
                        } catch (ActivityNotFoundException | SecurityException | IllegalArgumentException failure) {
                            openingSettings = false;
                            postpone();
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
        io.shutdownNow();
    }
}
