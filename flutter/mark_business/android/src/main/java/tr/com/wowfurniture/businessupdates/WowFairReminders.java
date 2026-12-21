package tr.com.wowfurniture.businessupdates;

import android.Manifest;
import android.annotation.SuppressLint;
import android.app.Activity;
import android.app.AlarmManager;
import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.content.pm.PackageManager;
import android.net.Uri;
import android.os.Build;
import android.webkit.WebView;

import androidx.webkit.JavaScriptReplyProxy;
import androidx.webkit.WebMessageCompat;
import androidx.webkit.WebViewCompat;

import org.json.JSONException;
import org.json.JSONObject;

import java.util.Calendar;
import java.util.Locale;
import java.util.TimeZone;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.function.Predicate;

/** App-private opt-ins for public fairs. No account, location, server, or exact alarm required. */
public final class WowFairReminders extends BroadcastReceiver {
    public static final String PORT = "WowFairReminders";
    private static final String ORIGIN = "https://markrobot.wowfurniture.com.tr";
    private static final String CHANNEL = "wow.furniture.fairs";
    private static final String FIRE = "wow.furniture.fairs.FIRE";
    private static final long HOUR = 3_600_000L;
    private static final int LIMIT = 80;
    private static final ExecutorService WORK = Executors.newSingleThreadExecutor();

    public static final class Bridge implements WebViewCompat.WebMessageListener {
        private static final int PERMISSION = 8642;
        private final Activity host;
        private final Predicate<WebView> trusted, visible;
        private WebView permissionView;
        private String permissionId;
        private String permissionDocument, permissionPage;
        private long continueUntil;

        public Bridge(Activity host, Predicate<WebView> trusted, Predicate<WebView> visible) {
            this.host = host;
            this.trusted = trusted;
            this.visible = visible;
        }

        @Override public void onPostMessage(WebView view, WebMessageCompat message, Uri origin,
                boolean mainFrame, JavaScriptReplyProxy ignored) {
            if (!mainFrame || !ORIGIN.equals(origin.toString()) && !(ORIGIN + "/").equals(origin.toString())
                    || !trusted.test(view) || message.getType() != WebMessageCompat.TYPE_STRING) return;
            String raw = message.getData();
            if (raw == null || raw.length() > 1024) return;
            try {
                JSONObject args = new JSONObject(raw);
                String id = args.optString("id"), action = args.optString("action");
                if (!(args.opt("id") instanceof String) || !validId(id)
                        || !action.matches("status|request|set|cancel")) return;
                if (action.equals("status")) {
                    run(view, id, action, args);
                    return;
                }
                String page = view.getUrl();
                // Require recent interaction in the visible top-level application, never a frame or hidden tab.
                view.evaluateJavascript("document.visibilityState==='visible' ? "
                        + "[!!navigator.userActivation?.isActive, String(performance.timeOrigin)] : null",
                        active -> {
                            if (!trusted.test(view) || page == null || !page.equals(view.getUrl())) return;
                            String document = null;
                            boolean activated = false;
                            try {
                                org.json.JSONArray signal = new org.json.JSONArray(active);
                                activated = signal.getBoolean(0);
                                document = signal.getString(1);
                            } catch (JSONException | NullPointerException invalid) {
                                // A closed or hidden document cannot authorize changes.
                            }
                            // A system permission prompt can outlast the browser's short user-activation window.
                            // Continue exactly one set in the requesting document after the user grants it.
                            boolean continuation = action.equals("set") && id.equals(permissionId)
                                    && page.equals(permissionPage) && document != null && document.equals(permissionDocument)
                                    && android.os.SystemClock.elapsedRealtime() < continueUntil;
                            if (continuation) continueUntil = 0;
                            if (document == null || (!activated && !continuation) || !visible.test(view)) {
                                respond(view, id, action, false, "gesture");
                                return;
                            }
                            if (action.equals("request") && Build.VERSION.SDK_INT >= 33
                                    && host.checkSelfPermission(Manifest.permission.POST_NOTIFICATIONS)
                                    != PackageManager.PERMISSION_GRANTED) {
                                if (permissionView != null) {
                                    respond(view, id, action, false, "permission");
                                    return;
                                }
                                permissionView = view;
                                permissionId = id;
                                permissionDocument = document;
                                permissionPage = page;
                                continueUntil = 0;
                                try {
                                    host.requestPermissions(new String[]{Manifest.permission.POST_NOTIFICATIONS}, PERMISSION);
                                } catch (RuntimeException unavailable) {
                                    permissionResult(PERMISSION);
                                }
                                return;
                            }
                            run(view, id, action, args);
                        });
            } catch (JSONException ignoredMessage) { /* No validated request to acknowledge. */ }
        }

