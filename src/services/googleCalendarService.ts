import {
  GoogleAuthProvider,
  onAuthStateChanged,
  signInWithPopup,
  User as FirebaseUser
} from 'firebase/auth';
import { auth } from '../firebase/config';
import { EvaluationMeeting } from '../types';

export const SCOPES = ['https://www.googleapis.com/auth/calendar.events.owned'];

const googleProvider = new GoogleAuthProvider();
SCOPES.forEach(scope => googleProvider.addScope(scope));
googleProvider.setCustomParameters({ prompt: 'select_account' });

// In-memory OAuth access token cache only (never stored in localStorage/sessionStorage)
let isSigningIn = false;
let cachedAccessToken: string | null = null;

export interface GoogleCalendarEventMatch {
  eventId: string;
  meetingId: string;
  htmlLink: string;
  summary: string;
  startDateTime: string;
  updatedAt: string;
  syncSignature: string;
}

export class GoogleCalendarAuthError extends Error {
  code: 'AUTH_REQUIRED' | 'AUTH_EXPIRED' | 'API_ERROR';
  constructor(message: string, code: 'AUTH_REQUIRED' | 'AUTH_EXPIRED' | 'API_ERROR') {
    super(message);
    this.code = code;
  }
}

export function initGoogleCalendarAuth(
  onAuthSuccess?: (user: FirebaseUser, accessToken: string) => void,
  onAuthFailure?: () => void
) {
  return onAuthStateChanged(auth, (user: FirebaseUser | null) => {
    if (user) {
      if (cachedAccessToken) {
        onAuthSuccess?.(user, cachedAccessToken);
      } else if (!isSigningIn) {
        cachedAccessToken = null;
        onAuthFailure?.();
      }
    } else {
      cachedAccessToken = null;
      onAuthFailure?.();
    }
  });
}

export async function signInWithGoogleCalendar(): Promise<{
  user: FirebaseUser;
  accessToken: string;
}> {
  try {
    isSigningIn = true;
    const result = await signInWithPopup(auth, googleProvider);
    const credential = GoogleAuthProvider.credentialFromResult(result);
    if (!credential?.accessToken) {
      throw new GoogleCalendarAuthError(
        'تعذر الحصول على تصريح الوصول لتقويم Google. يرجى المحاولة مرة أخرى.',
        'AUTH_REQUIRED'
      );
    }
    cachedAccessToken = credential.accessToken;
    return { user: result.user, accessToken: cachedAccessToken };
  } finally {
    isSigningIn = false;
  }
}

export async function signOutGoogleCalendar(): Promise<void> {
  cachedAccessToken = null;
  await auth.signOut();
}

export function getGoogleCalendarAccessToken(): string | null {
  return cachedAccessToken;
}

export function getCurrentGoogleUser(): FirebaseUser | null {
  return auth.currentUser;
}

export function computeMeetingCalendarSignature(meeting: EvaluationMeeting): string {
  const membersCount = (meeting.teamMembers || []).length;
  const decisionsCount = (meeting.decisions || []).length;
  return [
    meeting.title.trim(),
    meeting.date.trim(),
    (meeting.time || '').trim(),
    (meeting.location || '').trim(),
    meeting.status,
    String(membersCount),
    String(decisionsCount)
  ].join('|');
}

function parseArabicTimeTo24Hour(timeStr: string): { hour: number; minute: number } {
  const clean = (timeStr || '').trim();
  const match = clean.match(/(\d{1,2})\s*:\s*(\d{2})/);
  if (!match) {
    return { hour: 9, minute: 0 };
  }
  let hour = Number(match[1]);
  const minute = Number(match[2]);
  const isPM = /مساء|م\b|pm/i.test(clean);
  const isAM = /صباح|ص\b|am/i.test(clean);

  if (isPM && hour < 12) hour += 12;
  if (isAM && hour === 12) hour = 0;

  if (hour < 0 || hour > 23) hour = 9;
  if (minute < 0 || minute > 59) return { hour, minute: 0 };

  return { hour, minute };
}

function formatRiyadhDateTime(dateYMD: string, hour: number, minute: number): string {
  const hh = String(hour).padStart(2, '0');
  const mm = String(minute).padStart(2, '0');
  return `${dateYMD}T${hh}:${mm}:00+03:00`;
}

