# Mark Robot Android invitation App Links integration

**Status: NOT BUILT / NOT INSTALLED.** These are source integration materials for the existing Android app. The standalone Java URL validator has been compiled and tested locally. The Android application has not been reconstructed, rebuilt, re-signed, installed, or tested on a device.

## Scope and remaining blocker

Owner invitations use this dedicated native route:

```text
https://markrobot.wowfurniture.com.tr/platform/index.html?setup=<uuid>#invite=<token>
```

Only the exact `/platform/index.html` path is registered for App Links. The existing `/platform/` and `/platform` browser routes are deliberately outside this filter. Query strings and fragments pass through unchanged. The web application's existing invitation and account checks remain responsible for validating the setup ID and invitation token.

The original Android project and its existing signing key are required to build an update. They were not available in the repository or the accessible workspace during this work. Recover the original Android project and the same signing keystore from the owner's machine. This directory contains no signing key. Publishing the website association alone cannot give the existing version 0.5.0 APK a missing manifest filter or missing incoming-link handler.

## Evidence from the existing APK

The available APK was inspected read-only using its manifest and DEX code. Source insertion points below follow the observed `MainActivity.java`; their exact surrounding source formatting must be checked when the original project is recovered.

| Item | Observed value |
| --- | --- |
| APK | `Mark-Robot-Android-0.5.apk` |
| APK SHA-256 | `48a0a0f25ecc80fa4cbe3969f469999693f01c4c52d0c3f1ea63ab1d10adf708` |
| Application ID | `tr.com.wowfurniture.markrobot` |
| Version name / code | `0.5.0` / `5` |
| Minimum / target SDK | `26` / `35` |
| Activity | `tr.com.wowfurniture.markrobot.MainActivity`, extending `android.app.Activity` |
| Main activity manifest | Exported; MAIN/LAUNCHER only; no App Links filter; no explicit launch mode |
| WebView field / constants | `web`, `SITE`, `DESTINATION` |
| User-agent marker | `MarkRobotAndroid/0.5.0` |
| Origin-scoped web message object | `MarkRobotPushPort`, when the WebView supports `WEB_MESSAGE_LISTENER` |

The existing activity configures its WebView and clients, attempts `web.restoreState(state)`, and otherwise loads the root site or a validated notification URL. Its existing `onNewIntent` calls `setIntent` and processes the `DESTINATION` notification extra. It does not process `ACTION_VIEW` intent data.

The existing `trusted(Uri)` accepts HTTPS and the exact authority `markrobot.wowfurniture.com.tr` or that authority with `:443`. Same-origin navigation remains inside the WebView. The new validator follows that authority policy and adds an exact raw path check.

**Do not pass invitations through `noticeAddress`.** That method accepts the existing root/chat notification routes and rebuilds the URL with only a notification parameter. It would reject the platform route and would not retain the invitation query and fragment. Leave its notification behavior intact.

### Signing identity for an update

The APK's public signing certificate has common name `Android Debug` and this SHA-256 fingerprint:

```text
21:05:B4:5F:9D:BA:AE:64:8C:C8:E7:13:FE:83:3B:42:3B:63:38:AC:01:1F:B1:31:A1:02:E6:D8:17:8F:6B:CC
```

Use the original signing key corresponding to this installed application identity when building its update. A newly generated debug keystore is not the same key. Increase the application version code above `5` using the original project's release process. Do not publish a replacement built with an arbitrary key or place any private signing material in this repository.

The website's `/.well-known/assetlinks.json` must associate the application ID with the certificate of the APK users actually install. It must be a public HTTPS JSON response without a redirect. See the repository's website association file and the official Android association documentation linked below.

## Files and integration

| File | Use |
| --- | --- |
| `AndroidManifest.app-links.xml` | Filter to insert inside the existing MainActivity declaration |
| `PlatformAppLinks.java` | Standalone Java routing validator to copy into the Android package |
| `PlatformAppLinksTest.java` | Runnable JVM fixtures; keep outside Android production sources |
| `test-validator.sh` | Compile the validator and run its fixtures in a temporary directory |

