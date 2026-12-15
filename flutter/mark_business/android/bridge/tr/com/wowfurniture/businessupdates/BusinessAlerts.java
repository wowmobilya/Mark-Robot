package tr.com.wowfurniture.businessupdates;

import android.Manifest;
import android.annotation.SuppressLint;
import android.app.Activity;
import android.app.KeyguardManager;
import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.content.pm.PackageManager;
import android.os.Build;
import android.os.Handler;
import android.os.Looper;
import android.service.notification.StatusBarNotification;

import java.util.Locale;
import java.util.Map;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.regex.Pattern;

import io.flutter.plugin.common.MethodChannel;

/** Serialized posting and account changes for the two independent business APKs. */
final class BusinessAlerts {
    private static final ExecutorService IO = Executors.newSingleThreadExecutor();
    private static final String CHANNEL = "wow.business.alerts";
    private static final String TAG = "notice/";
    private static final int ID = 0x574f57;
    private static final int MAX_ACTIVE = 40;
    private static final Pattern SCOPE = Pattern.compile("[0-9a-f]{64}");
    private static final Pattern EVENT = Pattern.compile(
            "[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}");

    private BusinessAlerts() {}

    static void handle(Activity activity, Object arguments, MethodChannel.Result result) {
        if (!(arguments instanceof Map)) {
            result.success("invalid");
            return;
        }
        Context app = activity.getApplicationContext();
        Map<?, ?> args = (Map<?, ?>) arguments;
        boolean settingScope = "scope".equals(args.get("action"));
        if ("plan".equals(args.get("action")) && activity.getIntent() != null
                && activity.getIntent().getBooleanExtra("wow.business.history", false)) {
            activity.getIntent().removeExtra("wow.business.history");
            Map<Object,Object> copy = new java.util.HashMap<>(args);
            copy.put("review", true);
            args = copy;
        }
        final Map<?,?> values = args;
        IO.execute(() -> {
            Object answer;
            try {
                answer = perform(app, values, settingScope);
            } catch (RuntimeException unavailable) {
                // Don't acknowledge a failed post or log any of the notification payload.
                answer = settingScope ? Boolean.FALSE : "disabled";
            }
            Object response = answer;
            new Handler(Looper.getMainLooper()).post(() -> result.success(response));
        });
    }

