package tr.com.wowfurniture.businessupdates;

import android.app.KeyguardManager;
import android.content.ContentProviderClient;
import android.content.Context;
import android.content.pm.PackageInfo;
import android.content.pm.PackageManager;
import android.content.pm.ProviderInfo;
import android.content.pm.Signature;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.os.Looper;
import android.os.Process;
import android.os.RemoteException;
import android.os.UserHandle;
import android.os.UserManager;

import org.json.JSONException;
import org.json.JSONObject;

/** Worker-only, same-profile pairing. No discovery broadcasts, activity launches, or persisted proofs. */
public final class WowOwnerDiscovery {
    private WowOwnerDiscovery() {}

    public static final String MANAGEMENT = "tr.com.wowfurniture.wowmanagement";
    public static final String PERMISSION = MANAGEMENT + ".permission.OWNER_PAIRING";
    public static final String METHOD = "issueSiblingPairing";
    private static final String AUTHORITY = MANAGEMENT + ".owner";
    private static final String UUID = "(?i)[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}";

    public static boolean unlocked(Context context) {
        KeyguardManager lock = context.getSystemService(KeyguardManager.class);
        UserManager users = context.getSystemService(UserManager.class);
        return lock != null && users != null && users.isUserUnlocked()
                && !lock.isDeviceLocked() && !lock.isKeyguardLocked();
    }

    @SuppressWarnings("deprecation")
    static Signature currentSigner(PackageManager pm, String name, int uid, int minimum)
            throws PackageManager.NameNotFoundException {
        if (!Process.myUserHandle().equals(UserHandle.getUserHandleForUid(uid))) return null;
        String[] packages = pm.getPackagesForUid(uid);
        if (packages == null || packages.length != 1 || !name.equals(packages[0])) return null;
        PackageInfo info = pm.getPackageInfo(name, Build.VERSION.SDK_INT >= 28
                ? PackageManager.GET_SIGNING_CERTIFICATES : PackageManager.GET_SIGNATURES);
        long version = Build.VERSION.SDK_INT >= 28 ? info.getLongVersionCode() : info.versionCode;
        if (!name.equals(info.packageName) || info.sharedUserId != null || info.applicationInfo == null
                || info.applicationInfo.uid != uid || !info.applicationInfo.enabled || version < minimum) return null;
        Signature[] keys = Build.VERSION.SDK_INT >= 28
                ? (info.signingInfo == null ? null : info.signingInfo.getApkContentsSigners()) : info.signatures;
        return keys != null && keys.length == 1 ? keys[0] : null;
    }

    static int minimum(String caller) {
        if (caller == null) return 0;
        switch (caller) {
            case "tr.com.wowfurniture.wowchat": return 28;
            case "tr.com.wowfurniture.markaccounting": return 41;
            case "tr.com.wowfurniture.markshowroom": return 38;
            default: return 0;
        }
    }

    /** Caller is a Binder-authenticated UID in Management, the process UID in a sibling. */
    public static String verifiedApp(Context context, String caller, int uid) {
        if (caller == null) return null;
        String app;
        int minimum = minimum(caller);
        switch (caller) {
            case "tr.com.wowfurniture.wowchat": app = "chat"; break;
            case "tr.com.wowfurniture.markaccounting": app = "accounting"; break;
            case "tr.com.wowfurniture.markshowroom": app = "showroom"; break;
            default: return null;
        }
        try {
            PackageManager pm = context.getPackageManager();
            ProviderInfo provider = pm.resolveContentProvider(AUTHORITY, 0);
            if (provider == null || !provider.enabled || !provider.exported || provider.grantUriPermissions
                    || !MANAGEMENT.equals(provider.packageName) || !AUTHORITY.equals(provider.authority)
                    || !PERMISSION.equals(provider.readPermission) || !PERMISSION.equals(provider.writePermission)
                    || provider.applicationInfo == null || provider.applicationInfo.uid == uid) return null;
            int managerUid = provider.applicationInfo.uid;
            if (MANAGEMENT.equals(context.getPackageName())) {
                if (managerUid != Process.myUid()) return null;
            } else if (!caller.equals(context.getPackageName()) || uid != Process.myUid()) return null;
            if (pm.checkSignatures(MANAGEMENT, caller) != PackageManager.SIGNATURE_MATCH) return null;
            Signature signer = currentSigner(pm, MANAGEMENT, managerUid, 10);
            return signer != null && signer.equals(currentSigner(pm, caller, uid, minimum)) ? app : null;
        } catch (PackageManager.NameNotFoundException | RuntimeException denied) {
            return null;
        }
    }

    /** Project only the three expected strings. Never relay other fields or raw callback text. */
    public static String proof(String text) {
        if (text == null || text.length() > 512) return null;
        try {
            JSONObject data = new JSONObject(text);
            if (data.length() != 3 || !(data.opt("workspaceId") instanceof String)
                    || !(data.opt("userId") instanceof String) || !(data.opt("tokenHash") instanceof String)) return null;
            String workspace = data.getString("workspaceId"), user = data.getString("userId"), hash = data.getString("tokenHash");
            if (!workspace.matches(UUID) || !user.matches(UUID) || !hash.matches("[a-f0-9]{64}")) return null;
            return new JSONObject().put("workspaceId", workspace).put("userId", user).put("tokenHash", hash).toString();
        } catch (JSONException invalid) {
            return null;
        }
    }

    public static String discover(Context context) {
        if (Looper.myLooper() == Looper.getMainLooper()) return "null";
        try {
            String team = WowTeamLink.claim(context);
            if (team != null) return team;
            String caller = context.getPackageName();
            int uid = Process.myUid();
            if (context.checkSelfPermission(PERMISSION) != PackageManager.PERMISSION_GRANTED
                    || !unlocked(context) || verifiedApp(context, caller, uid) == null) return "null";
            try (ContentProviderClient client = context.getContentResolver()
                    .acquireUnstableContentProviderClient(Uri.parse("content://" + AUTHORITY))) {
                if (client == null || !unlocked(context) || verifiedApp(context, caller, uid) == null) return "null";
                Bundle result = client.call(METHOD, null, null);
                if (result == null || !unlocked(context) || verifiedApp(context, caller, uid) == null) return "null";
                String value = proof(result.getString("proof"));
                if (value != null) return value;
            }
        } catch (RemoteException | RuntimeException unavailable) {
            // An absent, stopped or updating manager leaves the standard login available.
        }
        return "null";
    }
}
