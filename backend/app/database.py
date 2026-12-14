from __future__ import annotations

from contextlib import contextmanager
from dataclasses import dataclass
from datetime import datetime, timezone
import json
import os
from pathlib import Path
import shutil
import sqlite3
from typing import Iterator
import uuid

BACKEND_ROOT = Path(__file__).resolve().parent.parent
DEFAULT_DB_PATH = BACKEND_ROOT / "data" / "geochange.db"
DEFAULT_OUTPUTS_DIR = BACKEND_ROOT / "outputs"
DEFAULT_RETENTION_LIMIT = 20

ARTIFACT_FILENAMES: dict[str, str] = {
    "before_image": "before.png",
    "after_image": "after.png",
    "difference_map": "difference_map.png",
    "binary_mask": "binary_mask.png",
    "red_overlay": "red_overlay.png",
}


class InvalidAnalysisIdError(ValueError):
    """Raised when an analysis ID is not a valid UUID."""


@dataclass(frozen=True)
class StoredAnalysisRecord:
    analysis_id: str
    created_at: str
    before_filename: str
    after_filename: str
    before_width: int
    before_height: int
    after_width: int
    after_height: int
    processed_width: int
    processed_height: int
    resized: bool
    warnings: list[str]
    changed_pixels: int
    total_pixels: int
    changed_percentage: float
    threshold: int
    mean_difference: float
    max_difference: int
    method: str
    status: str
    artifacts_available: bool


def validate_uuid(analysis_id: str) -> str:
    """Validate and return a canonical UUID4 string; raises InvalidAnalysisIdError if invalid."""
    try:
        parsed = uuid.UUID(analysis_id)
    except (ValueError, TypeError, AttributeError) as exc:
        raise InvalidAnalysisIdError("Invalid analysis ID format. Expected a valid UUID.") from exc
    return str(parsed)


