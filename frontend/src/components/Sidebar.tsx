import { useEffect, useRef } from 'react'
import type { BackendConnectionStatus, NavSection } from '../types/analysis'
import {
  CloseIcon,
  HistoryIcon,
  LayersIcon,
  MenuIcon,
  OverviewIcon,
  SatelliteIcon,
  SettingsIcon,
} from './Icons'

interface SidebarProps {
  activeSection: NavSection
  onSelectSection: (section: NavSection) => void
  mobileOpen: boolean
  onOpenMobile: () => void
  onCloseMobile: () => void
  backendStatus: BackendConnectionStatus
}

const NAV_ITEMS: Array<{
  id: NavSection
  label: string
  icon: typeof OverviewIcon
}> = [
  { id: 'overview', label: 'Overview', icon: OverviewIcon },
  { id: 'new-analysis', label: 'New Analysis', icon: LayersIcon },
  { id: 'history', label: 'Analysis History', icon: HistoryIcon },
  { id: 'settings', label: 'Settings', icon: SettingsIcon },
]

function SidebarContent({
  activeSection,
  onSelect,
  backendStatus,
}: {
  activeSection: NavSection
  onSelect: (section: NavSection) => void
  backendStatus: BackendConnectionStatus
}) {
  const statusLabel =
    backendStatus === 'connected'
      ? 'Backend connected'
      : backendStatus === 'checking'
        ? 'Checking backend...'
        : 'Backend offline'

  const statusNote =
    backendStatus === 'connected'
      ? 'OpenCV pixel-difference service and SQLite storage are reachable.'
      : backendStatus === 'checking'
        ? 'Checking FastAPI health endpoint...'
        : 'Start the FastAPI server to run image comparisons and view saved history.'

  const dotClass =
    backendStatus === 'connected'
      ? 'status-dot status-dot--online'
      : backendStatus === 'checking'
        ? 'status-dot status-dot--checking'
        : 'status-dot'

  return (
    <>
      <div className="brand-header">
        <div className="brand-mark">
          <SatelliteIcon width={20} height={20} />
        </div>
        <div>
          <p className="brand-title">GeoChange AI</p>
          <p className="brand-subtitle">Satellite Change Detection</p>
        </div>
      </div>

      <nav className="sidebar-nav" aria-label="Workspace sections">
        <p className="nav-section-label">Workspace</p>
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon
          const isCurrent = activeSection === item.id
          return (
            <button
              key={item.id}
              type="button"
              className="nav-item"
              aria-current={isCurrent ? 'page' : undefined}
              onClick={() => onSelect(item.id)}
            >
              <Icon width={18} height={18} />
              <span>{item.label}</span>
            </button>
          )
        })}
      </nav>

      <div className="sidebar-footer">
        <div className="status-row">
          <span className={dotClass} aria-hidden="true" />
          <span>{statusLabel}</span>
        </div>
        <p className="sidebar-footer-note">{statusNote}</p>
      </div>
    </>
  )
}

export function Sidebar({
  activeSection,
  onSelectSection,
  mobileOpen,
  onOpenMobile,
  onCloseMobile,
  backendStatus,
}: SidebarProps) {
  const dialogRef = useRef<HTMLDialogElement>(null)

  useEffect(() => {
    const dialog = dialogRef.current
    if (!dialog) return

    if (mobileOpen && !dialog.open) {
      dialog.showModal()
    } else if (!mobileOpen && dialog.open) {
      dialog.close()
    }
  }, [mobileOpen])

  const handleSelectFromDrawer = (section: NavSection) => {
    onSelectSection(section)
    onCloseMobile()
  }

  return (
    <>
      <header className="mobile-topbar">
        <div className="brand-header">
          <div className="brand-mark">
            <SatelliteIcon width={18} height={18} />
          </div>
          <div>
            <p className="brand-title">GeoChange AI</p>
            <p className="brand-subtitle">Frontend Preview</p>
          </div>
        </div>

        <button
          type="button"
          className="icon-btn"
          aria-label="Open navigation menu"
          aria-expanded={mobileOpen}
          aria-controls="mobile-nav-drawer"
          onClick={onOpenMobile}
        >
          <MenuIcon width={20} height={20} />
        </button>
      </header>

      <aside className="sidebar-desktop" aria-label="Primary navigation">
        <SidebarContent
          activeSection={activeSection}
          onSelect={onSelectSection}
          backendStatus={backendStatus}
        />
      </aside>

      <dialog
        id="mobile-nav-drawer"
        ref={dialogRef}
        className="mobile-drawer-dialog"
        aria-label="Navigation menu"
        onCancel={(event) => {
          event.preventDefault()
          onCloseMobile()
        }}
        onClick={(event) => {
          if (event.target === dialogRef.current) {
            onCloseMobile()
          }
        }}
      >
        <div className="mobile-drawer-sheet">
          <div className="mobile-drawer-top">
            <span className="nav-section-label">Navigation</span>
            <button
              type="button"
              className="icon-btn"
              aria-label="Close navigation menu"
              onClick={onCloseMobile}
              autoFocus
            >
              <CloseIcon width={18} height={18} />
            </button>
          </div>

          <SidebarContent
            activeSection={activeSection}
            onSelect={handleSelectFromDrawer}
            backendStatus={backendStatus}
          />
        </div>
      </dialog>
    </>
  )
}

