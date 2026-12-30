package app.journeytoallah.namaz;

import android.content.Intent;
import android.os.Bundle;
import androidx.activity.OnBackPressedCallback;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        registerPlugin(JourneyNativePlugin.class);
        super.onCreate(savedInstanceState);
        // Do NOT enable EdgeToEdge so WebView sits cleanly below the status bar (zero clock overlap!)
        JourneyNotificationHelper.ensureChannel(this);
        handleNotificationTabIntent(getIntent());

        // Intercept Android hardware/gesture Back button so it steps back inside Journey instead of closing immediately!
        getOnBackPressedDispatcher().addCallback(this, new OnBackPressedCallback(true) {
            @Override
            public void handleOnBackPressed() {
                if (getBridge() != null && getBridge().getWebView() != null) {
                    if (getBridge().getWebView().canGoBack()) {
                        getBridge().getWebView().goBack();
                        return;
                    }
                }
                setEnabled(false);
                getOnBackPressedDispatcher().onBackPressed();
                setEnabled(true);
            }
        });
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
