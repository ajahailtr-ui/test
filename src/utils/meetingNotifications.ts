import {
  EvaluationMeeting,
  MeetingMember,
  MeetingNotification,
  MeetingNotificationEventType,
  User
} from '../types';

export function normalizeArabicPersonName(name: string): string {
  return (name || '')
    .replace(/^(د\.|م\.|أ\.|أ\.د\.|المهندس|الدكتور|الأستاذ)\s+/g, '')
    .replace(/\s+/g, ' ')
    .trim()
    .toLowerCase();
}

export function matchStaffUserForMember(member: MeetingMember, users: User[]): User | undefined {
  if (member.userId) {
    const byId = users.find(u => u.id === member.userId);
    if (byId) return byId;
  }
  if (member.email) {
    const lower = member.email.trim().toLowerCase();
    const byEmail = users.find(u => u.email.toLowerCase() === lower);
    if (byEmail) return byEmail;
  }
  const normalizedMemberName = normalizeArabicPersonName(member.name);
  if (!normalizedMemberName) return undefined;
  return users.find(u => normalizeArabicPersonName(u.name) === normalizedMemberName);
}

export function resolveMeetingRecipients(
  teamMembers: MeetingMember[],
  users: User[]
): {
  recipientUserIds: string[];
  recipientNames: string[];
  recipientEmails: string[];
  resolvedMembers: MeetingMember[];
} {
  const userIds = new Set<string>();
  const names = new Set<string>();
  const emails = new Set<string>();

  const resolvedMembers = (teamMembers || []).map(member => {
    const matched = matchStaffUserForMember(member, users);
    const resolvedEmail = (member.email || matched?.email || '').trim();
    const resolvedUserId = member.userId || matched?.id;

    if (resolvedUserId) userIds.add(resolvedUserId);
    if (member.name?.trim()) names.add(member.name.trim());
    if (resolvedEmail) emails.add(resolvedEmail);

    return {
      ...member,
      ...(resolvedUserId ? { userId: resolvedUserId } : {}),
      ...(resolvedEmail ? { email: resolvedEmail } : {})
    };
  });

  // Always include institute evaluation leadership if team members list is empty
  if (names.size === 0) {
    users
      .filter(u => u.role === 'admin')
      .forEach(admin => {
        userIds.add(admin.id);
        names.add(admin.name);
        if (admin.email) emails.add(admin.email);
      });
  }

  return {
    recipientUserIds: Array.from(userIds).slice(0, 50),
    recipientNames: Array.from(names).slice(0, 50),
    recipientEmails: Array.from(emails).slice(0, 50),
    resolvedMembers
  };
}

export function detectMeetingScheduleDiff(
  prev: EvaluationMeeting,
  next: Omit<EvaluationMeeting, 'id' | 'createdAt'>
): {
  scheduleChanged: boolean;
  anyImportantChanged: boolean;
  eventType: MeetingNotificationEventType;
  changeDetails: string;
} {
  const diffs: string[] = [];
  let scheduleChanged = false;

  if (prev.date !== next.date) {
    scheduleChanged = true;
    diffs.push(`تاريخ الاجتماع: من ${prev.date} إلى ${next.date}`);
  }
  if ((prev.hijriDate || '') !== (next.hijriDate || '') && (prev.hijriDate || next.hijriDate)) {
    scheduleChanged = true;
    diffs.push(`التاريخ الهجري: من ${prev.hijriDate || '—'} إلى ${next.hijriDate || '—'}`);
  }
  if (prev.time !== next.time) {
    scheduleChanged = true;
    diffs.push(`الوقت: من "${prev.time}" إلى "${next.time}"`);
  }
  if (prev.location !== next.location) {
    scheduleChanged = true;
    diffs.push(`المقر: من "${prev.location}" إلى "${next.location}"`);
  }
  if (prev.status !== next.status) {
    diffs.push(`الحالة: من "${prev.status}" إلى "${next.status}"`);
  }
  if (prev.title.trim() !== next.title.trim()) {
    diffs.push(`العنوان: تم التحديث إلى "${next.title.trim()}"`);
  }

  return {
    scheduleChanged,
    anyImportantChanged: scheduleChanged || diffs.length > 0,
    eventType: scheduleChanged ? 'rescheduled' : 'updated',
    changeDetails: diffs.join(' · ').slice(0, 1450)
  };
}