        public boolean permissionResult(int code) {
            if (code != PERMISSION) return false;
            WebView view = permissionView;
            String id = permissionId;
            permissionView = null;
            if (view != null) finishRequest(view, id, 0);
            return true;
        }

        private void finishRequest(WebView view, String id, int attempt) {
            if (!trusted.test(view) || !permissionPage.equals(view.getUrl())) return;
            if (!visible.test(view) && attempt < 12) {
                view.postDelayed(() -> finishRequest(view, id, attempt + 1), 100);
                return;
            }
            if (id.equals(permissionId) && visible.test(view) && allowed(host))
                continueUntil = android.os.SystemClock.elapsedRealtime() + 5000;
            run(view, id, "request", null);
        }

        private void run(WebView view, String id, String action, JSONObject args) {
            Context app = host.getApplicationContext();
            WORK.execute(() -> {
                try {
                    SharedPreferences storage = store(app);
                    String reason = command(app, storage, id, action, args, System.currentTimeMillis());
                    respond(view, id, action, storage.contains(id), reason);
                } catch (RuntimeException | JSONException failure) {
                    respond(view, id, action, false, "error");
                }
            });
        }

        private void respond(WebView view, String id, String action, boolean enabled, String reason) {
            host.runOnUiThread(() -> {
                if (host.isDestroyed() || host.isFinishing() || !trusted.test(view)) return;
                // Values are strictly bounded codes only. Never echo a title, URL or raw message.
                String script = "if(window===top && location.origin==='" + ORIGIN + "')"
                        + "window.dispatchEvent(new CustomEvent('wow-fair-reminder',{detail:{id:'"
                        + id + "',action:'" + action + "',enabled:" + enabled + ",reason:'" + reason + "'}}));";
                try { view.evaluateJavascript(script, null); } catch (RuntimeException detached) { /* view closed */ }
            });
        }
    }

    static boolean validId(String id) {
        return id != null && id.matches("[a-z0-9][a-z0-9_-]{0,47}");
    }

    private static boolean label(String value, int max) {
        return value.length() <= max && !value.trim().isEmpty()
                && value.matches("[\\p{L}\\p{M}\\p{N} ().,·&+'’–—-]+")
                && !value.matches("(?i).*\\.[a-z]{2,}.*");
    }

    static JSONObject event(JSONObject input, long now) throws JSONException {
        if (!(input.opt("at") instanceof Long) || !(input.opt("title") instanceof String)
                || !(input.opt("city") instanceof String)) return null;
        String name = input.optString("title"), city = input.optString("city");
        String lang = input.optString("lang"), travel = input.optString("travel");
        String zone = input.has("zone") ? input.optString("zone") : TimeZone.getDefault().getID();
        long at = input.optLong("at");
        if (!label(name, 96) || !label(city, 64) || !lang.matches("ar|tr|en|fr|ru")
                || !travel.matches("local|trip|unknown") || at <= now || at > now + 730L * 24 * HOUR
                || !zone.equals(TimeZone.getTimeZone(zone).getID())) return null;
        return new JSONObject().put("title", name).put("city", city).put("lang", lang)
                .put("travel", travel).put("zone", zone).put("at", at)
                .put("next", next(at, zone, now));
    }

    // Calendar days, not elapsed multiples of 24h: the week can span a DST transition.
    static long next(long at, String zone, long now) {
        Calendar local = Calendar.getInstance(TimeZone.getTimeZone(zone), Locale.ROOT);
        for (int days : new int[]{7, 3, 1, 0}) {
            local.setTimeInMillis(at);
            local.add(Calendar.DATE, -days);
            local.set(Calendar.HOUR_OF_DAY, days == 0 ? 8 : 9);
            local.set(Calendar.MINUTE, 0);
            local.set(Calendar.SECOND, 0);
            local.set(Calendar.MILLISECOND, 0);
            long when = local.getTimeInMillis();
            if (days == 0) when = Math.min(when, at - HOUR);
            if (when > now && when < at) return when;
        }
        return 0;
    }

    private static SharedPreferences store(Context app) {
        return app.getSharedPreferences(CHANNEL, Context.MODE_PRIVATE);
    }

