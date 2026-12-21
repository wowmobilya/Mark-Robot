package tr.com.wowfurniture.businessupdates;

import android.app.Activity;
import android.content.Context;
import android.os.Handler;
import android.os.Looper;
import android.os.SystemClock;
import android.view.View;
import android.view.ViewGroup;
import android.webkit.WebView;
import androidx.webkit.JavaScriptReplyProxy;
import androidx.webkit.WebMessageCompat;
import androidx.webkit.WebViewCompat;
import androidx.webkit.WebViewFeature;
import java.util.Collections;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;

/** Binds only the current business WebView. Sensitive replies stay in the requesting frame. */
public final class BusinessOwnerLogin {
    private static final String NAME = "WowOwnerLogin";
    private static final String PHONE_NAME = "WowEmployeePhone";
    private static final long LIMIT_MS = 12_000;
    private static final long FOCUS_GRACE_MS = 350;
    private final Handler main = new Handler(Looper.getMainLooper());
    private final ExecutorService worker = Executors.newSingleThreadExecutor();
    private final Activity activity;
    private final WowFairReminders.Bridge fairReminders;
    private final BusinessLoginPolicy policy;
    private WebView bound;
    private boolean resumed, pendingTeam;
    private int phoneEpoch;
    private Runnable waitingPhone;
    private final Runnable expirePhone = () -> waitingPhone = null;
    private volatile Request pending;

    public BusinessOwnerLogin(Activity activity) {
        this.activity = activity;
        fairReminders = new WowFairReminders.Bridge(activity, this::trusted, this::visible);
        policy = new BusinessLoginPolicy(activity.getPackageName());
    }

    public boolean bind(View platformView, WowPortalLanguage portal) {
        portal.attach(null);
        unbind();
        if (!policy.supported() || !WebViewFeature.isFeatureSupported(WebViewFeature.WEB_MESSAGE_LISTENER)) {
            return false;
        }
        // flutter_inappwebview wraps its WebView in a pull-to-refresh layout.
        WebView target = platformView instanceof WebView ? (WebView) platformView : null;
        if (platformView instanceof ViewGroup && target == null) {
            ViewGroup wrapper = (ViewGroup) platformView;
            for (int i = 0; i < wrapper.getChildCount(); i++) {
                View child = wrapper.getChildAt(i);
                if (child instanceof WebView) {
                    if (target != null) return false;
                    target = (WebView) child;
                }
            }
        }
        if (target == null) return false;
        portal.attach(target);
        WebViewCompat.addWebMessageListener(target, NAME, Collections.singleton(BusinessLoginPolicy.ORIGIN),
                (view, message, origin, mainFrame, proxy) -> {
                    if (!BusinessLoginPolicy.trustedFrame(mainFrame, origin.toString()) || !trusted(view)
                            || message.getType() != WebMessageCompat.TYPE_STRING) return;
                    String request = message.getData();
                    if ("discover".equals(request) || "team".equals(request)) {
                        request(view, proxy, "team".equals(request));
                    } else if (visible(view) && BusinessLoginPolicy.validScan(request)) {
                        WowTeamLink.scan(activity, request.substring(5), this::teamApproved);
                    }
                });
        WebViewCompat.addWebMessageListener(target, PHONE_NAME, Collections.singleton(BusinessLoginPolicy.ORIGIN),
                (view, message, origin, mainFrame, proxy) -> {
                    if (!BusinessLoginPolicy.trustedFrame(mainFrame, origin.toString()) || !trusted(view)
                            || message.getType() != WebMessageCompat.TYPE_STRING
                            || !"phone".equals(message.getData())) return;
                    int epoch = phoneEpoch;
                    String page = view.getUrl();
                    if (page == null || waitingPhone != null) return;
                    // A restored page may ask before its platform view gets focus. Defer the
                    // request, never a nonce, and keep it bound to this document.
                    waitingPhone = () -> {
                        if (epoch != phoneEpoch || !visible(view) || !page.equals(view.getUrl())) return;
                        WowTeamLink.requestPhone(activity, value -> {
                            if (epoch == phoneEpoch && visible(view) && page.equals(view.getUrl())) reply(proxy, value);
                        });
                    };
                    main.postDelayed(expirePhone, FOCUS_GRACE_MS);
                    if (visible(view)) startPhone();
                });
        WebViewCompat.addWebMessageListener(target, WowFairReminders.PORT,
                Collections.singleton(BusinessLoginPolicy.ORIGIN), fairReminders);
        bound = target;
        return true;
    }

    private boolean trusted(WebView view) {
        return view != null && bound == view && policy.trustedPage(view.getUrl());
    }

