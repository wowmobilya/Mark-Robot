package tr.com.wowfurniture.businessupdates;

import java.io.File;
import java.io.FileInputStream;
import java.io.IOException;
import java.security.MessageDigest;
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
    final String manifest;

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
        manifest = json.toString();
    }

    private static int integer(Object value, int maximum) throws IOException {
        if (!(value instanceof Integer || value instanceof Long)) throw invalid();
        long n = ((Number) value).longValue();
        if (n < 1 || n > maximum) throw invalid();
        return (int)n;
    }

    File cacheFile(File directory) {
        return new File(directory, version + "-" + hash + ".apk");
    }

    // The filename is an index, not proof. Recheck the entire private file
    // against the current channel manifest before verifying its Android signer.
    boolean matchesBytes(File candidate) throws Exception {
        if (!candidate.isFile() || candidate.length() != bytes) return false;
        MessageDigest digest = MessageDigest.getInstance("SHA-256");
        byte[] buffer = new byte[64 * 1024];
        int total = 0;
        try (FileInputStream input = new FileInputStream(candidate)) {
            for (int n; (n = input.read(buffer)) >= 0;) {
                if (Thread.currentThread().isInterrupted() || (total += n) > bytes) return false;
                digest.update(buffer, 0, n);
            }
        }
        return total == bytes && hex(digest.digest()).equals(hash);
    }

    static String hex(byte[] bytes) {
        char[] chars = new char[bytes.length * 2];
        final String alphabet = "0123456789abcdef";
        for (int i = 0; i < bytes.length; i++) {
            chars[i * 2] = alphabet.charAt((bytes[i] & 255) >>> 4);
            chars[i * 2 + 1] = alphabet.charAt(bytes[i] & 15);
        }
        return new String(chars);
    }

    static IOException invalid() {
        return new IOException("Invalid business update");
    }
}
