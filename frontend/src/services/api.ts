import type {
  AnalyzeApiResponse,
  BackendHealthResponse,
  DeleteHistoryResponse,
  HistoryListResponse,
  HistoryRecordDetail,
} from '../types/analysis'

export function normalizeBackendUrl(baseUrl: string): string {
  const trimmed = baseUrl.trim().replace(/\/+$/, '')
  if (!trimmed) {
    throw new BackendApiError('Backend API URL is empty. Set it in Settings (e.g. http://127.0.0.1:8000).', {
      isNetworkError: false,
    })
  }
  try {
    const parsed = new URL(trimmed)
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
      throw new Error('Invalid protocol')
    }
    return parsed.origin + parsed.pathname.replace(/\/+$/, '')
  } catch {
    throw new BackendApiError(
      `Invalid backend URL "${trimmed}". Enter a full URL such as http://127.0.0.1:8000.`,
      { isNetworkError: false },
    )
  }
}

export function resolveBackendAssetUrl(baseUrl: string, assetPath: string): string {
  const cleanBase = normalizeBackendUrl(baseUrl)
  if (assetPath.startsWith('http://') || assetPath.startsWith('https://')) {
    return assetPath
  }
  const normalizedPath = assetPath.startsWith('/') ? assetPath : `/${assetPath}`
  return `${cleanBase}${normalizedPath}`
}

export class BackendApiError extends Error {
  readonly isNetworkError: boolean
  readonly statusCode?: number

  constructor(
    message: string,
    options: { isNetworkError?: boolean; statusCode?: number } = {},
  ) {
    super(message)
    this.name = 'BackendApiError'
    this.isNetworkError = options.isNetworkError ?? false
    this.statusCode = options.statusCode
  }
}

async function extractErrorDetail(response: Response): Promise<string> {
  try {
    const data = (await response.json()) as { detail?: unknown }
    if (typeof data.detail === 'string' && data.detail.trim()) {
      return data.detail
    }
    if (Array.isArray(data.detail) && data.detail.length > 0) {
      const first = data.detail[0] as { msg?: string }
      if (typeof first?.msg === 'string') {
        return first.msg
      }
    }
  } catch {
    // Ignore non-JSON error responses.
  }
  return `Server returned HTTP ${response.status} (${response.statusText || 'Error'}).`
}

export async function fetchBackendHealth(
  baseUrl: string,
  timeoutMs = 2000,
): Promise<BackendHealthResponse> {
  const cleanBase = normalizeBackendUrl(baseUrl)
  const controller = new AbortController()
  const timeoutId = setTimeout(() => controller.abort(), timeoutMs)

  try {
    const response = await fetch(`${cleanBase}/api/health`, {
      method: 'GET',
      signal: controller.signal,
    })
    clearTimeout(timeoutId)

    if (!response.ok) {
      const detail = await extractErrorDetail(response)
      throw new BackendApiError(detail, {
        isNetworkError: false,
        statusCode: response.status,
      })
    }

    return (await response.json()) as BackendHealthResponse
  } catch (error) {
    clearTimeout(timeoutId)
    if (error instanceof BackendApiError) {
      throw error
    }
    throw new BackendApiError(
      `Could not reach GeoChange AI backend at ${cleanBase}. Make sure the FastAPI server is running.`,
      { isNetworkError: true },
    )
  }
}

export async function analyzeImagePairRequest(
  baseUrl: string,
  beforeFile: File,
  afterFile: File,
  threshold: number,
): Promise<AnalyzeApiResponse> {
  const cleanBase = normalizeBackendUrl(baseUrl)
  const formData = new FormData()
  formData.append('before_image', beforeFile)
  formData.append('after_image', afterFile)
  formData.append('threshold', String(threshold))

  const controller = new AbortController()
  const timeoutId = setTimeout(() => controller.abort(), 30000)

  try {
    const response = await fetch(`${cleanBase}/api/analyze`, {
      method: 'POST',
      body: formData,
      signal: controller.signal,
    })
    clearTimeout(timeoutId)

    if (!response.ok) {
      const detail = await extractErrorDetail(response)
      throw new BackendApiError(detail, {
        isNetworkError: false,
        statusCode: response.status,
      })
    }

    return (await response.json()) as AnalyzeApiResponse
  } catch (error) {
    clearTimeout(timeoutId)
    if (error instanceof BackendApiError) {
      throw error
    }
    throw new BackendApiError(
      `Unable to reach the backend at ${cleanBase}. Verify FastAPI is running on that URL and port.`,
      { isNetworkError: true },
    )
  }
}

