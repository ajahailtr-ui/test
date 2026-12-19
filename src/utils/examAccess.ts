import {
  DepartmentId,
  Exam,
  ExamSubmission,
  ExamTraineeRoleAssignment,
  TraineeExamRoleKey
} from '../types';
import { formatLevelLabel, formatShortLevelLabel } from './levels';

export function toLocalDateTimeInputValue(date: Date = new Date()): string {
  const pad = (n: number) => String(n).padStart(2, '0');
  const y = date.getFullYear();
  const m = pad(date.getMonth() + 1);
  const d = pad(date.getDate());
  const hh = pad(date.getHours());
  const mm = pad(date.getMinutes());
  return `${y}-${m}-${d}T${hh}:${mm}`;
}

export function normalizeTargetLevels(
  primaryLevel?: number,
  targetLevelNumbers?: number[]
): number[] {
  const raw = Array.isArray(targetLevelNumbers) && targetLevelNumbers.length > 0
    ? targetLevelNumbers
    : [primaryLevel ?? 1];
  const valid = Array.from(
    new Set(
      raw
        .map(n => Number(n))
        .filter(n => Number.isFinite(n) && n >= 1 && n <= 9)
    )
  ).sort((a, b) => a - b);
  return valid.length > 0 ? valid : [primaryLevel ?? 1];
}

export function getExamTargetLevels(
  exam: Pick<Exam, 'levelNumber' | 'targetLevelNumbers'>
): number[] {
  return normalizeTargetLevels(exam.levelNumber, exam.targetLevelNumbers);
}

export function isExamAssignedToLevel(
  exam: Pick<Exam, 'levelNumber' | 'targetLevelNumbers'>,
  levelNumber: number
): boolean {
  return getExamTargetLevels(exam).includes(levelNumber);
}

export function formatExamLevelsBadge(
  exam: Pick<Exam, 'levelNumber' | 'targetLevelNumbers'>
): string {
  const levels = getExamTargetLevels(exam);
  if (levels.length === 1) {
    return formatLevelLabel(levels[0]);
  }
  if (levels.length === 2) {
    return `${formatShortLevelLabel(levels[0])} + ${formatShortLevelLabel(levels[1])}`;
  }
  return `${levels.slice(0, 2).map(formatShortLevelLabel).join('، ')} (+${levels.length - 2})`;
}

export function formatExamLevelsFull(
  exam: Pick<Exam, 'levelNumber' | 'targetLevelNumbers'>
): string {
  return getExamTargetLevels(exam).map(formatLevelLabel).join(' ، ');
}

export function isExamTargetedToTrainee(
  exam: Exam,
  trainee: {
    id: string;
    departmentId?: DepartmentId;
    levelNumber?: number;
  }
): boolean {
  const traineeDept = trainee.departmentId || 'civil';
  if (exam.departmentId !== traineeDept) {
    return false;
  }
  if (exam.traineeRoles?.some(r => r.traineeId === trainee.id)) {
    return true;
  }
  const traineeLevel = trainee.levelNumber ?? (traineeDept === 'bridging' ? 9 : 1);
  return isExamAssignedToLevel(exam, traineeLevel);
}

export interface TraineeExamRoleMeta {
  key: TraineeExamRoleKey;
  label: string;
  description: string;
  badgeClass: string;
}

export const TRAINEE_EXAM_ROLE_OPTIONS: TraineeExamRoleMeta[] = [
  {
    key: 'primary_examinee',
    label: 'مختبر أساسي',
    description: 'متقدم رسمي للاختبار وتُحتسب درجته في السجل الأكاديمي الأساسي.',
    badgeClass: 'bg-[#EBF3EC] text-[#2C4A32] border-[#C5DEC9]'
  },
  {
    key: 'retake_candidate',
    label: 'مختبر إعادة / تكميلي',
    description: 'مسند له دور الإعادة أو الاختبار التكميلي مع إتاحة محاولات إضافية.',
    badgeClass: 'bg-[#FAF0E4] text-[#8A5832] border-[#E0CEBA]'
  },
  {
    key: 'practice_trainee',
    label: 'مختبر تدريبي / تأهيلي',
    description: 'يخوض الاختبار للتدريب والمراجعة والتأهيل المستمر.',
    badgeClass: 'bg-sky-50 text-sky-900 border-sky-200'
  },
  {
    key: 'group_coordinator',
    label: 'منسق / قائد مجموعة الاختبار',
    description: 'منسق مجموعة المتدربين في القاعة والمسؤول عن متابعة التنظيم والجاهزية.',
    badgeClass: 'bg-violet-50 text-violet-900 border-violet-200'
  },
  {
    key: 'observer_trainee',
    label: 'مراقب ومراجع متدرب',
    description: 'مشارك للاطلاع والمراجعة ضمن مهام متابعة جودة الاختبار.',
    badgeClass: 'bg-amber-50 text-amber-900 border-amber-200'
  }
];

