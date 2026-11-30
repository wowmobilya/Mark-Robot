package tr.com.wowfurniture.markrobot;

import java.net.URI;
import java.net.URISyntaxException;

/**
 * Accepts only the dedicated native invitation route and returns its original URL.
 * This is a routing boundary, not invitation-token or account authorization.
 */
final class PlatformAppLinks {
    private static final String VIEW = "android.intent.action.VIEW";
    private static final String HOST = "markrobot.wowfurniture.com.tr";
    private static final String PATH = "/platform/index.html";

    private PlatformAppLinks() { }

    /** Pass Intent.getAction() and Intent.getDataString(); null means unhandled. */
    static String incomingUrl(String action, String url) {
        if (!VIEW.equals(action) || url == null) {
            return null;
        }
        try {
            URI parsed = new URI(url);
            if (!"https".equalsIgnoreCase(parsed.getScheme()) || parsed.isOpaque()) {
                return null;
            }
            String authority = parsed.getRawAuthority();
            if (!HOST.equalsIgnoreCase(authority)
                    && !(HOST + ":443").equalsIgnoreCase(authority)) {
                return null;
            }
            if (!PATH.equals(parsed.getRawPath())) {
                return null;
            }
            // Do not normalize, decode/re-encode, or rebuild: setup and invite must survive.
            return url;
        } catch (URISyntaxException invalid) {
            return null;
        }
    }
}
