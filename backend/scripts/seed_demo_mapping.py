"""Apply the DEMO curriculum mappings for DMJK (SI2514011) and Kapita Selekta (SI2515055).

DEMO data, not the prodi's official mapping: each course is marked `ESTIMASI` and every CPMK
title starts with `[DEMO]`. Idempotent; safe before or after importing the workbooks.

  python -m scripts.seed_demo_mapping            # DMJK + Kapita Selekta
  python -m scripts.seed_demo_mapping --with-pemweb   # also the Pemrograman Web seed
"""

import argparse
from pathlib import Path

from app.core.database import SessionLocal
from app.services.curriculum_seed import DEFAULT_SEED, apply_mapping_seed

SEEDS = Path(__file__).resolve().parents[1] / "app" / "data" / "seeds"
DEMO_SEEDS = (SEEDS / "si2514011-mapping-demo.json", SEEDS / "si2515055-mapping-demo.json")


def main(argv: list[str] | None = None) -> None:
    parser = argparse.ArgumentParser(description=__doc__.split("\n\n")[0])
    parser.add_argument("--with-pemweb", action="store_true", help="also apply SI2514024 seed")
    args = parser.parse_args(argv)
    paths = ([DEFAULT_SEED] if args.with_pemweb else []) + list(DEMO_SEEDS)
    db = SessionLocal()
    try:
        for path in paths:
            result = apply_mapping_seed(db, seed_path=path)
            print(
                f"{result['course_code']}: {result['cpmk_count']} CPMK, "
                f"{result['sub_cpmk_count']} sub-CPMK, {result['components_linked']} komponen tertaut"
            )
    finally:
        db.close()


if __name__ == "__main__":
    main()
