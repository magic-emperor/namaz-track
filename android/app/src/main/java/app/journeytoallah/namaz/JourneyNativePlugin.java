package app.journeytoallah.namaz;

import android.Manifest;
import android.app.Activity;
import android.app.AlarmManager;
import android.app.KeyguardManager;
import android.content.Context;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.os.Build;
import androidx.activity.result.ActivityResult;
import androidx.core.app.ActivityCompat;
import androidx.core.content.ContextCompat;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.ActivityCallback;
import com.getcapacitor.annotation.CapacitorPlugin;

@CapacitorPlugin(name = "JourneyNative")
public class JourneyNativePlugin extends Plugin {

    @PluginMethod
    public void showCustomNotification(PluginCall call) {
        String title = call.getString("title", "My Journey to Allah");
        String body = call.getString("body", "Open Journey to view.");
        String tag = call.getString("tag", "journey-alert");
        String targetTab = call.getString("targetTab", "today");

        JourneyNotificationHelper.showStyled(getContext(), title, body, tag, targetTab);

        JSObject ret = new JSObject();
        ret.put("ok", true);
        call.resolve(ret);
    }

    @PluginMethod
    public void schedulePrayerAlarms(PluginCall call) {
        String fajr = call.getString("fajr", "05:15");
        String dhuhr = call.getString("dhuhr", "12:30");
        String asr = call.getString("asr", "16:00");
        String maghrib = call.getString("maghrib", "18:10");
        String isha = call.getString("isha", "19:30");
        boolean enabled = Boolean.TRUE.equals(call.getBoolean("enabled", true));

        PrayerAlarmScheduler.saveAndSchedule(
                getContext(), fajr, dhuhr, asr, maghrib, isha, enabled
        );

        JSObject ret = new JSObject();
        ret.put("ok", true);
        ret.put("scheduled", enabled ? 5 : 0);
        call.resolve(ret);
    }

    @PluginMethod
    public void setSoundPrefs(PluginCall call) {
        boolean enabled = Boolean.TRUE.equals(call.getBoolean("soundEnabled", true));
        String tone = call.getString("soundTone", "chime");
        JourneyNotificationHelper.saveSoundPrefs(getContext(), enabled, tone);
        JSObject ret = new JSObject();
        ret.put("ok", true);
        call.resolve(ret);
    }

    @PluginMethod
    public void cancelPrayerAlarms(PluginCall call) {
        PrayerAlarmScheduler.cancelAll(getContext());
        JSObject ret = new JSObject();
        ret.put("ok", true);
        call.resolve(ret);
    }

    @PluginMethod
    public void requestNativePermissions(PluginCall call) {
        boolean notifGranted = true;
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
            notifGranted = ContextCompat.checkSelfPermission(
                    getContext(),
                    Manifest.permission.POST_NOTIFICATIONS
            ) == PackageManager.PERMISSION_GRANTED;

            if (!notifGranted && getActivity() != null) {
                ActivityCompat.requestPermissions(
                        getActivity(),
                        new String[]{Manifest.permission.POST_NOTIFICATIONS},
                        4410
                );
            }
        }

        boolean exactAlarms = true;
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) {
            AlarmManager am = (AlarmManager) getContext().getSystemService(Context.ALARM_SERVICE);
            exactAlarms = am != null && am.canScheduleExactAlarms();
        }

        JourneyNotificationHelper.ensureChannel(getContext());

        JSObject ret = new JSObject();
        ret.put("notifications", notifGranted);
        ret.put("exactAlarms", exactAlarms);
        call.resolve(ret);
    }

    @PluginMethod
    public void authenticateDevice(PluginCall call) {
        String title = call.getString("title", "Unlock Journey");
        String subtitle = call.getString("subtitle", "Confirm your identity to continue");

        KeyguardManager km = (KeyguardManager) getContext().getSystemService(Context.KEYGUARD_SERVICE);
        if (km == null || !km.isDeviceSecure()) {
            JSObject ret = new JSObject();
            ret.put("ok", false);
            ret.put("reason", "no_device_lock");
            call.resolve(ret);
            return;
        }

        Intent intent = km.createConfirmDeviceCredentialIntent(title, subtitle);
        if (intent == null) {
            JSObject ret = new JSObject();
            ret.put("ok", false);
            call.resolve(ret);
            return;
        }

        startActivityForResult(call, intent, "onDeviceAuthResult");
    }

    @ActivityCallback
    private void onDeviceAuthResult(PluginCall call, ActivityResult result) {
        if (call == null) return;
        JSObject ret = new JSObject();
        ret.put("ok", result != null && result.getResultCode() == Activity.RESULT_OK);
        call.resolve(ret);
    }
}
