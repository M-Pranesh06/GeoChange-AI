from io import BytesIO
from pathlib import Path
import uuid

from fastapi.testclient import TestClient
import numpy as np
from PIL import Image

from app.database import AnalysisStore
from app.main import app

client = TestClient(app)


def _make_png(arr: np.ndarray) -> bytes:
    img = Image.fromarray(arr, mode="RGB")
    buf = BytesIO()
    img.save(buf, format="PNG")
    return buf.getvalue()


def _run_sample_analyze(before_val: int = 20, after_val: int = 200) -> dict:
    before_arr = np.full((48, 48, 3), before_val, dtype=np.uint8)
    after_arr = np.full((48, 48, 3), before_val, dtype=np.uint8)
    after_arr[8:20, 8:24] = (after_val, after_val, after_val)

    res = client.post(
        "/api/analyze",
        files={
            "before_image": ("scene_before.png", _make_png(before_arr), "image/png"),
            "after_image": ("scene_after.png", _make_png(after_arr), "image/png"),
        },
        data={"threshold": "30"},
    )
    assert res.status_code == 200
    return res.json()


def test_history_starts_empty() -> None:
    res = client.get("/api/history")
    assert res.status_code == 200
    payload = res.json()
    assert payload["items"] == []
    assert payload["total"] == 0


def test_analyze_persists_record_and_lists_newest_first() -> None:
    first = _run_sample_analyze(before_val=10, after_val=180)
    second = _run_sample_analyze(before_val=30, after_val=230)

    uuid.UUID(first["analysis_id"])
    uuid.UUID(second["analysis_id"])

    list_res = client.get("/api/history")
    assert list_res.status_code == 200
    data = list_res.json()
    assert data["total"] == 2
    assert len(data["items"]) == 2
    assert data["items"][0]["analysis_id"] == second["analysis_id"]
    assert data["items"][1]["analysis_id"] == first["analysis_id"]
    assert data["items"][0]["method"] == "opencv-absdiff"
    assert data["items"][0]["status"] == "completed"
    assert data["items"][0]["artifacts_available"] is True


def test_get_single_record_and_serve_artifacts() -> None:
    created = _run_sample_analyze()
    aid = created["analysis_id"]

    detail_res = client.get(f"/api/history/{aid}")
    assert detail_res.status_code == 200
    detail = detail_res.json()
    assert detail["analysis_id"] == aid
    assert detail["before_filename"] == "scene_before.png"
    assert detail["after_filename"] == "scene_after.png"
    assert detail["processed_dimensions"] == {"width": 48, "height": 48}
    assert detail["metrics"]["changed_pixels"] == 12 * 16
    assert detail["metrics"]["total_pixels"] == 48 * 48
    assert detail["image_urls"] is not None

    for key in ("before_image", "after_image", "difference_map", "binary_mask", "red_overlay"):
        img_res = client.get(detail["image_urls"][key])
        assert img_res.status_code == 200
        assert img_res.headers["content-type"] == "image/png"
        assert img_res.content[:4] == b"\x89PNG"


def test_delete_record_removes_row_and_artifacts(isolated_store: AnalysisStore) -> None:
    created = _run_sample_analyze()
    aid = created["analysis_id"]
    artifact_dir = isolated_store.outputs_dir / aid
    assert artifact_dir.is_dir()

    del_res = client.delete(f"/api/history/{aid}")
    assert del_res.status_code == 200
    assert del_res.json() == {"status": "deleted", "analysis_id": aid}
    assert not artifact_dir.exists()

    assert client.get(f"/api/history/{aid}").status_code == 404
    assert client.delete(f"/api/history/{aid}").status_code == 404


def test_history_validation_errors() -> None:
    assert client.get("/api/history/not-a-uuid").status_code == 400
    assert client.delete("/api/history/../../etc/passwd").status_code in (400, 404)

    missing_id = str(uuid.uuid4())
    assert client.get(f"/api/history/{missing_id}").status_code == 404
    assert client.get(f"/api/history/{missing_id}/images/bad_layer").status_code == 400
    assert client.get(f"/api/history/{missing_id}/images/red_overlay").status_code == 404


