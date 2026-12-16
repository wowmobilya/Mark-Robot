package tr.com.wowfurniture.businessupdates;

/** Standalone JVM probe, using the real business bridge's allowlist. */
public final class BusinessLoginProbe {
    private static int checks;
    private static void check(boolean ok) {
        if (!ok) throw new AssertionError("Failed test " + checks);
        checks++;
    }

    public static void main(String[] args) {
        String site = BusinessLoginPolicy.ORIGIN;
        check(BusinessLoginPolicy.trustedFrame(true, site));
        check(!BusinessLoginPolicy.trustedFrame(false, site));
        check(!BusinessLoginPolicy.trustedFrame(true, "null"));
        check(!BusinessLoginPolicy.trustedFrame(true, site + ".invalid"));
        check(!new BusinessLoginPolicy("unknown").trustedPage(site + "/accounting/"));
        for (String app : new String[]{"accounting", "showroom"}) {
            BusinessLoginPolicy policy = new BusinessLoginPolicy("tr.com.wowfurniture.mark" + app);
            String path = "/" + app + "/";
            check(policy.trustedPage(site + path));
            check(policy.trustedPage(site + path + "index.html?wf-cloud=employee#work"));
            for (String bad : new String[]{null, site + "/", site + "/chat/",
                    site + (app.equals("accounting") ? "/showroom/" : "/accounting/"),
                    site + path + "../chat/", site + path + "download", site + path + "index.html/",
                    site.replace("https:", "http:") + path, site + ":8443" + path,
                    site + "@example.com" + path, site + ".invalid" + path}) {
                check(!policy.trustedPage(bad));
            }
        }
        String qr = "scan:" + site + "/wow/team/#" + "a".repeat(64);
        check(BusinessLoginPolicy.validScan(qr));
        for (String bad : new String[]{null, qr + "a", qr + "?anything", qr.substring(1),
                qr.replace("/wow/", "/chat/"), qr.replace("#a", "#A"), qr.replace(site, site + ".invalid")}) {
            check(!BusinessLoginPolicy.validScan(bad));
        }
        System.out.println(checks + " business login checks passed");
    }
}
