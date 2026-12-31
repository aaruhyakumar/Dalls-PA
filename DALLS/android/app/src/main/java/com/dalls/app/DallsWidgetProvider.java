package com.dalls.app;

import android.app.PendingIntent;
import android.appwidget.AppWidgetManager;
import android.appwidget.AppWidgetProvider;
import android.content.Context;
import android.content.Intent;
import android.widget.RemoteViews;

public class DallsWidgetProvider extends AppWidgetProvider {

    private static PendingIntent buildRouteIntent(Context context, String route, int requestCode) {
        Intent intent = new Intent(context, MainActivity.class);
        intent.setAction(Intent.ACTION_VIEW);
        intent.putExtra("dalls_route", route);
        intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_SINGLE_TOP | Intent.FLAG_ACTIVITY_CLEAR_TOP);
        return PendingIntent.getActivity(
            context,
            requestCode,
            intent,
            PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE
        );
    }

    @Override
    public void onUpdate(Context context, AppWidgetManager appWidgetManager, int[] appWidgetIds) {
        for (int appWidgetId : appWidgetIds) {
            RemoteViews views = new RemoteViews(context.getPackageName(), R.layout.dalls_widget);
            views.setOnClickPendingIntent(R.id.widget_root, buildRouteIntent(context, "today", 3000));
            views.setOnClickPendingIntent(R.id.widget_btn_voice, buildRouteIntent(context, "voice-capture", 3001));
            views.setOnClickPendingIntent(R.id.widget_btn_expense, buildRouteIntent(context, "expenses", 3002));
            views.setOnClickPendingIntent(R.id.widget_btn_focus, buildRouteIntent(context, "focus-session", 3003));
            appWidgetManager.updateAppWidget(appWidgetId, views);
        }
    }
}
