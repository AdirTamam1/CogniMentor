# Upload Stage from Image

Extracts a CogniMentor stage JSON from a **PNG image** of a printed exercise.
The image must contain a single stage from the book.

---

## Prerequisites

| Requirement | Version |
|-------------|---------|
| Python      | 3.13+   |
| pip         | latest  |
| Node.js     | 18+     |
| Tesseract OCR binary | installed in PATH |

## Setup

```bash
# From the server/upload-stage-from-image directory:
pip install -r requirements.txt
```

> **Tip:** Use a virtual environment to isolate dependencies:
>
> ```bash
> python -m venv .venv
> # Windows
> .venv\Scripts\activate
> # macOS / Linux
> source .venv/bin/activate
> pip install -r requirements.txt
> ```

## Usage

### CLI

```bash
python parse_stage.py path/to/stage.png
```

The stage JSON is printed to **stdout**.

Add `--debug` to save intermediate images (masks, warped boards, cells, slots)
into a `debug_output/` folder next to the input image — useful for tuning
thresholds when processing a new batch of scans:

```bash
python parse_stage.py path/to/stage.png --debug
```

### HTTP endpoint

Start the CogniMentor server (`npm run dev` from the `server/` directory) and
POST a PNG image:

```bash
curl -X POST \
  -F "image=@path/to/stage.png" \
  http://localhost:4000/exercises/upload-from-image
```

The endpoint returns the stage JSON in the response body.

When parsing is uncertain, the response may include fields such as:

- `uncertain: true`
- `warnings: string[]`
- `error: string`

The parser still attempts to return a usable `parsed` payload structure.

Add the `?save=true` query parameter to also persist the exercise to MongoDB
(requires `session` and `step` fields in the form data):

```bash
curl -X POST \
  -F "image=@path/to/stage.png" \
  -F "session=4" \
  -F "step=1" \
  "http://localhost:4000/exercises/upload-from-image?save=true"
```

## Output format

The output matches the CogniMentor exercise format. See
[test/single-stage-example.json](test/single-stage-example.json) for a reference.

```jsonc
{
  "boards": [           // 3 source boards (left-to-right order)
    {
      "<cellIndex>": {  // "1"-"8", clockwise from 12 o'clock
        "slots": {
          "<slotIndex>": {   // "0"-"3", clockwise from 12 o'clock
            "id": "<boardIdx><cellIdx><slotIdx><colorCode><size>",
            "color": "ad|ka|tz|ya",
            "size": 1          // 1-4
          }
        }
      }
    }
  ],
  "targetBoard": { ... }  // Same structure; 4th board
}
```

### Color codes

| Code | Color |
|------|--------|
| `ad` | Red    |
| `ka` | Blue   |
| `tz` | Yellow |
| `ya` | Green  |

## Configuration

Tunable constants live at the top of `parse_stage.py`:

| Constant                    | Default | Purpose |
|-----------------------------|---------|---------|
| `STANDARDIZED_WIDTH`        | 800     | Image width after resize (px) |
| `BOARD_WARP_SIZE`           | 180     | Side length of each warped board (px) |
| `BOARD_HSV_LOW / HIGH`      | see src | HSV range for tan board frame |
| `CUBE_SATURATION_THRESHOLD` | 35      | Min saturation to detect a cube |
| `SIZE_THRESHOLDS`           | see src | Area-ratio breakpoints for size 1-4 |

For parser internals and troubleshooting in the main server context, see
`../README.md`.

## Credits

This tool is built on the following open-source libraries:

- **[OpenCV](https://opencv.org/)** — Computer vision and image processing.
  Licensed under the [Apache License 2.0](https://github.com/opencv/opencv/blob/master/LICENSE).
- **[NumPy](https://numpy.org/)** — Numerical computing for Python.
  Licensed under the [BSD 3-Clause License](https://github.com/numpy/numpy/blob/main/LICENSE.txt).
- **[Express](https://expressjs.com/)** — Fast, unopinionated web framework for Node.js.
  Licensed under the [MIT License](https://github.com/expressjs/express/blob/master/LICENSE).
- **[Multer](https://github.com/expressjs/multer)** — Middleware for handling `multipart/form-data` uploads.
  Licensed under the [MIT License](https://github.com/expressjs/multer/blob/master/LICENSE).
