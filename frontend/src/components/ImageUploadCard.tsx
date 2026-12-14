import { useId, useRef, useState } from 'react'
import type { ChangeEvent, DragEvent, KeyboardEvent } from 'react'
import type { ImageSlot, UploadedImageInfo } from '../types/analysis'
import {
  formatDimensions,
  formatFileSize,
  getFileExtensionLabel,
  validateAndLoadImage,
} from '../utils/imageValidation'
import {
  AlertIcon,
  CheckCircleIcon,
  ReplaceIcon,
  SpinnerIcon,
  TrashIcon,
  UploadIcon,
} from './Icons'

interface ImageUploadCardProps {
  slot: ImageSlot
  title: string
  subtitle: string
  image: UploadedImageInfo | null
  error: string | null
  maxFileSizeMb: number
  onSelectImage: (image: UploadedImageInfo) => void
  onError: (message: string) => void
  onRemove: () => void
}

export function ImageUploadCard({
  slot,
  title,
  subtitle,
  image,
  error,
  maxFileSizeMb,
  onSelectImage,
  onError,
  onRemove,
}: ImageUploadCardProps) {
  const inputId = useId()
  const fileInputRef = useRef<HTMLInputElement>(null)
  const [isDragging, setIsDragging] = useState(false)
  const [isValidating, setIsValidating] = useState(false)

  const handleFile = async (file: File | undefined) => {
    if (!file) return
    setIsValidating(true)
    const result = await validateAndLoadImage(file, maxFileSizeMb)
    setIsValidating(false)

    if (result.ok) {
      onSelectImage(result.image)
    } else {
      onError(result.error)
    }
  }

  const handleInputChange = (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0]
    void handleFile(file)
    event.target.value = ''
  }

  const handleDragOver = (event: DragEvent<HTMLDivElement>) => {
    event.preventDefault()
    setIsDragging(true)
  }

  const handleDragLeave = (event: DragEvent<HTMLDivElement>) => {
    event.preventDefault()
    setIsDragging(false)
  }

  const handleDrop = (event: DragEvent<HTMLDivElement>) => {
    event.preventDefault()
    setIsDragging(false)
    const file = event.dataTransfer.files?.[0]
    void handleFile(file)
  }

  const openFilePicker = () => {
    fileInputRef.current?.click()
  }

  const handleDropzoneKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault()
      openFilePicker()
    }
  }

  return (
    <article className="upload-card" aria-labelledby={`${inputId}-heading`}>
      <div className="upload-card-header">
        <div>
          <h2 id={`${inputId}-heading`} className="upload-card-title">
            {title}
          </h2>
          <p className="panel-description">{subtitle}</p>
        </div>
        {image ? (
          <span className="badge badge-success">
            <CheckCircleIcon width={13} height={13} />
            Ready
          </span>
        ) : (
          <span className="badge badge-neutral">
            {slot === 'before' ? 'Earlier Capture' : 'Later Capture'}
          </span>
        )}
      </div>

      <input
        ref={fileInputRef}
        id={inputId}
        type="file"
        accept=".png,.jpg,.jpeg,image/png,image/jpeg"
        className="sr-only"
        onChange={handleInputChange}
      />

      {image ? (
        <>
          <div
            className={`preview-frame ${isDragging ? 'upload-dropzone--dragging' : ''}`}
            onDragOver={handleDragOver}
            onDragLeave={handleDragLeave}
            onDrop={handleDrop}
          >
            <img
              src={image.previewUrl}
              alt={`${title} preview: ${image.name}`}
            />
          </div>

          <div className="file-meta-grid">
            <div className="file-meta-item">
              <span className="file-meta-label">Filename</span>
              <span className="file-meta-value" title={image.name}>
                {image.name}
              </span>
            </div>
            <div className="file-meta-item">
              <span className="file-meta-label">Dimensions</span>
              <span className="file-meta-value">
                {formatDimensions(image.width, image.height)}
              </span>
            </div>
            <div className="file-meta-item">
              <span className="file-meta-label">Format &amp; Size</span>
              <span className="file-meta-value">
                {getFileExtensionLabel(image.mimeType, image.name)} •{' '}
                {formatFileSize(image.sizeBytes)}
              </span>
            </div>
          </div>

          <div className="upload-card-actions">
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              onClick={openFilePicker}
              disabled={isValidating}
            >
              <ReplaceIcon width={15} height={15} />
              Replace Image
            </button>
            <button
              type="button"
              className="btn btn-danger-ghost btn-sm"
              onClick={onRemove}
              disabled={isValidating}
            >
              <TrashIcon width={15} height={15} />
              Remove
            </button>
          </div>
        </>
      ) : (
        <div
          role="button"
          tabIndex={0}
          className={`upload-dropzone ${isDragging ? 'upload-dropzone--dragging' : ''} ${error ? 'upload-dropzone--error' : ''}`}
          onClick={openFilePicker}
          onKeyDown={handleDropzoneKeyDown}
          onDragOver={handleDragOver}
          onDragLeave={handleDragLeave}
          onDrop={handleDrop}
          aria-label={`Upload ${title}. Supports PNG, JPG, and JPEG up to ${maxFileSizeMb} MB.`}
        >
          <div className="upload-dropzone-inner">
            <div className="upload-icon-circle">
              {isValidating ? (
                <SpinnerIcon width={20} height={20} />
              ) : (
                <UploadIcon width={20} height={20} />
              )}
            </div>
            <p className="upload-prompt">
              {isValidating
                ? 'Reading image metadata...'
                : `Drop ${title} here or click to browse`}
            </p>
            <p className="upload-hint">
              Accepts PNG, JPG, or JPEG (max {maxFileSizeMb} MB). Preview stays
              local in your browser.
            </p>
          </div>
        </div>
      )}

      {error ? (
        <div className="state-banner state-banner--error" role="alert">
          <div className="state-banner-content">
            <span className="state-banner-icon">
              <AlertIcon width={17} height={17} />
            </span>
            <div>
              <p className="state-banner-title">Validation Error</p>
              <p className="state-banner-message">{error}</p>
            </div>
          </div>
        </div>
      ) : null}
    </article>
  )
}

