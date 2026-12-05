# dash-capstone API

FastAPI + PostgreSQL auth scaffold.

## Local

```bash
cp .env.example .env
docker compose up -d db   # from repo root; DB on localhost:5433 (avoids host Postgres on 5432)

cd backend
python -m venv .venv
# Git Bash / macOS / Linux:
source .venv/Scripts/activate   # Windows Git Bash
# source .venv/bin/activate     # macOS / Linux
# .venv\Scripts\activate       # Windows cmd/PowerShell

pip install -r requirements.txt   # same as: pip install -e ".[dev]"
alembic upgrade head
python -m scripts.seed
uvicorn app.main:app --reload
```

API: http://localhost:8000 — docs: /docs

Seed default: `admin@example.com` / `adminadmin`

## Data uji Sim Kur (multi-template)

Korpus 11 workbook ada di `tests/fixtures/simkur/` (3 export asli berisi nilai seeder, 7 template
tiruan Dosen A–G, 1 file buatan AI). Ekspektasinya di `manifest.json`.

```bash
# isi nilai acak ke export Sim Kur yang masih kosong (rumus Total & sheet lain tidak disentuh)
python -m scripts.seed_simkur_templates fill ../tmp/simkur-samples/nilai_kelas__SI2514011_2026-12-04.xlsx \
    --out tmp/dmjk-terisi.xlsx --seed 7 [--blank-rate 0.1] [--zero-rate 0.02]

# bangkitkan ulang template tiruan Dosen A–G
python -m scripts.seed_simkur_templates generate --out-dir tests/fixtures/simkur --seed 42

pytest tests/test_simkur_multi_template.py -q
```

## Pemetaan DEMO (DMJK + Kapita Selekta)

Data DEMO, bukan pemetaan resmi prodi (judul CPMK diawali `[DEMO]`, status mata kuliah `ESTIMASI`).

```bash
python -m scripts.seed_demo_mapping              # SI2514011 + SI2515055
python -m scripts.seed_demo_mapping --with-pemweb  # + SI2514024
```
