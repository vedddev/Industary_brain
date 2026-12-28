"""Fictional industrial documents that a user can load to try the app out."""
from __future__ import annotations

from functools import lru_cache
from pathlib import Path

from src.ingest import fingerprint

SAMPLES_DIR = Path(__file__).resolve().parents[1] / "samples"

_PUMP = {"plant": ["Sample Plant"], "machine": ["P-101"]}
SAMPLES: dict[str, dict[str, list[str]]] = {
    "SAMPLE - Pump P-101 manual.pdf": {**_PUMP, "type": ["manual"]},
    "SAMPLE - Pump P-101 lockout SOP.md": {**_PUMP, "type": ["sop"]},
    "SAMPLE - Pump P-101 maintenance log.csv": {**_PUMP, "type": ["maintenance_log"]},
    "SAMPLE - Pump house safety report.txt": {"plant": ["Sample Plant"], "machine": ["P-101", "P-102"], "type": ["safety_report"]},
}


@lru_cache(maxsize=1)
def sample_doc_ids() -> dict[str, str]:
    """Content fingerprint -> file name. Lets the UI mark samples without storing a flag."""
    return {fingerprint(SAMPLES_DIR / name): name for name in SAMPLES}