    private static boolean allowed(Context app) {
        if (Build.VERSION.SDK_INT >= 33 && app.checkSelfPermission(Manifest.permission.POST_NOTIFICATIONS)
                != PackageManager.PERMISSION_GRANTED) return false;
        NotificationManager manager = app.getSystemService(NotificationManager.class);
        if (!manager.areNotificationsEnabled()) return false;
        if (Build.VERSION.SDK_INT < 26) return true;
        NotificationChannel channel = manager.getNotificationChannel(CHANNEL);
        return channel == null || channel.getImportance() != NotificationManager.IMPORTANCE_NONE;
    }

    private static String command(Context app, SharedPreferences storage, String id, String action,
            JSONObject input, long now) throws JSONException {
        if ("cancel".equals(action)) {
            if (!storage.edit().remove(id).commit()) return "error";
            schedule(app, id, 0);
            app.getSystemService(NotificationManager.class).cancel(CHANNEL + id, 0);
            return "ok";
        }
        if (!allowed(app)) return "permission";
        if (!"set".equals(action)) return "ok";
        JSONObject event = event(input, now);
        if (event == null) return "invalid";
        long next = event.getLong("next");
        if (next == 0) return "past";
        if (!storage.contains(id) && storage.getAll().size() >= LIMIT) return "limit";
        String previous = storage.getString(id, null);
        // Replace the one pending alarm for this fair; recover the previous opt-in if scheduling fails.
        if (!storage.edit().putString(id, event.toString()).commit()) return "error";
        try {
            schedule(app, id, next);
        } catch (RuntimeException failure) {
            storage.edit().putString(id, previous).commit();
            return "error";
        }
        return "ok";
    }

