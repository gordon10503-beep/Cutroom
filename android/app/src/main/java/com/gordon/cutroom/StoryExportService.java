package com.gordon.cutroom;

import android.app.*;
import android.content.Intent;
import android.content.pm.ServiceInfo;
import android.net.Uri;
import android.os.*;
import android.util.Log;
import androidx.core.app.NotificationCompat;
import androidx.media3.common.MediaItem;
import androidx.media3.common.MimeTypes;
import androidx.media3.common.util.UnstableApi;
import androidx.media3.transformer.*;
import org.json.JSONArray;
import org.json.JSONObject;
import java.io.File;
import java.io.IOException;
import java.util.Locale;

@UnstableApi
public class StoryExportService extends Service {
    static final int PROGRESS = 1, DONE = 2, ERROR = 3;
    private static final int NOTIFICATION = 110;
    private static final String CHANNEL = "story-export";
    private final HandlerThread thread = new HandlerThread("Cutroom export");
    private final JSONArray files = new JSONArray();
    private Handler worker;
    private ResultReceiver events;
    private PowerManager.WakeLock wake;
    private Uri source;
    private JSONObject job;
    private JSONArray ranges;
    private File folder, temp;
    private Transformer transformer;
    private StoryIndex table;
    private StoryMuxer.Factory muxers;
    private int expectedFrames;
    private String name;
    private int index;
    private boolean finished;
    private final ProgressHolder progress = new ProgressHolder();

    @Override public IBinder onBind(Intent intent) { return null; }

    @Override public void onCreate() {
        super.onCreate();
        thread.start();
        worker = new Handler(thread.getLooper());
        if (Build.VERSION.SDK_INT >= 26) {
            getSystemService(NotificationManager.class).createNotificationChannel(
                new NotificationChannel(CHANNEL, "Story exports", NotificationManager.IMPORTANCE_LOW));
        }
    }

    private Notification notification(String label, int percent, boolean active) {
        PendingIntent open = PendingIntent.getActivity(this, 0, new Intent(this, MainActivity.class)
            .setFlags(Intent.FLAG_ACTIVITY_SINGLE_TOP), PendingIntent.FLAG_IMMUTABLE | PendingIntent.FLAG_UPDATE_CURRENT);
        NotificationCompat.Builder builder = new NotificationCompat.Builder(this, CHANNEL)
            .setSmallIcon(android.R.drawable.stat_sys_upload).setContentTitle("Cutroom · Story splitter")
            .setContentText(label).setOnlyAlertOnce(true).setContentIntent(open)
            .setOngoing(active).setAutoCancel(!active);
        if (active) builder.setProgress(100, Math.max(0, percent), percent < 0);
        return builder.build();
    }

    private static void send(ResultReceiver receiver, int code, String json) {
        Bundle data = new Bundle();
        data.putString("json", json);
        receiver.send(code, data);
    }

    @Override public int onStartCommand(Intent intent, int flags, int startId) {
        ResultReceiver receiver = intent.getParcelableExtra("events");
        if (events != null) {
            send(receiver, ERROR, "{\"message\":\"A story export is already running.\"}");
            return START_NOT_STICKY;
        }
        events = receiver;
        source = intent.getData();
        try {
            Notification initial = notification("Preparing clips", -1, true);
            if (Build.VERSION.SDK_INT >= 29) {
                startForeground(NOTIFICATION, initial, Build.VERSION.SDK_INT >= 35
                    ? ServiceInfo.FOREGROUND_SERVICE_TYPE_MEDIA_PROCESSING
                    : ServiceInfo.FOREGROUND_SERVICE_TYPE_DATA_SYNC);
            } else startForeground(NOTIFICATION, initial);
            wake = getSystemService(PowerManager.class).newWakeLock(PowerManager.PARTIAL_WAKE_LOCK, "Cutroom:Story");
            wake.acquire(60 * 60 * 1000L);
            worker.post(() -> begin(intent.getStringExtra("job")));
        } catch (RuntimeException error) {
            worker.post(() -> fallback(error));
        }
        return START_NOT_STICKY;
    }

    private void begin(String data) {
        try {
            job = new JSONObject(data);
            ranges = job.getJSONArray("ranges");
            if (!job.getString("stamp").matches("[0-9TZ-]+") || ranges.length() < 1 || ranges.length() > 1000)
                throw new IOException("Invalid export settings.");
            File root = getExternalFilesDir(null);
            if (root == null) throw new IOException("Storage is unavailable.");
            folder = new File(root, "Cutroom");
            if (!folder.isDirectory() && !folder.mkdirs()) throw new IOException("Cannot create the export folder.");
            if (job.optBoolean("mp4")) {
                try { table = new StoryIndex(this, source); }
                catch (Exception ignored) { /* Other containers use the normal decoder. */ }
            }
            next();
        } catch (Exception e) { fail(e); }
    }

