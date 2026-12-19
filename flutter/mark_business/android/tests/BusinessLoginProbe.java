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
        String portal = "https://apps.wowfurniture.com.tr";
        check(!BusinessLoginPolicy.trustedFrame(true, portal));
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
            for (String bad : new String[]{null, site + "/", site + "/chat/", portal + path, portal + "/team/",
                    site + (app.equals("accounting") ? "/showroom/" : "/accounting/"),
                    site + path + "../chat/", site + path + "download", site + path + "index.html/",
                    site.replace("https:", "http:") + path, site + ":8443" + path,
                    site + "@example.com" + path, site + ".invalid" + path}) {
                check(!policy.trustedPage(bad));
            }
        }
        String proof = "a".repeat(64);
        for (String base : new String[]{portal + "/team/#", site + "/wow/team/#"}) {
            String qr = "scan:" + base + proof;
            check(BusinessLoginPolicy.validScan(qr));
            for (String bad : new String[]{null, qr + "a", qr + "?anything", qr.substring(1),
                    qr.replace("/team/", "/chat/"), qr.replace("#a", "#A"), qr.replace(".tr/", ".tr.invalid/"),
                    qr.replace("https:", "http:"), qr.replace("/#", "/?app=chat#"),
                    "scan:" + site + "/team/#" + proof, "scan:" + portal + "/wow/team/#" + proof}) {
                check(!BusinessLoginPolicy.validScan(bad));
            }
        }
        System.out.println(checks + " business login checks passed");
    }
}
