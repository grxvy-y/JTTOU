import { useCallback, useEffect, useRef, useState } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import {
  Image as ImageIcon,
  FileText,
  FileSpreadsheet,
  Archive,
  Paperclip,
  UploadCloud,
  FolderOpen,
  Sparkles,
  Heart,
  X,
  FileWarning,
  ShieldCheck,
  Check,
} from 'lucide-react'
import { uploadFiles, verifyScheduleFile, type UploadSummary, type FileVerificationResult } from '../services/api'

// ─── Types ───────────────────────────────────────────────────────────────────

interface FileEntry {
  id: string
  file: File
  preview: string | null   // object URL for images, null otherwise
  identified: FileIdentity
}

interface FileIdentity {
  label: string   // human-readable category
  kind:  'image' | 'pdf' | 'text' | 'sheet' | 'doc' | 'archive' | 'unknown'
  color: string   // accent colour for badge
}

type UploadStatus = 'idle' | 'uploading' | 'done' | 'error'

// ─── Helpers ─────────────────────────────────────────────────────────────────

function identifyFile(file: File): FileIdentity {
  const { type, name } = file
  const ext = name.split('.').pop()?.toLowerCase() ?? ''

  if (type.startsWith('image/') || ['jpg', 'jpeg', 'png', 'webp', 'jfif', 'pjpeg', 'gif', 'bmp', 'svg'].includes(ext))
    return { label: 'Image',       kind: 'image',   color: '#450717' }
  if (type === 'application/pdf' || ext === 'pdf')
    return { label: 'PDF',         kind: 'pdf',     color: '#e5164c' }
  if (type.startsWith('text/') || ['txt', 'md', 'csv'].includes(ext))
    return { label: 'Text file',   kind: 'text',    color: '#450717' }
  if (['xls','xlsx'].includes(ext) || type.includes('spreadsheet'))
    return { label: 'Spreadsheet', kind: 'sheet',   color: '#450717' }
  if (['doc','docx'].includes(ext) || type.includes('word'))
    return { label: 'Document',    kind: 'doc',     color: '#450717' }
  if (['zip','rar','7z','tar','gz'].includes(ext))
    return { label: 'Archive',     kind: 'archive', color: '#450717' }
  return   { label: 'Unknown',     kind: 'unknown', color: '#450717' }
}

function FileTypeIcon({ kind, color, size = 18 }: { kind: FileIdentity['kind']; color: string; size?: number }) {
  switch (kind) {
    case 'image':   return <ImageIcon size={size} strokeWidth={2} color={color} />
    case 'pdf':
    case 'text':
    case 'doc':     return <FileText size={size} strokeWidth={2} color={color} />
    case 'sheet':   return <FileSpreadsheet size={size} strokeWidth={2} color={color} />
    case 'archive': return <Archive size={size} strokeWidth={2} color={color} />
    default:        return <Paperclip size={size} strokeWidth={2} color={color} />
  }
}

function formatBytes(bytes: number): string {
  if (bytes < 1024)        return `${bytes} B`
  if (bytes < 1024 ** 2)  return `${(bytes / 1024).toFixed(1)} KB`
  return                         `${(bytes / 1024 ** 2).toFixed(1)} MB`
}

function uid() {
  return Math.random().toString(36).slice(2)
}

// ─── Easing constant ─────────────────────────────────────────────────────────
const ease = 'cubic-bezier(0.4, 0, 0.2, 1)'

// ─── Component ───────────────────────────────────────────────────────────────

