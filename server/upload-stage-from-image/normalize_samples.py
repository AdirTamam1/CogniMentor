#!/usr/bin/env python3
"""
Normalize tutorial-strip sample images to a consistent canvas.

This crops around the board/arrow content and resizes every image to the same
output width while preserving aspect ratio. The result is centered on a fixed
canvas so downstream parsing sees a stable frame.
"""

from __future__ import annotations

import argparse
from pathlib import Path

import cv2
import numpy as np


BOARD_HSV_LOW = np.array([10, 18, 120])
BOARD_HSV_HIGH = np.array([38, 160, 250])

TARGET_WIDTH = 1400
TARGET_HEIGHT = 320
LEFT_PAD = 20
RIGHT_PAD = 20
TOP_PAD = 16
BOTTOM_PAD = 16


def normalize_image(img: np.ndarray) -> np.ndarray:
    hsv = cv2.cvtColor(img, cv2.COLOR_BGR2HSV)
    board_mask = cv2.inRange(hsv, BOARD_HSV_LOW, BOARD_HSV_HIGH)
    sat_mask = (hsv[:, :, 1] > 45).astype(np.uint8) * 255
    combined = cv2.bitwise_or(board_mask, sat_mask)
    combined = cv2.morphologyEx(
        combined,
        cv2.MORPH_CLOSE,
        cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (15, 15)),
        iterations=2,
    )

    coords = cv2.findNonZero(combined)
    if coords is None:
        cropped = img
    else:
        x, y, w, h = cv2.boundingRect(coords)
        x1 = max(0, x - LEFT_PAD)
        y1 = max(0, y - TOP_PAD)
        x2 = min(img.shape[1], x + w + RIGHT_PAD)
        y2 = min(img.shape[0], y + h + BOTTOM_PAD)
        cropped = img[y1:y2, x1:x2]

    scale = min(TARGET_WIDTH / cropped.shape[1], TARGET_HEIGHT / cropped.shape[0])
    resized = cv2.resize(
        cropped,
        (max(1, int(cropped.shape[1] * scale)), max(1, int(cropped.shape[0] * scale))),
        interpolation=cv2.INTER_AREA,
    )

    canvas = np.full((TARGET_HEIGHT, TARGET_WIDTH, 3), 255, dtype=np.uint8)
    y_off = (TARGET_HEIGHT - resized.shape[0]) // 2
    x_off = (TARGET_WIDTH - resized.shape[1]) // 2
    canvas[y_off : y_off + resized.shape[0], x_off : x_off + resized.shape[1]] = resized
    return canvas


def main() -> None:
    parser = argparse.ArgumentParser()
    parser.add_argument("input_dir", type=Path)
    parser.add_argument("--pattern", default="sample*.png")
    parser.add_argument("--suffix", default="-normalized")
    args = parser.parse_args()

    for image_path in sorted(args.input_dir.glob(args.pattern)):
        img = cv2.imread(str(image_path))
        if img is None:
            continue
        normalized = normalize_image(img)
        output_path = image_path.with_name(f"{image_path.stem}{args.suffix}{image_path.suffix}")
        cv2.imwrite(str(output_path), normalized)
        print(output_path)


if __name__ == "__main__":
    main()
