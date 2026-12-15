package tr.com.wowfurniture.businessupdates;

import android.app.Activity;
import android.content.pm.PackageInfo;
import android.content.pm.PackageManager;
import io.flutter.plugin.common.BinaryMessenger;
import io.flutter.plugin.common.MethodChannel;
import java.util.Map;

/** Only typed requests cross the Flutter boundary. The feed and APK paths stay native. */
public final class BusinessChannel {
    private final BusinessUpdates updates;
    private final MethodChannel channel;
    private boolean closed;

    @SuppressWarnings("deprecation")
    public BusinessChannel(Activity activity, BinaryMessenger messenger) {
        channel = new MethodChannel(messenger, "mark/business");
        final PackageInfo info;
        try {
            info = activity.getPackageManager().getPackageInfo(activity.getPackageName(), 0);
        } catch (PackageManager.NameNotFoundException impossible) {
            throw new IllegalStateException(impossible);
        }
        updates = new BusinessUpdates(activity, info.versionName, info.versionCode,
                answer -> channel.invokeMethod("safeToUpdate", null, new MethodChannel.Result() {
                    public void success(Object result) { answer.accept(Boolean.TRUE.equals(result)); }
                    public void error(String code, String message, Object details) { answer.accept(false); }
                    public void notImplemented() { answer.accept(false); }
                }),
                shown -> { if (!closed) channel.invokeMethod("updateVisible", shown); });
        channel.setMethodCallHandler((call, result) -> {
            switch (call.method) {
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
                    result.success(activity.getSharedPreferences("mark.appearance", 0).getAll());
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

    public void resume() { updates.resume(); }
    public void pause() { updates.pause(); }
    public void close() {
        closed = true;
        channel.setMethodCallHandler(null);
        updates.close();
    }
}
