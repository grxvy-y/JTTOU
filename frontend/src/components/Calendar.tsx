import { useState, useEffect, useMemo, useRef } from 'react'
import { useAuth } from '../context/AuthContext'
import type {
  WeatherData,
  Shift,
  DayOffWeather,
} from '../services/api'
import {
  fetchCurrentWeather,
  fetchWeatherForecast,
  fetchDaysOffWeather,
  fetchShifts,
} from '../services/api'

// ─── Constants ────────────────────────────────────────────────────────────────

const MONTHS = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
]

const DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']

const YEAR_RANGE_BEHIND = 5
const YEAR_RANGE_AHEAD = 10

// ─── Extended Shift Type ─────────────────────────────────────────────────────

export interface LocalShift extends Shift {
  label?: string
  notes?: string
  event_type?: 'work' | 'day_off' | 'personal'
}

// ─── Helpers ─────────────────────────────────────────────────────────────────

function getDaysInMonth(year: number, month: number) {
  return new Date(year, month + 1, 0).getDate()
}

function getFirstDayOfMonth(year: number, month: number) {
  return new Date(year, month, 1).getDay()
}

function buildYearList(current: number): number[] {
  const years: number[] = []
  for (let y = current - YEAR_RANGE_BEHIND; y <= current + YEAR_RANGE_AHEAD; y++) {
    years.push(y)
  }
  return years
}

function toDateKey(year: number, monthZeroIndexed: number, day: number): string {
  const m = String(monthZeroIndexed + 1).padStart(2, '0')
  const d = String(day).padStart(2, '0')
  return `${year}-${m}-${d}`
}

function isSameDay(d1: Date, y: number, m: number, d: number) {
  return d1.getFullYear() === y && d1.getMonth() === m && d1.getDate() === d
}

function getWeekBounds(year: number, month: number, day: number) {
  const date = new Date(year, month, day)
  const dow = date.getDay()
  const sun = new Date(date); sun.setDate(date.getDate() - dow)
  const keys: string[] = []
  for (let i = 0; i < 7; i++) {
    const d = new Date(sun); d.setDate(sun.getDate() + i)
    const m0 = String(d.getMonth() + 1).padStart(2, '0')
    const d0 = String(d.getDate()).padStart(2, '0')
    keys.push(`${d.getFullYear()}-${m0}-${d0}`)
  }
  return keys
}

// ─── Inline Style Tokens ──────────────────────────────────────────────────────

const accent  = 'var(--color-accent)'
const primary = 'var(--color-primary)'
const text    = 'var(--color-text)'
const font    = "'ADLaM Display', cursive"
const ease    = 'cubic-bezier(0.4, 0, 0.2, 1)'

// ─── Event type config ────────────────────────────────────────────────────────

const EVENT_TYPES = [
  { value: 'work'     as const, label: 'Work shift',       icon: '💼', color: '#5a7aaa' },
  { value: 'day_off'  as const, label: 'Day off',           icon: '💕', color: '#b05a7a' },
  { value: 'personal' as const, label: 'Personal activity', icon: '🎉', color: '#7a9a5a' },
]

function getEventType(shift: LocalShift) {
  if (shift.event_type === 'personal') return EVENT_TYPES[2]
  if (shift.is_day_off || shift.event_type === 'day_off') return EVENT_TYPES[1]
  return EVENT_TYPES[0]
}

// ─── Sub-Components ───────────────────────────────────────────────────────────

function ArrowBtn({ dir, onClick, disabled }: { dir: 'left' | 'right'; onClick: () => void; disabled?: boolean }) {
  const [hov, setHov] = useState(false)
  return (
    <button
      onClick={onClick}
      disabled={disabled}
      aria-label={dir === 'left' ? 'Previous month' : 'Next month'}
      onMouseEnter={() => setHov(true)}
      onMouseLeave={() => setHov(false)}
      style={{
        width: '32px', height: '32px', borderRadius: '10px',
        border: `1px solid ${hov ? 'rgba(47,43,64,0.28)' : 'rgba(47,43,64,0.12)'}`,
        background: hov ? 'rgba(47,43,64,0.08)' : 'rgba(254,250,255,0.50)',
        color: accent, display: 'flex', alignItems: 'center', justifyContent: 'center',
        cursor: disabled ? 'default' : 'pointer', opacity: disabled ? 0.3 : 1,
        transition: 'all 0.15s ease', flexShrink: 0, fontSize: '16px',
      }}
    >
      {dir === 'left' ? '‹' : '›'}
    </button>
  )
}

function StyledSelect({ value, onChange, options, ariaLabel }: {
  value: string | number
  onChange: (v: string) => void
  options: { value: string | number; label: string }[]
  ariaLabel: string
}) {
  return (
    <div style={{ position: 'relative', display: 'inline-block' }}>
      <select
        aria-label={ariaLabel}
        value={value}
        onChange={e => onChange(e.target.value)}
        style={{
          appearance: 'none', WebkitAppearance: 'none',
          background: 'rgba(254,250,255,0.65)', border: '1px solid rgba(47,43,64,0.16)',
          borderRadius: '10px', color: accent, fontFamily: font, fontSize: '0.95rem',
          fontWeight: 400, padding: '6px 30px 6px 12px', cursor: 'pointer', outline: 'none',
          backdropFilter: 'blur(6px)', WebkitBackdropFilter: 'blur(6px)',
          transition: 'border-color 0.15s',
        }}
        onFocus={e => (e.currentTarget.style.borderColor = 'rgba(47,43,64,0.40)')}
        onBlur={e => (e.currentTarget.style.borderColor = 'rgba(47,43,64,0.16)')}
      >
        {options.map(o => <option key={o.value} value={o.value}>{o.label}</option>)}
      </select>
      <span style={{ position: 'absolute', right: '10px', top: '50%', transform: 'translateY(-50%)', pointerEvents: 'none', color: accent, fontSize: '11px', opacity: 0.6 }}>▾</span>
    </div>
  )
}

function DayCell({ day, isCurrentMonth, today, selected, weather, shift, partnerShift, dots, onClick }: {
  day: number | null
  isCurrentMonth: boolean
  today: boolean
  selected: boolean
  weather?: WeatherData | null
  shift?: LocalShift | null
  partnerShift?: LocalShift | null
  dots?: { color: string; label?: string }[]
  onClick?: () => void
}) {
  const [hov, setHov] = useState(false)

  if (day === null) return <div style={{ minHeight: '52px', borderRadius: '12px' }} />

  let bg = 'transparent'
  let color = isCurrentMonth ? text : 'rgba(57,61,59,0.25)'
  let border = '1px solid transparent'
  let fontWeight: React.CSSProperties['fontWeight'] = 400
  let shadow = 'none'

  const evType = shift ? getEventType(shift) : null

  if (today) {
    bg = accent; color = primary; border = `1px solid ${accent}`; fontWeight = 700
    shadow = '0 3px 10px rgba(47,43,64,0.25)'
  } else if (selected) {
    bg = 'rgba(47,43,64,0.14)'; border = `1px solid rgba(47,43,64,0.35)`
    color = accent; fontWeight = 600; shadow = '0 2px 8px rgba(47,43,64,0.08)'
  } else if (shift?.event_type === 'personal' && !today && !selected) {
    bg = 'rgba(122,154,90,0.08)'; border = '1px solid rgba(122,154,90,0.18)'
  } else if (hov && isCurrentMonth) {
    bg = 'rgba(47,43,64,0.07)'; border = '1px solid rgba(47,43,64,0.18)'; color = accent
  }

  return (
    <button
      onClick={onClick}
      onMouseEnter={() => setHov(true)}
      onMouseLeave={() => setHov(false)}
      aria-label={`Day ${day}${evType ? ' – ' + evType.label : ''}`}
      aria-pressed={selected}
      title={shift?.label || evType?.label}
      style={{
        minHeight: '52px', borderRadius: '12px', border, background: bg, color,
        fontFamily: font, fontSize: '0.82rem', fontWeight,
        cursor: isCurrentMonth ? 'pointer' : 'default',
        display: 'flex', flexDirection: 'column', alignItems: 'center',
        justifyContent: 'space-between', padding: '4px 2px 3px',
        transition: 'all 0.15s ease', boxShadow: shadow, width: '100%',
        position: 'relative', boxSizing: 'border-box',
      }}
    >
      <span style={{ lineHeight: 1 }}>{day}</span>
      {isCurrentMonth && (
        <div style={{ display: 'flex', alignItems: 'center', gap: '2px', minHeight: '16px' }}>
          {weather ? (
            <span title={`${weather.condition}: ${Math.round(weather.temp)}°`} style={{ fontSize: '0.68rem', lineHeight: 1, opacity: today ? 0.95 : 0.85, display: 'inline-flex', alignItems: 'center', gap: '1px' }}>
              <span>{weather.emoji}</span>
              <span style={{ fontSize: '0.62rem', fontWeight: 600 }}>{Math.round(weather.temp)}°</span>
            </span>
          ) : evType ? (
            <span title={evType.label} style={{ fontSize: '0.68rem', lineHeight: 1 }}>{evType.icon}</span>
          ) : null}
        </div>
      )}
      {isCurrentMonth && (
        <div style={{ display: 'flex', gap: '2px', height: '4px', alignItems: 'center' }}>
          {dots && dots.length > 0 ? (
            dots.slice(0, 4).map((d, i) => (
              <span
                key={i}
                title={d.label}
                style={{
                  width: '4px',
                  height: '4px',
                  borderRadius: '50%',
                  backgroundColor: today ? '#FEFAFF' : d.color,
                  opacity: today ? 0.95 : 0.85,
                }}
              />
            ))
          ) : (
            <>
              {evType && <span style={{ width: '4px', height: '4px', borderRadius: '50%', backgroundColor: today ? '#FEFAFF' : evType.color }} />}
              {partnerShift && (() => {
                const pEvType = getEventType(partnerShift)
                return <span style={{ width: '4px', height: '4px', borderRadius: '50%', backgroundColor: today ? 'rgba(254,250,255,0.7)' : pEvType.color, opacity: 0.7 }} />
              })()}
            </>
          )}
        </div>
      )}
    </button>
  )
}

// ─── Day Detail Panel (Split View & List View) ────────────────────────────────

