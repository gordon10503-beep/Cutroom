package com.gordon.cutroom;

import android.Manifest;
import android.content.Intent;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.os.Handler;
import android.os.Looper;
import android.os.ResultReceiver;
import androidx.core.content.ContextCompat;
import com.getcapacitor.JSObject;
import com.getcapacitor.PermissionState;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import com.getcapacitor.annotation.Permission;
import com.getcapacitor.annotation.PermissionCallback;
import java.util.UUID;

@CapacitorPlugin(name = "CutroomStory", permissions = {
    @Permission(alias = "progress", strings = { Manifest.permission.POST_NOTIFICATIONS })
})
public class StoryPlugin extends Plugin {
    private Uri source;
    private String token;

    @PluginMethod
    public void claimVideo(PluginCall call) {
        MainActivity activity = (MainActivity) getActivity();
        Uri uri = activity.selectedVideo;
        activity.selectedVideo = null;
        JSObject result = new JSObject();
        if (uri != null && "content".equals(uri.getScheme())) {
            source = uri;
            token = UUID.randomUUID().toString();
            result.put("token", token);
        }
        call.resolve(result);
    }

    @PluginMethod
    public void exportClips(PluginCall call) {
        if (Build.VERSION.SDK_INT >= 33 && getPermissionState("progress") == PermissionState.PROMPT) {
            requestPermissionForAlias("progress", call, "startExport");
        } else {
            startExport(call);
        }
    }

    @PermissionCallback
    private void startExport(PluginCall call) {
        String id = call.getString("token");
        Uri uri = "sample".equals(id) ? Uri.parse("asset:///public/assets/alpine-session.mp4")
            : id != null && id.equals(token) ? source : null;
        if (uri == null) {
            call.reject("The video is no longer available.", "FALLBACK");
            return;
        }
        ResultReceiver events = new ResultReceiver(new Handler(Looper.getMainLooper())) {
            @Override protected void onReceiveResult(int code, Bundle data) {
                try {
                    JSObject result = new JSObject(data.getString("json"));
                    if (code == StoryExportService.PROGRESS) notifyListeners("progress", result);
                    else if (code == StoryExportService.ERROR) call.reject(result.getString("message"));
                    else call.resolve(result);
                } catch (Exception e) {
                    call.reject("Cannot read the export result. Check Saved exports.", e);
                }
            }
        };
        Intent intent = new Intent(getContext(), StoryExportService.class)
            .setData(uri).putExtra("events", events).putExtra("job", call.getData().toString());
        try {
            ContextCompat.startForegroundService(getContext(), intent);
        } catch (RuntimeException e) {
            call.reject("Background export unavailable.", "FALLBACK", e);
        }
    }
}
