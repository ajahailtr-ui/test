import { DepartmentInfo } from '../data/initialData';
import {
  ArchivedMeetingRecord,
  AutoArchiveConfig,
  DepartmentId,
  EvaluationMeeting
} from '../types';

export const DEFAULT_AUTO_ARCHIVE_CONFIG: AutoArchiveConfig = {
  enabled: true,
  archivePastApprovedAndHeld: true,
  archiveFullySignedCurrent: true,
  archivePastScheduledAfterDays: 7
};

export const AUTO_ARCHIVE_CONFIG_STORAGE_KEY = 'aja_eval_meetings_auto_archive_cfg_v1';

export function loadAutoArchiveConfig(): AutoArchiveConfig {
  try {
    const raw = localStorage.getItem(AUTO_ARCHIVE_CONFIG_STORAGE_KEY);
    if (!raw) return DEFAULT_AUTO_ARCHIVE_CONFIG;
    const parsed = JSON.parse(raw) as Partial<AutoArchiveConfig>;
    return {
      enabled: parsed.enabled ?? DEFAULT_AUTO_ARCHIVE_CONFIG.enabled,
      archivePastApprovedAndHeld:
        parsed.archivePastApprovedAndHeld ?? DEFAULT_AUTO_ARCHIVE_CONFIG.archivePastApprovedAndHeld,
      archiveFullySignedCurrent:
        parsed.archiveFullySignedCurrent ?? DEFAULT_AUTO_ARCHIVE_CONFIG.archiveFullySignedCurrent,
      archivePastScheduledAfterDays:
        typeof parsed.archivePastScheduledAfterDays === 'number'
          ? parsed.archivePastScheduledAfterDays
          : DEFAULT_AUTO_ARCHIVE_CONFIG.archivePastScheduledAfterDays
    };
  } catch {
    return DEFAULT_AUTO_ARCHIVE_CONFIG;
  }
}

export function saveAutoArchiveConfig(config: AutoArchiveConfig): void {
  try {
    localStorage.setItem(AUTO_ARCHIVE_CONFIG_STORAGE_KEY, JSON.stringify(config));
  } catch {
    // Ignore storage quota issues
  }
}

