from io import BytesIO

from fastapi.testclient import TestClient
import numpy as np
from PIL import Image

from app.main import app

client = TestClient(app)


def _image_bytes(arr: np.ndarray, fmt: str = "PNG") -> bytes:
    img = Image.fromarray(arr, mode="RGB")
    buf = BytesIO()
    img.save(buf, format=fmt)
    return buf.getvalue()


def test_health_endpoint() -> None:
    res = client.get("/api/health")
    assert res.status_code == 200
    data = res.json()
    assert data["status"] == "ok"
    assert data["engine"] == "opencv-absdiff"


def test_analyze_endpoint_returns_metrics_and_images() -> None:
    before_arr = np.full((60, 60, 3), 20, dtype=np.uint8)
    after_arr = np.full((60, 60, 3), 20, dtype=np.uint8)
    after_arr[10:25, 10:30] = (240, 240, 240)  # 15 * 20 = 300 / 3600 = 8.33%

    res = client.post(
        "/api/analyze",
        files={
            "before_image": ("before.png", _image_bytes(before_arr), "image/png"),
            "after_image": ("after.jpg", _image_bytes(after_arr, "JPEG"), "image/jpeg"),
        },
        data={"threshold": "30"},
    )
    assert res.status_code == 200
    payload = res.json()
    assert payload["status"] == "completed"
    assert payload["method"] == "opencv-absdiff"
    assert payload["resized"] is False
    assert payload["metrics"]["changed_pixels"] == 300
    assert payload["metrics"]["total_pixels"] == 3600
    assert payload["metrics"]["changed_percentage"] == 8.33

    for key in (
        "before_image",
        "after_image",
        "difference_map",
        "binary_mask",
        "red_overlay",
    ):
        assert payload["images"][key].startswith("data:image/png;base64,")


def test_analyze_endpoint_warns_when_dimensions_differ() -> None:
    before_arr = np.zeros((50, 50, 3), dtype=np.uint8)
    after_arr = np.zeros((75, 75, 3), dtype=np.uint8)

    res = client.post(
        "/api/analyze",
        files={
            "before_image": ("before.png", _image_bytes(before_arr), "image/png"),
            "after_image": ("after.png", _image_bytes(after_arr), "image/png"),
        },
    )
    assert res.status_code == 200
    payload = res.json()
    assert payload["resized"] is True
    assert payload["processed_dimensions"] == {"width": 50, "height": 50}
    assert any("geographically align" in w for w in payload["warnings"])


def test_analyze_endpoint_rejects_invalid_file_type() -> None:
    before_arr = np.zeros((32, 32, 3), dtype=np.uint8)
    res = client.post(
        "/api/analyze",
        files={
            "before_image": ("before.png", _image_bytes(before_arr), "image/png"),
            "after_image": ("bad.txt", b"plain text", "text/plain"),
        },
    )
    assert res.status_code == 400
    assert "Unsupported" in res.json()["detail"]


def test_analyze_endpoint_rejects_invalid_threshold() -> None:
    before_arr = np.zeros((32, 32, 3), dtype=np.uint8)
    raw = _image_bytes(before_arr)
    res = client.post(
        "/api/analyze",
        files={
            "before_image": ("before.png", raw, "image/png"),
            "after_image": ("after.png", raw, "image/png"),
        },
        data={"threshold": "300"},
    )
    assert res.status_code == 400
    assert "Threshold" in res.json()["detail"]

