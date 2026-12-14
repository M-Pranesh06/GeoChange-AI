import type { UploadedImageInfo } from '../types/analysis'

const ALLOWED_MIME_TYPES = new Set(['image/png', 'image/jpeg'])
const ALLOWED_EXTENSIONS = ['.png', '.jpg', '.jpeg']

export interface ImageValidationResult {
  ok: true
  image: UploadedImageInfo
}

export interface ImageValidationError {
  ok: false
  error: string
}

export function formatFileSize(bytes: number): string {
  if (bytes < 1024) {
    return `${bytes} B`
  }
  const kb = bytes / 1024
  if (kb < 1024) {
    return `${kb.toFixed(1)} KB`
  }
  return `${(kb / 1024).toFixed(2)} MB`
}

export function formatDimensions(width: number, height: number): string {
  return `${width} × ${height} px`
}

export function getFileExtensionLabel(mimeType: string, fileName: string): string {
  if (mimeType === 'image/png') return 'PNG'
  if (mimeType === 'image/jpeg') return 'JPEG'
  const dotIndex = fileName.lastIndexOf('.')
  if (dotIndex !== -1) {
    return fileName.slice(dotIndex + 1).toUpperCase()
  }
  return 'IMAGE'
}

export function hasSupportedExtension(fileName: string): boolean {
  const lower = fileName.toLowerCase()
  return ALLOWED_EXTENSIONS.some((ext) => lower.endsWith(ext))
}

export function validateAndLoadImage(
  file: File,
  maxFileSizeMb: number,
): Promise<ImageValidationResult | ImageValidationError> {
  if (!file) {
    return Promise.resolve({
      ok: false,
      error: 'No file was selected. Please choose a PNG, JPG, or JPEG image.',
    })
  }

  const validMime = ALLOWED_MIME_TYPES.has(file.type)
  const validExt = hasSupportedExtension(file.name)

  if (!validMime && !validExt) {
    return Promise.resolve({
      ok: false,
      error: `Unsupported file "${file.name}". Please upload a PNG, JPG, or JPEG image.`,
    })
  }

  if (file.type && !validMime) {
    return Promise.resolve({
      ok: false,
      error: `Unsupported format (${file.type}). Only PNG, JPG, and JPEG files are accepted.`,
    })
  }

  if (file.size === 0) {
    return Promise.resolve({
      ok: false,
      error: `The file "${file.name}" is empty (0 bytes).`,
    })
  }

  const maxBytes = maxFileSizeMb * 1024 * 1024
  if (file.size > maxBytes) {
    return Promise.resolve({
      ok: false,
      error: `"${file.name}" (${formatFileSize(file.size)}) exceeds the ${maxFileSizeMb} MB upload limit.`,
    })
  }

  const previewUrl = URL.createObjectURL(file)

  return new Promise((resolve) => {
    const img = new Image()

    img.onload = () => {
      if (img.naturalWidth === 0 || img.naturalHeight === 0) {
        URL.revokeObjectURL(previewUrl)
        resolve({
          ok: false,
          error: `"${file.name}" could not be decoded as a valid image.`,
        })
        return
      }

      resolve({
        ok: true,
        image: {
          file,
          previewUrl,
          name: file.name,
          sizeBytes: file.size,
          mimeType: file.type || (file.name.toLowerCase().endsWith('.png') ? 'image/png' : 'image/jpeg'),
          width: img.naturalWidth,
          height: img.naturalHeight,
        },
      })
    }

    img.onerror = () => {
      URL.revokeObjectURL(previewUrl)
      resolve({
        ok: false,
        error: `Unable to read "${file.name}". The file may be corrupted or not a valid PNG/JPG image.`,
      })
    }

    img.src = previewUrl
  })
}