### 1. Add the helper

Copy `PlatformAppLinks.java` into the original application's source package, normally:

```text
app/src/main/java/tr/com/wowfurniture/markrobot/PlatformAppLinks.java
```

The helper has no Android dependency. Its `incomingUrl(action, dataString)` returns the original String only for an `android.intent.action.VIEW` URL with HTTPS, the approved authority, and the exact raw `/platform/index.html` path. Otherwise it returns `null`. It does not normalize paths, decode tokens, strip fragments, perform network requests, or redeem invitations. A valid route without a complete invitation is still handed to the website, which can show its existing validation error.

### 2. Register the exact route

Insert the XML filter from `AndroidManifest.app-links.xml` into the existing MainActivity element, next to its MAIN/LAUNCHER filter. Preserve the activity's existing attributes and the rest of the manifest.

Add `android:launchMode="singleTop"` to this existing activity declaration so a link can reach `onNewIntent` when the activity is already at the top of its task. The observed APK has no explicit launch mode. The cold-start insertion below also covers cases where Android creates a new activity. Keep the existing notification launch flags and notification activity flow.

The filter intentionally has HTTPS only and `android:path="/platform/index.html"`, not `pathPrefix="/platform"`. Registering the wider prefix would also capture the browser route.

### 3. Add cold-start selection without changing restoration

In `MainActivity.onCreate`, after the existing WebView setup and client installation, replace only the existing initial URL selection/load block with the following. Use the actual Bundle parameter name in place of `state` if it differs in the recovered source.

```java
String appLink = PlatformAppLinks.incomingUrl(
        getIntent().getAction(), getIntent().getDataString());
Uri notice = noticeAddress(getIntent().getStringExtra(DESTINATION));

if (state == null || web.restoreState(state) == null) {
    web.loadUrl(appLink != null
            ? appLink
            : (trusted(notice) ? notice.toString() : SITE));
}
```

The original WebView history/restoration behavior remains intact. For a fresh launch or failed restoration, the accepted invitation URL takes precedence over the notification/root fallback. An activity recreation with saved WebView state keeps that state instead of repeatedly reloading an already consumed invitation. New link deliveries to an existing activity are handled by the next insertion. Include process recreation and a second distinct invitation in device validation; neither behavior has been device-tested here.

### 4. Add a warm-link branch before notifications

The APK already has `onNewIntent`. Do not create a second override or replace its notification branch. Immediately after its existing `super.onNewIntent(intent)` and `setIntent(intent)` statements, insert:

```java
String appLink = PlatformAppLinks.incomingUrl(
        intent.getAction(), intent.getDataString());
if (appLink != null) {
    web.loadUrl(appLink);
    return;
}
```

The existing `DESTINATION`/`noticeAddress` notification processing then continues unchanged for other intents. Keep the existing `onSaveInstanceState` and `web.saveState` implementation, WebView clients, origin-scoped push bridge, media permissions, call handling, and updater.

Use the full accepted String in `web.loadUrl`. Do not route it through `noticeAddress`, build a new root URL, append only `setup`, or evaluate it as JavaScript. The existing trusted-origin WebView navigation already permits this page without opening an external browser. The website can recognize the native container by its `MarkRobotAndroid/` user-agent marker or supported native bridge; these are UI hints, not authorization checks.

## Local validator verification

From the repository root, with a Java 9+ runtime that includes the `jdk.compiler` module:

```sh
sh deployment/android-app-links/test-validator.sh
```

An alternate Java binary can be selected using `PLATFORM_LINKS_JAVA_BIN`. The runner compiles with Java 8 source/bytecode targets and removes its temporary class files. This environment included the compiler module but lacked the Java 8 release-symbol archive, so the runner uses `-source 8 -target 8` rather than claiming an Android or Java 8 API compatibility build.

