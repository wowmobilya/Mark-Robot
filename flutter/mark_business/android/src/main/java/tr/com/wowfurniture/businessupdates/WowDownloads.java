package tr.com.wowfurniture.businessupdates;

import android.app.Activity;
import android.content.ContentResolver;
import android.content.ContentValues;
import android.net.Uri;
import android.os.Build;
import android.os.Environment;
import android.provider.MediaStore;
import android.webkit.WebView;
import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.nio.charset.StandardCharsets;
import java.text.Normalizer;
import java.util.Locale;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.TimeUnit;
import java.util.concurrent.atomic.AtomicReference;
import java.util.function.Consumer;

/** Only explicit, authenticated exports. Unsupported formats keep the system's Save As picker. */
public final class WowDownloads {
    private WowDownloads() {}
    private static final int LIMIT = 32 * 1024 * 1024;
    private static final String SITE = "https://markrobot.wowfurniture.com.tr";
    private static final String SCOPE = "(()=>{const s=window.WFCloud?.getSnapshot?.()||window.WFModules?.getSession?.();"
        + "if(window!==top||document.hidden||document.documentElement.dataset.wfAccountState!=='ready'"
        + "||window.WFAccountAccess?.isRevalidating?.()!==false||s?.authenticated!==true"
        + "||!s.userId||!s.workspaceId||s.currentAccount?.id!==s.userId||s.currentAccount?.status!=='active')return null;"
        + "return [s.userId,s.workspaceId,s.sessionVersion,s.authGeneration,s.revision,performance.timeOrigin]})()";

    private static String folder(String app) {
        switch (app) {
            case "tr.com.wowfurniture.wowmanagement": return "WOW MANAGEMENT";
            case "tr.com.wowfurniture.wowchat": return "WOW CHAT";
            case "tr.com.wowfurniture.markaccounting": return "WOW ACCOUNTING";
            case "tr.com.wowfurniture.markshowroom": return "WOW SALES";
            default: return null;
        }
    }

    private static boolean page(String app, String url) {
        if (url == null || folder(app) == null) return false;
        String path = app.endsWith(".wowchat") ? "/chat/" : app.endsWith(".markaccounting") ? "/accounting/"
                : app.endsWith(".markshowroom") ? "/showroom/" : "/";
        String base = url.split("[?#]", 2)[0];
        return base.equals(SITE + path) || base.equals(SITE + path + "index.html");
    }

    private static boolean visible(Activity host, WebView web) {
        return web != null && !host.isFinishing() && !host.isDestroyed() && host.hasWindowFocus()
                && web.isAttachedToWindow() && web.isShown() && WowOwnerDiscovery.unlocked(host)
                && page(host.getPackageName(), web.getUrl());
    }

    /** UI thread. Touch/keyboard is consumed by DeviceFiles. Flutter checks transient user activation. */
    public static void capture(Activity host, WebView web, boolean requireActivation, Consumer<String> result) {
        try {
            if (Build.VERSION.SDK_INT < 29 || !visible(host, web)) { result.accept(null); return; }
            web.evaluateJavascript((requireActivation ? "navigator.userActivation?.isActive===true&&" : "") + SCOPE,
                value -> result.accept(value != null && value.startsWith("[") && value.length() < 512
                        && visible(host, web) ? value : null));
        } catch (RuntimeException unavailable) { result.accept(null); }
    }

    static boolean printGrant(Object grant) {
        return "invoices.print".equals(grant) || "payments.print".equals(grant);
    }

    // No MediaStore API requirement for a private cache file. Check both the
    // user gesture and the same live account/role at the point of handoff.
    static void captureShare(Activity host, WebView web, String grant, boolean first, Consumer<String> result) {
        if (!"invoices.export".equals(grant) && !"payments.export".equals(grant) && !printGrant(grant)) {
            result.accept(null);
            return;
        }
        String check = "window.WFAccountAccess?.can?.('" + grant + "')===true&&"
                + (first ? "navigator.userActivation?.isActive===true&&window.__wowShareTap?.('" + grant + "')===true&&" : "");
        try {
            if (!visible(host,web)) { result.accept(null); return; }
            web.evaluateJavascript(check + SCOPE, value -> result.accept(value != null && value.startsWith("[")
                    && value.length() < 512 && visible(host,web) ? value : null));
        } catch (RuntimeException unavailable) { result.accept(null); }
    }

