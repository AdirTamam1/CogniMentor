#!/usr/bin/env python3
"""
Render and crop selected exercise strips from the steps PDF.
"""

from __future__ import annotations

from pathlib import Path

import fitz
from PIL import Image


PDF_PATH = Path(r"server/upload-stage-from-image/test/temp/steps.pdf")
OUTPUT_DIR = PDF_PATH.parent / "pdf-selected-samples"
SCALE = 1.4

# page_number (1-based), label, crop box fractions x1,y1,x2,y2
SELECTIONS = [
    (1, "example1", (0.03, 0.13, 0.97, 0.41)),
    (1, "example2", (0.03, 0.39, 0.97, 0.68)),
    (1, "example3", (0.03, 0.66, 0.97, 0.97)),
    (2, "sq11a",    (0.03, 0.10, 0.97, 0.39)),
    (2, "sq11l",    (0.03, 0.37, 0.97, 0.66)),
    (2, "sq11b",    (0.03, 0.64, 0.97, 0.96)),
    (3, "sq12a",    (0.03, 0.10, 0.97, 0.39)),
    (3, "sq12l",    (0.03, 0.37, 0.97, 0.66)),
    (3, "sq12b",    (0.03, 0.64, 0.97, 0.96)),
    (4, "sq13a",    (0.03, 0.10, 0.97, 0.39)),
    (13, "trns6b",  (0.03, 0.64, 0.97, 0.97)),
]


def crop_page_image(img: Image.Image, box_fracs: tuple[float, float, float, float]) -> Image.Image:
    x1f, y1f, x2f, y2f = box_fracs
    w, h = img.size
    box = (
        int(w * x1f),
        int(h * y1f),
        int(w * x2f),
        int(h * y2f),
    )
    return img.crop(box)


def main() -> None:
    OUTPUT_DIR.mkdir(exist_ok=True)
    doc = fitz.open(PDF_PATH)
    rendered_pages: dict[int, Image.Image] = {}

    for page_no, label, box in SELECTIONS:
        if page_no not in rendered_pages:
            page = doc[page_no - 1]
            pix = page.get_pixmap(matrix=fitz.Matrix(SCALE, SCALE), alpha=False)
            rendered_pages[page_no] = Image.frombytes("RGB", [pix.width, pix.height], pix.samples)

        cropped = crop_page_image(rendered_pages[page_no], box)
        out_path = OUTPUT_DIR / f"{label}.png"
        cropped.save(out_path)
        print(out_path)


if __name__ == "__main__":
    main()
