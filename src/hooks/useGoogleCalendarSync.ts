import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { User as FirebaseUser } from 'firebase/auth';
import {
  computeMeetingCalendarSignature,
  createGoogleCalendarEvent,
  deleteGoogleCalendarEvent,
  getCurrentGoogleUser,
  getGoogleCalendarAccessToken,
  GoogleCalendarAuthError,
  GoogleCalendarEventMatch,
  initGoogleCalendarAuth,
  listSyncedGoogleCalendarEvents,
  signInWithGoogleCalendar,
  signOutGoogleCalendar,
  updateGoogleCalendarEvent
} from '../services/googleCalendarService';
import { EvaluationMeeting } from '../types';

export interface PendingCalendarMutation {
  type: 'update' | 'delete';
  meetings: EvaluationMeeting[];
}

function getAutoSyncStorageKey(userId: string): string {
  return `aja_gcal_auto_sync_v1_${userId}`;
}

function getUnsyncedOptOutKey(userId: string): string {
  return `aja_gcal_unsynced_optout_v1_${userId}`;
}

function loadAutoSyncPref(userId: string): boolean {
  try {
    const raw = localStorage.getItem(getAutoSyncStorageKey(userId));
    return raw === null ? true : raw === 'true';
  } catch {
    return true;
  }
}

function saveAutoSyncPref(userId: string, enabled: boolean): void {
  try {
    localStorage.setItem(getAutoSyncStorageKey(userId), String(enabled));
  } catch {
    // ignore storage limits
  }
}

function loadUnsyncedOptOut(userId: string): Set<string> {
  try {
    const raw = localStorage.getItem(getUnsyncedOptOutKey(userId));
    if (!raw) return new Set();
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? new Set(parsed.filter(x => typeof x === 'string')) : new Set();
  } catch {
    return new Set();
  }
}

function saveUnsyncedOptOut(userId: string, ids: Set<string>): void {
  try {
    localStorage.setItem(getUnsyncedOptOutKey(userId), JSON.stringify(Array.from(ids)));
  } catch {
    // ignore storage limits
  }
}