export async function fetchHistoryList(
  baseUrl: string,
  limit = 50,
): Promise<HistoryListResponse> {
  const cleanBase = normalizeBackendUrl(baseUrl)
  const controller = new AbortController()
  const timeoutId = setTimeout(() => controller.abort(), 5000)

  try {
    const response = await fetch(`${cleanBase}/api/history?limit=${limit}`, {
      method: 'GET',
      signal: controller.signal,
    })
    clearTimeout(timeoutId)

    if (!response.ok) {
      const detail = await extractErrorDetail(response)
      throw new BackendApiError(detail, {
        isNetworkError: false,
        statusCode: response.status,
      })
    }

    return (await response.json()) as HistoryListResponse
  } catch (error) {
    clearTimeout(timeoutId)
    if (error instanceof BackendApiError) throw error
    throw new BackendApiError(
      `Could not load analysis history from ${cleanBase}. Make sure the FastAPI server is running.`,
      { isNetworkError: true },
    )
  }
}

export async function fetchHistoryDetail(
  baseUrl: string,
  analysisId: string,
): Promise<HistoryRecordDetail> {
  const cleanBase = normalizeBackendUrl(baseUrl)
  const controller = new AbortController()
  const timeoutId = setTimeout(() => controller.abort(), 5000)

  try {
    const response = await fetch(
      `${cleanBase}/api/history/${encodeURIComponent(analysisId)}`,
      {
        method: 'GET',
        signal: controller.signal,
      },
    )
    clearTimeout(timeoutId)

    if (!response.ok) {
      const detail = await extractErrorDetail(response)
      throw new BackendApiError(detail, {
        isNetworkError: false,
        statusCode: response.status,
      })
    }

    return (await response.json()) as HistoryRecordDetail
  } catch (error) {
    clearTimeout(timeoutId)
    if (error instanceof BackendApiError) throw error
    throw new BackendApiError(
      `Could not load record details from ${cleanBase}.`,
      { isNetworkError: true },
    )
  }
}

export async function deleteHistoryRecordRequest(
  baseUrl: string,
  analysisId: string,
): Promise<DeleteHistoryResponse> {
  const cleanBase = normalizeBackendUrl(baseUrl)
  const controller = new AbortController()
  const timeoutId = setTimeout(() => controller.abort(), 5000)

  try {
    const response = await fetch(
      `${cleanBase}/api/history/${encodeURIComponent(analysisId)}`,
      {
        method: 'DELETE',
        signal: controller.signal,
      },
    )
    clearTimeout(timeoutId)

    if (!response.ok) {
      const detail = await extractErrorDetail(response)
      throw new BackendApiError(detail, {
        isNetworkError: false,
        statusCode: response.status,
      })
    }

    return (await response.json()) as DeleteHistoryResponse
  } catch (error) {
    clearTimeout(timeoutId)
    if (error instanceof BackendApiError) throw error
    throw new BackendApiError(
      `Could not delete history record at ${cleanBase}.`,
      { isNetworkError: true },
    )
  }
}

export async function downloadHistoryReport(
  baseUrl: string,
  analysisId: string,
): Promise<void> {
  const cleanBase = normalizeBackendUrl(baseUrl)
  const controller = new AbortController()
  const timeoutId = setTimeout(() => controller.abort(), 15000)

  try {
    const response = await fetch(
      `${cleanBase}/api/history/${encodeURIComponent(analysisId)}/report`,
      {
        method: 'GET',
        signal: controller.signal,
      },
    )
    clearTimeout(timeoutId)

    if (!response.ok) {
      const detail = await extractErrorDetail(response)
      throw new BackendApiError(detail, {
        isNetworkError: false,
        statusCode: response.status,
      })
    }

    const blob = await response.blob()
    const url = URL.createObjectURL(blob)
    const link = document.createElement('a')
    link.href = url
    link.download = `geochange-report-${analysisId.slice(0, 8)}.pdf`
    document.body.appendChild(link)
    link.click()
    link.remove()
    URL.revokeObjectURL(url)
  } catch (error) {
    clearTimeout(timeoutId)
    if (error instanceof BackendApiError) throw error
    throw new BackendApiError(
      `Could not download report from ${cleanBase}. Make sure the FastAPI server is running.`,
      { isNetworkError: true },
    )
  }
}

