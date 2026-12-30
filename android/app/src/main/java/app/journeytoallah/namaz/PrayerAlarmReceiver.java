package app.journeytoallah.namaz;

import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;

public class PrayerAlarmReceiver extends BroadcastReceiver {
    @Override
    public void onReceive(Context context, Intent intent) {
        int idx = intent.getIntExtra("prayer_index", 0);
        String name = intent.getStringExtra("prayer_name");
        String hhmm = intent.getStringExtra("prayer_hhmm");
        if (name == null || name.isEmpty()) return;

        String t12 = PrayerAlarmScheduler.format12Hour(hhmm);
        JourneyNotificationHelper.showStyled(
                context,
                name + " Prayer",
                "It is time for " + name + (t12.isEmpty() ? "" : " (" + t12 + ")") + ". Every Salah is a step closer to Allah.",
                "prayer-" + name,
                "today"
        );

        // Automatically schedule the same prayer for tomorrow
        if (hhmm != null && !hhmm.isEmpty()) {
            PrayerAlarmScheduler.scheduleSingle(context, idx, name, hhmm);
        }
    }
}
