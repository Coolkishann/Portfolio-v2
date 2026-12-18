'use client'

import { useRef, useState } from 'react'
import { Loader2, Plus, Upload, X, ChevronDown, ChevronUp } from 'lucide-react'
import toast from 'react-hot-toast'
import { uploadAssetToGitHub, type GitHubConfig } from '@/lib/github-cms'

export const inputClass =
  'w-full min-h-[42px] px-3 py-2 bg-background border border-border rounded-md text-sm text-foreground placeholder:text-muted-foreground/60 focus:outline-none focus:border-brand-blue focus:ring-1 focus:ring-brand-blue/20 transition-colors'

export const textareaClass =
  'w-full px-3 py-2.5 bg-background border border-border rounded-md text-sm text-foreground placeholder:text-muted-foreground/60 focus:outline-none focus:border-brand-blue focus:ring-1 focus:ring-brand-blue/20 transition-colors resize-y leading-relaxed'

export const labelClass =
  'block font-mono text-[10px] font-semibold uppercase tracking-[0.14em] text-muted-foreground mb-1.5'

export function Field({
  label,
  hint,
  children,
}: {
  label: string
  hint?: string
  children: React.ReactNode
}) {
  return (
    <div className="space-y-1">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <label className={labelClass}>{label}</label>
        {hint && <span className="text-[10px] font-mono text-muted-foreground/70">{hint}</span>}
      </div>
      {children}
    </div>
  )
}

export function TagEditor({
  label,
  tags,
  onChange,
  placeholder = 'Type tag and press Enter...',
}: {
  label: string
  tags: string[]
  onChange: (next: string[]) => void
  placeholder?: string
}) {
  const [draft, setDraft] = useState('')

  const addTag = (raw: string) => {
    const cleaned = raw
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean)
    if (cleaned.length === 0) return
    const next = [...tags]
    for (const item of cleaned) {
      if (!next.includes(item)) next.push(item)
    }
    onChange(next)
    setDraft('')
  }

  const removeTag = (index: number) => {
    onChange(tags.filter((_, i) => i !== index))
  }

  return (
    <div className="space-y-2">
      <label className={labelClass}>{label}</label>
      <div className="flex gap-2">
        <input
          type="text"
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === ',') {
              e.preventDefault()
              addTag(draft)
            }
          }}
          placeholder={placeholder}
          className={inputClass}
        />
        <button
          type="button"
          onClick={() => addTag(draft)}
          className="shrink-0 min-h-[42px] px-3.5 rounded-md border border-border bg-muted/30 hover:bg-muted/60 text-xs font-mono uppercase tracking-wider text-foreground flex items-center gap-1.5 transition-colors cursor-pointer"
        >
          <Plus className="w-3.5 h-3.5" />
          <span className="hidden sm:inline">Add</span>
        </button>
      </div>
      {tags.length > 0 && (
        <div className="flex flex-wrap gap-1.5 pt-1">
          {tags.map((tag, idx) => (
            <span
              key={`${tag}-${idx}`}
              className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md border border-border bg-muted/20 font-mono text-[11px] text-foreground"
            >
              <span>{tag}</span>
              <button
                type="button"
                onClick={() => removeTag(idx)}
                aria-label={`Remove ${tag}`}
                className="text-muted-foreground hover:text-destructive transition-colors cursor-pointer"
              >
                <X className="w-3 h-3" />
              </button>
            </span>
          ))}
        </div>
      )}
    </div>
  )
}

