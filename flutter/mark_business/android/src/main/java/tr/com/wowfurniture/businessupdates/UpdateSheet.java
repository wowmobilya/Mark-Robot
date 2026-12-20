package tr.com.wowfurniture.businessupdates;

import android.app.Activity;
import android.app.AlertDialog;
import android.content.Context;
import android.content.res.Configuration;
import android.content.res.ColorStateList;
import android.graphics.Color;
import android.graphics.Typeface;
import android.graphics.drawable.GradientDrawable;
import android.view.Gravity;
import android.view.View;
import android.view.Window;
import android.widget.*;
import java.text.NumberFormat;
import org.json.JSONObject;

final class UpdateSheet {
    private final Activity activity;
    private final Context localized;
    private final LinearLayout card;
    private final int accent;
    private final TextView phase, detail;
    private final ProgressBar meter;
    private final NumberFormat percentFormat;
    private final boolean dark, reduced;
    private final int brand;
    private final Typeface font;
    private final String sizeLabel;
    private final android.text.BidiFormatter bidi;
    static Context localized(Activity activity) {
        Configuration config = new Configuration(activity.getResources().getConfiguration());
        android.content.SharedPreferences appearance = activity.getSharedPreferences("mark.appearance",0);
        String language = appearance.getString("language","");
        java.util.Locale locale = language.isEmpty()
                ? config.getLocales().get(0) : java.util.Locale.forLanguageTag(language);
        // Keep Arabic resources, units and RTL, but use ASCII digits for sizes and percentages.
        if ("ar".equals(locale.getLanguage())) {
            locale = new java.util.Locale.Builder().setLocale(locale).setUnicodeLocaleKeyword("nu", "latn").build();
        }
        if (!language.isEmpty() || "ar".equals(locale.getLanguage())) config.setLocale(locale);
        return activity.createConfigurationContext(config);
    }

    // Share the Flutter package assets (and their bundled OFL licenses).
    private static Typeface brandFont(Activity activity, Configuration config) {
        String font = "ar".equals(config.getLocales().get(0).getLanguage()) ? "alexandria" : "manrope";
        try {
            return Typeface.createFromAsset(activity.getAssets(),
                    "flutter_assets/packages/mark_business/assets/" + font + ".ttf");
        } catch (RuntimeException unavailable) {
            return Typeface.DEFAULT;
        }
    }

