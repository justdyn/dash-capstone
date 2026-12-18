"""Entrypoint container production: cek env, migrasi database, buat admin awal, jalankan API.

Dipanggil lewat Advanced > Run Command di Dokploy (python -m scripts.start). Aman dijalankan berulang kali (setiap deploy/restart).
"""

import os
import subprocess
import sys


def _database_url(raw: str) -> str:
    """Dokploy memberi `postgresql://`; driver yang terpasang di image adalah psycopg 3."""
    for prefix in ("postgresql://", "postgres://"):
        if raw.startswith(prefix):
            return "postgresql+psycopg://" + raw.removeprefix(prefix)
    return raw


def main() -> None:
    if len(os.environ.get("SECRET_KEY", "")) < 32:
        sys.exit("SECRET_KEY wajib diisi, minimal 32 karakter.")
    url = _database_url(os.environ.get("DATABASE_URL", "").strip())
    if not url:
        sys.exit("DATABASE_URL wajib diisi.")
    if "%" in url:
        sys.exit("Password database hanya boleh huruf dan angka (DATABASE_URL berisi '%').")
    os.environ["DATABASE_URL"] = url

    subprocess.run(["alembic", "upgrade", "head"], check=True)
    # Tanpa SEED_PASSWORD, admin tidak dibuat: password bawaan tidak boleh aktif di server publik.
    if os.environ.get("SEED_PASSWORD"):
        subprocess.run([sys.executable, "-m", "scripts.seed"], check=True)

    port = os.environ.get("PORT", "8000")
    os.execvp("uvicorn", ["uvicorn", "app.main:app", "--host", "0.0.0.0", "--port", port])


if __name__ == "__main__":
    main()