export function useGoogleCalendarSync(
  meetings: EvaluationMeeting[],
  currentUserId: string
) {
  const [googleUser, setGoogleUser] = useState<FirebaseUser | null>(() => getCurrentGoogleUser());
  const [needsAuth, setNeedsAuth] = useState<boolean>(() => !getGoogleCalendarAccessToken());
  const [isConnecting, setIsConnecting] = useState(false);
  const [isSyncing, setIsSyncing] = useState(false);
  const [hasLoadedRemote, setHasLoadedRemote] = useState(false);

  const [autoSyncEnabled, setAutoSyncEnabled] = useState<boolean>(() =>
    loadAutoSyncPref(currentUserId)
  );
  const [manuallyUnsyncedIds, setManuallyUnsyncedIds] = useState<Set<string>>(() =>
    loadUnsyncedOptOut(currentUserId)
  );
  const [syncedEventsMap, setSyncedEventsMap] = useState<
    Record<string, GoogleCalendarEventMatch>
  >({});

  const [calendarError, setCalendarError] = useState('');
  const [syncStatusBanner, setSyncStatusBanner] = useState('');
  const [pendingMutation, setPendingMutation] = useState<PendingCalendarMutation | null>(null);

  const autoAttemptedRef = useRef<Set<string>>(new Set());

  useEffect(() => {
    setAutoSyncEnabled(loadAutoSyncPref(currentUserId));
    setManuallyUnsyncedIds(loadUnsyncedOptOut(currentUserId));
  }, [currentUserId]);

  const refreshFromCalendar = useCallback(async () => {
    if (!getGoogleCalendarAccessToken()) {
      setNeedsAuth(true);
      return {};
    }
    setIsSyncing(true);
    setCalendarError('');
    try {
      const map = await listSyncedGoogleCalendarEvents();
      setSyncedEventsMap(map);
      setHasLoadedRemote(true);
      return map;
    } catch (err) {
      if (err instanceof GoogleCalendarAuthError && err.code !== 'API_ERROR') {
        setNeedsAuth(true);
        setHasLoadedRemote(false);
      }
      setCalendarError(
        err instanceof Error ? err.message : 'تعذر قراءة الأحداث من تقويم Google.'
      );
      return {};
    } finally {
      setIsSyncing(false);
    }
  }, []);

  useEffect(() => {
    const unsubscribe = initGoogleCalendarAuth(
      user => {
        setGoogleUser(user);
        setNeedsAuth(false);
      },
      () => {
        setNeedsAuth(true);
        setHasLoadedRemote(false);
        setSyncedEventsMap({});
        autoAttemptedRef.current.clear();
      }
    );
    return () => unsubscribe();
  }, []);

  const connect = useCallback(async () => {
    setIsConnecting(true);
    setCalendarError('');
    try {
      const result = await signInWithGoogleCalendar();
      setGoogleUser(result.user);
      setNeedsAuth(false);
      autoAttemptedRef.current.clear();
      await refreshFromCalendar();
      setSyncStatusBanner(
        `تم ربط تقويم Google الشخصي للحساب (${result.user.email || result.user.displayName || 'Google'}) بنجاح.`
      );
    } catch (err) {
      setCalendarError(
        err instanceof Error ? err.message : 'تعذر تسجيل الدخول بحساب Google.'
      );
    } finally {
      setIsConnecting(false);
    }
  }, [refreshFromCalendar]);

  const disconnect = useCallback(async () => {
    setCalendarError('');
    try {
      await signOutGoogleCalendar();
      setGoogleUser(null);
      setNeedsAuth(true);
      setHasLoadedRemote(false);
      setSyncedEventsMap({});
      autoAttemptedRef.current.clear();
      setSyncStatusBanner('تم فصل حساب تقويم Google الشخصي.');
    } catch (err) {
      setCalendarError(
        err instanceof Error ? err.message : 'تعذر تسجيل الخروج من حساب Google.'
      );
    }
  }, []);

  const toggleAutoSync = useCallback(
    (enabled: boolean) => {
      setAutoSyncEnabled(enabled);
      saveAutoSyncPref(currentUserId, enabled);
      if (enabled) {
        autoAttemptedRef.current.clear();
      }
    },
    [currentUserId]
  );

  const syncNewMeetingsBatch = useCallback(
    async (targetMeetings: EvaluationMeeting[], clearOptOut = false) => {
      if (!getGoogleCalendarAccessToken()) {
        setNeedsAuth(true);
        return 0;
      }
      const toCreate = targetMeetings.filter(m => !syncedEventsMap[m.id]);
      if (toCreate.length === 0) return 0;

      setIsSyncing(true);
      setCalendarError('');
      let createdCount = 0;

      try {
        const nextEntries: Record<string, GoogleCalendarEventMatch> = {};
        const nextOptOut = new Set(manuallyUnsyncedIds);

        for (const meeting of toCreate) {
          autoAttemptedRef.current.add(meeting.id);
          const created = await createGoogleCalendarEvent(meeting);
          nextEntries[meeting.id] = created;
          if (clearOptOut) {
            nextOptOut.delete(meeting.id);
          }
          createdCount += 1;
        }

        if (clearOptOut) {
          setManuallyUnsyncedIds(nextOptOut);
          saveUnsyncedOptOut(currentUserId, nextOptOut);
        }

        setSyncedEventsMap(prev => ({ ...prev, ...nextEntries }));
        if (createdCount > 0) {
          setSyncStatusBanner(
            createdCount === 1
              ? `تمت إضافة الاجتماع «${toCreate[0].title}» تلقائياً إلى تقويم Google الشخصي.`
              : `تمت مزامنة وإضافة ${createdCount} اجتماعات إلى تقويم Google الشخصي.`
          );
        }
        return createdCount;
      } catch (err) {
        if (err instanceof GoogleCalendarAuthError && err.code !== 'API_ERROR') {
          setNeedsAuth(true);
          setHasLoadedRemote(false);
        }
        setCalendarError(
          err instanceof Error ? err.message : 'تعذر إضافة الاجتماع إلى تقويم Google.'
        );
        return createdCount;
      } finally {
        setIsSyncing(false);
      }
    },
    [syncedEventsMap, manuallyUnsyncedIds, currentUserId]
  );

  // Automatic creation of unsynced meetings in user's personal Google Calendar
  useEffect(() => {
    if (needsAuth || !googleUser || !hasLoadedRemote || !autoSyncEnabled || isSyncing) {
      return;
    }

    const pendingNewMeetings = meetings.filter(
      m =>
        !syncedEventsMap[m.id] &&
        !manuallyUnsyncedIds.has(m.id) &&
        !autoAttemptedRef.current.has(m.id)
    );

    if (pendingNewMeetings.length === 0) return;
    void syncNewMeetingsBatch(pendingNewMeetings, false);
  }, [
    meetings,
    needsAuth,
    googleUser,
    hasLoadedRemote,
    autoSyncEnabled,
    isSyncing,
    syncedEventsMap,
    manuallyUnsyncedIds,
    syncNewMeetingsBatch
  ]);

  const syncSingleMeeting = useCallback(
    async (meeting: EvaluationMeeting) => {
      if (needsAuth || !getGoogleCalendarAccessToken()) {
        setNeedsAuth(true);
        setCalendarError('يرجى ربط حساب Google أولاً لمزامنة هذا الاجتماع.');
        return;
      }
      await syncNewMeetingsBatch([meeting], true);
    },
    [needsAuth, syncNewMeetingsBatch]
  );

  const outdatedMeetings = useMemo(() => {
    return meetings.filter(m => {
      const synced = syncedEventsMap[m.id];
      if (!synced) return false;
      const currentSig = computeMeetingCalendarSignature(m);
      return synced.syncSignature !== '' && synced.syncSignature !== currentSig;
    });
  }, [meetings, syncedEventsMap]);

  // Updates & Deletions always require explicit confirmation dialog
  const requestUpdateMeetings = useCallback((targetMeetings: EvaluationMeeting[]) => {
    if (targetMeetings.length === 0) return;
    setPendingMutation({ type: 'update', meetings: targetMeetings });
  }, []);

  const requestDeleteMeeting = useCallback((meeting: EvaluationMeeting) => {
    setPendingMutation({ type: 'delete', meetings: [meeting] });
  }, []);

  const cancelPendingMutation = useCallback(() => {
    setPendingMutation(null);
  }, []);

  const confirmPendingMutation = useCallback(async () => {
    if (!pendingMutation) return;
    if (!getGoogleCalendarAccessToken()) {
      setNeedsAuth(true);
      setPendingMutation(null);
      return;
    }

    const currentJob = pendingMutation;
    setPendingMutation(null);
    setIsSyncing(true);
    setCalendarError('');

    try {
      if (currentJob.type === 'update') {
        const updatedEntries: Record<string, GoogleCalendarEventMatch> = {};
        for (const meeting of currentJob.meetings) {
          const existing = syncedEventsMap[meeting.id];
          if (existing) {
            updatedEntries[meeting.id] = await updateGoogleCalendarEvent(
              existing.eventId,
              meeting
            );
          } else {
            updatedEntries[meeting.id] = await createGoogleCalendarEvent(meeting);
          }
        }
        setSyncedEventsMap(prev => ({ ...prev, ...updatedEntries }));
        setSyncStatusBanner(
          currentJob.meetings.length === 1
            ? `تم تحديث حدث «${currentJob.meetings[0].title}» في تقويم Google.`
            : `تم تحديث ${currentJob.meetings.length} أحداث في تقويم Google.`
        );
      } else if (currentJob.type === 'delete') {
        const nextOptOut = new Set(manuallyUnsyncedIds);
        const removedIds = new Set<string>();

        for (const meeting of currentJob.meetings) {
          const existing = syncedEventsMap[meeting.id];
          if (existing) {
            await deleteGoogleCalendarEvent(existing.eventId);
          }
          removedIds.add(meeting.id);
          nextOptOut.add(meeting.id);
        }

        setManuallyUnsyncedIds(nextOptOut);
        saveUnsyncedOptOut(currentUserId, nextOptOut);
        setSyncedEventsMap(prev => {
          const copy = { ...prev };
          removedIds.forEach(id => delete copy[id]);
          return copy;
        });
        setSyncStatusBanner(
          `تمت إزالة حدث «${currentJob.meetings[0].title}» من تقويم Google الشخصي.`
        );
      }
    } catch (err) {
      if (err instanceof GoogleCalendarAuthError && err.code !== 'API_ERROR') {
        setNeedsAuth(true);
        setHasLoadedRemote(false);
      }
      setCalendarError(
        err instanceof Error ? err.message : 'تعذر تنفيذ التعديل في تقويم Google.'
      );
    } finally {
      setIsSyncing(false);
    }
  }, [pendingMutation, syncedEventsMap, manuallyUnsyncedIds, currentUserId]);

  const clearStatusBanner = useCallback(() => setSyncStatusBanner(''), []);
  const clearError = useCallback(() => setCalendarError(''), []);

  return {
    googleUser,
    isConnected: Boolean(googleUser && !needsAuth),
    needsAuth,
    isConnecting,
    isSyncing,
    autoSyncEnabled,
    syncedEventsMap,
    outdatedMeetings,
    calendarError,
    syncStatusBanner,
    pendingMutation,
    connect,
    disconnect,
    refreshFromCalendar,
    toggleAutoSync,
    syncNewMeetingsBatch,
    syncSingleMeeting,
    requestUpdateMeetings,
    requestDeleteMeeting,
    confirmPendingMutation,
    cancelPendingMutation,
    clearStatusBanner,
    clearError
  };
}
