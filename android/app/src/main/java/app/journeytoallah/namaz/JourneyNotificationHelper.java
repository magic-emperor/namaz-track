package app.journeytoallah.namaz;

import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.content.ContentResolver;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.media.AudioAttributes;
import android.net.Uri;
import android.os.Build;
import android.widget.RemoteViews;
import androidx.core.app.NotificationCompat;

/**
 * Renders the app's signature Forest-Green & Gold RemoteViews notification banner
 * directly inside the Android notification shade, using the user's chosen sound
 * (chime / bell / breeze / silent) via dedicated Android Notification Channels!
 */
public final class JourneyNotificationHelper {

    private static final String PREFS = "journey_notif_prefs";
    private static final String KEY_TONE = "sound_tone";
    private static final String KEY_ENABLED = "sound_enabled";

    public static final String CHANNEL_CHIME = "journey_alerts_chime_v2";
    public static final String CHANNEL_BELL = "journey_alerts_bell_v2";
    public static final String CHANNEL_BREEZE = "journey_alerts_breeze_v2";
    public static final String CHANNEL_SILENT = "journey_alerts_silent_v2";

    private JourneyNotificationHelper() {}

    public static void saveSoundPrefs(Context context, boolean soundEnabled, String tone) {
        SharedPreferences sp = context.getSharedPreferences(PREFS, Context.MODE_PRIVATE);
        sp.edit()
                .putBoolean(KEY_ENABLED, soundEnabled)
                .putString(KEY_TONE, sanitizeTone(tone))
                .apply();
        ensureChannel(context);
    }

    private static String sanitizeTone(String tone) {
        if ("bell".equals(tone)) return "bell";
        if ("breeze".equals(tone)) return "breeze";
        return "chime";
    }

    private static String getActiveChannelId(Context context) {
        SharedPreferences sp = context.getSharedPreferences(PREFS, Context.MODE_PRIVATE);
        boolean enabled = sp.getBoolean(KEY_ENABLED, true);
        if (!enabled) return CHANNEL_SILENT;
        String tone = sanitizeTone(sp.getString(KEY_TONE, "chime"));
        if ("bell".equals(tone)) return CHANNEL_BELL;
        if ("breeze".equals(tone)) return CHANNEL_BREEZE;
        return CHANNEL_CHIME;
    }

    private static Uri rawSoundUri(Context context, int rawResId) {
        return Uri.parse(
                ContentResolver.SCHEME_ANDROID_RESOURCE + "://" + context.getPackageName() + "/" + rawResId
        );
    }

    private static void createSoundChannel(
            Context context,
            NotificationManager nm,
            String id,
            String label,
            int rawResId
    ) {
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.O) return;
        if (nm.getNotificationChannel(id) != null) return;

        NotificationChannel channel = new NotificationChannel(
                id,
                label,
                NotificationManager.IMPORTANCE_HIGH
        );
        channel.setDescription("Journey prayer alarms, reminders, daily notes, and chat alerts");
        channel.enableVibration(true);
        channel.setVibrationPattern(new long[]{0, 180, 90, 180});

        if (rawResId != 0) {
            AudioAttributes attrs = new AudioAttributes.Builder()
                    .setUsage(AudioAttributes.USAGE_NOTIFICATION)
                    .setContentType(AudioAttributes.CONTENT_TYPE_SONIFICATION)
                    .build();
            channel.setSound(rawSoundUri(context, rawResId), attrs);
        } else {
            channel.setSound(null, null);
        }
        nm.createNotificationChannel(channel);
    }

    public static void ensureChannel(Context context) {
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.O) return;
        NotificationManager nm =
                (NotificationManager) context.getSystemService(Context.NOTIFICATION_SERVICE);
        if (nm == null) return;

        createSoundChannel(context, nm, CHANNEL_CHIME, "Journey · Soft Chime", R.raw.notif_chime);
        createSoundChannel(context, nm, CHANNEL_BELL, "Journey · Gentle Bell", R.raw.notif_bell);
        createSoundChannel(context, nm, CHANNEL_BREEZE, "Journey · Morning Breeze", R.raw.notif_breeze);
        createSoundChannel(context, nm, CHANNEL_SILENT, "Journey · Silent", 0);
    }

    public static void showStyled(
            Context context,
            String title,
            String body,
            String tag,
            String targetTab
    ) {
        ensureChannel(context);

        NotificationManager nm =
                (NotificationManager) context.getSystemService(Context.NOTIFICATION_SERVICE);
        if (nm == null) return;

        Intent openIntent = new Intent(context, MainActivity.class);
        openIntent.addFlags(Intent.FLAG_ACTIVITY_CLEAR_TOP | Intent.FLAG_ACTIVITY_SINGLE_TOP);
        if (targetTab != null && !targetTab.isEmpty()) {
            openIntent.putExtra("target_tab", targetTab);
        }

        int requestCode = (tag != null ? tag.hashCode() : (int) System.currentTimeMillis());
        PendingIntent pendingOpen = PendingIntent.getActivity(
                context,
                requestCode,
                openIntent,
                PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE
        );

        String pkg = context.getPackageName();
        RemoteViews collapsed = new RemoteViews(pkg, R.layout.notification_journey_collapsed);
        collapsed.setTextViewText(R.id.notif_title, title);
        collapsed.setTextViewText(R.id.notif_body, body);

        RemoteViews expanded = new RemoteViews(pkg, R.layout.notification_journey_expanded);
        expanded.setTextViewText(R.id.notif_expanded_title, title);
        expanded.setTextViewText(R.id.notif_expanded_body, body);

        String channelId = getActiveChannelId(context);

        NotificationCompat.Builder builder = new NotificationCompat.Builder(context, channelId)
                .setSmallIcon(R.drawable.ic_journey_crescent)
                .setContentTitle(title)
                .setContentText(body)
                .setCustomContentView(collapsed)
                .setCustomBigContentView(expanded)
                .setStyle(new NotificationCompat.DecoratedCustomViewStyle())
                .setContentIntent(pendingOpen)
                .setAutoCancel(true)
                .setPriority(NotificationCompat.PRIORITY_HIGH)
                .setCategory(NotificationCompat.CATEGORY_REMINDER)
                .setColor(0xFFD9B45F)
                .setVibrate(new long[]{0, 180, 90, 180});

        nm.notify(tag != null ? tag : "journey-alert", Math.abs(requestCode) % 100000 + 1, builder.build());
    }
}
