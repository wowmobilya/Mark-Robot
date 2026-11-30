package tr.com.wowfurniture.markrobot;

/** Runnable fixtures for the native invitation URL boundary; no Android or network use. */
public final class PlatformAppLinksTest {
    private static final String VIEW = "android.intent.action.VIEW";
    private static int checks;

    private PlatformAppLinksTest() { }

    public static void main(String[] args) {
        accepted("owner invitation",
                "https://markrobot.wowfurniture.com.tr/platform/index.html"
                        + "?setup=00000000-0000-4000-8000-000000000000#invite=fixture_not_valid");
        accepted("encoded token remains encoded",
                "https://markrobot.wowfurniture.com.tr/platform/index.html"
                        + "?setup=fixture%2Bvalue&label=a%26b#invite=fixture%2Bpart%2Fend%3D");
        accepted("complete query order and fragment survive",
                "https://markrobot.wowfurniture.com.tr/platform/index.html"
                        + "?label=one+two&setup=fixture&extra=%23%3F#invite=fixture%23%3B");
        accepted("route without an invitation is handled by the web page",
                "https://markrobot.wowfurniture.com.tr/platform/index.html");
        accepted("explicit default TLS port matches existing native trust",
                "https://markrobot.wowfurniture.com.tr:443/platform/index.html?setup=x#invite=fixture");
        accepted("case-insensitive scheme and authority match existing native trust",
                "HTTPS://MARKROBOT.WOWFURNITURE.COM.TR/platform/index.html?setup=x#invite=fixture");
        accepted("percent-encoded Unicode survives",
                "https://markrobot.wowfurniture.com.tr/platform/index.html"
                        + "?setup=x&label=%D9%85%D8%A7%D8%B1%D9%83#invite=fixture%25end");
        String[][] blocked = {
            {"browser-only platform directory", "https://markrobot.wowfurniture.com.tr/platform/?setup=x#invite=fixture"},
            {"browser-only platform path", "https://markrobot.wowfurniture.com.tr/platform?setup=x#invite=fixture"},
            {"main website stays outside invitation handler", "https://markrobot.wowfurniture.com.tr/"},
            {"notification chat route stays separate", "https://markrobot.wowfurniture.com.tr/chat/"},
            {"plain HTTP", "http://markrobot.wowfurniture.com.tr/platform/index.html"},
            {"FTP scheme", "ftp://markrobot.wowfurniture.com.tr/platform/index.html"},
            {"JavaScript scheme", "javascript:alert(1)"},
            {"data scheme", "data:text/html,fixture"},
            {"file scheme", "file:///platform/index.html"},
            {"nested intent", "intent://markrobot.wowfurniture.com.tr/platform/index.html#Intent;scheme=https;end"},
            {"scheme-relative URL", "//markrobot.wowfurniture.com.tr/platform/index.html"},
            {"relative URL", "/platform/index.html?setup=x#invite=fixture"},
            {"opaque HTTPS URI", "https:markrobot.wowfurniture.com.tr/platform/index.html"},
            {"unrelated host", "https://example.invalid/platform/index.html"},
            {"host suffix attack", "https://markrobot.wowfurniture.com.tr.example.invalid/platform/index.html"},
            {"unapproved subdomain", "https://sub.markrobot.wowfurniture.com.tr/platform/index.html"},
            {"user information on trusted host", "https://attacker@markrobot.wowfurniture.com.tr/platform/index.html"},
            {"trusted name is user information", "https://markrobot.wowfurniture.com.tr@example.invalid/platform/index.html"},
            {"encoded hostname", "https://%6darkrobot.wowfurniture.com.tr/platform/index.html"},
            {"trailing-dot hostname", "https://markrobot.wowfurniture.com.tr./platform/index.html"},
            {"different TLS port", "https://markrobot.wowfurniture.com.tr:444/platform/index.html"},
            {"HTTP port on HTTPS URL", "https://markrobot.wowfurniture.com.tr:80/platform/index.html"},
            {"noncanonical port does not match existing trust", "https://markrobot.wowfurniture.com.tr:0443/platform/index.html"},
            {"backslash authority confusion", "https://markrobot.wowfurniture.com.tr\\@example.invalid/platform/index.html"},
            {"encoded path alias", "https://markrobot.wowfurniture.com.tr/platform/%69ndex.html"},
            {"encoded slash alias", "https://markrobot.wowfurniture.com.tr/platform%2Findex.html"},
            {"dot-segment alias", "https://markrobot.wowfurniture.com.tr/platform/other/../index.html"},
            {"path suffix", "https://markrobot.wowfurniture.com.tr/platform/index.html/other"},
            {"filename suffix", "https://markrobot.wowfurniture.com.tr/platform/index.html.extra"},
            {"case-sensitive path", "https://markrobot.wowfurniture.com.tr/Platform/index.html"},
            {"leading whitespace", " https://markrobot.wowfurniture.com.tr/platform/index.html"},
            {"raw newline", "https://markrobot.wowfurniture.com.tr/platform/index.html#invite=fixture\nvalue"},
            {"invalid percent encoding", "https://markrobot.wowfurniture.com.tr/platform/index.html#invite=%ZZ"},
            {"empty URL", ""}
        };
        for (String[] fixture : blocked) {
            rejected(fixture[0], VIEW, fixture[1]);
        }
        String route = "https://markrobot.wowfurniture.com.tr/platform/index.html?setup=x#invite=fixture";
        rejected("missing URL", VIEW, null);
        rejected("missing action", null, route);
        rejected("launcher action is not an app link", "android.intent.action.MAIN", route);
        rejected("notification action is not an app link", "tr.com.wowfurniture.markrobot.NOTICE", route);
        System.out.println("PASS: " + checks + " native app-link URL fixtures");
    }

    private static void accepted(String label, String input) {
        String actual = PlatformAppLinks.incomingUrl(VIEW, input);
        if (!input.equals(actual)) {
            throw new AssertionError(label + ": accepted URL was rejected or changed");
        }
        checks++;
    }

    private static void rejected(String label, String action, String input) {
        if (PlatformAppLinks.incomingUrl(action, input) != null) {
            throw new AssertionError(label + ": unsafe or out-of-scope URL was accepted");
        }
        checks++;
    }
}