export function getTraineeExamRoleMeta(role?: TraineeExamRoleKey): TraineeExamRoleMeta {
  return (
    TRAINEE_EXAM_ROLE_OPTIONS.find(r => r.key === role) ||
    TRAINEE_EXAM_ROLE_OPTIONS[0]
  );
}

export function getTraineeExamRoleAssignment(
  exam: Exam,
  traineeId: string
): ExamTraineeRoleAssignment | undefined {
  return exam.traineeRoles?.find(r => r.traineeId === traineeId);
}

/**
 * Safely parses datetime-local strings ("YYYY-MM-DDTHH:mm") as local browser time
 * as well as full ISO strings ("YYYY-MM-DDTHH:mm:ss.sssZ") or date-only ("YYYY-MM-DD").
 */
export function parseExamStartTimestamp(startDate?: string): number | null {
  if (!startDate || !startDate.trim()) return null;
  const trimmed = startDate.trim();

  // Exact YYYY-MM-DDTHH:mm without timezone -> parse as local time
  const localDtMatch = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})$/.exec(trimmed);
  if (localDtMatch) {
    const [, y, m, d, hh, mm] = localDtMatch;
    const dt = new Date(
      Number(y),
      Number(m) - 1,
      Number(d),
      Number(hh),
      Number(mm),
      0,
      0
    );
    return Number.isNaN(dt.getTime()) ? null : dt.getTime();
  }

  // Exact YYYY-MM-DD -> start of that local day
  const dateOnlyMatch = /^(\d{4})-(\d{2})-(\d{2})$/.exec(trimmed);
  if (dateOnlyMatch) {
    const [, y, m, d] = dateOnlyMatch;
    const dt = new Date(Number(y), Number(m) - 1, Number(d), 0, 0, 0, 0);
    return Number.isNaN(dt.getTime()) ? null : dt.getTime();
  }

  const parsed = Date.parse(trimmed);
  return Number.isNaN(parsed) ? null : parsed;
}

export function formatExamStartDateAr(startDate?: string): string {
  const ts = parseExamStartTimestamp(startDate);
  if (!ts) return 'غير محدد (متاح فوراً)';
  try {
    return new Intl.DateTimeFormat('ar-SA', {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    }).format(new Date(ts));
  } catch {
    return new Date(ts).toLocaleString('ar-SA');
  }
}

export function formatRemainingUntilStart(startTs: number, nowMs = Date.now()): string {
  const diffMs = startTs - nowMs;
  if (diffMs <= 0) return 'متاح الآن';
  const totalMinutes = Math.ceil(diffMs / 60000);
  const days = Math.floor(totalMinutes / (60 * 24));
  const hours = Math.floor((totalMinutes % (60 * 24)) / 60);
  const mins = totalMinutes % 60;

  if (days > 0) {
    return `يفتح بعد ${days} يوم${hours > 0 ? ` و${hours} ساعة` : ''}`;
  }
  if (hours > 0) {
    return `يفتح بعد ${hours} ساعة${mins > 0 ? ` و${mins} دقيقة` : ''}`;
  }
  return `يفتح بعد ${mins} دقيقة`;
}

export interface ExamScheduleStatus {
  startTimestamp: number | null;
  isFutureScheduled: boolean;
  isAvailableNow: boolean;
  scheduleTiming: 'future' | 'current' | 'past';
  scheduleTimingLabel: string;
  formattedStartDate: string;
  countdownLabel: string;
}

