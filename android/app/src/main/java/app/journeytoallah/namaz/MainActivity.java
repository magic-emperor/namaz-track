package app.journeytoallah.namaz;

import android.content.Intent;
import android.graphics.Color;
import android.net.Uri;
import android.os.Bundle;
import android.view.View;
import androidx.activity.OnBackPressedCallback;
import androidx.core.graphics.Insets;
import androidx.core.view.ViewCompat;
import androidx.core.view.WindowCompat;
import androidx.core.view.WindowInsetsCompat;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        registerPlugin(JourneyNativePlugin.class);
        super.onCreate(savedInstanceState);

        // Enforce crisp white status-bar icons on Forest Night background and pad
        // the root content view below the status bar & display cutout on Android 15/16+
        // (where edge-to-edge is mandatory regardless of EdgeToEdge.enable()).
        View contentView = findViewById(android.R.id.content);
        if (contentView != null) {
            contentView.setBackgroundColor(Color.parseColor("#0F1612"));
            ViewCompat.setOnApplyWindowInsetsListener(contentView, (v, insets) -> {
                Insets topBars = insets.getInsets(
                        WindowInsetsCompat.Type.statusBars() | WindowInsetsCompat.Type.displayCutout()
                );
                v.setPadding(topBars.left, topBars.top, topBars.right, 0);
                // Consume only the top/cutout inset we just applied so WebView doesn't double-pad
                // while preserving navigationBars & ime insets for smooth WhatsApp keyboard layout.
                Insets navBars = insets.getInsets(WindowInsetsCompat.Type.navigationBars());
                return new WindowInsetsCompat.Builder(insets)
                        .setInsets(WindowInsetsCompat.Type.statusBars(), Insets.NONE)
                        .setInsets(WindowInsetsCompat.Type.displayCutout(), Insets.NONE)
                        .setInsets(WindowInsetsCompat.Type.navigationBars(), navBars)
                        .build();
            });
            ViewCompat.requestApplyInsets(contentView);
        }
        WindowCompat.getInsetsController(getWindow(), getWindow().getDecorView())
                .setAppearanceLightStatusBars(false);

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
        if (tab != null && !tab.isEmpty()) {
            intent.removeExtra("target_tab");
        } else if (Intent.ACTION_VIEW.equals(intent.getAction()) && intent.getData() != null) {
            Uri data = intent.getData();
            String qTab = data.getQueryParameter("tab");
            if (qTab != null && !qTab.isEmpty()) {
                tab = qTab;
            } else {
                return;
            }
        } else {
            return;
        }
        final String safeTab = tab.replaceAll("[^a-z]", "");
        if (safeTab.isEmpty()) return;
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
