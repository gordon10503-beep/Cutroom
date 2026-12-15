package com.gordon.cutroom;

import android.app.Activity;
import android.content.ContentResolver;
import android.content.ContentValues;
import android.content.Intent;
import android.net.Uri;
import android.os.Build;
import android.os.Environment;
import android.provider.MediaStore;
import androidx.activity.result.ActivityResult;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.ActivityCallback;
import com.getcapacitor.annotation.CapacitorPlugin;
import java.io.File;
import java.io.FileInputStream;
import java.io.IOException;
import java.io.OutputStream;

@CapacitorPlugin(name = "CutroomDownloads")
public class DownloadsPlugin extends Plugin {
    private File source(PluginCall call) throws IOException {
        File root = new File(getContext().getExternalFilesDir(null), "Cutroom").getCanonicalFile();
        File file = new File(root, call.getString("name", "")).getCanonicalFile();
        if (!root.equals(file.getParentFile()) || !file.isFile() || file.length() == 0)
            throw new IOException("This export is unavailable. Export the file again.");
        return file;
    }

    private static String type(File file) {
        if (file.getName().endsWith(".txt") || file.getName().endsWith(".srt")) return "text/plain";
        if (file.getName().endsWith(".wav")) return "audio/wav";
        if (file.getName().endsWith(".mp4")) return "video/mp4";
        if (file.getName().endsWith(".jpg")) return "image/jpeg";
        return "application/zip";
    }

    private static void copy(ContentResolver resolver, File file, Uri destination) throws IOException {
        try (FileInputStream input = new FileInputStream(file);
             OutputStream output = resolver.openOutputStream(destination, "w")) {
            if (output == null) throw new IOException("Cannot write to this location.");
            byte[] buffer = new byte[65536];
            int count;
            while ((count = input.read(buffer)) != -1) output.write(buffer, 0, count);
        }
    }

    @PluginMethod
    public void download(PluginCall call) {
        ContentResolver resolver = getContext().getContentResolver();
        try {
            File file = source(call);
            if (Build.VERSION.SDK_INT < 29 && call.getBoolean("batch", false)) {
                call.resolve();
                return;
            }
            if (Build.VERSION.SDK_INT < 29 || call.getBoolean("choose", false)) {
                Intent intent = new Intent(Intent.ACTION_CREATE_DOCUMENT).setType(type(file))
                    .addCategory(Intent.CATEGORY_OPENABLE).putExtra(Intent.EXTRA_TITLE, file.getName());
                startActivityForResult(call, intent, "saveAs");
                return;
            }
            publish(resolver, file);
            JSObject result = new JSObject();
            result.put("location", "Downloads/Cutroom");
            call.resolve(result);
        } catch (Exception error) {
            call.reject("Download failed. Try Save as or check free space.", error);
        }
    }

    static void publish(ContentResolver resolver, File file) throws IOException {
        Uri destination = null;
        try {
            ContentValues values = new ContentValues();
            values.put(MediaStore.MediaColumns.DISPLAY_NAME, file.getName());
            values.put(MediaStore.MediaColumns.MIME_TYPE, type(file));
            values.put(MediaStore.MediaColumns.RELATIVE_PATH, Environment.DIRECTORY_DOWNLOADS + "/Cutroom");
            values.put(MediaStore.MediaColumns.IS_PENDING, 1);
            destination = resolver.insert(MediaStore.Downloads.EXTERNAL_CONTENT_URI, values);
            if (destination == null) throw new IOException("Downloads is unavailable.");
            copy(resolver, file, destination);
            values.clear();
            values.put(MediaStore.MediaColumns.IS_PENDING, 0);
            if (resolver.update(destination, values, null, null) != 1)
                throw new IOException("Could not finish the download.");
        } catch (IOException | RuntimeException error) {
            if (destination != null) {
                try { resolver.delete(destination, null, null); } catch (RuntimeException ignored) {}
            }
            throw error;
        }
    }

    @ActivityCallback
    private void saveAs(PluginCall call, ActivityResult result) {
        if (call == null) return;
        if (result.getResultCode() != Activity.RESULT_OK || result.getData() == null) {
            call.resolve();
            return;
        }
        getBridge().execute(() -> {
            try {
                copy(getContext().getContentResolver(), source(call), result.getData().getData());
                JSObject saved = new JSObject();
                saved.put("location", "your selected folder");
                call.resolve(saved);
            } catch (Exception error) {
                call.reject("Could not save this copy. Choose another location.", error);
            }
        });
    }

    @PluginMethod
    public void open(PluginCall call) {
        try {
            getActivity().startActivity(new Intent(android.app.DownloadManager.ACTION_VIEW_DOWNLOADS));
            call.resolve();
        } catch (RuntimeException error) {
            call.reject("Open Files and select Downloads/Cutroom.", error);
        }
    }
}

