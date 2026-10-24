"""Write lib/class-dashboard/dummy.json from nilai_kelas__test2.xlsx."""

import json
from pathlib import Path

from app.services.class_sheet_metrics import build

ROOT = Path(__file__).resolve().parents[2]
SOURCE = ROOT / ".docs" / "data-samples" / "nilai_kelas__test2.xlsx"
TARGET = ROOT / "lib" / "class-dashboard" / "dummy.json"


def main() -> None:
    TARGET.parent.mkdir(parents=True, exist_ok=True)
    TARGET.write_text(
        json.dumps(build(SOURCE), ensure_ascii=False, indent=2) + "\n",
        encoding="utf-8",
    )
    print(TARGET)


if __name__ == "__main__":
    main()
