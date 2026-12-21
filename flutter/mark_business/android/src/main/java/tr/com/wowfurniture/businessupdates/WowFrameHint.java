package tr.com.wowfurniture.businessupdates;

import android.animation.ValueAnimator;
import android.os.Build;
import android.os.PowerManager;
import android.os.SystemClock;
import android.view.View;

/** A brief animation hint for the current drawing view. Never select a mode or pin the display. */
public final class WowFrameHint implements Runnable {
    private View active;
    private long until;
    private float previous;

    public void onInteraction(View target) {
        if (Build.VERSION.SDK_INT < 35 || target == null || !target.isAttachedToWindow() ||
                !target.isShown() || !target.hasWindowFocus()) return;
        if (active == target) {
            until = SystemClock.uptimeMillis() + 640;
            return;
        }
        reset();
        try {
            PowerManager power = target.getContext().getSystemService(PowerManager.class);
            if (power == null || power.isPowerSaveMode() || !ValueAnimator.areAnimatorsEnabled()) return;
            previous = target.getRequestedFrameRate();
            if (previous != View.REQUESTED_FRAME_RATE_CATEGORY_DEFAULT &&
                    previous != View.REQUESTED_FRAME_RATE_CATEGORY_NO_PREFERENCE) return;
            target.setRequestedFrameRate(View.REQUESTED_FRAME_RATE_CATEGORY_HIGH);
            active = target;
            until = SystemClock.uptimeMillis() + 640;
            if (!target.postDelayed(this, 640)) reset();
        } catch (RuntimeException unsupported) { reset(); }
    }

    @Override public void run() {
        if (active == null) return;
        long remaining = until - SystemClock.uptimeMillis();
        if (remaining <= 0 || !active.isAttachedToWindow() || !active.postDelayed(this, remaining)) reset();
    }

    public void reset() {
        View target = active;
        active = null;
        if (target == null || Build.VERSION.SDK_INT < 35) return;
        target.removeCallbacks(this);
        try {
            if (target.getRequestedFrameRate() == View.REQUESTED_FRAME_RATE_CATEGORY_HIGH)
                target.setRequestedFrameRate(previous);
        } catch (RuntimeException ignored) { /* Platform controls the rate on detached views. */ }
    }
}
