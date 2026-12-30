package app.journeytoallah.namaz;

import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.content.Context;
import android.content.Intent;
import android.media.AudioAttributes;
import android.media.RingtoneManager;
import android.net.Uri;
import android.os.Build;
import android.widget.RemoteViews;
import androidx.core.app.NotificationCompat;

/**
 * Renders the app's signature Forest-Green & Gold RemoteViews notification banner
 * directly inside the Android notification shade (matches the in-app live toast!).
 */
public final class JourneyNotificationHelper {

    public static final String CHANNEL_ID = "journey_alerts_v1";
    private static final String CHANNEL_NAME = "Journey Prayers & Alerts";

    private JourneyNotificationHelper() {}

    public static void ensureChannel(Context context) {
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.O) return;
        NotificationManager nm =
                (NotificationManager) context.getSystemService(Context.NOTIFICATION_SERVICE);
        if (nm == null) return;
        if (nm.getNotificationChannel(CHANNEL_ID) != null) return;

        NotificationChannel channel = new NotificationChannel(
                CHANNEL_ID,
                CHANNEL_NAME,
                NotificationManager.IMPORTANCE_HIGH
        );
        channel.setDescription("Prayer time alarms, gentle reminders, daily notes, and chat alerts");
        channel.enableVibration(true);
        channel.setVibrationPattern(new long[]{0, 180, 90, 180});
        Uri sound = RingtoneManager.getDefaultUri(RingtoneManager.TYPE_NOTIFICATION);
        AudioAttributes attrs = new AudioAttributes.Builder()
                .setUsage(AudioAttributes.USAGE_NOTIFICATION)
                .setContentType(AudioAttributes.CONTENT_TYPE_SONIFICATION)
                .build();
        channel.setSound(sound, attrs);
        nm.createNotificationChannel(channel);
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

        NotificationCompat.Builder builder = new NotificationCompat.Builder(context, CHANNEL_ID)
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
