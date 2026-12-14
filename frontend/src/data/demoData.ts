import type {
  AppSettings,
  DemoAnalysisRecord,
  DemoSummaryMetric,
} from '../types/analysis'

export const DEFAULT_APP_SETTINGS: AppSettings = {
  backendUrl: 'http://127.0.0.1:8000',
  defaultComparisonMode: 'slider',
  showDimensionWarnings: true,
  maxFileSizeMb: 25,
}

export const DEMO_SUMMARY_METRICS: DemoSummaryMetric[] = [
  {
    id: 'sample-pairs',
    label: 'Sample Image Pairs',
    value: '18',
    detail: 'Illustrative sample runs in demonstration dataset',
    tag: 'Demonstration Data',
  },
  {
    id: 'demo-changed-area',
    label: 'Mean Changed Area',
    value: '14.6%',
    detail: 'Example proportion across sample coastal & urban scenes',
    tag: 'Demonstration Data',
  },
  {
    id: 'sample-resolution',
    label: 'Reference Tile Size',
    value: '512 × 512',
    detail: 'Typical chip dimensions for change-detection workflows',
    tag: 'Demonstration Data',
  },
  {
    id: 'backend-status',
    label: 'Planned AI Phase',
    value: 'U-Net',
    detail: 'Deep-learning segmentation planned after OpenCV baseline',
    tag: 'Demonstration Data',
  },
]

export const DEMO_ANALYSIS_RECORDS: DemoAnalysisRecord[] = [
  {
    id: 'DEMO-041',
    region: 'Bengaluru Peri-Urban Corridor',
    coordinates: '13.0827° N, 77.7495° E',
    sensor: 'Sentinel-2 (Sample)',
    beforeDate: '2023-02-14',
    afterDate: '2025-02-18',
    dimensions: '1024 × 1024 px',
    changedAreaPct: 18.4,
    categoryBreakdown: { urban: 11.2, vegetation: 4.8, water: 0.5, bareSoil: 1.9 },
    status: 'Demonstration Sample',
    summary:
      'Illustrative urban expansion example showing newly cleared plots and road widening.',
  },
  {
    id: 'DEMO-040',
    region: 'Godavari Delta Shoreline',
    coordinates: '16.5721° N, 82.2218° E',
    sensor: 'Landsat-9 (Sample)',
    beforeDate: '2022-11-03',
    afterDate: '2024-11-09',
    dimensions: '1024 × 1024 px',
    changedAreaPct: 12.1,
    categoryBreakdown: { urban: 1.4, vegetation: 3.1, water: 6.2, bareSoil: 1.4 },
    status: 'Demonstration Sample',
    summary:
      'Illustrative coastal shift highlighting seasonal water-boundary movement.',
  },
  {
    id: 'DEMO-039',
    region: 'Western Ghats Forest Buffer',
    coordinates: '11.6854° N, 76.1320° E',
    sensor: 'Sentinel-2 (Sample)',
    beforeDate: '2023-03-22',
    afterDate: '2025-03-19',
    dimensions: '512 × 512 px',
    changedAreaPct: 7.8,
    categoryBreakdown: { urban: 0.9, vegetation: 5.3, water: 0.4, bareSoil: 1.2 },
    status: 'Demonstration Sample',
    summary:
      'Illustrative canopy loss and clearing example along a rural road corridor.',
  },
  {
    id: 'DEMO-038',
    region: 'Kutch Solar Park Sector B',
    coordinates: '23.8294° N, 69.5142° E',
    sensor: 'Sentinel-2 (Sample)',
    beforeDate: '2022-05-10',
    afterDate: '2024-05-14',
    dimensions: '1024 × 1024 px',
    changedAreaPct: 24.5,
    categoryBreakdown: { urban: 16.0, vegetation: 0.6, water: 0.2, bareSoil: 7.7 },
    status: 'Demonstration Sample',
    summary:
      'Illustrative infrastructure build-out over arid ground surfaces.',
  },
  {
    id: 'DEMO-037',
    region: 'Yamuna Floodplain Reach',
    coordinates: '28.6692° N, 77.2504° E',
    sensor: 'PlanetScope (Sample)',
    beforeDate: '2023-06-01',
    afterDate: '2024-09-12',
    dimensions: '512 × 512 px',
    changedAreaPct: 10.2,
    categoryBreakdown: { urban: 2.1, vegetation: 2.8, water: 4.1, bareSoil: 1.2 },
    status: 'Demonstration Sample',
    summary:
      'Illustrative post-monsoon river channel and vegetation boundary shift.',
  },
]

function encodeSvgDataUri(svg: string): string {
  return `data:image/svg+xml;utf8,${encodeURIComponent(svg)}`
}

export interface DemoVisualBundle {
  beforeUrl: string
  afterUrl: string
  differenceMapUrl: string
  binaryMaskUrl: string
  redOverlayUrl: string
}