    UpdateSheet(Activity activity, String current, String next, int total) {
        this.activity = activity;
        localized = localized(activity);
        Configuration config = localized.getResources().getConfiguration();
        percentFormat = NumberFormat.getPercentInstance(config.getLocales().get(0));
        android.content.SharedPreferences appearance = activity.getSharedPreferences("mark.appearance",0);
        font = brandFont(activity, config);
        dark = appearance.getBoolean("dark",
                (config.uiMode & Configuration.UI_MODE_NIGHT_MASK) == Configuration.UI_MODE_NIGHT_YES);
        reduced = appearance.getBoolean("reduced", false) ||
                (android.os.Build.VERSION.SDK_INT >= 26 && !android.animation.ValueAnimator.areAnimatorsEnabled());
        bidi = android.text.BidiFormatter.getInstance(config.getLayoutDirection() == View.LAYOUT_DIRECTION_RTL);
        sizeLabel = bidi.unicodeWrap(bytes(total));
        boolean accounting = activity.getPackageName().equals("tr.com.wowfurniture.markaccounting");
        boolean teal = accounting && appearance.getBoolean("teal", false);
        accent = teal ? 0xff0b756e : accounting ? 0xff445e77 : 0xff356f86;
        brand = dark ? (teal ? 0xff82c9c3 : accounting ? 0xffccdae9 : 0xff8fcce5) : accent;
        card = new LinearLayout(activity); card.setOrientation(LinearLayout.VERTICAL);
        card.setLayoutDirection(config.getLayoutDirection());
        boolean compact = config.screenHeightDp < 480 || config.screenWidthDp < 365;
        int pad = dp(compact ? 14 : 20);
        card.setPadding(pad, pad, pad, dp(10));
        LinearLayout header = new LinearLayout(activity);
        header.setGravity(Gravity.CENTER_VERTICAL);
        ImageView mark = new ImageView(activity);
        mark.setImageResource(activity.getApplicationInfo().icon);
        mark.setScaleType(ImageView.ScaleType.FIT_CENTER);
        mark.setImportantForAccessibility(View.IMPORTANT_FOR_ACCESSIBILITY_NO);
        int size = dp(compact ? 44 : 54);
        header.addView(mark, size, size);
        LinearLayout labels = new LinearLayout(activity);
        labels.setOrientation(LinearLayout.VERTICAL);
        labels.setPaddingRelative(dp(12), 0, 0, 0);
        TextView title = text(compact ? 17 : 19, true);
        title.setText(localized.getString(R.string.app_update_title, appName(activity, localized)));
        if (android.os.Build.VERSION.SDK_INT >= 28) title.setAccessibilityHeading(true);
        labels.addView(title);
        TextView versions = text(13, true);
        versions.setText(localized.getString(R.string.app_update_versions,bidi.unicodeWrap(current),bidi.unicodeWrap(next)));
        versions.setTextColor(brand);
        labels.addView(versions);
        header.addView(labels, new LinearLayout.LayoutParams(0, -2, 1f));
        card.addView(header, -1, -2);
        LinearLayout status = new LinearLayout(activity);
        status.setOrientation(LinearLayout.VERTICAL);
        status.setPadding(dp(14), dp(10), dp(14), dp(10));
        status.setBackground(surface(18, (brand & 0xffffff) | (dark ? 0x1f000000 : 0x14000000)));
        LinearLayout.LayoutParams layout = new LinearLayout.LayoutParams(-1, -2);
        layout.topMargin = dp(compact ? 10 : 16);
        card.addView(status, layout);
        phase = text(15, true);
        phase.setAccessibilityLiveRegion(View.ACCESSIBILITY_LIVE_REGION_POLITE);
        status.addView(phase);
        meter = new ProgressBar(activity,null,android.R.attr.progressBarStyleHorizontal);
        meter.setProgressTintList(ColorStateList.valueOf(brand));meter.setMax(100);
        meter.setProgressBackgroundTintList(ColorStateList.valueOf((brand & 0xffffff) | 0x33000000));
        status.addView(meter,-1,dp(16));
        detail = text(14, true);
        detail.setTextColor(brand);
        status.addView(detail);
    }
    static String appName(Activity activity, Context localized) {
        return localized.getString(activity.getPackageName().equals("tr.com.wowfurniture.markaccounting")
                ? R.string.accounting_label : R.string.showroom_label);
    }
    private int dp(int px){return Math.round(px*activity.getResources().getDisplayMetrics().density);}
    private GradientDrawable surface(int radius, int color) {
        GradientDrawable shape = new GradientDrawable();
        shape.setCornerRadius(dp(radius));
        shape.setColor(color);
        return shape;
    }
    private TextView text(float size, boolean bold) {
        TextView view = new TextView(activity);
        view.setGravity(Gravity.START);
        view.setTextAlignment(View.TEXT_ALIGNMENT_VIEW_START);
        view.setTextSize(size);
        view.setTypeface(font, bold ? Typeface.BOLD : Typeface.NORMAL);
        if (android.os.Build.VERSION.SDK_INT >= 26) view.setFontVariationSettings(bold ? "'wght' 730" : "'wght' 450");
        view.setTextColor(dark ? (bold ? 0xfff1f5f7 : 0xffb8c9d1) : (bold ? 0xff172b35 : 0xff536b76));
        return view;
    }
    private String bytes(int value) { return android.text.format.Formatter.formatFileSize(localized,value); }
    void message(int label, boolean showSize) {
        meter.setVisibility(View.GONE);
        phase.setText(localized.getString(label, appName(activity, localized)));
        detail.setVisibility(showSize ? View.VISIBLE : View.GONE);
        if (showSize) detail.setText(sizeLabel);
    }
    // Untrusted metadata is rendered only as bounded, non-clickable plain text.
    static String noteText(Object value) {
        if (!(value instanceof String)) return "";
        String plain = ((String) value).replaceAll("[\\p{Cc}\\u202a-\\u202e\\u2066-\\u2069]+", " ").trim();
        return plain.codePointCount(0, plain.length()) > 600
                ? plain.substring(0, plain.offsetByCodePoints(0, 600)) + "…" : plain;
    }