Observed result on 2026-11-30:

```text
PASS: 45 native app-link URL fixtures
```

The fixtures exercise the actual helper on a JVM. They cover byte-for-byte preservation of encoded query/fragment values, the allowed default TLS port, wrong actions, browser-only routes, look-alike hosts, user information, unsupported schemes/ports, encoded path aliases, dot segments, malformed escaping, and whitespace. They use only synthetic values and make no network requests. Failing tests were observed for the missing route and then the missing allowlist before their implementations were added.

**This verifies the standalone routing boundary only. It does not establish an Android build, successful App Links verification, WebView navigation, invitation redemption, or installed-device behavior.**

## Build and device validation after source recovery

1. Integrate the small source changes in the original project and build using its normal Android toolchain. Confirm the new APK retains `tr.com.wowfurniture.markrobot`, has a version code above `5`, has the expected signing certificate, and contains the exact App Links filter in its merged manifest.
2. Install the same-key update on a test device. Check the website association endpoint independently, without opening a genuine invitation. Allow domain verification to finish. On Android 12+ use the commands below on the test device; resetting App Links state changes that device's defaults.

```sh
adb shell pm set-app-links --package tr.com.wowfurniture.markrobot 0 all
adb shell pm verify-app-links --re-verify tr.com.wowfurniture.markrobot
adb shell pm get-app-links --user cur tr.com.wowfurniture.markrobot
```

Require the exact hostname to report `verified` and supported-link handling to be enabled. Do not treat `approved` from a forced shell approval as proof of website verification.

3. Test an ordinary implicit HTTPS launch with a synthetic invitation. Do not specify a component or package in this launch command: doing so would bypass the normal resolution behavior under test.

```sh
adb shell am start -W -a android.intent.action.VIEW -c android.intent.category.BROWSABLE -d 'https://markrobot.wowfurniture.com.tr/platform/index.html?setup=00000000-0000-4000-8000-000000000000#invite=app-links-routing-test-not-valid'
```

The fake invitation must not grant access; an existing invalid-invitation message is expected. The checks are that the official app opens and its WebView receives the entire synthetic query and fragment.

4. Repeat from a cold app, an already visible app, a background app, and after process recreation. Open a second distinct synthetic invitation while the app is running; check that it replaces the first incoming URL. Check rotation/restoration without repeated invitation processing. Use only synthetic data when inspecting runtime URLs.
5. Launch the corresponding `/platform/?setup=...#invite=...` URL through the ordinary resolver and confirm it stays a browser route. Verify `/`, `/chat/`, and other paths have not become new App Links.
6. Scan a synthetic QR using the actual camera/scanner in use. Test a user-clicked website "Open in Mark Robot" action, a device without the app, and a device with "Open supported links" disabled. Scanner and browser policies can keep a link in the browser; the web continuation must remain usable.
7. Smoke-test the existing root launch, notification/call opening, WebView history, media/file permissions, and update UI. Do not consume real customer invitations merely to test routing.

Only after those checks should the native update be described as built, installed, or working on a device. The existing 0.5.0 APK does not acquire these changes from a website deployment.

## Official references

- [Android manifest filters](https://developer.android.com/training/app-links/add-applinks)
- [Website association and installed signing certificate](https://developer.android.com/training/app-links/configure-assetlinks)
- [Verification, device settings, and update latency](https://developer.android.com/training/app-links/verify-applinks)
- [Activity intent lifecycle](https://developer.android.com/reference/android/app/Activity)
- [Deep-link input validation](https://developer.android.com/privacy-and-security/risks/unsafe-use-of-deeplinks)
- [Chrome user-clicked intent links and fallback](https://developer.chrome.com/docs/android/intents)

The APK evidence above comes from the local read-only inspection. No original native source or private signing key was recovered during this task.
