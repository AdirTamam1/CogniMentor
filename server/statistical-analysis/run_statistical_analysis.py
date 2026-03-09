import json
from collections import Counter, defaultdict
from pathlib import Path
from statistics import mean


ROOT = Path(__file__).resolve().parents[2]
ANALYSIS_DIR = ROOT / "server" / "statistical-analysis"
PARTICIPANTS_PATH = ANALYSIS_DIR / "participants-collection.json"
OUTPUT_PATH = ANALYSIS_DIR / "analysis-summary.json"


def load_json(path: Path):
    if not path.exists():
        return []
    text = path.read_text(encoding="utf-8").strip()
    if not text:
        return []
    try:
        data = json.loads(text)
        return data if isinstance(data, list) else []
    except json.JSONDecodeError:
        return []


def diagnosis_profile(diagnoses):
    normalized = {str(item).strip().upper() for item in (diagnoses or [])}
    has_adhd = "ADHD" in normalized
    has_sld = "SLD-RD" in normalized or "SLD-WD" in normalized or "SLD_WD" in normalized
    if has_adhd and has_sld:
        return "ADHD_PLUS_SLD"
    if has_adhd:
        return "ADHD_ONLY"
    return "OTHER"


def contingency(participants, row_key):
    rows = sorted({str(p.get(row_key, "UNKNOWN")) for p in participants})
    groups = sorted({str(p.get("group", "UNKNOWN")) for p in participants})
    matrix = []
    for row in rows:
        matrix.append(
            [
                sum(
                    1
                    for p in participants
                    if str(p.get(row_key, "UNKNOWN")) == row and str(p.get("group", "UNKNOWN")) == group
                )
                for group in groups
            ]
        )
    return {"rows": rows, "columns": groups, "observed": matrix}


def main():
    participants = load_json(PARTICIPANTS_PATH)
    participants = [p for p in participants if isinstance(p, dict)]

    by_group = defaultdict(list)
    for participant in participants:
        by_group[str(participant.get("group", "UNKNOWN"))].append(participant)

    group_counts = {group: len(items) for group, items in by_group.items()}
    age_means = {
        group: round(mean([p.get("age") for p in items if isinstance(p.get("age"), (int, float))]), 4)
        if any(isinstance(p.get("age"), (int, float)) for p in items)
        else None
        for group, items in by_group.items()
    }
    diagnosis_counts = Counter(diagnosis_profile(p.get("diagnoses")) for p in participants)

    summary = {
        "generatedFrom": str(PARTICIPANTS_PATH.relative_to(ROOT)),
        "totals": {"participants": len(participants)},
        "preliminaryTests": {
            "genderByGroup": contingency(participants, "gender"),
            "diagnosisByGroup": contingency(
                [{**p, "diagnosisProfile": diagnosis_profile(p.get("diagnoses"))} for p in participants],
                "diagnosisProfile",
            ),
            "sesByGroup": contingency(participants, "ses"),
        },
        "descriptives": {
            "participantsPerGroup": group_counts,
            "meanAgePerGroup": age_means,
            "diagnosisProfileCounts": dict(diagnosis_counts),
        },
        "notAvailableInCurrentCollections": [
            "EEG theta/alpha/beta/gamma amplitudes",
            "Repeated-measures ANCOVA inputs for pre/post neurofunctional outcomes",
            "FWI-Heb self-regulation, ADHD symptom, and emotion scale outcomes",
            "Factor-analysis/Cronbach inputs for fidelity questionnaire items",
        ],
    }

    OUTPUT_PATH.write_text(
        json.dumps(summary, ensure_ascii=False, indent=2),
        encoding="utf-8",
    )
    print(f"Wrote {OUTPUT_PATH}")


if __name__ == "__main__":
    main()
