package tr.com.wowfurniture.businessupdates;

import java.io.IOException;
import java.util.Locale;
import org.json.JSONObject;

/** Business packages share a host, never their update paths or release channels. */
final class Release {
    private static final String BASE = "tr.com.wowfurniture.mark";
    private static final int MAX_APK = 150 * 1024 * 1024;
    final int version;
    final String label;
    final String hash;
    final int bytes;
    final JSONObject notes;
    final String file;

    static String app(String packageName) {
        if ((BASE + "accounting").equals(packageName)) return "accounting";
        if ((BASE + "showroom").equals(packageName)) return "showroom";
        throw new IllegalArgumentException("Unsupported application");
    }

    Release(String packageName, JSONObject json) throws Exception {
        if (!packageName.equals(json.get("packageName")) || !"test".equals(json.get("channel")))
            throw invalid();
        version = integer(json.get("versionCode"), Integer.MAX_VALUE);
        bytes = integer(json.get("size"), MAX_APK);
        if (!(json.get("versionName") instanceof String) || !(json.get("sha256") instanceof String))
            throw invalid();
        label = json.getString("versionName");
        hash = json.getString("sha256").toLowerCase(Locale.ROOT);
        file = "releases/mark-" + app(packageName) + "-" + version + ".apk";
        if (!("/business-updates/" + file).equals(json.get("url"))
                || !label.matches("[0-9A-Za-z][0-9A-Za-z._+-]{0,39}")
                || !hash.matches("[0-9a-f]{64}")) throw invalid();
        notes = json.optJSONObject("notes");
    }

    private static int integer(Object value, int maximum) throws IOException {
        if (!(value instanceof Integer || value instanceof Long)) throw invalid();
        long n = ((Number) value).longValue();
        if (n < 1 || n > maximum) throw invalid();
        return (int)n;
    }

    static IOException invalid() {
        return new IOException("Invalid business update");
    }
}
