#!/usr/bin/env python3
"""
parse_stage.py - Extract a CogniMentor stage JSON from a PNG image.

The input image must contain a single stage: 4 diamond-shaped boards arranged
left-to-right. Boards 1-3 are source boards; board 4 is the target board.

Board structure:
  - 3x3 grid rotated 45 deg (diamond shape), with the center cell empty
  - Cells numbered 1-8 clockwise starting from 12 o'clock
  - Each cell contains a 2x2 grid of slots numbered 0-3 clockwise from
    12 o'clock

Usage:
    python parse_stage.py <image_path> [--debug]

Output:
    JSON to stdout matching the CogniMentor exercise format.
"""

# from doctest import SKIP
import json
import sys
from pathlib import Path
from typing import Any, Dict, List, Optional, Sequence, Tuple

import cv2
import numpy as np
import pytesseract

# Configure pytesseract to find Tesseract installation
pytesseract.pytesseract.tesseract_cmd = (
    r"C:\Program Files\Tesseract-OCR\tesseract.exe"
)

# ── Configuration ────────────────────────────────────────────────────────────

SIZE_RECOGNITION_STRATEGY = "top_height"  # "OCR", "area_ratio", or "top_height"
SKIP_BOARD_4 = True  # because in the existing scannedimages, board 4 is always empty 
STANDARDIZED_WIDTH = 800
BOARD_WARP_SIZE = 500  # px per warped board square
BOARD_INNER_SCALE = 0.88  # contract board polygon inward before warp

# Fractional margins added to the warped board for cube-top headroom.
# Cubes project diagonally up-left in the isometric 3D→2D view.
WARP_TOP_MARGIN_FRAC = 0.30
WARP_LEFT_MARGIN_FRAC = 0.20

# HSV range for the tan / beige board frame  (H 0-180, S 0-255, V 0-255)
BOARD_HSV_LOW = np.array([10, 18, 120])
BOARD_HSV_HIGH = np.array([38, 160, 250])

# Minimum mean-saturation in a slot's center region to consider it occupied
CUBE_SATURATION_THRESHOLD = 35

# Minimum fraction of center pixels that must match one of the cube-color masks
# to consider the slot occupied.
MIN_CENTER_COLOR_RATIO = 0.20

# Color definitions  (OpenCV HSV: H 0-180)
# Each entry lists one or more hue bands plus a minimum saturation requirement.
# Saturation mins are intentionally high to avoid board-frame beige/yellow bleed.
COLOR_DEFS = {
    "ad": {"label": "red",    "h_ranges": [(0, 12), (165, 180)], "s_min": 70},
    "tz": {"label": "yellow", "h_ranges": [(20, 38)],            "s_min": 80},
    "ya": {"label": "green",  "h_ranges": [(45, 82)],            "s_min": 75},
    "ka": {"label": "blue",   "h_ranges": [(90, 135)],           "s_min": 70},
}

# Area-ratio thresholds for cube size classification.
# Cube display in the app:  size 4 → 100 %, 3 → 85 %, 2 → 70 %, 1 → 55 %
# Squared for area:            100 %       72 %        49 %        30 %
# Thresholds are generous to tolerate image quality variation.
SIZE_THRESHOLDS: List[Tuple[int, float]] = [
    (4, 0.34),
    (3, 0.22),
    (2, 0.12),
    (1, 0.04),
]

# After warping the diamond board to an axis-aligned square the 3x3 grid maps
# row,col -> cell index (center is empty).
CELL_MAP: Dict[Tuple[int, int], int] = {
    (0, 0): 1, (0, 1): 2, (0, 2): 3,
    (1, 0): 8,             (1, 2): 4,
    (2, 0): 7, (2, 1): 6, (2, 2): 5,
}

# After warping, the flat 2x2 slot grid maps row,col -> slot index.
# Diamond top -> flat TL, right -> flat TR, bottom -> flat BR, left -> flat BL.
# Clockwise from 12 o'clock: 0 -> 1 -> 2 -> 3
SLOT_MAP: Dict[Tuple[int, int], int] = {
    (0, 0): 0,  # TL -> slot 0 (12 o'clock / top)
    (0, 1): 1,  # TR -> slot 1 ( 3 o'clock / right)
    (1, 0): 2,  # BL -> slot 2
    (1, 1): 3,  # BR -> slot 3
}

# Reverse lookup: slot index -> (row, col) in the 2×2 grid
SLOT_TO_ROWCOL: Dict[int, Tuple[int, int]] = {v: k for k, v in SLOT_MAP.items()}

DEBUG = False
DEBUG_DIR: Optional[Path] = None

# ── Helpers ──────────────────────────────────────────────────────────────────


class DetectionUncertaintyError(RuntimeError):
    """Raised when slot/cube/color/size detection is not confident enough."""


def debug_save(name: str, img: np.ndarray) -> None:
    """Save an intermediate image when --debug is active."""
    if DEBUG and DEBUG_DIR is not None:
        cv2.imwrite(str(DEBUG_DIR / f"{name}.png"), img)


def order_diamond_vertices(contour: np.ndarray) -> np.ndarray:
    """Return the four extreme points of *contour* as [top, right, bottom, left]."""
    pts = contour.reshape(-1, 2)
    top = pts[pts[:, 1].argmin()]
    bottom = pts[pts[:, 1].argmax()]
    right = pts[pts[:, 0].argmax()]
    left = pts[pts[:, 0].argmin()]
    return np.array([top, right, bottom, left], dtype=np.float32)


def warp_diamond_to_square(
    img: np.ndarray, vertices: np.ndarray, size: int
) -> Tuple[np.ndarray, int, int]:
    """Perspective-warp a diamond into an axis-aligned square with margins.

    Mapping: top -> TL, right -> TR, bottom -> BR, left -> BL.
    This produces the standard Board.tsx cell layout after warp.

    Returns *(warped_image, top_margin, left_margin)*.
    The board content occupies ``warped[top_margin:top_margin+size,
    left_margin:left_margin+size]``.  Extra margin at top and left captures
    cube tops that project diagonally up-left in the isometric view.
    """
    center = np.mean(vertices, axis=0)
    inner_vertices = center + (vertices - center) * BOARD_INNER_SCALE

    top_margin = int(size * WARP_TOP_MARGIN_FRAC)
    left_margin = int(size * WARP_LEFT_MARGIN_FRAC)

    dst = np.array([
        [left_margin, top_margin],
        [left_margin + size - 1, top_margin],
        [left_margin + size - 1, top_margin + size - 1],
        [left_margin, top_margin + size - 1],
    ], dtype=np.float32)
    M = cv2.getPerspectiveTransform(inner_vertices.astype(np.float32), dst)
    out_w = size + left_margin
    out_h = size + top_margin
    warped = cv2.warpPerspective(img, M, (out_w, out_h))
    return warped, top_margin, left_margin