    private void next() {
        if (index == ranges.length()) {
            finish(false, null);
            return;
        }
        try {
            JSONArray range = ranges.getJSONArray(index);
            long start = Math.round(range.getDouble(0) * 1_000_000);
            long end = Math.round(range.getDouble(1) * 1_000_000);
            if (start < 0 || end <= start) throw new IOException("Invalid clip duration.");
            JSONArray frames = job.optJSONArray("frames");
            if (table != null) {
                start = table.boundary(start);
                end = table.boundary(end);
            }
            expectedFrames = frames != null ? frames.getInt(index * 2 + 1) - frames.getInt(index * 2)
                : table == null ? -1 : table.frame(end) - table.frame(start);
            long decodeEnd = table == null ? end : table.decodeEnd(end);
            muxers = new StoryMuxer.Factory(end - start);
            name = job.getString("stamp") + String.format(Locale.ROOT, "-clip-%03d.mp4", index + 1);
            temp = new File(folder, name + ".partial");
            MediaItem item = new MediaItem.Builder().setUri(source)
                .setClippingConfiguration(new MediaItem.ClippingConfiguration.Builder()
                    .setStartPositionUs(start).setEndPositionUs(decodeEnd).build()).build();
            Transformer.Builder builder = new Transformer.Builder(this).setLooper(worker.getLooper())
                .setMuxerFactory(muxers)
                .setVideoMimeType(MimeTypes.VIDEO_H264).setAudioMimeType(MimeTypes.AUDIO_AAC)
                .experimentalSetTrimOptimizationEnabled(start > 0 && table != null && decodeEnd == end)
                .addListener(new Transformer.Listener() {
                    @Override public void onCompleted(Composition c, ExportResult result) { save(); }
                    @Override public void onError(Composition c, ExportResult result, ExportException error) {
                        fallback(error);
                    }
                });
            if (decodeEnd > end) {
                // Do not copy a GOP whose final frames need an excluded reference.
                builder.setEncoderFactory(new DefaultEncoderFactory.Builder(this)
                    .setRequestedVideoEncoderSettings(new VideoEncoderSettings.Builder().setMaxBFrames(0).build())
                    .build());
            }
            transformer = builder.build();
            transformer.start(item, temp.getAbsolutePath());
            poll.run();
        } catch (Exception e) { fallback(e); }
    }

    private final Runnable poll = new Runnable() {
        @Override public void run() {
            if (finished || transformer == null) return;
            int value = transformer.getProgress(progress) == Transformer.PROGRESS_STATE_AVAILABLE ? progress.progress : 0;
            String label = "Clip " + (index + 1) + " of " + ranges.length() + " · Background export";
            int percent = (index * 100 + value) / ranges.length();
            send(events, PROGRESS, "{\"label\":" + JSONObject.quote(label) + ",\"fraction\":" + percent / 100.0 + "}");
            notifyStatus(label, percent, true);
            worker.postDelayed(this, 500);
        }
    };

    private void notifyStatus(String text, int percent, boolean active) {
        try {
            NotificationManager manager = getSystemService(NotificationManager.class);
            manager.notify(active ? NOTIFICATION : NOTIFICATION + 1, notification(text, percent, active));
        } catch (RuntimeException ignored) { /* Notifications are optional. */ }
    }

    private void save() {
        if (finished) return;
        worker.removeCallbacks(poll);
        transformer = null;
        StoryMuxer output = muxers.last;
        if (temp.length() == 0 || output == null || output.frames <= 0 ||
            (job.optBoolean("audio") && !output.hasAudio) ||
            (expectedFrames >= 0 && output.frames != expectedFrames)) {
            fallback(new IOException("Native trim did not preserve the selected tracks or frames."));
            return;
        }
        try {
            File file = new File(folder, name);
            if (file.exists() || !temp.renameTo(file)) throw new IOException("Could not finish saving the clip.");
            temp = null;
            JSONObject saved = new JSONObject().put("name", name).put("path", "Cutroom/" + name);
            if (Build.VERSION.SDK_INT >= 29) {
                try {
                    DownloadsPlugin.publish(getContentResolver(), file);
                    saved.put("location", "Downloads/Cutroom");
                } catch (IOException | RuntimeException error) {
                    saved.put("warning", "Saved in Cutroom only. Use Saved exports to retry the download.");
                }
            }
            files.put(saved);
            index++;
            worker.post(this::next);
        } catch (Exception e) { fail(e); }
    }

    private void fallback(Exception error) {
        Log.w("Cutroom", "Native export unavailable for clip " + (index + 1), error);
        finish(true, null);
    }

    private void fail(Exception error) {
        finish(false, error.getMessage() + " Check Saved exports and available storage.");
    }

    private void finish(boolean fallback, String error) {
        if (finished) return;
        finished = true;
        cleanUp();
        stopForeground(true);
        String saved = files.length() == 1 ? "1 clip saved in Cutroom" : files.length() + " clips saved in Cutroom";
        if (!fallback) notifyStatus(error != null ? error : saved, 100, false);
        else if (!getSystemService(PowerManager.class).isInteractive() ||
                !isAppVisible()) notifyStatus("Open Cutroom to finish exporting", 0, false);
        if (error != null) send(events, ERROR, "{\"message\":" + JSONObject.quote(error) + "}");
        else send(events, DONE, "{\"files\":" + files + ",\"fallback\":" + fallback + "}");
        stopSelf();
    }

    private boolean isAppVisible() {
        ActivityManager.RunningAppProcessInfo info = new ActivityManager.RunningAppProcessInfo();
        ActivityManager.getMyMemoryState(info);
        return info.importance == ActivityManager.RunningAppProcessInfo.IMPORTANCE_FOREGROUND;
    }

    private void cleanUp() {
        worker.removeCallbacksAndMessages(null);
        if (transformer != null) {
            try { transformer.cancel(); } catch (RuntimeException ignored) {}
            transformer = null;
        }
        if (temp != null) temp.delete();
        if (wake != null && wake.isHeld()) wake.release();
    }

    @Override public void onTimeout(int startId, int type) {
        worker.post(() -> finish(false, "Android stopped the export. Check Saved exports."));
    }

    @Override public void onDestroy() {
        worker.post(() -> {
            finished = true;
            cleanUp();
            thread.quitSafely();
        });
        super.onDestroy();
    }
}
