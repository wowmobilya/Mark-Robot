package tr.com.wowfurniture.businessupdates;

import android.app.Activity;
import android.content.ClipData;
import android.content.Intent;
import android.net.Uri;
import android.os.SystemClock;
import android.webkit.WebView;
import io.flutter.plugin.common.MethodChannel;
import java.io.File;
import java.io.FileOutputStream;
import java.io.IOException;
import java.util.Map;
import java.util.UUID;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;

/** Single-use, foreground-only handoff. The caller chooses the recipient in Android. */
final class DocumentShare {
    private static final ExecutorService IO = Executors.newSingleThreadExecutor();
    private final Activity activity;
    private final BusinessOwnerLogin owner;
    private int generation;
    private boolean printing;
    private String grant, scope;
    private long deadline;

    DocumentShare(Activity activity, BusinessOwnerLogin owner) {
        this.activity = activity;
        this.owner = owner;
        IO.execute(() -> prune(activity.getCacheDir()));
    }

    void invalidate() {
        generation++;
        grant = scope = null;
    }

    void begin(Object argument, MethodChannel.Result result) {
        invalidate();
        if (printing || !(argument instanceof String)) {
            result.success(false);
            return;
        }
        final int id = generation;
        WebView view = owner.downloadView();
        WowDownloads.captureShare(activity, view, (String)argument, true, value -> {
            if (id != generation || value == null || view != owner.downloadView()) {
                result.success(false);
                return;
            }
            grant = (String)argument;
            scope = value;
            deadline = SystemClock.elapsedRealtime() + 30000;
            result.success(true);
        });
    }

    void send(Object argument, MethodChannel.Result result) {
        String expected = scope, key = grant;
        invalidate();
        final int id = generation;
        WebView view = owner.downloadView();
        if (expected == null || view == null || !(argument instanceof Map)
                || SystemClock.elapsedRealtime() > deadline) {
            result.success(false);
            return;
        }
        Map<?,?> payload = (Map<?,?>)argument;
        Object name = payload.get("name"), data = payload.get("bytes");
        if (!(name instanceof String) || !(data instanceof byte[]) || ((byte[])data).length == 0
                || ((byte[])data).length > 32 * 1024 * 1024) {
            result.success(false);
            return;
        }
        IO.execute(() -> {
            File file = null;
            try {
                byte[] bytes = (byte[])data;
                WowDownloads.Item item = WowDownloads.identify((String)name, "", bytes, Math.min(65536,bytes.length));
                if (item == null || !(item.name.endsWith(".pdf") || item.name.endsWith(".xlsx")))
                    throw new IOException();
                // The one-use grant determines the operation. A print permission
                // must never allow sharing a file outside the system print UI.
                if (WowDownloads.printGrant(key)) {
                    if (!item.name.endsWith(".pdf")) throw new IOException();
                    PdfPrint adapter = PdfPrint.prepare(activity.getCacheDir(), item.name, bytes,
                            () -> printing = false);
                    activity.runOnUiThread(() -> WowDownloads.captureShare(activity, view, key, false, current -> {
                        if (printing || id != generation || !expected.equals(current)
                                || view != owner.downloadView() || SystemClock.elapsedRealtime() > deadline) {
                            result.success(false);
                            return;
                        }
                        printing = adapter.open(activity);
                        result.success(printing);
                    }));
                    return;
                }
                File directory = new File(new File(activity.getCacheDir(),"wow-share"), UUID.randomUUID().toString());
                if (!directory.mkdirs()) throw new IOException();
                file = new File(directory,item.name);
                try (FileOutputStream out = new FileOutputStream(file)) { out.write(bytes); }
                final File pending = file;
                activity.runOnUiThread(() -> WowDownloads.captureShare(activity, view, key, false, current -> {
                    boolean opened = false;
                    if (id == generation && expected.equals(current) && view == owner.downloadView()
                            && SystemClock.elapsedRealtime() <= deadline) {
                        try {
                            Uri uri = DocumentShareProvider.getUriForFile(activity,activity.getPackageName()+".documents",pending);
                            Intent send = new Intent(Intent.ACTION_SEND).setType(item.type)
                                    .putExtra(Intent.EXTRA_STREAM,uri).addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);
                            send.setClipData(ClipData.newRawUri("WOW",uri));
                            activity.startActivity(Intent.createChooser(send,null));
                            opened = true;
                        } catch (RuntimeException unavailable) { /* No target or activity stopped. */ }
                    }
                    if (!opened) IO.execute(() -> discard(pending));
                    result.success(opened);
                }));
            } catch (IOException | RuntimeException error) {
                if (file != null) discard(file);
                activity.runOnUiThread(() -> result.success(false));
            }
        });
    }

    private static void discard(File file) {
        if (file.delete()) file.getParentFile().delete();
    }

    private static void prune(File cache) {
        File[] dirs = new File(cache,"wow-share").listFiles();
        if (dirs == null) return;
        for (File dir : dirs) {
            if (!dir.getName().matches("[a-f0-9-]{36}")) continue;
            File[] files = dir.listFiles();
            if (files == null) continue;
            for (File file : files) {
                if (file.isFile() && DocumentShareProvider.expired(file)) discard(file);
            }
        }
    }
}
