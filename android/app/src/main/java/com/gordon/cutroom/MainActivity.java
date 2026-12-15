package com.gordon.cutroom;

import android.os.Bundle;
import android.net.Uri;
import android.webkit.ValueCallback;
import android.webkit.WebView;
import com.getcapacitor.BridgeActivity;
import com.getcapacitor.BridgeWebChromeClient;

public class MainActivity extends BridgeActivity {
    volatile Uri selectedVideo;

    @Override
    public void onCreate(Bundle state) {
        registerPlugin(DownloadsPlugin.class);
        registerPlugin(StoryPlugin.class);
        super.onCreate(state);
        if (bridge == null) return;
        // Retain the picker's content URI so native exports can read the original
        // file directly. The WebView still gets the same File for playback.
        bridge.getWebView().setWebChromeClient(new BridgeWebChromeClient(bridge) {
            @Override
            public boolean onShowFileChooser(WebView view, ValueCallback<Uri[]> callback, FileChooserParams params) {
                boolean video = java.util.Arrays.asList(params.getAcceptTypes()).contains("video/*");
                return super.onShowFileChooser(view, uris -> {
                    if (video) selectedVideo = uris != null && uris.length == 1 ? uris[0] : null;
                    callback.onReceiveValue(uris);
                }, params);
            }
        });
    }
}
