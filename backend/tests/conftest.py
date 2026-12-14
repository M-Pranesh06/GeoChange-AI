from pathlib import Path
import pytest

from app.database import AnalysisStore
from app.main import app


@pytest.fixture(autouse=True)
def isolated_store(tmp_path: Path) -> AnalysisStore:
    store = AnalysisStore(
        db_path=tmp_path / "test_geochange.db",
        outputs_dir=tmp_path / "outputs",
        retention_limit=20,
    )
    store.initialize()
    app.state.store = store
    return store

