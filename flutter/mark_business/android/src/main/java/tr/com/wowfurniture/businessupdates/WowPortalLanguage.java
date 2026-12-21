package tr.com.wowfurniture.businessupdates;

import android.content.Intent;
import android.os.Bundle;
import android.webkit.WebView;

import androidx.webkit.ScriptHandler;
import androidx.webkit.WebViewCompat;
import androidx.webkit.WebViewFeature;

import java.util.Collections;

/** Single-use language hint for this workspace. The Web app owns the user's explicit preference. */
public final class WowPortalLanguage {
    private static final String OPEN = "https://apps.wowfurniture.com.tr/open/";
    private static final String ORIGIN = "https://markrobot.wowfurniture.com.tr";
    private static final String MAIN = "window===top&&location.origin==='" + ORIGIN + "'";
    private WebView view;
    private ScriptHandler startup;
    private String pending;
    private String request;
    private static long serial;

    public String pendingLanguage() { return pending; }

    private String signal() {
        return "window.__wowPortalRequest='" + request + "';window.__wowPortalLanguage='" + pending + "';";
    }
    private int revision;

    static String parse(String packageName, String link) {
        if (packageName == null || link == null) return null;
        String app;
        switch (packageName) {
            case "tr.com.wowfurniture.markaccounting": app = "accounting"; break;
            case "tr.com.wowfurniture.markshowroom": app = "showroom"; break;
            case "tr.com.wowfurniture.wowchat": app = "chat"; break;
            case "tr.com.wowfurniture.wowmanagement": app = "management"; break;
            case "tr.com.wowfurniture.markrobot": app = "full"; break;
            default: return null;
        }
        // Compare the original encoding, including all parameters and the trailing slash.
        String prefix = OPEN + app + "/?lang=";
        if (link.length() != prefix.length() + 2 || !link.startsWith(prefix)) return null;
        String language = link.substring(prefix.length());
        return language.matches("ar|en|tr|fr|ru") ? language : null;
    }

    /** Called before other deep-link handlers or the Flutter embedding see the intent. */
    public boolean accept(String packageName, Intent intent) {
        if (intent == null || !Intent.ACTION_VIEW.equals(intent.getAction())) return false;
        String link = intent.getDataString();
        if (link == null || !link.startsWith(OPEN)) return false;
        intent.setData(null);
        intent.setClipData(null);
        intent.setSelector(null);
        intent.replaceExtras((Bundle) null);
        intent.setAction(Intent.ACTION_MAIN);
        String language = parse(packageName, link);
        if (language != null && (intent.getFlags() & Intent.FLAG_ACTIVITY_LAUNCHED_FROM_HISTORY) == 0) {
            // Per-request identity, including two successive choices of the same language.
            // The activity and the retained WebView both execute on the main thread.
            request = Long.toString(++serial);
            pending = language;
            attach(view);
            ready();
        }
        return true;
    }

    public void attach(WebView target) {
        revision++;
        removeStartup();
        view = target;
        if (pending == null || view == null) return;
        try {
            if (WebViewFeature.isFeatureSupported(WebViewFeature.DOCUMENT_START_SCRIPT)) {
                startup = WebViewCompat.addDocumentStartJavaScript(view,
                        "if(" + MAIN + "){"+ signal() + "}",
                        Collections.singleton(ORIGIN));
            }
        } catch (RuntimeException unsupported) {
            // Older providers can still receive the hint at page completion.
        }
    }

    /** Warm launches never navigate, reload the workspace, or transfer an incoming URL. */
    public void ready() {
        if (view == null || pending == null) return;
        final int current = revision;
        try {
            view.evaluateJavascript("(()=>{if(!(" + MAIN + "))return false;"
                    + "if(window.__wowConsumedPortalRequest==='" + request + "')return true;"
                    + "window.__wowPortalRequest='" + request + "';"
                    + "if(typeof window.WFDeviceLocale?.receive!=='function'){"
                    + "window.__wowPortalLanguage='" + pending + "';return false;}"
                    + "window.WFDeviceLocale.receive('" + pending + "');return true;})()", result -> {
                if (current == revision && "true".equals(result)) {
                    pending = null;
                    request = null;
                    removeStartup();
                }
            });
        } catch (RuntimeException gone) {
            // Keep the hint for the replacement document, never restore a page here.
        }
    }

    private void removeStartup() {
        if (startup == null) return;
        try { startup.remove(); } catch (RuntimeException detached) { /* WebView disposed. */ }
        startup = null;
    }
}
