#!/usr/bin/env python3
"""
Create a professor-demo subset of the cleanest PDF-derived exercise screenshots.
"""

from __future__ import annotations

import shutil
from pathlib import Path


SOURCE_DIR = Path(r"server/upload-stage-from-image/test/temp/pdf-selected-samples")
OUTPUT_DIR = SOURCE_DIR.parent / "pdf-demo-ready"

SAFE_FILES = [
    "example1.png",
    "example2.png",
    "example3.png",
    "sq11a.png",
    "sq12a.png",
    "sq12l.png",
    "sq13a.png",
    "trns6b.png",
]


def main() -> None:
    OUTPUT_DIR.mkdir(exist_ok=True)
    for name in SAFE_FILES:
        src = SOURCE_DIR / name
        if not src.exists():
            continue
        dst = OUTPUT_DIR / name
        shutil.copy2(src, dst)
        print(dst)


if __name__ == "__main__":
    main()
