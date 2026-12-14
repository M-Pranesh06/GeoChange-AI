import { useEffect, useState } from 'react'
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
  DemoAnalysisRecord,
  NavSection,
} from './types/analysis'

const SETTINGS_STORAGE_KEY = 'geochange-ai-settings-v1'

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
  const [selectedDemoRecord, setSelectedDemoRecord] =
    useState<DemoAnalysisRecord | null>(null)
  const [backendStatus, setBackendStatus] =
    useState<BackendConnectionStatus>('checking')

  useEffect(() => {
    let active = true

    const checkHealth = async () => {
      setBackendStatus('checking')
      try {
        await fetchBackendHealth(settings.backendUrl, 1500)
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
        onSelectSection={setActiveSection}
        mobileOpen={mobileMenuOpen}
        onOpenMobile={() => setMobileMenuOpen(true)}
        onCloseMobile={() => setMobileMenuOpen(false)}
        backendStatus={backendStatus}
      />

      <main className="main-workspace">
        {activeSection === 'overview' ? (
          <OverviewPage
            onNavigate={setActiveSection}
            onInspectSampleRecord={(record) => {
              setSelectedDemoRecord(record)
            }}
          />
        ) : null}

        {activeSection === 'new-analysis' ? (
          <NewAnalysisPage
            settings={settings}
            onBackendReachableChange={(reachable) =>
              setBackendStatus(reachable ? 'connected' : 'offline')
            }
          />
        ) : null}

        {activeSection === 'history' ? (
          <HistoryPage
            settings={settings}
            initialSelectedRecord={selectedDemoRecord}
          />
        ) : null}

        {activeSection === 'settings' ? (
          <SettingsPage
            settings={settings}
            onSaveSettings={handleSaveSettings}
            onBackendReachableChange={(reachable) =>
              setBackendStatus(reachable ? 'connected' : 'offline')
            }
          />
        ) : null}
      </main>
    </div>
  )
}

export default App