function buildMeetingStartEndRiyadh(dateYMD: string, timeStr: string): {
  startDateTime: string;
  endDateTime: string;
} {
  const safeDate = /^\d{4}-\d{2}-\d{2}$/.test(dateYMD)
    ? dateYMD
    : new Date().toISOString().slice(0, 10);
  const { hour, minute } = parseArabicTimeTo24Hour(timeStr);
  const totalMinutes = hour * 60 + minute + 90; // default 90 minutes meeting duration
  const endHour = Math.min(23, Math.floor(totalMinutes / 60));
  const endMinute = totalMinutes >= 24 * 60 ? 59 : totalMinutes % 60;

  return {
    startDateTime: formatRiyadhDateTime(safeDate, hour, minute),
    endDateTime: formatRiyadhDateTime(safeDate, endHour, endMinute)
  };
}

export function buildGoogleCalendarEventResource(meeting: EvaluationMeeting) {
  const { startDateTime, endDateTime } = buildMeetingStartEndRiyadh(meeting.date, meeting.time);
  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  const attendees = Array.from(
    new Map(
      (meeting.teamMembers || [])
        .filter(m => m.email && emailRegex.test(m.email.trim()))
        .map(m => [
          m.email!.trim().toLowerCase(),
          {
            email: m.email!.trim(),
            displayName: m.name
          }
        ])
    ).values()
  );

  const descriptionLines = [
    `اللجنة / الفريق: ${meeting.committeeName}`,
    `نوع الاجتماع: ${meeting.meetingType} | الحالة: ${meeting.status}`,
    `الفصل التدريبي: ${meeting.term || ''} | الترميز: ${meeting.referenceCode || '5.3'}`,
    meeting.hijriDate ? `التاريخ الهجري: ${meeting.hijriDate}` : '',
    '',
    'الأهداف:',
    ...(meeting.objectives || []).map((obj, idx) => `${idx + 1}. ${obj}`),
    '',
    meeting.minutesSummary ? `ملخص المحضر:\n${meeting.minutesSummary}` : '',
    '',
    (meeting.decisions || []).length > 0 ? 'القرارات والتوصيات:' : '',
    ...(meeting.decisions || []).map((dec, idx) => `${idx + 1}. ${dec}`)
  ].filter(line => line !== undefined);

  return {
    summary: `[فريق التقويم] ${meeting.title}`,
    location: meeting.location || 'معهد أجا العالي للتدريب',
    description: descriptionLines.join('\n').trim(),
    start: {
      dateTime: startDateTime,
      timeZone: 'Asia/Riyadh'
    },
    end: {
      dateTime: endDateTime,
      timeZone: 'Asia/Riyadh'
    },
    attendees: attendees.length > 0 ? attendees : undefined,
    reminders: {
      useDefault: false,
      overrides: [
        { method: 'popup', minutes: 30 },
        { method: 'email', minutes: 1440 }
      ]
    },
    extendedProperties: {
      private: {
        ajaApp: 'aja_evaluation_meetings',
        ajaMeetingId: meeting.id,
        ajaSyncSig: computeMeetingCalendarSignature(meeting)
      }
    }
  };
}

function sanitizeSafeGoogleLink(rawLink: unknown): string {
  if (typeof rawLink !== 'string') return 'https://calendar.google.com';
  return rawLink.startsWith('https://') ? rawLink : 'https://calendar.google.com';
}

async function calendarApiFetch(url: string, init: RequestInit = {}): Promise<Response> {
  if (!cachedAccessToken) {
    throw new GoogleCalendarAuthError(
      'يرجى تسجيل الدخول بحساب Google أولاً لتفعيل المزامنة.',
      'AUTH_REQUIRED'
    );
  }

  const res = await fetch(url, {
    ...init,
    headers: {
      Authorization: `Bearer ${cachedAccessToken}`,
      'Content-Type': 'application/json',
      ...(init.headers || {})
    }
  });

  if (res.status === 401 || res.status === 403) {
    if (res.status === 401) {
      cachedAccessToken = null;
      throw new GoogleCalendarAuthError(
        'انتهت صلاحية جلسة تقويم Google. يرجى إعادة ربط الحساب.',
        'AUTH_EXPIRED'
      );
    }
    throw new GoogleCalendarAuthError(
      'لا تتوفر صلاحية الوصول لتقويم Google. يرجى إعادة ربط الحساب والموافقة على صلاحية التقويم.',
      'AUTH_EXPIRED'
    );
  }

  if (!res.ok) {
    let errDetail = `خطأ في الاتصال بتقويم Google (${res.status})`;
    try {
      const errJson = (await res.json()) as { error?: { message?: string } };
      if (errJson?.error?.message) {
        errDetail = errJson.error.message;
      }
    } catch {
      // keep default error text
    }
    throw new GoogleCalendarAuthError(errDetail, 'API_ERROR');
  }

  return res;
}

