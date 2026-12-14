# GeoChange AI — Frontend

Frontend web application for **GeoChange AI**, an AI-powered satellite image change detection dashboard built with React, TypeScript, and Vite.

> **Current Status:** Connected to the FastAPI OpenCV backend (`GET /api/health` and `POST /api/analyze`) for classical pixel-difference change detection (`cv2.absdiff`, binary mask, red overlay, and pixel-change percentage). Deep-learning U-Net inference will be integrated in a later phase.

## Prerequisites

- **Node.js** 18+ (recommended: Node 20 LTS or newer)
- **npm** (included with Node.js)

## Getting Started

Run all commands from the `frontend/` directory:

```bash
cd frontend
npm install
npm run dev
```

Vite will start the local development server and print the local URL (typically `http://localhost:5173`).

## Available Scripts

| Command | Description |
| --- | --- |
| `npm run dev` | Start the Vite development server with hot module replacement |
| `npm run build` | Type-check with TypeScript (`tsc -b`) and build production assets (`vite build`) |
| `npm run lint` | Run Oxlint across the frontend codebase |
| `npm run preview` | Serve the production build locally for verification |

## Features Implemented

- **Responsive Geospatial Dashboard:** Dark navy/slate interface with persistent desktop sidebar (`Overview`, `New Analysis`, `Analysis History`, `Settings`) and mobile navigation drawer.
- **Overview Dashboard:** Summary cards, stacked land-cover change chart, and recent analyses table — all explicitly labelled as **Demonstration Data**.
- **New Analysis Workflow:**
  - Separate drag-and-drop and file-picker zones for **Before Image** and **After Image**.
  - Client-side validation for `PNG`, `JPG`, and `JPEG`, file size limits, unreadable/corrupt image detection, and dimension mismatch warnings.
  - Local image previews displaying filename, pixel dimensions, format, and size, with **Replace** and **Remove** actions.
  - **Analyse Changes** action sending `before_image`, `after_image`, and `threshold` (`0`–`255`) as `multipart/form-data` to `POST /api/analyze`, displaying loading states, readable errors, dimension-resize warnings, and measured pixel-change metrics.
  - Interactive **Before / After Comparison** supporting both **Slider** (drag + accessible keyboard range input) and **Side-by-Side** modes.
  - **5-Layer Results Layout:** `Before Image`, `After Image`, `Difference Map`, `Binary Change Mask`, and `Red Overlay`.
- **Analysis History:** Searchable and filterable table of sample demonstration runs with a synthetic 5-layer sample inspection preview.
- **Settings:** Configurable backend API base URL, default comparison mode, maximum upload size, dimension-mismatch warnings, and a connection test action.

## Project Structure

```text
frontend/
├── index.html
├── package.json
├── src/
│   ├── components/
│   │   ├── ChangeStatisticsChart.tsx
│   │   ├── Icons.tsx
│   │   ├── ImageComparison.tsx
│   │   ├── ImageUploadCard.tsx
│   │   ├── RecentAnalysesTable.tsx
│   │   ├── ResultsGrid.tsx
│   │   ├── Sidebar.tsx
│   │   ├── StateBanner.tsx
│   │   └── SummaryCards.tsx
│   ├── data/
│   │   └── demoData.ts
│   ├── pages/
│   │   ├── HistoryPage.tsx
│   │   ├── NewAnalysisPage.tsx
│   │   ├── OverviewPage.tsx
│   │   └── SettingsPage.tsx
│   ├── types/
│   │   └── analysis.ts
│   ├── utils/
│   │   └── imageValidation.ts
│   ├── App.tsx
│   ├── index.css
│   └── main.tsx
└── vite.config.ts
```