export function buildMeetingNotificationPayload(params: {
  meeting: Pick<
    EvaluationMeeting,
    | 'id'
    | 'title'
    | 'committeeName'
    | 'date'
    | 'hijriDate'
    | 'time'
    | 'location'
    | 'meetingType'
    | 'teamMembers'
    | 'objectives'
  >;
  eventType: MeetingNotificationEventType;
  changeDetails?: string;
  channels: { inApp: boolean; emailPrepared: boolean };
  users: User[];
  createdBy: string;
}): Omit<MeetingNotification, 'id' | 'createdAt'> {
  const { meeting, eventType, changeDetails, channels, users, createdBy } = params;
  const { recipientUserIds, recipientNames, recipientEmails } = resolveMeetingRecipients(
    meeting.teamMembers || [],
    users
  );

  const eventLabel =
    eventType === 'created'
      ? 'تحديد موعد اجتماع جديد'
      : eventType === 'rescheduled'
      ? 'تعديل موعد اجتماع قائم'
      : eventType === 'reminder'
      ? 'تذكير فوري بموعد اجتماع'
      : 'تحديث بيانات اجتماع';

  const summaryBase =
    eventType === 'created'
      ? `تم تحديد موعد اجتماع جديد (${meeting.meetingType}) بعنوان "${meeting.title}" بتاريخ ${meeting.date} الساعة ${meeting.time}.`
      : eventType === 'rescheduled'
      ? `تم تعديل موعد اجتماع "${meeting.title}" ليصبح بتاريخ ${meeting.date} الساعة ${meeting.time} (${meeting.location}).`
      : eventType === 'reminder'
      ? `تذكير بحضور اجتماع "${meeting.title}" بتاريخ ${meeting.date} الساعة ${meeting.time} في ${meeting.location}.`
      : `تم تحديث محضر وبيانات اجتماع "${meeting.title}" بتاريخ ${meeting.date}.`;

  const emailSubject = `[معهد أجا العالي للتدريب] ${eventLabel}: ${meeting.title}`.slice(0, 290);

  const objectivesLines =
    meeting.objectives && meeting.objectives.length > 0
      ? `\nأبرز الأهداف:\n${meeting.objectives
          .slice(0, 5)
          .map((o, i) => `${i + 1}. ${o}`)
          .join('\n')}`
      : '';

  const changeSection = changeDetails ? `\nالتعديلات المسجلة:\n${changeDetails}\n` : '';

  const emailBody = [
    `السلام عليكم ورحمة الله وبركاته،`,
    ``,
    `السادة أعضاء ${meeting.committeeName} الموقرين،`,
    `تحية طيبة وبعد،،`,
    ``,
    summaryBase,
    changeSection,
    `تفاصيل الاجتماع:`,
    `- العنوان: ${meeting.title}`,
    `- اللجنة: ${meeting.committeeName} (${meeting.meetingType})`,
    `- التاريخ: ${meeting.date}${meeting.hijriDate ? ` (${meeting.hijriDate})` : ''}`,
    `- الوقت: ${meeting.time}`,
    `- المقر / القاعة: ${meeting.location}`,
    objectivesLines,
    ``,
    `يرجى الاطلاع وتأكيد الحضور عبر بوابة عمليات التقويم في بيئة الاختبارات الرقمية الذكية.`,
    `مع خالص التقدير،`,
    `${createdBy || 'إدارة معهد أجا العالي للتدريب'}`
  ]
    .filter(line => line !== undefined)
    .join('\n')
    .slice(0, 4800);

  return {
    meetingId: meeting.id,
    meetingTitle: meeting.title.slice(0, 290),
    committeeName: meeting.committeeName.slice(0, 190),
    eventType,
    summary: summaryBase.slice(0, 950),
    ...(changeDetails ? { changeDetails: changeDetails.slice(0, 1450) } : {}),
    meetingDate: meeting.date.slice(0, 60),
    ...(meeting.hijriDate ? { meetingHijriDate: meeting.hijriDate.slice(0, 60) } : {}),
    meetingTime: (meeting.time || '—').slice(0, 60),
    meetingLocation: (meeting.location || 'مقر المعهد').slice(0, 290),
    recipientUserIds,
    recipientNames,
    recipientEmails,
    readByUserIds: [],
    channels,
    emailSubject,
    emailBody,
    createdBy: (createdBy || 'إدارة المعهد').slice(0, 190)
  };
}

export function buildMailtoHref(emails: string[], subject: string, body: string): string {
  const validEmails = (emails || []).map(e => e.trim()).filter(e => e.includes('@'));
  const toPart = encodeURIComponent(validEmails.join(','));
  const query = `subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
  return `mailto:${toPart}?${query}`;
}

export function isUserTargetedByNotification(
  notif: MeetingNotification,
  user: User
): boolean {
  if (user.role === 'admin') return true;
  if (notif.recipientUserIds.includes(user.id)) return true;
  const userEmailLower = (user.email || '').trim().toLowerCase();
  if (userEmailLower && notif.recipientEmails.some(e => e.trim().toLowerCase() === userEmailLower)) {
    return true;
  }
  const normalizedUserName = normalizeArabicPersonName(user.name);
  return notif.recipientNames.some(
    n => normalizeArabicPersonName(n) === normalizedUserName
  );
}
