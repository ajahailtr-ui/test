import React, { useState } from 'react';
import { User as FirebaseUser } from 'firebase/auth';
import {
  AlertTriangle,
  CalendarCheck,
  CalendarPlus,
  CheckCircle2,
  ExternalLink,
  LogOut,
  RefreshCw,
  ShieldAlert,
  Trash2,
  X
} from 'lucide-react';
import { PendingCalendarMutation } from '../../../hooks/useGoogleCalendarSync';
import { GoogleCalendarEventMatch } from '../../../services/googleCalendarService';
import { EvaluationMeeting } from '../../../types';

interface GoogleCalendarSyncBarProps {
  meetings: EvaluationMeeting[];
  googleUser: FirebaseUser | null;
  isConnected: boolean;
  isConnecting: boolean;
  isSyncing: boolean;
  autoSyncEnabled: boolean;
  syncedEventsMap: Record<string, GoogleCalendarEventMatch>;
  outdatedMeetings: EvaluationMeeting[];
  calendarError: string;
  syncStatusBanner: string;
  pendingMutation: PendingCalendarMutation | null;
  onConnect: () => void;
  onDisconnect: () => void;
  onToggleAutoSync: (enabled: boolean) => void;
  onRefresh: () => void;
  onSyncAllNew: () => void;
  onRequestUpdateOutdated: () => void;
  onRequestDeleteMeeting: (meeting: EvaluationMeeting) => void;
  onConfirmMutation: () => void;
  onCancelMutation: () => void;
  onClearBanner: () => void;
  onClearError: () => void;
}

