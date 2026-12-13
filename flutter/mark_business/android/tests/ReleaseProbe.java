package tr.com.wowfurniture.businessupdates;

import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Paths;
import org.json.JSONObject;

/** Standalone JVM probe: test the actual public manifests without contacting the network. */
public final class ReleaseProbe {
    private static int cases;
    public static void main(String[] args) throws Exception {
        for (String app : new String[]{"accounting", "showroom"}) {
            String packageName = "tr.com.wowfurniture.mark" + app;
            String body = new String(Files.readAllBytes(Paths.get("business-updates", app + ".json")), StandardCharsets.UTF_8);
            JSONObject json = new JSONObject(body);
            Release release = new Release(packageName, json);
            if (!release.file.equals("releases/mark-" + app + "-" + release.version + ".apk")
                    || !release.notes.has("ar") || release.bytes != json.getLong("size"))
                throw new AssertionError("Invalid feed " + app);
            cases++;
            String other = app.equals("accounting") ? "showroom" : "accounting";
            Object[][] bad = {
                {"url", "https://example.org/update.apk"},
                {"url", "/business-updates/releases/mark-" + other + "-" + release.version + ".apk"},
                {"url", json.getString("url") + "?forward=1"},
                {"packageName", "tr.com.wowfurniture.mark" + other},
                {"channel", "beta"}, {"versionCode", -2}, {"versionCode", Long.MAX_VALUE},
                {"versionCode", String.valueOf(release.version) + ".0"},
                {"versionName", "v1\nUpdate"}, {"size", 0}, {"size", 157286401},
                {"size", 1.2}, {"size", "19"}, {"sha256", "abc"},
                {"sha256", new String(new char[64]).replace((char)0, 'g')}
            };
            for (Object[] pair : bad) {
                JSONObject fixture = new JSONObject(body).put((String)pair[0], pair[1]);
                try {
                    new Release(packageName, fixture);
                    throw new AssertionError("Accepted " + pair[0]);
                } catch (java.io.IOException expected) { cases++; }
            }
        }
        System.out.println(cases + " release checks passed");
    }
}
