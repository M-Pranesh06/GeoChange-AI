# GeoChange AI

Satellite image change detection workspace with a **React + TypeScript + Vite** frontend and a **FastAPI + OpenCV** backend.

> **Current Engine:** Classical pixel-level change detection using OpenCV (`cv2.absdiff`, grayscale thresholding, binary change mask, red overlay, and pixel-change percentage). Deep-learning U-Net model training and inference on Google Colab GPU will be integrated in a later phase.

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

## Testing the Endpoints

### 1. Health Check (`GET /api/health`)

```powershell
Invoke-RestMethod -Uri http://127.0.0.1:8000/api/health
```

### 2. Image Change Analysis (`POST /api/analyze`)

From the browser at `http://localhost:5173`, open **New Analysis**, upload a **Before Image** and **After Image** (`PNG`, `JPG`, or `JPEG`), optionally adjust the threshold (`0`–`255`), and click **Analyse Changes**.

Or test directly via PowerShell (`curl.exe`):

```powershell
curl.exe -X POST http://127.0.0.1:8000/api/analyze `
  -F "before_image=@path\to\before.png" `
  -F "after_image=@path\to\after.png" `
  -F "threshold=30"
```

## Running Tests & Production Build

- **Backend tests:** `cd backend; .\.venv\Scripts\python.exe -m pytest`
- **Frontend lint & build:** `cd frontend; npm.cmd run lint; npm.cmd run build`

