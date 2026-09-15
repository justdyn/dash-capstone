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