def test_artifact_retention_prunes_oldest_folders(tmp_path: Path) -> None:
    bounded_store = AnalysisStore(
        db_path=tmp_path / "bounded.db",
        outputs_dir=tmp_path / "bounded_outputs",
        retention_limit=2,
    )
    bounded_store.initialize()
    app.state.store = bounded_store

    r1 = _run_sample_analyze()
    r2 = _run_sample_analyze()
    r3 = _run_sample_analyze()

    list_res = client.get("/api/history")
    assert list_res.status_code == 200
    data = list_res.json()
    assert data["total"] == 3
    assert data["retention_limit"] == 2

    # Newest 2 retain disk artifacts; oldest has metadata kept but artifacts pruned.
    assert not (bounded_store.outputs_dir / r1["analysis_id"]).exists()
    assert (bounded_store.outputs_dir / r2["analysis_id"]).is_dir()
    assert (bounded_store.outputs_dir / r3["analysis_id"]).is_dir()

    oldest_detail = client.get(f"/api/history/{r1['analysis_id']}").json()
    assert oldest_detail["artifacts_available"] is False
    assert oldest_detail["image_urls"] is None
    assert oldest_detail["metrics"]["changed_pixels"] == 12 * 16


def test_cors_allows_delete_preflight() -> None:
    res = client.options(
        f"/api/history/{uuid.uuid4()}",
        headers={
            "Origin": "http://localhost:5173",
            "Access-Control-Request-Method": "DELETE",
        },
    )
    assert res.status_code == 200
    assert "DELETE" in res.headers.get("access-control-allow-methods", "")


def test_download_pdf_report_with_and_without_artifacts(tmp_path: Path) -> None:
    bounded_store = AnalysisStore(
        db_path=tmp_path / "report.db",
        outputs_dir=tmp_path / "report_outputs",
        retention_limit=1,
    )
    bounded_store.initialize()
    app.state.store = bounded_store

    older = _run_sample_analyze()
    newer = _run_sample_analyze()

    # Newer record has retained PNG artifacts
    res_new = client.get(f"/api/history/{newer['analysis_id']}/report")
    assert res_new.status_code == 200
    assert res_new.headers["content-type"] == "application/pdf"
    assert res_new.content.startswith(b"%PDF-")
    assert "attachment;" in res_new.headers.get("content-disposition", "")

    # Older record had its artifacts pruned by retention=1, still generates valid PDF
    res_old = client.get(f"/api/history/{older['analysis_id']}/report")
    assert res_old.status_code == 200
    assert res_old.headers["content-type"] == "application/pdf"
    assert res_old.content.startswith(b"%PDF-")

    # Validation & missing record errors
    assert client.get("/api/history/not-a-uuid/report").status_code == 400
    assert client.get(f"/api/history/{uuid.uuid4()}/report").status_code == 404


def test_openapi_and_lifespan_expose_all_history_endpoints(tmp_path: Path) -> None:
    app.state.store = None
    fresh_db = tmp_path / "lifespan.db"
    fresh_out = tmp_path / "lifespan_out"

    import os
    prev_db = os.environ.get("GEOCHANGE_DB_PATH")
    prev_out = os.environ.get("GEOCHANGE_OUTPUTS_DIR")
    os.environ["GEOCHANGE_DB_PATH"] = str(fresh_db)
    os.environ["GEOCHANGE_OUTPUTS_DIR"] = str(fresh_out)
    try:
        with TestClient(app) as lifespan_client:
            assert fresh_db.is_file()
            schema = lifespan_client.get("/openapi.json").json()
            paths = schema["paths"]
            assert "/api/health" in paths
            assert "/api/analyze" in paths
            assert "/api/history" in paths
            assert "/api/history/{analysis_id}" in paths
            assert "get" in paths["/api/history/{analysis_id}"]
            assert "delete" in paths["/api/history/{analysis_id}"]
            assert "/api/history/{analysis_id}/images/{layer}" in paths
    finally:
        if prev_db is None:
            os.environ.pop("GEOCHANGE_DB_PATH", None)
        else:
            os.environ["GEOCHANGE_DB_PATH"] = prev_db
        if prev_out is None:
            os.environ.pop("GEOCHANGE_OUTPUTS_DIR", None)
        else:
            os.environ["GEOCHANGE_OUTPUTS_DIR"] = prev_out

