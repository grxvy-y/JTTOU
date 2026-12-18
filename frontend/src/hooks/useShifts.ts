// Hook to manage shifts loading, persisting, and CRUD operations
import { useState, useEffect, useCallback } from 'react';
import { fetchShifts } from '../services/api';
import type { LocalShift } from '../types/calendar';

export function useShifts() {
  const [shifts, setShifts] = useState<LocalShift[]>([]);

  const loadShifts = useCallback(async () => {
    try {
      const shiftsData = await fetchShifts();
      if (shiftsData) {
        const localStr = localStorage.getItem('pookie_saved_shifts');
        let localShifts: LocalShift[] = [];
        try { localShifts = JSON.parse(localStr ?? '[]'); } catch { /* ignore */ }
        const localMap = new Map(localShifts.map((s) => [s.shift_date, s]));
        const merged: LocalShift[] = shiftsData.map((s) => {
          const local = localMap.get(s.shift_date);
          return local ? { ...s, ...local } : s;
        });
        localShifts.forEach((ls) => {
          if (!merged.find((m) => m.shift_date === ls.shift_date)) merged.push(ls);
        });
        setShifts(merged);
        localStorage.setItem('pookie_saved_shifts', JSON.stringify(merged));
      }
    } catch (err) {
      console.warn('Failed to fetch shifts', err);
    }
  }, []);

  useEffect(() => {
    loadShifts();
  }, [loadShifts]);

  // Listen for external updates
  useEffect(() => {
    const handler = () => loadShifts();
    window.addEventListener('shifts-updated', handler);
    return () => window.removeEventListener('shifts-updated', handler);
  }, [loadShifts]);

  const persistShifts = useCallback((updated: LocalShift[]) => {
    setShifts(updated);
    localStorage.setItem('pookie_saved_shifts', JSON.stringify(updated));
    window.dispatchEvent(new CustomEvent('shifts-updated'));
  }, []);

  const handleSaveEntry = useCallback((saved: LocalShift) => {
    const updated = shifts.filter((s) => s.shift_date !== saved.shift_date);
    updated.push(saved);
    persistShifts(updated);
  }, [shifts, persistShifts]);

  const handleDeleteEntry = useCallback((dateKey: string) => {
    const updated = shifts.filter((s) => s.shift_date !== dateKey);
    persistShifts(updated);
  }, [persistShifts]);

  const handleWeekReset = useCallback((weekKeys: string[]) => {
    const updated = shifts.filter((s) => !weekKeys.includes(s.shift_date));
    persistShifts(updated);
  }, [shifts, persistShifts]);

  return { shifts, setShifts, loadShifts, handleSaveEntry, handleDeleteEntry, handleWeekReset };
}