# ── Step 1 - Preprocessing ──────────────────────────────────────────────────


def preprocess(img: np.ndarray) -> np.ndarray:
    """Adaptively crop to the board content and resize to *STANDARDIZED_WIDTH*."""
    hsv = cv2.cvtColor(img, cv2.COLOR_BGR2HSV)

    # Mask 1: tan / beige board regions
    board_mask = cv2.inRange(hsv, BOARD_HSV_LOW, BOARD_HSV_HIGH)

    # Mask 2: any saturated Color (cubes, arrows - but we mainly want cubes)
    sat_mask = (hsv[:, :, 1] > 50).astype(np.uint8) * 255

    combined = cv2.bitwise_or(board_mask, sat_mask)

    # Dilate to merge nearby patches into one bounding region
    kern = cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (15, 15))
    combined = cv2.dilate(combined, kern, iterations=2)

    coords = cv2.findNonZero(combined)
    if coords is None:
        # Nothing visible - return as-is
        return img

    x, y, w, h = cv2.boundingRect(coords)

    # Small padding (2 % of the respective dimension, min 4 px)
    pad_x = max(int(w * 0.02), 4)
    pad_y = max(int(h * 0.02), 4)
    x = max(0, x - pad_x)
    y = max(0, y - pad_y)
    w = min(img.shape[1] - x, w + 2 * pad_x)
    h = min(img.shape[0] - y, h + 2 * pad_y)

    cropped = img[y : y + h, x : x + w]
    debug_save("01_cropped", cropped)

    # Resize to the standard width, preserving aspect ratio
    if cropped.shape[1] > STANDARDIZED_WIDTH:
        scale = STANDARDIZED_WIDTH / cropped.shape[1]
        new_h = int(cropped.shape[0] * scale)
        resized = cv2.resize(
            cropped, (STANDARDIZED_WIDTH, new_h), interpolation=cv2.INTER_AREA
        )
    else:
        resized = cropped

    debug_save("02_resized", resized)
    return resized


# ── Step 2 - Detect the four boards ─────────────────────────────────────────


def _filter_board_contours(
    contours: Sequence[np.ndarray],
    img_shape: Tuple[int, int],
    min_area_ratio: float = 0.015,
) -> List[np.ndarray]:
    """Keep contours that are large enough and roughly square-ish."""
    img_area = img_shape[0] * img_shape[1]
    min_area = img_area * min_area_ratio
    good = []
    for cnt in contours:
        area = cv2.contourArea(cnt)
        if area < min_area:
            continue
        rect = cv2.minAreaRect(cnt)
        w, h = rect[1]
        if w == 0 or h == 0:
            continue
        aspect = min(w, h) / max(w, h)
        if aspect > 0.45:
            good.append(cnt)
    return good


