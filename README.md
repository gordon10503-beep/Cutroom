# Cutroom

Cutroom is a local media editor for preparing Instagram stories, profile grids, and song covers. Windows runs the editor in your browser. The Android and iOS projects package it in a WebView with an offline media engine.

## Editing on a phone

Tap the sun or moon in the top bar to switch between day and night. Cutroom starts in night mode and remembers the last selection in local storage for that browser address or app.

The preview stays on screen as you change panels. Rotate the phone to put the preview beside the controls. Scroll inside the active panel for longer lists. Export stays at the bottom, and completed files appear in the results panel.

| Tool | Panels |
| --- | --- |
| Story splitter | Open **Cuts** to select a split mode. Open **Clips** to review the sequence. |
| Audio editor | Change pitch and tempo in **Sound**. Open **Split** for optional cuts. |
| Photo grid | Set rows, columns, and aspect ratio in **Layout**. Use **Framing** for zoom and reset. Check **Order** before posting. |
| GIF looper | Import a GIF at the top and add a soundtrack in **Sound**. Check the adjusted duration in **Output**. |

For video and audio, drag the time ruler to seek and tap **1×** to reveal timeline zoom. Use **Captions** and **Notes** to mark times without changing any cuts. The stacked layers button in the installed mobile app opens saved exports.

## Preview the mobile app on a laptop

