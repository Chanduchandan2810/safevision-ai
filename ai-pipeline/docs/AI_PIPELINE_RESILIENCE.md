# AI Pipeline Resilience and Camera Reconnection

## The Reconnect Strategy

The SafeVision AI Pipeline relies on OpenCV's `VideoCapture` with the FFmpeg backend for streaming RTSP from MediaMTX.

When an RTSP network stream drops, OpenCV's `read()` starts returning empty frames (`ret=False`). However, the `VideoCapture` object's `isOpened()` state remains `True` indefinitely. If left unchecked, the AI pipeline frame reader thread will starve, looping infinitely without ever attempting a reconnect.

To solve this, the pipeline employs a **Sustained Failure Threshold** strategy:
1. The frame reading thread (`_reader` in `stream.py`) tracks consecutive failed reads.
2. If `read()` succeeds, the counter resets.
3. If the failure counter exceeds `STREAM_RECONNECT_FAILURE_THRESHOLD`, the stream is considered dead.
4. The pipeline explicitly calls `release()` on the broken `VideoCapture` object.
5. The pipeline attempts to initialize a fresh `VideoCapture` connection.

This ensures:
* No threads die or restart.
* The CameraManager, Tracker, and Identity engine states are preserved.
* Only the broken TCP socket is recycled.

## Configurable Parameters

These parameters can be configured to tune the resilience behavior:

### `STREAM_RECONNECT_FAILURE_THRESHOLD`
* **Location:** `config.py`
* **Purpose:** The number of consecutive failed reads required before a camera is considered completely disconnected.
* **Default:** `100` (roughly ~1 second of failure at 10ms poll intervals)

### `OPENCV_FFMPEG_CAPTURE_OPTIONS`
* **Location:** `stream.py` (Environment variable)
* **Value:** `"rtsp_transport;tcp|stimeout;5000000"`
* **Purpose:** Ensures that `VideoCapture` network operations cannot block indefinitely. `stimeout` specifies a strict 5-second socket timeout (in microseconds). If the RTSP server hangs during connection or transmission, FFmpeg will forcibly terminate the socket, allowing the AI pipeline to cycle and attempt another reconnect.

## Expected Log Messages

Reconnect events are logged via the `pipeline` logger.

**Warning during minor packet loss or short drops:**
`[WARNING] [cam_xxx] Read failed (30 consecutive)`

**When the threshold is breached:**
`[ERROR] [cam_xxx] Stream considered dead after 100 failures`
`[INFO] [cam_xxx] Releasing VideoCapture`
`[INFO] [cam_xxx] Attempting reconnect...`

**Upon successful reconnect:**
`[INFO] [cam_xxx] Reconnected successfully`

**If MediaMTX/Camera is still down:**
`[ERROR] [cam_xxx] Reconnect failed, retrying in 2 seconds...`