export function AssetInput({
  label,
  value,
  onChange,
  githubConfig,
  accept = 'image/*',
  isImage = true,
  placeholder = '/image.png or https://...',
  hint,
  fixedFilename,
}: {
  label: string
  value: string
  onChange: (next: string) => void
  githubConfig: GitHubConfig | null
  accept?: string
  isImage?: boolean
  placeholder?: string
  hint?: string
  fixedFilename?: string
}) {
  const fileRef = useRef<HTMLInputElement | null>(null)
  const [uploading, setUploading] = useState(false)

  const handleFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    e.target.value = ''
    if (!file) return
    if (!githubConfig?.token) {
      toast.error('Connect your GitHub token first to upload files directly to public/.')
      return
    }
    setUploading(true)
    try {
      const result = await uploadAssetToGitHub(githubConfig, file, fixedFilename)
      onChange(result.publicPath)
      toast.success(`Uploaded to ${result.publicPath}`)
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Upload failed')
    } finally {
      setUploading(false)
    }
  }

  return (
    <Field label={label} hint={hint}>
      <div className="flex flex-col sm:flex-row gap-2.5 sm:items-center">
        {isImage && (
          <div className="size-12 shrink-0 rounded-md border border-border bg-muted/20 overflow-hidden flex items-center justify-center">
            {value ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={value}
                alt={label}
                className="size-full object-cover"
                onError={(ev) => {
                  ev.currentTarget.style.display = 'none'
                }}
              />
            ) : (
              <span className="font-mono text-[9px] text-muted-foreground">NO IMG</span>
            )}
          </div>
        )}
        <div className="flex-1 flex gap-2 min-w-0">
          <input
            type="text"
            value={value}
            onChange={(e) => onChange(e.target.value)}
            placeholder={placeholder}
            className={`${inputClass} min-w-0 flex-1`}
          />
          <input
            ref={fileRef}
            type="file"
            accept={accept}
            onChange={handleFile}
            className="hidden"
          />
          <button
            type="button"
            disabled={uploading}
            onClick={() => {
              if (!githubConfig?.token) {
                toast.error('Connect GitHub in the Settings tab to upload files.')
                return
              }
              fileRef.current?.click()
            }}
            title={
              githubConfig?.token
                ? 'Upload file directly to public/ on GitHub'
                : 'Connect GitHub first to upload files'
            }
            className="shrink-0 min-h-[42px] px-3 rounded-md border border-border bg-muted/30 hover:bg-muted/60 text-xs font-mono uppercase tracking-wider text-foreground flex items-center gap-1.5 transition-colors disabled:opacity-50 cursor-pointer"
          >
            {uploading ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            ) : (
              <Upload className="w-3.5 h-3.5" />
            )}
            <span className="hidden sm:inline">{uploading ? 'Uploading' : 'Upload'}</span>
          </button>
        </div>
      </div>
    </Field>
  )
}

export function SectionCard({
  title,
  subtitle,
  action,
  children,
}: {
  title: string
  subtitle?: string
  action?: React.ReactNode
  children: React.ReactNode
}) {
  return (
    <div className="border border-border rounded-lg bg-card/40 overflow-hidden">
      <div className="px-4 sm:px-5 py-3.5 border-b border-border flex flex-wrap items-center justify-between gap-3 bg-muted/15">
        <div className="min-w-0">
          <h2 className="font-mono text-xs font-bold uppercase tracking-[0.16em] text-foreground">
            {title}
          </h2>
          {subtitle && (
            <p className="text-xs text-muted-foreground mt-0.5 leading-snug">{subtitle}</p>
          )}
        </div>
        {action && <div className="shrink-0">{action}</div>}
      </div>
      <div className="p-4 sm:p-5 space-y-4">{children}</div>
    </div>
  )
}

