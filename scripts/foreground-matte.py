"""Create a synchronized grayscale foreground video from a normalized clip."""

import subprocess
import sys

import numpy as np
import onnxruntime as ort


def main():
    ffmpeg, source, model, output = sys.argv[1:]
    size = 192
    fps = 24
    options = ort.SessionOptions()
    options.intra_op_num_threads = 3
    options.inter_op_num_threads = 1
    session = ort.InferenceSession(model, options, providers=["CPUExecutionProvider"])
    input_name = session.get_inputs()[0].name
    output_name = session.get_outputs()[0].name
    base = [ffmpeg, "-hide_banner", "-loglevel", "error", "-nostdin", "-y", "-protocol_whitelist", "file,pipe"]
    decoder = subprocess.Popen(
        base + ["-i", source, "-an", "-vf", f"fps={fps}:start_time=0,scale={size}:{size}", "-threads", "1",
                "-pix_fmt", "rgb24", "-f", "rawvideo", "pipe:1"],
        stdout=subprocess.PIPE,
    )
    encoder = None
    try:
        encoder = subprocess.Popen(
            base + ["-f", "rawvideo", "-pix_fmt", "gray", "-s", f"{size}x{size}", "-r", str(fps), "-i", "pipe:0",
                    "-c:v", "libx264", "-threads", "2", "-preset", "veryfast", "-crf", "17", "-pix_fmt", "yuv420p",
                    "-movflags", "+faststart", output],
            stdin=subprocess.PIPE,
        )
        frame_bytes = size * size * 3
        frames = 0
        while raw := decoder.stdout.read(frame_bytes):
            if len(raw) != frame_bytes:
                raise RuntimeError("The foreground decoder returned an incomplete frame.")
            image = np.frombuffer(raw, dtype=np.uint8).reshape(size, size, 3).astype(np.float32)
            tensor = (image / 127.5 - 1).transpose(2, 0, 1)[None]
            person = session.run([output_name], {input_name: tensor})[0][0, 1]
            matte = np.rint(np.clip((person - 0.30) / 0.5, 0, 1) * 255).astype(np.uint8)
            encoder.stdin.write(matte.tobytes())
            frames += 1
        encoder.stdin.close()
        if decoder.wait() or encoder.wait() or not frames:
            raise RuntimeError("Foreground video processing did not complete.")
    finally:
        for process in (decoder, encoder):
            if process is not None and process.poll() is None:
                process.kill()
                process.wait()


if __name__ == "__main__":
    main()
