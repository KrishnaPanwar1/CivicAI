"""Apply reviewed Alembic migrations to the configured database.

This helper never seeds demo accounts or records. It requires both an explicit
flag and a typed confirmation before it can modify a database.
"""

from __future__ import annotations

import argparse
import subprocess
import sys
from pathlib import Path


def main() -> int:
    parser = argparse.ArgumentParser(
        description="Apply CivicAI Alembic migrations; no demo data is inserted."
    )
    parser.add_argument(
        "--apply",
        action="store_true",
        help="request the explicit confirmation prompt before applying migrations",
    )
    args = parser.parse_args()

    if not args.apply:
        print(
            "No database changes were made. Review the migration files and the current "
            "database schema first. Use --apply only after approving the exact changes."
        )
        return 0

    confirmation = input(
        "This will apply Alembic migrations to DATABASE_URL. Type APPLY to continue: "
    )
    if confirmation != "APPLY":
        print("Confirmation did not match; no database changes were made.")
        return 2

    backend_dir = Path(__file__).resolve().parents[1] / "backend"
    result = subprocess.run(
        [
            sys.executable,
            "-m",
            "alembic",
            "-c",
            "alembic.ini",
            "upgrade",
            "head",
        ],
        cwd=backend_dir,
        capture_output=True,
        text=True,
        check=False,
    )
    if result.returncode:
        print(
            f"Alembic migration failed with exit code {result.returncode}. "
            "Review the local migration output; this helper does not print database credentials."
        )
        return result.returncode
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