export function CollapsibleItem({
  title,
  meta,
  badges,
  isOpen,
  onToggle,
  controls,
  children,
}: {
  title: string
  meta?: string
  badges?: React.ReactNode
  isOpen: boolean
  onToggle: () => void
  controls?: React.ReactNode
  children: React.ReactNode
}) {
  return (
    <div className="border border-border rounded-lg bg-background overflow-hidden">
      <div className="flex items-center gap-2 px-3 sm:px-4 py-3 bg-muted/10">
        <button
          type="button"
          onClick={onToggle}
          className="flex-1 min-w-0 flex items-center gap-2.5 text-left cursor-pointer"
        >
          <span className="shrink-0 text-muted-foreground">
            {isOpen ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
          </span>
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-sm font-semibold text-foreground truncate">{title}</span>
              {badges}
            </div>
            {meta && (
              <p className="text-[11px] font-mono text-muted-foreground truncate mt-0.5">{meta}</p>
            )}
          </div>
        </button>
        {controls && <div className="flex items-center gap-1 shrink-0">{controls}</div>}
      </div>
      {isOpen && <div className="p-4 border-t border-border space-y-4">{children}</div>}
    </div>
  )
}

const MONTH_NAMES = [
  'Jan',
  'Feb',
  'Mar',
  'Apr',
  'May',
  'Jun',
  'Jul',
  'Aug',
  'Sep',
  'Oct',
  'Nov',
  'Dec',
]

function parseMonthYearToIso(value: string): string {
  const trimmed = value.trim()
  if (!trimmed) return ''

  // Format: MM.YYYY or MM/YYYY
  const dotMatch = trimmed.match(/^(\d{1,2})[./-](\d{4})$/)
  if (dotMatch) {
    const mm = dotMatch[1].padStart(2, '0')
    const yyyy = dotMatch[2]
    const mNum = Number(mm)
    if (mNum >= 1 && mNum <= 12) return `${yyyy}-${mm}`
  }

  // Format: YYYY-MM
  const isoMatch = trimmed.match(/^(\d{4})-(\d{1,2})$/)
  if (isoMatch) {
    return `${isoMatch[1]}-${isoMatch[2].padStart(2, '0')}`
  }

  // Format: Jul 2025 or July 2025
  const textMatch = trimmed.match(/^([A-Za-z]+)\s+(\d{4})$/)
  if (textMatch) {
    const idx = MONTH_NAMES.findIndex((m) =>
      textMatch[1].toLowerCase().startsWith(m.toLowerCase())
    )
    if (idx >= 0) {
      return `${textMatch[2]}-${String(idx + 1).padStart(2, '0')}`
    }
  }

  return ''
}

function formatIsoToDot(iso: string): string {
  const match = iso.match(/^(\d{4})-(\d{2})$/)
  if (!match) return ''
  return `${match[2]}.${match[1]}`
}

function formatIsoToLabel(iso: string): string {
  const match = iso.match(/^(\d{4})-(\d{2})$/)
  if (!match) return ''
  const monthIdx = Number(match[2]) - 1
  if (monthIdx < 0 || monthIdx > 11) return ''
  return `${MONTH_NAMES[monthIdx]} ${match[1]}`
}

export function MonthYearPicker({
  label,
  value,
  onChange,
  hint = 'Month & Year',
}: {
  label: string
  value: string
  onChange: (next: string) => void
  hint?: string
}) {
  const isoValue = parseMonthYearToIso(value)

  return (
    <Field label={label} hint={hint}>
      <div className="flex items-center gap-2">
        <input
          type="month"
          value={isoValue}
          onChange={(e) => onChange(formatIsoToDot(e.target.value))}
          className={`${inputClass} dark:[color-scheme:dark]`}
        />
        {value && (
          <button
            type="button"
            onClick={() => onChange('')}
            aria-label="Clear date"
            className="shrink-0 min-h-[42px] px-2.5 rounded-md border border-border text-muted-foreground hover:text-destructive hover:border-destructive/40 transition-colors cursor-pointer"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        )}
      </div>
    </Field>
  )
}

export function DateRangePicker({
  label,
  value,
  onChange,
}: {
  label: string
  value: string
  onChange: (next: string) => void
}) {
  const parts = value.split(/\s*[-–—]\s*/)
  const startRaw = parts[0]?.trim() ?? ''
  const endRaw = parts[1]?.trim() ?? ''
  const isPresent = endRaw.toLowerCase() === 'present' || (!endRaw && value.toLowerCase() === 'present')

  const startIso = startRaw.toLowerCase() === 'present' ? '' : parseMonthYearToIso(startRaw)
  const endIso = isPresent ? '' : parseMonthYearToIso(endRaw)

  const compose = (nextStart: string, nextEnd: string, nextPresent: boolean) => {
    const startLabel = formatIsoToLabel(nextStart)
    if (nextPresent) {
      return startLabel ? `${startLabel} - Present` : 'Present'
    }
    const endLabel = formatIsoToLabel(nextEnd)
    if (startLabel && endLabel) return `${startLabel} - ${endLabel}`
    if (startLabel) return startLabel
    if (endLabel) return endLabel
    return ''
  }

  return (
    <Field label={label} hint={value || 'Select range'}>
      <div className="space-y-2.5">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
          <div>
            <span className="block font-mono text-[9px] uppercase tracking-wider text-muted-foreground/80 mb-1">
              Start Month
            </span>
            <input
              type="month"
              value={startIso}
              onChange={(e) => onChange(compose(e.target.value, endIso, isPresent))}
              className={`${inputClass} dark:[color-scheme:dark]`}
            />
          </div>
          <div>
            <span className="block font-mono text-[9px] uppercase tracking-wider text-muted-foreground/80 mb-1">
              End Month
            </span>
            <input
              type="month"
              value={endIso}
              disabled={isPresent}
              onChange={(e) => onChange(compose(startIso, e.target.value, false))}
              className={`${inputClass} dark:[color-scheme:dark] disabled:opacity-40 disabled:cursor-not-allowed`}
            />
          </div>
        </div>
        <label className="inline-flex items-center gap-2 text-xs text-muted-foreground cursor-pointer select-none">
          <input
            type="checkbox"
            checked={isPresent}
            onChange={(e) => onChange(compose(startIso, endIso, e.target.checked))}
            className="accent-brand-blue size-4"
          />
          <span>Currently working here (Present)</span>
        </label>
      </div>
    </Field>
  )
}
