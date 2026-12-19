import React, { useMemo, useRef, useState } from 'react';
import {
  Archive,
  ArchiveRestore,
  Award,
  Bell,
  BellRing,
  Calendar,
  CalendarCheck,
  CalendarPlus,
  Check,
  CheckCheck,
  CheckCircle2,
  Clock,
  Copy,
  Edit3,
  Eye,
  FileDown,
  FileSignature,
  FileText,
  ListChecks,
  Mail,
  MapPin,
  PenTool,
  Plus,
  Printer,
  RefreshCw,
  Save,
  Search,
  Send,
  ShieldAlert,
  ShieldCheck,
  Star,
  Trash2,
  UserPlus,
  Users,
  X
} from 'lucide-react';
import { useApp } from '../../../context/AppContext';
import { ACADEMIC_TERM } from '../../../data/initialData';
import {
  ArchivedMeetingRecord,
  DepartmentId,
  EvaluationMeeting,
  MeetingMember,
  MeetingNotification,
  MeetingSignature
} from '../../../types';
import {
  doesMeetingMatchDepartmentFilter,
  getMeetingDepartmentLabel
} from '../../../utils/meetingArchiving';
import {
  buildMailtoHref,
  buildMeetingNotificationPayload,
  detectMeetingScheduleDiff,
  isUserTargetedByNotification,
  resolveMeetingRecipients
} from '../../../utils/meetingNotifications';
import { useGoogleCalendarSync } from '../../../hooks/useGoogleCalendarSync';
import { computeMeetingCalendarSignature } from '../../../services/googleCalendarService';
import { EvaluationMeetingsArchivePanel } from './EvaluationMeetingsArchivePanel';
import { GoogleCalendarSyncBar } from './GoogleCalendarSyncBar';
import {
  DecisionComplianceModal,
  canUserEvaluateDecisionCompliance
} from './DecisionComplianceModal';
import { MeetingESignatureModal } from './MeetingESignatureModal';
import {
  MeetingsSummaryRecharts,
  SingleMeetingChart
} from './EvaluationModelCharts';
import { downloadElementAsPdf, triggerCourseReportPrint } from '../../../utils/pdfExport';

const emptyMeetingDraft = (creatorName: string): Omit<EvaluationMeeting, 'id' | 'createdAt'> => ({
  title: '',
  meetingType: 'دوري',
  committeeName: 'فريق التقويم ولجنة القياس والاختبارات',
  departmentId: 'all',
  term: ACADEMIC_TERM,
  date: new Date().toISOString().slice(0, 10),
  hijriDate: '1448هـ',
  time: '10:00 صباحاً',
  location: 'قاعة الاجتماعات — معهد أجا العالي للتدريب',
  status: 'مجدول',
  referenceCode: '5.3.1 & 5.3.2',
  teamMembers: [
    {
      id: `mm-${Date.now()}-1`,
      name: creatorName || 'إدارة المعهد',
      role: 'رئيس لجنة التقويم',
      department: 'الإدارة الأكاديمية',
      attended: true
    }
  ],
  objectives: ['مراجعة أدوات التقويم ومطابقتها لنواتج التعلم المعتمدة.'],
  conditions: ['الالتزام بنموذج تحكيم الأسئلة الستة وسرية نماذج الاختبارات.'],
  minutesSummary: '',
  decisions: ['اعتماد التوصيات التنفيذية وتحديد مسؤول المتابعة.'],
  mechanisms: ['متابعة التنفيذ عبر لوحة عمليات التقويم وتوثيق الشواهد.'],
  signatures: [
    {
      id: `sig-${Date.now()}-1`,
      name: creatorName || 'رئيس اللجنة',
      title: 'رئيس فريق التقويم',
      signed: false
    }
  ],
  createdBy: creatorName || 'الإدارة'
});