    void whatsNew(JSONObject notes) {
        if (notes == null) return;
        String language = localized.getResources().getConfiguration().getLocales().get(0).getLanguage();
        String text = noteText(notes.opt(language));
        if (text.isEmpty()) text = noteText(notes.opt("en"));
        if (text.isEmpty()) return;
        TextView heading = text(16, true);
        heading.setText(localized.getString(R.string.app_update_whats_new));
        heading.setTextColor(brand);
        if (android.os.Build.VERSION.SDK_INT >= 28) heading.setAccessibilityHeading(true);
        heading.setPadding(0,dp(14),0,dp(5));
        card.addView(heading);
        TextView description = text(15, false);
        description.setTextDirection(View.TEXT_DIRECTION_FIRST_STRONG);
        description.setText(text);
        description.setLineSpacing(dp(2), 1f);
        card.addView(description);
    }

    void progress(int loaded,int expected,boolean verifying) {
        String label=localized.getString(verifying?R.string.app_update_verifying:R.string.app_update_downloading);
        if(!android.text.TextUtils.equals(phase.getText(),label))phase.setText(label);
        int percent = (int)((long)loaded * 100 / expected);
        meter.setVisibility(View.VISIBLE);
        meter.setProgress(percent, !reduced && !verifying && meter.isAttachedToWindow());
        String counts = bidi.unicodeWrap(bytes(loaded)) + " / " + sizeLabel;
        detail.setText(counts + "   ·   " + bidi.unicodeWrap(percentFormat.format(percent / 100.0)));
    }
    AlertDialog dialog(int positive,Runnable accept,int negative,Runnable later) {
        ScrollView scroll=new ScrollView(activity);scroll.addView(card);
        AlertDialog.Builder builder=new AlertDialog.Builder(activity,dark?android.R.style.Theme_Material_Dialog_Alert:android.R.style.Theme_Material_Light_Dialog_Alert)
                .setView(scroll).setNegativeButton(localized.getString(negative),(d,w)->later.run());
        if(positive!=0)builder.setPositiveButton(localized.getString(positive),(d,w)->accept.run());
        return builder.create();
    }
    void fit(AlertDialog dialog) {
        Window window=dialog.getWindow();if(window==null)return;
        window.setBackgroundDrawable(surface(28, dark ? 0xff222328 : Color.WHITE));
        window.getDecorView().setLayoutDirection(card.getLayoutDirection());
        int width = activity.getWindow().getDecorView().getWidth();
        if (width <= dp(24)) width = activity.getResources().getDisplayMetrics().widthPixels;
        window.setLayout(Math.min(dp(500), width-dp(24)), -2);
        window.setGravity(Gravity.CENTER);
        for(int id:new int[]{AlertDialog.BUTTON_NEGATIVE,AlertDialog.BUTTON_POSITIVE}){
            Button button = dialog.getButton(id);
            if (button == null || button.getVisibility() != View.VISIBLE) continue;
            button.setTextColor(brand);
            button.setAllCaps(false);
            button.setMinHeight(dp(48));
            button.setTypeface(font, Typeface.BOLD);
            if (android.os.Build.VERSION.SDK_INT >= 26) button.setFontVariationSettings("'wght' 700");
            button.setSingleLine(false);
            button.setMaxLines(4);
            button.setPadding(dp(14),dp(8),dp(14),dp(8));
            boolean primary = id == AlertDialog.BUTTON_POSITIVE;
            if (primary) button.setTextColor(Color.WHITE);
            int tint = (brand & 0xffffff) | 0x18000000;
            button.setBackground(new android.graphics.drawable.RippleDrawable(
                    ColorStateList.valueOf(primary ? 0x55ffffff : tint),
                    surface(16, primary ? accent : Color.TRANSPARENT), null));
        }
    }
}