On a fresh checkout, install Node.js 22 or newer and run `npm ci` once. Double-click **Preview Mobile.cmd** on Windows. You can also run `node scripts/preview.mjs --no-open` and open [the local preview](http://127.0.0.1:8790/). Keep the terminal running. Press Ctrl+C in the terminal to stop it.

Choose a phone or tablet size, rotate it, and import files from your laptop. **Export** renders with the mobile media engine. Expand an output to inspect it in the browser or choose **Save a copy**. This preview keeps results in memory and does not download them automatically.

**Live reload** rebuilds the mobile editor when its source changes. Turn it off to keep an editing session open while changing code. Reloading clears the imported files, edits, and preview results. Native Android Downloads, sharing, system file pickers, and device-specific performance still need a device or emulator.

## Run on Windows

1. Install Python 3 and make the `python` command available in PowerShell.
2. Install Pillow with `python -m pip install Pillow`.
3. Install FFmpeg and FFprobe and put both executables on your PATH. Choose an FFmpeg build that includes the `libx264` encoder and the `rubberband` audio filter.
4. Double-click **Open Cutroom.cmd**, or run `python server.py` from the project directory. Keep the terminal open while editing.

To check your media tools, run these commands in PowerShell.

```powershell
ffprobe -version
ffmpeg -hide_banner -encoders | Select-String libx264
ffmpeg -hide_banner -filters | Select-String rubberband
```

The launcher chooses a free local port and opens your default browser. For a specific port, run `python server.py --port 8765`. Windows exports are saved in `Downloads/Cutroom` under your user profile. Select **Open export folder** when rendering finishes to open the export in Explorer. Imports use a temporary workspace, and refreshing the page resets editor controls.

## Split video or audio

Automatic split markers update as you change the duration or clip count. Fixed duration keeps a shorter last clip. Equal parts distributes the whole source across the chosen number of clips.

Choose **Story splitter** for numbered MP4 files or open **Audio editor** for 24-bit PCM WAV files. Audio starts in **No cut** and exports one WAV. On mobile, a split export saves individual numbered clips and offers **Share all**. Windows exports a ZIP of numbered clips with your pitch and tempo settings. Place cuts on the source timeline. For example, the first 60 seconds of the source becomes about 30 seconds at 2× tempo.

| Mode | How to use it |
| --- | --- |
| Fixed duration | Enter a clip length in seconds. A 134-second source with a 60-second interval produces clips of 60, 60, and 14 seconds. |
| Equal parts | Enter a clip count to divide the full duration evenly. |
| Custom cuts | Scrub the player or type a position, then select **Set A**. You can also drag directly on a clip in the sequence and release to mark the next endpoint, or right-click at the desired position. |

With **Custom cuts**, tap **Set A** at the beginning of a section and **Set B** at its end. The same button returns to **Set A** for the next clip. Selecting 0–10 seconds and 15–25 seconds exports two ten-second clips and skips the gap. Finish or undo a pending start before exporting.

Video frame numbers start at 1. A is the first included frame. B is the first excluded frame. Set B at the end of playback to include the last frame. The **Cut time** readout shows its source timestamp down to milliseconds. After frame indexing, the frame-rate readout shows FPS and labels variable-rate footage with its average. Custom video cuts use the source frame timestamps, including for variable-frame-rate footage. Audio accepts positions in seconds to three decimal places and exports at the source sample rate.

The A–B button appears only in **Custom cuts**, for both video and audio. Drag the playbar and tap **Set A** under the player. Step one video frame or 0.1 seconds of audio at a time. **Replay 2 s** plays the lead-in to the cut. Tap a cut label, adjust the position, then tap **Move A** or **Move B**. Use × to remove a pair. Tap a clip to seek or drag to mark the next endpoint. The arrows, **Ctrl+Z**, and **Ctrl+Y** undo and redo custom cut edits.

You can also leave the video or song playing and tap the same button for each A and B. The editor queues video taps while it reads the source frames. Pinch the time ruler or scroll over it to zoom from 1× to 64×. Slide two fingers together or Shift-drag to pan. Use **+** and **−** to zoom around the playhead, drag the ruler to scrub, and press **Fit** to see the whole recording. Reset beside split mode clears manual cuts and restores the default mode. Pitch, tempo, clip length, and clip count have separate resets.

## Mark captions and notes

In **Captions → Lyrics**, paste the song or choose **Import TXT** to open a UTF-8 text file. Choose **Use lyrics**. Each nonblank line becomes one caption. Lines fill existing caption times in order, and the button shows the next line to time. Start playback and tap **Next caption** when each line begins. You can also mark the times first and import lyrics afterward.

**Clear** removes the caption timestamps and keeps linked lyrics for another take. To unlink the lyrics, empty the text box and choose **Unlink lyrics**. The SRT contains only timed captions.

Choose **Captions** or **Notes** below the ruler. Tap **Next caption** or **Mark note** during playback, then fill in the text. Select a timestamp to jump back to it. Each caption ends at the next marker or the end of the source. Export captions as a separate SRT file and notes as timestamped text. Both use source time, before any tempo change. Save these before replacing the source or reloading.

## Prepare a profile grid

Import a photo, choose rows and columns, and select portrait (3:4) or square tiles. Drag the photo behind the grid and adjust zoom to frame it. Export the JPEG tiles and post them in ascending filename order. Tile 001 goes at the bottom right.

Enable **Keep original ratio** to fit the entire photo. Editing either dimension automatically calculates the other, rounded to a whole number between 1 and 10 for the chosen tile shape. Any unused space appears as black borders in both the preview and export. **Reset framing** restores the crop. **Reset grid** restores the 3 × 3 portrait layout.

## Make a song-cover video

Open **GIF looper**, import a GIF and a soundtrack, and set pitch and tempo. The GIF repeats until the adjusted soundtrack ends. Export an H.264 MP4 with AAC audio.

Use **Audio editor** to export the adjusted soundtrack by itself as a 24-bit WAV. Pitch is measured in semitones, so +12 raises the key by an octave. Tempo is a multiplier, so 0.8 plays at 80% speed. Use the slider or type a positive value. Press Play to audition the soundtrack. Pitch and tempo update during playback. The − and + buttons step by one semitone. Live pitch preview uses a low-latency effect, so its sound can differ from the final render.

## Packaged apps

**Windows x64.** Extract the entire portable ZIP, then open `Cutroom.exe`. Keep the small Cutroom window open while editing. The distribution includes Python, Pillow, FFmpeg and FFprobe. To rebuild on Windows with those tools installed, install PyInstaller with `python -m pip install pyinstaller` and run `.\scripts\build-windows.ps1` from PowerShell. The app folder is written to `dist/Cutroom`.

**Android.** Install the debug APK on your phone for personal testing. The app works independently of the PC. On Android 10 and newer, exports automatically appear under **Files → Downloads → Cutroom**. Tap **Open Downloads** to browse downloads or **Save as…** to choose another location. Older Android versions use the system file picker for single files and **Saved exports** for batches. The **Saved exports** button opens your in-app history. Tap **Download** on any previous export to save a public copy, or **Share** to send it directly. If the download fails, use **Save as…** on the completed export. To rebuild, install Node.js 22+, JDK 21, and Android SDK Platform 35. Run the following commands from the repository root, then find the APK at `android/app/build/outputs/apk/debug/app-debug.apk`.

```powershell
npm ci
npm run build:mobile
npx cap sync android
.\android\gradlew.bat -p android assembleDebug
```

**iOS.** On a Mac with Xcode and CocoaPods installed, run `npm ci`, `npm run build:mobile`, `npx cap sync ios`, and `npx cap open ios`. Select your development team and iPhone in Xcode, then run the App target. The repository includes the iOS project. Building and signing an iPhone installation requires the Mac toolchain.

## Processing and performance

Windows uses native FFmpeg, FFprobe and Pillow. Mono and stereo 24-bit PCM audio splits copy samples in chunks. Grid exports resize each tile directly from the source crop to keep peak memory use down.

**Android Story splitter.** Start the export in Cutroom. Once **Background export** appears, you can switch apps or lock the screen. Allow notifications to follow progress and tap the notification to return. Completed clips appear in **Saved exports** and, on Android 10 and newer, **Downloads → Cutroom**. Force-stopping the app or restarting the phone interrupts the current job. Check **Saved exports** for completed clips.

Cutroom reads the selected video directly and uses [Android Media3 Transformer](https://developer.android.com/media/media3/transformer/transformations) to copy compatible compressed tracks. A cut between keyframes may require rendering the opening section or the whole clip. Cutroom keeps the requested positions. If the native export fails or its frame count differs, the local FFmpeg worker resumes with the first unfinished clip. When **Keep app open** appears, return to Cutroom and keep it visible until saving finishes.

The laptop mobile preview, iOS project and other mobile tools use foreground processing. The mobile apps bundle FFmpeg WebAssembly locally. The editor starts a worker when it needs to inspect or process media, mounts source files for reading, and releases the worker after the job. Photo grids use one tile-sized canvas.

Mobile pitch and tempo changes use sample-rate conversion and FFmpeg tempo filters. Windows uses Rubber Band. Preview support for imported media depends on the codecs supported by the device WebView.

Story splitter opens with a 2:14 demo at 24 fps. An original 120 BPM instrumental plays over an [alpine landscape photograph from Unsplash](https://images.unsplash.com/photo-1470770841072-f978cf4d019e). The four beat markers advance every half second. Audio editor opens with the same soundtrack. The two tools keep independent cuts and captions.