export default function FileDropZone() {
  const [entries, setEntries]   = useState<FileEntry[]>([])
  const [dragging, setDragging] = useState(false)
  const inputRef = useRef<HTMLInputElement>(null)

  // Employee name state — persisted so user doesn't have to re-type every session
  const [employeeName, setEmployeeName] = useState<string>(() => {
    return localStorage.getItem('pooks_employee_name') ?? ''
  })

  // Persist employee name changes to localStorage
  const handleEmployeeNameChange = (val: string) => {
    setEmployeeName(val)
    localStorage.setItem('pooks_employee_name', val)
  }

  // Upload & pre-verification state
  const [uploadStatus, setUploadStatus] = useState<UploadStatus>('idle')
  const [uploadProgress, setUploadProgress] = useState({ completed: 0, total: 0, currentFile: '' })
  const [uploadSummary, setUploadSummary] = useState<UploadSummary | null>(null)
  const [rateLimitNotice, setRateLimitNotice] = useState<string | null>(null)
  const [verifyBeforeAnalyze, setVerifyBeforeAnalyze] = useState(true)
  const [isVerifying, setIsVerifying] = useState(false)
  const [verificationModal, setVerificationModal] = useState<{
    items: (FileVerificationResult & { id: string; confirmed: boolean })[]
  } | null>(null)
  const [mixedErrorModal, setMixedErrorModal] = useState<{
    failedFiles: { filename: string; error: string }[]
    succeededCount: number
  } | null>(null)

  // Build a FileEntry from a raw File
  const buildEntry = useCallback((file: File): FileEntry => {
    const ext = file.name.split('.').pop()?.toLowerCase() ?? ''
    const isImg = file.type.startsWith('image/') || ['jpg', 'jpeg', 'png', 'webp', 'jfif', 'pjpeg', 'gif', 'bmp'].includes(ext)
    const preview = isImg
      ? URL.createObjectURL(file)
      : null
    return { id: uid(), file, preview, identified: identifyFile(file) }
  }, [])

  // Add files — deduplicates by name+size and clears any previous upload error state
  const addFiles = useCallback((raw: FileList | File[]) => {
    const incoming = Array.from(raw)
    setEntries(prev => {
      const existing = new Set(prev.map(e => `${e.file.name}::${e.file.size}`))
      const fresh = incoming
        .filter(f => !existing.has(`${f.name}::${f.size}`))
        .map(buildEntry)
      return [...prev, ...fresh]
    })
    // Reset upload status and summary when new files are dropped!
    setUploadStatus('idle')
    setUploadSummary(null)
    setMixedErrorModal(null)
  }, [buildEntry])

  // Support ?demo=1 query parameter to demonstrate / test the layout transition and right panel
  useEffect(() => {
    if (new URLSearchParams(window.location.search).get('demo') === '1') {
      const demoFiles = [
        new File(['mock schedule image content'], 'october_roster_screenshot.png', { type: 'image/png' }),
        new File(['mock schedule pdf content'], 'shifts_weekly_overview.pdf', { type: 'application/pdf' }),
        new File(['mock text notes content'], 'shift_swap_notes.txt', { type: 'text/plain' }),
      ]
      addFiles(demoFiles)
    }
  }, [addFiles])

  // Remove a single entry (and revoke its object URL to avoid memory leaks)
  const removeEntry = (id: string) => {
    setEntries(prev => {
      const entry = prev.find(e => e.id === id)
      if (entry?.preview) URL.revokeObjectURL(entry.preview)
      return prev.filter(e => e.id !== id)
    })
  }

  // Clear all
  const clearAll = () => {
    entries.forEach(e => { if (e.preview) URL.revokeObjectURL(e.preview) })
    setEntries([])
    setUploadStatus('idle')
    setUploadSummary(null)
    setMixedErrorModal(null)
    setVerificationModal(null)
  }

  // Run full AI extraction on a list of entries
  const runExtraction = async (targetEntries: FileEntry[]) => {
    if (targetEntries.length === 0) return

    setUploadStatus('uploading')
    setUploadSummary(null)
    setMixedErrorModal(null)
    setUploadProgress({ completed: 0, total: targetEntries.length, currentFile: '' })

    try {
      const files = targetEntries.map(e => e.file)
      const summary = await uploadFiles(files, employeeName.trim() || undefined, (completed, total, currentFile) => {
        setUploadProgress({ completed, total, currentFile })
      })

      setUploadSummary(summary)
      setUploadStatus(summary.failedCount > 0 && summary.successCount === 0 ? 'error' : 'done')
      if (summary.rateLimited) {
        setRateLimitNotice(
          summary.rateLimitMessage ||
          (summary.fallbackMode === 'non-ai'
            ? 'Free-tier AI rate limit is currently ongoing. Your file was analyzed with the non-AI local parser.'
            : 'Free-tier AI rate limit is currently ongoing. AI analysis stopped to stay within the limit — showing the demo version of the website.')
        )
      }

      const failedResults = summary.results.filter(r => r.error)
      if (summary.successCount > 0 && failedResults.length > 0) {
        setMixedErrorModal({
          failedFiles: failedResults.map(r => ({
            filename: r.filename,
            error: r.error || 'This file does not appear to be a schedule image.',
          })),
          succeededCount: summary.successCount,
        })
      }

      // If all succeeded, clear entries after a brief delay so user sees the summary
      if (summary.failedCount === 0) {
        setTimeout(() => {
          targetEntries.forEach(e => { if (e.preview) URL.revokeObjectURL(e.preview) })
          setEntries([])
        }, 3000)
      }
    } catch {
      setUploadStatus('error')
    }
  }

  // Submit handler: optionally verify file types with AI before analyzing
  const handleSubmit = async () => {
    if (entries.length === 0 || uploadStatus === 'uploading' || isVerifying) return

    if (!verifyBeforeAnalyze) {
      await runExtraction(entries)
      return
    }

    setIsVerifying(true)
    setUploadSummary(null)
    setMixedErrorModal(null)

    try {
      const results = await Promise.all(
        entries.map(async entry => {
          const res = await verifyScheduleFile(entry.file)
          return {
            ...res,
            id: entry.id,
            confirmed: res.is_schedule,
          }
        })
      )
      const rlItem = results.find(r => r.rate_limited)
      if (rlItem) {
        setRateLimitNotice(
          rlItem.rate_limit_message ||
          'Free-tier AI rate limit is currently ongoing. Continuing will use non-AI parsing if possible or the demo version of the website.'
        )
      }
      setVerificationModal({ items: results })
    } finally {
      setIsVerifying(false)
    }
  }

  const handleConfirmVerification = async () => {
    if (!verificationModal) return
    const confirmedIds = new Set(verificationModal.items.filter(i => i.confirmed).map(i => i.id))
    const confirmedEntries = entries.filter(e => confirmedIds.has(e.id))
    // Revoke previews of skipped entries and keep only confirmed ones
    entries.forEach(e => {
      if (!confirmedIds.has(e.id) && e.preview) URL.revokeObjectURL(e.preview)
    })
    setEntries(confirmedEntries)
    setVerificationModal(null)
    if (confirmedEntries.length > 0) {
      await runExtraction(confirmedEntries)
    }
  }

  // ── Drag handlers ──
  const onDragOver  = (e: React.DragEvent) => { e.preventDefault(); setDragging(true) }
  const onDragLeave = (e: React.DragEvent) => { e.preventDefault(); setDragging(false) }
  const onDrop      = (e: React.DragEvent) => {
    e.preventDefault()
    setDragging(false)
    if (e.dataTransfer.files.length) addFiles(e.dataTransfer.files)
  }

  const onInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files?.length) addFiles(e.target.files)
    e.target.value = ''   // reset so same file can be re-added later
  }

  // ── Derived state ──
  const hasFiles = entries.length > 0
  const isUploading = uploadStatus === 'uploading'
  const progressPct = uploadProgress.total > 0
    ? Math.round((uploadProgress.completed / uploadProgress.total) * 100)
    : 0

  // ── Dropzone styles ──
  const zone: React.CSSProperties = {
    border: `2px dashed ${dragging ? '#e5164c' : 'rgba(69, 7, 23, 0.35)'}`,
    borderRadius: '24px',
    padding: hasFiles ? '32px 24px' : '48px 32px',
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    gap: '12px',
    cursor: 'pointer',
    transition: `border-color 0.2s, background 0.2s, padding 0.5s ${ease}, box-shadow 0.2s`,
    background: dragging
      ? 'rgba(199, 146, 158, 0.58)'
      : 'rgba(219, 184, 190, 0.42)',
    backdropFilter: 'blur(16px)',
    WebkitBackdropFilter: 'blur(16px)',
    boxShadow: dragging
      ? '0 16px 48px rgba(229, 22, 76, 0.24)'
      : '0 12px 40px rgba(69, 7, 23, 0.16), 0 2px 8px rgba(69, 7, 23, 0.06)',
    userSelect: 'none',
    width: '100%',
  }

  return (
    <>
      {/* ── Scoped CSS for animations & responsive ── */}
      <style>{`
        @keyframes spin {
          to { transform: rotate(360deg); }
        }
        @keyframes fdz-slideIn {
          from { opacity: 0; transform: translateX(40px); }
          to   { opacity: 1; transform: translateX(0); }
        }
        @keyframes fdz-cardIn {
          from { opacity: 0; transform: translateY(10px); }
          to   { opacity: 1; transform: translateY(0); }
        }
        .fdz-right-panel {
          animation: fdz-slideIn 0.55s ${ease} both;
        }
        .fdz-file-card {
          animation: fdz-cardIn 0.3s ${ease} both;
        }
        .fdz-scroll::-webkit-scrollbar {
          width: 5px;
        }
        .fdz-scroll::-webkit-scrollbar-track {
          background: transparent;
        }
        .fdz-scroll::-webkit-scrollbar-thumb {
          background: rgba(47,43,64,0.12);
          border-radius: 999px;
        }
        .fdz-scroll::-webkit-scrollbar-thumb:hover {
          background: rgba(47,43,64,0.25);
        }
        @media (max-width: 768px) {
          .fdz-container.fdz-expanded {
            flex-direction: column !important;
            max-width: 680px !important;
          }
          .fdz-left.fdz-expanded {
            align-items: center !important;
            text-align: center !important;
          }
          .fdz-heading.fdz-expanded {
            align-items: center !important;
          }
        }
      `}</style>

      {/* ── Main container — transitions between centered / split layout ── */}
      <section
        className={`fdz-container ${hasFiles ? 'fdz-expanded' : ''}`}
        style={{
          width: '100%',
          maxWidth: hasFiles ? '1080px' : '680px',
          display: 'flex',
          flexDirection: hasFiles ? 'row' : 'column',
          alignItems: hasFiles ? 'flex-start' : 'center',
          gap: hasFiles ? '36px' : '24px',
          transition: `max-width 0.6s ${ease}, gap 0.6s ${ease}`,
        }}
      >
        {/* ═══ LEFT COLUMN: Heading + Dropzone ═══ */}
        <div
          className={`fdz-left ${hasFiles ? 'fdz-expanded' : ''}`}
          style={{
            display: 'flex',
            flexDirection: 'column',
            alignItems: hasFiles ? 'flex-start' : 'center',
            textAlign: hasFiles ? 'left' as const : 'center' as const,
            gap: hasFiles ? '18px' : '24px',
            flex: hasFiles ? '0 0 46%' : '1 1 100%',
            minWidth: 0,
            transition: `all 0.6s ${ease}`,
          }}
        >
          {/* ── Heading group ── */}
          <div
            className={`fdz-heading ${hasFiles ? 'fdz-expanded' : ''}`}
            style={{
              display: 'flex',
              flexDirection: 'column',
              gap: '10px',
              alignItems: hasFiles ? 'flex-start' : 'center',
              transition: `all 0.6s ${ease}`,
            }}
          >
            <p style={{
              fontSize: '0.72rem', letterSpacing: '0.2em',
              textTransform: 'uppercase',
              color: '#450717', opacity: 0.85, margin: 0,
            }}>
              JTTOU
            </p>
            <h1 style={{
              fontSize: hasFiles ? 'clamp(1.5rem, 3.5vw, 2.2rem)' : 'clamp(2rem, 5vw, 3.2rem)',
              fontWeight: 400,
              fontFamily: "'Rammetto One', cursive",
              color: '#450717',
              margin: 0,
              lineHeight: 1.15,
              transition: `font-size 0.6s ${ease}`,
            }}>
              Upload Screenshot(s)
            </h1>
            <p style={{
              fontSize: hasFiles ? '0.88rem' : '1rem',
              color: '#000000',
              fontFamily: "'Average Sans', sans-serif",
              maxWidth: '420px',
              lineHeight: 1.65,
              opacity: 0.85,
              margin: 0,
              transition: `font-size 0.6s ${ease}`,
            }}>
              Drop your schedule screenshots/files here — the AI will read them and extract them for you!
            </p>
          </div>

          {/* ── Drop zone ── */}
          <div
            role="button"
            tabIndex={0}
            aria-label="File drop zone. Click or drag files here."
            style={zone}
            onDragOver={onDragOver}
            onDragLeave={onDragLeave}
            onDrop={onDrop}
            onClick={() => inputRef.current?.click()}
            onKeyDown={e => e.key === 'Enter' && inputRef.current?.click()}
          >
            {/* Cloud upload icon */}
            <div style={{
              width: hasFiles ? '48px' : '64px', height: hasFiles ? '48px' : '64px',
              borderRadius: hasFiles ? '12px' : '16px',
              background: 'rgba(69, 7, 23, 0.08)',
              display: 'flex', alignItems: 'center', justifyContent: 'center',
              transition: `all 0.3s ${ease}`,
              transform: dragging ? 'scale(1.12)' : 'scale(1)',
            }}>
              {dragging
                ? <FolderOpen size={hasFiles ? 22 : 28} strokeWidth={2} color="#e5164c" />
                : <UploadCloud size={hasFiles ? 22 : 28} strokeWidth={2} color="#450717" />}
            </div>

            <p style={{ margin: 0, fontFamily: "'Average Sans', sans-serif", fontSize: hasFiles ? '0.92rem' : '1.05rem', color: '#000000', fontWeight: 600, transition: `font-size 0.5s ${ease}` }}>
              {dragging ? 'Drop to upload' : (hasFiles ? 'Drop more files here' : 'Drop files here, or click to browse')}
            </p>
            {!hasFiles && (
              <p style={{ margin: 0, fontSize: '0.78rem', color: '#000000', opacity: 0.7 }}>
                Images, PDFs, text files — multiple allowed
              </p>
            )}

            {/* Hidden file input */}
            <input
              ref={inputRef}
              type="file"
              multiple
              accept="image/*,.jfif,.jpg,.jpeg,.png,.webp,.pjpeg,application/pdf,.txt,.csv,.xls,.xlsx"
              style={{ display: 'none' }}
              onChange={onInputChange}
              aria-hidden="true"
            />
          </div>
        </div>

        {/* ═══ RIGHT COLUMN: File Panel ═══ */}
        {hasFiles && (
          <div
            className="fdz-right-panel"
            style={{
              flex: '1',
              minWidth: 0,
              display: 'flex',
              flexDirection: 'column',
              gap: '14px',
              padding: '20px',
              borderRadius: '24px',
              background: 'rgba(199, 146, 158, 0.48)',
              backdropFilter: 'blur(16px)',
              WebkitBackdropFilter: 'blur(16px)',
              border: '1px solid rgba(69, 7, 23, 0.25)',
              boxShadow: '0 8px 36px rgba(69, 7, 23, 0.16)',
            }}
          >
            {/* ── Header: count + clear ── */}
            <div style={{
              display: 'flex', justifyContent: 'space-between', alignItems: 'center',
              paddingBottom: '8px',
              borderBottom: '1px solid rgba(69, 7, 23, 0.15)',
            }}>
              <span style={{
                fontSize: '0.82rem', color: '#000000', opacity: 0.9,
                fontFamily: "'Average Sans', sans-serif",
                display: 'flex', alignItems: 'center', gap: '6px',
              }}>
                <span style={{
                  display: 'inline-flex', alignItems: 'center', justifyContent: 'center',
                  width: '22px', height: '22px', borderRadius: '7px',
                  background: 'rgba(229, 22, 76, 0.14)',
                  fontSize: '0.72rem', fontWeight: 700, color: '#e5164c',
                }}>
                  {entries.length}
                </span>
                file{entries.length !== 1 ? 's' : ''} added
              </span>
              <button
                onClick={clearAll}
                disabled={isUploading}
                style={{
                  background: 'none', border: 'none',
                  cursor: isUploading ? 'not-allowed' : 'pointer',
                  fontSize: '0.72rem', color: '#000000',
                  opacity: isUploading ? 0.3 : 0.7,
                  fontFamily: "'Average Sans', sans-serif",
                  padding: '4px 10px', borderRadius: '8px',
                  transition: 'opacity 0.15s, background 0.15s',
                }}
                onMouseEnter={e => {
                  if (!isUploading) {
                    e.currentTarget.style.opacity = '1'
                    e.currentTarget.style.background = 'rgba(229, 22, 76, 0.10)'
                    e.currentTarget.style.color = '#e5164c'
                  }
                }}
                onMouseLeave={e => {
                  if (!isUploading) {
                    e.currentTarget.style.opacity = '0.7'
                    e.currentTarget.style.background = 'none'
                    e.currentTarget.style.color = '#000000'
                  }
                }}
              >
                Clear all
              </button>
            </div>

            {/* ── Scrollable file list ── */}
            <div
              className="fdz-scroll"
              style={{
                display: 'flex', flexDirection: 'column', gap: '8px',
                maxHeight: '300px',
                overflowY: 'auto',
                paddingRight: '4px',
                scrollbarWidth: 'thin',
                scrollbarColor: 'rgba(47,43,64,0.12) transparent',
              }}
            >
              {entries.map((entry, i) => (
                <div key={entry.id} className="fdz-file-card" style={{ animationDelay: `${i * 0.05}s` }}>
                  <FileCard entry={entry} onRemove={() => removeEntry(entry.id)} disabled={isUploading} />
                </div>
              ))}
            </div>

            {/* ── Upload progress bar ── */}
            {isUploading && (
              <div style={{
                display: 'flex', flexDirection: 'column', gap: '8px',
                padding: '14px 16px',
                borderRadius: '12px',
                background: 'rgba(69, 7, 23, 0.08)',
                border: '1px solid rgba(69, 7, 23, 0.18)',
              }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <span style={{
                    fontSize: '0.78rem', color: '#000000',
                    fontFamily: "'Average Sans', sans-serif",
                  }}>
                    Analyzing {uploadProgress.currentFile}…
                  </span>
                  <span style={{
                    fontSize: '0.7rem', color: '#e5164c', opacity: 0.9, fontWeight: 700,
                  }}>
                    {uploadProgress.completed}/{uploadProgress.total}
                  </span>
                </div>
                <div style={{
                  height: '5px', borderRadius: '999px',
                  background: 'rgba(69, 7, 23, 0.15)',
                  overflow: 'hidden',
                }}>
                  <div style={{
                    height: '100%', borderRadius: '999px',
                    width: `${progressPct}%`,
                    background: 'linear-gradient(90deg, #e5164c, #450717)',
                    transition: 'width 0.4s ease',
                  }} />
                </div>
              </div>
            )}

            {/* ── Free-tier AI Rate Limit Notice ── */}
            {rateLimitNotice && (
              <div style={{
                padding: '12px 14px',
                borderRadius: '12px',
                background: 'rgba(199, 146, 158, 0.45)',
                border: '1px solid rgba(229, 22, 76, 0.35)',
                display: 'flex',
                alignItems: 'flex-start',
                justifyContent: 'space-between',
                gap: '10px',
              }}>
                <div style={{ display: 'flex', alignItems: 'flex-start', gap: '8px' }}>
                  <FileWarning size={16} strokeWidth={2.1} color="#e5164c" style={{ flexShrink: 0, marginTop: '2px' }} />
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '2px' }}>
                    <span style={{ fontSize: '0.78rem', fontWeight: 700, color: '#e5164c', fontFamily: "'Average Sans', sans-serif" }}>
                      Free-Tier AI Rate Limit Ongoing
                    </span>
                    <span style={{ fontSize: '0.73rem', color: '#000000', opacity: 0.85, lineHeight: 1.45 }}>
                      {rateLimitNotice}
                    </span>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setRateLimitNotice(null)}
                  aria-label="Dismiss rate limit notice"
                  style={{ background: 'none', border: 'none', cursor: 'pointer', color: '#450717', padding: '2px', opacity: 0.65 }}
                >
                  <X size={14} strokeWidth={2.2} />
                </button>
              </div>
            )}

            {/* ── Upload summary (success/error) ── */}
            {uploadSummary && uploadStatus !== 'uploading' && (
              <div style={{
                padding: '12px 16px',
                borderRadius: '12px',
                background: uploadStatus === 'error'
                  ? 'rgba(229, 22, 76, 0.12)'
                  : 'rgba(69, 7, 23, 0.10)',
                border: `1px solid ${uploadStatus === 'error' ? 'rgba(229, 22, 76, 0.32)' : 'rgba(69, 7, 23, 0.25)'}`,
                display: 'flex', flexDirection: 'column', gap: '4px',
              }}>
                <span style={{
                  fontSize: '0.82rem', fontFamily: "'Average Sans', sans-serif",
                  color: uploadStatus === 'error' ? '#e5164c' : '#000000',
                  fontWeight: 600,
                }}>
                  {uploadStatus === 'error'
                    ? 'Please add a schedule image'
                    : <span style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }}><Sparkles size={14} strokeWidth={2} color="#e5164c" /> {uploadSummary.totalShifts} date{uploadSummary.totalShifts !== 1 ? 's' : ''} extracted</span>
                  }
                </span>
                {uploadStatus === 'error' && (
                  <span style={{ fontSize: '0.74rem', color: '#000000', opacity: 0.78, lineHeight: 1.45 }}>
                    {uploadSummary.totalFiles === 1
                      ? 'This file does not look like a work schedule or calendar. Kindly upload a schedule image to continue.'
                      : 'None of the selected files matched a work schedule. Kindly add a schedule image to continue.'}
                  </span>
                )}
                {uploadSummary.totalDaysOff > 0 && uploadStatus === 'done' && (
                  <span style={{ fontSize: '0.74rem', color: '#000000', opacity: 0.75, display: 'inline-flex', alignItems: 'center', gap: '5px' }}>
                    Including {uploadSummary.totalDaysOff} day{uploadSummary.totalDaysOff !== 1 ? 's' : ''} off <Heart size={12} strokeWidth={2.1} color="#e5164c" fill="#e5164c" />
                  </span>
                )}
                {uploadSummary.failedCount > 0 && uploadStatus !== 'error' && (
                  <span style={{ fontSize: '0.74rem', color: '#e5164c', opacity: 0.95 }}>
                    {uploadSummary.failedCount} non-schedule file{uploadSummary.failedCount !== 1 ? 's' : ''} skipped
                  </span>
                )}
              </div>
            )}

            {/* ── Employee name input ── */}
            <div style={{
              display: 'flex',
              flexDirection: 'column',
              gap: '6px',
              marginTop: '4px',
            }}>
              <label
                htmlFor="employee-name-input"
                style={{
                  fontSize: '0.72rem',
                  color: '#000000',
                  opacity: 0.75,
                  fontFamily: "'Average Sans', sans-serif",
                  letterSpacing: '0.06em',
                }}
              >
                Whose schedule is this? <span style={{ opacity: 0.6, fontWeight: 400 }}>(optional)</span>
              </label>
              <input
                id="employee-name-input"
                type="text"
                value={employeeName}
                onChange={e => handleEmployeeNameChange(e.target.value)}
                placeholder="Optional — enter name if schedule lists multiple people…"
                disabled={isUploading}
                style={{
                  width: '100%',
                  padding: '10px 14px',
                  borderRadius: '12px',
                  border: '1px solid rgba(69, 7, 23, 0.25)',
                  background: 'rgba(255, 255, 255, 0.80)',
                  backdropFilter: 'blur(8px)',
                  WebkitBackdropFilter: 'blur(8px)',
                  fontSize: '0.84rem',
                  color: '#000000',
                  fontFamily: "'Average Sans', sans-serif",
                  outline: 'none',
                  transition: 'border-color 0.2s, box-shadow 0.2s',
                  boxSizing: 'border-box',
                  opacity: isUploading ? 0.5 : 1,
                  cursor: isUploading ? 'not-allowed' : 'text',
                }}
                onFocus={e => {
                  e.currentTarget.style.borderColor = '#e5164c'
                  e.currentTarget.style.boxShadow = '0 0 0 3px rgba(229, 22, 76, 0.16)'
                }}
                onBlur={e => {
                  e.currentTarget.style.borderColor = 'rgba(69, 7, 23, 0.25)'
                  e.currentTarget.style.boxShadow = 'none'
                }}
              />
              <p style={{
                fontSize: '0.67rem',
                color: '#000000',
                opacity: 0.65,
                margin: 0,
                lineHeight: 1.5,
              }}>
                Leave blank for single-person schedules, or enter a name to extract only that person&apos;s shifts
              </p>
            </div>

            {/* ── AI Pre-verification option ── */}
            {uploadStatus !== 'done' && (
              <label
                style={{
                  display: 'flex',
                  alignItems: 'flex-start',
                  gap: '10px',
                  padding: '10px 12px',
                  borderRadius: '12px',
                  background: 'rgba(219, 184, 190, 0.45)',
                  border: '1px solid rgba(69, 7, 23, 0.16)',
                  cursor: isUploading || isVerifying ? 'not-allowed' : 'pointer',
                  fontFamily: "'Average Sans', sans-serif",
                }}
              >
                <input
                  type="checkbox"
                  checked={verifyBeforeAnalyze}
                  onChange={e => setVerifyBeforeAnalyze(e.target.checked)}
                  disabled={isUploading || isVerifying}
                  style={{ accentColor: '#e5164c', marginTop: '2px', width: '15px', height: '15px', cursor: 'pointer' }}
                />
                <div style={{ display: 'flex', flexDirection: 'column', gap: '2px' }}>
                  <span style={{ fontSize: '0.78rem', fontWeight: 600, color: '#000000', display: 'inline-flex', alignItems: 'center', gap: '5px' }}>
                    <ShieldCheck size={14} strokeWidth={2.1} color="#e5164c" /> Verify file type with AI first
                  </span>
                  <span style={{ fontSize: '0.68rem', color: '#000000', opacity: 0.72, lineHeight: 1.4 }}>
                    Ask AI to identify each file and let you confirm it&apos;s a work schedule before analyzing
                  </span>
                </div>
              </label>
            )}

            {/* ── Submit / Confirm button ── */}
            {uploadStatus !== 'done' && (
              <button
                id="submit-files-btn"
                onClick={handleSubmit}
                disabled={isUploading || isVerifying}
                style={{
                  padding: '12px 28px',
                  borderRadius: '14px',
                  border: 'none',
                  cursor: isUploading || isVerifying ? 'not-allowed' : 'pointer',
                  fontFamily: "'Average Sans', sans-serif",
                  fontSize: '0.92rem',
                  fontWeight: 600,
                  letterSpacing: '0.04em',
                  color: '#ffffff',
                  background: isUploading || isVerifying
                    ? 'rgba(69, 7, 23, 0.45)'
                    : 'linear-gradient(135deg, #e5164c 0%, #450717 100%)',
                  boxShadow: isUploading || isVerifying
                    ? 'none'
                    : '0 4px 20px rgba(229, 22, 76, 0.30), 0 1px 4px rgba(69, 7, 23, 0.20)',
                  transition: 'all 0.3s ease',
                  transform: 'translateY(0)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: '10px',
                  width: '100%',
                  marginTop: '2px',
                }}
                onMouseEnter={e => {
                  if (!isUploading && !isVerifying) {
                    e.currentTarget.style.transform = 'translateY(-2px)'
                    e.currentTarget.style.boxShadow = '0 8px 30px rgba(229, 22, 76, 0.40), 0 2px 8px rgba(69, 7, 23, 0.28)'
                  }
                }}
                onMouseLeave={e => {
                  if (!isUploading && !isVerifying) {
                    e.currentTarget.style.transform = 'translateY(0)'
                    e.currentTarget.style.boxShadow = '0 4px 20px rgba(229, 22, 76, 0.30), 0 1px 4px rgba(69, 7, 23, 0.20)'
                  }
                }}
              >
                {isVerifying ? (
                  <>
                    <span style={{
                      display: 'inline-block', width: '16px', height: '16px',
                      border: '2px solid rgba(254,250,255,0.3)',
                      borderTopColor: '#FEFAFF',
                      borderRadius: '50%',
                      animation: 'spin 0.8s linear infinite',
                    }} />
                    Verifying file type…
                  </>
                ) : isUploading ? (
                  <>
                    <span style={{
                      display: 'inline-block', width: '16px', height: '16px',
                      border: '2px solid rgba(254,250,255,0.3)',
                      borderTopColor: '#FEFAFF',
                      borderRadius: '50%',
                      animation: 'spin 0.8s linear infinite',
                    }} />
                    Analyzing…
                  </>
                ) : (
                  <>
                    <Sparkles size={15} strokeWidth={2} /> {verifyBeforeAnalyze ? 'Verify & Analyze' : 'Confirm & Analyze'}
                  </>
                )}
              </button>
            )}
          </div>
        )}
      </section>

      {/* ── Pre-analysis AI File Verification Pop-up ── */}
      <AnimatePresence>
        {verificationModal && (
          <motion.div
            key="fdz-verify-overlay"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2 }}
            onClick={() => setVerificationModal(null)}
            style={{
              position: 'fixed',
              inset: 0,
              zIndex: 120,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              padding: '20px',
              backgroundColor: 'rgba(69, 7, 23, 0.28)',
              backdropFilter: 'blur(8px)',
              WebkitBackdropFilter: 'blur(8px)',
            }}
          >
            <motion.div
              key="fdz-verify-card"
              role="dialog"
              aria-modal="true"
              aria-labelledby="fdz-verify-title"
              initial={{ opacity: 0, scale: 0.95, y: 16 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.96, y: 12 }}
              transition={{ duration: 0.24, ease: [0.16, 1, 0.3, 1] }}
              onClick={e => e.stopPropagation()}
              style={{
                width: '100%',
                maxWidth: '480px',
                background: 'rgba(199, 146, 158, 0.45)',
                backdropFilter: 'blur(20px)',
                WebkitBackdropFilter: 'blur(20px)',
                borderRadius: '24px',
                padding: '24px 26px',
                border: '1px solid rgba(69, 7, 23, 0.24)',
                boxShadow: '0 20px 50px rgba(69, 7, 23, 0.22)',
                fontFamily: "'Average Sans', sans-serif",
                color: '#000000',
                display: 'flex',
                flexDirection: 'column',
                gap: '14px',
                textAlign: 'left',
              }}
            >
              <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: '12px' }}>
                <div>
                  <p style={{ margin: 0, fontSize: '0.68rem', letterSpacing: '0.14em', textTransform: 'uppercase', color: '#e5164c', fontWeight: 700 }}>
                    AI File Check
                  </p>
                  <h2 id="fdz-verify-title" style={{ margin: '4px 0 0', fontSize: '1.08rem', fontFamily: "'Rammetto One', cursive", color: '#450717' }}>
                    Confirm Work Schedule Files
                  </h2>
                </div>
                <button
                  onClick={() => setVerificationModal(null)}
                  aria-label="Close verification popup"
                  style={{
                    background: 'rgba(69, 7, 23, 0.08)',
                    border: 'none',
                    borderRadius: '8px',
                    width: '30px',
                    height: '30px',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    cursor: 'pointer',
                    color: '#450717',
                  }}
                >
                  <X size={15} strokeWidth={2.2} />
                </button>
              </div>

              <p style={{ margin: 0, fontSize: '0.8rem', color: '#000000', opacity: 0.85, lineHeight: 1.5 }}>
                Please confirm whether each file below is a work schedule image before the AI extracts your shifts:
              </p>

              <div style={{ display: 'flex', flexDirection: 'column', gap: '10px', maxHeight: '260px', overflowY: 'auto' }}>
                {verificationModal.items.map(item => (
                  <div
                    key={item.id}
                    style={{
                      padding: '12px 14px',
                      borderRadius: '14px',
                      background: 'rgba(219, 184, 190, 0.45)',
                      border: `1px solid ${item.confirmed ? 'rgba(69, 7, 23, 0.25)' : 'rgba(229, 22, 76, 0.35)'}`,
                      display: 'flex',
                      flexDirection: 'column',
                      gap: '6px',
                    }}
                  >
                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '8px', flexWrap: 'wrap' }}>
                      <span style={{ fontSize: '0.82rem', fontWeight: 700, color: '#450717', wordBreak: 'break-word' }}>
                        {item.filename}
                      </span>
                      <span style={{
                        fontSize: '0.66rem',
                        fontWeight: 700,
                        padding: '2px 8px',
                        borderRadius: '999px',
                        background: item.is_schedule ? 'rgba(69, 7, 23, 0.12)' : 'rgba(229, 22, 76, 0.14)',
                        color: item.is_schedule ? '#450717' : '#e5164c',
                      }}>
                        {item.detected_type}
                      </span>
                    </div>

                    <p style={{ margin: 0, fontSize: '0.74rem', color: '#000000', opacity: 0.8, lineHeight: 1.4 }}>
                      {item.reason}
                      {item.is_schedule && !item.has_times ? ' (No shift times shown — days will be marked as working without specific times.)' : ''}
                    </p>

                    <div style={{ display: 'flex', gap: '8px', marginTop: '2px' }}>
                      <button
                        type="button"
                        onClick={() => setVerificationModal(prev => prev ? {
                          items: prev.items.map(x => x.id === item.id ? { ...x, confirmed: true } : x)
                        } : null)}
                        style={{
                          flex: 1,
                          padding: '6px 10px',
                          borderRadius: '8px',
                          border: item.confirmed ? '1.5px solid #450717' : '1px solid rgba(69, 7, 23, 0.2)',
                          background: item.confirmed ? '#450717' : 'transparent',
                          color: item.confirmed ? '#ffffff' : '#000000',
                          fontSize: '0.72rem',
                          fontWeight: 600,
                          cursor: 'pointer',
                          display: 'inline-flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          gap: '4px',
                        }}
                      >
                        <Check size={12} strokeWidth={2.3} /> Yes, Work Schedule
                      </button>
                      <button
                        type="button"
                        onClick={() => setVerificationModal(prev => prev ? {
                          items: prev.items.map(x => x.id === item.id ? { ...x, confirmed: false } : x)
                        } : null)}
                        style={{
                          padding: '6px 12px',
                          borderRadius: '8px',
                          border: !item.confirmed ? '1.5px solid #e5164c' : '1px solid rgba(69, 7, 23, 0.2)',
                          background: !item.confirmed ? '#e5164c' : 'transparent',
                          color: !item.confirmed ? '#ffffff' : '#000000',
                          fontSize: '0.72rem',
                          fontWeight: 600,
                          cursor: 'pointer',
                        }}
                      >
                        Skip
                      </button>
                    </div>
                  </div>
                ))}
              </div>

              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '10px', marginTop: '4px' }}>
                <button
                  type="button"
                  onClick={() => setVerificationModal(null)}
                  style={{
                    padding: '9px 16px',
                    borderRadius: '12px',
                    border: '1px solid rgba(69, 7, 23, 0.25)',
                    background: 'rgba(219, 184, 190, 0.45)',
                    color: '#000000',
                    fontSize: '0.8rem',
                    fontWeight: 600,
                    cursor: 'pointer',
                  }}
                >
                  Cancel
                </button>
                <button
                  type="button"
                  disabled={verificationModal.items.filter(i => i.confirmed).length === 0}
                  onClick={handleConfirmVerification}
                  style={{
                    padding: '9px 20px',
                    borderRadius: '12px',
                    border: 'none',
                    background: verificationModal.items.filter(i => i.confirmed).length === 0
                      ? 'rgba(69, 7, 23, 0.35)'
                      : 'linear-gradient(135deg, #e5164c 0%, #450717 100%)',
                    color: '#ffffff',
                    fontSize: '0.8rem',
                    fontWeight: 600,
                    cursor: verificationModal.items.filter(i => i.confirmed).length === 0 ? 'not-allowed' : 'pointer',
                    boxShadow: '0 4px 16px rgba(229, 22, 76, 0.28)',
                  }}
                >
                  Analyze Confirmed ({verificationModal.items.filter(i => i.confirmed).length})
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* ── Mixed-batch non-schedule error pop-up ── */}
      <AnimatePresence>
        {mixedErrorModal && (
          <motion.div
            key="fdz-mixed-error-overlay"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2 }}
            onClick={() => setMixedErrorModal(null)}
            style={{
              position: 'fixed',
              inset: 0,
              zIndex: 120,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              padding: '20px',
              backgroundColor: 'rgba(69, 7, 23, 0.28)',
              backdropFilter: 'blur(8px)',
              WebkitBackdropFilter: 'blur(8px)',
            }}
          >
            <motion.div
              key="fdz-mixed-error-card"
              role="alertdialog"
              aria-modal="true"
              aria-labelledby="fdz-mixed-error-title"
              initial={{ opacity: 0, scale: 0.95, y: 16 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.96, y: 12 }}
              transition={{ duration: 0.24, ease: [0.16, 1, 0.3, 1] }}
              onClick={e => e.stopPropagation()}
              style={{
                width: '100%',
                maxWidth: '440px',
                background: 'rgba(199, 146, 158, 0.45)',
                backdropFilter: 'blur(20px)',
                WebkitBackdropFilter: 'blur(20px)',
                borderRadius: '24px',
                padding: '24px 26px',
                border: '1px solid rgba(229, 22, 76, 0.32)',
                boxShadow: '0 20px 50px rgba(69, 7, 23, 0.22)',
                fontFamily: "'Average Sans', sans-serif",
                color: '#000000',
                position: 'relative',
                display: 'flex',
                flexDirection: 'column',
                gap: '14px',
                textAlign: 'left',
              }}
            >
              <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: '12px' }}>
                <div>
                  <p style={{ margin: 0, fontSize: '0.68rem', letterSpacing: '0.14em', textTransform: 'uppercase', color: '#e5164c', fontWeight: 700 }}>
                    File Validation Notice
                  </p>
                  <h2 id="fdz-mixed-error-title" style={{ margin: '4px 0 0', fontSize: '1.1rem', fontFamily: "'Rammetto One', cursive", color: '#450717' }}>
                    Non-Schedule File Detected
                  </h2>
                </div>
                <button
                  onClick={() => setMixedErrorModal(null)}
                  aria-label="Close error popup"
                  style={{
                    background: 'rgba(69, 7, 23, 0.08)',
                    border: 'none',
                    borderRadius: '8px',
                    width: '30px',
                    height: '30px',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    cursor: 'pointer',
                    color: '#450717',
                    fontSize: '14px',
                    flexShrink: 0,
                  }}
                >
                  <X size={15} strokeWidth={2.2} />
                </button>
              </div>

              <p style={{ margin: 0, fontSize: '0.82rem', color: '#000000', opacity: 0.85, lineHeight: 1.5 }}>
                Your valid schedule{mixedErrorModal.succeededCount > 1 ? 's were' : ' was'} processed, but the following file{mixedErrorModal.failedFiles.length > 1 ? 's could not be read as a schedule' : ' could not be read as a schedule'}:
              </p>

              <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', maxHeight: '200px', overflowY: 'auto' }}>
                {mixedErrorModal.failedFiles.map((item, idx) => (
                  <div
                    key={idx}
                    style={{
                      padding: '10px 12px',
                      borderRadius: '12px',
                      background: 'rgba(219, 184, 190, 0.45)',
                      border: '1px solid rgba(229, 22, 76, 0.28)',
                      display: 'flex',
                      flexDirection: 'column',
                      gap: '4px',
                    }}
                  >
                    <span style={{ fontSize: '0.8rem', fontWeight: 700, color: '#e5164c', wordBreak: 'break-word', display: 'inline-flex', alignItems: 'center', gap: '6px' }}>
                      <FileWarning size={14} strokeWidth={2.1} /> {item.filename}
                    </span>
                    <span style={{ fontSize: '0.76rem', color: '#000000', opacity: 0.85, lineHeight: 1.4 }}>
                      {item.error}
                    </span>
                  </div>
                ))}
              </div>

              <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: '4px' }}>
                <button
                  onClick={() => setMixedErrorModal(null)}
                  style={{
                    padding: '9px 20px',
                    borderRadius: '12px',
                    border: 'none',
                    background: 'linear-gradient(135deg, #e5164c 0%, #450717 100%)',
                    color: '#ffffff',
                    fontFamily: "'Average Sans', sans-serif",
                    fontSize: '0.82rem',
                    fontWeight: 600,
                    cursor: 'pointer',
                    boxShadow: '0 4px 16px rgba(229, 22, 76, 0.28)',
                  }}
                >
                  Got it
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  )
}