    private boolean visible(WebView view) {
        return resumed && !activity.isFinishing() && !activity.isDestroyed() && activity.hasWindowFocus()
                && trusted(view) && view.isAttachedToWindow() && view.isShown();
    }

    WebView downloadView() { return visible(bound) ? bound : null; }

    private static void reply(JavaScriptReplyProxy frame, String value) {
        try {
            frame.postMessage(value == null ? "null" : value);
        } catch (RuntimeException detached) {
            // The original document may have gone away. Never redirect a proof to a replacement.
        }
    }

    private void request(WebView view, JavaScriptReplyProxy frame, boolean teamOnly) {
        if (pending != null || !resumed || !trusted(view) || activity.isFinishing() || activity.isDestroyed()) {
            reply(frame, null);
            return;
        }
        Request request = new Request(view, frame, teamOnly);
        pending = request;
        if (visible(view)) {
            request.start();
        } else if (!teamOnly && !activity.hasWindowFocus() && view.isAttachedToWindow() && view.isShown()) {
            // The first page can arrive between onResume and window focus. Hold only
            // the requesting frame, never a proof. A pause or rebind cancels the wait.
            main.postDelayed(request.expire, FOCUS_GRACE_MS);
        } else {
            request.finish(null);
        }
    }

    private final class Request {
        final WebView view;
        final JavaScriptReplyProxy frame;
        final boolean teamOnly;
        final String page;
        final long started = SystemClock.elapsedRealtime();
        final Runnable expire = () -> finish(null);
        boolean sent;

        Request(WebView view, JavaScriptReplyProxy frame, boolean teamOnly) {
            this.view = view;
            this.frame = frame;
            this.teamOnly = teamOnly;
            this.page = view.getUrl();
        }

        void start() {
            if (pending != this || sent) return;
            long elapsed = SystemClock.elapsedRealtime() - started;
            if (elapsed >= FOCUS_GRACE_MS || !visible(view) || !page.equals(view.getUrl())) {
                finish(null);
                return;
            }
            sent = true;
            main.removeCallbacks(expire);
            main.postDelayed(expire, LIMIT_MS - elapsed);
            Context context = activity.getApplicationContext();
            worker.execute(() -> {
                if (pending != this || SystemClock.elapsedRealtime() - started >= LIMIT_MS) return;
                String value;
                try {
                    value = teamOnly ? WowTeamLink.take(context) : WowOwnerDiscovery.discover(context);
                } catch (RuntimeException denied) {
                    value = null;
                }
                String result = value;
                main.post(() -> finish(result));
            });
        }

        void finish(String result) {
            if (pending != this) return;
            pending = null;
            main.removeCallbacks(expire);
            if (!trusted(view)) return;
            if (result != null && visible(view) && page.equals(view.getUrl())
                    && SystemClock.elapsedRealtime() - started < LIMIT_MS) {
                try {
                    if (WowOwnerDiscovery.unlocked(activity)) {
                        reply(frame, result);
                        return;
                    }
                } catch (RuntimeException unavailable) {
                    // A profile that cannot be checked must never receive a proof.
                }
            }
            reply(frame, null);
        }
    }

    private void cancelRequest() {
        if (pending != null) pending.finish(null);
        phoneEpoch++;
        main.removeCallbacks(expirePhone);
        waitingPhone = null;
    }

    private void startPhone() {
        Runnable request = waitingPhone;
        if (request == null) return;
        main.removeCallbacks(expirePhone);
        waitingPhone = null;
        request.run();
    }

    public boolean onNotificationPermission(int code) { return fairReminders.permissionResult(code); }

    public void teamApproved() {
        pendingTeam = true;
        focused();
    }

    public void focused() {
        if (!visible(bound)) return;
        startPhone();
        if (pending != null) pending.start();
        if (!pendingTeam) return;
        pendingTeam = false;
        bound.evaluateJavascript("window.dispatchEvent(new Event('wow-team-link'));void 0", null);
    }

    public void resume() { resumed = true; focused(); }
    private final WowFrameHint frames = new WowFrameHint();
    public void onInteraction() { if (resumed) frames.onInteraction(bound); }
    public void pause() { frames.reset(); resumed = false; cancelRequest(); }

    private void unbind() {
        frames.reset();
        cancelRequest();
        if (bound == null) return;
        try {
            WebViewCompat.removeWebMessageListener(bound, NAME);
            WebViewCompat.removeWebMessageListener(bound, PHONE_NAME);
            WebViewCompat.removeWebMessageListener(bound, WowFairReminders.PORT);
        } catch (RuntimeException detached) {
            // Disposed Flutter platform view.
        }
        bound = null;
    }

    public void close() {
        pause();
        unbind();
        worker.shutdownNow();
        main.removeCallbacksAndMessages(null);
    }
}
