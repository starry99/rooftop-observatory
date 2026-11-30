#!/usr/bin/env python3
"""Filter HYG v4.1 star catalog to apparent magnitude <= 6.5 for Three.js sky rendering."""

from __future__ import annotations

import csv
import json
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
INPUT_CSV = ROOT / "scripts" / "raw" / "hygdata_v41.csv"
OUTPUT_JSON = ROOT / "apps" / "web" / "public" / "data" / "stars_mag65.json"

MAX_MAG = 6.5


def parse_float(value: str, default: float = 0.0) -> float:
    try:
        return float(value) if value != "" else default
    except ValueError:
        return default


def main() -> None:
    if not INPUT_CSV.exists():
        raise FileNotFoundError(f"Missing input catalog: {INPUT_CSV}")

    stars: list[list[float]] = []
    named: list[dict[str, object]] = []

    with INPUT_CSV.open("r", encoding="utf-8", newline="") as f:
        reader = csv.DictReader(f)
        for row in reader:
            if row.get("id") == "0" or row.get("proper") == "Sol":
                continue

            mag_str = row.get("mag", "")
            if not mag_str:
                continue
            mag = parse_float(mag_str, 99.0)
            if mag > MAX_MAG:
                continue

            ra_hours = parse_float(row.get("ra", ""))
            ra_deg = round(ra_hours * 15.0, 4)
            dec_deg = round(parse_float(row.get("dec", "")), 4)
            ci = round(parse_float(row.get("ci", ""), 0.6), 2)
            mag_rounded = round(mag, 2)

            stars.append([ra_deg, dec_deg, mag_rounded, ci])

            proper = (row.get("proper") or "").strip()
            if proper:
                named.append(
                    {
                        "name": proper,
                        "con": (row.get("con") or "").strip(),
                        "ra": ra_deg,
                        "dec": dec_deg,
                        "mag": mag_rounded,
                        "ci": ci,
                    }
                )

    stars.sort(key=lambda s: s[2])
    named.sort(key=lambda s: float(s["mag"]))  # type: ignore[arg-type]

    OUTPUT_JSON.parent.mkdir(parents=True, exist_ok=True)
    payload = {
        "meta": {
            "source": "HYG v4.1",
            "maxMag": MAX_MAG,
            "count": len(stars),
            "namedCount": len(named),
            "tupleFormat": ["raDeg", "decDeg", "mag", "bvColorIndex"],
        },
        "stars": stars,
        "named": named,
    }

    with OUTPUT_JSON.open("w", encoding="utf-8") as f:
        json.dump(payload, f, separators=(",", ":"), ensure_ascii=False)

    size_kb = OUTPUT_JSON.stat().st_size / 1024
    print(f"Filtered {len(stars)} stars (mag <= {MAX_MAG}), {len(named)} named stars -> {OUTPUT_JSON} ({size_kb:.1f} KB)")


if __name__ == "__main__":
    main()