interface RawGoogleCalendarEvent {
  id?: string;
  status?: string;
  summary?: string;
  htmlLink?: string;
  updated?: string;
  start?: { dateTime?: string; date?: string };
  extendedProperties?: {
    private?: Record<string, string>;
  };
}

function mapRawEventToMatch(raw: RawGoogleCalendarEvent): GoogleCalendarEventMatch | null {
  if (!raw.id || raw.status === 'cancelled') return null;
  const priv = raw.extendedProperties?.private || {};
  const meetingId = priv.ajaMeetingId;
  if (!meetingId) return null;

  return {
    eventId: raw.id,
    meetingId,
    htmlLink: sanitizeSafeGoogleLink(raw.htmlLink),
    summary: raw.summary || '',
    startDateTime: raw.start?.dateTime || raw.start?.date || '',
    updatedAt: raw.updated || new Date().toISOString(),
    syncSignature: priv.ajaSyncSig || ''
  };
}

export async function listSyncedGoogleCalendarEvents(): Promise<
  Record<string, GoogleCalendarEventMatch>
> {
  const params = new URLSearchParams({
    privateExtendedProperty: 'ajaApp=aja_evaluation_meetings',
    singleEvents: 'true',
    maxResults: '250'
  });
  const res = await calendarApiFetch(
    `https://www.googleapis.com/calendar/v3/calendars/primary/events?${params.toString()}`
  );
  const data = (await res.json()) as { items?: RawGoogleCalendarEvent[] };
  const map: Record<string, GoogleCalendarEventMatch> = {};
  (data.items || []).forEach(item => {
    const mapped = mapRawEventToMatch(item);
    if (mapped) {
      map[mapped.meetingId] = mapped;
    }
  });
  return map;
}

export async function createGoogleCalendarEvent(
  meeting: EvaluationMeeting
): Promise<GoogleCalendarEventMatch> {
  const payload = buildGoogleCalendarEventResource(meeting);
  const res = await calendarApiFetch(
    'https://www.googleapis.com/calendar/v3/calendars/primary/events?sendUpdates=none',
    {
      method: 'POST',
      body: JSON.stringify(payload)
    }
  );
  const created = (await res.json()) as RawGoogleCalendarEvent;
  const mapped = mapRawEventToMatch(created);
  if (!mapped) {
    throw new GoogleCalendarAuthError(
      'تم إنشاء الحدث في تقويم Google لكن تعذر قراءة معرف الحدث.',
      'API_ERROR'
    );
  }
  return mapped;
}

export async function updateGoogleCalendarEvent(
  eventId: string,
  meeting: EvaluationMeeting
): Promise<GoogleCalendarEventMatch> {
  const payload = buildGoogleCalendarEventResource(meeting);
  const res = await calendarApiFetch(
    `https://www.googleapis.com/calendar/v3/calendars/primary/events/${encodeURIComponent(
      eventId
    )}?sendUpdates=none`,
    {
      method: 'PATCH',
      body: JSON.stringify(payload)
    }
  );
  const updated = (await res.json()) as RawGoogleCalendarEvent;
  const mapped = mapRawEventToMatch(updated);
  if (!mapped) {
    throw new GoogleCalendarAuthError(
      'تعذر تحديث بيانات الحدث في تقويم Google.',
      'API_ERROR'
    );
  }
  return mapped;
}

export async function deleteGoogleCalendarEvent(eventId: string): Promise<void> {
  await calendarApiFetch(
    `https://www.googleapis.com/calendar/v3/calendars/primary/events/${encodeURIComponent(
      eventId
    )}?sendUpdates=none`,
    {
      method: 'DELETE'
    }
  );
}