export function getTodayLocalYMD(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function diffDaysBetweenYMD(laterYMD: string, earlierYMD: string): number {
  const a = new Date(`${laterYMD}T00:00:00Z`).getTime();
  const b = new Date(`${earlierYMD}T00:00:00Z`).getTime();
  if (Number.isNaN(a) || Number.isNaN(b)) return 0;
  return Math.floor((a - b) / (1000 * 60 * 60 * 24));
}

export function evaluateMeetingAutoArchiveEligibility(
  meeting: EvaluationMeeting,
  config: AutoArchiveConfig,
  todayYMD = getTodayLocalYMD()
): { eligible: boolean; reason: string } {
  if (!config.enabled) {
    return { eligible: false, reason: '' };
  }
  if (meeting.skipAutoArchive) {
    return { eligible: false, reason: '' };
  }
  if (!meeting.date) {
    return { eligible: false, reason: '' };
  }

  const isPastDate = meeting.date < todayYMD;
  const isTodayOrPast = meeting.date <= todayYMD;

  if (
    isPastDate &&
    config.archivePastApprovedAndHeld &&
    (meeting.status === 'معتمد' || meeting.status === 'منعقد')
  ) {
    return {
      eligible: true,
      reason:
        meeting.status === 'معتمد'
          ? 'أرشفة تلقائية — اجتماع معتمد ومنتهي التاريخ'
          : 'أرشفة تلقائية — اجتماع منعقد ومنتهي التاريخ'
    };
  }

  if (
    config.archiveFullySignedCurrent &&
    isTodayOrPast &&
    meeting.status === 'معتمد' &&
    meeting.signatures.length > 0 &&
    meeting.signatures.every(s => s.signed)
  ) {
    return {
      eligible: true,
      reason: 'أرشفة تلقائية — اجتماع معتمد ومكتمل التوقيعات'
    };
  }

  if (
    isPastDate &&
    meeting.status === 'مجدول' &&
    config.archivePastScheduledAfterDays > 0
  ) {
    const overdueDays = diffDaysBetweenYMD(todayYMD, meeting.date);
    if (overdueDays >= config.archivePastScheduledAfterDays) {
      return {
        eligible: true,
        reason: `أرشفة تلقائية — انتهى الموعد المحدد منذ ${overdueDays} يوم`
      };
    }
  }

  return { eligible: false, reason: '' };
}

export function buildArchivedMeetingRecord(
  meeting: EvaluationMeeting,
  mode: 'auto' | 'manual',
  reason: string,
  actorName?: string
): ArchivedMeetingRecord {
  const { skipAutoArchive: _ignored, ...rest } = meeting;
  return {
    ...rest,
    archivedAt: new Date().toISOString().slice(0, 19),
    archiveMode: mode,
    archiveReason: (
      reason ||
      (mode === 'auto'
        ? 'أرشفة تلقائية لانتهاء الاجتماع والقرارات'
        : 'أرشفة يدوية للسجل')
    ).slice(0, 290),
    archivedBy: (actorName || (mode === 'auto' ? 'نظام الأرشفة التلقائي' : 'إدارة المعهد')).slice(
      0,
      190
    ),
    originalCreatedAt: (meeting.createdAt || meeting.date || getTodayLocalYMD()).slice(0, 60)
  };
}

export function buildActiveMeetingFromArchive(
  archived: ArchivedMeetingRecord,
  skipAutoArchive = true
): EvaluationMeeting {
  const {
    archivedAt: _a,
    archiveMode: _b,
    archiveReason: _c,
    archivedBy: _d,
    originalCreatedAt,
    ...rest
  } = archived;

  return {
    ...rest,
    createdAt: originalCreatedAt || rest.createdAt || getTodayLocalYMD(),
    skipAutoArchive
  };
}

const DEPT_KEYWORDS: Record<DepartmentId, string[]> = {
  civil: ['إنشاءات', 'الإنشاءات المدنية', 'تشييد', 'خرسانة', 'civil'],
  surveying: ['مساحة', 'المساحة', 'جيوديس', 'gis', 'surveying'],
  software: ['برمجيات', 'الحاسب', 'حاسب', 'خوارزميات', 'software'],
  medical: ['أجهزة طبية', 'الأجهزة الطبية', 'طبي', 'medical'],
  bridging: ['تجسيري', 'التجسير', 'تكميلي', 'التكميلى', 'bridging']
};

export function resolveMeetingDepartmentIds(meeting: EvaluationMeeting): DepartmentId[] {
  const matched = new Set<DepartmentId>();

  if (meeting.departmentId && meeting.departmentId !== 'all') {
    matched.add(meeting.departmentId);
  }

  const haystack = [
    meeting.title,
    meeting.committeeName,
    meeting.minutesSummary,
    ...(meeting.teamMembers || []).map(m => `${m.department || ''} ${m.role || ''}`),
    ...(meeting.decisions || [])
  ]
    .join(' ')
    .toLowerCase();

  (Object.keys(DEPT_KEYWORDS) as DepartmentId[]).forEach(deptId => {
    if (DEPT_KEYWORDS[deptId].some(kw => haystack.includes(kw.toLowerCase()))) {
      matched.add(deptId);
    }
  });

  return Array.from(matched);
}

export function doesMeetingMatchDepartmentFilter(
  meeting: EvaluationMeeting,
  deptFilter: DepartmentId | 'all' | 'general'
): boolean {
  if (deptFilter === 'all') return true;
  if (deptFilter === 'general') {
    return !meeting.departmentId || meeting.departmentId === 'all';
  }
  if (meeting.departmentId === deptFilter) return true;
  if (meeting.departmentId === 'all') return true;
  return resolveMeetingDepartmentIds(meeting).includes(deptFilter);
}

export function getMeetingDepartmentLabel(
  meeting: EvaluationMeeting,
  departments: DepartmentInfo[]
): string {
  if (meeting.departmentId && meeting.departmentId !== 'all') {
    const found = departments.find(d => d.id === meeting.departmentId);
    if (found) return found.name;
  }
  const resolved = resolveMeetingDepartmentIds(meeting);
  if (resolved.length === 1) {
    const found = departments.find(d => d.id === resolved[0]);
    if (found) return found.name;
  }
  if (resolved.length > 1 && resolved.length < departments.length) {
    return resolved
      .slice(0, 2)
      .map(id => departments.find(d => d.id === id)?.name || id)
      .join(' · ');
  }
  return 'عام — كافة الأقسام';
}

export type DecisionKeywordMatchMode = 'any' | 'all';
export type ArchiveDateTarget = 'meeting' | 'archive';

export function normalizeArabicSearchText(text: string): string {
  return (text || '')
    .toLowerCase()
    .replace(/[\u064B-\u065F\u0670]/g, '') // strip Arabic diacritics
    .replace(/[أإآ]/g, 'ا')
    .replace(/ى/g, 'ي')
    .replace(/ة/g, 'ه')
    .trim();
}

export function parseDecisionKeywords(
  rawInput: string,
  pinnedTags: string[] = []
): string[] {
  const tokensFromInput = rawInput
    .split(/[،,;]+|\s{2,}/)
    .map(t => t.trim())
    .filter(Boolean);

  // Also split single spaces if multiple words typed without commas, while keeping pinned tags intact
  const expandedInputTokens: string[] = [];
  tokensFromInput.forEach(token => {
    const words = token.split(/\s+/).map(w => w.trim()).filter(Boolean);
    words.forEach(w => expandedInputTokens.push(w));
  });

  const seen = new Set<string>();
  const result: string[] = [];

  [...pinnedTags, ...expandedInputTokens].forEach(term => {
    const cleaned = term.trim();
    const norm = normalizeArabicSearchText(cleaned);
    if (!norm || seen.has(norm)) return;
    seen.add(norm);
    result.push(cleaned);
  });

  return result;
}

export function doesDecisionMatchKeywords(
  decisionText: string,
  keywords: string[],
  mode: DecisionKeywordMatchMode = 'any'
): boolean {
  if (keywords.length === 0) return true;
  const normalizedDecision = normalizeArabicSearchText(decisionText);
  if (mode === 'all') {
    return keywords.every(kw => normalizedDecision.includes(normalizeArabicSearchText(kw)));
  }
  return keywords.some(kw => normalizedDecision.includes(normalizeArabicSearchText(kw)));
}

const ARABIC_STOP_WORDS = new Set([
  'في', 'من', 'على', 'الى', 'إلى', 'عن', 'مع', 'ان', 'أن', 'او', 'أو', 'و',
  'التي', 'الذي', 'الذين', 'تم', 'قبل', 'بعد', 'كافه', 'كافة', 'جميع', 'عبر',
  'خلال', 'كل', 'بين', 'لكل', 'وفق', 'حول', 'هذه', 'هذا', 'تلك', 'ذلك',
  'بناء', 'علي', 'لها', 'له', 'بها', 'به', 'منها', 'منه', 'ضمن', 'بما', 'حتي', 'حتى'
]);

export function extractSuggestedDecisionKeywords(
  meetings: ArchivedMeetingRecord[],
  limit = 8
): Array<{ word: string; count: number }> {
  const counts = new Map<string, { display: string; count: number }>();

  meetings.forEach(meeting => {
    (meeting.decisions || []).forEach(dec => {
      const seenInDecision = new Set<string>();
      const rawWords = dec
        .replace(/[^\p{L}\p{N}\s-]/gu, ' ')
        .split(/\s+/)
        .map(w => w.trim())
        .filter(w => w.length >= 3);

      rawWords.forEach(rawWord => {
        const norm = normalizeArabicSearchText(rawWord);
        if (norm.length < 3 || ARABIC_STOP_WORDS.has(norm) || /^\d+$/.test(norm)) return;
        if (seenInDecision.has(norm)) return;
        seenInDecision.add(norm);

        const existing = counts.get(norm);
        if (existing) {
          existing.count += 1;
        } else {
          counts.set(norm, { display: rawWord, count: 1 });
        }
      });
    });
  });

  return Array.from(counts.values())
    .sort((a, b) => b.count - a.count || a.display.localeCompare(b.display, 'ar'))
    .slice(0, limit)
    .map(item => ({ word: item.display, count: item.count }));
}

