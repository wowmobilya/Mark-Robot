package tr.com.wowfurniture.businessupdates;

import android.app.Activity;
import android.content.pm.PackageInfo;
import android.content.pm.PackageManager;
import io.flutter.embedding.engine.FlutterEngine;
import io.flutter.plugin.common.MethodChannel;
import java.util.Map;
import java.io.ByteArrayInputStream;
import android.webkit.WebView;

/** Only typed requests cross the Flutter boundary. The feed and APK paths stay native. */
public final class BusinessChannel {
    private final BusinessUpdates updates;
    private final DocumentShare documents;
    private final BusinessOwnerLogin ownerLogin;
    private final MethodChannel channel;
    private boolean closed, downloading;
    private String downloadScope;
    private long downloadUntil;

    @SuppressWarnings("deprecation")
    private final WowPortalLanguage portal;
    public BusinessChannel(Activity activity, FlutterEngine engine, WowPortalLanguage portal) {
        this.portal = portal;
        channel = new MethodChannel(engine.getDartExecutor().getBinaryMessenger(), "mark/business");
        ownerLogin = new BusinessOwnerLogin(activity);
        documents = new DocumentShare(activity, ownerLogin);
        final PackageInfo info;
        try {
            info = activity.getPackageManager().getPackageInfo(activity.getPackageName(), 0);
        } catch (PackageManager.NameNotFoundException impossible) {
            throw new IllegalStateException(impossible);
        }
        updates = new BusinessUpdates(activity, info.versionName, info.versionCode,
                (manual, answer) -> channel.invokeMethod("safeToUpdate", manual, new MethodChannel.Result() {
                    public void success(Object result) { answer.accept(Boolean.TRUE.equals(result)); }
                    public void error(String code, String message, Object details) { answer.accept(false); }
                    public void notImplemented() { answer.accept(false); }
                }),
                shown -> { if (!closed) channel.invokeMethod("updateVisible", shown); });
        channel.setMethodCallHandler((call, result) -> {
            switch (call.method) {
                case "portalReady":
                    if (!closed) portal.ready();
                    result.success(null);
                    break;
                case "bindOwnerLogin":
                    result.success(call.arguments instanceof Integer && ownerLogin.bind(
                            engine.getPlatformViewsControllerDelegator().getPlatformViewById((int) call.arguments), portal));
                    break;
                case "documentShareScope":
                    if (closed || downloading) result.success(false);
                    else documents.begin(call.arguments,result);
                    break;
                case "shareDocument":
                    if (closed || downloading) result.success(false);
                    else documents.send(call.arguments,result);
                    break;
                case "downloadScope":
                    if (closed || downloading) { result.success(false); break; }
                    downloadScope = null;
                    WowDownloads.capture(activity, ownerLogin.downloadView(), true, scope -> {
                        if (!closed && scope != null) {
                            downloadScope = scope;
                            downloadUntil = android.os.SystemClock.elapsedRealtime() + 30000;
                        }
                        result.success(downloadScope != null);
                    });
                    break;
                case "saveDownload":
                    saveDownload(activity, call.arguments, result);
                    break;
                case "businessAlerts":
                    if (android.os.Build.VERSION.SDK_INT >= 33
                            && call.arguments instanceof Map
                            && "scope".equals(((Map<?,?>)call.arguments).get("action"))
                            && ((Map<?,?>)call.arguments).get("scope") instanceof String
                            && ((String)((Map<?,?>)call.arguments).get("scope")).matches("[0-9a-f]{64}")
                            && activity.hasWindowFocus()
                            && activity.checkSelfPermission(android.Manifest.permission.POST_NOTIFICATIONS)
                                != PackageManager.PERMISSION_GRANTED) {
                        android.content.SharedPreferences permission = activity.getSharedPreferences("business.permission", 0);
                        if (!permission.getBoolean("alertsAsked", false)) {
                            permission.edit().putBoolean("alertsAsked", true).apply();
                            activity.requestPermissions(new String[]{android.Manifest.permission.POST_NOTIFICATIONS}, 429);
                        }
                    }
                    BusinessAlerts.handle(activity, call.arguments, result);
                    break;
                case "checkUpdate":
                    result.success(call.arguments instanceof Boolean && updates.check((Boolean) call.arguments));
                    break;
                case "background":
                    result.success(activity.moveTaskToBack(true));
                    break;
                case "version":
                    result.success(info.versionCode);
                    break;
                case "readAppearance":
                    Map<String, Object> saved = new java.util.HashMap<>(
                            activity.getSharedPreferences("mark.appearance", 0).getAll());
                    String pendingLanguage = portal.pendingLanguage();
                    if (pendingLanguage != null) saved.put("language", pendingLanguage);
                    result.success(saved);
                    break;
                case "appearance":
                    if (!(call.arguments instanceof Map)) { result.success(false); break; }
                    Map<?,?> appearance = (Map<?,?>) call.arguments;
                    Object lang = appearance.get("lang"), dark = appearance.get("dark");
                    if (!(lang instanceof String) || !((String)lang).matches("ar|en|fr|tr|ru")
                            || !(dark instanceof Boolean)) { result.success(false); break; }
                    activity.getSharedPreferences("mark.appearance", 0).edit()
                            .putString("language", (String)lang).putBoolean("dark", (Boolean)dark)
                            .putBoolean("reduced", Boolean.TRUE.equals(appearance.get("reduced")))
                            .putBoolean("teal", Boolean.TRUE.equals(appearance.get("teal"))).apply();
                    result.success(true);
                    break;
                default: result.notImplemented();
            }
        });
    }

    private void saveDownload(Activity activity, Object arguments, MethodChannel.Result reply) {
        String expected = downloadScope;
        downloadScope = null;
        WebView view = ownerLogin.downloadView();
        if (closed || downloading || expected == null || view == null || !(arguments instanceof Map)
                || android.os.SystemClock.elapsedRealtime() > downloadUntil) {
            reply.error("EXPIRED", null, null);
            return;
        }
        Map<?,?> file = (Map<?,?>) arguments;
        Object name = file.get("name"), type = file.get("type"), data = file.get("bytes");
        if (!(name instanceof String) || !(type instanceof String) || !(data instanceof byte[])
                || ((byte[]) data).length == 0 || ((byte[]) data).length > 32 * 1024 * 1024) {
            reply.error("INVALID_FILE", null, null);
            return;
        }
        downloading = true;
        new Thread(() -> {
            try (ByteArrayInputStream in = new ByteArrayInputStream((byte[]) data)) {
                String path = WowDownloads.save(activity, view, expected, (String) name, (String) type, in, in.available());
                activity.runOnUiThread(() -> { downloading = false; reply.success(path); });
            } catch (Exception failure) {
                activity.runOnUiThread(() -> { downloading = false; reply.error("SAVE_FAILED", null, null); });
            }
        }, "wow-business-export").start();
    }

    public void onInteraction() { ownerLogin.onInteraction(); }
    public void onPermissionResult(int code) { ownerLogin.onNotificationPermission(code); }
    public void teamApproved() { ownerLogin.teamApproved(); }
    public void focused() { ownerLogin.focused(); }
    public void resume() { ownerLogin.resume(); updates.resume(); }
    public void pause() { documents.invalidate(); downloadScope = null; ownerLogin.pause(); updates.pause(); }
    public void close() {
        closed = true;
        documents.invalidate();
        portal.attach(null);
        ownerLogin.close();
        channel.setMethodCallHandler(null);
        updates.close();
    }
}
