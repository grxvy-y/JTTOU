// Hook to manage admin synced users loading and toggling sync for testing
import { useState, useEffect, useCallback } from 'react';
import { USER_COLORS } from '../constants/calendar';
import type { SyncedUser } from '../types/calendar';

export function useAdminSyncedUsers(isAdmin: boolean, currentUser: any) {
  const [adminSyncedUsers, setAdminSyncedUsers] = useState<SyncedUser[]>([]);

  const refreshAdminSyncedUsers = useCallback(() => {
    const synced: SyncedUser[] = [];
    const seen = new Set<string>();
    try {
      const rawUsers = localStorage.getItem('jttou_registered_users');
      const users: any[] = rawUsers ? JSON.parse(rawUsers) : [];
      users.forEach((u) => {
        const uname = (u.username || '').toLowerCase();
        if (uname && uname !== 'admin' && uname !== 'pookie' && !seen.has(uname)) {
          if (u.syncedWith?.toLowerCase() === 'admin') {
            seen.add(uname);
            synced.push({
              username: u.username,
              displayName: u.firstName ? `${u.firstName} ${u.lastName || ''}`.trim() : `@${u.username}`,
              role: 'user',
              color: USER_COLORS[synced.length % USER_COLORS.length],
            });
          }
        }
      });
      const rawReqs = localStorage.getItem('jttou_sync_requests');
      const reqs: any[] = rawReqs ? JSON.parse(rawReqs) : [];
      reqs.forEach((r) => {
        if (r.status === 'accepted') {
          const s = (r.senderUsername || '').toLowerCase();
          const rec = (r.recipientUsername || '').toLowerCase();
          const other = s === 'admin' ? rec : rec === 'admin' ? s : null;
          if (other && other !== 'admin' && other !== 'pookie' && !seen.has(other)) {
            seen.add(other);
            const matched = users.find((u) => (u.username || '').toLowerCase() === other);
            synced.push({
              username: other,
              displayName: matched?.firstName ? `${matched.firstName} ${matched.lastName || ''}`.trim() : `@${other}`,
              role: 'user',
              color: USER_COLORS[synced.length % USER_COLORS.length],
            });
          }
        }
      });
      if (isAdmin && currentUser?.syncedWith) {
        const sw = currentUser.syncedWith.toLowerCase();
        if (sw !== 'admin' && sw !== 'pookie' && !seen.has(sw)) {
          seen.add(sw);
          const matched = users.find((u) => (u.username || '').toLowerCase() === sw);
          synced.push({
            username: sw,
            displayName: matched?.firstName ? `${matched.firstName} ${matched.lastName || ''}`.trim() : `@${sw}`,
            role: 'user',
            color: USER_COLORS[synced.length % USER_COLORS.length],
          });
        }
      }
    } catch (e) {
      console.warn('Failed to load admin synced users', e);
    }
    setAdminSyncedUsers(synced);
  }, [isAdmin, currentUser]);

  // Auto refresh on mount and when currentUser changes
  useEffect(() => {
    refreshAdminSyncedUsers();
    const handler = () => refreshAdminSyncedUsers();
    window.addEventListener('storage', handler);
    window.addEventListener('shifts-updated', handler);
    return () => {
      window.removeEventListener('storage', handler);
      window.removeEventListener('shifts-updated', handler);
    };
  }, [refreshAdminSyncedUsers]);

  const toggleBobSync = useCallback(() => {
    try {
      const raw = localStorage.getItem('jttou_registered_users');
      const list: any[] = raw ? JSON.parse(raw) : [];
      const bob = list.find((u) => (u.username || '').toLowerCase() === 'bob');
      const isBobSynced = bob?.syncedWith?.toLowerCase() === 'admin';
      const updated = list.map((u) => {
        if ((u.username || '').toLowerCase() === 'bob') {
          return { ...u, syncedWith: isBobSynced ? undefined : 'admin' };
        }
        return u;
      });
      localStorage.setItem('jttou_registered_users', JSON.stringify(updated));
      window.dispatchEvent(new Event('storage'));
      window.dispatchEvent(new CustomEvent('shifts-updated'));
      refreshAdminSyncedUsers();
    } catch (err) {
      console.warn('Failed to toggle Bob sync', err);
    }
  }, [refreshAdminSyncedUsers]);

  return { adminSyncedUsers, refreshAdminSyncedUsers, toggleBobSync };
}
