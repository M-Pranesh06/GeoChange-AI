import { useCallback, useEffect, useState } from 'react'
import { Sidebar } from './components/Sidebar'
import { DEFAULT_APP_SETTINGS } from './data/demoData'
import { HistoryPage } from './pages/HistoryPage'
import { NewAnalysisPage } from './pages/NewAnalysisPage'
import { OverviewPage } from './pages/OverviewPage'
import { SettingsPage } from './pages/SettingsPage'
import { fetchBackendHealth } from './services/api'
import type {
  AppSettings,
  BackendConnectionStatus,
  NavSection,
} from './types/analysis'

const SETTINGS_STORAGE_KEY = 'geochange-ai-settings-v1'

const SECTION_LABELS: Record<NavSection, string> = {
  overview: 'Overview',
  'new-analysis': 'New Analysis',
  history: 'Analysis History',
  settings: 'Settings',
}

function loadSavedSettings(): AppSettings {
  try {
    const raw = localStorage.getItem(SETTINGS_STORAGE_KEY)
    if (!raw) return DEFAULT_APP_SETTINGS
    const parsed = JSON.parse(raw) as Partial<AppSettings>
    return {
      backendUrl:
        typeof parsed.backendUrl === 'string' && parsed.backendUrl.trim()
          ? parsed.backendUrl
          : DEFAULT_APP_SETTINGS.backendUrl,
      defaultComparisonMode:
        parsed.defaultComparisonMode === 'side-by-side'
          ? 'side-by-side'
          : 'slider',
      showDimensionWarnings:
        typeof parsed.showDimensionWarnings === 'boolean'
          ? parsed.showDimensionWarnings
          : DEFAULT_APP_SETTINGS.showDimensionWarnings,
      maxFileSizeMb:
        typeof parsed.maxFileSizeMb === 'number' && parsed.maxFileSizeMb > 0
          ? parsed.maxFileSizeMb
          : DEFAULT_APP_SETTINGS.maxFileSizeMb,
    }
  } catch {
    return DEFAULT_APP_SETTINGS
  }
}

export function App() {
  const [activeSection, setActiveSection] = useState<NavSection>('overview')
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false)
  const [settings, setSettings] = useState<AppSettings>(loadSavedSettings)
  const [selectedHistoryId, setSelectedHistoryId] = useState<string | null>(
    null,
  )
  const [backendStatus, setBackendStatus] =
    useState<BackendConnectionStatus>('checking')

  useEffect(() => {
    let active = true

    const checkHealth = async () => {
      try {
        await fetchBackendHealth(settings.backendUrl, 1800)
        if (active) setBackendStatus('connected')
      } catch {
        if (active) setBackendStatus('offline')
      }
    }

    void checkHealth()

    return () => {
      active = false
    }
  }, [settings.backendUrl])

  const handleBackendReachableChange = useCallback((reachable: boolean) => {
    setBackendStatus(reachable ? 'connected' : 'offline')
  }, [])

  const handleSelectSection = useCallback((section: NavSection) => {
    if (section !== 'history') {
      setSelectedHistoryId(null)
    }
    setActiveSection(section)
  }, [])

  const handleOpenHistoryRecord = useCallback((analysisId: string) => {
    setSelectedHistoryId(analysisId)
    setActiveSection('history')
  }, [])

  const handleSaveSettings = (next: AppSettings) => {
    setSettings(next)
    try {
      localStorage.setItem(SETTINGS_STORAGE_KEY, JSON.stringify(next))
    } catch {
      // Ignore storage errors in restricted browsing modes.
    }
  }

  return (
    <div className="app-shell">
      <Sidebar
        activeSection={activeSection}
        onSelectSection={handleSelectSection}
        mobileOpen={mobileMenuOpen}
        onOpenMobile={() => setMobileMenuOpen(true)}
        onCloseMobile={() => setMobileMenuOpen(false)}
        backendStatus={backendStatus}
      />

      <div className="main-column">
        <header className="workspace-topbar" aria-label="Workspace status bar">
          <nav className="breadcrumbs" aria-label="Breadcrumb">
            <span className="breadcrumb-root">GeoChange AI</span>
            <span aria-hidden="true">/</span>
            <span className="breadcrumb-current">
              {SECTION_LABELS[activeSection]}
            </span>
          </nav>

          <div className="topbar-meta">
            <span className="cell-mono">{settings.backendUrl}</span>
            <span
              className={`badge ${
                backendStatus === 'connected'
                  ? 'badge-success'
                  : backendStatus === 'checking'
                    ? 'badge-info'
                    : 'badge-warning'
              }`}
            >
              {backendStatus === 'connected'
                ? 'API connected'
                : backendStatus === 'checking'
                  ? 'Checking API...'
                  : 'API offline'}
            </span>
          </div>
        </header>

        <main className="main-workspace">
          {activeSection === 'overview' ? (
            <OverviewPage
              settings={settings}
              onNavigate={handleSelectSection}
              onOpenHistoryRecord={handleOpenHistoryRecord}
              onBackendReachableChange={handleBackendReachableChange}
            />
          ) : null}

          {activeSection === 'new-analysis' ? (
            <NewAnalysisPage
              settings={settings}
              onBackendReachableChange={handleBackendReachableChange}
            />
          ) : null}

          {activeSection === 'history' ? (
            <HistoryPage
              key={selectedHistoryId ?? 'history-list'}
              settings={settings}
              initialSelectedId={selectedHistoryId}
              onNavigate={handleSelectSection}
              onBackendReachableChange={handleBackendReachableChange}
            />
          ) : null}

          {activeSection === 'settings' ? (
            <SettingsPage
              settings={settings}
              onSaveSettings={handleSaveSettings}
              onBackendReachableChange={handleBackendReachableChange}
            />
          ) : null}
        </main>
      </div>
    </div>
  )
}

export default App