// ─── FileCard sub-component ───────────────────────────────────────────────────

function FileCard({ entry, onRemove, disabled }: { entry: FileEntry; onRemove: () => void; disabled?: boolean }) {
  const { file, preview, identified } = entry
  const [imgError, setImgError] = useState(false)

  return (
    <div style={{
      display: 'flex', alignItems: 'center', gap: '12px',
      padding: '10px 14px',
      borderRadius: '14px',
      background: 'rgba(219, 184, 190, 0.50)',
      backdropFilter: 'blur(8px)',
      WebkitBackdropFilter: 'blur(8px)',
      border: '1px solid rgba(69, 7, 23, 0.18)',
      boxShadow: '0 2px 8px rgba(69, 7, 23, 0.08)',
      transition: 'box-shadow 0.2s, opacity 0.2s',
      opacity: disabled ? 0.6 : 1,
    }}>

      {/* Thumbnail or icon */}
      {preview && !imgError ? (
        <img
          src={preview}
          alt={file.name}
          onError={() => setImgError(true)}
          style={{
            width: '40px', height: '40px', objectFit: 'cover',
            borderRadius: '8px', flexShrink: 0,
            border: '1px solid rgba(69, 7, 23, 0.15)',
          }}
        />
      ) : (
        <div style={{
          width: '40px', height: '40px', borderRadius: '8px', flexShrink: 0,
          background: `${identified.color}14`,
          display: 'flex', alignItems: 'center', justifyContent: 'center',
        }}>
          <FileTypeIcon kind={identified.kind} color={identified.color} size={18} />
        </div>
      )}

      {/* File info */}
      <div style={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column', gap: '2px' }}>
        <span style={{
          fontSize: '0.82rem', fontWeight: 600,
          color: '#000000',
          fontFamily: "'Average Sans', sans-serif",
          whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis',
        }}>
          {file.name}
        </span>
        <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
          {/* Type badge */}
          <span style={{
            display: 'inline-flex', alignItems: 'center', gap: '4px',
            fontSize: '0.64rem', fontWeight: 600, letterSpacing: '0.04em',
            color: identified.color,
            background: `${identified.color}14`,
            border: `1px solid ${identified.color}28`,
            padding: '1px 7px', borderRadius: '999px',
          }}>
            <FileTypeIcon kind={identified.kind} color={identified.color} size={11} /> {identified.label}
          </span>
          {/* File size */}
          <span style={{ fontSize: '0.68rem', color: 'var(--color-text)', opacity: 0.5 }}>
            {formatBytes(file.size)}
          </span>
        </div>
      </div>

      {/* Remove button */}
      <button
        onClick={e => { e.stopPropagation(); onRemove() }}
        aria-label={`Remove ${file.name}`}
        disabled={disabled}
        style={{
          background: 'none', border: 'none',
          cursor: disabled ? 'not-allowed' : 'pointer',
          color: '#450717', opacity: disabled ? 0.15 : 0.45,
          display: 'flex', alignItems: 'center', justifyContent: 'center',
          padding: '4px', borderRadius: '6px',
          transition: 'opacity 0.15s',
          flexShrink: 0,
        }}
        onMouseEnter={e => !disabled && (e.currentTarget.style.opacity = '0.9')}
        onMouseLeave={e => !disabled && (e.currentTarget.style.opacity = '0.45')}
      >
        <X size={15} strokeWidth={2.2} />
      </button>
    </div>
  )
}
