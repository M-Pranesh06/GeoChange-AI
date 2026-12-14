# GeoChange AI

Satellite image change detection workspace with a **React + TypeScript + Vite** frontend and a **FastAPI + OpenCV + SQLite** backend.

> **Current Engine & Limitations:** Change detection uses classical OpenCV pixel differencing (`cv2.absdiff`, grayscale thresholding, binary change mask, red overlay, and pixel-change percentage). Resizing mismatched dimensions adjusts pixel dimensions only and does **not** geographically align or co-register images. Deep-learning U-Net training and inference on Google Colab GPU will be integrated in a later phase.

## Running Both Services (Windows PowerShell)

Open **two separate PowerShell terminals** from the project root (`Geo_change_AI/`):

### Terminal 1 — FastAPI Backend (`http://127.0.0.1:8000`)

```powershell
cd backend
.\.venv\Scripts\python.exe -m uvicorn app.main:app --reload --host 127.0.0.1 --port 8000
```

*(If setting up on a new machine first, create the venv and install packages: `python -m venv .venv`, then `.\.venv\Scripts\python.exe -m pip install -r requirements.txt`.)*

### Terminal 2 — React Frontend (`http://localhost:5173`)

```powershell
cd frontend
npm.cmd run dev
```

*(Use `npm.cmd` in PowerShell if execution policy blocks `npm.ps1`.)*

## API Endpoints

- `GET /api/health` — Backend status, active engine (`opencv-absdiff`), and model status.
- `POST /api/analyze` — Accepts `multipart/form-data` (`before_image`, `after_image`, optional `threshold` `0`–`255`), runs OpenCV change detection, persists the run in SQLite, saves PNG artifacts under `backend/outputs/<analysis_id>/`, and returns metrics + PNG base64 data URIs.
- `GET /api/history?limit=50` — Lists persisted analysis runs ordered newest first (`total`, `retention_limit`, `items`).
- `GET /api/history/{analysis_id}` — Retrieves a single saved analysis record, its metrics, warnings, and artifact URLs (if retained).
- `GET /api/history/{analysis_id}/images/{layer}` — Serves retained PNG artifacts (`before_image`, `after_image`, `difference_map`, `binary_mask`, `red_overlay`).
- `DELETE /api/history/{analysis_id}` — Deletes a saved record from SQLite and removes its retained artifact directory.

## SQLite Persistence & Artifact Retention

- **Database file:** `backend/data/geochange.db` (created automatically on startup; overridable via `GEOCHANGE_DB_PATH`).
- **Artifacts directory:** `backend/outputs/<analysis_id>/` (overridable via `GEOCHANGE_OUTPUTS_DIR`).
- **Retention policy:** Raw base64 images are **not** stored in SQLite. Fixed-name PNG outputs (`before.png`, `after.png`, `difference_map.png`, `binary_mask.png`, `red_overlay.png`) are kept on disk for the **20 most recent runs** (`DEFAULT_RETENTION_LIMIT = 20`), while older runs retain all numerical metadata and metrics in SQLite.

### `analyses` Table Schema

| Column | Type | Description |
| --- | --- | --- |
| `id` | `TEXT PRIMARY KEY` | Unique UUID for the analysis run |
| `created_at` | `TEXT NOT NULL` | UTC ISO-8601 creation timestamp |
| `before_filename` | `TEXT NOT NULL` | Sanitized Before image filename |
| `after_filename` | `TEXT NOT NULL` | Sanitized After image filename |
| `before_width` / `before_height` | `INTEGER NOT NULL` | Original Before image dimensions |
| `after_width` / `after_height` | `INTEGER NOT NULL` | Original After image dimensions |
| `processed_width` / `processed_height` | `INTEGER NOT NULL` | Processed frame dimensions |
| `resized` | `INTEGER NOT NULL` | `1` if After image was resized, else `0` |
| `warnings_json` | `TEXT NOT NULL` | JSON array of preprocessing warnings |
| `changed_pixels` | `INTEGER NOT NULL` | Count of pixels classified as changed |
| `total_pixels` | `INTEGER NOT NULL` | Total evaluated pixel count |
| `changed_percentage` | `REAL NOT NULL` | Percentage of changed pixels |
| `threshold` | `INTEGER NOT NULL` | Grayscale threshold (`0`–`255`) |
| `mean_difference` | `REAL NOT NULL` | Mean grayscale pixel difference |
| `max_difference` | `INTEGER NOT NULL` | Maximum grayscale pixel difference |
| `method` | `TEXT NOT NULL` | Processing method (`opencv-absdiff`) |
| `status` | `TEXT NOT NULL` | Run status (`completed`) |
| `has_artifacts` | `INTEGER NOT NULL` | `1` if PNG files are retained on disk |

## Testing the Endpoints

### Health Check (`GET /api/health`)

```powershell
Invoke-RestMethod -Uri http://127.0.0.1:8000/api/health
```

### Run Image Analysis (`POST /api/analyze`) & Inspect History (`GET /api/history`)

```powershell
curl.exe -X POST http://127.0.0.1:8000/api/analyze `
  -F "before_image=@path\to\before.png" `
  -F "after_image=@path\to\after.png" `
  -F "threshold=30"

Invoke-RestMethod -Uri http://127.0.0.1:8000/api/history
```

## Running Tests & Production Build

- **Backend tests (`pytest`):**
  ```powershell
  cd backend
  .\.venv\Scripts\python.exe -m pytest -v
  ```
- **Frontend lint & production build:**
  ```powershell
  cd frontend
  npm.cmd run lint
  npm.cmd run build
  ```
