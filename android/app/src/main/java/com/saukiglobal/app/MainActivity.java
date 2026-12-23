package com.saukiglobal.app;

import android.graphics.Color;
import android.os.Bundle;
import android.view.View;
import androidx.activity.EdgeToEdge;
import androidx.activity.SystemBarStyle;
import androidx.core.graphics.Insets;
import androidx.core.view.ViewCompat;
import androidx.core.view.WindowInsetsCompat;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {
    @Override
    public void onCreate(Bundle savedInstanceState) {
        int barColor = Color.parseColor("#020d08");
        EdgeToEdge.enable(
            this,
            SystemBarStyle.dark(barColor),
            SystemBarStyle.dark(barColor)
        );
        super.onCreate(savedInstanceState);

        getWindow().getDecorView().setBackgroundColor(barColor);
        View content = findViewById(android.R.id.content);
        if (content != null) {
            content.setBackgroundColor(barColor);
            ViewCompat.setOnApplyWindowInsetsListener(content, (view, windowInsets) -> {
                Insets insets = windowInsets.getInsets(WindowInsetsCompat.Type.systemBars());
                view.setPadding(insets.left, insets.top, insets.right, insets.bottom);
                return windowInsets;
            });
            ViewCompat.requestApplyInsets(content);
        }
    }
}
