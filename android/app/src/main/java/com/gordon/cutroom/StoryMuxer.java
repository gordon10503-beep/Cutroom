package com.gordon.cutroom;

import androidx.media3.common.*;
import androidx.media3.common.util.UnstableApi;
import androidx.media3.muxer.*;
import androidx.media3.transformer.InAppMp4Muxer;
import com.google.common.collect.ImmutableList;
import java.nio.ByteBuffer;

@UnstableApi
final class StoryMuxer implements Muxer {
    static final class Factory implements Muxer.Factory {
        private final InAppMp4Muxer.Factory delegate = new InAppMp4Muxer.Factory();
        private final long duration;
        StoryMuxer last;

        Factory(long duration) { this.duration = duration; }
        @Override public Muxer create(String path) throws MuxerException {
            last = new StoryMuxer(delegate.create(path), duration);
            return last;
        }
        @Override public ImmutableList<String> getSupportedSampleMimeTypes(int type) {
            return delegate.getSupportedSampleMimeTypes(type);
        }
    }

    private final Muxer muxer;
    private final long duration;
    private int video = -1, audio = -1;
    private long lastAudioPts;
    int frames;
    boolean hasAudio;

    private StoryMuxer(Muxer muxer, long duration) {
        this.muxer = muxer;
        this.duration = duration;
    }

    @Override public int addTrack(Format format) throws MuxerException {
        int id = muxer.addTrack(format);
        if (MimeTypes.isVideo(format.sampleMimeType)) video = id;
        if (MimeTypes.isAudio(format.sampleMimeType)) audio = id;
        return id;
    }

    @Override public void addMetadataEntry(Metadata.Entry entry) {
        muxer.addMetadataEntry(entry);
    }

    @Override public void writeSampleData(int id, ByteBuffer bytes, BufferInfo info) throws MuxerException {
        if (info.presentationTimeUs >= duration || info.size == 0) return;
        // Media3 1.8 rounds each interval to 48 kHz audio / 90 kHz video ticks.
        // Quantize absolute PTS first so rounding doesn't accumulate across a
        // 60 s story (especially when copying 44.1 kHz AAC).
        long rate = id == audio ? 48000L : 90000L;
        long ticks = Math.round(info.presentationTimeUs * rate / 1_000_000.0);
        long pts = Math.round(ticks * 1_000_000.0 / rate);
        info = new BufferInfo(pts, info.size, info.flags);
        if (id == video) frames++;
        if (id == audio) {
            hasAudio = true;
            lastAudioPts = pts;
        }
        muxer.writeSampleData(id, bytes, info);
    }

    @Override public void close() throws MuxerException {
        // Signal the exact end instead of extending the final AAC packet
        // or guessing the duration of the last (possibly reordered) frame.
        try {
            BufferInfo end = new BufferInfo(duration, 0, C.BUFFER_FLAG_END_OF_STREAM);
            ByteBuffer empty = ByteBuffer.allocateDirect(0);
            if (frames > 0) muxer.writeSampleData(video, empty, end);
            if (hasAudio) {
                // The MP4 edit list rounds a delayed audio start to 100 µs.
                // Leave two ticks for that rounding at the story length cap.
                long audioEnd = Math.min(duration, Math.max(lastAudioPts + 21, duration - 200));
                muxer.writeSampleData(audio, empty, new BufferInfo(audioEnd, 0, C.BUFFER_FLAG_END_OF_STREAM));
            }
        } finally {
            muxer.close();
        }
    }
}