    @SuppressLint("MissingPermission") // enabled() checks both the runtime grant and channel.
    private static Object perform(Context app, Map<?, ?> args, boolean settingScope) {
        String pkg = app.getPackageName();
        if (!("tr.com.wowfurniture.markaccounting".equals(pkg)
                || "tr.com.wowfurniture.markshowroom".equals(pkg))
                || !(args.get("scope") instanceof String)) {
            return settingScope ? Boolean.FALSE : "invalid";
        }
        String scope = (String) args.get("scope");
        if (!SCOPE.matcher(scope).matches() && !(settingScope && scope.isEmpty())) {
            return settingScope ? Boolean.FALSE : "invalid";
        }
        SharedPreferences store = app.getSharedPreferences(CHANNEL, Context.MODE_PRIVATE);
        NotificationManager manager = app.getSystemService(NotificationManager.class);
        String current = store.getString("scope", "");
        long now = System.currentTimeMillis();
        if (settingScope) {
            SharedPreferences.Editor changes = store.edit();
            // Existing v1 receipts stay valid even after their original display TTL.
            if (!scope.equals(current) || scope.isEmpty()) {
                // Deny stale callbacks even if the system notification service fails.
                if (!current.isEmpty() && !store.edit().remove("scope").commit()) return false;
                // Cancel only our alerts. Preserve update notices and unexpired receipts.
                for (StatusBarNotification active : manager.getActiveNotifications()) {
                    if (ours(active)) manager.cancel(active.getTag(), ID);
                }
                changes.putString("scope", scope);
            }
            return changes.commit() && !scope.isEmpty();
        }

        if (!scope.equals(current)) return "disabled";
        // UUIDs only. Never cache the bodies, bearer, or workspace name on disk.
        if ("plan".equals(args.get("action")) || "presented".equals(args.get("action"))) {
            if (!(args.get("ids") instanceof java.util.List)) return "invalid";
            java.util.Set<String> pending = new java.util.LinkedHashSet<>();
            java.util.Set<String> prior = store.getStringSet(scope + "/last", java.util.Collections.emptySet());
            boolean review = Boolean.TRUE.equals(args.get("review"));
            boolean showing = "presented".equals(args.get("action"));
            int fresh = 0;
            for (Object raw : (java.util.List<?>) args.get("ids")) {
                if (!(raw instanceof String) || !EVENT.matcher((String) raw).matches()) return "invalid";
                String id = ((String) raw).toLowerCase(Locale.ROOT);
                boolean seen = store.contains(scope + "/" + TAG + id);
                if (!seen || (review && prior.contains(id))) {
                    if (pending.add(id) && !seen) fresh++;
                }
            }
            if (!showing) {
                Map<String,Object> plan = new java.util.HashMap<>();
                plan.put("ids", new java.util.ArrayList<>(pending));
                plan.put("review", review);
                boolean individual = !review && pending.size() <= 5 && enabled(app,manager)
                        && manager.getActiveNotifications().length + pending.size() <= MAX_ACTIVE;
                plan.put("individual", individual);
                return plan;
            }
            if (fresh == 0) return "duplicate";
            if (!(args.get("expiresAtMs") instanceof Number)) return "invalid";
            long expires = ((Number) args.get("expiresAtMs")).longValue();
            if (expires <= now) return "invalid";
            SharedPreferences.Editor receipt = store.edit();
            for (String id : pending) receipt.putLong(scope + "/" + TAG + id, Long.MAX_VALUE);
            if (!receipt.putStringSet(scope + "/last", pending).commit()) return "disabled";
            // In-app delivery succeeded even when Android has no slots or the channel is muted.
            if (enabled(app,manager)) {
                Notification summary = notification(app, label(app).toString(), summary(app, pending.size()),
                        expires, false, pending.size());
                manager.notify(TAG + "history", ID, summary);
            }
            return "posted";
        }
        if (!"post".equals(args.get("action")) || !(args.get("eventId") instanceof String)
                || !(args.get("title") instanceof String) || !(args.get("body") instanceof String)
                || !(args.get("expiresAtMs") instanceof Long || args.get("expiresAtMs") instanceof Integer)
                || !(args.get("quiet") instanceof Boolean)) return "invalid";
        String event = (String) args.get("eventId");
        long expiry = ((Number) args.get("expiresAtMs")).longValue();
        String title = ((String) args.get("title")).trim();
        String body = ((String) args.get("body")).trim();
        if (!EVENT.matcher(event).matches() || expiry <= now || title.isEmpty()
                || title.length() > 512 || body.length() > 4096) return "invalid";
        String tag = TAG + event.toLowerCase(Locale.ROOT);
        String key = scope + "/" + tag;
        if (store.contains(key)) return "duplicate";
        if (!enabled(app, manager)) return "disabled";
        int count = 0;
        for (StatusBarNotification active : manager.getActiveNotifications()) {
            if (!ours(active)) continue;
            // Recover a post interrupted between notify() and the durable receipt.
            if (tag.equals(active.getTag())) {
                return store.edit().putLong(key, Long.MAX_VALUE).commit() ? "duplicate" : "disabled";
            }
            count++;
        }
        if (count >= MAX_ACTIVE) return "full";
        boolean quiet = Boolean.TRUE.equals(args.get("quiet"));
        Notification notice = notification(app, title, body, expiry, quiet, 0);
        manager.notify(tag, ID, notice);
        return store.edit().putLong(key, Long.MAX_VALUE).commit() ? "posted" : "disabled";
    }

    private static boolean ours(StatusBarNotification active) {
        return active.getId() == ID && active.getTag() != null && active.getTag().startsWith(TAG);
    }