    private static void check(Activity host, WebView web, String expected) throws InterruptedException {
        CountDownLatch latch = new CountDownLatch(1);
        AtomicReference<String> current = new AtomicReference<>();
        host.runOnUiThread(() -> capture(host, web, false, value -> { current.set(value); latch.countDown(); }));
        if (expected == null || !latch.await(3, TimeUnit.SECONDS) || !expected.equals(current.get()))
            throw new SecurityException();
    }

    static final class Item {
        final String name, type, category;
        Item(String stem, String extension, String type) {
            while (stem.getBytes(StandardCharsets.UTF_8).length > 180)
                stem = stem.substring(0, stem.offsetByCodePoints(stem.length(), -1));
            name = (stem.isEmpty() ? "download" : stem) + "." + extension;
            this.type = type;
            category = type.startsWith("image/") ? "Images" : type.startsWith("video/") ? "Video"
                    : type.startsWith("audio/") ? "Audio" : "Documents";
        }
    }

    // Normalize before checking extensions. Unknown, executable, backup and credential files are
    // never silently published. MIME alone is not sufficient for binary file types.
    static Item identify(String original, String supplied, byte[] bytes, int n) {
        if (original == null || original.length() > 512 || supplied == null || supplied.length() > 160 || n < 1) return null;
        String safe = Normalizer.normalize(original, Normalizer.Form.NFKC)
                .replaceAll("[\\p{C}/\\\\:*?\"<>|]", "_").trim().replaceAll("[. ]+$", "");
        if (safe.startsWith(".") || safe.toLowerCase(Locale.ROOT).matches(
                ".*(backup|back-up|restore|auth|password|credential|secret|token|session|private|نسخ[ةه]|احتياط|yedek|sauvegarde|резерв).*")) return null;
        int dot = safe.lastIndexOf('.');
        if (dot < 1) return null;
        String ext = safe.substring(dot + 1).toLowerCase(Locale.ROOT);
        String stem = safe.substring(0, dot).replace('.', '_').trim();
        String mime = supplied.split(";", 2)[0].trim().toLowerCase(Locale.ROOT);
        String h = new String(bytes, 0, n, StandardCharsets.ISO_8859_1);
        if (ext.equals("pdf") && h.startsWith("%PDF-")) return new Item(stem, ext, "application/pdf");
        if (ext.matches("jpg|jpeg") && h.startsWith("\377\330\377")) return new Item(stem, "jpg", "image/jpeg");
        if (ext.equals("png") && h.startsWith("\211PNG\r\n\032\n") && h.startsWith("IHDR", 12)) return new Item(stem, ext, "image/png");
        if (ext.equals("gif") && (h.startsWith("GIF87a") || h.startsWith("GIF89a"))) return new Item(stem, ext, "image/gif");
        if (h.startsWith("RIFF")) {
            if (ext.equals("webp") && h.startsWith("WEBP", 8)) return new Item(stem, ext, "image/webp");
            if (ext.equals("wav") && h.startsWith("WAVE", 8)) return new Item(stem, ext, "audio/wav");
            if (ext.equals("avi") && h.startsWith("AVI ", 8)) return new Item(stem, ext, "video/x-msvideo");
        }
        if (n >= 12 && h.startsWith("ftyp", 4)) {
            if (ext.equals("mp4")) return new Item(stem, ext, "video/mp4");
            if (ext.equals("m4a")) return new Item(stem, ext, "audio/mp4");
            if (ext.equals("mov")) return new Item(stem, ext, "video/quicktime");
            if (ext.matches("heic|avif")) return new Item(stem, ext, "image/" + ext);
        }
        if (ext.equals("webm") && h.startsWith("\032E\337\243")) return new Item(stem, ext, mime.equals("audio/webm") ? mime : "video/webm");
        if (ext.equals("ogg") && h.startsWith("OggS")) return new Item(stem, ext, "audio/ogg");
        if (ext.equals("mp3") && (h.startsWith("ID3") || (n > 1 && bytes[0] == -1 && (bytes[1] & 0xe0) == 0xe0)))
            return new Item(stem, ext, "audio/mpeg");
        if (h.startsWith("PK\003\004")) {
            String office = "application/vnd.openxmlformats-officedocument.";
            if (ext.equals("xlsx")) return new Item(stem, ext, office + "spreadsheetml.sheet");
            if (ext.equals("docx")) return new Item(stem, ext, office + "wordprocessingml.document");
            if (ext.equals("pptx")) return new Item(stem, ext, office + "presentationml.presentation");
        }
        if (h.startsWith("\320\317\021\340\241\261\032\341")) {
            if (ext.equals("xls")) return new Item(stem, ext, "application/vnd.ms-excel");
            if (ext.equals("doc")) return new Item(stem, ext, "application/msword");
            if (ext.equals("ppt")) return new Item(stem, ext, "application/vnd.ms-powerpoint");
        }
        if (ext.matches("csv|tsv|txt") && mime.matches("text/(plain|csv|tab-separated-values)|application/(octet-stream|vnd.ms-excel)")
                && !h.contains("\0") && !h.startsWith("MZ") && !h.startsWith("\177ELF") && !h.startsWith("PK\003\004")
                && !h.contains("/team/#") && !h.contains("#wf-device-pair=") && !h.contains("access_token")
                && !h.contains("refresh_token") && !h.contains("tokenHash"))
            return new Item(stem, ext, ext.equals("csv") ? "text/csv" : ext.equals("tsv") ? "text/tab-separated-values" : "text/plain");
        return null;
    }

