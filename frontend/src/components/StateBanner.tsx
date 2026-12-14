import type { ReactNode } from 'react'
import {
  AlertIcon,
  CheckCircleIcon,
  InfoIcon,
  SpinnerIcon,
} from './Icons'

export type BannerTone = 'info' | 'warning' | 'error' | 'success' | 'loading'

interface StateBannerProps {
  tone: BannerTone
  title: string
  message: string
  action?: ReactNode
}

export function StateBanner({ tone, title, message, action }: StateBannerProps) {
  const IconComponent =
    tone === 'loading'
      ? SpinnerIcon
      : tone === 'success'
        ? CheckCircleIcon
        : tone === 'error' || tone === 'warning'
          ? AlertIcon
          : InfoIcon

  const role = tone === 'error' ? 'alert' : 'status'

  return (
    <div className={`state-banner state-banner--${tone}`} role={role}>
      <div className="state-banner-content">
        <span className="state-banner-icon">
          <IconComponent width={18} height={18} />
        </span>
        <div>
          <p className="state-banner-title">{title}</p>
          <p className="state-banner-message">{message}</p>
        </div>
      </div>
      {action ? <div className="page-actions">{action}</div> : null}
    </div>
  )
}