class AnalysisStore:
    """SQLite-backed persistence for analysis metadata and retained PNG artifacts."""

    def __init__(
        self,
        db_path: Path | None = None,
        outputs_dir: Path | None = None,
        retention_limit: int = DEFAULT_RETENTION_LIMIT,
    ) -> None:
        env_db = os.getenv("GEOCHANGE_DB_PATH")
        env_out = os.getenv("GEOCHANGE_OUTPUTS_DIR")
        self.db_path = Path(env_db) if db_path is None and env_db else (db_path or DEFAULT_DB_PATH)
        self.outputs_dir = (
            Path(env_out) if outputs_dir is None and env_out else (outputs_dir or DEFAULT_OUTPUTS_DIR)
        )
        self.retention_limit = max(0, retention_limit)

    @contextmanager
    def _connect(self) -> Iterator[sqlite3.Connection]:
        self.db_path.parent.mkdir(parents=True, exist_ok=True)
        conn = sqlite3.connect(self.db_path)
        conn.row_factory = sqlite3.Row
        try:
            yield conn
            conn.commit()
        except Exception:
            conn.rollback()
            raise
        finally:
            conn.close()

    def initialize(self) -> None:
        """Create database tables and output directory if they do not exist."""
        self.outputs_dir.mkdir(parents=True, exist_ok=True)
        with self._connect() as conn:
            conn.execute(
                """
                CREATE TABLE IF NOT EXISTS analyses (
                    id TEXT PRIMARY KEY,
                    created_at TEXT NOT NULL,
                    before_filename TEXT NOT NULL,
                    after_filename TEXT NOT NULL,
                    before_width INTEGER NOT NULL,
                    before_height INTEGER NOT NULL,
                    after_width INTEGER NOT NULL,
                    after_height INTEGER NOT NULL,
                    processed_width INTEGER NOT NULL,
                    processed_height INTEGER NOT NULL,
                    resized INTEGER NOT NULL,
                    warnings_json TEXT NOT NULL,
                    changed_pixels INTEGER NOT NULL,
                    total_pixels INTEGER NOT NULL,
                    changed_percentage REAL NOT NULL,
                    threshold INTEGER NOT NULL,
                    mean_difference REAL NOT NULL,
                    max_difference INTEGER NOT NULL,
                    method TEXT NOT NULL,
                    status TEXT NOT NULL,
                    has_artifacts INTEGER NOT NULL DEFAULT 1
                )
                """
            )
            conn.execute(
                """
                CREATE INDEX IF NOT EXISTS idx_analyses_created_at
                ON analyses (created_at DESC)
                """
            )

    def _artifact_dir(self, safe_id: str) -> Path:
        base = self.outputs_dir.resolve()
        candidate = (base / safe_id).resolve()
        if candidate.parent != base:
            raise InvalidAnalysisIdError("Resolved artifact path escapes outputs directory.")
        return candidate

    def _check_artifacts_on_disk(self, safe_id: str) -> bool:
        artifact_dir = self._artifact_dir(safe_id)
        if not artifact_dir.is_dir():
            return False
        return all((artifact_dir / fname).is_file() for fname in ARTIFACT_FILENAMES.values())

    def _row_to_record(self, row: sqlite3.Row) -> StoredAnalysisRecord:
        safe_id = row["id"]
        warnings = json.loads(row["warnings_json"]) if row["warnings_json"] else []
        artifacts_available = bool(row["has_artifacts"]) and self._check_artifacts_on_disk(safe_id)
        return StoredAnalysisRecord(
            analysis_id=safe_id,
            created_at=row["created_at"],
            before_filename=row["before_filename"],
            after_filename=row["after_filename"],
            before_width=int(row["before_width"]),
            before_height=int(row["before_height"]),
            after_width=int(row["after_width"]),
            after_height=int(row["after_height"]),
            processed_width=int(row["processed_width"]),
            processed_height=int(row["processed_height"]),
            resized=bool(row["resized"]),
            warnings=warnings,
            changed_pixels=int(row["changed_pixels"]),
            total_pixels=int(row["total_pixels"]),
            changed_percentage=float(row["changed_percentage"]),
            threshold=int(row["threshold"]),
            mean_difference=float(row["mean_difference"]),
            max_difference=int(row["max_difference"]),
            method=row["method"],
            status=row["status"],
            artifacts_available=artifacts_available,
        )

    def _prune_old_artifacts(self, conn: sqlite3.Connection) -> None:
        rows = conn.execute(
            """
            SELECT id FROM analyses
            WHERE has_artifacts = 1
            ORDER BY created_at DESC, rowid DESC
            """
        ).fetchall()

        if len(rows) <= self.retention_limit:
            return

        stale_ids = [row["id"] for row in rows[self.retention_limit :]]
        for stale_id in stale_ids:
            artifact_dir = self._artifact_dir(stale_id)
            if artifact_dir.exists():
                shutil.rmtree(artifact_dir, ignore_errors=True)
            conn.execute(
                "UPDATE analyses SET has_artifacts = 0 WHERE id = ?",
                (stale_id,),
            )

    def save_analysis(
        self,
        *,
        before_filename: str,
        after_filename: str,
        before_width: int,
        before_height: int,
        after_width: int,
        after_height: int,
        processed_width: int,
        processed_height: int,
        resized: bool,
        warnings: list[str],
        changed_pixels: int,
        total_pixels: int,
        changed_percentage: float,
        threshold: int,
        mean_difference: float,
        max_difference: int,
        method: str,
        status: str,
        artifact_pngs: dict[str, bytes],
    ) -> StoredAnalysisRecord:
        """Persist an analysis record in SQLite and write PNG artifacts with retention pruning."""
        self.initialize()
        analysis_id = str(uuid.uuid4())
        created_at = datetime.now(timezone.utc).isoformat()
        artifact_dir = self._artifact_dir(analysis_id)

        has_artifacts = self.retention_limit > 0
        if has_artifacts:
            artifact_dir.mkdir(parents=True, exist_ok=True)
            for layer_key, safe_filename in ARTIFACT_FILENAMES.items():
                png_bytes = artifact_pngs[layer_key]
                (artifact_dir / safe_filename).write_bytes(png_bytes)

        with self._connect() as conn:
            conn.execute(
                """
                INSERT INTO analyses (
                    id, created_at, before_filename, after_filename,
                    before_width, before_height, after_width, after_height,
                    processed_width, processed_height, resized, warnings_json,
                    changed_pixels, total_pixels, changed_percentage,
                    threshold, mean_difference, max_difference,
                    method, status, has_artifacts
                ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
                """,
                (
                    analysis_id,
                    created_at,
                    before_filename,
                    after_filename,
                    before_width,
                    before_height,
                    after_width,
                    after_height,
                    processed_width,
                    processed_height,
                    1 if resized else 0,
                    json.dumps(warnings),
                    changed_pixels,
                    total_pixels,
                    changed_percentage,
                    threshold,
                    mean_difference,
                    max_difference,
                    method,
                    status,
                    1 if has_artifacts else 0,
                ),
            )
            self._prune_old_artifacts(conn)
            row = conn.execute(
                "SELECT * FROM analyses WHERE id = ?",
                (analysis_id,),
            ).fetchone()

        assert row is not None
        return self._row_to_record(row)

    def list_analyses(self, limit: int = 50) -> tuple[list[StoredAnalysisRecord], int]:
        """Return newest-first history records and total count."""
        self.initialize()
        with self._connect() as conn:
            total_row = conn.execute("SELECT COUNT(*) AS cnt FROM analyses").fetchone()
            total = int(total_row["cnt"]) if total_row else 0
            rows = conn.execute(
                """
                SELECT * FROM analyses
                ORDER BY created_at DESC, rowid DESC
                LIMIT ?
                """,
                (limit,),
            ).fetchall()

        return [self._row_to_record(row) for row in rows], total

    def get_analysis(self, analysis_id: str) -> StoredAnalysisRecord | None:
        """Retrieve a single analysis record by UUID."""
        safe_id = validate_uuid(analysis_id)
        self.initialize()
        with self._connect() as conn:
            row = conn.execute(
                "SELECT * FROM analyses WHERE id = ?",
                (safe_id,),
            ).fetchone()
        if row is None:
            return None
        return self._row_to_record(row)

    def get_artifact_path(self, analysis_id: str, layer: str) -> Path | None:
        """Return a safe PNG artifact path for an allowlisted layer name."""
        safe_id = validate_uuid(analysis_id)
        safe_filename = ARTIFACT_FILENAMES.get(layer)
        if safe_filename is None:
            return None
        artifact_path = self._artifact_dir(safe_id) / safe_filename
        if not artifact_path.is_file():
            return None
        return artifact_path

    def delete_analysis(self, analysis_id: str) -> bool:
        """Delete a history record and its disk artifacts; returns True if found."""
        safe_id = validate_uuid(analysis_id)
        self.initialize()
        with self._connect() as conn:
            cursor = conn.execute("DELETE FROM analyses WHERE id = ?", (safe_id,))
            deleted = cursor.rowcount > 0

        if deleted:
            artifact_dir = self._artifact_dir(safe_id)
            if artifact_dir.exists():
                shutil.rmtree(artifact_dir, ignore_errors=True)
        return deleted

