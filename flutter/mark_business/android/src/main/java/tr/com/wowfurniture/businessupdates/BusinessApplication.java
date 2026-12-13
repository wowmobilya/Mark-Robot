package tr.com.wowfurniture.businessupdates;

import android.app.Application;
import androidx.webkit.WebViewCompat;
import androidx.webkit.WebViewStartUpConfig;
import java.util.concurrent.ForkJoinPool;

/** Warm the provider in parallel with Flutter. No URLs, data or credentials. */
public final class BusinessApplication extends Application {
    @Override
    @SuppressWarnings("UnsafeOptInUsageError")
    public void onCreate() {
        super.onCreate();
        try {
            WebViewCompat.startUpWebView(this,
                new WebViewStartUpConfig.Builder(ForkJoinPool.commonPool()).build(),
                result -> {});
        } catch (RuntimeException | LinkageError unavailable) {
            // WebView creation in the activity remains the normal fallback.
        }
    }
}
