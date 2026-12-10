// DayCell component extracted from Calendar.tsx
import { useState } from 'react';
import { getEventType } from '../../utils/calendarHelpers';
import type { WeatherData, LocalShift } from '../../services/api';
import { accent, primary, text, font } from '../../styles'; // Assuming these are defined globally; otherwise import from constants

interface Props {
  day: number | null;
  isCurrentMonth: boolean;
  today: boolean;
  selected: boolean;
  weather?: WeatherData | null;
  shift?: LocalShift | null;
  partnerShift?: LocalShift | null;
  dots?: { color: string; label?: string }[];
  onClick?: () => void;
}

export function DayCell({ day, isCurrentMonth, today, selected, weather, shift, partnerShift, dots, onClick }: Props) {
  const [hov, setHov] = useState(false);

  if (day === null) return <div style={{ minHeight: '52px', borderRadius: '12px' }} />;

  let bg = 'transparent';
  let color = isCurrentMonth ? text : 'rgba(0, 0, 0,0.30)';
  let border = '1px solid transparent';
  let fontWeight: React.CSSProperties['fontWeight'] = 400;
  let shadow = 'none';

  const evType = shift ? getEventType(shift) : null;

  if (today) {
    bg = 'linear-gradient(135deg, #e5164c 0%, #450717 100%)';
    color = '#ffffff';
    border = '1px solid #e5164c';
    fontWeight = 700;
    shadow = '0 3px 12px rgba(229, 22, 76, 0.35)';
  } else if (selected) {
    bg = 'rgba(229, 22, 76, 0.18)';
    border = '1px solid rgba(229, 22, 76, 0.45)';
    color = accent;
    fontWeight = 700;
    shadow = '0 2px 10px rgba(229, 22, 76, 0.14)';
  } else if (shift?.event_type === 'personal' && !today && !selected) {
    bg = 'rgba(122,154,90,0.12)';
    border = '1px solid rgba(122,154,90,0.25)';
  } else if (hov && isCurrentMonth) {
    bg = 'rgba(229, 22, 76, 0.10)';
    border = '1px solid rgba(229, 22, 76, 0.28)';
    color = accent;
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
        minHeight: '52px',
        borderRadius: '12px',
        border,
        background: bg,
        color,
        fontFamily: font,
        fontSize: '0.82rem',
        fontWeight,
        cursor: isCurrentMonth ? 'pointer' : 'default',
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'space-between',
        padding: '4px 2px 3px',
        transition: 'all 0.15s ease',
        boxShadow: shadow,
        width: '100%',
        position: 'relative',
        boxSizing: 'border-box',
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
              <span key={i} title={d.label} style={{ width: '4px', height: '4px', borderRadius: '50%', backgroundColor: today ? '#FEFAFF' : d.color, opacity: today ? 0.95 : 0.85 }} />
            ))
          ) : (
            <>
              {evType && <span style={{ width: '4px', height: '4px', borderRadius: '50%', backgroundColor: today ? '#FEFAFF' : evType.color }} />}
              {partnerShift && (() => {
                const pEvType = getEventType(partnerShift);
                return <span style={{ width: '4px', height: '4px', borderRadius: '50%', backgroundColor: today ? 'rgba(199, 146, 158,0.7)' : pEvType.color, opacity: 0.7 }} />;
              })()}
            </>
          )}
        </div>
      )}
    </button>
  );
}