export const EvaluationMeetingsTab: React.FC = () => {
  const {
    evaluationMeetings,
    archivedMeetings,
    lastAutoArchiveInfo,
    departments,
    meetingNotifications,
    users,
    currentUser,
    addEvaluationMeeting,
    updateEvaluationMeeting,
    deleteEvaluationMeeting,
    archiveMeetings,
    restoreArchivedMeeting,
    addMeetingNotification,
    markMeetingNotificationRead,
    markAllMeetingNotificationsRead,
    deleteMeetingNotification
  } = useApp();

  const [activeView, setActiveView] = useState<'active' | 'archive'>('active');
  const calendarSync = useGoogleCalendarSync(evaluationMeetings, currentUser.id);
  const [searchQuery, setSearchQuery] = useState('');
  const [typeFilter, setTypeFilter] = useState<'all' | 'دوري' | 'تحكيم ومراجعة' | 'طارئ'>('all');
  const [statusFilter, setStatusFilter] = useState<'all' | 'مجدول' | 'منعقد' | 'معتمد'>('all');
  const [deptFilter, setDeptFilter] = useState<DepartmentId | 'all' | 'general'>('all');

  const [viewingMeeting, setViewingMeeting] = useState<
    EvaluationMeeting | ArchivedMeetingRecord | null
  >(null);
  const [evaluatingMeeting, setEvaluatingMeeting] = useState<
    EvaluationMeeting | ArchivedMeetingRecord | null
  >(null);
  const [signingTarget, setSigningTarget] = useState<{
    meeting: EvaluationMeeting | ArchivedMeetingRecord;
    signatureId?: string;
  } | null>(null);
  const [editingMeetingId, setEditingMeetingId] = useState<string | null>(null);
  const [isEditorOpen, setIsEditorOpen] = useState(false);
  const [draft, setDraft] = useState<Omit<EvaluationMeeting, 'id' | 'createdAt'>>(() =>
    emptyMeetingDraft(currentUser.name)
  );
  const [saveBanner, setSaveBanner] = useState('');
  const [archiveFeedbackBanner, setArchiveFeedbackBanner] = useState('');
  const [complianceFeedbackBanner, setComplianceFeedbackBanner] = useState('');
  const [signatureFeedbackBanner, setSignatureFeedbackBanner] = useState('');
  const [dismissedAutoArchiveStamp, setDismissedAutoArchiveStamp] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [isExportingPdf, setIsExportingPdf] = useState(false);

  const meetingsListPdfRef = useRef<HTMLDivElement>(null);
  const meetingSheetRef = useRef<HTMLDivElement>(null);

  // Instant Notification & Email States
  const [notifyInAppOnSave, setNotifyInAppOnSave] = useState(true);
  const [notifyEmailOnSave, setNotifyEmailOnSave] = useState(true);
  const [isNotificationsOpen, setIsNotificationsOpen] = useState(false);
  const [notifFilter, setNotifFilter] = useState<'all' | 'unread' | 'created' | 'rescheduled'>('all');
  const [recentNotification, setRecentNotification] = useState<MeetingNotification | null>(null);
  const [copiedNotifId, setCopiedNotifId] = useState<string | null>(null);
  const [emailModalNotif, setEmailModalNotif] = useState<MeetingNotification | null>(null);

  // Inputs for adding dynamic items inside the modal
  const [newMemberName, setNewMemberName] = useState('');
  const [newMemberEmail, setNewMemberEmail] = useState('');
  const [newMemberRole, setNewMemberRole] = useState('');
  const [newMemberDept, setNewMemberDept] = useState('');
  const [newObjective, setNewObjective] = useState('');
  const [newCondition, setNewCondition] = useState('');
  const [newDecision, setNewDecision] = useState('');
  const [newMechanism, setNewMechanism] = useState('');
  const [newSigName, setNewSigName] = useState('');
  const [newSigTitle, setNewSigTitle] = useState('');

  const staffUsers = useMemo(
    () => users.filter(u => u.role === 'admin' || u.role === 'trainer'),
    [users]
  );

  const userNotifications = useMemo(
    () => meetingNotifications.filter(n => isUserTargetedByNotification(n, currentUser)),
    [meetingNotifications, currentUser]
  );

  const unreadNotifications = useMemo(
    () => userNotifications.filter(n => !n.readByUserIds.includes(currentUser.id)),
    [userNotifications, currentUser.id]
  );

  const filteredNotifications = useMemo(() => {
    return userNotifications.filter(n => {
      if (notifFilter === 'unread') return !n.readByUserIds.includes(currentUser.id);
      if (notifFilter === 'created') return n.eventType === 'created';
      if (notifFilter === 'rescheduled') return n.eventType === 'rescheduled';
      return true;
    });
  }, [userNotifications, notifFilter, currentUser.id]);

  const filteredMeetings = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return evaluationMeetings.filter(m => {
      const matchesType = typeFilter === 'all' || m.meetingType === typeFilter;
      const matchesStatus = statusFilter === 'all' || m.status === statusFilter;
      const matchesDept = doesMeetingMatchDepartmentFilter(m, deptFilter);
      const matchesQuery =
        !q ||
        m.title.toLowerCase().includes(q) ||
        m.committeeName.toLowerCase().includes(q) ||
        m.minutesSummary.toLowerCase().includes(q) ||
        m.teamMembers.some(tm => tm.name.toLowerCase().includes(q)) ||
        (m.decisions || []).some(d => d.toLowerCase().includes(q));
      return matchesType && matchesStatus && matchesDept && matchesQuery;
    });
  }, [evaluationMeetings, searchQuery, typeFilter, statusFilter, deptFilter]);

  const approvedCount = evaluationMeetings.filter(m => m.status === 'معتمد').length;
  const scheduledCount = evaluationMeetings.filter(m => m.status === 'مجدول').length;
  const signedTotal = evaluationMeetings.reduce(
    (sum, m) => sum + m.signatures.filter(s => s.signed).length,
    0
  );

  const complianceSummary = useMemo(() => {
    const combined = [...evaluationMeetings, ...archivedMeetings];
    const evaluated = combined.filter(m => Boolean(m.decisionComplianceEval));
    const avgScore =
      evaluated.length > 0
        ? Math.round(
            evaluated.reduce((sum, m) => sum + (m.decisionComplianceEval?.overallScore || 0), 0) /
              evaluated.length
          )
        : 0;
    const avgStars =
      evaluated.length > 0
        ? Number(
            (
              evaluated.reduce((sum, m) => sum + (m.decisionComplianceEval?.averageStars || 0), 0) /
              evaluated.length
            ).toFixed(1)
          )
        : 0;
    const nextUnevaluated = combined.find(m => !m.decisionComplianceEval) || combined[0] || null;
    const canEvaluateAny =
      currentUser.role === 'admin' ||
      combined.some(m => canUserEvaluateDecisionCompliance(currentUser, m));
    return {
      totalMeetings: combined.length,
      evaluatedCount: evaluated.length,
      avgScore,
      avgStars,
      nextUnevaluated,
      canEvaluateAny
    };
  }, [evaluationMeetings, archivedMeetings, currentUser]);

  const openCreateModal = () => {
    setEditingMeetingId(null);
    const fresh = emptyMeetingDraft(currentUser.name);
    const { resolvedMembers } = resolveMeetingRecipients(fresh.teamMembers, users);
    setDraft({ ...fresh, teamMembers: resolvedMembers });
    setNotifyInAppOnSave(true);
    setNotifyEmailOnSave(true);
    setSaveBanner('');
    setIsEditorOpen(true);
  };

  const openEditModal = (meeting: EvaluationMeeting) => {
    setEditingMeetingId(meeting.id);
    const { resolvedMembers } = resolveMeetingRecipients(meeting.teamMembers || [], users);
    setDraft({
      title: meeting.title,
      meetingType: meeting.meetingType,
      committeeName: meeting.committeeName,
      departmentId: meeting.departmentId || 'all',
      term: meeting.term || ACADEMIC_TERM,
      date: meeting.date,
      hijriDate: meeting.hijriDate || '',
      time: meeting.time,
      location: meeting.location,
      status: meeting.status,
      referenceCode: meeting.referenceCode || '5.3.1 & 5.3.2',
      teamMembers: resolvedMembers,
      objectives: [...(meeting.objectives || [])],
      conditions: [...(meeting.conditions || [])],
      minutesSummary: meeting.minutesSummary || '',
      decisions: [...(meeting.decisions || [])],
      mechanisms: [...(meeting.mechanisms || [])],
      signatures: [...(meeting.signatures || [])],
      createdBy: meeting.createdBy || currentUser.name
    });
    setNotifyInAppOnSave(true);
    setNotifyEmailOnSave(true);
    setSaveBanner('');
    setIsEditorOpen(true);
  };

  const handleAddStaffMemberQuick = (userId: string) => {
    const picked = staffUsers.find(u => u.id === userId);
    if (!picked) return;
    if (draft.teamMembers.some(m => m.userId === picked.id || m.name === picked.name)) return;
    const member: MeetingMember = {
      id: `mm-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
      userId: picked.id,
      name: picked.name,
      email: picked.email,
      role: picked.role === 'admin' ? 'إدارة المعهد' : 'مدرب عضو لجنة',
      department: picked.specialization || picked.departmentId || 'قسم تخصصي',
      attended: true
    };
    const sig: MeetingSignature = {
      id: `sig-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
      userId: picked.id,
      name: picked.name,
      title: member.role,
      signed: false
    };
    setDraft(prev => ({
      ...prev,
      teamMembers: [...prev.teamMembers, member],
      signatures: prev.signatures.some(s => s.name === picked.name)
        ? prev.signatures
        : [...prev.signatures, sig]
    }));
  };

  const editingOriginalMeeting = editingMeetingId
    ? evaluationMeetings.find(m => m.id === editingMeetingId) || null
    : null;

  const editingDiffPreview = editingOriginalMeeting
    ? detectMeetingScheduleDiff(editingOriginalMeeting, draft)
    : null;

  const draftRecipientResolution = useMemo(
    () => resolveMeetingRecipients(draft.teamMembers, users),
    [draft.teamMembers, users]
  );

  const handleCopyNotificationEmail = async (notif: MeetingNotification) => {
    const content = [
      `إلى: ${notif.recipientEmails.join(', ') || 'أعضاء فريق التقويم'}`,
      `الموضوع: ${notif.emailSubject}`,
      ``,
      notif.emailBody
    ].join('\n');
    try {
      await navigator.clipboard.writeText(content);
      setCopiedNotifId(notif.id);
      setTimeout(() => setCopiedNotifId(prev => (prev === notif.id ? null : prev)), 2500);
    } catch {
      // Fallback ignored if clipboard blocked
    }
  };

  const handleSendManualReminder = (meeting: EvaluationMeeting) => {
    const payload = buildMeetingNotificationPayload({
      meeting,
      eventType: 'reminder',
      channels: { inApp: true, emailPrepared: true },
      users,
      createdBy: currentUser.name
    });
    const createdNotif = addMeetingNotification(payload);
    setRecentNotification(createdNotif);
    setEmailModalNotif(createdNotif);
  };

  const handleSaveMeeting = (e: React.FormEvent) => {
    e.preventDefault();
    if (!draft.title.trim() || !draft.committeeName.trim() || !draft.date) return;

    const { resolvedMembers } = resolveMeetingRecipients(draft.teamMembers, users);
    const normalizedDraft: Omit<EvaluationMeeting, 'id' | 'createdAt'> = {
      ...draft,
      teamMembers: resolvedMembers,
      skipAutoArchive: false
    };

    if (editingMeetingId) {
      const original = evaluationMeetings.find(m => m.id === editingMeetingId);
      updateEvaluationMeeting(editingMeetingId, normalizedDraft);
      if (viewingMeeting?.id === editingMeetingId) {
        setViewingMeeting({
          ...viewingMeeting,
          ...normalizedDraft
        });
      }

      if (notifyInAppOnSave || notifyEmailOnSave) {
        const diff = original
          ? detectMeetingScheduleDiff(original, normalizedDraft)
          : {
              scheduleChanged: true,
              anyImportantChanged: true,
              eventType: 'updated' as const,
              changeDetails: 'تم تعديل تفاصيل الاجتماع الدوري.'
            };

        const notifPayload = buildMeetingNotificationPayload({
          meeting: { ...normalizedDraft, id: editingMeetingId },
          eventType: diff.eventType,
          changeDetails: diff.changeDetails,
          channels: { inApp: notifyInAppOnSave, emailPrepared: notifyEmailOnSave },
          users,
          createdBy: currentUser.name
        });
        const createdNotif = addMeetingNotification(notifPayload);
        setRecentNotification(createdNotif);
        if (notifyEmailOnSave) {
          setEmailModalNotif(createdNotif);
        }
      }

      setSaveBanner('تم تحديث الاجتماع وإرسال التنبيهات الفورية لأعضاء الفريق بنجاح.');
    } else {
      const created = addEvaluationMeeting(normalizedDraft);
      setViewingMeeting(created);

      if (notifyInAppOnSave || notifyEmailOnSave) {
        const notifPayload = buildMeetingNotificationPayload({
          meeting: created,
          eventType: 'created',
          channels: { inApp: notifyInAppOnSave, emailPrepared: notifyEmailOnSave },
          users,
          createdBy: currentUser.name
        });
        const createdNotif = addMeetingNotification(notifPayload);
        setRecentNotification(createdNotif);
        if (notifyEmailOnSave) {
          setEmailModalNotif(createdNotif);
        }
      }

      setSaveBanner('تم إنشاء الاجتماع وإرسال التنبيه الفوري لأعضاء الفريق بنجاح.');
    }

    setTimeout(() => {
      setIsEditorOpen(false);
      setSaveBanner('');
    }, 650);
  };

  const handleManualArchiveMeeting = (meeting: EvaluationMeeting) => {
    const archived = archiveMeetings(
      [{ meeting, reason: 'أرشفة يدوية لاجتماع وقرارات منتهية' }],
      'manual',
      currentUser.name
    );
    if (archived.length > 0) {
      if (viewingMeeting?.id === meeting.id) {
        setViewingMeeting(archived[0]);
      }
      setArchiveFeedbackBanner(
        `تم نقل الاجتماع «${meeting.title}» وكافة قراراته (${meeting.decisions.length}) إلى سجل الأرشيف المنفصل.`
      );
      setTimeout(() => setArchiveFeedbackBanner(''), 5000);
    }
  };

  const handlePrintMeetingMinutes = () => {
    triggerCourseReportPrint();
  };

  const handleDownloadMeetingsPdf = async () => {
    if (!meetingsListPdfRef.current || isExportingPdf) return;
    setIsExportingPdf(true);
    try {
      await new Promise(resolve => setTimeout(resolve, 140));
      await downloadElementAsPdf({
        element: meetingsListPdfRef.current,
        fileName: `سجل_اجتماعات_التقويم_${new Date().toISOString().slice(0, 10)}`
      });
    } finally {
      setIsExportingPdf(false);
    }
  };

  const handleDownloadSingleMeetingPdf = async () => {
    if (!viewingMeeting || !meetingSheetRef.current || isExportingPdf) return;
    setIsExportingPdf(true);
    try {
      await new Promise(resolve => setTimeout(resolve, 140));
      await downloadElementAsPdf({
        element: meetingSheetRef.current,
        fileName: `محضر_اجتماع_${viewingMeeting.title}_${viewingMeeting.date}`
      });
    } finally {
      setIsExportingPdf(false);
    }
  };

  return (
    <div className="space-y-6" dir="rtl">
      {/* Summary Header Strip */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 bg-white border border-[#DDD0C0] rounded-3xl p-5">
        <div className="space-y-1">
          <div className="flex items-center gap-2 text-xs font-bold text-[#8A5832]">
            <Users className="w-4 h-4 shrink-0" />
            <span>اللقاءات والاجتماعات الدورية لفريق التقويم</span>
            <span aria-hidden="true">·</span>
            <span className="font-mono text-[#6B5344]">المعيار 5.3.1 / 5.3.2</span>
          </div>
          <h3 className="text-lg font-black text-[#2B180D]">
            جدول الاجتماعات الدورية وسجل المحاضر والقرارات والتوقيعات
          </h3>
          <p className="text-xs text-[#6B5344]">
            إدارة اجتماعات لجنة القياس والتقويم، وتوثيق الفريق والأهداف والشروط والمحضر والقرارات والآليات والتوقيعات إلكترونياً.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3 shrink-0">
          <div className="flex items-center gap-4 px-4 py-2 rounded-2xl bg-[#FAF7F2] border border-[#E0D5C7] text-xs">
            <div>
              <span className="text-[#7A6354] ml-1">النشطة:</span>
              <strong className="font-black text-[#2B180D] tabular-nums">{evaluationMeetings.length}</strong>
            </div>
            <span className="text-[#D8C7B5]">·</span>
            <div>
              <span className="text-[#7A6354] ml-1">مؤرشف:</span>
              <strong className="font-black text-[#3A5A40] tabular-nums">{archivedMeetings.length}</strong>
            </div>
            <span className="text-[#D8C7B5]">·</span>
            <div>
              <span className="text-[#7A6354] ml-1">معتمد نشط:</span>
              <strong className="font-black text-[#3A5A40] tabular-nums">{approvedCount}</strong>
            </div>
            <span className="text-[#D8C7B5]">·</span>
            <div>
              <span className="text-[#7A6354] ml-1">مجدول:</span>
              <strong className="font-black text-[#8A5832] tabular-nums">{scheduledCount}</strong>
            </div>
            <span className="text-[#D8C7B5]">·</span>
            <div>
              <span className="text-[#7A6354] ml-1">التوقيعات:</span>
              <strong className="font-black text-[#2B180D] tabular-nums">{signedTotal}</strong>
            </div>
          </div>

          <button
            type="button"
            onClick={() => setIsNotificationsOpen(prev => !prev)}
            className={`px-3.5 py-2.5 rounded-xl border font-bold text-xs flex items-center gap-2 cursor-pointer whitespace-nowrap shrink-0 transition-colors ${
              isNotificationsOpen || unreadNotifications.length > 0
                ? 'bg-[#FAF0E4] border-[#8A5832] text-[#3E2718]'
                : 'bg-white border-[#D8C7B5] hover:border-[#8A5832] text-[#4B3425]'
            }`}
          >
            <Bell className="w-4 h-4 text-[#8A5832]" />
            <span>التنبيهات والإشعارات</span>
            <span className="tabular-nums font-black text-[#8A5832]">
              ({unreadNotifications.length > 0 ? `${unreadNotifications.length} جديد` : userNotifications.length})
            </span>
          </button>

          {activeView === 'active' && (
            <button
              type="button"
              onClick={handleDownloadMeetingsPdf}
              disabled={isExportingPdf}
              className="px-3.5 py-2.5 rounded-xl bg-[#EBF3EC] hover:bg-[#DCEBDD] border border-[#C5DEC9] text-[#2C4A32] font-bold text-xs flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0 transition-colors disabled:opacity-50"
            >
              <FileDown className="w-4 h-4 text-[#3A5A40]" />
              <span>{isExportingPdf ? 'جارٍ التصدير...' : 'تصدير PDF'}</span>
            </button>
          )}

          <button
            type="button"
            onClick={openCreateModal}
            className="px-4 py-2.5 rounded-xl bg-[#3E2718] hover:bg-[#2B1B10] text-[#FAF7F2] font-bold text-xs flex items-center gap-2 cursor-pointer whitespace-nowrap shrink-0 transition-colors"
          >
            <Plus className="w-4 h-4 text-[#E2B77D]" />
            <span>إنشاء اجتماع جديد وحفظه</span>
          </button>
        </div>
      </div>

      {/* Active Meetings vs Separate Archive View Switcher */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-[#FAF7F2] border border-[#DDD0C0] rounded-2xl p-2.5">
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => setActiveView('active')}
            className={`px-4 py-2 rounded-xl text-xs font-black inline-flex items-center gap-2 cursor-pointer whitespace-nowrap transition-colors ${
              activeView === 'active'
                ? 'bg-[#3E2718] text-[#FAF7F2] shadow-xs'
                : 'text-[#4B3425] hover:bg-white'
            }`}
          >
            <Calendar className={`w-4 h-4 ${activeView === 'active' ? 'text-[#E2B77D]' : 'text-[#8A5832]'}`} />
            <span>جدول الاجتماعات النشطة والقادمة ({evaluationMeetings.length})</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveView('archive')}
            className={`px-4 py-2 rounded-xl text-xs font-black inline-flex items-center gap-2 cursor-pointer whitespace-nowrap transition-colors ${
              activeView === 'archive'
                ? 'bg-[#3E2718] text-[#FAF7F2] shadow-xs'
                : 'text-[#4B3425] hover:bg-white'
            }`}
          >
            <Archive className={`w-4 h-4 ${activeView === 'archive' ? 'text-[#E2B77D]' : 'text-[#3A5A40]'}`} />
            <span>سجل أرشيف الاجتماعات والقرارات المنتهية ({archivedMeetings.length})</span>
          </button>
        </div>

        <div className="text-[11px] text-[#6B5344] px-2">
          تتم الأرشفة التلقائية فور انتهاء موعد الاجتماع واعتماده مع حفظ كافة قراراته في السجل المنفصل.
        </div>
      </div>

      {/* Evaluation Chair Decision Compliance Performance Strip */}
      <div className="bg-white border border-[#DDD0C0] rounded-2xl p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-3 text-xs">
        <div className="flex items-start sm:items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-[#FAF0E4] border border-[#E0CEBA] text-[#8A5832] flex items-center justify-center shrink-0">
            <Award className="w-5 h-5" />
          </div>
          <div className="space-y-0.5">
            <div className="flex flex-wrap items-center gap-2">
              <span className="font-black text-sm text-[#2B180D]">
                مؤشر تقييم الالتزام بقرارات الاجتماعات
              </span>
              <span
                className={`px-2 py-0.5 rounded text-[10px] font-bold border ${
                  complianceSummary.canEvaluateAny
                    ? 'bg-[#EBF3EC] text-[#3A5A40] border-[#C5DEC9]'
                    : 'bg-[#FAF7F2] text-[#6B5344] border-[#DDD0C0]'
                }`}
              >
                {complianceSummary.canEvaluateAny
                  ? 'صلاحية رئيس فريق التقويم مفعّلة'
                  : 'اعتماد رئيس فريق التقويم'}
              </span>
            </div>
            <p className="text-[11px] text-[#6B5344]">
              يقوم رئيس فريق التقويم بتقييم جودة الالتزام وتنفيذ القرارات المتخذة في كل اجتماع، وتُعرض المتوسطات مباشرة في لوحة البيانات (Dashboard).
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-3 shrink-0">
          <div className="flex items-center gap-4 px-3.5 py-2 rounded-xl bg-[#FAF7F2] border border-[#E0D5C7] tabular-nums">
            <div>
              <span className="text-[#7A6354] ml-1">متوسط الأداء:</span>
              <strong
                className={`font-black ${
                  complianceSummary.evaluatedCount === 0
                    ? 'text-[#6B5344]'
                    : complianceSummary.avgScore >= 85
                    ? 'text-[#3A5A40]'
                    : 'text-[#8A5832]'
                }`}
              >
                {complianceSummary.evaluatedCount > 0 ? `${complianceSummary.avgScore}%` : '—'}
              </strong>
            </div>
            <span className="text-[#D8C7B5]">·</span>
            <div className="inline-flex items-center gap-1">
              <Star className="w-3.5 h-3.5 fill-[#C89D66] text-[#8A5832]" />
              <strong className="font-black text-[#2B180D]">
                {complianceSummary.evaluatedCount > 0 ? `${complianceSummary.avgStars} / 5` : '—'}
              </strong>
            </div>
            <span className="text-[#D8C7B5]">·</span>
            <div>
              <span className="text-[#7A6354] ml-1">اجتماعات مقيّمة:</span>
              <strong className="font-black text-[#2B180D]">
                {complianceSummary.evaluatedCount} / {complianceSummary.totalMeetings}
              </strong>
            </div>
          </div>

          {complianceSummary.nextUnevaluated && (
            <button
              type="button"
              onClick={() => setEvaluatingMeeting(complianceSummary.nextUnevaluated)}
              className="px-3.5 py-2 rounded-xl bg-[#3E2718] hover:bg-[#2B1B10] text-[#FAF7F2] font-bold text-xs inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
            >
              <Award className="w-3.5 h-3.5 text-[#E2B77D]" />
              <span>
                {complianceSummary.nextUnevaluated.decisionComplianceEval
                  ? 'مراجعة تقييم الالتزام'
                  : 'تقييم التزام الاجتماع'}
              </span>
            </button>
          )}
        </div>
      </div>

      {complianceFeedbackBanner && (
        <div className="p-3.5 rounded-2xl bg-[#EBF3EC] border border-[#C5DEC9] text-[#3A5A40] text-xs font-bold flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Award className="w-4 h-4 shrink-0" />
            <span>{complianceFeedbackBanner}</span>
          </div>
          <button
            type="button"
            onClick={() => setComplianceFeedbackBanner('')}
            className="text-[#3A5A40] cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {signatureFeedbackBanner && (
        <div className="p-3.5 rounded-2xl bg-[#EBF3EC] border border-[#C5DEC9] text-[#3A5A40] text-xs font-bold flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <ShieldCheck className="w-4 h-4 shrink-0" />
            <span>{signatureFeedbackBanner}</span>
          </div>
          <button
            type="button"
            onClick={() => setSignatureFeedbackBanner('')}
            className="text-[#3A5A40] cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Auto-archive & manual archive feedback banners */}
      {archiveFeedbackBanner && (
        <div className="p-3.5 rounded-2xl bg-[#EBF3EC] border border-[#C5DEC9] text-[#3A5A40] text-xs font-bold flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Archive className="w-4 h-4 shrink-0" />
            <span>{archiveFeedbackBanner}</span>
          </div>
          {activeView !== 'archive' && (
            <button
              type="button"
              onClick={() => setActiveView('archive')}
              className="px-3 py-1.5 rounded-xl bg-white border border-[#C5DEC9] text-[#3A5A40] font-black text-[11px] cursor-pointer whitespace-nowrap shrink-0"
            >
              عرض سجل الأرشيف
            </button>
          )}
        </div>
      )}

      {lastAutoArchiveInfo &&
        lastAutoArchiveInfo.timestamp !== dismissedAutoArchiveStamp &&
        lastAutoArchiveInfo.count > 0 && (
          <div className="p-3.5 rounded-2xl bg-[#FAF0E4] border border-[#E0CEBA] text-[#3E2718] text-xs flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Archive className="w-4 h-4 text-[#8A5832] shrink-0" />
              <span>
                <strong>نظام الأرشفة التلقائي:</strong> تم نقل{' '}
                <strong className="tabular-nums">{lastAutoArchiveInfo.count}</strong> اجتماع منتهٍ
                وقراراته إلى سجل الأرشيف المنفصل ({lastAutoArchiveInfo.titles.slice(0, 2).join('، ')}
                {lastAutoArchiveInfo.titles.length > 2 ? ' ...' : ''}).
              </span>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              {activeView !== 'archive' && (
                <button
                  type="button"
                  onClick={() => setActiveView('archive')}
                  className="px-3 py-1.5 rounded-xl bg-[#3E2718] text-[#FAF7F2] font-bold text-[11px] cursor-pointer whitespace-nowrap"
                >
                  فتح الأرشيف ({archivedMeetings.length})
                </button>
              )}
              <button
                type="button"
                onClick={() => setDismissedAutoArchiveStamp(lastAutoArchiveInfo.timestamp)}
                className="p-1 text-[#7A6354] hover:text-[#2B180D] cursor-pointer"
                title="إخفاء التنبيه"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>
        )}

      {/* Live Instant Alert Banner (newest unread or just-dispatched alert) */}
      {(recentNotification || unreadNotifications[0]) && (() => {
        const activeAlert = recentNotification || unreadNotifications[0];
        const linkedMeeting = evaluationMeetings.find(m => m.id === activeAlert.meetingId);
        const eventHeading =
          activeAlert.eventType === 'created'
            ? 'تنبيه فوري: تحديد موعد اجتماع جديد'
            : activeAlert.eventType === 'rescheduled'
            ? 'تنبيه عاجل: تعديل موعد اجتماع قائم'
            : activeAlert.eventType === 'reminder'
            ? 'تذكير فوري بموعد اجتماع'
            : 'تنبيه: تحديث بيانات اجتماع';
        const mailHref = buildMailtoHref(
          activeAlert.recipientEmails,
          activeAlert.emailSubject,
          activeAlert.emailBody
        );

        return (
          <div className="bg-[#FAF0E4] border border-[#D4B596] rounded-3xl p-4 sm:p-5 space-y-3">
            <div className="flex flex-col lg:flex-row lg:items-start justify-between gap-3">
              <div className="space-y-1">
                <div className="flex flex-wrap items-center gap-2 text-xs font-black text-[#8A5832]">
                  <BellRing className="w-4 h-4 shrink-0" />
                  <span>{eventHeading}</span>
                  <span aria-hidden="true">·</span>
                  <span className="text-[#4B3425] tabular-nums">{activeAlert.meetingDate}</span>
                  <span aria-hidden="true">·</span>
                  <span className="text-[#4B3425]">{activeAlert.meetingTime}</span>
                </div>
                <h4 className="font-black text-sm text-[#2B180D]">{activeAlert.meetingTitle}</h4>
                <p className="text-xs text-[#4B3425] leading-relaxed">{activeAlert.summary}</p>
                {activeAlert.changeDetails && (
                  <div className="text-[11px] font-bold text-[#8A5832] bg-white/80 px-3 py-1.5 rounded-xl border border-[#E0CEBA]">
                    تفاصيل التعديل: {activeAlert.changeDetails}
                  </div>
                )}
                <div className="text-[11px] text-[#6B5344] tabular-nums">
                  المُنبَّهون: {activeAlert.recipientNames.length} عضو · البريد الإلكتروني:{' '}
                  {activeAlert.recipientEmails.length} عنوان
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2 shrink-0">
                {activeAlert.recipientEmails.length > 0 && (
                  <a
                    href={mailHref}
                    className="px-3.5 py-2 rounded-xl bg-[#3E2718] hover:bg-[#2B1B10] text-[#FAF7F2] font-bold text-xs inline-flex items-center gap-1.5 whitespace-nowrap"
                  >
                    <Mail className="w-3.5 h-3.5 text-[#E2B77D]" />
                    <span>إرسال عبر البريد</span>
                  </a>
                )}
                <button
                  type="button"
                  onClick={() => handleCopyNotificationEmail(activeAlert)}
                  className="px-3 py-2 rounded-xl bg-white hover:bg-[#FAF7F2] border border-[#D8C7B5] text-[#3E2718] font-bold text-xs inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
                >
                  {copiedNotifId === activeAlert.id ? (
                    <>
                      <Check className="w-3.5 h-3.5 text-[#3A5A40]" />
                      <span>تم النسخ</span>
                    </>
                  ) : (
                    <>
                      <Copy className="w-3.5 h-3.5 text-[#8A5832]" />
                      <span>نسخ رسالة البريد</span>
                    </>
                  )}
                </button>
                {linkedMeeting && (
                  <button
                    type="button"
                    onClick={() => setViewingMeeting(linkedMeeting)}
                    className="px-3 py-2 rounded-xl bg-white hover:bg-[#FAF7F2] border border-[#D8C7B5] text-[#3E2718] font-bold text-xs inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
                  >
                    <Eye className="w-3.5 h-3.5 text-[#8A5832]" />
                    <span>عرض الاجتماع</span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => {
                    markMeetingNotificationRead(activeAlert.id, currentUser.id);
                    if (recentNotification?.id === activeAlert.id) {
                      setRecentNotification(null);
                    }
                  }}
                  className="px-3 py-2 rounded-xl bg-[#EBF3EC] hover:bg-[#D9EBDC] border border-[#C5DEC9] text-[#3A5A40] font-bold text-xs inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
                >
                  <CheckCheck className="w-3.5 h-3.5" />
                  <span>تم الاطلاع</span>
                </button>
              </div>
            </div>
          </div>
        );
      })()}

      {/* Expandable Notification Center Panel */}
      {isNotificationsOpen && (
        <div className="bg-white border border-[#DDD0C0] rounded-3xl p-5 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-[#EFE6DC] pb-3">
            <div>
              <h4 className="font-black text-sm text-[#2B180D] flex items-center gap-2">
                <Bell className="w-4 h-4 text-[#8A5832]" />
                <span>سجل الإشعارات الفورية ورسائل البريد لأعضاء الفريق</span>
              </h4>
              <p className="text-[11px] text-[#6B5344]">
                تُرسل التنبيهات تلقائياً عند إنشاء اجتماع جديد أو تعديل موعد اجتماع حالي، وتُحفظ في قاعدة البيانات.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <div className="flex items-center gap-1 p-1 bg-[#FAF7F2] border border-[#E0D5C7] rounded-xl text-[11px]">
                {[
                  { key: 'all' as const, label: 'الكل' },
                  { key: 'unread' as const, label: `غير مقروء (${unreadNotifications.length})` },
                  { key: 'created' as const, label: 'مواعيد جديدة' },
                  { key: 'rescheduled' as const, label: 'تعديل مواعيد' }
                ].map(tab => (
                  <button
                    key={tab.key}
                    type="button"
                    onClick={() => setNotifFilter(tab.key)}
                    className={`px-2.5 py-1 rounded-lg font-bold cursor-pointer whitespace-nowrap ${
                      notifFilter === tab.key
                        ? 'bg-[#3E2718] text-white'
                        : 'text-[#4B3425] hover:bg-white'
                    }`}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>

              {unreadNotifications.length > 0 && (
                <button
                  type="button"
                  onClick={() => markAllMeetingNotificationsRead(currentUser.id)}
                  className="px-3 py-1.5 rounded-xl bg-[#EBF3EC] text-[#3A5A40] border border-[#C5DEC9] font-bold text-[11px] inline-flex items-center gap-1 cursor-pointer whitespace-nowrap"
                >
                  <CheckCheck className="w-3.5 h-3.5" />
                  <span>تحديد الكل كمقروء</span>
                </button>
              )}

              <button
                type="button"
                onClick={() => setIsNotificationsOpen(false)}
                className="p-1.5 text-[#7A6354] hover:text-[#2B180D] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>

          {filteredNotifications.length === 0 ? (
            <div className="py-8 text-center text-xs text-[#7A6354] bg-[#FAF7F2] rounded-2xl border border-dashed border-[#D8C7B5]">
              لا توجد إشعارات ضمن هذا التصنيف حالياً. عند إنشاء اجتماع أو تعديل موعده سيظهر التنبيه هنا فوراً.
            </div>
          ) : (
            <div className="space-y-2.5 max-h-[380px] overflow-y-auto pl-1">
              {filteredNotifications.map(notif => {
                const isRead = notif.readByUserIds.includes(currentUser.id);
                const eventText =
                  notif.eventType === 'created'
                    ? 'اجتماع جديد'
                    : notif.eventType === 'rescheduled'
                    ? 'تعديل موعد'
                    : notif.eventType === 'reminder'
                    ? 'تذكير فوري'
                    : 'تحديث اجتماع';

                return (
                  <div
                    key={notif.id}
                    className={`p-3.5 rounded-2xl border text-xs flex flex-col md:flex-row md:items-center justify-between gap-3 ${
                      isRead
                        ? 'bg-[#FAF7F2] border-[#E6DACD]'
                        : 'bg-white border-[#8A5832] shadow-xs'
                    }`}
                  >
                    <div className="space-y-1 min-w-0">
                      <div className="flex flex-wrap items-center gap-2 text-[11px] text-[#6B5344]">
                        <span className="font-black text-[#8A5832]">{eventText}</span>
                        <span aria-hidden="true">·</span>
                        <span className="tabular-nums">{notif.createdAt.slice(0, 16).replace('T', ' ')}</span>
                        <span aria-hidden="true">·</span>
                        <span>بواسطة: {notif.createdBy}</span>
                        {!isRead && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span className="font-black text-[#3A5A40]">جديد</span>
                          </>
                        )}
                      </div>
                      <div className="font-black text-[#2B180D]">{notif.meetingTitle}</div>
                      <p className="text-[#4B3425] leading-relaxed">{notif.summary}</p>
                      {notif.changeDetails && (
                        <div className="text-[11px] font-bold text-[#8A5832]">
                          التعديلات: {notif.changeDetails}
                        </div>
                      )}
                      <div className="text-[11px] text-[#7A6354] truncate">
                        المستلمون ({notif.recipientNames.length}): {notif.recipientNames.join('، ')}
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        onClick={() => setEmailModalNotif(notif)}
                        className="px-2.5 py-1.5 rounded-lg bg-[#3E2718] text-white font-bold text-[11px] inline-flex items-center gap-1 cursor-pointer whitespace-nowrap"
                      >
                        <Mail className="w-3.5 h-3.5 text-[#E2B77D]" />
                        <span>رسالة البريد</span>
                      </button>
                      {!isRead && (
                        <button
                          type="button"
                          onClick={() => markMeetingNotificationRead(notif.id, currentUser.id)}
                          className="px-2.5 py-1.5 rounded-lg bg-[#EBF3EC] text-[#3A5A40] border border-[#C5DEC9] font-bold text-[11px] cursor-pointer whitespace-nowrap"
                        >
                          مقروء
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => deleteMeetingNotification(notif.id)}
                        className="p-1.5 rounded-lg bg-[#FDF0EE] text-[#A24838] border border-[#F2C4BE] cursor-pointer"
                        title="حذف الإشعار"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {activeView === 'archive' ? (
        <EvaluationMeetingsArchivePanel
          onViewMeeting={record => setViewingMeeting(record)}
          onEvaluateCompliance={record => setEvaluatingMeeting(record)}
          onSignMeeting={record => setSigningTarget({ meeting: record })}
          onRestoredMeeting={title => {
            setArchiveFeedbackBanner(`تمت استعادة الاجتماع «${title}» إلى جدول الاجتماعات النشطة بنجاح.`);
            setActiveView('active');
            setTimeout(() => setArchiveFeedbackBanner(''), 5000);
          }}
        />
      ) : (
        <>
          {/* Google Calendar Sync Bar */}
          <GoogleCalendarSyncBar
            meetings={evaluationMeetings}
            googleUser={calendarSync.googleUser}
            isConnected={calendarSync.isConnected}
            isConnecting={calendarSync.isConnecting}
            isSyncing={calendarSync.isSyncing}
            autoSyncEnabled={calendarSync.autoSyncEnabled}
            syncedEventsMap={calendarSync.syncedEventsMap}
            outdatedMeetings={calendarSync.outdatedMeetings}
            calendarError={calendarSync.calendarError}
            syncStatusBanner={calendarSync.syncStatusBanner}
            pendingMutation={calendarSync.pendingMutation}
            onConnect={calendarSync.connect}
            onDisconnect={calendarSync.disconnect}
            onToggleAutoSync={calendarSync.toggleAutoSync}
            onRefresh={calendarSync.refreshFromCalendar}
            onSyncAllNew={() => calendarSync.syncNewMeetingsBatch(evaluationMeetings, true)}
            onRequestUpdateOutdated={() =>
              calendarSync.requestUpdateMeetings(calendarSync.outdatedMeetings)
            }
            onRequestDeleteMeeting={calendarSync.requestDeleteMeeting}
            onConfirmMutation={calendarSync.confirmPendingMutation}
            onCancelMutation={calendarSync.cancelPendingMutation}
            onClearBanner={calendarSync.clearStatusBanner}
            onClearError={calendarSync.clearError}
          />

          {/* Filters Row */}
          <div className="flex flex-col md:flex-row items-center gap-3 bg-[#FAF7F2] p-3.5 rounded-2xl border border-[#DDD0C0]">
            <div className="relative flex-1 w-full">
              <Search className="w-4 h-4 text-[#8A7363] absolute right-3 top-2.5" />
              <input
                type="text"
                value={searchQuery}
                onChange={e => setSearchQuery(e.target.value)}
                placeholder="بحث بعنوان الاجتماع، اللجنة، عضو الفريق، القرار، أو نص المحضر..."
                className="w-full pl-3 pr-9 py-2 bg-white border border-[#D8C7B5] rounded-xl text-xs text-[#2B180D] placeholder-[#9C8A7C] focus:outline-none focus:border-[#8A5832]"
              />
            </div>

            <div className="flex flex-wrap items-center gap-2 w-full md:w-auto">
              <select
                value={deptFilter}
                onChange={e => setDeptFilter(e.target.value as DepartmentId | 'all' | 'general')}
                className="py-2 px-3 bg-white border border-[#D8C7B5] rounded-xl text-xs text-[#2B180D] focus:outline-none focus:border-[#8A5832]"
              >
                <option value="all">كل الأقسام</option>
                <option value="general">اللجنة العليا / عام</option>
                {departments.map(d => (
                  <option key={d.id} value={d.id}>
                    {d.name}
                  </option>
                ))}
              </select>

              <select
                value={typeFilter}
                onChange={e => setTypeFilter(e.target.value as typeof typeFilter)}
                className="py-2 px-3 bg-white border border-[#D8C7B5] rounded-xl text-xs text-[#2B180D] focus:outline-none focus:border-[#8A5832]"
              >
                <option value="all">كل أنواع الاجتماعات</option>
                <option value="دوري">اجتماع دوري</option>
                <option value="تحكيم ومراجعة">تحكيم ومراجعة</option>
                <option value="طارئ">اجتماع طارئ</option>
              </select>

              <select
                value={statusFilter}
                onChange={e => setStatusFilter(e.target.value as typeof statusFilter)}
                className="py-2 px-3 bg-white border border-[#D8C7B5] rounded-xl text-xs text-[#2B180D] focus:outline-none focus:border-[#8A5832]"
              >
                <option value="all">جميع الحالات</option>
                <option value="مجدول">مجدول</option>
                <option value="منعقد">منعقد</option>
                <option value="معتمد">معتمد</option>
              </select>
            </div>
          </div>

          {/* Exportable Meetings Analytics + Schedule Table */}
          <div ref={meetingsListPdfRef} className="space-y-5">
            <MeetingsSummaryRecharts
              meetings={filteredMeetings}
              disableAnimation={isExportingPdf}
            />

            {/* Periodic Meetings Schedule Table */}
            <div className="bg-white border border-[#DDD0C0] rounded-3xl overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-right border-collapse">
                <thead>
                  <tr className="border-b border-[#E6DACD] bg-[#FAF7F2] text-[11px] font-bold text-[#6D5545]">
                    <th className="py-3 px-4">عنوان الاجتماع والفريق</th>
                    <th className="py-3 px-3 text-center">النوع / القسم</th>
                    <th className="py-3 px-3">التاريخ والوقت</th>
                    <th className="py-3 px-3 text-center">الأعضاء</th>
                    <th className="py-3 px-3 text-center">الأهداف / القرارات</th>
                    <th className="py-3 px-3 text-center">التوقيعات</th>
                    <th className="py-3 px-3 text-center">الالتزام بالقرارات</th>
                    <th className="py-3 px-3 text-center">الحالة</th>
                    <th className="py-3 px-4 text-center">الإجراءات</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#EFE6DC] text-xs">
                  {filteredMeetings.length === 0 ? (
                    <tr>
                      <td colSpan={9} className="py-12 px-6 text-center text-[#7A6354] space-y-2">
                        <p>
                          {evaluationMeetings.length === 0
                            ? 'تم نقل جميع الاجتماعات المنتهية إلى سجل الأرشيف. يمكنك إنشاء اجتماع جديد أو تصفح سجل الأرشيف.'
                            : 'لا توجد اجتماعات نشطة مطابقة لمعايير البحث الحالية.'}
                        </p>
                        {archivedMeetings.length > 0 && (
                          <button
                            type="button"
                            onClick={() => setActiveView('archive')}
                            className="mt-2 px-4 py-1.5 rounded-xl bg-[#FAF0E4] border border-[#E0CEBA] text-[#3E2718] font-bold text-xs cursor-pointer inline-flex items-center gap-1.5"
                          >
                            <Archive className="w-3.5 h-3.5 text-[#8A5832]" />
                            <span>الانتقال إلى سجل الأرشيف ({archivedMeetings.length})</span>
                          </button>
                        )}
                      </td>
                    </tr>
                  ) : (
                    filteredMeetings.map(meeting => {
                      const signedCount = meeting.signatures.filter(s => s.signed).length;
                      const deptLabel = getMeetingDepartmentLabel(meeting, departments);
                      return (
                        <tr key={meeting.id} className="hover:bg-[#FAF7F2]/70 transition-colors">
                          <td className="py-3 px-4 max-w-xs">
                            <div className="font-bold text-[#2B180D] leading-snug">{meeting.title}</div>
                            <div className="text-[11px] text-[#7A6354] mt-0.5">
                              {meeting.committeeName} · {meeting.location}
                            </div>
                          </td>
                          <td className="py-3 px-3 text-center">
                            <div className="font-bold text-[#3E2718] whitespace-nowrap">{meeting.meetingType}</div>
                            <div className="text-[10px] text-[#8A5832] truncate max-w-[140px] mx-auto">
                              {deptLabel} · <span className="font-mono">{meeting.referenceCode || '5.3'}</span>
                            </div>
                          </td>
                          <td className="py-3 px-3 whitespace-nowrap">
                            <div className="font-bold text-[#2B180D] tabular-nums">{meeting.date}</div>
                            <div className="text-[11px] text-[#7A6354] tabular-nums">
                              {meeting.hijriDate ? `${meeting.hijriDate} · ` : ''}
                              {meeting.time}
                            </div>
                          </td>
                          <td className="py-3 px-3 text-center font-bold text-[#2B180D] tabular-nums">
                            {meeting.teamMembers.length}
                          </td>
                          <td className="py-3 px-3 text-center tabular-nums text-[11px] text-[#4B3425]">
                            <span>{meeting.objectives.length} أهداف</span>
                            <span className="mx-1 text-[#C4B19F]">·</span>
                            <span>{meeting.decisions.length} قرارات</span>
                          </td>
                          <td className="py-3 px-3 text-center font-bold tabular-nums">
                            <button
                              type="button"
                              onClick={() => setSigningTarget({ meeting })}
                              className={`px-2.5 py-1 rounded-lg border text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer transition-colors ${
                                signedCount === meeting.signatures.length && signedCount > 0
                                  ? 'bg-[#EBF3EC] border-[#C5DEC9] text-[#3A5A40] hover:bg-[#DCEBDD]'
                                  : 'bg-[#FAF0E4] border-[#E0CEBA] text-[#8A5832] hover:bg-[#F2E0CE]'
                              }`}
                              title="التوقيع الإلكتروني على محضر الاجتماع والقرارات"
                            >
                              {signedCount === meeting.signatures.length && signedCount > 0 ? (
                                <ShieldCheck className="w-3 h-3" />
                              ) : (
                                <PenTool className="w-3 h-3" />
                              )}
                              <span>
                                {signedCount} / {meeting.signatures.length}
                              </span>
                            </button>
                          </td>
                          <td className="py-3 px-3 text-center whitespace-nowrap">
                            {meeting.decisionComplianceEval ? (
                              <button
                                type="button"
                                onClick={() => setEvaluatingMeeting(meeting)}
                                className={`px-2.5 py-1 rounded-lg border text-[11px] font-black inline-flex items-center gap-1 cursor-pointer tabular-nums ${
                                  meeting.decisionComplianceEval.overallScore >= 85
                                    ? 'bg-[#EBF3EC] text-[#3A5A40] border-[#C5DEC9] hover:bg-[#DCEBDD]'
                                    : meeting.decisionComplianceEval.overallScore >= 70
                                    ? 'bg-[#FAF0E4] text-[#8A5832] border-[#E0CEBA] hover:bg-[#F2E0CE]'
                                    : 'bg-[#FDF0EE] text-[#A24838] border-[#F2C4BE] hover:bg-[#FADBD6]'
                                }`}
                                title="عرض أو تحديث تقييم جودة الالتزام بالقرارات"
                              >
                                <Star className="w-3 h-3 fill-current" />
                                <span>{meeting.decisionComplianceEval.overallScore}%</span>
                                <span className="opacity-75">
                                  ({meeting.decisionComplianceEval.averageStars}/5)
                                </span>
                              </button>
                            ) : (
                              <button
                                type="button"
                                onClick={() => setEvaluatingMeeting(meeting)}
                                className="px-2.5 py-1 rounded-lg bg-[#FAF0E4] hover:bg-[#F2E0CE] text-[#8A5832] border border-[#E0CEBA] font-bold text-[11px] inline-flex items-center gap-1 cursor-pointer"
                              >
                                <Award className="w-3 h-3" />
                                <span>تقييم الالتزام</span>
                              </button>
                            )}
                          </td>
                          <td className="py-3 px-3 text-center whitespace-nowrap">
                            <span
                              className={`text-[11px] font-bold px-2.5 py-1 rounded-md border ${
                                meeting.status === 'معتمد'
                                  ? 'bg-[#EBF3EC] text-[#3A5A40] border-[#C5DEC9]'
                                  : meeting.status === 'منعقد'
                                  ? 'bg-[#FAF0E4] text-[#8A5832] border-[#E0CEBA]'
                                  : 'bg-[#FAF7F2] text-[#6B5344] border-[#DDD0C0]'
                              }`}
                            >
                              {meeting.status}
                            </span>
                          </td>
                          <td className="py-3 px-4 text-center whitespace-nowrap">
                            <div className="inline-flex items-center gap-1.5">
                              <button
                                type="button"
                                onClick={() => setViewingMeeting(meeting)}
                                className="px-2.5 py-1.5 rounded-lg bg-[#3E2718] hover:bg-[#2B1B10] text-[#FAF7F2] font-bold text-[11px] inline-flex items-center gap-1 cursor-pointer whitespace-nowrap"
                              >
                                <Eye className="w-3.5 h-3.5 text-[#E2B77D]" />
                                <span>عرض المحضر</span>
                              </button>
                              <button
                                type="button"
                                onClick={() => setSigningTarget({ meeting })}
                                className="p-1.5 rounded-lg bg-[#FAF0E4] hover:bg-[#F2E0CE] text-[#8A5832] border border-[#E0CEBA] cursor-pointer"
                                title="التوقيع الإلكتروني على محضر الاجتماع والقرارات"
                              >
                                <PenTool className="w-3.5 h-3.5" />
                              </button>
                              <button
                                type="button"
                                onClick={() => handleSendManualReminder(meeting)}
                                className="p-1.5 rounded-lg bg-[#EBF3EC] hover:bg-[#D9EBDC] text-[#3A5A40] border border-[#C5DEC9] cursor-pointer"
                                title="إرسال تنبيه فوري وبريد إلكتروني للأعضاء"
                              >
                                <BellRing className="w-3.5 h-3.5" />
                              </button>
                              {(() => {
                                const syncedEvent = calendarSync.syncedEventsMap[meeting.id];
                                if (!calendarSync.isConnected) {
                                  return (
                                    <button
                                      type="button"
                                      onClick={() => calendarSync.connect()}
                                      className="p-1.5 rounded-lg bg-white hover:bg-[#FAF0E4] text-[#3A5A40] border border-[#C5DEC9] cursor-pointer"
                                      title="ربط تقويم Google لمزامنة هذا الاجتماع"
                                    >
                                      <CalendarPlus className="w-3.5 h-3.5" />
                                    </button>
                                  );
                                }
                                if (syncedEvent) {
                                  const isOutdated =
                                    Boolean(syncedEvent.syncSignature) &&
                                    syncedEvent.syncSignature !==
                                      computeMeetingCalendarSignature(meeting);
                                  if (isOutdated) {
                                    return (
                                      <button
                                        type="button"
                                        onClick={() => calendarSync.requestUpdateMeetings([meeting])}
                                        className="p-1.5 rounded-lg bg-[#FAF0E4] hover:bg-[#F2E0CE] text-[#8A5832] border border-[#D4B596] cursor-pointer"
                                        title="تحديث موعد/بيانات الاجتماع في تقويم Google"
                                      >
                                        <RefreshCw className="w-3.5 h-3.5" />
                                      </button>
                                    );
                                  }
                                  return (
                                    <a
                                      href={syncedEvent.htmlLink}
                                      target="_blank"
                                      rel="noopener noreferrer"
                                      className="p-1.5 rounded-lg bg-[#EBF3EC] hover:bg-[#D9EBDC] text-[#3A5A40] border border-[#C5DEC9] inline-flex items-center justify-center"
                                      title="مضاف في تقويم Google الشخصي — فتح الحدث"
                                    >
                                      <CalendarCheck className="w-3.5 h-3.5" />
                                    </a>
                                  );
                                }
                                return (
                                  <button
                                    type="button"
                                    onClick={() => calendarSync.syncSingleMeeting(meeting)}
                                    className="p-1.5 rounded-lg bg-white hover:bg-[#EBF3EC] text-[#3A5A40] border border-[#C5DEC9] cursor-pointer"
                                    title="إضافة الاجتماع إلى تقويم Google الشخصي"
                                  >
                                    <CalendarPlus className="w-3.5 h-3.5" />
                                  </button>
                                );
                              })()}
                              <button
                                type="button"
                                onClick={() => handleManualArchiveMeeting(meeting)}
                                className="p-1.5 rounded-lg bg-[#FAF7F2] hover:bg-[#EFE6DC] text-[#5A4232] border border-[#D8C7B5] cursor-pointer"
                                title="أرشفة الاجتماع وقراراته في السجل المنفصل"
                              >
                                <Archive className="w-3.5 h-3.5" />
                              </button>
                              <button
                                type="button"
                                onClick={() => openEditModal(meeting)}
                                className="p-1.5 rounded-lg bg-[#FAF0E4] hover:bg-[#F2E0CE] text-[#8A5832] border border-[#E0CEBA] cursor-pointer"
                                title="تعديل الاجتماع وإشعار الأعضاء"
                              >
                                <Edit3 className="w-3.5 h-3.5" />
                              </button>
                              <button
                                type="button"
                                onClick={() => setConfirmDeleteId(meeting.id)}
                                className="p-1.5 rounded-lg bg-[#FDF0EE] hover:bg-[#FADBD6] text-[#A24838] border border-[#F2C4BE] cursor-pointer"
                                title="حذف الاجتماع"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          </div>
          </div>
        </>
      )}

      {/* Delete Confirmation Modal */}
      {confirmDeleteId && (
        <div className="fixed inset-0 z-50 bg-[#2B180D]/70 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white border border-[#DDD0C0] rounded-3xl max-w-sm w-full p-6 space-y-4">
            <div className="flex items-center gap-2 text-[#A24838] font-black text-sm">
              <ShieldAlert className="w-5 h-5" />
              <span>تأكيد حذف سجل الاجتماع</span>
            </div>
            <p className="text-xs text-[#4B3425] leading-relaxed">
              هل أنت متأكد من حذف هذا الاجتماع الدوري وكافة بنود محضره وتوقيعاته من قاعدة البيانات؟ لا يمكن التراجع عن هذا الإجراء.
            </p>
            <div className="flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => setConfirmDeleteId(null)}
                className="px-4 py-2 rounded-xl bg-[#EDE3D6] text-[#4B3425] font-bold text-xs cursor-pointer"
              >
                إلغاء
              </button>
              <button
                type="button"
                onClick={() => {
                  deleteEvaluationMeeting(confirmDeleteId);
                  if (viewingMeeting?.id === confirmDeleteId) setViewingMeeting(null);
                  setConfirmDeleteId(null);
                }}
                className="px-4 py-2 rounded-xl bg-[#A24838] text-white font-bold text-xs cursor-pointer"
              >
                نعم، حذف الاجتماع
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Meeting Minutes Viewer & Printable Official Minute Sheet */}
      {viewingMeeting && (
        <div className="fixed inset-0 z-50 bg-[#2B180D]/75 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto print:static print:bg-white print:p-0">
          <div className="bg-[#FAF7F2] border border-[#DDD0C0] rounded-3xl max-w-4xl w-full p-6 space-y-5 my-6 print:shadow-none print:border-0 print:bg-white print:my-0 print:p-0">
            <div className="flex items-center justify-between pb-3 border-b border-[#E6DACD] print:hidden">
              <div className="flex items-center gap-2">
                <FileText className="w-5 h-5 text-[#8A5832]" />
                <div>
                  <h4 className="font-black text-sm text-[#2B180D]">
                    {'archivedAt' in viewingMeeting
                      ? 'محضر اجتماع مؤرشف (سجل الأرشيف المنفصل)'
                      : 'محضر وتفاصيل الاجتماع الدوري'}
                  </h4>
                  <p className="text-[11px] text-[#7A6354]">
                    {viewingMeeting.committeeName} · {getMeetingDepartmentLabel(viewingMeeting, departments)}
                  </p>
                </div>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                {'archivedAt' in viewingMeeting ? (
                  <button
                    type="button"
                    onClick={() => {
                      const restored = restoreArchivedMeeting(viewingMeeting.id);
                      if (restored) {
                        setViewingMeeting(restored);
                        setArchiveFeedbackBanner(
                          `تمت استعادة الاجتماع «${restored.title}» إلى جدول الاجتماعات النشطة.`
                        );
                        setTimeout(() => setArchiveFeedbackBanner(''), 5000);
                      }
                    }}
                    className="px-3 py-1.5 rounded-xl bg-[#EBF3EC] text-[#3A5A40] border border-[#C5DEC9] font-bold text-xs flex items-center gap-1.5 cursor-pointer"
                  >
                    <ArchiveRestore className="w-3.5 h-3.5" />
                    <span>استعادة للنشطة</span>
                  </button>
                ) : (
                  <>
                    <button
                      type="button"
                      onClick={() => handleSendManualReminder(viewingMeeting)}
                      className="px-3 py-1.5 rounded-xl bg-[#EBF3EC] text-[#3A5A40] border border-[#C5DEC9] font-bold text-xs flex items-center gap-1.5 cursor-pointer"
                    >
                      <BellRing className="w-3.5 h-3.5" />
                      <span>تنبيه الأعضاء</span>
                    </button>
                    {(() => {
                      const syncedEvent = calendarSync.syncedEventsMap[viewingMeeting.id];
                      if (!calendarSync.isConnected) {
                        return (
                          <button
                            type="button"
                            onClick={() => calendarSync.connect()}
                            className="px-3 py-1.5 rounded-xl bg-white text-[#3A5A40] border border-[#C5DEC9] font-bold text-xs flex items-center gap-1.5 cursor-pointer"
                          >
                            <CalendarPlus className="w-3.5 h-3.5" />
                            <span>ربط ومزامنة Google</span>
                          </button>
                        );
                      }
                      if (syncedEvent) {
                        const isOutdated =
                          Boolean(syncedEvent.syncSignature) &&
                          syncedEvent.syncSignature !==
                            computeMeetingCalendarSignature(viewingMeeting);
                        return isOutdated ? (
                          <button
                            type="button"
                            onClick={() => calendarSync.requestUpdateMeetings([viewingMeeting])}
                            className="px-3 py-1.5 rounded-xl bg-[#FAF0E4] text-[#8A5832] border border-[#D4B596] font-bold text-xs flex items-center gap-1.5 cursor-pointer"
                          >
                            <RefreshCw className="w-3.5 h-3.5" />
                            <span>تحديث في Google</span>
                          </button>
                        ) : (
                          <a
                            href={syncedEvent.htmlLink}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="px-3 py-1.5 rounded-xl bg-[#EBF3EC] text-[#3A5A40] border border-[#C5DEC9] font-bold text-xs flex items-center gap-1.5"
                          >
                            <CalendarCheck className="w-3.5 h-3.5" />
                            <span>في تقويمك</span>
                          </a>
                        );
                      }
                      return (
                        <button
                          type="button"
                          onClick={() => calendarSync.syncSingleMeeting(viewingMeeting)}
                          className="px-3 py-1.5 rounded-xl bg-white text-[#3A5A40] border border-[#C5DEC9] font-bold text-xs flex items-center gap-1.5 cursor-pointer"
                        >
                          <CalendarPlus className="w-3.5 h-3.5" />
                          <span>إضافة لتقويم Google</span>
                        </button>
                      );
                    })()}
                    <button
                      type="button"
                      onClick={() => handleManualArchiveMeeting(viewingMeeting)}
                      className="px-3 py-1.5 rounded-xl bg-white text-[#5A4232] border border-[#D8C7B5] font-bold text-xs flex items-center gap-1.5 cursor-pointer"
                    >
                      <Archive className="w-3.5 h-3.5 text-[#8A5832]" />
                      <span>أرشفة الآن</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => openEditModal(viewingMeeting)}
                      className="px-3 py-1.5 rounded-xl bg-[#FAF0E4] text-[#8A5832] border border-[#E0CEBA] font-bold text-xs flex items-center gap-1.5 cursor-pointer"
                    >
                      <Edit3 className="w-3.5 h-3.5" />
                      <span>تعديل</span>
                    </button>
                  </>
                )}
                <button
                  type="button"
                  onClick={() => setSigningTarget({ meeting: viewingMeeting })}
                  className="px-3 py-1.5 rounded-xl bg-[#EBF3EC] hover:bg-[#DCEBDD] text-[#3A5A40] border border-[#C5DEC9] font-bold text-xs flex items-center gap-1.5 cursor-pointer tabular-nums"
                >
                  <PenTool className="w-3.5 h-3.5" />
                  <span>
                    التوقيع الإلكتروني ({viewingMeeting.signatures.filter(s => s.signed).length}/
                    {viewingMeeting.signatures.length})
                  </span>
                </button>
                <button
                  type="button"
                  onClick={() => setEvaluatingMeeting(viewingMeeting)}
                  className="px-3 py-1.5 rounded-xl bg-[#FAF0E4] hover:bg-[#F2E0CE] text-[#8A5832] border border-[#D4B596] font-bold text-xs flex items-center gap-1.5 cursor-pointer"
                >
                  <Award className="w-3.5 h-3.5" />
                  <span>
                    {viewingMeeting.decisionComplianceEval
                      ? `الالتزام بالقرارات (${viewingMeeting.decisionComplianceEval.overallScore}%)`
                      : 'تقييم الالتزام بالقرارات'}
                  </span>
                </button>
                <button
                  type="button"
                  onClick={handleDownloadSingleMeetingPdf}
                  disabled={isExportingPdf}
                  className="px-3.5 py-1.5 rounded-xl bg-[#EBF3EC] hover:bg-[#DCEBDD] border border-[#C5DEC9] text-[#2C4A32] font-bold text-xs flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                >
                  <FileDown className="w-3.5 h-3.5 text-[#3A5A40]" />
                  <span>{isExportingPdf ? 'جارٍ التصدير...' : 'تحميل المحضر PDF'}</span>
                </button>
                <button
                  type="button"
                  onClick={handlePrintMeetingMinutes}
                  className="px-3.5 py-1.5 rounded-xl bg-[#3E2718] text-[#FAF7F2] font-bold text-xs flex items-center gap-1.5 cursor-pointer"
                >
                  <Printer className="w-3.5 h-3.5 text-[#E2B77D]" />
                  <span>طباعة المحضر</span>
                </button>
                <button
                  type="button"
                  onClick={() => setViewingMeeting(null)}
                  className="p-1.5 text-[#7A6354] hover:text-[#2B180D] cursor-pointer"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
            </div>

            {'archivedAt' in viewingMeeting && (
              <div className="p-3 rounded-2xl bg-[#FAF0E4] border border-[#E0CEBA] text-xs text-[#3E2718] flex flex-wrap items-center justify-between gap-2 print:hidden">
                <span>
                  <strong>سجل مؤرشف:</strong> {viewingMeeting.archiveReason}
                </span>
                <span className="text-[11px] text-[#6B5344] tabular-nums">
                  تاريخ الأرشفة: {viewingMeeting.archivedAt.slice(0, 10)} · بواسطة: {viewingMeeting.archivedBy || 'النظام'}
                </span>
              </div>
            )}

            <div
              ref={meetingSheetRef}
              className="print-course-report-sheet bg-white border border-[#DDD0C0] rounded-2xl p-6 space-y-5 text-xs"
            >
              {/* Official Header */}
              <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3 pb-4 border-b-2 border-[#3E2718]">
                <div className="space-y-1">
                  <div className="text-[11px] font-bold text-[#8A5832]">
                    معهد أجا العالي للتدريب · {viewingMeeting.committeeName} · الترميز {viewingMeeting.referenceCode || '5.3'}
                  </div>
                  <h3 className="text-lg font-black text-[#2B180D]">{viewingMeeting.title}</h3>
                  <div className="flex flex-wrap items-center gap-3 text-[11px] text-[#6B5344]">
                    <span className="inline-flex items-center gap-1">
                      <Calendar className="w-3.5 h-3.5 text-[#8A5832]" />
                      <span className="tabular-nums">{viewingMeeting.date}</span>
                      {viewingMeeting.hijriDate && <span>({viewingMeeting.hijriDate})</span>}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span className="inline-flex items-center gap-1">
                      <Clock className="w-3.5 h-3.5 text-[#8A5832]" />
                      <span>{viewingMeeting.time}</span>
                    </span>
                    <span aria-hidden="true">·</span>
                    <span className="inline-flex items-center gap-1">
                      <MapPin className="w-3.5 h-3.5 text-[#8A5832]" />
                      <span>{viewingMeeting.location}</span>
                    </span>
                  </div>
                </div>
                <div className="text-left shrink-0 space-y-1">
                  <div className="font-bold text-[#2B180D]">النوع: {viewingMeeting.meetingType}</div>
                  <div className="font-bold text-[#3A5A40]">الحالة: {viewingMeeting.status}</div>
                </div>
              </div>

              {/* Single Meeting Analytics Chart */}
              <SingleMeetingChart
                meeting={viewingMeeting}
                disableAnimation={isExportingPdf}
              />

              {/* Minutes Narrative */}
              <div className="space-y-1.5">
                <h5 className="font-black text-[#2B180D] text-sm">محضر الاجتماع والمداولات</h5>
                <p className="text-[#3E2718] leading-relaxed bg-[#FAF7F2] p-4 rounded-xl border border-[#EFE6DC] whitespace-pre-line">
                  {viewingMeeting.minutesSummary}
                </p>
              </div>

              {/* Team Roster */}
              <div className="space-y-2">
                <h5 className="font-black text-[#2B180D] text-sm">فريق التقويم والحضور ({viewingMeeting.teamMembers.length})</h5>
                <table className="w-full text-right border-collapse border border-[#E6DACD]">
                  <thead>
                    <tr className="bg-[#FAF7F2] text-[11px] text-[#6D5545] border-b border-[#E6DACD]">
                      <th className="py-2 px-3">م</th>
                      <th className="py-2 px-3">الاسم</th>
                      <th className="py-2 px-3">الصفة / الدور</th>
                      <th className="py-2 px-3">القسم</th>
                      <th className="py-2 px-3 text-center">الحضور</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#EFE6DC]">
                    {viewingMeeting.teamMembers.map((member, idx) => (
                      <tr key={member.id}>
                        <td className="py-2 px-3 tabular-nums">{idx + 1}</td>
                        <td className="py-2 px-3 font-bold text-[#2B180D]">{member.name}</td>
                        <td className="py-2 px-3">{member.role}</td>
                        <td className="py-2 px-3 text-[#6B5344]">{member.department || '—'}</td>
                        <td className="py-2 px-3 text-center font-bold">
                          {member.attended ? 'حاضر' : 'معتذر'}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              {/* Objectives & Conditions */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-5 pt-1">
                <div className="space-y-2">
                  <h5 className="font-black text-[#2B180D] text-sm">أهداف الاجتماع</h5>
                  <ul className="space-y-1.5 list-disc pr-5 text-[#3E2718]">
                    {viewingMeeting.objectives.map((obj, idx) => (
                      <li key={idx} className="leading-relaxed">{obj}</li>
                    ))}
                  </ul>
                </div>

                <div className="space-y-2">
                  <h5 className="font-black text-[#2B180D] text-sm">الشروط والضوابط</h5>
                  <ul className="space-y-1.5 list-disc pr-5 text-[#3E2718]">
                    {viewingMeeting.conditions.map((cond, idx) => (
                      <li key={idx} className="leading-relaxed">{cond}</li>
                    ))}
                  </ul>
                </div>
              </div>

              {/* Decisions & Mechanisms */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-5 pt-2 border-t border-[#EFE6DC]">
                <div className="space-y-2">
                  <h5 className="font-black text-[#3A5A40] text-sm">القرارات والتوصيات المعتمدة</h5>
                  <ol className="space-y-1.5 list-decimal pr-5 text-[#2B180D]">
                    {viewingMeeting.decisions.map((dec, idx) => (
                      <li key={idx} className="leading-relaxed font-medium">{dec}</li>
                    ))}
                  </ol>
                </div>

                <div className="space-y-2">
                  <h5 className="font-black text-[#8A5832] text-sm">آليات التنفيذ والمتابعة</h5>
                  <ol className="space-y-1.5 list-decimal pr-5 text-[#2B180D]">
                    {viewingMeeting.mechanisms.map((mech, idx) => (
                      <li key={idx} className="leading-relaxed">{mech}</li>
                    ))}
                  </ol>
                </div>
              </div>

              {/* Chair Decision Compliance Evaluation Summary */}
              {viewingMeeting.decisionComplianceEval && (
                <div className="space-y-3 pt-3 border-t border-[#DDD0C0]">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                    <h5 className="font-black text-[#2B180D] text-sm flex items-center gap-1.5">
                      <Award className="w-4 h-4 text-[#8A5832]" />
                      <span>تقييم رئيس فريق التقويم للالتزام بالقرارات</span>
                    </h5>
                    <div className="flex flex-wrap items-center gap-2 text-xs tabular-nums">
                      <span className="px-2.5 py-1 rounded-lg bg-[#EBF3EC] border border-[#C5DEC9] text-[#3A5A40] font-black">
                        نسبة الالتزام: {viewingMeeting.decisionComplianceEval.overallScore}%
                      </span>
                      <span className="px-2.5 py-1 rounded-lg bg-[#FAF0E4] border border-[#E0CEBA] text-[#8A5832] font-black inline-flex items-center gap-1">
                        <Star className="w-3.5 h-3.5 fill-[#C89D66]" />
                        <span>{viewingMeeting.decisionComplianceEval.averageStars} / 5</span>
                      </span>
                    </div>
                  </div>

                  {viewingMeeting.decisionComplianceEval.items.length > 0 && (
                    <div className="space-y-1.5">
                      {viewingMeeting.decisionComplianceEval.items.map((item, idx) => (
                        <div
                          key={`${item.decisionIndex}-${idx}`}
                          className="p-2.5 rounded-xl bg-[#FAF7F2] border border-[#E6DACD] flex flex-col sm:flex-row sm:items-center justify-between gap-2"
                        >
                          <div className="space-y-0.5">
                            <div className="font-bold text-[#2B180D]">
                              {idx + 1}. {item.decisionText}
                            </div>
                            {item.notes && (
                              <div className="text-[11px] text-[#6B5344]">ملاحظة: {item.notes}</div>
                            )}
                          </div>
                          <div className="flex items-center gap-2 shrink-0 tabular-nums text-[11px]">
                            <span
                              className={`px-2 py-0.5 rounded border font-bold ${
                                item.executionStatus === 'منفذ بالكامل'
                                  ? 'bg-[#EBF3EC] text-[#3A5A40] border-[#C5DEC9]'
                                  : item.executionStatus === 'قيد التنفيذ'
                                  ? 'bg-[#FAF0E4] text-[#8A5832] border-[#E0CEBA]'
                                  : 'bg-[#FDF0EE] text-[#A24838] border-[#F2C4BE]'
                              }`}
                            >
                              {item.executionStatus}
                            </span>
                            <span className="font-black text-[#3E2718]">
                              {item.complianceScore}/5
                            </span>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}

                  {viewingMeeting.decisionComplianceEval.summaryNotes && (
                    <div className="p-3 rounded-xl bg-[#FAF7F2] border border-[#EFE6DC] text-[#3E2718]">
                      <strong>توصية رئيس الفريق:</strong>{' '}
                      {viewingMeeting.decisionComplianceEval.summaryNotes}
                    </div>
                  )}

                  <div className="text-[11px] text-[#6B5344] tabular-nums">
                    المُقيِّم: <strong>{viewingMeeting.decisionComplianceEval.evaluatorName}</strong> (
                    {viewingMeeting.decisionComplianceEval.evaluatorRole}) · بتاريخ{' '}
                    {viewingMeeting.decisionComplianceEval.evaluatedAt}
                  </div>
                </div>
              )}

              {/* Digital E-Signatures & Sign-off */}
              <div className="space-y-3 pt-3 border-t border-[#DDD0C0]">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <h5 className="font-black text-[#2B180D] text-sm flex items-center gap-1.5">
                      <FileSignature className="w-4 h-4 text-[#8A5832]" />
                      <span>التوقيعات الإلكترونية والاعتماد</span>
                    </h5>
                    <span className="px-2 py-0.5 rounded-md bg-[#FAF0E4] border border-[#E0CEBA] text-[10px] font-black text-[#8A5832] tabular-nums">
                      {viewingMeeting.signatures.filter(s => s.signed).length} /{' '}
                      {viewingMeeting.signatures.length} موقّع
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => setSigningTarget({ meeting: viewingMeeting })}
                    className="print:hidden px-3 py-1.5 rounded-xl bg-[#3E2718] hover:bg-[#2B1B10] text-[#FAF7F2] font-bold text-[11px] inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <PenTool className="w-3.5 h-3.5 text-[#E2B77D]" />
                    <span>فتح لوحة التوقيع الإلكتروني</span>
                  </button>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  {viewingMeeting.signatures.map(sig => (
                    <div
                      key={sig.id}
                      className={`p-3 rounded-xl border flex flex-col justify-between gap-2.5 ${
                        sig.signed
                          ? 'bg-[#FAF7F2] border-[#C5DEC9]'
                          : 'bg-[#FAF7F2] border-[#E0D5C7]'
                      }`}
                    >
                      <div>
                        <div className="font-bold text-[#2B180D]">{sig.name}</div>
                        <div className="text-[11px] text-[#7A6354]">{sig.title}</div>
                      </div>

                      {sig.signed ? (
                        <div className="bg-white border border-[#E6DACD] rounded-lg p-2 space-y-1 text-center">
                          {sig.signatureDataUrl ? (
                            <img
                              src={sig.signatureDataUrl}
                              alt={`توقيع ${sig.name}`}
                              className="max-h-14 mx-auto object-contain"
                            />
                          ) : sig.typedSignatureText ? (
                            <div
                              className={`text-[#1D3E6E] py-1 ${
                                sig.typedFontStyle === 'classic'
                                  ? 'font-serif italic text-lg'
                                  : sig.typedFontStyle === 'formal'
                                  ? 'font-bold text-sm border border-dashed border-[#1D3E6E] px-2 py-1 rounded-md inline-block'
                                  : 'font-black text-base'
                              }`}
                            >
                              {sig.typedSignatureText}
                            </div>
                          ) : (
                            <div className="text-[11px] font-black text-[#3A5A40] py-1.5">
                              ✓ توقيع إلكتروني معتمد
                            </div>
                          )}
                          {sig.verificationCode && (
                            <div className="text-[9px] font-mono font-bold text-[#3A5A40]">
                              رمز التحقق: {sig.verificationCode}
                            </div>
                          )}
                          {sig.note && (
                            <div className="text-[10px] text-[#6B5344] border-t border-[#EFE6DC] pt-1 text-right">
                              {sig.note}
                            </div>
                          )}
                        </div>
                      ) : (
                        <div className="h-12 rounded-lg border border-dashed border-[#D8C7B5] bg-white/70 flex items-center justify-center text-[10px] text-[#8A7363]">
                          بانتظار التوقيع الرقمي للعضو
                        </div>
                      )}

                      <div className="flex items-center justify-between pt-2 border-t border-[#E6DACD]">
                        <span
                          className={`text-[10px] font-bold tabular-nums ${
                            sig.signed ? 'text-[#3A5A40]' : 'text-[#8A7363]'
                          }`}
                        >
                          {sig.signed ? `موقّع · ${sig.signedAt || ''}` : 'بانتظار التوقيع'}
                        </span>
                        <button
                          type="button"
                          onClick={() =>
                            setSigningTarget({ meeting: viewingMeeting, signatureId: sig.id })
                          }
                          className="print:hidden px-2.5 py-1 rounded-lg bg-white border border-[#D8C7B5] hover:border-[#8A5832] text-[10px] font-bold text-[#3E2718] inline-flex items-center gap-1 cursor-pointer"
                        >
                          <PenTool className="w-3 h-3 text-[#8A5832]" />
                          <span>{sig.signed ? 'تحديث التوقيع' : 'توقيع إلكتروني'}</span>
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Create / Edit Meeting Modal */}
      {isEditorOpen && (
        <div className="fixed inset-0 z-50 bg-[#2B180D]/80 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto">
          <div className="bg-[#FAF7F2] border border-[#DDD0C0] rounded-3xl max-w-4xl w-full p-6 shadow-2xl space-y-5 my-6 max-h-[92vh] overflow-y-auto text-xs">
            <div className="flex items-center justify-between pb-3 border-b border-[#E6DACD]">
              <div className="flex items-center gap-2">
                <ListChecks className="w-5 h-5 text-[#8A5832]" />
                <div>
                  <h4 className="font-black text-sm text-[#2B180D]">
                    {editingMeetingId ? 'تعديل محضر الاجتماع الدوري' : 'إنشاء اجتماع جديد لفريق التقويم وحفظه'}
                  </h4>
                  <p className="text-[11px] text-[#7A6354]">
                    يتضمن كافة الحقول المعتمدة: المحضر، الفريق، الأهداف، الشروط، التاريخ، القرارات، الآليات، والتوقيعات
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setIsEditorOpen(false)}
                className="text-[#7A6354] hover:text-[#2B180D] cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {saveBanner && (
              <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 font-bold flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 shrink-0" />
                <span>{saveBanner}</span>
              </div>
            )}

            <form onSubmit={handleSaveMeeting} className="space-y-5">
              {/* Basic Info */}
              <div className="grid grid-cols-1 md:grid-cols-3 gap-3 bg-white p-4 rounded-2xl border border-[#E0D5C7]">
                <div className="md:col-span-2">
                  <label className="block font-bold text-[#4B3425] mb-1">عنوان الاجتماع *</label>
                  <input
                    type="text"
                    required
                    value={draft.title}
                    onChange={e => setDraft({ ...draft, title: e.target.value })}
                    placeholder="مثال: الاجتماع الدوري الرابع لمراجعة أدوات التقويم والاختبارات"
                    className="w-full px-3 py-2 bg-[#FAF7F2] border border-[#D8C7B5] rounded-xl text-xs font-bold text-[#2B180D]"
                  />
                </div>
                <div>
                  <label className="block font-bold text-[#4B3425] mb-1">نوع الاجتماع</label>
                  <select
                    value={draft.meetingType}
                    onChange={e =>
                      setDraft({ ...draft, meetingType: e.target.value as EvaluationMeeting['meetingType'] })
                    }
                    className="w-full px-3 py-2 bg-[#FAF7F2] border border-[#D8C7B5] rounded-xl text-xs font-bold"
                  >
                    <option value="دوري">دوري</option>
                    <option value="تحكيم ومراجعة">تحكيم ومراجعة</option>
                    <option value="طارئ">طارئ</option>
                  </select>
                </div>

                <div>
                  <label className="block font-bold text-[#4B3425] mb-1">اسم الفريق / اللجنة *</label>
                  <input
                    type="text"
                    required
                    value={draft.committeeName}
                    onChange={e => setDraft({ ...draft, committeeName: e.target.value })}
                    className="w-full px-3 py-2 bg-[#FAF7F2] border border-[#D8C7B5] rounded-xl text-xs"
                  />
                </div>
                <div>
                  <label className="block font-bold text-[#4B3425] mb-1">التاريخ (ميلادي) *</label>
                  <input
                    type="date"
                    required
                    value={draft.date}
                    onChange={e => setDraft({ ...draft, date: e.target.value })}
                    className="w-full px-3 py-2 bg-[#FAF7F2] border border-[#D8C7B5] rounded-xl text-xs tabular-nums"
                  />
                </div>
                <div>
                  <label className="block font-bold text-[#4B3425] mb-1">التاريخ الهجري</label>
                  <input
                    type="text"
                    value={draft.hijriDate || ''}
                    onChange={e => setDraft({ ...draft, hijriDate: e.target.value })}
                    placeholder="1448/07/01هـ"
                    className="w-full px-3 py-2 bg-[#FAF7F2] border border-[#D8C7B5] rounded-xl text-xs"
                  />
                </div>

                <div>
                  <label className="block font-bold text-[#4B3425] mb-1">الوقت</label>
                  <input
                    type="text"
                    value={draft.time}
                    onChange={e => setDraft({ ...draft, time: e.target.value })}
                    className="w-full px-3 py-2 bg-[#FAF7F2] border border-[#D8C7B5] rounded-xl text-xs"
                  />
                </div>
                <div>
                  <label className="block font-bold text-[#4B3425] mb-1">المقر / القاعة</label>
                  <input
                    type="text"
                    value={draft.location}
                    onChange={e => setDraft({ ...draft, location: e.target.value })}
                    className="w-full px-3 py-2 bg-[#FAF7F2] border border-[#D8C7B5] rounded-xl text-xs"
                  />
                </div>
                  <div>
                    <label className="block font-bold text-[#4B3425] mb-1">القسم / التخصص المعني</label>
                    <select
                      value={draft.departmentId || 'all'}
                      onChange={e =>
                        setDraft({ ...draft, departmentId: e.target.value as DepartmentId | 'all' })
                      }
                      className="w-full px-3 py-2 bg-[#FAF7F2] border border-[#D8C7B5] rounded-xl text-xs font-bold"
                    >
                      <option value="all">اللجنة العليا / عام (كافة الأقسام)</option>
                      {departments.map(dept => (
                        <option key={dept.id} value={dept.id}>
                          {dept.name}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <label className="block font-bold text-[#4B3425] mb-1">الترميز</label>
                      <input
                        type="text"
                        value={draft.referenceCode || ''}
                        onChange={e => setDraft({ ...draft, referenceCode: e.target.value })}
                        className="w-full px-2.5 py-2 bg-[#FAF7F2] border border-[#D8C7B5] rounded-xl text-xs font-mono"
                      />
                    </div>
                    <div>
                      <label className="block font-bold text-[#4B3425] mb-1">الحالة</label>
                      <select
                        value={draft.status}
                        onChange={e =>
                          setDraft({ ...draft, status: e.target.value as EvaluationMeeting['status'] })
                        }
                        className="w-full px-2.5 py-2 bg-[#FAF7F2] border border-[#D8C7B5] rounded-xl text-xs font-bold"
                      >
                        <option value="مجدول">مجدول</option>
                        <option value="منعقد">منعقد</option>
                        <option value="معتمد">معتمد</option>
                      </select>
                    </div>
                  </div>
              </div>

              {/* Minutes Summary */}
              <div className="bg-white p-4 rounded-2xl border border-[#E0D5C7] space-y-2">
                <label className="block font-black text-[#2B180D]">محضر الاجتماع والمداولات *</label>
                <textarea
                  rows={3}
                  required
                  value={draft.minutesSummary}
                  onChange={e => setDraft({ ...draft, minutesSummary: e.target.value })}
                  placeholder="اكتب خلاصة محضر الاجتماع وما تم استعراضه ومناقشته حول أدوات التقويم ونتائج المتدربين..."
                  className="w-full px-3 py-2.5 bg-[#FAF7F2] border border-[#D8C7B5] rounded-xl text-xs text-[#2B180D]"
                />
              </div>

              {/* Team Members */}
              <div className="bg-white p-4 rounded-2xl border border-[#E0D5C7] space-y-3">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                  <span className="font-black text-[#2B180D]">فريق التقويم المشارك ({draft.teamMembers.length})</span>
                  <select
                    defaultValue=""
                    onChange={e => {
                      if (e.target.value) handleAddStaffMemberQuick(e.target.value);
                      e.target.value = '';
                    }}
                    className="px-3 py-1.5 bg-[#FAF7F2] border border-[#D8C7B5] rounded-xl text-[11px] font-bold"
                  >
                    <option value="">+ إضافة سريع من مدربي وإدارة المعهد...</option>
                    {staffUsers.map(u => (
                      <option key={u.id} value={u.id}>
                        {u.name} ({u.role === 'admin' ? 'إدارة' : u.specialization || u.departmentId})
                      </option>
                    ))}
                  </select>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-5 gap-2">
                  <input
                    type="text"
                    value={newMemberName}
                    onChange={e => setNewMemberName(e.target.value)}
                    placeholder="اسم العضو"
                    className="px-2.5 py-1.5 bg-[#FAF7F2] border border-[#D8C7B5] rounded-lg"
                  />
                  <input
                    type="email"
                    value={newMemberEmail}
                    onChange={e => setNewMemberEmail(e.target.value)}
                    placeholder="البريد الإلكتروني (اختياري)"
                    className="px-2.5 py-1.5 bg-[#FAF7F2] border border-[#D8C7B5] rounded-lg"
                  />
                  <input
                    type="text"
                    value={newMemberRole}
                    onChange={e => setNewMemberRole(e.target.value)}
                    placeholder="الصفة / الدور باللجنة"
                    className="px-2.5 py-1.5 bg-[#FAF7F2] border border-[#D8C7B5] rounded-lg"
                  />
                  <input
                    type="text"
                    value={newMemberDept}
                    onChange={e => setNewMemberDept(e.target.value)}
                    placeholder="القسم"
                    className="px-2.5 py-1.5 bg-[#FAF7F2] border border-[#D8C7B5] rounded-lg"
                  />
                  <button
                    type="button"
                    onClick={() => {
                      if (!newMemberName.trim()) return;
                      const tempMember: MeetingMember = {
                        id: `mm-${Date.now()}`,
                        name: newMemberName.trim(),
                        ...(newMemberEmail.trim() ? { email: newMemberEmail.trim() } : {}),
                        role: newMemberRole.trim() || 'عضو فريق التقويم',
                        department: newMemberDept.trim() || 'المعهد',
                        attended: true
                      };
                      const { resolvedMembers } = resolveMeetingRecipients([tempMember], users);
                      setDraft(prev => ({
                        ...prev,
                        teamMembers: [...prev.teamMembers, resolvedMembers[0]]
                      }));
                      setNewMemberName('');
                      setNewMemberEmail('');
                      setNewMemberRole('');
                      setNewMemberDept('');
                    }}
                    className="px-3 py-1.5 rounded-lg bg-[#8A5832] text-white font-bold flex items-center justify-center gap-1 cursor-pointer"
                  >
                    <UserPlus className="w-3.5 h-3.5" />
                    <span>إضافة عضو</span>
                  </button>
                </div>

                <div className="flex flex-wrap gap-2">
                  {draft.teamMembers.map(member => (
                    <div
                      key={member.id}
                      className="flex items-center gap-2 px-3 py-1.5 rounded-xl bg-[#FAF7F2] border border-[#E0D5C7]"
                    >
                      <span className="font-bold text-[#2B180D]">{member.name}</span>
                      <span className="text-[#7A6354]">({member.role})</span>
                      {member.email && (
                        <span className="text-[10px] font-mono text-[#3A5A40]">{member.email}</span>
                      )}
                      <button
                        type="button"
                        onClick={() =>
                          setDraft(prev => ({
                            ...prev,
                            teamMembers: prev.teamMembers.filter(m => m.id !== member.id)
                          }))
                        }
                        className="text-[#A24838] cursor-pointer"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  ))}
                </div>
              </div>

              {/* Objectives, Conditions, Decisions, Mechanisms */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {[
                  {
                    label: 'أهداف الاجتماع',
                    items: draft.objectives,
                    value: newObjective,
                    setValue: setNewObjective,
                    key: 'objectives' as const,
                    placeholder: 'أضف هدفاً جديداً...'
                  },
                  {
                    label: 'شروط وضوابط الاجتماع',
                    items: draft.conditions,
                    value: newCondition,
                    setValue: setNewCondition,
                    key: 'conditions' as const,
                    placeholder: 'أضف شرطاً أو ضابطاً...'
                  },
                  {
                    label: 'القرارات والتوصيات',
                    items: draft.decisions,
                    value: newDecision,
                    setValue: setNewDecision,
                    key: 'decisions' as const,
                    placeholder: 'أضف قراراً معتمداً...'
                  },
                  {
                    label: 'آليات التنفيذ والمتابعة',
                    items: draft.mechanisms,
                    value: newMechanism,
                    setValue: setNewMechanism,
                    key: 'mechanisms' as const,
                    placeholder: 'أضف آلية تنفيذ ومتابعة...'
                  }
                ].map(section => (
                  <div key={section.key} className="bg-white p-4 rounded-2xl border border-[#E0D5C7] space-y-2.5">
                    <div className="font-black text-[#2B180D]">{section.label}</div>
                    <div className="flex gap-2">
                      <input
                        type="text"
                        value={section.value}
                        onChange={e => section.setValue(e.target.value)}
                        placeholder={section.placeholder}
                        className="flex-1 px-2.5 py-1.5 bg-[#FAF7F2] border border-[#D8C7B5] rounded-lg"
                      />
                      <button
                        type="button"
                        onClick={() => {
                          if (!section.value.trim()) return;
                          setDraft(prev => ({
                            ...prev,
                            [section.key]: [...prev[section.key], section.value.trim()]
                          }));
                          section.setValue('');
                        }}
                        className="px-3 py-1.5 rounded-lg bg-[#3E2718] text-white font-bold cursor-pointer"
                      >
                        إضافة
                      </button>
                    </div>
                    <ul className="space-y-1.5 max-h-32 overflow-y-auto">
                      {section.items.map((item, idx) => (
                        <li
                          key={idx}
                          className="flex items-start justify-between gap-2 p-2 rounded-lg bg-[#FAF7F2] border border-[#EFE6DC]"
                        >
                          <span className="leading-snug">{item}</span>
                          <button
                            type="button"
                            onClick={() =>
                              setDraft(prev => ({
                                ...prev,
                                [section.key]: prev[section.key].filter((_, i) => i !== idx)
                              }))
                            }
                            className="text-[#A24838] shrink-0 cursor-pointer"
                          >
                            <X className="w-3.5 h-3.5" />
                          </button>
                        </li>
                      ))}
                    </ul>
                  </div>
                ))}
              </div>

              {/* Signatures */}
              <div className="bg-white p-4 rounded-2xl border border-[#E0D5C7] space-y-3">
                <div className="font-black text-[#2B180D]">التوقيعات والاعتماد</div>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                  <input
                    type="text"
                    value={newSigName}
                    onChange={e => setNewSigName(e.target.value)}
                    placeholder="اسم الموقّع"
                    className="px-2.5 py-1.5 bg-[#FAF7F2] border border-[#D8C7B5] rounded-lg"
                  />
                  <input
                    type="text"
                    value={newSigTitle}
                    onChange={e => setNewSigTitle(e.target.value)}
                    placeholder="المسمى الوظيفي / الصفة"
                    className="px-2.5 py-1.5 bg-[#FAF7F2] border border-[#D8C7B5] rounded-lg"
                  />
                  <button
                    type="button"
                    onClick={() => {
                      if (!newSigName.trim()) return;
                      setDraft(prev => ({
                        ...prev,
                        signatures: [
                          ...prev.signatures,
                          {
                            id: `sig-${Date.now()}`,
                            name: newSigName.trim(),
                            title: newSigTitle.trim() || 'عضو لجنة التقويم',
                            signed: false
                          }
                        ]
                      }));
                      setNewSigName('');
                      setNewSigTitle('');
                    }}
                    className="px-3 py-1.5 rounded-lg bg-[#8A5832] text-white font-bold cursor-pointer"
                  >
                    + إضافة موقّع
                  </button>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {draft.signatures.map(sig => (
                    <div
                      key={sig.id}
                      className="flex items-center justify-between gap-2 p-2.5 rounded-xl bg-[#FAF7F2] border border-[#E0D5C7]"
                    >
                      <div>
                        <div className="font-bold text-[#2B180D]">{sig.name}</div>
                        <div className="text-[11px] text-[#7A6354]">{sig.title}</div>
                      </div>
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() =>
                            setDraft(prev => ({
                              ...prev,
                              signatures: prev.signatures.map(s =>
                                s.id === sig.id
                                  ? {
                                      ...s,
                                      signed: !s.signed,
                                      signedAt: !s.signed ? new Date().toISOString().slice(0, 10) : undefined
                                    }
                                  : s
                              )
                            }))
                          }
                          className={`px-2.5 py-1 rounded-lg font-bold text-[11px] cursor-pointer ${
                            sig.signed
                              ? 'bg-[#EBF3EC] text-[#3A5A40] border border-[#C5DEC9]'
                              : 'bg-white text-[#6B5344] border border-[#D8C7B5]'
                          }`}
                        >
                          {sig.signed ? 'موقّع ✓' : 'توقيع'}
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            setDraft(prev => ({
                              ...prev,
                              signatures: prev.signatures.filter(s => s.id !== sig.id)
                            }))
                          }
                          className="text-[#A24838] cursor-pointer"
                        >
                          <X className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {/* Instant Notification Dispatch Options */}
              <div className="bg-[#FAF0E4] p-4 rounded-2xl border border-[#E0CEBA] space-y-2.5">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                  <div className="font-black text-[#2B180D] flex items-center gap-1.5">
                    <BellRing className="w-4 h-4 text-[#8A5832]" />
                    <span>
                      {editingMeetingId
                        ? 'تنبيه فريق التقويم بتعديل بيانات أو موعد الاجتماع'
                        : 'إرسال تنبيه فوري لأعضاء الفريق بالموعد الجديد'}
                    </span>
                  </div>
                  <span className="text-[11px] font-bold text-[#6B5344] tabular-nums">
                    المستلمون: {draftRecipientResolution.recipientNames.length} عضو ·{' '}
                    {draftRecipientResolution.recipientEmails.length} بريد إلكتروني
                  </span>
                </div>

                {editingDiffPreview?.scheduleChanged && (
                  <div className="p-2.5 rounded-xl bg-white border border-[#D4B596] text-[11px] font-bold text-[#8A5832]">
                    تم رصد تعديل في الموعد أو المقر: {editingDiffPreview.changeDetails}
                  </div>
                )}

                <div className="flex flex-col sm:flex-row gap-3 pt-1">
                  <label className="flex items-center gap-2 cursor-pointer text-xs font-bold text-[#2B180D]">
                    <input
                      type="checkbox"
                      checked={notifyInAppOnSave}
                      onChange={e => setNotifyInAppOnSave(e.target.checked)}
                      className="rounded border-[#D8C7B5] text-[#3E2718]"
                    />
                    <span>إرسال تنبيه فوري داخل التطبيق (يظهر فوراً لجميع أعضاء الفريق)</span>
                  </label>

                  <label className="flex items-center gap-2 cursor-pointer text-xs font-bold text-[#2B180D]">
                    <input
                      type="checkbox"
                      checked={notifyEmailOnSave}
                      onChange={e => setNotifyEmailOnSave(e.target.checked)}
                      className="rounded border-[#D8C7B5] text-[#3E2718]"
                    />
                    <span>تجهيز إشعار البريد الإلكتروني للأعضاء عند الحفظ</span>
                  </label>
                </div>
              </div>

              <div className="flex items-center justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setIsEditorOpen(false)}
                  className="px-4 py-2.5 rounded-xl bg-[#E2D5C7] text-[#4A3222] font-bold text-xs cursor-pointer"
                >
                  إلغاء
                </button>
                <button
                  type="submit"
                  className="px-5 py-2.5 rounded-xl bg-[#3E2718] hover:bg-[#2B180D] text-[#FAF7F2] font-bold text-xs flex items-center gap-2 cursor-pointer"
                >
                  <Save className="w-4 h-4 text-[#E2B77D]" />
                  <span>
                    {editingMeetingId ? 'حفظ التعديلات وإرسال التنبيه' : 'حفظ الاجتماع وإرسال التنبيه'}
                  </span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Email Notification Dispatch & Preview Modal */}
      {emailModalNotif && (
        <div className="fixed inset-0 z-50 bg-[#2B180D]/80 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto">
          <div className="bg-[#FAF7F2] border border-[#DDD0C0] rounded-3xl max-w-2xl w-full p-6 shadow-2xl space-y-4 text-xs my-6">
            <div className="flex items-center justify-between pb-3 border-b border-[#E6DACD]">
              <div className="flex items-center gap-2">
                <div className="p-2 rounded-xl bg-[#FAF0E4] text-[#8A5832]">
                  <Mail className="w-4 h-4" />
                </div>
                <div>
                  <h4 className="font-black text-sm text-[#2B180D]">
                    إشعار البريد الإلكتروني والتنبيه الفوري للفريق
                  </h4>
                  <p className="text-[11px] text-[#7A6354]">{emailModalNotif.meetingTitle}</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setEmailModalNotif(null)}
                className="text-[#7A6354] hover:text-[#2B180D] cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="bg-white border border-[#E0D5C7] rounded-2xl p-4 space-y-3">
              <div>
                <div className="font-bold text-[#6B5344] mb-1">
                  عناوين البريد الإلكتروني المستلمة ({emailModalNotif.recipientEmails.length}):
                </div>
                <div className="p-2.5 rounded-xl bg-[#FAF7F2] border border-[#EFE6DC] font-mono text-[11px] text-[#2B180D] break-all">
                  {emailModalNotif.recipientEmails.length > 0
                    ? emailModalNotif.recipientEmails.join(' , ')
                    : 'لا توجد عناوين بريد مسجلة لأعضاء هذا الاجتماع حالياً (تم إرسال التنبيه داخل التطبيق).'}
                </div>
              </div>

              <div>
                <div className="font-bold text-[#6B5344] mb-1">موضوع الرسالة:</div>
                <div className="p-2.5 rounded-xl bg-[#FAF7F2] border border-[#EFE6DC] font-bold text-[#2B180D]">
                  {emailModalNotif.emailSubject}
                </div>
              </div>

              <div>
                <div className="font-bold text-[#6B5344] mb-1">نص الرسالة الرسمية:</div>
                <pre className="p-3 rounded-xl bg-[#FAF7F2] border border-[#EFE6DC] text-[#2B180D] whitespace-pre-wrap font-sans leading-relaxed max-h-60 overflow-y-auto">
                  {emailModalNotif.emailBody}
                </pre>
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => handleCopyNotificationEmail(emailModalNotif)}
                className="px-4 py-2.5 rounded-xl bg-white border border-[#D8C7B5] hover:border-[#8A5832] text-[#3E2718] font-bold text-xs inline-flex items-center gap-1.5 cursor-pointer"
              >
                {copiedNotifId === emailModalNotif.id ? (
                  <>
                    <Check className="w-4 h-4 text-[#3A5A40]" />
                    <span>تم نسخ الرسالة والعناوين</span>
                  </>
                ) : (
                  <>
                    <Copy className="w-4 h-4 text-[#8A5832]" />
                    <span>نسخ نص البريد</span>
                  </>
                )}
              </button>

              {emailModalNotif.recipientEmails.length > 0 && (
                <a
                  href={buildMailtoHref(
                    emailModalNotif.recipientEmails,
                    emailModalNotif.emailSubject,
                    emailModalNotif.emailBody
                  )}
                  className="px-5 py-2.5 rounded-xl bg-[#3E2718] hover:bg-[#2B1B10] text-[#FAF7F2] font-bold text-xs inline-flex items-center gap-2"
                >
                  <Send className="w-4 h-4 text-[#E2B77D]" />
                  <span>إرسال عبر تطبيق البريد الإلكتروني</span>
                </a>
              )}

              <button
                type="button"
                onClick={() => setEmailModalNotif(null)}
                className="px-4 py-2.5 rounded-xl bg-[#EDE3D6] text-[#4A3222] font-bold text-xs cursor-pointer"
              >
                إغلاق
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Decision Compliance Evaluation Modal (Evaluation Team Chair) */}
      {evaluatingMeeting && (
        <DecisionComplianceModal
          meeting={evaluatingMeeting}
          onClose={() => setEvaluatingMeeting(null)}
          onSaved={evaluation => {
            if (viewingMeeting?.id === evaluatingMeeting.id) {
              setViewingMeeting({
                ...viewingMeeting,
                decisionComplianceEval: evaluation
              });
            }
            setComplianceFeedbackBanner(
              `تم اعتماد وحفظ تقييم الالتزام لقرارات اجتماع «${evaluatingMeeting.title}» بنسبة أداء ${evaluation.overallScore}% (${evaluation.averageStars}/5) وتحديث لوحة البيانات.`
            );
            setTimeout(() => setComplianceFeedbackBanner(''), 6000);
          }}
        />
      )}

      {/* Electronic Signature Modal (Draw / Typed + Decision Verification) */}
      {signingTarget && (
        <MeetingESignatureModal
          meeting={signingTarget.meeting}
          initialSignatureId={signingTarget.signatureId}
          onClose={() => setSigningTarget(null)}
          onSaved={(nextSignatures, updatedSlot) => {
            if (viewingMeeting?.id === signingTarget.meeting.id) {
              setViewingMeeting({
                ...viewingMeeting,
                signatures: nextSignatures
              });
            }
            setSignatureFeedbackBanner(
              updatedSlot.signed
                ? `تم اعتماد التوقيع الإلكتروني للعضو «${updatedSlot.name}» على محضر «${signingTarget.meeting.title}» برمز التحقق ${updatedSlot.verificationCode || ''}.`
                : `تم إلغاء التوقيع الإلكتروني للعضو «${updatedSlot.name}» من محضر «${signingTarget.meeting.title}».`
            );
            setTimeout(() => setSignatureFeedbackBanner(''), 6000);
          }}
        />
      )}
    </div>
  );
};
