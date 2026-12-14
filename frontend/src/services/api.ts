import type {
  AnalyzeApiResponse,
  BackendHealthResponse,
} from '../types/analysis'

export function normalizeBackendUrl(baseUrl: string): string {
  return baseUrl.trim().replace(/\/+$/, '')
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

