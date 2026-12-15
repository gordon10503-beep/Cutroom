package com.gordon.cutroom;

import android.content.Context;
import android.net.Uri;
import androidx.media3.common.C;
import androidx.media3.common.util.UnstableApi;
import androidx.media3.datasource.*;
import androidx.media3.extractor.*;
import androidx.media3.extractor.mp4.Mp4Extractor;
import java.io.IOException;
import java.util.Arrays;

@UnstableApi
final class StoryIndex implements ExtractorOutput {
    private int video = -1;
    private boolean ready;
    private long[] times;
    private long[] decodeMax;

    @Override public TrackOutput track(int id, int type) {
        if (type == C.TRACK_TYPE_VIDEO && video == -1) video = id;
        return new DiscardingTrackOutput();
    }
    @Override public void endTracks() {}
    @Override public void seekMap(SeekMap map) { ready = true; }

    // Read the MP4 sample table once per batch, without decoding any pictures.
    StoryIndex(Context context, Uri uri) throws IOException {
        Mp4Extractor mp4 = new Mp4Extractor();
        DefaultDataSource data = new DefaultDataSource(context, false);
        try {
            mp4.init(this);
            PositionHolder pos = new PositionHolder();
            while (!ready) {
                long size = data.open(new DataSpec.Builder().setUri(uri).setPosition(pos.position).build());
                long end = size == C.LENGTH_UNSET ? size : pos.position + size;
                DefaultExtractorInput input = new DefaultExtractorInput(data, pos.position, end);
                int status = Extractor.RESULT_CONTINUE;
                while (!ready && status == Extractor.RESULT_CONTINUE) status = mp4.read(input, pos);
                if (!ready && status != Extractor.RESULT_SEEK) throw new IOException("No sample table");
                data.close();
            }
            if (video < 0) throw new IOException("No video");
            long[] samples = mp4.getSampleTimestampsUs(video);
            if (samples.length == 0) throw new IOException("Empty video");
            times = samples.clone();
            Arrays.sort(times);
            decodeMax = new long[times.length];
            long max = -1;
            for (long pts : samples) {
                max = Math.max(max, pts);
                decodeMax[Arrays.binarySearch(times, pts)] = max;
            }
            for (int i = 1; i < times.length; i++)
                decodeMax[i] = Math.max(decodeMax[i - 1], decodeMax[i]);
        } finally {
            DataSourceUtil.closeQuietly(data);
            mp4.release();
        }
    }

    int frame(long us) {
        int i = Arrays.binarySearch(times, us);
        return i < 0 ? -i - 1 : i;
    }

    // FFprobe rounds microseconds while Media3 truncates them.
    long boundary(long us) {
        int i = frame(us - 1);
        return i < times.length && Math.abs(times[i] - us) <= 1 ? times[i] : us;
    }

    // A B-frame can refer to a picture after the requested end. In this
    // case decode through its reference picture and trim before muxing.
    long decodeEnd(long end) {
        int i = frame(end);
        return i == 0 ? end : Math.max(end, decodeMax[i - 1] + 1);
    }
}
