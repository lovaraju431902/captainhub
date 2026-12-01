"""Produce timed Telugu words with the configured IndicConformer CTC model."""

import json
import sys
import wave
from pathlib import Path

import numpy as np
import sherpa_onnx


def main():
    audio_path, output, model, tokens = sys.argv[1:]
    recognizer = sherpa_onnx.OfflineRecognizer.from_nemo_ctc(
        model=model, tokens=tokens, num_threads=4, sample_rate=16000
    )
    words = []
    with wave.open(audio_path, "rb") as audio:
        sample_rate = audio.getframerate()
        duration = round(audio.getnframes() * 1000 / sample_rate)
        chunk_samples = sample_rate * 25
        for offset in range(0, audio.getnframes(), chunk_samples):
            raw = audio.readframes(chunk_samples)
            samples = np.frombuffer(raw, dtype="<i2").astype(np.float32) / 32768
            stream = recognizer.create_stream()
            stream.accept_waveform(sample_rate, samples)
            recognizer.decode_stream(stream)
            result = stream.result
            chunk_words = []
            for piece, timestamp in zip(result.tokens, result.timestamps, strict=True):
                if piece in {"<unk>", "<blank>", "</s>", "<s>"}:
                    continue
                start = round((offset / sample_rate + timestamp) * 1000)
                if start >= duration:
                    continue
                if piece.startswith(("▁", " ")) or not chunk_words:
                    text = piece.lstrip("▁ ").strip()
                    if text:
                        chunk_words.append({"text": text, "startMs": start, "endMs": start + 100})
                else:
                    chunk_words[-1]["text"] += piece
                    chunk_words[-1]["endMs"] = start + 100
            words.extend(chunk_words)
        for index, word in enumerate(words):
            following = words[index + 1]["startMs"] if index + 1 < len(words) else duration
            word["endMs"] = min(word["endMs"], max(word["startMs"] + 1, following))
    Path(output).write_text(json.dumps({"language": "te", "words": words}, ensure_ascii=False), encoding="utf-8")


if __name__ == "__main__":
    main()
