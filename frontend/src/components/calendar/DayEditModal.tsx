// DayEditModal component extracted from Calendar.tsx
import { useState, useEffect, useRef } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { EVENT_TYPES } from '../../constants/calendar';
import type { LocalShift } from '../../types/calendar';
import { accent, font, ease } from '../../styles'; // adjust if needed

interface Props {
  dateKey: string;
  dateLabel: string;
  existing: LocalShift | null;
  onSave: (shift: LocalShift) => void;
  onDelete: () => void;
  onClose: () => void;
}

export function DayEditModal({ dateKey, dateLabel, existing, onSave, onDelete, onClose }: Props) {
  const isNew = !existing;
  const defaultType: 'work' | 'day_off' | 'personal' = existing
    ? (existing.event_type ?? (existing.is_day_off ? 'day_off' : 'work'))
    : 'work';

  const [eventType, setEventType] = useState<'work' | 'day_off' | 'personal'>(defaultType);
  const [label, setLabel] = useState(existing?.label ?? '');
  const [notes, setNotes] = useState(existing?.notes ?? '');
  const [startTime, setStartTime] = useState(existing?.start_time?.slice(0,5) ?? '');
  const [endTime, setEndTime] = useState(existing?.end_time?.slice(0,5) ?? '');
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [shake, setShake] = useState(false);
  const overlayRef = useRef<HTMLDivElement>(null);

  const handleOverlayClick = (e: React.MouseEvent<HTMLDivElement>) => {
    if (e.target === overlayRef.current) onClose();
  };

  useEffect(() => {
    const handler = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); };
    window.addEventListener('keydown', handler);
    return () => window.removeEventListener('keydown', handler);
  }, [onClose]);

  const handleSave = () => {
    if (eventType === 'work' && !startTime) {
      setShake(true);
      setTimeout(() => setShake(false), 400);
      return;
    }
    const isDayOff = eventType === 'day_off';
    const isPersonal = eventType === 'personal';
    const toFullTime = (t: string) => t ? `${t}:00` : null;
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
    };
    onSave(saved);
  };

  const evConfig = EVENT_TYPES.find(e => e.value === eventType)!;

  return (
    <AnimatePresence>
      <motion.div
        ref={overlayRef}
        onClick={handleOverlayClick}
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        transition={{ duration: 0.2 }}
        style={{
          position: 'fixed', inset: 0, background: 'rgba(20,15,35,0.55)',
          backdropFilter: 'blur(6px)', WebkitBackdropFilter: 'blur(6px)',
          zIndex: 9999, display: 'flex', alignItems: 'center', justifyContent: 'center',
          padding: '20px',
        }}
      >
        <style>{`@keyframes shakeInput { 0%,100%{transform:translateX(0)} 20%{transform:translateX(-6px)} 40%{transform:translateX(6px)} 60%{transform:translateX(-4px)} 80%{transform:translateX(4px)} } .cal-shake { animation: shakeInput 0.35s ease !important; } .cal-modal-input:focus { border-color: #e5164c !important; box-shadow: 0 0 0 3px rgba(229, 22, 76,0.18) !important; outline: none !important; }`}</style>
        <motion.div
          role="dialog"
          aria-modal="true"
          aria-label={`${isNew ? 'Add event' : 'Edit event'} for ${dateLabel}`}
          initial={{ opacity: 0, scale: 0.95, y: 18 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          exit={{ opacity: 0, scale: 0.96, y: 14 }}
          transition={{ duration: 0.25, ease: [0.16, 1, 0.3, 1] }}
          style={{
            width: '100%', maxWidth: '440px', borderRadius: '24px',
            background: 'rgba(219, 184, 190, 0.98)',
            backdropFilter: 'blur(24px)', WebkitBackdropFilter: 'blur(24px)',
            border: '1px solid rgba(69, 7, 23, 0.18)',
            boxShadow: '0 24px 80px rgba(0, 0, 0, 0.22), 0 4px 20px rgba(69, 7, 23, 0.12)',
            overflow: 'hidden',
          }}
        >
          {/* Header */}
          <div style={{ padding: '18px 22px 14px', borderBottom: '1px solid rgba(69, 7, 23, 0.10)', display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
            <div>
              <p style={{ margin: 0, fontSize: '0.68rem', letterSpacing: '0.15em', textTransform: 'uppercase', color: accent, opacity: 0.45 }}>{isNew ? 'New Event' : 'Edit Event'}</p>
              <h2 style={{ margin: 0, fontFamily: "'Rammetto One', cursive", fontSize: '1.05rem', fontWeight: 700, color: accent }}>{dateLabel}</h2>
            </div>
            <button onClick={onClose} aria-label="Close" style={{ background: 'rgba(69, 7, 23,0.07)', border: 'none', borderRadius: '8px', width: '30px', height: '30px', display: 'flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer', color: accent, fontSize: '15px', transition: 'background 0.15s' }}
              onMouseEnter={e => e.currentTarget.style.background = 'rgba(69, 7, 23,0.14)'}
              onMouseLeave={e => e.currentTarget.style.background = 'rgba(69, 7, 23,0.07)'}>
              ✕
            </button>
          </div>

          {/* Body */}
          <div style={{ padding: '18px 22px', display: 'flex', flexDirection: 'column', gap: '16px' }}>
            {/* Event type */}
            <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
              <label style={{ fontSize: '0.72rem', letterSpacing: '0.06em', color: accent, opacity: 0.55, fontFamily: font }}>Event type</label>
              <div style={{ display: 'flex', gap: '8px' }}>
                {EVENT_TYPES.map(et => (
                  <button key={et.value} onClick={() => setEventType(et.value)} style={{
                    flex: 1, padding: '8px 6px', borderRadius: '10px',
                    border: `1.5px solid ${eventType === et.value ? et.color : 'rgba(69, 7, 23,0.12)'}`,
                    background: eventType === et.value ? `${et.color}18` : 'rgba(199, 146, 158,0.6)',
                    cursor: 'pointer', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '3px',
                    transition: 'all 0.15s ease', fontFamily: font,
                  }}>
                    <span style={{ fontSize: '18px' }}>{et.icon}</span>
                    <span style={{ fontSize: '0.62rem', color: eventType === et.value ? et.color : accent, opacity: eventType === et.value ? 1 : 0.55, fontWeight: eventType === et.value ? 700 : 400 }}>{et.label}</span>
                  </button>
                ))}
              </div>
            </div>

            {/* Label */}
            <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
              <label htmlFor="cal-event-label" style={{ fontSize: '0.72rem', letterSpacing: '0.06em', color: accent, opacity: 0.55, fontFamily: font }}>Name / label <span style={{ opacity: 0.45 }}>(optional)</span></label>
              <input id="cal-event-label" className="cal-modal-input" type="text" value={label} onChange={e => setLabel(e.target.value)} placeholder={`e.g. ${evConfig.icon} ${evConfig.label}...`} maxLength={80} style={{ width: '100%', padding: '10px 13px', borderRadius: '10px', border: '1.5px solid rgba(69, 7, 23, 0.20)', background: 'rgba(219, 184, 190, 0.90)', fontFamily: font, fontSize: '0.88rem', color: accent, outline: 'none', transition: 'border-color 0.2s, box-shadow 0.2s', boxSizing: 'border-box' }} />
            </div>

            {/* Time fields — work only */}
            {eventType === 'work' && (
              <div style={{ display: 'flex', gap: '10px' }}>
                <div style={{ flex: 1, display: 'flex', flexDirection: 'column', gap: '6px' }}>
                  <label htmlFor="cal-start-time" style={{ fontSize: '0.72rem', letterSpacing: '0.06em', color: accent, opacity: 0.55, fontFamily: font }}>Start time <span style={{ color: '#e5164c', opacity: 0.8 }}>*</span></label>
                  <input id="cal-start-time" type="time" value={startTime} onChange={e => setStartTime(e.target.value)} className={shake ? 'cal-shake' : undefined} style={{ width: '100%', padding: '10px 13px', borderRadius: '10px', border: `1.5px solid ${shake ? '#e5164c' : 'rgba(69, 7, 23, 0.20)'}`, background: 'rgba(219, 184, 190, 0.90)', fontFamily: font, fontSize: '0.88rem', color: accent, outline: 'none', transition: 'border-color 0.2s, box-shadow 0.2s', boxSizing: 'border-box' }} />
                </div>
                <div style={{ flex: 1, display: 'flex', flexDirection: 'column', gap: '6px' }}>
                  <label htmlFor="cal-end-time" style={{ fontSize: '0.72rem', letterSpacing: '0.06em', color: accent, opacity: 0.55, fontFamily: font }}>End time</label>
                  <input id="cal-end-time" className="cal-modal-input" type="time" value={endTime} onChange={e => setEndTime(e.target.value)} style={{ width: '100%', padding: '10px 13px', borderRadius: '10px', border: '1.5px solid rgba(69, 7, 23, 0.20)', background: 'rgba(219, 184, 190, 0.90)', fontFamily: font, fontSize: '0.88rem', color: accent, outline: 'none', transition: 'border-color 0.2s, box-shadow 0.2s', boxSizing: 'border-box' }} />
                </div>
              </div>
            )}

            {/* Notes */}
            <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
              <label htmlFor="cal-notes" style={{ fontSize: '0.72rem', letterSpacing: '0.06em', color: accent, opacity: 0.55, fontFamily: font }}>Notes <span style={{ opacity: 0.45 }}>(optional)</span></label>
              <textarea id="cal-notes" className="cal-modal-input" value={notes} onChange={e => setNotes(e.target.value)} placeholder="Add any extra details here..." rows={2} maxLength={300} style={{ width: '100%', padding: '10px 13px', borderRadius: '10px', border: '1.5px solid rgba(69, 7, 23, 0.20)', background: 'rgba(219, 184, 190, 0.90)', fontFamily: font, fontSize: '0.84rem', color: accent, outline: 'none', resize: 'none', transition: 'border-color 0.2s, box-shadow 0.2s', boxSizing: 'border-box' }} />
            </div>
          </div>

          {/* Footer */}
          <div style={{ padding: '14px 22px 18px', borderTop: '1px solid rgba(69, 7, 23, 0.10)', display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '10px' }}>
            {/* Delete */}
            {!isNew ? (
              confirmDelete ? (
                <div style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
                  <span style={{ fontSize: '0.74rem', color: '#e5164c', fontFamily: font }}>Sure?</span>
                  <button onClick={onDelete} style={{ padding: '6px 14px', borderRadius: '8px', border: 'none', background: '#e5164c', color: '#fff', fontFamily: font, fontSize: '0.78rem', cursor: 'pointer' }}>Yes, delete</button>
                  <button onClick={() => setConfirmDelete(false)} style={{ padding: '6px 10px', borderRadius: '8px', border: '1px solid rgba(69, 7, 23, 0.20)', background: 'transparent', color: accent, fontFamily: font, fontSize: '0.78rem', cursor: 'pointer' }}>Cancel</button>
                </div>
              ) : (
                <button id="cal-delete-entry-btn" onClick={() => setConfirmDelete(true)} style={{ padding: '8px 14px', borderRadius: '10px', border: '1px solid rgba(229, 22, 76, 0.25)', background: 'rgba(229, 22, 76, 0.06)', color: '#e5164c', fontFamily: font, fontSize: '0.78rem', cursor: 'pointer', transition: 'all 0.15s ease' }}
                  onMouseEnter={e => { e.currentTarget.style.background = 'rgba(229, 22, 76, 0.14)'; e.currentTarget.style.borderColor = 'rgba(229, 22, 76, 0.45)'; }}
                  onMouseLeave={e => { e.currentTarget.style.background = 'rgba(229, 22, 76, 0.06)'; e.currentTarget.style.borderColor = 'rgba(229, 22, 76, 0.25)'; }}
                >🗑 Delete entry</button>
              )
            ) : <div />}

            {/* Save */}
            <button id="cal-save-entry-btn" onClick={handleSave} style={{
              padding: '10px 22px', borderRadius: '12px', border: 'none',
              background: `linear-gradient(135deg, #e5164c 0%, #450717 60%, #000000 100%)`,
              color: '#FEFAFF', fontFamily: font, fontSize: '0.88rem', fontWeight: 600,
              cursor: 'pointer', boxShadow: '0 4px 18px rgba(69, 7, 23, 0.24)',
              transition: `all 0.2s ${ease}`, letterSpacing: '0.03em', marginLeft: 'auto',
            }}
              onMouseEnter={e => { e.currentTarget.style.transform = 'translateY(-1px)'; e.currentTarget.style.boxShadow = '0 8px 26px rgba(229, 22, 76, 0.35)'; }}
              onMouseLeave={e => { e.currentTarget.style.transform = 'translateY(0)'; e.currentTarget.style.boxShadow = '0 4px 18px rgba(69, 7, 23, 0.24)'; }}
            >
              {evConfig.icon} {isNew ? 'Add to calendar' : 'Save changes'}
            </button>
          </div>
        </motion.div>
      </motion.div>
    </AnimatePresence>
  );
}