def detect_boards(img: np.ndarray) -> List[np.ndarray]:
    """Return the 4 diamond vertex-sets, sorted left-to-right.

    Each element is an ndarray of shape (4, 2): [top, right, bottom, left].
    """
    hsv = cv2.cvtColor(img, cv2.COLOR_BGR2HSV)
    mask = cv2.inRange(hsv, BOARD_HSV_LOW, BOARD_HSV_HIGH)
    debug_save("03_board_mask_raw", mask)

    img_w = img.shape[1]

    def _extract_candidates(proc_mask: np.ndarray) -> list:
        contours, _ = cv2.findContours(
            proc_mask, cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_SIMPLE
        )
        return _filter_board_contours(contours, img.shape)

    # Open-first strategy keeps 4 boards separated.
    # Previous close-heavy logic tended to merge all boards into one blob.
    morphology_attempts: List[Tuple[str, np.ndarray]] = []

    open_sizes = (
        max(img_w // 260, 3),
        max(img_w // 200, 4),
        max(img_w // 165, 5),
        max(img_w // 135, 6),
    )
    for k in open_sizes:
        if k % 2 == 0:
            k += 1
        kern = cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (k, k))
        opened = cv2.morphologyEx(mask, cv2.MORPH_OPEN, kern, iterations=1)
        morphology_attempts.append((f"open{k}", opened))

    # Secondary attempts for difficult images.
    close_open_sizes = (
        max(img_w // 260, 3),
        max(img_w // 220, 3),
    )
    for k in close_open_sizes:
        if k % 2 == 0:
            k += 1
        kern = cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (k, k))
        closed = cv2.morphologyEx(mask, cv2.MORPH_CLOSE, kern, iterations=1)
        opened = cv2.morphologyEx(closed, cv2.MORPH_OPEN, kern, iterations=1)
        morphology_attempts.append((f"close_open{k}", opened))

    # Final raw-mask fallback.
    morphology_attempts.append(("raw", mask))

    best_candidates: list = []
    best_mask_name = "raw"
    best_mask = mask

    for name, proc_mask in morphology_attempts:
        candidates = _extract_candidates(proc_mask)

        if len(candidates) == 4:
            best_candidates = candidates
            best_mask_name = name
            best_mask = proc_mask
            break

        if len(candidates) > len(best_candidates):
            best_candidates = candidates
            best_mask_name = name
            best_mask = proc_mask

    # If still not exactly 4, use the largest 4 from the best attempt.
    candidates = best_candidates
    if len(candidates) > 4:
        candidates = sorted(candidates, key=cv2.contourArea, reverse=True)[:4]

    debug_save("04_board_mask_closed", best_mask)

    if len(candidates) < 4:
        raise ValueError(
            "Expected 4 boards but only found "
            f"{len(candidates)} candidate contours (best morphology: {best_mask_name})."
        )

    # Sort by centroid x-coordinate (left to right)
    def centroid_x(cnt: np.ndarray) -> float:
        M = cv2.moments(cnt)
        return M["m10"] / M["m00"] if M["m00"] != 0 else 0.0

    candidates.sort(key=centroid_x)
    boards = candidates[:4]

    # Extract diamond vertices
    vertices_list: List[np.ndarray] = []
    debug_img = img.copy() if DEBUG else None

    for i, cnt in enumerate(boards):
        verts = order_diamond_vertices(cnt)
        vertices_list.append(verts)
        if DEBUG and debug_img is not None:
            for j, pt in enumerate(verts):
                coord = tuple(pt.astype(int))
                cv2.circle(debug_img, coord, 5, (0, 0, 255), -1)
                cv2.putText(
                    debug_img,
                    f"B{i + 1}V{j}",
                    (coord[0] + 6, coord[1]),
                    cv2.FONT_HERSHEY_SIMPLEX,
                    0.35,
                    (0, 0, 255),
                    1,
                )

    if debug_img is not None:
        debug_save("05_board_vertices", debug_img)

    return vertices_list


# ── Step 3 - Extract cells from a warped board ──────────────────────────────


def extract_cells(
    warped_board: np.ndarray, board_y0: int, board_x0: int
) -> Dict[int, Tuple[np.ndarray, int, int]]:
    """Divide the warped board into 8 cell sub-images with cube-top headroom.

    *board_y0* / *board_x0* are the pixel offsets where the board content
    starts (i.e. the warp margins).

    Returns dict of cell_idx -> (cell_img, content_y_offset, content_x_offset).

    - *cell_img*: the extracted region (larger than one grid cell).
    - Bottom edge is flush with the cell content boundary (0 frame below).
    - Top and left edges are extended into the margin / neighbouring area to
      capture cube tops that project diagonally up-left.
    - *content_y_offset* / *content_x_offset*: where the actual cell content
      (2×2 slot grid) starts within the returned image.
    """
    board_h = warped_board.shape[0] - board_y0
    board_w = warped_board.shape[1] - board_x0
    cell_h = board_h // 3
    cell_w = board_w // 3
    cells: Dict[int, Tuple[np.ndarray, int, int]] = {}

    for (row, col), cell_idx in CELL_MAP.items():
        # Content boundaries within the warped image
        cy1 = board_y0 + row * cell_h
        cy2 = board_y0 + (row + 1) * cell_h
        cx1 = board_x0 + col * cell_w
        cx2 = board_x0 + (col + 1) * cell_w

        # Extend upward and leftward for cube-top headroom.
        # Each cell gets up to *board_y0* extra pixels above and
        # *board_x0* extra pixels to the left (clamped to image edge).
        y1 = max(0, cy1 - board_y0)
        x1 = max(0, cx1 - board_x0)
        y2 = cy2   # exact bottom - 0 frame below
        x2 = cx2   # exact right boundary

        content_y_offset = cy1 - y1
        content_x_offset = cx1 - x1

        cells[cell_idx] = (
            warped_board[y1:y2, x1:x2],
            content_y_offset,
            content_x_offset,
        )

    return cells


# ── Step 4 - Extract slots from a cell ──────────────────────────────────────


def extract_slots(cell_img: np.ndarray) -> Dict[int, np.ndarray]:
    """Divide a cell into 4 slot sub-images (2×2 grid)."""
    h, w = cell_img.shape[:2]
    mid_y, mid_x = h // 2, w // 2
    slots: Dict[int, np.ndarray] = {}

    for (row, col), slot_idx in SLOT_MAP.items():
        y1 = row * mid_y
        y2 = mid_y if row == 0 else h
        x1 = col * mid_x
        x2 = mid_x if col == 0 else w
        slots[slot_idx] = cell_img[y1:y2, x1:x2]

    return slots


# ── Step 5 - Classify colour, detect size ────────────────────────────────────


def _build_color_mask(
    hsv: np.ndarray, color_code: str, *, strict: bool = False
) -> np.ndarray:
    """Build a binary mask (0/1 uint8) for *color_code* over an HSV image.

    When *strict* is True, an additional V (brightness) constraint is applied
    for colours whose board-frame tones are similar (currently only tz/yellow).
    """
    defn = COLOR_DEFS[color_code]
    s_min = defn["s_min"]
    mask = np.zeros(hsv.shape[:2], dtype=np.uint8)
    for h_lo, h_hi in defn["h_ranges"]:
        hue_ok = (hsv[:, :, 0] >= h_lo) & (hsv[:, :, 0] <= h_hi)
        sat_ok = hsv[:, :, 1] >= s_min
        cond = hue_ok & sat_ok
        if strict and color_code == "tz":
            # Extra brightness gate: real yellow cubes are much brighter
            # than the yellowish board frame.
            cond = cond & (hsv[:, :, 2] >= 160)
        mask |= cond.astype(np.uint8)
    return mask


def detect_slot_color(
    cell_img: np.ndarray,
    content_y_offset: int,
    content_x_offset: int,
    slot_idx: int,
    debug_image_filename: str,
) -> Optional[str]:
    """Detect cube colour for one slot using the full cell image context.

    For **top-row slots** (row 0): searches from the image top (headroom)
    down to the slot bottom.  To reduce contamination from the adjacent
    top-row slot's isometric projection, the search strip uses only the
    inner half of the slot's x-column (left half for col 0, right half for
    col 1).  The colour with the highest (topmost) significant blob wins,
    with an area-ratio guard: if the topmost colour's area is much smaller
    than the runner-up's, the runner-up is chosen instead.

    For **bottom-row slots** (row 1): searches the slot's own content
    rectangle and picks the colour with the most pixels (dominant).

    A secondary presence check inside the slot's content area rejects
    boundary bleed from neighbouring cells.
    """
    slot_row, slot_col = SLOT_TO_ROWCOL[slot_idx]

    content_h = cell_img.shape[0] - content_y_offset
    content_w = cell_img.shape[1] - content_x_offset
    half_h = content_h // 2
    half_w = content_w // 2

    # Slot boundaries in cell-image coordinates
    slot_y1 = content_y_offset + slot_row * half_h
    slot_y2 = content_y_offset + (slot_row + 1) * half_h
    slot_x1 = content_x_offset + slot_col * half_w
    slot_x2 = content_x_offset + (slot_col + 1) * half_w

    if slot_row == 0:
        # Use only the inner half of the slot column to reduce bleed from
        # the adjacent top-row slot whose cube projects diagonally up-left.
        slot_mid_x = (slot_x1 + slot_x2) // 2
        if slot_col == 0:
            x_start = slot_x1
            x_end = slot_mid_x
        else:
            x_start = slot_mid_x
            x_end = slot_x2
        y_start = 0
        y_end = slot_y2
        pick_by = "topmost"
    else:
        # Exact slot content area — no extensions.
        x_start = slot_x1
        x_end = slot_x2
        y_start = slot_y1
        y_end = slot_y2
        pick_by = "dominant"

    strip = cell_img[y_start:y_end, x_start:x_end]
    if strip.size == 0:
        return None

    hsv_strip = cv2.cvtColor(strip, cv2.COLOR_BGR2HSV)
    min_blob_area = max(12, int(strip.shape[0] * strip.shape[1] * 0.005))

    # For each colour, build mask → keep significant blobs → find topmost row + area
    color_info: Dict[str, Tuple[int, int]] = {}   # code → (topmost_y, area)

    for code in COLOR_DEFS:
        raw_mask = _build_color_mask(hsv_strip, code)
        mask_u8 = raw_mask * 255
        n_labels, labels, stats, _ = cv2.connectedComponentsWithStats(mask_u8)
        if n_labels <= 1:
            continue

        filtered = np.zeros_like(raw_mask)
        for lbl in range(1, n_labels):
            if stats[lbl, cv2.CC_STAT_AREA] >= min_blob_area:
                filtered[labels == lbl] = 1

        rows = np.where(filtered.any(axis=1))[0]
        if len(rows) > 0:
            color_info[code] = (int(rows[0]), int(np.count_nonzero(filtered)))

    if not color_info:
        if DEBUG:
            # Report raw pixel counts per colour so we can tune thresholds.
            raw_counts: Dict[str, int] = {}
            for code in COLOR_DEFS:
                raw_mask = _build_color_mask(hsv_strip, code)
                raw_counts[code] = int(np.count_nonzero(raw_mask))
            print(
                f"  [detect_slot_color] slot={slot_idx}: NO colour found "
                f"(raw_px={raw_counts}, min_blob={min_blob_area}), "
                f"debug_file={debug_image_filename}",
                #file=sys.stderr,
            )
        return None

    if pick_by == "topmost":
        # Sort by topmost-y ascending (highest first).
        ranked = sorted(color_info.items(), key=lambda kv: kv[1][0])
        best_color = ranked[0][0]
        best_top_y, best_area = ranked[0][1]

        # Area-ratio guard: if the topmost colour has much fewer pixels
        # than the runner-up, it is likely bleed from an adjacent slot.
        if len(ranked) >= 2:
            runner_color = ranked[1][0]
            _, runner_area = ranked[1][1]
            if runner_area > 0 and best_area < runner_area * 0.25:
                best_color = runner_color
                best_top_y, best_area = ranked[1][1]
    else:  # "dominant"
        best_color = max(color_info, key=lambda c: color_info[c][1])
        best_top_y, best_area = color_info[best_color]

    # Minimum area (reject faint noise)
    strip_area = strip.shape[0] * strip.shape[1]
    if best_area < strip_area * 0.01:
        if DEBUG:
            print(
                f"  [detect_slot_color] slot={slot_idx}: {best_color} rejected "
                f"(strip_area={best_area} < {strip_area * 0.015:.0f} = 1.5% of {strip_area}), "
                f"debug_file={debug_image_filename}",
                #file=sys.stderr,
            )
        return None

    # ── Secondary check: verify presence inside the slot's content square ──
    # This rejects boundary bleed from neighbouring cells.
    slot_content = cell_img[slot_y1:slot_y2, slot_x1:slot_x2]
    if slot_content.size == 0:
        return None

    hsv_slot = cv2.cvtColor(slot_content, cv2.COLOR_BGR2HSV)
    slot_mask = _build_color_mask(hsv_slot, best_color)
    slot_px = max(slot_mask.size, 1)
    slot_color_px = int(np.count_nonzero(slot_mask))

    if slot_color_px < slot_px * 0.10:
        if DEBUG:
            print(
                f"  [detect_slot_color] slot={slot_idx}: {best_color} rejected "
                f"(only {slot_color_px}/{slot_px} px in slot content area), "
                f"debug_file={debug_image_filename}",
                #file=sys.stderr,
            )
        return None

    if DEBUG:
        print(
            f"  [detect_slot_color] slot={slot_idx}: {best_color} "
            f"(top_y={best_top_y}, strip_area={best_area}, slot_px={slot_color_px}, "
            f"pick={pick_by}), "
            f"debug_file={debug_image_filename}",
            #file=sys.stderr,
        )

    return best_color


def classify_slot(
    slot_img: np.ndarray, debug_image_filename: str
) -> Optional[Tuple[str, int]]:
    """Return *(Color_code, size)* if a cube is present, else *None*."""
    h, w = slot_img.shape[:2]

    # Focus on the central 60 % to dodge borders / grid lines
    my = int(h * 0.2)
    mx = int(w * 0.2)
    center = slot_img[my : h - my, mx : w - mx]
    if center.size == 0:
        return None

    hsv_center = cv2.cvtColor(center, cv2.COLOR_BGR2HSV)
    sat_center = hsv_center[:, :, 1]

    # ── Colour + occupancy ──
    # A slot is occupied only if a meaningful area matches one of the cube
    # color masks. This avoids false positives from wood/beige tones.

    best_color: Optional[str] = None
    best_score = 0
    best_color_mask_center: Optional[np.ndarray] = None

    for code, defn in COLOR_DEFS.items():
        color_mask_total = np.zeros(sat_center.shape, dtype=np.uint8)
        for h_lo, h_hi in defn["h_ranges"]:
            hue_mask = (
                (hsv_center[:, :, 0] >= h_lo) & (hsv_center[:, :, 0] <= h_hi)
            )
            colour_mask = hue_mask & (hsv_center[:, :, 1] >= defn["s_min"])
            color_mask_total = color_mask_total | colour_mask.astype(np.uint8)

        score = int(np.count_nonzero(color_mask_total))
        if score > best_score:
            best_score = score
            best_color = code
            best_color_mask_center = color_mask_total.astype(bool)

    mean_sat = float(np.mean(sat_center))

    if best_color is None or best_color_mask_center is None:
        # if mean_sat >= CUBE_SATURATION_THRESHOLD:
        #     raise DetectionUncertaintyError(
        #         "Uncertain cube/color detection: saturated slot but no color match "
        #         f"(debug_image={debug_image_filename})"
        #     )
        return None

    center_area = max(best_color_mask_center.size, 1)
    center_color_ratio = best_score / center_area
    if center_color_ratio < MIN_CENTER_COLOR_RATIO:
        if mean_sat >= CUBE_SATURATION_THRESHOLD:
            raise DetectionUncertaintyError(
                "Uncertain cube/color detection: weak color confidence "
                f"(debug_image={debug_image_filename})"
            )
        return None

    # Reject thin edge/frame artifacts: require the dominant blob in the center
    # to have meaningful width and height.
    mask_u8 = (best_color_mask_center.astype(np.uint8) * 255)
    n_labels, labels, stats, _ = cv2.connectedComponentsWithStats(mask_u8)
    if n_labels <= 1:
        if mean_sat >= CUBE_SATURATION_THRESHOLD:
            raise DetectionUncertaintyError(
                "Uncertain cube detection: color mask has no component "
                f"(debug_image={debug_image_filename})"
            )
        return None

    # label 0 is background
    largest_idx = 1 + int(np.argmax(stats[1:, cv2.CC_STAT_AREA]))
    blob_w = int(stats[largest_idx, cv2.CC_STAT_WIDTH])
    blob_h = int(stats[largest_idx, cv2.CC_STAT_HEIGHT])
    c_h, c_w = best_color_mask_center.shape
    if blob_w < int(c_w * 0.20) or blob_h < int(c_h * 0.20):
        if mean_sat >= CUBE_SATURATION_THRESHOLD:
            raise DetectionUncertaintyError(
                "Uncertain cube detection: component too small "
                f"(debug_image={debug_image_filename})"
            )
        return None
    
    # ── Size
    hsv_full = cv2.cvtColor(slot_img, cv2.COLOR_BGR2HSV)
    color_def = COLOR_DEFS[best_color]
    full_mask = np.zeros(hsv_full.shape[:2], dtype=np.uint8)
    for h_lo, h_hi in color_def["h_ranges"]:
        hue_mask = (
            (hsv_full[:, :, 0] >= h_lo) & (hsv_full[:, :, 0] <= h_hi)
        )
        colour_mask = hue_mask & (hsv_full[:, :, 1] >= color_def["s_min"])
        full_mask = full_mask | colour_mask.astype(np.uint8)

    full_u8 = (full_mask.astype(np.uint8) * 255)
    n_labels, labels, stats, centroids = cv2.connectedComponentsWithStats(full_u8)
    if n_labels <= 1:
        return None

    slot_h, slot_w = slot_img.shape[:2]
    center_x = slot_w / 2.0
    center_y = slot_h / 2.0

    best_label = -1
    best_dist = 1e9
    for label in range(1, n_labels):
        area = int(stats[label, cv2.CC_STAT_AREA])
        if area < 8:
            continue
        cx, cy = centroids[label]
        dist = float(np.hypot(cx - center_x, cy - center_y))
        if dist < best_dist:
            best_dist = dist
            best_label = label

    if best_label == -1:
        raise DetectionUncertaintyError(
            "Uncertain size detection: could not localize cube component "
            f"(debug_image={debug_image_filename})"
        )

    # Reject edge artifacts that are far from slot center.
    if best_dist > 0.45 * min(slot_w, slot_h):
        raise DetectionUncertaintyError(
            "Uncertain size detection: component too far from slot center "
            f"(debug_image={debug_image_filename})"
        )

    
    x = int(stats[best_label, cv2.CC_STAT_LEFT])
    y = int(stats[best_label, cv2.CC_STAT_TOP])
    bw = int(stats[best_label, cv2.CC_STAT_WIDTH])
    bh = int(stats[best_label, cv2.CC_STAT_HEIGHT])
    
    def size_by_OCR() -> Optional[Tuple[str, int]]:
        # (OCR digit detection) ──
        # Read the printed digit (1-4) on top of the cube.
    
        # Asymmetric padding: keep much more headroom above the cube,
        # because printed digits sit on the top face and can be near/above crop edges.
        pad_x = max(int(bw * 0.25), 2)
        pad_top = max(int(bh * 0.75), 3)
        pad_bottom = max(int(bh * 0.20), 2)
        x1 = max(0, x - pad_x)
        y1 = max(0, y - pad_top)
        x2 = min(slot_img.shape[1], x + bw + pad_x)
        y2 = min(slot_img.shape[0], y + bh + pad_bottom)
        cube_roi = slot_img[y1:y2, x1:x2]

        def _ocr_digit(img: np.ndarray) -> Optional[int]:
            if img.size == 0:
                return None

            try:
                hsv_local = cv2.cvtColor(img, cv2.COLOR_BGR2HSV)
                gray = cv2.cvtColor(img, cv2.COLOR_BGR2GRAY)
                target_h = 260
                scale = max(target_h / max(gray.shape[0], 1), 1.0)
                gray = cv2.resize(
                    gray,
                    None,
                    fx=scale,
                    fy=scale,
                    interpolation=cv2.INTER_CUBIC,
                )
                gray = cv2.GaussianBlur(gray, (3, 3), 0)

                hsv_local = cv2.resize(
                    hsv_local,
                    (gray.shape[1], gray.shape[0]),
                    interpolation=cv2.INTER_CUBIC,
                )

                p2, p98 = np.percentile(gray, [2, 98])
                if p98 > p2:
                    gray = np.clip((gray - p2) * 255.0 / (p98 - p2), 0, 255).astype(np.uint8)

                def _rotate_clockwise_45(image: np.ndarray) -> np.ndarray:
                    h0, w0 = image.shape[:2]
                    c = (w0 / 2.0, h0 / 2.0)
                    M = cv2.getRotationMatrix2D(c, -45.0, 1.0)  # clockwise
                    cos = abs(M[0, 0])
                    sin = abs(M[0, 1])
                    new_w = int((h0 * sin) + (w0 * cos))
                    new_h = int((h0 * cos) + (w0 * sin))
                    M[0, 2] += (new_w / 2.0) - c[0]
                    M[1, 2] += (new_h / 2.0) - c[1]
                    return cv2.warpAffine(
                        image,
                        M,
                        (new_w, new_h),
                        flags=cv2.INTER_CUBIC,
                        borderMode=cv2.BORDER_REPLICATE,
                    )

                candidates: List[np.ndarray] = []

                # Text-color mask: digits are black/white and therefore usually low-saturation.
                sat = hsv_local[:, :, 1]
                val = hsv_local[:, :, 2]
                low_sat = sat < 70
                dark_txt = val < 95
                light_txt = val > 165
                text_mask = ((low_sat & (dark_txt | light_txt)).astype(np.uint8) * 255)
                text_mask = cv2.morphologyEx(
                    text_mask,
                    cv2.MORPH_OPEN,
                    cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (3, 3)),
                    iterations=1,
                )
                candidates.append(_rotate_clockwise_45(text_mask))
                candidates.append(_rotate_clockwise_45(cv2.bitwise_not(text_mask)))

                _, th = cv2.threshold(gray, 127, 255, cv2.THRESH_BINARY)
                candidates.append(_rotate_clockwise_45(th))
                _, th_inv = cv2.threshold(gray, 127, 255, cv2.THRESH_BINARY_INV)
                candidates.append(_rotate_clockwise_45(th_inv))
                _, otsu = cv2.threshold(gray, 0, 255, cv2.THRESH_BINARY + cv2.THRESH_OTSU)
                candidates.append(_rotate_clockwise_45(otsu))
                _, otsu_inv = cv2.threshold(gray, 0, 255, cv2.THRESH_BINARY_INV + cv2.THRESH_OTSU)
                candidates.append(_rotate_clockwise_45(otsu_inv))
                adapt = cv2.adaptiveThreshold(
                    gray,
                    255,
                    cv2.ADAPTIVE_THRESH_GAUSSIAN_C,
                    cv2.THRESH_BINARY,
                    31,
                    3,
                )
                candidates.append(_rotate_clockwise_45(adapt))
                candidates.append(_rotate_clockwise_45(cv2.bitwise_not(adapt)))

                best_digit: Optional[int] = None
                best_conf = -1.0
                vote_count: Dict[int, int] = {1: 0, 2: 0, 3: 0, 4: 0}
                vote_best_conf: Dict[int, float] = {1: -1.0, 2: -1.0, 3: -1.0, 4: -1.0}

                for candidate in candidates:
                    candidate_digit: Optional[int] = None
                    candidate_conf = -1.0

                    for psm in (10, 8):
                        data = pytesseract.image_to_data(
                            candidate,
                            config=(
                                f"--oem 1 --psm {psm} "
                                "-c tessedit_char_whitelist=1234"
                            ),
                            output_type=pytesseract.Output.DICT,
                        )

                        texts = data.get("text", [])
                        confs = data.get("conf", [])
                        for idx, raw in enumerate(texts):
                            txt = (raw or "").strip()
                            if len(txt) != 1 or txt not in "1234":
                                continue
                            try:
                                conf = float(confs[idx])
                            except (TypeError, ValueError, IndexError):
                                conf = -1.0

                            if conf > candidate_conf:
                                candidate_conf = conf
                                candidate_digit = int(txt)

                    if candidate_digit is None:
                        continue

                    vote_count[candidate_digit] += 1
                    if candidate_conf > vote_best_conf[candidate_digit]:
                        vote_best_conf[candidate_digit] = candidate_conf
                    if candidate_conf > best_conf:
                        best_conf = candidate_conf
                        best_digit = candidate_digit

                ranked = sorted(
                    vote_count.items(),
                    key=lambda kv: (kv[1], vote_best_conf[kv[0]]),
                    reverse=True,
                )

                if ranked and ranked[0][1] > 0:
                    top_digit, top_count = ranked[0]
                    top_conf = vote_best_conf[top_digit]
                    second_count = ranked[1][1] if len(ranked) > 1 else 0

                    # Accept only stable reads to avoid one-off false positives.
                    if top_digit != 4:
                        # Non-4 classes are more error-prone in this dataset,
                        # so require stronger agreement/confidence.
                        if (top_count >= 3 and top_conf >= 20) or top_conf >= 88:
                            best_digit = top_digit
                            best_conf = top_conf
                        else:
                            best_digit = None
                    elif top_count >= 2 or top_conf >= 45:
                        best_digit = top_digit
                        best_conf = top_conf
                    elif top_count == second_count:
                        best_digit = None

                if best_digit is not None and best_conf >= 0:
                    if DEBUG:
                        print(
                            f"  [OCR] color={best_color}, digit={best_digit}, conf={best_conf:.1f}, debug_file={debug_image_filename}",
                            #file=sys.stderr,
                        )
                    return best_digit
            except Exception as exc:
                if DEBUG:
                    print(f"  [OCR Error] {exc}", 
                          #file=sys.stderr
                    )

            return None

        size = None
        if cube_roi.size != 0:
            # Top-face focused crop (keep upper region where printed number appears).
            ch, cw = cube_roi.shape[:2]
            y_lo = int(ch * 0.02)
            y_hi = int(ch * 0.72)
            x_lo = int(cw * 0.10)
            x_hi = int(cw * 0.90)
            top_face_roi = cube_roi[y_lo:y_hi, x_lo:x_hi]
            size = _ocr_digit(top_face_roi)

        if size is None:
            size = _ocr_digit(cube_roi)
        if size is None:
            # Expand upward in case top-face digit sits above slot crop boundary.
            top_extra = max(int(slot_img.shape[0] * 0.45), 4)
            expanded_slot = cv2.copyMakeBorder(
                slot_img,
                top_extra,
                2,
                2,
                2,
                borderType=cv2.BORDER_REPLICATE,
            )
            size = _ocr_digit(expanded_slot)

        if size is not None:
            return (best_color, size)

        raise DetectionUncertaintyError(
            "Uncertain size OCR: no confident digit found "
            f"(debug_image={debug_image_filename})"
        )
        
    def size_by_area_ratio() -> Optional[Tuple[str, int]]:
        # Use the best color mask over the full slot, select the component nearest
        # to the slot center, and infer cube size from its bounding-box side ratio.
        
        side_ratio = max(bw / max(slot_w, 1), bh / max(slot_h, 1))
        if side_ratio >= 0.86:
            size = 4
        elif side_ratio >= 0.74:
            size = 3
        elif side_ratio >= 0.60:
            size = 2
        else:
            size = 1
            
        return (best_color, size)
    
    if SIZE_RECOGNITION_STRATEGY == "OCR":
        return size_by_OCR()
    if SIZE_RECOGNITION_STRATEGY == "area_ratio":
        return size_by_area_ratio()

    raise ValueError(
        f"Unsupported SIZE_RECOGNITION_STRATEGY: {SIZE_RECOGNITION_STRATEGY}"
    )

def size_by_top(
    cell_img: np.ndarray,
    content_y_offset: int,
    content_x_offset: int,
    slot_idx: int,
    color_code: str,
    debug_image_filename: str,
) -> int:
    """Determine cube size by measuring height from slot bottom to cube top.

    Uses a generous colour mask (lower *s_min*) to capture more of the cube
    surface for a consistent measurement.  Selects the blob whose **bottom
    edge** is closest to the slot bottom — that blob is the actual cube for
    this slot (other blobs belong to overlapping cubes from adjacent slots).
    Two separate threshold tables are applied depending on whether the slot
    is in the top row (row 0) or bottom row (row 1) of the 2×2 grid.
    """
    slot_row, slot_col = SLOT_TO_ROWCOL[slot_idx]

    content_h = cell_img.shape[0] - content_y_offset
    content_w = cell_img.shape[1] - content_x_offset
    half_h = content_h // 2
    half_w = content_w // 2

    # Slot boundaries in cell-image pixel coordinates
    slot_y1 = content_y_offset + slot_row * half_h
    slot_y2 = content_y_offset + (slot_row + 1) * half_h   # slot bottom
    slot_x1 = content_x_offset + slot_col * half_w
    slot_x2 = content_x_offset + (slot_col + 1) * half_w

    # Search strip: slot's x-column extended left for the up-left projection.
    x_start = max(0, slot_x1 - int(half_w * 0.35))
    x_end = slot_x2
    y_end = slot_y2   # down to slot bottom

    # For bottom-row slots, start from the content area (not y=0) to avoid
    # picking up colour from top-row cubes that inflate the measured height.
    if slot_row == 0:
        y_start = 0
    else:
        y_start = content_y_offset

    strip = cell_img[y_start:y_end, x_start:x_end]
    if strip.size == 0:
        if DEBUG:
            print(
                f"  [size_by_top] slot={slot_idx} empty strip → size 1",
                #file=sys.stderr,
            )
        return 1

    hsv = cv2.cvtColor(strip, cv2.COLOR_BGR2HSV)

    # Use a more generous saturation threshold for size measurement to
    # capture more of the cube face, making measurements more consistent
    # across colours.
    defn = COLOR_DEFS[color_code]
    generous_s_min = max(defn["s_min"] - 10, 50)
    mask = np.zeros(hsv.shape[:2], dtype=np.uint8)
    for h_lo, h_hi in defn["h_ranges"]:
        hue_ok = (hsv[:, :, 0] >= h_lo) & (hsv[:, :, 0] <= h_hi)
        sat_ok = hsv[:, :, 1] >= generous_s_min
        mask |= (hue_ok & sat_ok).astype(np.uint8)

    # Morphological open (erode then dilate) to break thin pixel bridges
    # between the cube face blob and nearby noise / board-frame bleed.
    kern = cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (3, 3))
    mask = cv2.morphologyEx(mask, cv2.MORPH_OPEN, kern, iterations=1)

    mask_u8 = mask * 255
    n_labels, labels, stats, _ = cv2.connectedComponentsWithStats(mask_u8)
    if n_labels <= 1:
        if DEBUG:
            print(
                f"  [size_by_top] slot={slot_idx} no blobs → size 1",
                #file=sys.stderr,
            )
        return 1

    # Select the blob whose bottom edge is closest to the strip bottom
    # (= slot bottom).  This ensures we pick the cube for THIS slot, not
    # projections from neighbouring cubes.  Among blobs that are close to
    # the bottom, prefer the LARGEST one.
    strip_h = strip.shape[0]
    best_lbl = -1
    best_bottom_dist = 1e9
    best_area = 0
    for lbl in range(1, n_labels):
        area = int(stats[lbl, cv2.CC_STAT_AREA])
        if area < 20:
            continue
        blob_bot = stats[lbl, cv2.CC_STAT_TOP] + stats[lbl, cv2.CC_STAT_HEIGHT]
        dist = abs(strip_h - blob_bot)
        # Prefer the blob closer to the bottom; ties broken by area
        if dist < best_bottom_dist - 5 or (abs(dist - best_bottom_dist) <= 5 and area > best_area):
            best_bottom_dist = dist
            best_lbl = lbl
            best_area = area

    if best_lbl == -1 or best_bottom_dist > half_h * 0.8:
        if DEBUG:
            print(
                f"  [size_by_top] slot={slot_idx} no blob anchored to slot bottom → size 1",
                #file=sys.stderr,
            )
        return 1

    # Convert from strip-local coordinates to cell-image coordinates.
    min_y = y_start + int(stats[best_lbl, cv2.CC_STAT_TOP])
    height = y_end - min_y
    height_ratio = height / content_h if content_h > 0 else 0.0

    # ── Right-column (col 1) slots: largest-blob-area fallback ──
    # The height measurement for these positions is unreliable because
    # cube projections (diag up-left) often overshoot similarly for
    # different sizes in the right column.  The area of the *largest*
    # colour blob inside the slot rectangle (as a fraction of the slot)
    # filters out scattered board-frame pixels and correlates with size.
    if slot_col == 1:
        slot_roi = cell_img[slot_y1:slot_y2, slot_x1:slot_x2]
        hsv_roi = cv2.cvtColor(slot_roi, cv2.COLOR_BGR2HSV)
        area_mask = _build_color_mask(hsv_roi, color_code, strict=True)
        # Find the largest connected component (= cube face).
        am_u8 = area_mask * 255
        _nl, _lb, _st, _ = cv2.connectedComponentsWithStats(am_u8)
        if _nl <= 1:
            blob_frac = 0.0
        else:
            largest_idx = 1 + int(np.argmax(_st[1:, cv2.CC_STAT_AREA]))
            blob_frac = float(_st[largest_idx, cv2.CC_STAT_AREA]) / max(area_mask.size, 1)
        if DEBUG:
            print(
                f"  [size_by_top] slot={slot_idx}, color={color_code}, "
                f"height_ratio={height_ratio:.3f}, blob_frac={blob_frac:.3f} "
                f"(blob-area for right-col slot), "
                f"debug_file={debug_image_filename}",
                #file=sys.stderr,
            )
        if slot_row == 0:
            # Top-right: tz slot.
            if blob_frac >= 0.22:
                return 4
            elif blob_frac >= 0.15:
                return 3
            elif blob_frac >= 0.08:
                return 2
            else:
                return 1
        else:
            # Bottom-right: ya slot.
            if blob_frac >= 0.42:
                return 4
            elif blob_frac >= 0.30:
                return 3
            elif blob_frac >= 0.20:
                return 2
            else:
                return 1

    if DEBUG:
        print(
            f"  [size_by_top] slot={slot_idx}, color={color_code}, "
            f"min_y={min_y}, slot_bottom={y_end}, height={height}, "
            f"content_h={content_h}, ratio={height_ratio:.3f}, "
            f"row={slot_row}, col={slot_col}, "
            f"debug_file={debug_image_filename}",
            #file=sys.stderr,
        )

    # Height-based thresholds for left-column slots.
    if slot_row == 0:
        # Top-left: calibrated from ad-slot0 data
        if height_ratio >= 0.70:
            return 4
        elif height_ratio >= 0.56:
            return 3
        elif height_ratio >= 0.48:
            return 2
        else:
            return 1
    else:  # bottom-left (slot 2)
        if height_ratio >= 0.85:
            return 4
        elif height_ratio >= 0.65:
            return 3
        elif height_ratio >= 0.45:
            return 2
        else:
            return 1



# ── Step 6 - Assemble JSON ──────────────────────────────────────────────────


def build_board_obj(
    board_idx: int,
    cell_slots: Dict[int, Dict[int, Tuple[str, int]]],
) -> Dict[str, Any]:
    """Convert detected cubes for one board into the JSON sub-structure."""
    board_obj: Dict[str, Any] = {}
    for cell_idx in sorted(cell_slots):
        slots = cell_slots[cell_idx]
        if not slots:
            continue
        slots_obj: Dict[str, Any] = {}
        for slot_idx in sorted(slots):
            color, size = slots[slot_idx]
            slot_id = f"{board_idx}{cell_idx}{slot_idx}{color}{size}"
            slots_obj[str(slot_idx)] = {
                "id": slot_id,
                "color": color,
                "size": size,
            }
        if slots_obj:
            board_obj[str(cell_idx)] = {"slots": slots_obj}
    return board_obj


def build_stage_json(
    board_data: List[Dict[int, Dict[int, Tuple[str, int]]]]
) -> Dict[str, Any]:
    """Combine all four boards into the final stage JSON."""
    boards = [build_board_obj(i + 1, board_data[i]) for i in range(3)]
    target = build_board_obj(4, board_data[3])
    return {"boards": boards, "targetBoard": target}


# ── Main pipeline ───────────────────────────────────────────────────────────


def parse_stage(image_path: str) -> Dict[str, Any]:
    """Full pipeline: image path  ->  stage JSON dict."""
    img = cv2.imread(image_path)
    if img is None:
        raise FileNotFoundError(f"Cannot load image: {image_path}")

    # 1. Preprocess
    img = preprocess(img)

    # 2. Detect boards
    vertices_list = detect_boards(img)

    # 3-5. Process each board
    board_data: List[Dict[int, Dict[int, Tuple[str, int]]]] = []

    for board_idx, vertices in enumerate(vertices_list):
        warped, top_margin, left_margin = warp_diamond_to_square(
            img, vertices, BOARD_WARP_SIZE
        )
        debug_save(f"06_board{board_idx + 1}_warped", warped)

        cells = extract_cells(warped, top_margin, left_margin)
        cell_data: Dict[int, Dict[int, Tuple[str, int]]] = {}

        for cell_idx, (cell_img, cy_off, cx_off) in cells.items():
            debug_save(
                f"07_b{board_idx + 1}_c{cell_idx}", cell_img
            )
            # Content area only (bottom-right portion) for slot extraction
            content_img = cell_img[cy_off:, cx_off:]
            slots = extract_slots(content_img)
            slot_data: Dict[int, Tuple[str, int]] = {}

            for slot_idx, slot_img in slots.items():
                debug_slot_name = f"08_b{board_idx + 1}_c{cell_idx}_s{slot_idx}"
                debug_save(
                    debug_slot_name,
                    slot_img,
                )
                result = None
                try:
                    if SIZE_RECOGNITION_STRATEGY == "top_height":
                        color = detect_slot_color(
                            cell_img, cy_off, cx_off,
                            slot_idx,
                            f"{debug_slot_name}.png",
                        )
                        if color is not None:
                            sz = size_by_top(
                                cell_img, cy_off, cx_off,
                                slot_idx, color,
                                f"{debug_slot_name}.png",
                            )
                            result = (color, sz)
                    else:
                        result = classify_slot(
                            slot_img, f"{debug_slot_name}.png"
                        )
                except DetectionUncertaintyError as exc:
                    print(
                        "Uncertain detection at "
                        f"board={board_idx + 1}, cell={cell_idx}, slot={slot_idx}: {exc}"
                    )
                if result is not None:
                    slot_data[slot_idx] = result

            if slot_data:
                cell_data[cell_idx] = slot_data

        board_data.append(cell_data)

    # 6. Build JSON
    return build_stage_json(board_data)


# ── CLI entry-point ─────────────────────────────────────────────────────────


def main() -> None:
    if len(sys.argv) < 2:
        print(
            "Usage: python parse_stage.py <image_path> [--debug]",
            #file=sys.stderr,
        )
        sys.exit(1)

    image_path = sys.argv[1]

    global DEBUG, DEBUG_DIR
    if "--debug" in sys.argv:
        DEBUG = True
        DEBUG_DIR = Path(image_path).parent / "debug_output"
        # ensure directory exists then remove any top-level files
        DEBUG_DIR.mkdir(exist_ok=True)
        for child in DEBUG_DIR.iterdir():
            try:
                if child.is_file():
                    child.unlink()
            except Exception:
                # ignore failures (e.g. permissions) to avoid disrupting debug run
                pass
        print(
            f"Debug images will be saved to: {DEBUG_DIR}", 
            #file=sys.stderr
        )

    try:
        result = parse_stage(image_path)
        print(json.dumps(result, indent=2))
    except Exception as exc:
        print(json.dumps({"error": str(exc)}), 
              #file=sys.stderr
        )
        sys.exit(1)


if __name__ == "__main__":
    main()
