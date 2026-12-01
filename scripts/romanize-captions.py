"""Romanize the grouped transcript while keeping captions and word times aligned."""

import json
import sys
import unicodedata
from pathlib import Path

from transcribe import romanize


def main():
    source, output, language = sys.argv[1:]
    captions = json.loads(Path(source).read_text(encoding="utf-8"))
    for page in captions["pages"]:
        for word in page["words"]:
            text = word["text"]
            roman = romanize(text, language)
            # A decoder can emit a vowel mark without a consonant for the romanizer to attach it to.
            clean = "".join(char for char in roman if not unicodedata.category(char).startswith("M"))
            word["text"] = clean or text
    Path(output).write_text(json.dumps(captions, ensure_ascii=False), encoding="utf-8")


if __name__ == "__main__":
    main()
