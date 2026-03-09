from __future__ import annotations

import json
import subprocess
import sys
from pathlib import Path

import pytest

HERE = Path(__file__).resolve().parent
SCRIPT = HERE.parent / "parse_stage.py"

DATA = [
    ("single-stage.png", "single-stage-example.json"),
    ("single-stage2.png", "single-stage2-example.json"),
    ("single-stage3.png", "single-stage3-example.json"),
]


def _extract_json_from_stdout(stdout_text: str) -> dict:
    """Return the trailing JSON object from stdout that may include debug prints."""
    start = stdout_text.find("{")
    end = stdout_text.rfind("}")
    if start == -1 or end == -1 or end < start:
        raise json.JSONDecodeError("No JSON object found in stdout", stdout_text, 0)
    return json.loads(stdout_text[start : end + 1])


def run_script(image_path: Path):
    proc = subprocess.run(
        [sys.executable, str(SCRIPT), str(image_path)],
        stdout=subprocess.PIPE,
        stderr=subprocess.PIPE,
        cwd=str(SCRIPT.parent),
    )

    if proc.returncode != 0:
        raise RuntimeError(
            f"parse_stage.py failed for {image_path}\n" + proc.stderr.decode(errors="replace")
        )

    out = proc.stdout.decode(errors="replace")
    try:
        return _extract_json_from_stdout(out)
    except json.JSONDecodeError as e:
        raise RuntimeError(
            f"Invalid JSON from parse_stage.py for {image_path}: {e}\nstdout:\n{out}\nstderr:\n{proc.stderr.decode(errors='replace')}"
        )


@pytest.mark.parametrize("image_name,expected_name", DATA)
def test_parse_stage_boards_equal(image_name: str, expected_name: str):
    img = HERE / image_name
    expected_file = HERE / expected_name
    assert img.exists(), f"Test image missing: {img}"
    assert expected_file.exists(), f"Expected JSON missing: {expected_file}"

    actual = run_script(img)
    with expected_file.open("r", encoding="utf-8") as fh:
        expected = json.load(fh)

    actual_parsed = actual.get("parsed", actual)
    expected_parsed = expected.get("parsed", expected)

    assert "boards" in actual_parsed, f"Missing 'parsed.boards' in parser output for {img}"
    assert "boards" in expected_parsed, (
        f"Missing 'parsed.boards' in expected JSON for {expected_file}"
    )
    assert actual_parsed["boards"] == expected_parsed["boards"]
