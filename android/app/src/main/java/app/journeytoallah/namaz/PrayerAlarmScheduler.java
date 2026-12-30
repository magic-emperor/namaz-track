package app.journeytoallah.namaz;

import android.app.AlarmManager;
import android.app.PendingIntent;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.os.Build;
import java.util.Calendar;

/**
 * Offline native Android AlarmManager scheduler for all 5 daily Salah times.
 * Fires accurately even with zero internet, app swiped away, or phone in Doze mode.
 */
public final class PrayerAlarmScheduler {

    private static final String PREFS = "journey_prayer_alarms";
    private static final String[] NAMES = {"Fajr", "Dhuhr", "Asr", "Maghrib", "Isha"};

    private PrayerAlarmScheduler() {}

    public static void saveAndSchedule(
            Context context,
            String fajr,
            String dhuhr,
            String asr,
            String maghrib,
            String isha,
            boolean enabled
    ) {
        SharedPreferences sp = context.getSharedPreferences(PREFS, Context.MODE_PRIVATE);
        sp.edit()
                .putString("fajr", fajr)
                .putString("dhuhr", dhuhr)
                .putString("asr", asr)
                .putString("maghrib", maghrib)
                .putString("isha", isha)
                .putBoolean("enabled", enabled)
                .apply();

        if (!enabled) {
            cancelAll(context);
            return;
        }
        String[] times = {fajr, dhuhr, asr, maghrib, isha};
        for (int i = 0; i < NAMES.length; i++) {
            scheduleSingle(context, i, NAMES[i], times[i]);
        }
    }

    public static void rescheduleFromPrefs(Context context) {
        SharedPreferences sp = context.getSharedPreferences(PREFS, Context.MODE_PRIVATE);
        if (!sp.getBoolean("enabled", false)) return;
        String[] times = {
                sp.getString("fajr", "05:15"),
                sp.getString("dhuhr", "12:30"),
                sp.getString("asr", "16:00"),
                sp.getString("maghrib", "18:10"),
                sp.getString("isha", "19:30"),
        };
        for (int i = 0; i < NAMES.length; i++) {
            scheduleSingle(context, i, NAMES[i], times[i]);
        }
    }

    public static void scheduleSingle(Context context, int index, String name, String hhmm) {
        if (hhmm == null || !hhmm.contains(":")) return;
        String[] parts = hhmm.trim().split(":");
        if (parts.length < 2) return;
        int hour;
        int minute;
        try {
            hour = Integer.parseInt(parts[0]);
            minute = Integer.parseInt(parts[1].substring(0, 2));
        } catch (Exception e) {
            return;
        }

        AlarmManager am = (AlarmManager) context.getSystemService(Context.ALARM_SERVICE);
        if (am == null) return;

        Calendar cal = Calendar.getInstance();
        cal.set(Calendar.HOUR_OF_DAY, hour);
        cal.set(Calendar.MINUTE, minute);
        cal.set(Calendar.SECOND, 0);
        cal.set(Calendar.MILLISECOND, 0);
        if (cal.getTimeInMillis() <= System.currentTimeMillis() + 5000) {
            cal.add(Calendar.DAY_OF_YEAR, 1);
        }

        Intent intent = new Intent(context, PrayerAlarmReceiver.class);
        intent.putExtra("prayer_index", index);
        intent.putExtra("prayer_name", name);
        intent.putExtra("prayer_hhmm", hhmm);

        PendingIntent pi = PendingIntent.getBroadcast(
                context,
                7000 + index,
                intent,
                PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE
        );

        try {
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S && !am.canScheduleExactAlarms()) {
                am.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, cal.getTimeInMillis(), pi);
            } else if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M) {
                am.setExactAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, cal.getTimeInMillis(), pi);
            } else {
                am.setExact(AlarmManager.RTC_WAKEUP, cal.getTimeInMillis(), pi);
            }
        } catch (SecurityException e) {
            am.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, cal.getTimeInMillis(), pi);
        }
    }

    public static void cancelAll(Context context) {
        AlarmManager am = (AlarmManager) context.getSystemService(Context.ALARM_SERVICE);
        if (am == null) return;
        for (int i = 0; i < NAMES.length; i++) {
            Intent intent = new Intent(context, PrayerAlarmReceiver.class);
            PendingIntent pi = PendingIntent.getBroadcast(
                    context,
                    7000 + i,
                    intent,
                    PendingIntent.FLAG_NO_CREATE | PendingIntent.FLAG_IMMUTABLE
            );
            if (pi != null) {
                am.cancel(pi);
                pi.cancel();
            }
        }
    }

    public static String format12Hour(String hhmm) {
        if (hhmm == null || !hhmm.contains(":")) return hhmm == null ? "" : hhmm;
        try {
            String[] parts = hhmm.trim().split(":");
            int h24 = Integer.parseInt(parts[0]);
            int min = Integer.parseInt(parts[1].substring(0, 2));
            String ampm = h24 >= 12 ? "PM" : "AM";
            int h12 = h24 % 12 == 0 ? 12 : h24 % 12;
            return String.format(java.util.Locale.US, "%d:%02d %s", h12, min, ampm);
        } catch (Exception e) {
            return hhmm;
        }
    }
}
