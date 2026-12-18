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
    private final ImageView mark;
    private final int accent;
    private final TextView phase, detail;
    private final ProgressBar meter;
    private final NumberFormat percentFormat;
    private final boolean dark;
    private final int brand;
    private final int total;
    private final Typeface font;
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
        this.activity = activity; this.total = total;
        localized = localized(activity);
        Configuration config = localized.getResources().getConfiguration();
        percentFormat = NumberFormat.getPercentInstance(config.getLocales().get(0));
        android.content.SharedPreferences appearance = activity.getSharedPreferences("mark.appearance",0);
        font = brandFont(activity, config);
        dark = appearance.getBoolean("dark",
                (config.uiMode & Configuration.UI_MODE_NIGHT_MASK) == Configuration.UI_MODE_NIGHT_YES);
        boolean accounting = activity.getPackageName().equals("tr.com.wowfurniture.markaccounting");
        boolean teal = accounting && appearance.getBoolean("teal", false);
        accent = teal ? 0xff0b756e : accounting ? 0xff445e77 : 0xff3e7c95;
        brand = dark ? (teal ? 0xff82c9c3 : accounting ? 0xffccdae9 : 0xff8fcce5) : accent;
        card = new LinearLayout(activity); card.setOrientation(LinearLayout.VERTICAL);
        card.setLayoutDirection(config.getLayoutDirection());
        card.setGravity(Gravity.CENTER_HORIZONTAL); card.setPadding(dp(24),dp(24),dp(24),dp(12));
        mark = new ImageView(activity);
        mark.setImageResource(activity.getApplicationInfo().icon);
        mark.setScaleType(ImageView.ScaleType.FIT_CENTER);
        mark.setImportantForAccessibility(View.IMPORTANT_FOR_ACCESSIBILITY_NO);
        int size = dp(config.screenHeightDp < 480 ? 54 : 86);
        card.addView(mark, size, size);
        TextView title = text(20,true);
        title.setText(localized.getString(R.string.app_update_title, appName(activity, localized)));
        if (android.os.Build.VERSION.SDK_INT >= 28) title.setAccessibilityHeading(true);
        title.setPadding(0,dp(12),0,dp(5)); card.addView(title);
        TextView versions = text(15,true);
        android.text.BidiFormatter bidi = android.text.BidiFormatter.getInstance(config.getLayoutDirection()==View.LAYOUT_DIRECTION_RTL);
        versions.setText(localized.getString(R.string.app_update_versions,bidi.unicodeWrap(current),bidi.unicodeWrap(next)));
        versions.setTextColor(brand);card.addView(versions);
        phase = text(16,false);phase.setAccessibilityLiveRegion(View.ACCESSIBILITY_LIVE_REGION_POLITE);
        phase.setPadding(0,dp(16),0,dp(4));card.addView(phase);
        meter = new ProgressBar(activity,null,android.R.attr.progressBarStyleHorizontal);
        meter.setProgressTintList(ColorStateList.valueOf(brand));meter.setMax(100);
        card.addView(meter,-1,dp(12));detail=text(14,false);card.addView(detail);
    }
    static String appName(Activity activity, Context localized) {
        return localized.getString(activity.getPackageName().equals("tr.com.wowfurniture.markaccounting")
                ? R.string.accounting_label : R.string.showroom_label);
    }
    private int dp(int px){return Math.round(px*activity.getResources().getDisplayMetrics().density);}
    private TextView text(float size, boolean bold) {
        TextView view=new TextView(activity);view.setGravity(Gravity.CENTER);view.setTextAlignment(View.TEXT_ALIGNMENT_CENTER);view.setTextSize(size);view.setTextColor(dark?0xfff1f4f6:0xff20313c);
        view.setTypeface(font, bold ? Typeface.BOLD : Typeface.NORMAL);
        if (android.os.Build.VERSION.SDK_INT >= 26) view.setFontVariationSettings(bold ? "'wght' 730" : "'wght' 450");
        view.setTextColor(dark ? (bold ? 0xfff1f5f7 : 0xffb8c9d1) : (bold ? 0xff172b35 : 0xff536b76));
        return view;
    }
    private String bytes(int value) { return android.text.format.Formatter.formatShortFileSize(localized,value); }
    void message(int label, boolean showSize) {
        meter.setVisibility(View.GONE);
        phase.setText(localized.getString(label, appName(activity, localized)));
        detail.setVisibility(showSize?View.VISIBLE:View.GONE);if(showSize)detail.setText(bytes(total));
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
        meter.setVisibility(View.VISIBLE);int percent=(int)((long)loaded*100/expected);meter.setProgress(percent);
        detail.setText(bytes(loaded)+" / "+bytes(expected)+"   "+percentFormat.format((double)loaded/expected));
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
        GradientDrawable shape = new GradientDrawable();
        shape.setCornerRadius(dp(28));
        shape.setColor(dark ? 0xff222328 : Color.WHITE);
        window.setBackgroundDrawable(shape);window.getDecorView().setLayoutDirection(card.getLayoutDirection());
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
            if (id == AlertDialog.BUTTON_POSITIVE) {
                GradientDrawable fill = new GradientDrawable();
                fill.setCornerRadius(dp(18));
                fill.setColor(accent);
                button.setTextColor(Color.WHITE);
                button.setBackground(new android.graphics.drawable.RippleDrawable(
                        ColorStateList.valueOf(0x55ffffff), fill, null));
            }
        }
    }
}
