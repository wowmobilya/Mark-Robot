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
    private static final long LIMIT_MS = 12_000;
    private final Handler main = new Handler(Looper.getMainLooper());
    private final ExecutorService worker = Executors.newSingleThreadExecutor();
    private final Activity activity;
    private final BusinessLoginPolicy policy;
    private WebView bound;
    private boolean resumed, pendingTeam, busy;
    private long generation;

    public BusinessOwnerLogin(Activity activity) {
        this.activity = activity;
        policy = new BusinessLoginPolicy(activity.getPackageName());
    }

    public boolean bind(View platformView) {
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
        if (busy || !visible(view)) {
            reply(frame, null);
            return;
        }
        busy = true;
        long id = ++generation;
        long deadline = SystemClock.elapsedRealtime() + LIMIT_MS;
        Runnable timeout = () -> {
            if (generation == id) {
                generation++;
                if (trusted(view)) reply(frame, null);
            }
        };
        main.postDelayed(timeout, LIMIT_MS);
        Context context = activity.getApplicationContext();
        worker.execute(() -> {
            String value;
            try {
                value = teamOnly ? WowTeamLink.take(context) : WowOwnerDiscovery.discover(context);
            } catch (RuntimeException denied) {
                value = null;
            }
            String result = value;
            main.post(() -> {
                busy = false;
                main.removeCallbacks(timeout);
                if (generation != id || !trusted(view)) return;
                reply(frame, visible(view) && SystemClock.elapsedRealtime() < deadline ? result : null);
            });
        });
    }

    public void teamApproved() {
        pendingTeam = true;
        focused();
    }

    public void focused() {
        if (!pendingTeam || !visible(bound)) return;
        pendingTeam = false;
        bound.evaluateJavascript("window.dispatchEvent(new Event('wow-team-link'));void 0", null);
    }

    public void resume() { resumed = true; focused(); }
    public void pause() { resumed = false; generation++; }

    private void unbind() {
        generation++;
        if (bound == null) return;
        try {
            WebViewCompat.removeWebMessageListener(bound, NAME);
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