/**
 * Builds crisp synthetic SVG tiles solely for the clearly labelled
 * "Demonstration Sample" preview in Overview/History so beginners can
 * understand the 5 output layers before connecting a backend model.
 */
export function buildDemoSampleVisuals(): DemoVisualBundle {
  const baseTerrain = `
    <rect width="400" height="300" fill="#10212b"/>
    <path d="M0 190 Q110 155 210 185 T400 165 L400 300 L0 300 Z" fill="#17343a"/>
    <path d="M0 70 Q130 95 250 55 T400 80 L400 0 L0 0 Z" fill="#132b24"/>
    <path d="M-10 135 Q140 120 265 140 T410 125" stroke="#254c66" stroke-width="18" fill="none"/>
    <rect x="40" y="55" width="75" height="55" rx="3" fill="#1d3d33" stroke="#2d5a4b" stroke-width="1.5"/>
    <rect x="135" y="45" width="90" height="65" rx="3" fill="#19382e" stroke="#2d5a4b" stroke-width="1.5"/>
    <rect x="55" y="195" width="95" height="62" rx="3" fill="#273947" stroke="#395266" stroke-width="1.5"/>
    <line x1="0" y1="230" x2="400" y2="215" stroke="#475569" stroke-width="3"/>
    <line x1="185" y1="0" x2="205" y2="300" stroke="#475569" stroke-width="2.5"/>
  `

  const changedBlocks = `
    <rect x="248" y="175" width="96" height="68" rx="4" fill="#64748b" stroke="#cbd5e1" stroke-width="1.5"/>
    <rect x="260" y="187" width="32" height="22" fill="#94a3b8"/>
    <rect x="300" y="187" width="32" height="22" fill="#94a3b8"/>
    <rect x="260" y="214" width="72" height="18" fill="#cbd5e1"/>
    <polygon points="75,65 130,65 124,102 68,100" fill="#7c5e3c" stroke="#a68158" stroke-width="1.5"/>
    <path d="M225 110 L390 105" stroke="#cbd5e1" stroke-width="6" stroke-linecap="round"/>
  `

  const badge = (text: string) => `
    <g>
      <rect x="12" y="12" width="136" height="22" rx="4" fill="#0b111ecc" stroke="#334155"/>
      <text x="20" y="27" font-family="system-ui, sans-serif" font-size="11" font-weight="600" fill="#cbd5e1">${text}</text>
    </g>
  `

  const beforeUrl = encodeSvgDataUri(`
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 300">
      ${baseTerrain}
      ${badge('DEMO • BEFORE')}
    </svg>
  `)

  const afterUrl = encodeSvgDataUri(`
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 300">
      ${baseTerrain}
      ${changedBlocks}
      ${badge('DEMO • AFTER')}
    </svg>
  `)

  const differenceMapUrl = encodeSvgDataUri(`
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 300">
      <defs>
        <radialGradient id="heat1" cx="50%" cy="50%" r="50%">
          <stop offset="0%" stop-color="#facc15"/>
          <stop offset="55%" stop-color="#f97316"/>
          <stop offset="100%" stop-color="#1e1b4b" stop-opacity="0"/>
        </radialGradient>
      </defs>
      <rect width="400" height="300" fill="#0f172a"/>
      <ellipse cx="296" cy="209" rx="74" ry="54" fill="url(#heat1)" opacity="0.9"/>
      <ellipse cx="100" cy="84" rx="48" ry="34" fill="url(#heat1)" opacity="0.75"/>
      <rect x="220" y="99" width="175" height="16" rx="8" fill="#ea580c" opacity="0.65"/>
      ${badge('DEMO • DIFFERENCE MAP')}
    </svg>
  `)

  const binaryMaskUrl = encodeSvgDataUri(`
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 300">
      <rect width="400" height="300" fill="#05070b"/>
      <rect x="248" y="175" width="96" height="68" rx="3" fill="#ffffff"/>
      <polygon points="75,65 130,65 124,102 68,100" fill="#ffffff"/>
      <path d="M225 110 L390 105" stroke="#ffffff" stroke-width="6" stroke-linecap="round"/>
      ${badge('DEMO • BINARY MASK')}
    </svg>
  `)

  const redOverlayUrl = encodeSvgDataUri(`
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 300">
      ${baseTerrain}
      ${changedBlocks}
      <rect x="248" y="175" width="96" height="68" rx="4" fill="#ef4444" fill-opacity="0.52" stroke="#fca5a5" stroke-width="1.5"/>
      <polygon points="75,65 130,65 124,102 68,100" fill="#ef4444" fill-opacity="0.52" stroke="#fca5a5" stroke-width="1.5"/>
      <path d="M225 110 L390 105" stroke="#ef4444" stroke-opacity="0.7" stroke-width="8" stroke-linecap="round"/>
      ${badge('DEMO • RED OVERLAY')}
    </svg>
  `)

  return {
    beforeUrl,
    afterUrl,
    differenceMapUrl,
    binaryMaskUrl,
    redOverlayUrl,
  }
}

