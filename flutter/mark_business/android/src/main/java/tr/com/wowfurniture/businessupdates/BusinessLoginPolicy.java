package tr.com.wowfurniture.businessupdates;

final class BusinessLoginPolicy {
    static final String ORIGIN = "https://markrobot.wowfurniture.com.tr";
    private static final String SCAN = "scan:https://apps.wowfurniture.com.tr/team/#";
    private static final String LEGACY_SCAN = "scan:" + ORIGIN + "/wow/team/#";
    private final String entry;

    BusinessLoginPolicy(String packageName) {
        switch (packageName) {
            case "tr.com.wowfurniture.markaccounting": entry = ORIGIN + "/accounting/"; break;
            case "tr.com.wowfurniture.markshowroom": entry = ORIGIN + "/showroom/"; break;
            default: entry = null;
        }
    }

    boolean supported() { return entry != null; }

    static boolean trustedFrame(boolean mainFrame, String origin) {
        return mainFrame && (ORIGIN.equals(origin) || (ORIGIN + "/").equals(origin));
    }

    boolean trustedPage(String url) {
        if (url == null || entry == null) return false;
        String path = url.split("[?#]", 2)[0];
        return entry.equals(path) || (entry + "index.html").equals(path);
    }

    static boolean validScan(String request) {
        if (request == null) return false;
        String prefix = request.startsWith(SCAN) ? SCAN : LEGACY_SCAN;
        return request.length() == prefix.length() + 64 && request.startsWith(prefix)
                && request.substring(prefix.length()).matches("[0-9a-f]{64}");
    }
}