    private static void schedule(Context app, String id, long when) {
        Intent target = new Intent(app, WowFairReminders.class).setAction(FIRE)
                .setData(Uri.parse("wowfair://local/" + id));
        int flags = PendingIntent.FLAG_IMMUTABLE | (when == 0 ? PendingIntent.FLAG_NO_CREATE : 0);
        PendingIntent token = PendingIntent.getBroadcast(app, 0, target, flags);
        AlarmManager manager = app.getSystemService(AlarmManager.class);
        if (when != 0) manager.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, when, token);
        else if (token != null) {
            manager.cancel(token);
            token.cancel();
        }
    }

    @Override public void onReceive(Context context, Intent intent) {
        if (intent == null) return;
        String action = intent.getAction();
        boolean fire = FIRE.equals(action);
        if (!fire && !Intent.ACTION_BOOT_COMPLETED.equals(action) && !Intent.ACTION_MY_PACKAGE_REPLACED.equals(action)
                && !Intent.ACTION_TIME_CHANGED.equals(action) && !Intent.ACTION_TIMEZONE_CHANGED.equals(action)) return;
        String target = intent.getData() == null ? null : intent.getData().getLastPathSegment();
        if (fire && !validId(target)) return;
        PendingResult result = goAsync();
        Context app = context.getApplicationContext();
        WORK.execute(() -> {
            try {
                SharedPreferences storage = store(app);
                long now = System.currentTimeMillis();
                if (fire) restore(app, storage, target, now);
                else for (String id : storage.getAll().keySet()) {
                    if (validId(id)) restore(app, storage, id, now);
                }
            } finally {
                result.finish();
            }
        });
    }

    private static void restore(Context app, SharedPreferences storage, String id, long now) {
        String raw = storage.getString(id, null);
        if (raw == null) return; // removed while an old alarm was in flight
        try {
            JSONObject entry = new JSONObject(raw);
            long due = entry.getLong("next"), at = entry.getLong("at");
            if (now < due) { schedule(app, id, due); return; }
            long next = next(at, entry.getString("zone"), now);
            // Advance before delivery. A second broadcast cannot post the same milestone again.
            SharedPreferences.Editor update = storage.edit();
            if (next == 0) update.remove(id);
            else update.putString(id, entry.put("next", next).toString());
            if (!update.commit()) return;
            if (next != 0) schedule(app, id, next);
            if (now < at && now - due < 4 * HOUR && allowed(app)) notifyFair(app, id, entry, due, now);
        } catch (JSONException malformed) {
            storage.edit().remove(id).apply();
        } catch (RuntimeException unavailable) {
            // Unavailable Android services must not stop recovery of the other reminders.
        }
    }

    static int daysUntil(long at, String zone, long due) {
        Calendar event = Calendar.getInstance(TimeZone.getTimeZone(zone), Locale.ROOT);
        event.setTimeInMillis(at);
        Calendar reminder = (Calendar) event.clone();
        reminder.setTimeInMillis(due);
        for (int days = 0; days <= 7; days++) {
            if (event.get(Calendar.YEAR) == reminder.get(Calendar.YEAR)
                    && event.get(Calendar.DAY_OF_YEAR) == reminder.get(Calendar.DAY_OF_YEAR)) return days;
            reminder.add(Calendar.DATE, 1);
        }
        return -1;
    }

    private static final String[][] COPY = {
        {"معارض الأثاث", "اليوم", "غدًا", "بعد 3 أيام", "بعد أسبوع", "راجع موعد الزيارة وطريق الوصول.",
                "تأكد من حجز الفندق وتذاكر السفر.", "إذا كنت مسافرًا، راجع حجز الفندق والمواصلات.", "جهّز تذكرتك وتأكد من طريق الوصول."},
        {"Furniture fairs", "Today", "Tomorrow", "In 3 days", "In one week", "Check your visit time and route.",
                "Confirm your hotel and travel tickets.", "Travelling? Check your hotel and transport.", "Have your ticket ready and check the route."},
        {"Mobilya fuarları", "Bugün", "Yarın", "3 gün sonra", "Bir hafta sonra", "Saatinizi ve güzergâhınızı kontrol edin.",
                "Otel rezervasyonunuzu ve biletlerinizi kontrol edin.", "Seyahat edecekseniz otel ve ulaşımı kontrol edin.", "Biletinizi hazırlayın ve güzergâhınızı kontrol edin."},
        {"Salons du meuble", "Aujourd’hui", "Demain", "Dans 3 jours", "Dans une semaine", "Vérifiez l’horaire et l’itinéraire.",
                "Confirmez votre hôtel et vos billets.", "En déplacement ? Vérifiez l’hôtel et le transport.", "Préparez votre billet et vérifiez l’itinéraire."},
        {"Мебельные выставки", "Сегодня", "Завтра", "Через 3 дня", "Через неделю", "Проверьте время и маршрут.",
                "Проверьте бронь гостиницы и билеты.", "Едете издалека? Проверьте гостиницу и транспорт.", "Подготовьте билет и проверьте маршрут."}
    };

    @SuppressLint("MissingPermission") // Checked at delivery; the user may revoke it after scheduling.
    private static void notifyFair(Context app, String id, JSONObject event, long due, long now) throws JSONException {
        long at = event.getLong("at");
        int days = daysUntil(at, event.getString("zone"), due);
        if (days != 7 && days != 3 && days != 1 && days != 0) return;
        String lang = event.getString("lang"), travel = event.getString("travel");
        String[] words = COPY["ar".equals(lang) ? 0 : "tr".equals(lang) ? 2 :
                "fr".equals(lang) ? 3 : "ru".equals(lang) ? 4 : 1];
        String title = words[days == 7 ? 4 : days == 3 ? 3 : days == 1 ? 2 : 1] + " · " + event.getString("title");
        String body = event.getString("city") + " · " + words[days == 0 ? 8 :
                "local".equals(travel) ? 5 : "trip".equals(travel) ? 6 : 7];
        NotificationManager manager = app.getSystemService(NotificationManager.class);
        Notification.Builder builder;
        if (Build.VERSION.SDK_INT >= 26) {
            manager.createNotificationChannel(new NotificationChannel(CHANNEL, words[0], NotificationManager.IMPORTANCE_DEFAULT));
            builder = new Notification.Builder(app, CHANNEL).setTimeoutAfter(Math.min(18 * HOUR, at - now));
            if (days == 0) builder.setWhen(at).setUsesChronometer(true).setChronometerCountDown(true);
        } else {
            builder = new Notification.Builder(app);
        }
        Intent launch = app.getPackageManager().getLaunchIntentForPackage(app.getPackageName());
        if (launch != null) {
            launch.addFlags(Intent.FLAG_ACTIVITY_SINGLE_TOP);
            builder.setContentIntent(PendingIntent.getActivity(app, 8642, launch, PendingIntent.FLAG_IMMUTABLE));
        }
        builder.setSmallIcon(android.R.drawable.ic_popup_reminder).setContentTitle(title).setContentText(body)
                .setCategory(Notification.CATEGORY_REMINDER).setVisibility(Notification.VISIBILITY_PRIVATE)
                .setAutoCancel(true).setStyle(new Notification.BigTextStyle().bigText(body));
        manager.notify(CHANNEL + id, 0, builder.build());
    }
}