export function getExamScheduleStatus(
  exam: Exam,
  nowMs = Date.now()
): ExamScheduleStatus {
  const startTimestamp = parseExamStartTimestamp(exam.startDate);
  const isFutureScheduled = Boolean(startTimestamp !== null && startTimestamp > nowMs);
  const isAvailableNow = !isFutureScheduled;
  const formattedStartDate = formatExamStartDateAr(exam.startDate);
  const countdownLabel =
    isFutureScheduled && startTimestamp
      ? formatRemainingUntilStart(startTimestamp, nowMs)
      : 'متاح للتقديم الآن';

  let scheduleTiming: 'future' | 'current' | 'past' = 'current';
  let scheduleTimingLabel = 'تاريخ حالي (متاح الآن)';

  if (isFutureScheduled) {
    scheduleTiming = 'future';
    scheduleTimingLabel = 'تاريخ قادم';
  } else if (startTimestamp !== null) {
    const startDateObj = new Date(startTimestamp);
    const nowDateObj = new Date(nowMs);
    const isSameDay =
      startDateObj.getFullYear() === nowDateObj.getFullYear() &&
      startDateObj.getMonth() === nowDateObj.getMonth() &&
      startDateObj.getDate() === nowDateObj.getDate();
    if (!isSameDay && nowMs - startTimestamp > 86400000) {
      scheduleTiming = 'past';
      scheduleTimingLabel = 'تاريخ سابق (متاح)';
    }
  }

  return {
    startTimestamp,
    isFutureScheduled,
    isAvailableNow,
    scheduleTiming,
    scheduleTimingLabel,
    formattedStartDate,
    countdownLabel
  };
}

export interface ExamAttemptAllowance {
  usedAttempts: number;
  maxAttempts: number; // 0 = unlimited
  allowMultipleAttempts: boolean;
  canStartAttempt: boolean;
  remainingAttempts: number | null; // null = unlimited
  statusText: string;
}

export function getTraineeAttemptAllowance(
  exam: Exam,
  submissions: ExamSubmission[],
  traineeId: string,
  nowMs = Date.now()
): ExamAttemptAllowance {
  const schedule = getExamScheduleStatus(exam, nowMs);
  const traineeSubs = submissions.filter(
    s => s.examId === exam.id && s.traineeId === traineeId
  );
  const usedAttempts = traineeSubs.length;
  const roleAssignment = getTraineeExamRoleAssignment(exam, traineeId);

  // Multiple attempts enabled by default across exams unless explicitly disabled
  const allowMultipleAttempts =
    exam.allowMultipleAttempts !== false || roleAssignment?.role === 'retake_candidate';
  const configuredMax = exam.maxAttempts ?? 0; // 0 = unlimited

  const effectiveMax = !allowMultipleAttempts
    ? 1
    : configuredMax > 0
    ? roleAssignment?.role === 'retake_candidate'
      ? configuredMax + 1
      : configuredMax
    : 0;

  const isPublished = exam.status === 'published';
  const hasAttemptsLeft = effectiveMax === 0 || usedAttempts < effectiveMax;
  const canStartAttempt = isPublished && schedule.isAvailableNow && hasAttemptsLeft;
  const remainingAttempts =
    effectiveMax === 0 ? null : Math.max(0, effectiveMax - usedAttempts);

  let statusText = 'محاولات متعددة مفتوحة';
  if (!isPublished) {
    statusText = 'الاختبار غير منشور حالياً';
  } else if (schedule.isFutureScheduled) {
    statusText = `متاح بداية من ${schedule.formattedStartDate}`;
  } else if (effectiveMax === 0) {
    statusText =
      usedAttempts > 0
        ? `محاولات مفتوحة (قدّمت ${usedAttempts})`
        : 'محاولات متعددة مفتوحة';
  } else if (!hasAttemptsLeft) {
    statusText = `استنفدت المحاولات (${usedAttempts} / ${effectiveMax})`;
  } else {
    statusText = `متبقٍ ${remainingAttempts} من ${effectiveMax} محاولة`;
  }

  return {
    usedAttempts,
    maxAttempts: effectiveMax,
    allowMultipleAttempts,
    canStartAttempt,
    remainingAttempts,
    statusText
  };
}
