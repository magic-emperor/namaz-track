package app.journeytoallah.namaz;

import android.content.Intent;
import android.os.Bundle;
import androidx.activity.EdgeToEdge;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        registerPlugin(JourneyNativePlugin.class);
        super.onCreate(savedInstanceState);
        EdgeToEdge.enable(this);
        JourneyNotificationHelper.ensureChannel(this);
        handleNotificationTabIntent(getIntent());
    }

    @Override
    protected void onNewIntent(Intent intent) {
        super.onNewIntent(intent);
        setIntent(intent);
        handleNotificationTabIntent(intent);
    }

    private void handleNotificationTabIntent(Intent intent) {
        if (intent == null || getBridge() == null) return;
        String tab = intent.getStringExtra("target_tab");
        if (tab == null || tab.isEmpty()) return;
        intent.removeExtra("target_tab");
        final String safeTab = tab.replaceAll("[^a-z]", "");
        getBridge().getWebView().postDelayed(() -> {
            if (getBridge() != null && getBridge().getWebView() != null) {
                getBridge().getWebView().evaluateJavascript(
                        "window.location.search='?tab=" + safeTab + "';",
                        null
                );
            }
        }, 250);
    }
}
