# GeoChange AI — Backend

FastAPI + OpenCV backend for **GeoChange AI**, providing satellite image validation and classical pixel-level change detection (`cv2.absdiff`, thresholding, binary mask, red overlay, and pixel-change percentage).

> **Note on Analysis Engine:** This backend currently performs deterministic OpenCV pixel-difference analysis (`opencv-absdiff`). Deep-learning U-Net model training and inference will be integrated in a later phase.

## Setup & Running (Windows PowerShell)

```powershell
cd backend
python -m venv .venv
.\.venv\Scripts\Activate.ps1
pip install -r requirements.txt
uvicorn app.main:app --reload --host 127.0.0.1 --port 8000
```

*(If PowerShell blocks `Activate.ps1`, run commands directly with `.\.venv\Scripts\python.exe -m uvicorn app.main:app --reload --host 127.0.0.1 --port 8000`.)*

## API Endpoints

- `GET /api/health` — Returns backend status and active analysis engine metadata.
- `POST /api/analyze` — Accepts `multipart/form-data` with `before_image`, `after_image` (`PNG`, `JPG`, `JPEG`), and optional `threshold` (`0`–`255`, default `30`). Returns processed PNG data URIs (`before_image`, `after_image`, `difference_map`, `binary_mask`, `red_overlay`), dimensions, warnings, and pixel metrics.
- Interactive OpenAPI docs: `http://127.0.0.1:8000/docs`

## Running Tests

```powershell
cd backend
.\.venv\Scripts\python.exe -m pytest
```