export const GoogleCalendarSyncBar: React.FC<GoogleCalendarSyncBarProps> = ({
  meetings,
  googleUser,
  isConnected,
  isConnecting,
  isSyncing,
  autoSyncEnabled,
  syncedEventsMap,
  outdatedMeetings,
  calendarError,
  syncStatusBanner,
  pendingMutation,
  onConnect,
  onDisconnect,
  onToggleAutoSync,
  onRefresh,
  onSyncAllNew,
  onRequestUpdateOutdated,
  onRequestDeleteMeeting,
  onConfirmMutation,
  onCancelMutation,
  onClearBanner,
  onClearError
}) => {
  const [showSyncedDrawer, setShowSyncedDrawer] = useState(false);

  const syncedCount = meetings.filter(m => Boolean(syncedEventsMap[m.id])).length;
  const unsyncedCount = Math.max(0, meetings.length - syncedCount);
  const syncedEntries = Object.values(syncedEventsMap);

  return (
    <div className="space-y-3" dir="rtl">
      {/* Main Google Calendar Sync Control Bar */}
      <div className="bg-white border border-[#DDD0C0] rounded-3xl p-4 sm:p-5 space-y-3">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-2 text-xs font-bold text-[#3A5A40]">
              <CalendarCheck className="w-4 h-4 shrink-0" />
              <span>المزامنة التلقائية مع تقويم Google الشخصي (Google Calendar)</span>
              <span aria-hidden="true">·</span>
              <span className={isConnected ? 'text-[#3A5A40]' : 'text-[#8A5832]'}>
                {isConnected
                  ? `متصل بالحساب: ${googleUser?.email || googleUser?.displayName || 'Google'}`
                  : 'غير مرتبط بحساب Google حالياً'}
              </span>
            </div>
            <p className="text-xs text-[#6B5344] leading-relaxed">
              عند ربط حسابك في Google، تُضاف اجتماعات فريق التقويم النشطة والقادمة تلقائياً إلى تقويم Google الشخصي الخاص بك مع تنبيهات الموعد.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            {!isConnected ? (
              <button
                type="button"
                onClick={onConnect}
                disabled={isConnecting}
                className="gsi-material-button inline-flex items-center gap-2.5 px-4 py-2 rounded-xl bg-white hover:bg-[#F8F9FA] border border-[#747775] text-[#1F1F1F] font-bold text-xs shadow-xs cursor-pointer disabled:opacity-60 transition-colors"
                dir="ltr"
              >
                <div className="gsi-material-button-state" />
                <div className="gsi-material-button-content-wrapper flex items-center gap-2.5">
                  <div className="gsi-material-button-icon w-4 h-4 shrink-0">
                    <svg
                      version="1.1"
                      xmlns="http://www.w3.org/2000/svg"
                      viewBox="0 0 48 48"
                      style={{ display: 'block' }}
                    >
                      <path
                        fill="#EA4335"
                        d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z"
                      />
                      <path
                        fill="#4285F4"
                        d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z"
                      />
                      <path
                        fill="#FBBC05"
                        d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z"
                      />
                      <path
                        fill="#34A853"
                        d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z"
                      />
                      <path fill="none" d="M0 0h48v48H0z" />
                    </svg>
                  </div>
                  <span className="gsi-material-button-contents">
                    {isConnecting ? 'جاري الربط...' : 'Sign in with Google · ربط التقويم'}
                  </span>
                </div>
              </button>
            ) : (
              <>
                <div className="px-3 py-2 rounded-xl bg-[#EBF3EC] border border-[#C5DEC9] text-[#3A5A40] font-bold text-xs tabular-nums">
                  متزامن: {syncedCount} / {meetings.length}
                </div>

                {unsyncedCount > 0 && (
                  <button
                    type="button"
                    disabled={isSyncing}
                    onClick={onSyncAllNew}
                    className="px-3.5 py-2 rounded-xl bg-[#3A5A40] hover:bg-[#2F4A34] disabled:opacity-60 text-white font-bold text-xs inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
                  >
                    <CalendarPlus className="w-3.5 h-3.5" />
                    <span>مزامنة الجديدة الآن ({unsyncedCount})</span>
                  </button>
                )}

                <button
                  type="button"
                  disabled={isSyncing}
                  onClick={onRefresh}
                  className="px-3 py-2 rounded-xl bg-[#FAF7F2] hover:bg-[#EFE6DC] border border-[#D8C7B5] text-[#3E2718] font-bold text-xs inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
                  title="فحص الأحداث الموجودة في تقويم Google"
                >
                  <RefreshCw className={`w-3.5 h-3.5 text-[#8A5832] ${isSyncing ? 'animate-spin' : ''}`} />
                  <span>تحديث التقويم</span>
                </button>

                <button
                  type="button"
                  onClick={() => setShowSyncedDrawer(prev => !prev)}
                  className="px-3 py-2 rounded-xl bg-white hover:bg-[#FAF7F2] border border-[#D8C7B5] text-[#3E2718] font-bold text-xs cursor-pointer whitespace-nowrap"
                >
                  {showSyncedDrawer
                    ? 'إخفاء أحداث تقويمي'
                    : `عرض أحداث تقويمي (${syncedEntries.length})`}
                </button>

                <button
                  type="button"
                  onClick={onDisconnect}
                  className="px-3 py-2 rounded-xl bg-[#FDF0EE] hover:bg-[#FADBD6] border border-[#F2C4BE] text-[#A24838] font-bold text-xs inline-flex items-center gap-1 cursor-pointer whitespace-nowrap"
                >
                  <LogOut className="w-3.5 h-3.5" />
                  <span>فصل الحساب</span>
                </button>
              </>
            )}
          </div>
        </div>

        {/* Auto-sync toggle + Outdated synced meetings notice */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pt-2.5 border-t border-[#EFE6DC] text-xs">
          <label className="inline-flex items-center gap-2 cursor-pointer font-bold text-[#2B180D]">
            <input
              type="checkbox"
              checked={autoSyncEnabled}
              onChange={e => onToggleAutoSync(e.target.checked)}
              className="rounded border-[#D8C7B5]"
            />
            <span>
              تفعيل المزامنة التلقائية (إضافة الاجتماعات الجديدة والمجدولة إلى تقويم Google تلقائياً عند الاتصال)
            </span>
          </label>

          {isConnected && outdatedMeetings.length > 0 && (
            <button
              type="button"
              onClick={onRequestUpdateOutdated}
              className="px-3 py-1.5 rounded-xl bg-[#FAF0E4] hover:bg-[#F2E0CE] border border-[#D4B596] text-[#8A5832] font-black text-[11px] inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
            >
              <AlertTriangle className="w-3.5 h-3.5" />
              <span>
                توجد {outdatedMeetings.length} اجتماعات معدّلة — مراجعة وتحديث في تقويم Google
              </span>
            </button>
          )}
        </div>

        {/* Status & Error Banners */}
        {syncStatusBanner && (
          <div className="p-3 rounded-2xl bg-[#EBF3EC] border border-[#C5DEC9] text-[#3A5A40] text-xs font-bold flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 shrink-0" />
              <span>{syncStatusBanner}</span>
            </div>
            <button
              type="button"
              onClick={onClearBanner}
              className="p-1 text-[#3A5A40] hover:text-[#2B180D] cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        )}

        {calendarError && (
          <div className="p-3 rounded-2xl bg-[#FDF0EE] border border-[#F2C4BE] text-[#A24838] text-xs font-bold flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <ShieldAlert className="w-4 h-4 shrink-0" />
              <span>{calendarError}</span>
            </div>
            <button
              type="button"
              onClick={onClearError}
              className="p-1 text-[#A24838] cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        )}

        {/* Synced Events Drawer */}
        {isConnected && showSyncedDrawer && (
          <div className="p-4 rounded-2xl bg-[#FAF7F2] border border-[#E0D5C7] space-y-2.5 text-xs">
            <div className="flex items-center justify-between border-b border-[#E6DACD] pb-2">
              <span className="font-black text-[#2B180D]">
                الاجتماعات الظاهرة حالياً في تقويم Google الشخصي ({syncedEntries.length})
              </span>
              <a
                href="https://calendar.google.com"
                target="_blank"
                rel="noopener noreferrer"
                className="text-[11px] font-bold text-[#3A5A40] hover:underline inline-flex items-center gap-1"
              >
                <span>فتح تقويم Google</span>
                <ExternalLink className="w-3 h-3" />
              </a>
            </div>

            {syncedEntries.length === 0 ? (
              <p className="text-[11px] text-[#7A6354] py-2">
                لا توجد أحداث مزامنة حالياً في تقويم Google الشخصي. اضغط على «مزامنة الجديدة الآن» لإضافتها.
              </p>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
                {syncedEntries.map(ev => {
                  const linkedMeeting = meetings.find(m => m.id === ev.meetingId);
                  return (
                    <div
                      key={ev.eventId}
                      className="p-3 rounded-xl bg-white border border-[#E0D5C7] flex items-center justify-between gap-2"
                    >
                      <div className="min-w-0">
                        <div className="font-bold text-[#2B180D] truncate">{ev.summary}</div>
                        <div className="text-[11px] text-[#7A6354] tabular-nums">
                          {ev.startDateTime.slice(0, 16).replace('T', ' · ')}
                        </div>
                      </div>
                      <div className="flex items-center gap-1.5 shrink-0">
                        <a
                          href={ev.htmlLink}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="px-2.5 py-1 rounded-lg bg-[#EBF3EC] text-[#3A5A40] border border-[#C5DEC9] font-bold text-[11px] inline-flex items-center gap-1"
                        >
                          <span>فتح</span>
                          <ExternalLink className="w-3 h-3" />
                        </a>
                        {linkedMeeting && (
                          <button
                            type="button"
                            onClick={() => onRequestDeleteMeeting(linkedMeeting)}
                            className="p-1.5 rounded-lg bg-[#FDF0EE] text-[#A24838] border border-[#F2C4BE] cursor-pointer"
                            title="إزالة الحدث من تقويم Google"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}
      </div>

      {/* Explicit Confirmation Modal for Updating or Deleting Google Calendar Events */}
      {pendingMutation && (
        <div className="fixed inset-0 z-50 bg-[#2B180D]/75 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white border border-[#DDD0C0] rounded-3xl max-w-md w-full p-6 space-y-4 text-xs shadow-2xl">
            <div className="flex items-center gap-2 font-black text-sm text-[#2B180D]">
              <AlertTriangle
                className={`w-5 h-5 shrink-0 ${
                  pendingMutation.type === 'delete' ? 'text-[#A24838]' : 'text-[#8A5832]'
                }`}
              />
              <span>
                {pendingMutation.type === 'delete'
                  ? 'تأكيد إزالة حدث من تقويم Google'
                  : 'تأكيد تحديث الأحداث في تقويم Google'}
              </span>
            </div>

            <p className="text-[#4B3425] leading-relaxed">
              {pendingMutation.type === 'delete'
                ? `هل تؤكد حذف الحدث التالي من تقويم Google الشخصي الخاص بك (${
                    googleUser?.email || 'حساب Google'
                  })؟ لن يتم حذف محضر الاجتماع من المنصة.`
                : `سيتم تعديل وتحديث بيانات ${pendingMutation.meetings.length} حدث/أحداث في تقويم Google الشخصي الخاص بك (${
                    googleUser?.email || 'حساب Google'
                  }) وفق المواعيد والتفاصيل الجديدة:`}
            </p>

            <ul className="space-y-1.5 max-h-44 overflow-y-auto bg-[#FAF7F2] p-3 rounded-2xl border border-[#E6DACD]">
              {pendingMutation.meetings.map(m => (
                <li key={m.id} className="font-bold text-[#2B180D] flex items-center justify-between gap-2">
                  <span className="truncate">{m.title}</span>
                  <span className="text-[11px] text-[#8A5832] tabular-nums shrink-0">
                    {m.date}
                  </span>
                </li>
              ))}
            </ul>

            <div className="flex items-center justify-end gap-2 pt-1">
              <button
                type="button"
                onClick={onCancelMutation}
                className="px-4 py-2 rounded-xl bg-[#EDE3D6] text-[#4B3425] font-bold text-xs cursor-pointer"
              >
                إلغاء
              </button>
              <button
                type="button"
                onClick={onConfirmMutation}
                className={`px-4 py-2 rounded-xl text-white font-bold text-xs cursor-pointer ${
                  pendingMutation.type === 'delete'
                    ? 'bg-[#A24838] hover:bg-[#8B3B2D]'
                    : 'bg-[#3A5A40] hover:bg-[#2F4A34]'
                }`}
              >
                {pendingMutation.type === 'delete'
                  ? 'نعم، إزالة من تقويم Google'
                  : 'تأكيد التحديث في تقويم Google'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
