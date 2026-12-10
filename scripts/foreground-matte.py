"""Create a synchronized grayscale foreground video from a normalized clip."""

import subprocess
import sys

import numpy as np
import onnxruntime as ort


def main():
    ffmpeg, source, model, output = sys.argv[1:]
    size = 192
    fps = 24
    inference_fps = 12
    options = ort.SessionOptions()
    options.intra_op_num_threads = 3
    options.inter_op_num_threads = 1
    session = ort.InferenceSession(model, options, providers=["CPUExecutionProvider"])
    input_name = session.get_inputs()[0].name
    output_name = session.get_outputs()[0].name
    base = [ffmpeg, "-hide_banner", "-loglevel", "error", "-nostdin", "-y", "-protocol_whitelist", "file,pipe"]
    decoder = subprocess.Popen(
        base + ["-threads", "2", "-i", source, "-an", "-vf", f"fps={inference_fps}:start_time=0,scale={size}:{size}", "-threads", "1",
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
        previous = None
        previous_image = None

        def write(matte):
            encoder.stdin.write(np.rint(matte * 255).astype(np.uint8).tobytes())

        while raw := decoder.stdout.read(frame_bytes):
            if len(raw) != frame_bytes:
                raise RuntimeError("The foreground decoder returned an incomplete frame.")
            image = np.frombuffer(raw, dtype=np.uint8).reshape(size, size, 3).astype(np.float32)
            tensor = np.ascontiguousarray((image / 127.5 - 1).transpose(2, 0, 1)[None])
            person = session.run([output_name], {input_name: tensor})[0][0, 1]
            matte = np.clip((person - 0.30) / 0.5, 0, 1)
            if previous is not None:
                difference = np.mean(np.abs(image - previous_image), axis=2)
                write(previous)
                if difference.mean() > 30:
                    write(previous)
                else:
                    # Stabilize still edges without trailing fast motion.
                    stability = np.clip(1 - difference / 17, 0, 1) * 0.40
                    matte += (previous - matte) * stability
                    write((previous + matte) * 0.5)
            previous, previous_image = matte, image
        if previous is not None:
            write(previous)
            write(previous)
        encoder.stdin.close()
        if decoder.wait() or encoder.wait() or previous is None:
            raise RuntimeError("Foreground video processing did not complete.")
    finally:
        for process in (decoder, encoder):
            if process is not None and process.poll() is None:
                process.kill()
                process.wait()


if __name__ == "__main__":
    main()
