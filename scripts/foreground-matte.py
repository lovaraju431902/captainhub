"""Create a synchronized grayscale foreground video from a normalized clip."""

import subprocess
import sys

import numpy as np
import onnxruntime as ort


def main():
    ffmpeg, source, model, output = sys.argv[1:]
    size = 320
    fps = 12
    options = ort.SessionOptions()
    options.intra_op_num_threads = 3
    options.inter_op_num_threads = 1
    session = ort.InferenceSession(model, options, providers=["CPUExecutionProvider"])
    input_name = session.get_inputs()[0].name
    output_name = session.get_outputs()[0].name
    mean = np.array([0.485, 0.456, 0.406], dtype=np.float32)
    deviation = np.array([0.229, 0.224, 0.225], dtype=np.float32)
    base = [ffmpeg, "-hide_banner", "-loglevel", "error", "-nostdin", "-y", "-protocol_whitelist", "file,pipe"]
    decoder = subprocess.Popen(
        base + ["-i", source, "-an", "-vf", f"fps={fps},scale={size}:{size}", "-threads", "1",
                "-pix_fmt", "rgb24", "-f", "rawvideo", "pipe:1"],
        stdout=subprocess.PIPE,
    )
    encoder = None
    try:
        encoder = subprocess.Popen(
            base + ["-f", "rawvideo", "-pix_fmt", "gray", "-s", f"{size}x{size}", "-r", str(fps), "-i", "pipe:0",
                    "-vf", "tpad=stop_duration=0.2:stop_mode=clone,minterpolate=fps=24:mi_mode=blend",
                    "-c:v", "libx264", "-threads", "2", "-preset", "veryfast", "-crf", "17", "-pix_fmt", "yuv420p",
                    "-movflags", "+faststart", output],
            stdin=subprocess.PIPE,
        )
        previous_image = previous_mask = None
        frame_bytes = size * size * 3
        while raw := decoder.stdout.read(frame_bytes):
            if len(raw) != frame_bytes:
                raise RuntimeError("The foreground decoder returned an incomplete frame.")
            image = np.frombuffer(raw, dtype=np.uint8).reshape(size, size, 3).astype(np.float32)
            tensor = ((image / max(float(image.max()), 1.0) - mean) / deviation).transpose(2, 0, 1)[None]
            mask = session.run([output_name], {input_name: tensor})[0].squeeze()
            mask = (mask - mask.min()) / max(float(mask.max() - mask.min()), 1e-6)
            if previous_image is not None and np.mean(np.abs(image - previous_image)) < 28:
                mask = mask * 0.82 + previous_mask * 0.18
            previous_image, previous_mask = image, mask
            matte = np.rint(np.clip((mask - 0.22) / 0.57, 0, 1) * 255).astype(np.uint8)
            encoder.stdin.write(matte.tobytes())
        encoder.stdin.close()
        if decoder.wait() or encoder.wait() or previous_mask is None:
            raise RuntimeError("Foreground video processing did not complete.")
    finally:
        for process in (decoder, encoder):
            if process is not None and process.poll() is None:
                process.kill()
                process.wait()


if __name__ == "__main__":
    main()