function formatCompactTime(startTime?: string | null, endTime?: string | null): string {
  if (!startTime) return 'Scheduled'
  const toShort = (t: string) => {
    const parts = t.split(':')
    const hRaw = parseInt(parts[0], 10)
    const m = parts[1] || '00'
    const h12 = hRaw > 12 ? hRaw - 12 : (hRaw === 0 ? 12 : hRaw)
    if (m === '00') return `${h12}`
    return `${h12}:${m}`
  }
  const s = toShort(startTime)
  if (!endTime) return s
  const e = toShort(endTime)
  return `${s}–${e}`
}

function ActivityChip({ shift, ownerColor, ownerLabel }: {
  shift: LocalShift
  ownerColor: string
  ownerLabel: string
}) {
  const [expanded, setExpanded] = useState(false)
  const evType = getEventType(shift)
  const title = shift.label || evType.label
  const timeStr = shift.start_time
    ? formatCompactTime(shift.start_time, shift.end_time)
    : shift.is_day_off ? 'All day' : 'Scheduled'
  const fullTimeStr = shift.start_time
    ? `${shift.start_time.slice(0, 5)}${shift.end_time ? ' – ' + shift.end_time.slice(0, 5) : ''}`
    : null

  return (
    <div
      style={{
        borderRadius: '12px',
        border: `1.5px solid ${ownerColor}30`,
        background: `${ownerColor}0C`,
        overflow: 'hidden',
        transition: 'all 0.2s ease',
      }}
    >
      {/* Main chip button */}
      <button
        onClick={() => setExpanded(!expanded)}
        style={{
          width: '100%',
          padding: '10px 14px',
          border: 'none',
          background: 'transparent',
          cursor: 'pointer',
          display: 'flex',
          flexDirection: 'column',
          gap: '6px',
          textAlign: 'left',
          fontFamily: font,
        }}
      >
        {/* Title row */}
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px', width: '100%' }}>
          <span style={{ fontSize: '14px' }}>{evType.icon}</span>
          <span style={{
            fontSize: '0.82rem',
            fontWeight: 600,
            color: accent,
            flex: 1,
            overflow: 'hidden',
            textOverflow: 'ellipsis',
            whiteSpace: 'nowrap',
          }}>
            {title}
          </span>
          <span style={{
            fontSize: '0.65rem',
            color: ownerColor,
            opacity: 0.7,
            transform: expanded ? 'rotate(180deg)' : 'rotate(0deg)',
            transition: 'transform 0.2s ease',
          }}>
            ▾
          </span>
        </div>

        {/* Time detail at the bottom of the chip */}
        <div style={{
          display: 'flex',
          alignItems: 'center',
          gap: '6px',
        }}>
          <span style={{
            fontSize: '0.68rem',
            padding: '2px 8px',
            borderRadius: '6px',
            background: `${ownerColor}18`,
            color: ownerColor,
            fontWeight: 600,
            letterSpacing: '0.02em',
          }}>
            {timeStr}
          </span>
          <span style={{
            width: '6px', height: '6px', borderRadius: '50%',
            backgroundColor: evType.color,
            flexShrink: 0,
          }} />
        </div>
      </button>

      {/* Expanded details */}
      {expanded && (
        <div style={{
          padding: '0 14px 12px',
          borderTop: `1px solid ${ownerColor}15`,
          animation: 'slideDownDetails 0.2s ease both',
        }}>
          <div style={{
            marginTop: '10px',
            padding: '10px 12px',
            borderRadius: '10px',
            background: 'rgba(254,250,255,0.85)',
            border: '1px solid rgba(47,43,64,0.08)',
            display: 'flex',
            flexDirection: 'column',
            gap: '8px',
          }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
              <span style={{ fontSize: '0.68rem', color: text, opacity: 0.5, textTransform: 'uppercase', letterSpacing: '0.08em' }}>
                {ownerLabel}'s event
              </span>
            </div>

            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px' }}>
              <span style={{
                fontSize: '0.72rem',
                padding: '3px 10px',
                borderRadius: '8px',
                background: `${evType.color}15`,
                border: `1px solid ${evType.color}30`,
                color: evType.color,
                fontWeight: 600,
              }}>
                {evType.label}
              </span>
              {shift.start_time && (
                <span style={{
                  fontSize: '0.72rem',
                  padding: '3px 10px',
                  borderRadius: '8px',
                  background: 'rgba(47,43,64,0.05)',
                  color: accent,
                }}>
                  🕐 {fullTimeStr && fullTimeStr !== timeStr ? `${fullTimeStr} (${timeStr})` : timeStr}
                </span>
              )}
            </div>

            {shift.notes && (
              <div style={{
                fontSize: '0.74rem',
                color: text,
                opacity: 0.75,
                fontStyle: 'italic',
                paddingTop: '4px',
                borderTop: '1px solid rgba(47,43,64,0.06)',
              }}>
                📝 {shift.notes}
              </div>
            )}

            {shift.raw_text && !shift.notes && (
              <div style={{
                fontSize: '0.72rem',
                color: text,
                opacity: 0.55,
              }}>
                {shift.raw_text}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  )
}

export interface UserScheduleEntry {
  id: string
  username: string
  displayName: string
  role: 'admin' | 'pookie' | 'user'
  color: string
  badgeText: string
  isCurrentUser: boolean
  shift: LocalShift | null
}

function DayDetailPanel({
  dateKey,
  dateLabel,
  users,
  isListMode,
  onClose,
  onEditMine,
}: {
  dateKey: string
  dateLabel: string
  users: UserScheduleEntry[]
  isListMode: boolean
  onClose: () => void
  onEditMine: () => void
}) {
  const busyUsers = users.filter(u => u.shift && !u.shift.is_day_off)
  const freeUsers = users.filter(u => !u.shift || u.shift.is_day_off)
  const allBusy = busyUsers.length === users.length && users.length > 0
  const allFree = busyUsers.length === 0
  const bothBusy = users.length >= 2 && users.slice(0, 2).every(u => u.shift && !u.shift.is_day_off)

  return (
    <div style={{
      width: '100%',
      maxWidth: isListMode ? '480px' : '440px',
      borderRadius: '20px',
      background: 'rgba(254,250,255,0.94)',
      backdropFilter: 'blur(16px)',
      WebkitBackdropFilter: 'blur(16px)',
      border: '1px solid rgba(47,43,64,0.12)',
      boxShadow: '0 8px 40px rgba(47,43,64,0.12)',
      overflow: 'hidden',
      animation: 'slideInPanel 0.3s cubic-bezier(0.34,1.56,0.64,1) both',
      display: 'flex',
      flexDirection: 'column',
      position: 'sticky' as const,
      top: '20px',
      alignSelf: 'flex-start',
      flexShrink: 0,
      transition: 'max-width 0.25s ease',
    }}>
      <style>{`
        @keyframes slideInPanel { from { opacity: 0; transform: translateX(30px); } to { opacity: 1; transform: translateX(0); } }
        @keyframes slideDownDetails { from { opacity: 0; max-height: 0; } to { opacity: 1; max-height: 300px; } }
      `}</style>

      {/* Header */}
      <div style={{
        padding: '16px 20px 12px',
        borderBottom: '1px solid rgba(47,43,64,0.08)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        background: isListMode ? 'rgba(90, 122, 170, 0.04)' : 'transparent',
      }}>
        <div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
            <p style={{ margin: 0, fontSize: '0.65rem', letterSpacing: '0.12em', textTransform: 'uppercase', color: accent, opacity: 0.5 }}>
              {isListMode ? 'Synced Team Details' : 'Day Details'}
            </p>
            {isListMode && (
              <span style={{
                fontSize: '0.58rem',
                padding: '1px 6px',
                borderRadius: '6px',
                background: 'rgba(90, 122, 170, 0.15)',
                color: '#5a7aaa',
                fontWeight: 700,
                letterSpacing: '0.04em',
              }}>
                LIST VIEW ({users.length})
              </span>
            )}
          </div>
          <h3 style={{ margin: '2px 0 0 0', fontFamily: font, fontSize: '1rem', fontWeight: 700, color: accent }}>
            {dateLabel}
          </h3>
        </div>

        <div style={{ display: 'flex', gap: '6px', alignItems: 'center' }}>
          {/* Status badge */}
          {isListMode ? (
            <span style={{
              fontSize: '0.64rem',
              padding: '3px 9px',
              borderRadius: '999px',
              background: allBusy ? 'rgba(176,90,122,0.14)' : (allFree ? 'rgba(122,154,90,0.14)' : 'rgba(90,122,170,0.12)'),
              color: allBusy ? '#b05a7a' : (allFree ? '#415e24' : '#5a7aaa'),
              fontWeight: 700,
              letterSpacing: '0.03em',
            }}>
              {allBusy ? 'ALL BUSY' : (allFree ? 'ALL FREE' : `${busyUsers.length}/${users.length} BUSY`)}
            </span>
          ) : (
            <span style={{
              fontSize: '0.62rem',
              padding: '3px 8px',
              borderRadius: '999px',
              background: bothBusy ? 'rgba(176,90,122,0.12)' : (allFree ? 'rgba(122,154,90,0.12)' : 'rgba(90,122,170,0.12)'),
              color: bothBusy ? '#b05a7a' : (allFree ? '#415e24' : '#5a7aaa'),
              fontWeight: 700,
              letterSpacing: '0.04em',
            }}>
              {bothBusy ? 'BOTH BUSY' : (allFree ? 'BOTH FREE' : (busyUsers.length === 1 ? `${busyUsers[0].displayName.toUpperCase()} BUSY` : 'SCHEDULE'))}
            </span>
          )}

          <button
            onClick={onClose}
            aria-label="Close detail panel"
            style={{
              background: 'rgba(47,43,64,0.07)',
              border: 'none',
              borderRadius: '8px',
              width: '28px', height: '28px',
              display: 'flex', alignItems: 'center', justifyContent: 'center',
              cursor: 'pointer', color: accent, fontSize: '13px',
              transition: 'background 0.15s',
            }}
            onMouseEnter={e => e.currentTarget.style.background = 'rgba(47,43,64,0.14)'}
            onMouseLeave={e => e.currentTarget.style.background = 'rgba(47,43,64,0.07)'}
          >
            ✕
          </button>
        </div>
      </div>

      {/* Main Content Area */}
      {isListMode ? (
        /* ─── List Format View (Admin + Pookie + All Synced Users) ─── */
        <div style={{
          padding: '14px 16px',
          display: 'flex',
          flexDirection: 'column',
          gap: '12px',
          overflowY: 'auto',
          maxHeight: 'calc(100vh - 200px)',
        }}>
          {users.map(u => {
            const isUserBusy = u.shift && !u.shift.is_day_off
            return (
              <div
                key={u.id}
                style={{
                  padding: '12px 14px',
                  borderRadius: '14px',
                  border: `1.5px solid ${u.color}25`,
                  background: `${u.color}06`,
                  display: 'flex',
                  flexDirection: 'column',
                  gap: '8px',
                }}
              >
                {/* User card header */}
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                    <span style={{
                      width: '9px',
                      height: '9px',
                      borderRadius: '50%',
                      backgroundColor: u.color,
                      flexShrink: 0,
                    }} />
                    <span style={{
                      fontFamily: font,
                      fontSize: '0.86rem',
                      fontWeight: 700,
                      color: accent,
                    }}>
                      {u.displayName}
                    </span>
                    <span style={{
                      fontSize: '0.62rem',
                      padding: '2px 7px',
                      borderRadius: '999px',
                      background: `${u.color}18`,
                      color: u.color,
                      fontWeight: 700,
                      letterSpacing: '0.04em',
                      textTransform: 'uppercase',
                    }}>
                      {u.badgeText}
                    </span>
                  </div>

                  <span style={{
                    fontSize: '0.64rem',
                    fontWeight: 700,
                    padding: '2px 8px',
                    borderRadius: '999px',
                    background: isUserBusy ? `${u.color}18` : 'rgba(122,154,90,0.15)',
                    color: isUserBusy ? u.color : '#415e24',
                    letterSpacing: '0.02em',
                  }}>
                    {isUserBusy ? 'BUSY' : 'FREE'}
                  </span>
                </div>

                {/* Activity Chip or Free Day */}
                {u.shift ? (
                  <ActivityChip shift={u.shift} ownerColor={u.color} ownerLabel={u.displayName} />
                ) : (
                  <div style={{
                    padding: '10px 14px',
                    borderRadius: '10px',
                    background: 'rgba(254,250,255,0.7)',
                    border: '1px dashed rgba(47,43,64,0.12)',
                    display: 'flex',
                    alignItems: 'center',
                    gap: '8px',
                    fontSize: '0.75rem',
                    color: text,
                    opacity: 0.65,
                  }}>
                    <span>🌿</span>
                    <span>Free day — no scheduled shift</span>
                  </div>
                )}

                {/* Edit Button for Current User */}
                {u.isCurrentUser && (
                  <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: '2px' }}>
                    <button
                      onClick={onEditMine}
                      style={{
                        padding: '5px 12px',
                        borderRadius: '8px',
                        border: `1px solid ${u.color}35`,
                        background: `${u.color}0E`,
                        color: u.color,
                        fontFamily: font,
                        fontSize: '0.72rem',
                        cursor: 'pointer',
                        display: 'flex',
                        alignItems: 'center',
                        gap: '4px',
                        transition: 'all 0.15s ease',
                      }}
                      onMouseEnter={e => { e.currentTarget.style.background = `${u.color}1E` }}
                      onMouseLeave={e => { e.currentTarget.style.background = `${u.color}0E` }}
                    >
                      {u.shift ? '✏️ Edit entry' : '＋ Add event'}
                    </button>
                  </div>
                )}
              </div>
            )
          })}
        </div>
      ) : (
        /* ─── Two-Side Split View (Admin on Left, Pookie on Right) ─── */
        <div style={{
          display: 'flex',
          flex: 1,
          minHeight: 0,
        }}>
          {users.slice(0, 2).map((u, idx) => (
            <div
              key={u.id}
              style={{
                flex: 1,
                padding: '14px',
                borderRight: idx === 0 ? '1px solid rgba(47,43,64,0.08)' : 'none',
                display: 'flex',
                flexDirection: 'column',
                gap: '10px',
                overflowY: 'auto',
              }}
            >
              {/* Header */}
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '4px' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                  <span style={{
                    width: '8px', height: '8px', borderRadius: '50%',
                    backgroundColor: u.color, flexShrink: 0,
                  }} />
                  <span style={{
                    fontSize: '0.74rem', fontWeight: 700, color: u.color,
                    fontFamily: font, letterSpacing: '0.02em',
                  }}>
                    {u.displayName}
                  </span>
                </div>
                <span style={{
                  fontSize: '0.58rem',
                  padding: '1px 6px',
                  borderRadius: '6px',
                  background: `${u.color}15`,
                  color: u.color,
                  fontWeight: 700,
                  letterSpacing: '0.04em',
                }}>
                  {u.badgeText}
                </span>
              </div>

              {/* Activity Chip or Free Day */}
              {u.shift ? (
                <ActivityChip shift={u.shift} ownerColor={u.color} ownerLabel={u.displayName} />
              ) : (
                <div style={{
                  padding: '16px 12px',
                  borderRadius: '12px',
                  background: 'rgba(47,43,64,0.03)',
                  border: '1px dashed rgba(47,43,64,0.12)',
                  textAlign: 'center',
                }}>
                  <span style={{ fontSize: '20px', display: 'block', marginBottom: '4px' }}>🌿</span>
                  <span style={{ fontSize: '0.72rem', color: text, opacity: 0.5 }}>Free day</span>
                </div>
              )}

              {/* Edit button */}
              {u.isCurrentUser && (
                <button
                  onClick={onEditMine}
                  style={{
                    marginTop: 'auto',
                    padding: '7px 12px',
                    borderRadius: '10px',
                    border: `1px solid ${u.color}30`,
                    background: `${u.color}0A`,
                    color: u.color,
                    fontFamily: font,
                    fontSize: '0.72rem',
                    cursor: 'pointer',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    gap: '5px',
                    transition: 'all 0.15s ease',
                  }}
                  onMouseEnter={e => { e.currentTarget.style.background = `${u.color}18`; e.currentTarget.style.borderColor = `${u.color}50` }}
                  onMouseLeave={e => { e.currentTarget.style.background = `${u.color}0A`; e.currentTarget.style.borderColor = `${u.color}30` }}
                >
                  {u.shift ? '✏️ Edit' : '＋ Add event'}
                </button>
              )}
            </div>
          ))}
        </div>
      )}

      {/* Footer status bar */}
      <div style={{
        padding: '10px 16px',
        borderTop: '1px solid rgba(47,43,64,0.06)',
        background: allFree
          ? 'rgba(122,154,90,0.08)'
          : (allBusy ? 'rgba(176,90,122,0.08)' : 'rgba(90,122,170,0.06)'),
        textAlign: 'center',
      }}>
        <span style={{
          fontSize: '0.72rem',
          color: allFree ? '#5a7a3a' : (allBusy ? '#b05a7a' : accent),
          fontFamily: font,
        }}>
          {allFree
            ? '💕 Everyone is free! Perfect for a date or outing'
            : (allBusy
              ? `⚡ All ${users.length} ${users.length === 2 ? 'sides are' : 'team members are'} busy today`
              : (busyUsers.length > 0
                ? `${busyUsers.map(b => b.displayName).join(' & ')} ${busyUsers.length === 1 ? 'is' : 'are'} working • ${freeUsers.map(f => f.displayName).join(', ')} free`
                : 'Free day'))}
        </span>
      </div>
    </div>
  )
}

// ─── Day Edit / Create Modal ──────────────────────────────────────────────────

function DayEditModal({ dateKey, dateLabel, existing, onSave, onDelete, onClose }: {
  dateKey: string
  dateLabel: string
  existing: LocalShift | null
  onSave: (shift: LocalShift) => void
  onDelete: () => void
  onClose: () => void
}) {
  const isNew = !existing
  const defaultType: 'work' | 'day_off' | 'personal' = existing
    ? (existing.event_type ?? (existing.is_day_off ? 'day_off' : 'work'))
    : 'work'

  const [eventType, setEventType] = useState<'work' | 'day_off' | 'personal'>(defaultType)
  const [label, setLabel]         = useState(existing?.label ?? '')
  const [notes, setNotes]         = useState(existing?.notes ?? '')
  const [startTime, setStartTime] = useState(existing?.start_time?.slice(0, 5) ?? '')
  const [endTime, setEndTime]     = useState(existing?.end_time?.slice(0, 5) ?? '')
  const [confirmDelete, setConfirmDelete] = useState(false)
  const [shake, setShake]         = useState(false)
  const overlayRef = useRef<HTMLDivElement>(null)

  const handleOverlayClick = (e: React.MouseEvent<HTMLDivElement>) => {
    if (e.target === overlayRef.current) onClose()
  }

  useEffect(() => {
    const handler = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose() }
    window.addEventListener('keydown', handler)
    return () => window.removeEventListener('keydown', handler)
  }, [onClose])

  const handleSave = () => {
    if (eventType === 'work' && !startTime) {
      setShake(true); setTimeout(() => setShake(false), 400); return
    }
    const isDayOff = eventType === 'day_off'
    const isPersonal = eventType === 'personal'
    const toFullTime = (t: string) => t ? `${t}:00` : null
    const saved: LocalShift = {
      ...(existing ?? {}),
      shift_date: dateKey,
      is_day_off: isDayOff,
      event_type: eventType,
      label: label.trim() || undefined,
      notes: notes.trim() || undefined,
      start_time: isDayOff || isPersonal ? null : toFullTime(startTime),
      end_time: isDayOff || isPersonal ? null : toFullTime(endTime),
      raw_text: label.trim() || (isDayOff ? 'OFF' : isPersonal ? 'Personal' : `${startTime}-${endTime}`),
    }
    onSave(saved)
  }

  const evConfig = EVENT_TYPES.find(e => e.value === eventType)!

  return (
    <div
      ref={overlayRef}
      onClick={handleOverlayClick}
      style={{
        position: 'fixed', inset: 0, background: 'rgba(20,15,35,0.55)',
        backdropFilter: 'blur(4px)', WebkitBackdropFilter: 'blur(4px)',
        zIndex: 9999, display: 'flex', alignItems: 'center', justifyContent: 'center',
        padding: '20px', animation: 'fadeInOverlay 0.2s ease both',
      }}
    >
      <style>{`
        @keyframes fadeInOverlay { from { opacity: 0; } to { opacity: 1; } }
        @keyframes slideUpModal { from { opacity: 0; transform: translateY(24px) scale(0.97); } to { opacity: 1; transform: translateY(0) scale(1); } }
        @keyframes shakeInput { 0%,100%{transform:translateX(0)} 20%{transform:translateX(-6px)} 40%{transform:translateX(6px)} 60%{transform:translateX(-4px)} 80%{transform:translateX(4px)} }
        .cal-shake { animation: shakeInput 0.35s ease !important; }
        .cal-modal-input:focus { border-color: rgba(124,111,160,0.5) !important; box-shadow: 0 0 0 3px rgba(124,111,160,0.12) !important; outline: none !important; }
      `}</style>

      <div
        role="dialog"
        aria-modal="true"
        aria-label={`${isNew ? 'Add event' : 'Edit event'} for ${dateLabel}`}
        style={{
          width: '100%', maxWidth: '440px', borderRadius: '22px',
          background: 'rgba(254,250,255,0.97)',
          backdropFilter: 'blur(20px)', WebkitBackdropFilter: 'blur(20px)',
          border: '1px solid rgba(47,43,64,0.14)',
          boxShadow: '0 24px 80px rgba(20,15,35,0.25), 0 4px 20px rgba(47,43,64,0.12)',
          animation: 'slideUpModal 0.28s cubic-bezier(0.34,1.56,0.64,1) both',
          overflow: 'hidden',
        }}
      >
        {/* Header */}
        <div style={{ padding: '18px 22px 14px', borderBottom: '1px solid rgba(47,43,64,0.08)', display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <div>
            <p style={{ margin: 0, fontSize: '0.68rem', letterSpacing: '0.15em', textTransform: 'uppercase', color: accent, opacity: 0.45 }}>
              {isNew ? 'New Event' : 'Edit Event'}
            </p>
            <h2 style={{ margin: 0, fontFamily: font, fontSize: '1.05rem', fontWeight: 700, color: accent }}>{dateLabel}</h2>
          </div>
          <button
            onClick={onClose} aria-label="Close"
            style={{ background: 'rgba(47,43,64,0.07)', border: 'none', borderRadius: '8px', width: '30px', height: '30px', display: 'flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer', color: accent, fontSize: '15px', transition: 'background 0.15s' }}
            onMouseEnter={e => e.currentTarget.style.background = 'rgba(47,43,64,0.14)'}
            onMouseLeave={e => e.currentTarget.style.background = 'rgba(47,43,64,0.07)'}
          >✕</button>
        </div>

        {/* Body */}
        <div style={{ padding: '18px 22px', display: 'flex', flexDirection: 'column', gap: '16px' }}>
          {/* Event type */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
            <label style={{ fontSize: '0.72rem', letterSpacing: '0.06em', color: accent, opacity: 0.55, fontFamily: font }}>Event type</label>
            <div style={{ display: 'flex', gap: '8px' }}>
              {EVENT_TYPES.map(et => (
                <button
                  key={et.value}
                  onClick={() => setEventType(et.value)}
                  style={{
                    flex: 1, padding: '8px 6px', borderRadius: '10px',
                    border: `1.5px solid ${eventType === et.value ? et.color : 'rgba(47,43,64,0.12)'}`,
                    background: eventType === et.value ? `${et.color}18` : 'rgba(254,250,255,0.6)',
                    cursor: 'pointer', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '3px',
                    transition: 'all 0.15s ease', fontFamily: font,
                  }}
                >
                  <span style={{ fontSize: '18px' }}>{et.icon}</span>
                  <span style={{ fontSize: '0.62rem', color: eventType === et.value ? et.color : accent, opacity: eventType === et.value ? 1 : 0.55, fontWeight: eventType === et.value ? 700 : 400 }}>
                    {et.label}
                  </span>
                </button>
              ))}
            </div>
          </div>

          {/* Label */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
            <label htmlFor="cal-event-label" style={{ fontSize: '0.72rem', letterSpacing: '0.06em', color: accent, opacity: 0.55, fontFamily: font }}>
              Name / label <span style={{ opacity: 0.45 }}>(optional)</span>
            </label>
            <input
              id="cal-event-label"
              className="cal-modal-input"
              type="text"
              value={label}
              onChange={e => setLabel(e.target.value)}
              placeholder={`e.g. ${evConfig.icon} ${evConfig.label}...`}
              maxLength={80}
              style={{ width: '100%', padding: '10px 13px', borderRadius: '10px', border: '1.5px solid rgba(47,43,64,0.14)', background: 'rgba(254,250,255,0.8)', fontFamily: font, fontSize: '0.88rem', color: accent, outline: 'none', transition: 'border-color 0.2s, box-shadow 0.2s', boxSizing: 'border-box' }}
            />
          </div>

          {/* Time fields — work only */}
          {eventType === 'work' && (
            <div style={{ display: 'flex', gap: '10px' }}>
              <div style={{ flex: 1, display: 'flex', flexDirection: 'column', gap: '6px' }}>
                <label htmlFor="cal-start-time" style={{ fontSize: '0.72rem', letterSpacing: '0.06em', color: accent, opacity: 0.55, fontFamily: font }}>
                  Start time <span style={{ color: '#b05a7a', opacity: 0.8 }}>*</span>
                </label>
                <input
                  id="cal-start-time"
                  type="time"
                  value={startTime}
                  onChange={e => setStartTime(e.target.value)}
                  className={shake ? 'cal-shake' : undefined}
                  style={{ width: '100%', padding: '10px 13px', borderRadius: '10px', border: `1.5px solid ${shake ? '#b05a7a' : 'rgba(47,43,64,0.14)'}`, background: 'rgba(254,250,255,0.8)', fontFamily: font, fontSize: '0.88rem', color: accent, outline: 'none', transition: 'border-color 0.2s, box-shadow 0.2s', boxSizing: 'border-box' }}
                />
              </div>
              <div style={{ flex: 1, display: 'flex', flexDirection: 'column', gap: '6px' }}>
                <label htmlFor="cal-end-time" style={{ fontSize: '0.72rem', letterSpacing: '0.06em', color: accent, opacity: 0.55, fontFamily: font }}>End time</label>
                <input
                  id="cal-end-time"
                  className="cal-modal-input"
                  type="time"
                  value={endTime}
                  onChange={e => setEndTime(e.target.value)}
                  style={{ width: '100%', padding: '10px 13px', borderRadius: '10px', border: '1.5px solid rgba(47,43,64,0.14)', background: 'rgba(254,250,255,0.8)', fontFamily: font, fontSize: '0.88rem', color: accent, outline: 'none', transition: 'border-color 0.2s, box-shadow 0.2s', boxSizing: 'border-box' }}
                />
              </div>
            </div>
          )}

          {/* Notes */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
            <label htmlFor="cal-notes" style={{ fontSize: '0.72rem', letterSpacing: '0.06em', color: accent, opacity: 0.55, fontFamily: font }}>
              Notes <span style={{ opacity: 0.45 }}>(optional)</span>
            </label>
            <textarea
              id="cal-notes"
              className="cal-modal-input"
              value={notes}
              onChange={e => setNotes(e.target.value)}
              placeholder="Add any extra details here..."
              rows={2}
              maxLength={300}
              style={{ width: '100%', padding: '10px 13px', borderRadius: '10px', border: '1.5px solid rgba(47,43,64,0.14)', background: 'rgba(254,250,255,0.8)', fontFamily: font, fontSize: '0.84rem', color: accent, outline: 'none', resize: 'none', transition: 'border-color 0.2s, box-shadow 0.2s', boxSizing: 'border-box' }}
            />
          </div>
        </div>

        {/* Footer */}
        <div style={{ padding: '14px 22px 18px', borderTop: '1px solid rgba(47,43,64,0.07)', display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '10px' }}>
          {/* Delete */}
          {!isNew ? (
            confirmDelete ? (
              <div style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
                <span style={{ fontSize: '0.74rem', color: '#b05a7a', fontFamily: font }}>Sure?</span>
                <button onClick={onDelete} style={{ padding: '6px 14px', borderRadius: '8px', border: 'none', background: '#b05a7a', color: '#fff', fontFamily: font, fontSize: '0.78rem', cursor: 'pointer' }}>Yes, delete</button>
                <button onClick={() => setConfirmDelete(false)} style={{ padding: '6px 10px', borderRadius: '8px', border: '1px solid rgba(47,43,64,0.12)', background: 'transparent', color: accent, fontFamily: font, fontSize: '0.78rem', cursor: 'pointer' }}>Cancel</button>
              </div>
            ) : (
              <button
                id="cal-delete-entry-btn"
                onClick={() => setConfirmDelete(true)}
                style={{ padding: '8px 14px', borderRadius: '10px', border: '1px solid rgba(176,90,122,0.25)', background: 'rgba(176,90,122,0.06)', color: '#b05a7a', fontFamily: font, fontSize: '0.78rem', cursor: 'pointer', transition: 'all 0.15s ease' }}
                onMouseEnter={e => { e.currentTarget.style.background = 'rgba(176,90,122,0.12)'; e.currentTarget.style.borderColor = 'rgba(176,90,122,0.4)' }}
                onMouseLeave={e => { e.currentTarget.style.background = 'rgba(176,90,122,0.06)'; e.currentTarget.style.borderColor = 'rgba(176,90,122,0.25)' }}
              >
                🗑 Delete entry
              </button>
            )
          ) : <div />}

          {/* Save */}
          <button
            id="cal-save-entry-btn"
            onClick={handleSave}
            style={{
              padding: '10px 22px', borderRadius: '12px', border: 'none',
              background: `linear-gradient(135deg, #2f2b40 0%, #5a4a6a 60%, ${evConfig.color} 100%)`,
              color: '#FEFAFF', fontFamily: font, fontSize: '0.88rem', fontWeight: 600,
              cursor: 'pointer', boxShadow: '0 4px 18px rgba(47,43,64,0.20)',
              transition: `all 0.2s ${ease}`, letterSpacing: '0.03em', marginLeft: 'auto',
            }}
            onMouseEnter={e => { e.currentTarget.style.transform = 'translateY(-1px)'; e.currentTarget.style.boxShadow = '0 8px 26px rgba(47,43,64,0.28)' }}
            onMouseLeave={e => { e.currentTarget.style.transform = 'translateY(0)'; e.currentTarget.style.boxShadow = '0 4px 18px rgba(47,43,64,0.20)' }}
          >
            {evConfig.icon} {isNew ? 'Add to calendar' : 'Save changes'}
          </button>
        </div>
      </div>
    </div>
  )
}

// ─── Week Reset Confirm Strip ─────────────────────────────────────────────────

function WeekResetBar({ weekLabel, onConfirm, onCancel }: { weekLabel: string; onConfirm: () => void; onCancel: () => void }) {
  return (
    <div style={{ padding: '10px 16px', borderRadius: '12px', background: 'rgba(176,90,122,0.08)', border: '1px solid rgba(176,90,122,0.22)', display: 'flex', alignItems: 'center', flexWrap: 'wrap', gap: '10px' }}>
      <span style={{ fontFamily: font, fontSize: '0.78rem', color: '#b05a7a', flex: 1 }}>
        ⚠️ Reset all entries for the week of <strong>{weekLabel}</strong>? This cannot be undone.
      </span>
      <div style={{ display: 'flex', gap: '8px' }}>
        <button id="cal-week-reset-confirm" onClick={onConfirm} style={{ padding: '6px 16px', borderRadius: '8px', border: 'none', background: '#b05a7a', color: '#fff', fontFamily: font, fontSize: '0.78rem', fontWeight: 600, cursor: 'pointer' }}>Reset week</button>
        <button onClick={onCancel} style={{ padding: '6px 12px', borderRadius: '8px', border: '1px solid rgba(47,43,64,0.15)', background: 'transparent', color: accent, fontFamily: font, fontSize: '0.78rem', cursor: 'pointer' }}>Cancel</button>
      </div>
    </div>
  )
}

// ─── Main Calendar Component ─────────────────────────────────────────────────

export default function Calendar() {
  const { currentUser } = useAuth()
  const now = new Date()
  const [viewYear, setViewYear]   = useState(now.getFullYear())
  const [viewMonth, setViewMonth] = useState(now.getMonth())
  const [selected, setSelected]   = useState<{ y: number; m: number; d: number }>({
    y: now.getFullYear(), m: now.getMonth(), d: now.getDate(),
  })

  const [city, setCity]                   = useState('Toronto')
  const [isEditingCity, setIsEditingCity] = useState(false)
  const [tempCity, setTempCity]           = useState('Toronto')
  const [currentWeather, setCurrentWeather] = useState<WeatherData | null>(null)
  const [forecast, setForecast]           = useState<WeatherData[]>([])
  const [daysOffWeather, setDaysOffWeather] = useState<DayOffWeather[]>([])
  const [shifts, setShifts]               = useState<LocalShift[]>([])
  const [weatherNotice, setWeatherNotice] = useState<string | null>(null)
  const [loadingWeather, setLoadingWeather] = useState(false)

  const [editDateKey, setEditDateKey]     = useState<string | null>(null)
  const [resetWeekConfirm, setResetWeekConfirm] = useState(false)
  const [dayDetailOpen, setDayDetailOpen] = useState(false)
  const [partnerShifts, setPartnerShifts] = useState<LocalShift[]>([])

  const loadData = async (targetCity: string) => {
    setLoadingWeather(true)
    try {
      const [curRes, foreRes, daysOffRes, shiftsData] = await Promise.all([
        fetchCurrentWeather(targetCity),
        fetchWeatherForecast(targetCity),
        fetchDaysOffWeather(targetCity),
        fetchShifts(),
      ])

      if (curRes.data) setCurrentWeather(curRes.data)
      if (foreRes.data) setForecast(foreRes.data)
      if (daysOffRes.data) setDaysOffWeather(daysOffRes.data)

      if (shiftsData) {
        const localStr = localStorage.getItem('pookie_saved_shifts')
        let localShifts: LocalShift[] = []
        try { localShifts = JSON.parse(localStr ?? '[]') } catch { /* ignore */ }
        const localMap = new Map(localShifts.map((s: LocalShift) => [s.shift_date, s]))

        const merged: LocalShift[] = shiftsData.map(s => {
          const local = localMap.get(s.shift_date)
          return local ? { ...s, ...local } : s
        })
        localShifts.forEach((ls: LocalShift) => {
          if (!merged.find(m => m.shift_date === ls.shift_date)) merged.push(ls)
        })

        setShifts(merged)
        localStorage.setItem('pookie_saved_shifts', JSON.stringify(merged))
      }

      if (curRes.error) setWeatherNotice(curRes.error)
      else setWeatherNotice(null)
    } catch (err: any) {
      console.warn('Weather data loading error:', err)
      setWeatherNotice('Could not load live weather.')
    } finally {
      setLoadingWeather(false)
    }
  }

  useEffect(() => { loadData(city) }, [city])

  useEffect(() => {
    const handler = () => loadData(city)
    window.addEventListener('shifts-updated', handler)
    return () => window.removeEventListener('shifts-updated', handler)
  }, [city])

  const forecastMap = useMemo(() => {
    const map = new Map<string, WeatherData>()
    forecast.forEach(item => { if (item.date) map.set(item.date, item) })
    return map
  }, [forecast])

  const shiftsMap = useMemo(() => {
    const map = new Map<string, LocalShift>()
    shifts.forEach(s => { if (s.shift_date) map.set(s.shift_date, s) })
    return map
  }, [shifts])

  // ─── Admin / Pookie / Synced Schedule Management ────────────────────────────
  const isAdmin = currentUser?.role === 'admin' || currentUser?.username?.toLowerCase() === 'admin'
  const isPookie = currentUser?.role === 'pookie' || currentUser?.username?.toLowerCase() === 'pookie'

  const [adminSyncedUsers, setAdminSyncedUsers] = useState<{ username: string; displayName: string; role: 'user'; color: string }[]>([])
  const [pookieShifts, setPookieShifts] = useState<LocalShift[]>([])
  const [syncedUserShifts, setSyncedUserShifts] = useState<{ [username: string]: LocalShift[] }>({})

  // Load all users synced with admin (excluding admin & pookie)
  const refreshAdminSyncedUsers = () => {
    const synced: { username: string; displayName: string; role: 'user'; color: string }[] = []
    const seen = new Set<string>()

    try {
      const rawUsers = localStorage.getItem('jttou_registered_users')
      const users: any[] = rawUsers ? JSON.parse(rawUsers) : []

      users.forEach(u => {
        const uname = (u.username || '').toLowerCase()
        if (uname && uname !== 'admin' && uname !== 'pookie' && !seen.has(uname)) {
          if (u.syncedWith?.toLowerCase() === 'admin') {
            seen.add(uname)
            synced.push({
              username: u.username,
              displayName: u.firstName ? `${u.firstName} ${u.lastName || ''}`.trim() : `@${u.username}`,
              role: 'user',
              color: USER_COLORS[synced.length % USER_COLORS.length],
            })
          }
        }
      })

      // Also check sync requests with status === 'accepted'
      const rawReqs = localStorage.getItem('jttou_sync_requests')
      const reqs: any[] = rawReqs ? JSON.parse(rawReqs) : []
      reqs.forEach(r => {
        if (r.status === 'accepted') {
          const s = (r.senderUsername || '').toLowerCase()
          const rec = (r.recipientUsername || '').toLowerCase()
          const other = s === 'admin' ? rec : (rec === 'admin' ? s : null)
          if (other && other !== 'admin' && other !== 'pookie' && !seen.has(other)) {
            seen.add(other)
            const matched = users.find(u => (u.username || '').toLowerCase() === other)
            synced.push({
              username: other,
              displayName: matched?.firstName ? `${matched.firstName} ${matched.lastName || ''}`.trim() : `@${other}`,
              role: 'user',
              color: USER_COLORS[synced.length % USER_COLORS.length],
            })
          }
        }
      })

      // Also check currentUser.syncedWith if admin
      if (isAdmin && currentUser?.syncedWith) {
        const sw = currentUser.syncedWith.toLowerCase()
        if (sw !== 'admin' && sw !== 'pookie' && !seen.has(sw)) {
          seen.add(sw)
          const matched = users.find(u => (u.username || '').toLowerCase() === sw)
          synced.push({
            username: sw,
            displayName: matched?.firstName ? `${matched.firstName} ${matched.lastName || ''}`.trim() : `@${sw}`,
            role: 'user',
            color: USER_COLORS[synced.length % USER_COLORS.length],
          })
        }
      }
    } catch (e) {
      console.warn('Failed to load admin synced users', e)
    }

    setAdminSyncedUsers(synced)
  }

  useEffect(() => {
    refreshAdminSyncedUsers()
    const handler = () => refreshAdminSyncedUsers()
    window.addEventListener('storage', handler)
    window.addEventListener('shifts-updated', handler)
    return () => {
      window.removeEventListener('storage', handler)
      window.removeEventListener('shifts-updated', handler)
    }
  }, [currentUser])

  // Load Pookie shifts
  useEffect(() => {
    if (isPookie) {
      setPookieShifts(shifts)
      return
    }
    const loadPookie = () => {
      try {
        const raw = localStorage.getItem('pookie_saved_shifts_pookie')
        if (raw) {
          setPookieShifts(JSON.parse(raw))
          return
        }
      } catch { /* ignore */ }
      const mockPookie = getMockShiftsForUser('pookie')
      localStorage.setItem('pookie_saved_shifts_pookie', JSON.stringify(mockPookie))
      setPookieShifts(mockPookie)
    }
    loadPookie()
    const handler = () => loadPookie()
    window.addEventListener('shifts-updated', handler)
    return () => window.removeEventListener('shifts-updated', handler)
  }, [isPookie, shifts])

  // Load shifts for each synced user
  useEffect(() => {
    if (adminSyncedUsers.length === 0) {
      setSyncedUserShifts({})
      return
    }
    const map: { [username: string]: LocalShift[] } = {}
    adminSyncedUsers.forEach(su => {
      const uname = su.username.toLowerCase()
      try {
        const raw = localStorage.getItem(`pookie_saved_shifts_${uname}`)
        if (raw) {
          map[uname] = JSON.parse(raw)
          return
        }
      } catch { /* ignore */ }
      const mock = getMockShiftsForUser(uname)
      localStorage.setItem(`pookie_saved_shifts_${uname}`, JSON.stringify(mock))
      map[uname] = mock
    })
    setSyncedUserShifts(map)
  }, [adminSyncedUsers])

  const pookieShiftsMap = useMemo(() => {
    const map = new Map<string, LocalShift>()
    pookieShifts.forEach(s => { if (s.shift_date) map.set(s.shift_date, s) })
    return map
  }, [pookieShifts])

  const syncedUserShiftsMaps = useMemo(() => {
    const res: { [uname: string]: Map<string, LocalShift> } = {}
    Object.keys(syncedUserShifts).forEach(uname => {
      const m = new Map<string, LocalShift>()
      syncedUserShifts[uname].forEach(s => { if (s.shift_date) m.set(s.shift_date, s) })
      res[uname] = m
    })
    return res
  }, [syncedUserShifts])

  // Toggle Bob sync for testing the transition between split view and list view
  const handleToggleBobSync = () => {
    try {
      const raw = localStorage.getItem('jttou_registered_users')
      const list: any[] = raw ? JSON.parse(raw) : []
      const bob = list.find(u => (u.username || '').toLowerCase() === 'bob')
      const isBobSynced = bob?.syncedWith?.toLowerCase() === 'admin'
      const updated = list.map(u => {
        if ((u.username || '').toLowerCase() === 'bob') {
          return { ...u, syncedWith: isBobSynced ? undefined : 'admin' }
        }
        return u
      })
      localStorage.setItem('jttou_registered_users', JSON.stringify(updated))
      window.dispatchEvent(new Event('storage'))
      window.dispatchEvent(new CustomEvent('shifts-updated'))
      refreshAdminSyncedUsers()
    } catch (err) {
      console.warn('Failed to toggle Bob sync', err)
    }
  }

  const persistShifts = (updated: LocalShift[]) => {
    setShifts(updated)
    localStorage.setItem('pookie_saved_shifts', JSON.stringify(updated))
    window.dispatchEvent(new CustomEvent('shifts-updated'))
  }

  const handleSaveEntry = (saved: LocalShift) => {
    const updated = shifts.filter(s => s.shift_date !== saved.shift_date)
    updated.push(saved)
    persistShifts(updated)
    setEditDateKey(null)
  }

  const handleDeleteEntry = (dateKey: string) => {
    persistShifts(shifts.filter(s => s.shift_date !== dateKey))
    setEditDateKey(null)
  }

  const handleWeekReset = () => {
    const weekKeys = getWeekBounds(selected.y, selected.m, selected.d)
    persistShifts(shifts.filter(s => !weekKeys.includes(s.shift_date)))
    setResetWeekConfirm(false)
  }

  const selectedKey     = toDateKey(selected.y, selected.m, selected.d)
  const selectedShift   = shiftsMap.get(selectedKey)
  const selectedWeather = forecastMap.get(selectedKey) || (isSameDay(now, selected.y, selected.m, selected.d) ? currentWeather : null)
  const selectedEvType  = selectedShift ? getEventType(selectedShift) : null

  // Determine list mode: when Admin is logged in AND other users are synced to admin
  const isListMode = isAdmin && adminSyncedUsers.length > 0

  // Build the list of users for DayDetailPanel
  const detailUsers: UserScheduleEntry[] = useMemo(() => {
    if (isAdmin) {
      const adminEntry: UserScheduleEntry = {
        id: 'admin',
        username: 'admin',
        displayName: currentUser?.firstName ? `${currentUser.firstName} (Admin)` : 'Admin 💼',
        role: 'admin',
        color: '#5a7aaa',
        badgeText: 'Admin',
        isCurrentUser: true,
        shift: shiftsMap.get(selectedKey) ?? null,
      }
      const pookieEntry: UserScheduleEntry = {
        id: 'pookie',
        username: 'pookie',
        displayName: 'Pookie 🩷',
        role: 'pookie',
        color: '#b05a7a',
        badgeText: 'Pookie',
        isCurrentUser: false,
        shift: pookieShiftsMap.get(selectedKey) ?? null,
      }

      if (isListMode) {
        const syncedEntries: UserScheduleEntry[] = adminSyncedUsers.map((su, idx) => ({
          id: su.username,
          username: su.username,
          displayName: su.displayName,
          role: 'user',
          color: su.color || USER_COLORS[idx % USER_COLORS.length],
          badgeText: 'Synced',
          isCurrentUser: false,
          shift: syncedUserShiftsMaps[su.username.toLowerCase()]?.get(selectedKey) ?? null,
        }))
        return [adminEntry, pookieEntry, ...syncedEntries]
      }
      return [adminEntry, pookieEntry]
    }

    if (isPookie) {
      return [
        {
          id: 'admin',
          username: 'admin',
          displayName: 'Admin 💼',
          role: 'admin',
          color: '#5a7aaa',
          badgeText: 'Admin',
          isCurrentUser: false,
          shift: pookieShiftsMap.get(selectedKey) ?? null,
        },
        {
          id: 'pookie',
          username: 'pookie',
          displayName: currentUser?.firstName ? `${currentUser.firstName} (Pookie)` : 'Pookie 🩷',
          role: 'pookie',
          color: '#b05a7a',
          badgeText: 'Pookie',
          isCurrentUser: true,
          shift: shiftsMap.get(selectedKey) ?? null,
        },
      ]
    }

    // Regular registered user
    return [
      {
        id: currentUser?.username || 'user',
        username: currentUser?.username || 'user',
        displayName: currentUser?.firstName || 'You',
        role: 'user',
        color: '#5a7aaa',
        badgeText: 'You',
        isCurrentUser: true,
        shift: shiftsMap.get(selectedKey) ?? null,
      },
      {
        id: 'partner',
        username: currentUser?.syncedWith || 'partner',
        displayName: currentUser?.syncedWith ? `@${currentUser.syncedWith}` : 'Admin 💼',
        role: 'admin',
        color: '#b05a7a',
        badgeText: 'Synced',
        isCurrentUser: false,
        shift: pookieShiftsMap.get(selectedKey) ?? null,
      },
    ]
  }, [isAdmin, isPookie, isListMode, currentUser, selectedKey, shiftsMap, pookieShiftsMap, adminSyncedUsers, syncedUserShiftsMaps])

  // Compute indicator dots for calendar month grid cells
  const getCellDots = (dateKey: string) => {
    const dotsList: { color: string; label: string }[] = []
    if (isAdmin) {
      const adminS = shiftsMap.get(dateKey)
      if (adminS && !adminS.is_day_off) {
        dotsList.push({ color: '#5a7aaa', label: 'Admin busy' })
      }
      const pookieS = pookieShiftsMap.get(dateKey)
      if (pookieS && !pookieS.is_day_off) {
        dotsList.push({ color: '#b05a7a', label: 'Pookie busy' })
      }
      if (isListMode) {
        adminSyncedUsers.forEach(su => {
          const uShift = syncedUserShiftsMaps[su.username.toLowerCase()]?.get(dateKey)
          if (uShift && !uShift.is_day_off) {
            dotsList.push({ color: su.color, label: `${su.displayName} busy` })
          }
        })
      }
    } else if (isPookie) {
      const pookieS = shiftsMap.get(dateKey)
      if (pookieS && !pookieS.is_day_off) {
        dotsList.push({ color: '#b05a7a', label: 'Pookie busy' })
      }
      const adminS = pookieShiftsMap.get(dateKey)
      if (adminS && !adminS.is_day_off) {
        dotsList.push({ color: '#5a7aaa', label: 'Admin busy' })
      }
    } else {
      const myS = shiftsMap.get(dateKey)
      if (myS && !myS.is_day_off) {
        dotsList.push({ color: '#5a7aaa', label: 'You busy' })
      }
      const partnerS = pookieShiftsMap.get(dateKey)
      if (partnerS && !partnerS.is_day_off) {
        dotsList.push({ color: '#b05a7a', label: 'Partner busy' })
      }
    }
    return dotsList
  }

  const prevMonth = () => {
    if (viewMonth === 0) { setViewMonth(11); setViewYear(y => y - 1) }
    else setViewMonth(m => m - 1)
  }
  const nextMonth = () => {
    if (viewMonth === 11) { setViewMonth(0); setViewYear(y => y + 1) }
    else setViewMonth(m => m + 1)
  }

  const firstDay      = getFirstDayOfMonth(viewYear, viewMonth)
  const daysInMonth   = getDaysInMonth(viewYear, viewMonth)
  const prevMonthDays = getDaysInMonth(viewMonth === 0 ? viewYear - 1 : viewYear, viewMonth === 0 ? 11 : viewMonth - 1)

  const cells: { day: number; isCurrentMonth: boolean; key: string }[] = []
  for (let i = firstDay - 1; i >= 0; i--) {
    const d = prevMonthDays - i
    const m = viewMonth === 0 ? 11 : viewMonth - 1
    const y = viewMonth === 0 ? viewYear - 1 : viewYear
    cells.push({ day: d, isCurrentMonth: false, key: toDateKey(y, m, d) })
  }
  for (let d = 1; d <= daysInMonth; d++) {
    cells.push({ day: d, isCurrentMonth: true, key: toDateKey(viewYear, viewMonth, d) })
  }
  let trailing = 1
  while (cells.length < 42) {
    const m = viewMonth === 11 ? 0 : viewMonth + 1
    const y = viewMonth === 11 ? viewYear + 1 : viewYear
    cells.push({ day: trailing++, isCurrentMonth: false, key: toDateKey(y, m, trailing - 1) })
  }

  const years        = buildYearList(now.getFullYear())
  const monthOptions = MONTHS.map((m, i) => ({ value: i, label: m }))
  const yearOptions  = years.map(y => ({ value: y, label: String(y) }))

  const handleCitySubmit = (e: React.FormEvent) => {
    e.preventDefault()
    if (tempCity.trim()) { setCity(tempCity.trim()); setIsEditingCity(false) }
  }

  const selectedDateLabel = `${MONTHS[selected.m]} ${selected.d}, ${selected.y}`
  const weekBounds        = getWeekBounds(selected.y, selected.m, selected.d)
  const weekStartDate     = weekBounds[0]
  const weekEndDate       = weekBounds[6]
  const weekShiftCount    = weekBounds.filter(k => shiftsMap.has(k)).length

  const myDisplayName = currentUser?.firstName || currentUser?.username || 'You'

  // Handle day click: select + open detail panel
  const handleDayClick = (day: number) => {
    setSelected({ y: viewYear, m: viewMonth, d: day })
    setDayDetailOpen(true)
  }

  return (
    <div style={{ display: 'flex', gap: '20px', alignItems: 'flex-start', width: '100%', maxWidth: dayDetailOpen ? (isListMode ? '1180px' : '1140px') : '680px', margin: '0 auto', transition: 'max-width 0.3s ease' }}>
    <section id="calendar" style={{ width: '100%', maxWidth: '680px', flex: '1 1 auto', minWidth: 0, display: 'flex', flexDirection: 'column', gap: '20px' }}>

      {/* Calendar Sync Status Header */}
      {isAdmin ? (
        <div
          id="calendar-sync-header"
          style={{
            borderRadius: '16px',
            background: isListMode ? 'rgba(90, 122, 170, 0.12)' : 'rgba(122, 154, 90, 0.15)',
            backdropFilter: 'blur(12px)',
            WebkitBackdropFilter: 'blur(12px)',
            border: isListMode ? '1px solid rgba(90, 122, 170, 0.35)' : '1px solid rgba(122, 154, 90, 0.35)',
            boxShadow: '0 2px 20px rgba(47, 43, 64, 0.06)',
            padding: '12px 20px',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: '12px',
            fontFamily: font,
            color: isListMode ? '#283b56' : '#36531d',
            flexWrap: 'wrap',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
            <span style={{ fontSize: '1.2rem' }}>🛡️</span>
            <div>
              <p style={{ margin: 0, fontSize: '0.88rem', fontWeight: 600 }}>
                {isListMode
                  ? `Admin synced with Pookie 🩷 + ${adminSyncedUsers.length} user${adminSyncedUsers.length > 1 ? 's' : ''} (${adminSyncedUsers.map(u => u.displayName).join(', ')})`
                  : 'Admin paired with Pookie 🩷 (Standard Level Privacy)'}
              </p>
              <p style={{ margin: 0, fontSize: '0.72rem', opacity: 0.75 }}>
                {isListMode
                  ? 'List format active: viewing full team schedule for Admin, Pookie, and synced users'
                  : 'Split view active: click any date to view Admin on left & Pookie on right'}
              </p>
            </div>
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <span
              style={{
                fontSize: '0.72rem',
                padding: '4px 10px',
                borderRadius: '999px',
                background: isListMode ? 'rgba(90, 122, 170, 0.22)' : 'rgba(122, 154, 90, 0.22)',
                fontWeight: 700,
                letterSpacing: '0.04em',
              }}
            >
              {isListMode ? `LIST MODE (${2 + adminSyncedUsers.length})` : '2-SIDE SPLIT'}
            </span>
            <button
              onClick={handleToggleBobSync}
              title={isListMode ? 'Unsync @bob to test 2-side split view' : 'Sync @bob to test team list format'}
              style={{
                padding: '4px 12px',
                borderRadius: '8px',
                border: isListMode ? '1px solid rgba(176,90,122,0.35)' : '1px solid rgba(90,122,170,0.35)',
                background: isListMode ? 'rgba(176,90,122,0.08)' : 'rgba(90,122,170,0.12)',
                color: isListMode ? '#b05a7a' : '#5a7aaa',
                fontFamily: font,
                fontSize: '0.72rem',
                cursor: 'pointer',
                fontWeight: 600,
                transition: 'all 0.15s ease',
              }}
            >
              {isListMode ? '✕ Unsync @bob (Test Split)' : '＋ Sync @bob (Test List)'}
            </button>
          </div>
        </div>
      ) : currentUser?.syncedWith ? (
        <div
          id="calendar-sync-header"
          style={{
            borderRadius: '16px',
            background: 'rgba(122, 154, 90, 0.15)',
            backdropFilter: 'blur(12px)',
            WebkitBackdropFilter: 'blur(12px)',
            border: '1px solid rgba(122, 154, 90, 0.35)',
            boxShadow: '0 2px 20px rgba(47, 43, 64, 0.06)',
            padding: '12px 20px',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: '12px',
            fontFamily: font,
            color: '#36531d',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
            <span style={{ fontSize: '1.2rem' }}>🛡️</span>
            <div>
              <p style={{ margin: 0, fontSize: '0.88rem', fontWeight: 600 }}>
                {currentUser.firstName} is synced with @{currentUser.syncedWith} under Standard Privacy
              </p>
              <p style={{ margin: 0, fontSize: '0.72rem', opacity: 0.75 }}>
                Mutual schedule visibility active • Protected by Standard Privacy Policy
              </p>
            </div>
          </div>
          <span
            style={{
              fontSize: '0.74rem',
              padding: '4px 10px',
              borderRadius: '999px',
              background: 'rgba(122, 154, 90, 0.22)',
              fontWeight: 700,
              letterSpacing: '0.04em',
            }}
          >
            SYNCED
          </span>
        </div>
      ) : null}

      {/* Weather Ribbon */}
      <div style={{ borderRadius: '16px', background: 'rgba(254,250,255,0.55)', backdropFilter: 'blur(12px)', WebkitBackdropFilter: 'blur(12px)', border: '1px solid rgba(47,43,64,0.10)', boxShadow: '0 2px 20px rgba(47,43,64,0.06)', padding: '14px 20px', display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: '12px' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
          <span style={{ fontSize: '24px' }}>{currentWeather ? currentWeather.emoji : '🌤️'}</span>
          <div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
              {isEditingCity ? (
                <form onSubmit={handleCitySubmit} style={{ display: 'flex', alignItems: 'center', gap: '4px' }}>
                  <input type="text" value={tempCity} onChange={e => setTempCity(e.target.value)} placeholder="Enter city..." style={{ fontFamily: font, fontSize: '0.9rem', padding: '2px 8px', borderRadius: '6px', border: '1px solid rgba(47,43,64,0.3)', outline: 'none', background: 'rgba(255,255,255,0.8)' }} autoFocus />
                  <button type="submit" style={{ border: 'none', background: accent, color: primary, borderRadius: '6px', padding: '3px 8px', cursor: 'pointer', fontSize: '0.75rem', fontFamily: font }}>Set</button>
                  <button type="button" onClick={() => setIsEditingCity(false)} style={{ border: 'none', background: 'transparent', color: accent, cursor: 'pointer', fontSize: '0.75rem', opacity: 0.6 }}>✕</button>
                </form>
              ) : (
                <button onClick={() => { setTempCity(city); setIsEditingCity(true) }} title="Click to change city" style={{ background: 'none', border: 'none', fontFamily: font, fontSize: '1.05rem', fontWeight: 700, color: accent, cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '4px', padding: 0 }}>
                  <span>{currentWeather?.city || city}</span>
                  <span style={{ fontSize: '0.72rem', opacity: 0.5 }}>✏️</span>
                </button>
              )}
            </div>
            <p style={{ margin: 0, fontSize: '0.75rem', color: text, opacity: 0.7, textTransform: 'capitalize' }}>{currentWeather ? currentWeather.description : 'Loading live weather...'}</p>
          </div>
        </div>
        {currentWeather && (
          <div style={{ display: 'flex', alignItems: 'center', gap: '16px' }}>
            <div style={{ textAlign: 'right' }}>
              <span style={{ fontFamily: font, fontSize: '1.5rem', fontWeight: 700, color: accent, lineHeight: 1 }}>{Math.round(currentWeather.temp)}°C</span>
              <div style={{ fontSize: '0.68rem', color: text, opacity: 0.65 }}>Feels {Math.round(currentWeather.feels_like)}° • H: {Math.round(currentWeather.temp_max)}° L: {Math.round(currentWeather.temp_min)}°</div>
            </div>
            <button onClick={() => loadData(city)} disabled={loadingWeather} title="Refresh weather" style={{ background: 'rgba(47,43,64,0.06)', border: '1px solid rgba(47,43,64,0.12)', borderRadius: '8px', width: '32px', height: '32px', display: 'flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer', fontSize: '14px', color: accent, transition: 'transform 0.2s', transform: loadingWeather ? 'rotate(180deg)' : 'none' }}>🔄</button>
          </div>
        )}
      </div>

      {/* Notice Banner */}
      {weatherNotice && (
        <div style={{ padding: '8px 16px', borderRadius: '12px', background: 'rgba(250, 241, 232, 0.7)', border: '1px solid rgba(176, 90, 122, 0.2)', color: accent, fontSize: '0.74rem', display: 'flex', alignItems: 'center', gap: '8px' }}>
          <span>💡</span><span style={{ flex: 1 }}>{weatherNotice}</span>
        </div>
      )}

      {/* Week Reset Confirm */}
      {resetWeekConfirm && (
        <WeekResetBar
          weekLabel={`${weekStartDate} → ${weekEndDate}`}
          onConfirm={handleWeekReset}
          onCancel={() => setResetWeekConfirm(false)}
        />
      )}

      {/* Main Calendar Card */}
      <div style={{ borderRadius: '20px', background: 'rgba(254,250,255,0.48)', backdropFilter: 'blur(14px)', WebkitBackdropFilter: 'blur(14px)', border: '1px solid rgba(47,43,64,0.10)', boxShadow: '0 4px 40px rgba(47,43,64,0.08)', overflow: 'hidden' }}>

        {/* Header Controls */}
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '14px 18px 10px', borderBottom: '1px solid rgba(47,43,64,0.07)', gap: '8px', flexWrap: 'wrap' }}>
          <ArrowBtn dir="left" onClick={prevMonth} />
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flex: 1, justifyContent: 'center', flexWrap: 'wrap' }}>
            <StyledSelect ariaLabel="Select month" value={viewMonth} onChange={v => setViewMonth(Number(v))} options={monthOptions} />
            <StyledSelect ariaLabel="Select year"  value={viewYear}  onChange={v => setViewYear(Number(v))}  options={yearOptions}  />
          </div>
          {weekShiftCount > 0 && !resetWeekConfirm && (
            <button
              id="cal-reset-week-btn"
              onClick={() => setResetWeekConfirm(true)}
              title={`Reset all ${weekShiftCount} entries for week of ${weekStartDate}`}
              style={{ padding: '5px 12px', borderRadius: '9px', border: '1px solid rgba(176,90,122,0.22)', background: 'rgba(176,90,122,0.06)', color: '#b05a7a', fontFamily: font, fontSize: '0.72rem', cursor: 'pointer', transition: 'all 0.15s ease', display: 'flex', alignItems: 'center', gap: '5px', flexShrink: 0 }}
              onMouseEnter={e => { e.currentTarget.style.background = 'rgba(176,90,122,0.13)'; e.currentTarget.style.borderColor = 'rgba(176,90,122,0.4)' }}
              onMouseLeave={e => { e.currentTarget.style.background = 'rgba(176,90,122,0.06)'; e.currentTarget.style.borderColor = 'rgba(176,90,122,0.22)' }}
            >
              🔄 Reset week
            </button>
          )}
          <ArrowBtn dir="right" onClick={nextMonth} />
        </div>

        {/* Day-of-Week Labels */}
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(7, 1fr)', gap: '4px', padding: '12px 12px 4px' }}>
          {DAYS.map(d => <div key={d} style={{ textAlign: 'center', fontSize: '0.72rem', letterSpacing: '0.06em', textTransform: 'uppercase', color: accent, opacity: 0.45, fontFamily: font, paddingBottom: '4px' }}>{d}</div>)}
        </div>

        {/* Day Grid */}
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(7, 1fr)', gap: '4px', padding: '2px 12px 14px' }}>
          {cells.map((cell, idx) => {
            const isTodayDate = cell.isCurrentMonth && isSameDay(now, viewYear, viewMonth, cell.day)
            const isSel = selected.y === viewYear && selected.m === viewMonth && selected.d === cell.day && cell.isCurrentMonth
            const dayWeather = cell.isCurrentMonth ? forecastMap.get(cell.key) || (isTodayDate ? currentWeather : null) : null
            const dayShift = cell.isCurrentMonth ? shiftsMap.get(cell.key) : null
            const dayPartnerShift = cell.isCurrentMonth ? pookieShiftsMap.get(cell.key) : null
            const cellDots = cell.isCurrentMonth ? getCellDots(cell.key) : []
            return (
              <DayCell key={idx} day={cell.day} isCurrentMonth={cell.isCurrentMonth} today={isTodayDate} selected={isSel} weather={dayWeather} shift={dayShift} partnerShift={dayPartnerShift} dots={cellDots}
                onClick={cell.isCurrentMonth ? () => handleDayClick(cell.day) : undefined}
              />
            )
          })}
        </div>

        {/* Selected Day Details Card */}
        <div style={{ borderTop: '1px solid rgba(47,43,64,0.08)', background: 'rgba(254,250,255,0.7)', padding: '16px 20px', display: 'flex', flexDirection: 'column', gap: '12px' }}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '8px' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
              <span style={{ fontFamily: font, fontSize: '0.95rem', fontWeight: 700, color: accent }}>{selectedDateLabel}</span>
              {isSameDay(now, selected.y, selected.m, selected.d) && (
                <span style={{ fontSize: '0.68rem', background: 'rgba(47,43,64,0.08)', padding: '2px 8px', borderRadius: '999px', color: accent }}>Today</span>
              )}
              {selectedEvType && (
                <span style={{ fontSize: '0.72rem', fontWeight: 600, background: `${selectedEvType.color}18`, border: `1px solid ${selectedEvType.color}35`, color: selectedEvType.color, padding: '2px 10px', borderRadius: '999px' }}>
                  {selectedEvType.icon} {selectedShift?.label || selectedEvType.label}
                  {selectedShift?.start_time && ` · ${selectedShift.start_time.slice(0,5)}${selectedShift.end_time ? '–' + selectedShift.end_time.slice(0,5) : ''}`}
                </span>
              )}
            </div>
            <button
              id="cal-edit-day-btn"
              onClick={() => setEditDateKey(selectedKey)}
              style={{ padding: '7px 16px', borderRadius: '10px', border: '1px solid rgba(47,43,64,0.14)', background: 'rgba(254,250,255,0.7)', color: accent, fontFamily: font, fontSize: '0.78rem', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '6px', transition: 'all 0.15s ease', backdropFilter: 'blur(6px)', WebkitBackdropFilter: 'blur(6px)' }}
              onMouseEnter={e => { e.currentTarget.style.background = 'rgba(47,43,64,0.08)'; e.currentTarget.style.borderColor = 'rgba(47,43,64,0.28)' }}
              onMouseLeave={e => { e.currentTarget.style.background = 'rgba(254,250,255,0.7)'; e.currentTarget.style.borderColor = 'rgba(47,43,64,0.14)' }}
            >
              {selectedShift ? '✏️ Edit entry' : '＋ Add event'}
            </button>
          </div>

          {selectedShift?.notes && (
            <div style={{ padding: '8px 12px', borderRadius: '10px', background: 'rgba(47,43,64,0.04)', border: '1px solid rgba(47,43,64,0.07)', fontSize: '0.78rem', color: text, opacity: 0.75, fontStyle: 'italic' }}>
              📝 {selectedShift.notes}
            </div>
          )}

          {!selectedShift && (
            <div style={{ fontSize: '0.74rem', color: text, opacity: 0.45, display: 'flex', alignItems: 'center', gap: '6px' }}>
              <span>📅</span><span>No events on this day — click <strong>＋ Add event</strong> to create one</span>
            </div>
          )}

          {selectedWeather ? (
            <div style={{ borderRadius: '12px', background: 'rgba(254,250,255,0.85)', border: '1px solid rgba(47,43,64,0.1)', padding: '12px 16px', display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '12px' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                <span style={{ fontSize: '28px' }}>{selectedWeather.emoji}</span>
                <div>
                  <div style={{ fontFamily: font, fontSize: '1.25rem', fontWeight: 700, color: accent, lineHeight: 1 }}>
                    {Math.round(selectedWeather.temp)}°C
                    <span style={{ fontSize: '0.8rem', fontWeight: 400, marginLeft: '6px', opacity: 0.75 }}>{selectedWeather.condition}</span>
                  </div>
                  <div style={{ fontSize: '0.72rem', color: text, opacity: 0.65, marginTop: '2px' }}>{selectedWeather.description} • Feels like {Math.round(selectedWeather.feels_like)}°C</div>
                </div>
              </div>
              <div style={{ display: 'flex', gap: '10px' }}>
                <div style={{ fontSize: '0.7rem', color: text, opacity: 0.8, background: 'rgba(47,43,64,0.05)', padding: '4px 8px', borderRadius: '6px' }}>💧 {selectedWeather.humidity}% Humidity</div>
                <div style={{ fontSize: '0.7rem', color: text, opacity: 0.8, background: 'rgba(47,43,64,0.05)', padding: '4px 8px', borderRadius: '6px' }}>💨 {selectedWeather.wind_speed} m/s</div>
              </div>
            </div>
          ) : (
            <div style={{ borderRadius: '12px', background: 'rgba(47,43,64,0.03)', padding: '10px 14px', fontSize: '0.74rem', color: text, opacity: 0.6, display: 'flex', alignItems: 'center', gap: '6px' }}>
              <span>ℹ️</span><span>Weather forecast is available within 5 days of today ({city}).</span>
            </div>
          )}
        </div>
      </div>

      {/* Upcoming Days Off Ribbon */}
      {daysOffWeather.length > 0 && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', paddingInline: '4px' }}>
            <span style={{ fontFamily: font, fontSize: '0.85rem', color: accent, opacity: 0.75, letterSpacing: '0.04em' }}>Upcoming Days Off 💕</span>
            <span style={{ fontSize: '0.72rem', color: text, opacity: 0.5 }}>Perfect dates ahead</span>
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(130px, 1fr))', gap: '10px' }}>
            {daysOffWeather.slice(0, 4).map((dOff, idx) => (
              <div key={idx} style={{ borderRadius: '14px', background: 'rgba(254,250,255,0.5)', backdropFilter: 'blur(8px)', WebkitBackdropFilter: 'blur(8px)', border: '1px solid rgba(47,43,64,0.10)', padding: '10px 12px', display: 'flex', flexDirection: 'column', gap: '4px', boxShadow: '0 2px 8px rgba(47,43,64,0.04)' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <span style={{ fontFamily: font, fontSize: '0.78rem', color: accent }}>{dOff.shift_date}</span><span>💕</span>
                </div>
                {dOff.weather ? (
                  <div style={{ display: 'flex', alignItems: 'center', gap: '4px', marginTop: '4px' }}>
                    <span style={{ fontSize: '18px' }}>{dOff.weather.emoji}</span>
                    <span style={{ fontFamily: font, fontSize: '0.85rem', fontWeight: 600, color: accent }}>{Math.round(dOff.weather.temp)}°C</span>
                    <span style={{ fontSize: '0.65rem', color: text, opacity: 0.6 }}>{dOff.weather.condition}</span>
                  </div>
                ) : <div style={{ fontSize: '0.68rem', color: text, opacity: 0.5, marginTop: '4px' }}>Future date planner</div>}
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Legend */}
      <div style={{ display: 'flex', gap: '16px', flexWrap: 'wrap', paddingInline: '4px', alignItems: 'center' }}>
        {EVENT_TYPES.map(et => (
          <div key={et.value} style={{ display: 'flex', alignItems: 'center', gap: '5px' }}>
            <span style={{ width: '8px', height: '8px', borderRadius: '50%', backgroundColor: et.color, flexShrink: 0, display: 'inline-block' }} />
            <span style={{ fontSize: '0.68rem', color: text, opacity: 0.5, fontFamily: font }}>{et.icon} {et.label}</span>
          </div>
        ))}
      </div>

      {/* Day Edit Modal */}
      {editDateKey !== null && (
        <DayEditModal
          dateKey={editDateKey}
          dateLabel={(() => {
            const parts = editDateKey.split('-')
            const y = parseInt(parts[0]), m = parseInt(parts[1]) - 1, d = parseInt(parts[2])
            return `${MONTHS[m]} ${d}, ${y}`
          })()}
          existing={shiftsMap.get(editDateKey) ?? null}
          onSave={handleSaveEntry}
          onDelete={() => handleDeleteEntry(editDateKey)}
          onClose={() => setEditDateKey(null)}
        />
      )}
    </section>

    {/* ─── Day Detail Panel (right side) ──────────────────────────────── */}
    {dayDetailOpen && (
      <DayDetailPanel
        dateKey={selectedKey}
        dateLabel={selectedDateLabel}
        users={detailUsers}
        isListMode={isListMode}
        onClose={() => setDayDetailOpen(false)}
        onEditMine={() => setEditDateKey(selectedKey)}
      />
    )}
    </div>
  )
}