    private static boolean enabled(Context app, NotificationManager manager) {
        if (Build.VERSION.SDK_INT >= 33 && app.checkSelfPermission(Manifest.permission.POST_NOTIFICATIONS)
                != PackageManager.PERMISSION_GRANTED) return false;
        if (!manager.areNotificationsEnabled()) return false;
        if (Build.VERSION.SDK_INT >= 26) {
            NotificationChannel channel = manager.getNotificationChannel(CHANNEL);
            if (channel == null) {
                channel = new NotificationChannel(CHANNEL, label(app), NotificationManager.IMPORTANCE_DEFAULT);
                channel.setLockscreenVisibility(Notification.VISIBILITY_PRIVATE);
                manager.createNotificationChannel(channel);
                channel = manager.getNotificationChannel(CHANNEL);
            }
            return channel != null && channel.getImportance() != NotificationManager.IMPORTANCE_NONE;
        }
        return true;
    }

    private static CharSequence label(Context app) {
        return app.getApplicationInfo().loadLabel(app.getPackageManager());
    }

    private static String generic(Context app) {
        String language = app.getSharedPreferences("mark.appearance", Context.MODE_PRIVATE)
                .getString("language", Locale.getDefault().getLanguage());
        switch (language) {
            case "ar": return "إشعار جديد";
            case "tr": return "Yeni bildirim";
            case "fr": return "Nouvelle notification";
            case "ru": return "Новое уведомление";
            default: return "New notification";
        }
    }

    private static String summary(Context app, int count) {
        String language = app.getSharedPreferences("mark.appearance", Context.MODE_PRIVATE)
                .getString("language", Locale.getDefault().getLanguage());
        switch (language) {
            case "ar": return "الإشعارات الفائتة (" + count + ")";
            case "tr": return "Kaçırılan bildirimler (" + count + ")";
            case "fr": return "Notifications manquées (" + count + ")";
            case "ru": return "Пропущенные уведомления (" + count + ")";
            default: return count + (count == 1 ? " missed notification" : " missed notifications");
        }
    }

    @SuppressWarnings("deprecation")
    private static Notification notification(Context app, String title, String body,
                                             long expiry, boolean quiet, int count) {
        String pkg = app.getPackageName();
        Intent launch = new Intent(Intent.ACTION_MAIN).setClassName(pkg, pkg + ".MainActivity")
                .addCategory(Intent.CATEGORY_LAUNCHER)
                .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_SINGLE_TOP
                        | Intent.FLAG_ACTIVITY_CLEAR_TOP);
        if (count > 0) launch.putExtra("wow.business.history", true);
        PendingIntent tap = PendingIntent.getActivity(app, count > 0 ? 1 : 0, launch,
                PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
        Notification.Builder builder = Build.VERSION.SDK_INT >= 26
                ? new Notification.Builder(app, CHANNEL) : new Notification.Builder(app);
        builder.setSmallIcon(app.getApplicationInfo().icon).setContentIntent(tap)
                .setContentTitle(label(app)).setContentText(generic(app))
                .setAutoCancel(true).setOnlyAlertOnce(true).setGroup(CHANNEL)
                .setVisibility(Notification.VISIBILITY_PRIVATE);
        if (Build.VERSION.SDK_INT >= 26) {
            builder.setTimeoutAfter(Math.max(1L, expiry - System.currentTimeMillis()));
            if (quiet) builder.setGroupAlertBehavior(Notification.GROUP_ALERT_SUMMARY);
        } else if (!quiet) {
            builder.setDefaults(Notification.DEFAULT_ALL);
        }
        if (count > 0) builder.setNumber(count).setGroup(CHANNEL + ".history");
        // The platform builder may reuse its Notification on the second build.
        Notification redacted = builder.build().clone();
        KeyguardManager lock = app.getSystemService(KeyguardManager.class);
        if (lock == null || lock.isDeviceLocked() || lock.isKeyguardLocked()) return redacted;
        return builder.setPublicVersion(redacted).setContentTitle(title).setContentText(body)
                .setStyle(new Notification.BigTextStyle().bigText(body)).build();
    }
}
