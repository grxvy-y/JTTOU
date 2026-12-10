// DayDetailPanel component extracted from Calendar.tsx
import { useMemo } from 'react';
import type { UserScheduleEntry } from '../../types/calendar';
import { accent, font, text } from '../../styles'; // adjust if needed

interface Props {
  dateKey: string;
  dateLabel: string;
  users: UserScheduleEntry[];
  isListMode: boolean;
  onClose: () => void;
  onEditMine: () => void;
}

export function DayDetailPanel({ dateKey, dateLabel, users, isListMode, onClose, onEditMine }: Props) {
  const busyUsers = useMemo(() => users.filter(u => u.shift && !(u.shift.is_day_off)), [users]);
  const freeUsers = useMemo(() => users.filter(u => !u.shift || u.shift.is_day_off), [users]);
  const allBusy = busyUsers.length === users.length && users.length > 0;
  const allFree = busyUsers.length === 0;
  const bothBusy = users.length >= 2 && users.slice(0, 2).every(u => u.shift && !u.shift.is_day_off);

  return (
    <div style={{
      width: isListMode ? '480px' : '440px',
      minWidth: isListMode ? '480px' : '440px',
      maxWidth: isListMode ? '480px' : '440px',
      boxSizing: 'border-box',
      borderRadius: '24px',
      background: 'rgba(219, 184, 190, 0.94)',
      backdropFilter: 'blur(20px)',
      WebkitBackdropFilter: 'blur(20px)',
      border: '1px solid rgba(69, 7, 23, 0.16)',
      boxShadow: '0 12px 48px rgba(69, 7, 23, 0.14)',
      overflow: 'hidden',
      display: 'flex',
      flexDirection: 'column',
      alignSelf: 'flex-start',
      flexShrink: 0,
    }}>
      <style>{`@keyframes slideDownDetails { from { opacity: 0; max-height: 0; } to { opacity: 1; max-height: 300px; } }`}</style>

      {/* Header */}
      <div style={{
        padding: '16px 20px 12px',
        borderBottom: '1px solid rgba(69, 7, 23, 0.10)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        background: isListMode ? 'rgba(229, 22, 76, 0.04)' : 'transparent',
      }}>
        <div>
          <p style={{ margin: 0, fontSize: '0.65rem', letterSpacing: '0.12em', textTransform: 'uppercase', color: accent, opacity: 0.5 }}>
            {isListMode ? 'Synced Team Details' : 'Day Details'}
          </p>
          <h3 style={{ margin: 0, fontFamily: "'Rammetto One', cursive", fontSize: '1rem', fontWeight: 700, color: accent }}>{dateLabel}</h3>
        </div>
        <button
          onClick={onClose}
          aria-label="Close detail panel"
          style={{
            background: 'rgba(69, 7, 23, 0.08)',
            border: 'none',
            borderRadius: '8px',
            width: '28px',
            height: '28px',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            cursor: 'pointer',
            color: accent,
            fontSize: '13px',
            transition: 'background 0.15s, color 0.15s',
          }}
          onMouseEnter={e => { e.currentTarget.style.background = 'rgba(229, 22, 76, 0.16)'; e.currentTarget.style.color = '#e5164c'; }}
          onMouseLeave={e => { e.currentTarget.style.background = 'rgba(69, 7, 23, 0.08)'; e.currentTarget.style.color = accent; }}
        >✕</button>
      </div>

      {/* Main Content Area */}
      {isListMode ? (
        <div style={{ padding: '14px 16px', display: 'flex', flexDirection: 'column', gap: '12px', overflowY: 'auto', maxHeight: 'calc(100vh - 200px)' }}>
          {users.map(u => {
            const isUserBusy = u.shift && !u.shift.is_day_off;
            return (
              <div key={u.id} style={{
                padding: '12px 14px',
                borderRadius: '14px',
                border: `1.5px solid ${u.color}25`,
                background: `${u.color}06`,
                display: 'flex',
                flexDirection: 'column',
                gap: '8px',
              }}>
                {/* User card header */}
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                    <span style={{ width: '9px', height: '9px', borderRadius: '50%', backgroundColor: u.color, flexShrink: 0 }} />
                    <span style={{ fontFamily: font, fontSize: '0.86rem', fontWeight: 700, color: accent }}>{u.displayName}</span>
                    <span style={{ fontSize: '0.62rem', padding: '2px 7px', borderRadius: '999px', background: `${u.color}18`, color: u.color, fontWeight: 700, letterSpacing: '0.04em', textTransform: 'uppercase' }}>{u.badgeText}</span>
                  </div>
                  <span style={{ fontSize: '0.64rem', fontWeight: 700, padding: '2px 8px', borderRadius: '999px', background: allBusy ? 'rgba(176,90,122,0.14)' : (allFree ? 'rgba(122,154,90,0.14)' : 'rgba(90,122,170,0.12)'), color: allBusy ? '#b05a7a' : (allFree ? '#415e24' : '#5a7aaa'), letterSpacing: '0.03em' }}>
                    {allBusy ? 'ALL BUSY' : (allFree ? 'ALL FREE' : `${busyUsers.length}/${users.length} BUSY`)}
                  </span>
                </div>

                {/* Activity Chip or Free Day */}
                {u.shift ? (
                  // ActivityChip component should be imported; left as placeholder
                  <div>{/* ActivityChip placeholder */}</div>
                ) : (
                  <div style={{
                    padding: '10px 14px',
                    borderRadius: '10px',
                    background: 'rgba(199, 146, 158,0.7)',
                    border: '1px dashed rgba(69, 7, 23,0.12)',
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
                      onMouseEnter={e => { e.currentTarget.style.background = `${u.color}1E`; }}
                      onMouseLeave={e => { e.currentTarget.style.background = `${u.color}0E`; }}
                    >
                      {u.shift ? '✏️ Edit entry' : '＋ Add event'}
                    </button>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      ) : (
        <div style={{ display: 'flex', flex: 1, minHeight: 0 }}>
          {users.slice(0, 2).map((u, idx) => (
            <div key={u.id} style={{ flex: 1, padding: '14px', borderRight: idx === 0 ? '1px solid rgba(69, 7, 23,0.08)' : 'none', display: 'flex', flexDirection: 'column', gap: '10px', overflowY: 'auto' }}>
              {/* Header */}
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '4px' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                  <span style={{ width: '8px', height: '8px', borderRadius: '50%', backgroundColor: u.color, flexShrink: 0 }} />
                  <span style={{ fontSize: '0.74rem', fontWeight: 700, color: u.color, fontFamily, letterSpacing: '0.02em' }}>{u.displayName}</span>
                </div>
                <span style={{ fontSize: '0.58rem', padding: '1px 6px', borderRadius: '6px', background: `${u.color}15`, color: u.color, fontWeight: 700, letterSpacing: '0.04em' }}>{u.badgeText}</span>
              </div>

              {/* Activity Chip or Free Day */}
              {u.shift ? (
                <div>{/* ActivityChip placeholder */}</div>
              ) : (
                <div style={{ padding: '16px 12px', borderRadius: '12px', background: 'rgba(69, 7, 23,0.03)', border: '1px dashed rgba(69, 7, 23,0.12)', textAlign: 'center' }}>
                  <span style={{ fontSize: '20px', display: 'block', marginBottom: '4px' }}>🌿</span>
                  <span style={{ fontSize: '0.72rem', color: text, opacity: 0.5 }}>Free day</span>
                </div>
              )}

              {/* Edit button */}
              {u.isCurrentUser && (
                <button onClick={onEditMine} style={{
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
                onMouseEnter={e => { e.currentTarget.style.background = `${u.color}18`; e.currentTarget.style.borderColor = `${u.color}50`; }}
                onMouseLeave={e => { e.currentTarget.style.background = `${u.color}0A`; e.currentTarget.style.borderColor = `${u.color}30`; }}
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
        borderTop: '1px solid rgba(69, 7, 23,0.06)',
        background: allFree
          ? 'rgba(122,154,90,0.08)'
          : (allBusy ? 'rgba(176,90,122,0.08)' : 'rgba(90,122,170,0.06)'),
        textAlign: 'center',
      }}>
        <span style={{ fontSize: '0.72rem', color: allFree ? '#5a7a3a' : (allBusy ? '#b05a7a' : accent), fontFamily: font }}>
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
  );
}