    /** Worker thread only. A null result means this format needs the system picker. */
    public static String save(Activity host, WebView web, String scope, String name, String type, InputStream in, long size)
            throws IOException, InterruptedException {
        if (Build.VERSION.SDK_INT < 29) return null;
        String app = folder(host.getPackageName());
        if (app == null || size <= 0 || size > LIMIT) throw new SecurityException();
        byte[] buffer = new byte[64 * 1024];
        int first = in.read(buffer);
        Item item = identify(name, type, buffer, first);
        check(host, web, scope);
        if (item == null) return null;
        String directory = Environment.DIRECTORY_DOWNLOADS + "/" + app + "/" + item.category + "/";
        publish(host.getContentResolver(), directory, item, in, buffer, first, size, () -> check(host, web, scope));
        return directory;
    }

    private interface Check { void run() throws InterruptedException; }

    @android.annotation.TargetApi(29)
    private static void publish(ContentResolver resolver, String directory, Item item, InputStream in,
                                byte[] buffer, int first, long expected, Check validate) throws IOException, InterruptedException {
        ContentValues row = new ContentValues();
        row.put(MediaStore.Downloads.DISPLAY_NAME, item.name);
        row.put(MediaStore.Downloads.MIME_TYPE, item.type);
        row.put(MediaStore.Downloads.RELATIVE_PATH, directory);
        row.put(MediaStore.Downloads.IS_PENDING, 1);
        Uri uri = resolver.insert(MediaStore.Downloads.getContentUri(MediaStore.VOLUME_EXTERNAL_PRIMARY), row);
        if (uri == null) throw new IOException();
        boolean complete = false;
        try {
            long size = 0;
            try (OutputStream out = resolver.openOutputStream(uri, "w")) {
                if (out == null) throw new IOException();
                for (int n = first; n > 0; n = in.read(buffer)) {
                    size += n;
                    if (size > expected) throw new IOException();
                    out.write(buffer, 0, n);
                }
            }
            if (size != expected) throw new IOException();
            validate.run();
            row.clear();
            row.put(MediaStore.Downloads.IS_PENDING, 0);
            if (resolver.update(uri, row, null, null) != 1) throw new IOException();
            complete = true;
        } finally {
            if (!complete) resolver.delete(uri, null, null);
        }
    }
}
