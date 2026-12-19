import React, { useMemo, useState } from 'react';
import {
  Archive,
  ArchiveRestore,
  Award,
  Building2,
  Calendar,
  CheckCircle2,
  Eye,
  Filter,
  ListChecks,
  PenTool,
  Plus,
  RefreshCw,
  RotateCcw,
  Search,
  Settings2,
  ShieldAlert,
  SlidersHorizontal,
  Star,
  Tag,
  Trash2,
  X
} from 'lucide-react';
import { useApp } from '../../../context/AppContext';
import { ArchivedMeetingRecord, DepartmentId } from '../../../types';
import {
  ArchiveDateTarget,
  DecisionKeywordMatchMode,
  doesDecisionMatchKeywords,
  doesMeetingMatchDepartmentFilter,
  extractSuggestedDecisionKeywords,
  getMeetingDepartmentLabel,
  getTodayLocalYMD,
  normalizeArabicSearchText,
  parseDecisionKeywords
} from '../../../utils/meetingArchiving';

interface EvaluationMeetingsArchivePanelProps {
  onViewMeeting: (meeting: ArchivedMeetingRecord) => void;
  onRestoredMeeting: (title: string) => void;
  onEvaluateCompliance?: (meeting: ArchivedMeetingRecord) => void;
  onSignMeeting?: (meeting: ArchivedMeetingRecord) => void;
}

type ArchiveSubView = 'meetings' | 'decisions';
type DatePreset = 'all' | '30d' | '90d' | 'this_month' | 'this_year';

function escapeRegexLiteral(str: string): string {
  return str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function buildArabicFlexiblePattern(term: string): string {
  const escaped = escapeRegexLiteral(term.trim());
  return escaped
    .replace(/[أإآا]/g, '[أإآا]')
    .replace(/[ىي]/g, '[ىي]')
    .replace(/[ةه]/g, '[ةه]');
}

const HighlightedText: React.FC<{ text: string; terms: string[] }> = ({ text, terms }) => {
  const validTerms = useMemo(
    () =>
      Array.from(new Set(terms.map(t => t.trim()).filter(Boolean))).sort(
        (a, b) => b.length - a.length
      ),
    [terms]
  );

  if (!text || validTerms.length === 0) {
    return <>{text}</>;
  }

  const pattern = validTerms.map(buildArabicFlexiblePattern).filter(Boolean).join('|');
  if (!pattern) return <>{text}</>;

  const regex = new RegExp(`(${pattern})`, 'gi');
  const parts = text.split(regex);

  return (
    <>
      {parts.map((part, idx) =>
        idx % 2 === 1 ? (
          <mark
            key={`${idx}-${part}`}
            className="bg-[#F4DFBA] text-[#2B180D] px-1 py-0.5 rounded font-black"
          >
            {part}
          </mark>
        ) : (
          <React.Fragment key={idx}>{part}</React.Fragment>
        )
      )}
    </>
  );
};

export const EvaluationMeetingsArchivePanel: React.FC<EvaluationMeetingsArchivePanelProps> = ({
  onViewMeeting,
  onRestoredMeeting,
  onEvaluateCompliance,
  onSignMeeting
}) => {
  const {
    archivedMeetings,
    departments,
    autoArchiveConfig,
    updateAutoArchiveConfig,
    runAutoArchiveNow,
    restoreArchivedMeeting,
    deleteArchivedMeeting
  } = useApp();

  const [subView, setSubView] = useState<ArchiveSubView>('meetings');

  // Advanced Search Bar state
  const [searchQuery, setSearchQuery] = useState('');
  const [decisionKeywordInput, setDecisionKeywordInput] = useState('');
  const [decisionKeywordTags, setDecisionKeywordTags] = useState<string[]>([]);
  const [decisionMatchMode, setDecisionMatchMode] = useState<DecisionKeywordMatchMode>('any');
  const [deptFilter, setDeptFilter] = useState<DepartmentId | 'all' | 'general'>('all');
  const [dateTarget, setDateTarget] = useState<ArchiveDateTarget>('meeting');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');
  const [activePreset, setActivePreset] = useState<DatePreset>('all');
  const [archiveModeFilter, setArchiveModeFilter] = useState<'all' | 'auto' | 'manual'>('all');

  const [isSettingsOpen, setIsSettingsOpen] = useState(false);
  const [actionBanner, setActionBanner] = useState('');
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const activeDecisionKeywords = useMemo(
    () => parseDecisionKeywords(decisionKeywordInput, decisionKeywordTags),
    [decisionKeywordInput, decisionKeywordTags]
  );

  const suggestedDecisionKeywords = useMemo(
    () => extractSuggestedDecisionKeywords(archivedMeetings, 8),
    [archivedMeetings]
  );

  const departmentCounts = useMemo(() => {
    const counts: Record<string, number> = {
      general: 0
    };
    departments.forEach(d => {
      counts[d.id] = 0;
    });
    archivedMeetings.forEach(m => {
      if (doesMeetingMatchDepartmentFilter(m, 'general')) {
        counts.general += 1;
      }
      departments.forEach(d => {
        if (doesMeetingMatchDepartmentFilter(m, d.id)) {
          counts[d.id] += 1;
        }
      });
    });
    return counts;
  }, [archivedMeetings, departments]);

  const applyDatePreset = (preset: DatePreset) => {
    const today = getTodayLocalYMD();
    setActivePreset(preset);
    if (preset === 'all') {
      setDateFrom('');
      setDateTo('');
      return;
    }
    if (preset === 'this_month') {
      setDateFrom(`${today.slice(0, 7)}-01`);
      setDateTo(today);
      return;
    }
    if (preset === 'this_year') {
      setDateFrom(`${today.slice(0, 4)}-01-01`);
      setDateTo(today);
      return;
    }
    const days = preset === '30d' ? 30 : 90;
    const base = new Date(`${today}T00:00:00Z`);
    base.setUTCDate(base.getUTCDate() - days);
    setDateFrom(base.toISOString().slice(0, 10));
    setDateTo(today);
  };

  const addDecisionKeywordTag = (rawTerm: string) => {
    const trimmed = rawTerm.trim();
    if (!trimmed) return;
    const newTerms = parseDecisionKeywords(trimmed, []);
    setDecisionKeywordTags(prev => {
      const existingNorms = new Set(prev.map(normalizeArabicSearchText));
      const merged = [...prev];
      newTerms.forEach(t => {
        const norm = normalizeArabicSearchText(t);
        if (norm && !existingNorms.has(norm)) {
          existingNorms.add(norm);
          merged.push(t);
        }
      });
      return merged;
    });
    setDecisionKeywordInput('');
  };

  const toggleDecisionKeywordTag = (word: string) => {
    const targetNorm = normalizeArabicSearchText(word);
    const existsInTags = decisionKeywordTags.some(
      t => normalizeArabicSearchText(t) === targetNorm
    );
    if (existsInTags) {
      setDecisionKeywordTags(prev =>
        prev.filter(t => normalizeArabicSearchText(t) !== targetNorm)
      );
    } else {
      addDecisionKeywordTag(word);
    }
  };

  const removeDecisionKeywordTag = (tag: string) => {
    const targetNorm = normalizeArabicSearchText(tag);
    setDecisionKeywordTags(prev =>
      prev.filter(t => normalizeArabicSearchText(t) !== targetNorm)
    );
  };

  const resetFilters = () => {
    setSearchQuery('');
    setDecisionKeywordInput('');
    setDecisionKeywordTags([]);
    setDecisionMatchMode('any');
    setDeptFilter('all');
    setDateTarget('meeting');
    setDateFrom('');
    setDateTo('');
    setActivePreset('all');
    setArchiveModeFilter('all');
  };

  const hasActiveFilter =
    searchQuery.trim() !== '' ||
    activeDecisionKeywords.length > 0 ||
    deptFilter !== 'all' ||
    dateFrom !== '' ||
    dateTo !== '' ||
    archiveModeFilter !== 'all';

  const filteredArchived = useMemo(() => {
    const qNorm = normalizeArabicSearchText(searchQuery);

    return archivedMeetings.filter(m => {
      if (!doesMeetingMatchDepartmentFilter(m, deptFilter)) return false;
      if (archiveModeFilter !== 'all' && m.archiveMode !== archiveModeFilter) return false;

      const targetDateValue =
        dateTarget === 'archive' ? (m.archivedAt || '').slice(0, 10) : m.date || '';
      if (dateFrom && targetDateValue < dateFrom) return false;
      if (dateTo && targetDateValue > dateTo) return false;

      // Filter by dedicated decision keywords
      if (activeDecisionKeywords.length > 0) {
        const decisionsList = m.decisions || [];
        if (decisionMatchMode === 'all') {
          // Meeting passes if either a single decision matches all keywords OR across its decisions all keywords appear
          const anySingleDecisionHasAll = decisionsList.some(dec =>
            doesDecisionMatchKeywords(dec, activeDecisionKeywords, 'all')
          );
          const combinedDecisionsMatchAll = doesDecisionMatchKeywords(
            decisionsList.join(' '),
            activeDecisionKeywords,
            'all'
          );
          if (!anySingleDecisionHasAll && !combinedDecisionsMatchAll) return false;
        } else {
          const anyDecisionMatches = decisionsList.some(dec =>
            doesDecisionMatchKeywords(dec, activeDecisionKeywords, 'any')
          );
          if (!anyDecisionMatches) return false;
        }
      }

      if (qNorm) {
        const haystack = normalizeArabicSearchText(
          [
            m.title,
            m.committeeName,
            m.minutesSummary,
            m.referenceCode || '',
            m.archiveReason || '',
            m.location || '',
            ...(m.teamMembers || []).map(tm => `${tm.name} ${tm.role || ''} ${tm.department || ''}`),
            ...(m.decisions || [])
          ].join(' ')
        );
        if (!haystack.includes(qNorm)) {
          return false;
        }
      }

      return true;
    });
  }, [
    archivedMeetings,
    searchQuery,
    activeDecisionKeywords,
    decisionMatchMode,
    deptFilter,
    dateTarget,
    dateFrom,
    dateTo,
    archiveModeFilter
  ]);

  const archivedDecisions = useMemo(() => {
    const qNorm = normalizeArabicSearchText(searchQuery);
    const list: Array<{
      key: string;
      decisionText: string;
      decisionOrder: number;
      meeting: ArchivedMeetingRecord;
      deptLabel: string;
    }> = [];

    filteredArchived.forEach(meeting => {
      const deptLabel = getMeetingDepartmentLabel(meeting, departments);
      (meeting.decisions || []).forEach((dec, idx) => {
        if (
          activeDecisionKeywords.length > 0 &&
          !doesDecisionMatchKeywords(dec, activeDecisionKeywords, decisionMatchMode)
        ) {
          return;
        }

        if (qNorm) {
          const meetingMetaMatched = normalizeArabicSearchText(
            `${meeting.title} ${meeting.committeeName} ${meeting.referenceCode || ''}`
          ).includes(qNorm);
          const decMatched = normalizeArabicSearchText(dec).includes(qNorm);
          if (!meetingMetaMatched && !decMatched) {
            return;
          }
        }

        list.push({
          key: `${meeting.id}-dec-${idx}`,
          decisionText: dec,
          decisionOrder: idx + 1,
          meeting,
          deptLabel
        });
      });
    });

    return list;
  }, [
    filteredArchived,
    departments,
    searchQuery,
    activeDecisionKeywords,
    decisionMatchMode
  ]);

  const highlightTerms = useMemo(() => {
    const terms = [...activeDecisionKeywords];
    if (searchQuery.trim()) terms.push(searchQuery.trim());
    return terms;
  }, [activeDecisionKeywords, searchQuery]);

  const totalArchivedDecisionsCount = useMemo(
    () => archivedMeetings.reduce((sum, m) => sum + (m.decisions || []).length, 0),
    [archivedMeetings]
  );

  const autoArchivedCount = useMemo(
    () => archivedMeetings.filter(m => m.archiveMode === 'auto').length,
    [archivedMeetings]
  );

  const activeDeptLabel = useMemo(() => {
    if (deptFilter === 'all') return '';
    if (deptFilter === 'general') return 'اللجنة العليا / عام';
    return departments.find(d => d.id === deptFilter)?.name || deptFilter;
  }, [deptFilter, departments]);

  const handleManualSweep = () => {
    const moved = runAutoArchiveNow();
    if (moved.length > 0) {
      setActionBanner(
        `تم فحص الجدول ونقل ${moved.length} اجتماع منتهٍ وقراراته تلقائياً إلى سجل الأرشيف.`
      );
    } else {
      setActionBanner('جميع الاجتماعات المنتهية مؤرشفة بالفعل وفق القواعد المفعّلة.');
    }
    setTimeout(() => setActionBanner(''), 4000);
  };

  const handleRestore = (record: ArchivedMeetingRecord) => {
    const restored = restoreArchivedMeeting(record.id);
    if (restored) {
      onRestoredMeeting(restored.title);
    }
  };

  return (
    <div className="space-y-4" dir="rtl">
      {/* Archive Header & Controls */}
      <div className="bg-white border border-[#DDD0C0] rounded-3xl p-5 space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="space-y-1">
            <div className="flex items-center gap-2 text-xs font-bold text-[#8A5832]">
              <Archive className="w-4 h-4 shrink-0" />
              <span>سجل أرشيف الاجتماعات والقرارات المنتهية</span>
              <span aria-hidden="true">·</span>
              <span className="text-[#3A5A40]">
                {autoArchiveConfig.enabled
                  ? 'الأرشفة التلقائية مفعّلة'
                  : 'الأرشفة التلقائية متوقفة مؤقتاً'}
              </span>
            </div>
            <h4 className="text-base font-black text-[#2B180D]">
              الأرشيف المنفصل لمحاضر اللجان والقرارات المعتمدة
            </h4>
            <p className="text-xs text-[#6B5344]">
              تُنقل الاجتماعات المنتهية والمعتمدة وقراراتها تلقائياً إلى هذا السجل لتخفيف جدول الاجتماعات النشطة وتسهيل البحث التاريخي والتصفية حسب القسم.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            <div className="flex items-center gap-3 px-4 py-2 rounded-2xl bg-[#FAF7F2] border border-[#E0D5C7] text-xs tabular-nums">
              <div>
                <span className="text-[#7A6354] ml-1">الاجتماعات المؤرشفة:</span>
                <strong className="font-black text-[#2B180D]">{archivedMeetings.length}</strong>
              </div>
              <span className="text-[#D8C7B5]">·</span>
              <div>
                <span className="text-[#7A6354] ml-1">تلقائية:</span>
                <strong className="font-black text-[#3A5A40]">{autoArchivedCount}</strong>
              </div>
              <span className="text-[#D8C7B5]">·</span>
              <div>
                <span className="text-[#7A6354] ml-1">القرارات:</span>
                <strong className="font-black text-[#8A5832]">
                  {totalArchivedDecisionsCount}
                </strong>
              </div>
            </div>

            <button
              type="button"
              onClick={handleManualSweep}
              className="px-3.5 py-2.5 rounded-xl bg-[#FAF0E4] hover:bg-[#F2E0CE] border border-[#E0CEBA] text-[#3E2718] font-bold text-xs inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0"
            >
              <RefreshCw className="w-3.5 h-3.5 text-[#8A5832]" />
              <span>فحص وأرشفة المنتهي الآن</span>
            </button>

            <button
              type="button"
              onClick={() => setIsSettingsOpen(prev => !prev)}
              className={`px-3.5 py-2.5 rounded-xl border font-bold text-xs inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0 transition-colors ${
                isSettingsOpen
                  ? 'bg-[#3E2718] border-[#3E2718] text-[#FAF7F2]'
                  : 'bg-white border-[#D8C7B5] hover:border-[#8A5832] text-[#4B3425]'
              }`}
            >
              <Settings2 className="w-3.5 h-3.5" />
              <span>قواعد الأرشفة التلقائية</span>
            </button>
          </div>
        </div>

        {actionBanner && (
          <div className="p-3 rounded-2xl bg-[#EBF3EC] border border-[#C5DEC9] text-[#3A5A40] text-xs font-bold flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 shrink-0" />
            <span>{actionBanner}</span>
          </div>
        )}

        {/* Auto-Archive Policy Settings Panel */}
        {isSettingsOpen && (
          <div className="p-4 rounded-2xl bg-[#FAF7F2] border border-[#E0D5C7] space-y-3 text-xs">
            <div className="flex items-center justify-between border-b border-[#E6DACD] pb-2">
              <span className="font-black text-[#2B180D]">إعدادات نظام الأرشفة التلقائي للاجتماعات</span>
              <label className="inline-flex items-center gap-2 cursor-pointer font-bold text-[#3A5A40]">
                <input
                  type="checkbox"
                  checked={autoArchiveConfig.enabled}
                  onChange={e => updateAutoArchiveConfig({ enabled: e.target.checked })}
                  className="rounded border-[#D8C7B5]"
                />
                <span>تفعيل الأرشفة التلقائية</span>
              </label>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
              <label className="flex items-start gap-2 p-3 rounded-xl bg-white border border-[#E6DACD] cursor-pointer">
                <input
                  type="checkbox"
                  disabled={!autoArchiveConfig.enabled}
                  checked={autoArchiveConfig.archivePastApprovedAndHeld}
                  onChange={e =>
                    updateAutoArchiveConfig({ archivePastApprovedAndHeld: e.target.checked })
                  }
                  className="mt-0.5 rounded border-[#D8C7B5]"
                />
                <span>
                  <strong className="block text-[#2B180D]">
                    أرشفة الاجتماعات المنعقدة والمعتمدة السابقة
                  </strong>
                  <span className="text-[11px] text-[#6B5344]">
                    نقل أي اجتماع حالته «معتمد» أو «منعقد» تلقائياً فور مرور تاريخ انعقاده.
                  </span>
                </span>
              </label>

              <label className="flex items-start gap-2 p-3 rounded-xl bg-white border border-[#E6DACD] cursor-pointer">
                <input
                  type="checkbox"
                  disabled={!autoArchiveConfig.enabled}
                  checked={autoArchiveConfig.archiveFullySignedCurrent}
                  onChange={e =>
                    updateAutoArchiveConfig({ archiveFullySignedCurrent: e.target.checked })
                  }
                  className="mt-0.5 rounded border-[#D8C7B5]"
                />
                <span>
                  <strong className="block text-[#2B180D]">أرشفة فورية عند اكتمال التوقيعات</strong>
                  <span className="text-[11px] text-[#6B5344]">
                    أرشفة الاجتماعات المعتمدة في نفس يوم الانعقاد عند استيفاء جميع توقيعات اللجنة.
                  </span>
                </span>
              </label>

              <div className="p-3 rounded-xl bg-white border border-[#E6DACD] space-y-1.5">
                <label className="block font-bold text-[#2B180D]">
                  مهلة أرشفة الاجتماعات المجدولة المتأخرة
                </label>
                <select
                  disabled={!autoArchiveConfig.enabled}
                  value={autoArchiveConfig.archivePastScheduledAfterDays}
                  onChange={e =>
                    updateAutoArchiveConfig({
                      archivePastScheduledAfterDays: Number(e.target.value)
                    })
                  }
                  className="w-full px-2.5 py-1.5 rounded-lg bg-[#FAF7F2] border border-[#D8C7B5] text-xs font-bold text-[#2B180D]"
                >
                  <option value={0}>عدم أرشفة الاجتماعات المجدولة تلقائياً</option>
                  <option value={3}>بعد مرور 3 أيام من الموعد</option>
                  <option value={7}>بعد مرور 7 أيام من الموعد</option>
                  <option value={14}>بعد مرور 14 يوماً من الموعد</option>
                  <option value={30}>بعد مرور 30 يوماً من الموعد</option>
                </select>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Advanced Search Bar inside Archive Registry */}
      <div className="bg-[#FAF7F2] border border-[#DDD0C0] rounded-3xl p-4 sm:p-5 space-y-4">
        {/* Search Bar Title & Live Match Summary */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-3 border-b border-[#E6DACD]">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-xl bg-[#3E2718] text-[#E2B77D] flex items-center justify-center shrink-0">
              <SlidersHorizontal className="w-4 h-4" />
            </div>
            <div>
              <h5 className="text-xs font-black text-[#2B180D]">
                شريط البحث المتقدم في سجل الأرشيف
              </h5>
              <p className="text-[11px] text-[#6B5344]">
                فلترة دقيقة عبر النطاق الزمني، الكلمات المفتاحية داخل القرارات، وتصنيف القسم.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 text-[11px] tabular-nums">
            <span className="px-3 py-1.5 rounded-xl bg-white border border-[#D8C7B5] font-bold text-[#2B180D]">
              النتائج: <strong className="text-[#8A5832]">{filteredArchived.length}</strong> من{' '}
              {archivedMeetings.length} اجتماع ·{' '}
              <strong className="text-[#3A5A40]">{archivedDecisions.length}</strong> قرار مطابق
            </span>
            {hasActiveFilter && (
              <button
                type="button"
                onClick={resetFilters}
                className="px-3 py-1.5 rounded-xl bg-[#FDF0EE] hover:bg-[#FADBD6] border border-[#F2C4BE] text-[#A24838] font-bold inline-flex items-center gap-1 cursor-pointer whitespace-nowrap"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>مسح كافة الفلاتر</span>
              </button>
            )}
          </div>
        </div>

        {/* Row 1: Decision Keywords + Department Classification + General Meeting Search */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-3 text-xs">
          {/* 1. Decision Keywords Filter */}
          <div className="lg:col-span-5 space-y-1.5">
            <div className="flex items-center justify-between">
              <label className="text-[11px] font-bold text-[#4B3425] inline-flex items-center gap-1">
                <Tag className="w-3.5 h-3.5 text-[#8A5832]" />
                <span>كلمات مفتاحية في القرارات والتوصيات</span>
              </label>
              {activeDecisionKeywords.length >= 2 && (
                <div className="inline-flex items-center rounded-lg bg-white border border-[#D8C7B5] p-0.5 text-[10px]">
                  <button
                    type="button"
                    onClick={() => setDecisionMatchMode('any')}
                    className={`px-2 py-0.5 rounded-md font-bold cursor-pointer ${
                      decisionMatchMode === 'any'
                        ? 'bg-[#3E2718] text-[#FAF7F2]'
                        : 'text-[#6B5344]'
                    }`}
                  >
                    أي كلمة
                  </button>
                  <button
                    type="button"
                    onClick={() => setDecisionMatchMode('all')}
                    className={`px-2 py-0.5 rounded-md font-bold cursor-pointer ${
                      decisionMatchMode === 'all'
                        ? 'bg-[#3E2718] text-[#FAF7F2]'
                        : 'text-[#6B5344]'
                    }`}
                  >
                    جميع الكلمات
                  </button>
                </div>
              )}
            </div>

            <div className="flex items-center gap-1.5">
              <div className="relative flex-1">
                <ListChecks className="w-4 h-4 text-[#8A5832] absolute right-3 top-2.5 pointer-events-none" />
                <input
                  type="text"
                  value={decisionKeywordInput}
                  onChange={e => setDecisionKeywordInput(e.target.value)}
                  onKeyDown={e => {
                    if (e.key === 'Enter' && decisionKeywordInput.trim()) {
                      e.preventDefault();
                      addDecisionKeywordTag(decisionKeywordInput);
                    }
                  }}
                  placeholder="مثال: مصفوفة، اعتماد، تصحيح، تحكيم (Enter لإضافة وسم)..."
                  className="w-full pl-3 pr-9 py-2 bg-white border border-[#D8C7B5] rounded-xl text-xs text-[#2B180D] placeholder-[#9C8A7C] focus:outline-none focus:border-[#8A5832]"
                />
              </div>
              <button
                type="button"
                disabled={!decisionKeywordInput.trim()}
                onClick={() => addDecisionKeywordTag(decisionKeywordInput)}
                className="px-3 py-2 rounded-xl bg-[#3E2718] disabled:bg-[#D8C7B5] text-[#FAF7F2] font-bold text-xs inline-flex items-center gap-1 cursor-pointer disabled:cursor-not-allowed whitespace-nowrap shrink-0"
                title="إضافة الكلمة كوسم فلترة"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>إضافة</span>
              </button>
            </div>

            {/* Suggested Decision Keywords */}
            {suggestedDecisionKeywords.length > 0 && (
              <div className="flex flex-wrap items-center gap-1.5 pt-1">
                <span className="text-[10px] font-bold text-[#7A6354]">كلمات مقترحة:</span>
                {suggestedDecisionKeywords.map(item => {
                  const isSelected = decisionKeywordTags.some(
                    t => normalizeArabicSearchText(t) === normalizeArabicSearchText(item.word)
                  );
                  return (
                    <button
                      key={item.word}
                      type="button"
                      onClick={() => toggleDecisionKeywordTag(item.word)}
                      className={`px-2 py-0.5 rounded-lg border text-[10px] font-bold cursor-pointer transition-colors ${
                        isSelected
                          ? 'bg-[#3E2718] border-[#3E2718] text-[#FAF7F2]'
                          : 'bg-white border-[#D8C7B5] hover:border-[#8A5832] text-[#4B3425]'
                      }`}
                    >
                      {item.word} ({item.count})
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          {/* 2. Department Classification Filter */}
          <div className="lg:col-span-4 space-y-1.5">
            <label className="block text-[11px] font-bold text-[#4B3425] inline-flex items-center gap-1">
              <Building2 className="w-3.5 h-3.5 text-[#8A5832]" />
              <span>تصنيف القسم / التخصص</span>
            </label>
            <div className="relative">
              <Building2 className="w-3.5 h-3.5 text-[#8A5832] absolute right-3 top-2.5 pointer-events-none" />
              <select
                value={deptFilter}
                onChange={e =>
                  setDeptFilter(e.target.value as DepartmentId | 'all' | 'general')
                }
                className="w-full pr-8 pl-3 py-2 bg-white border border-[#D8C7B5] rounded-xl text-xs font-bold text-[#2B180D] focus:outline-none focus:border-[#8A5832]"
              >
                <option value="all">
                  جميع الأقسام والتخصصات ({archivedMeetings.length})
                </option>
                <option value="general">
                  اللجنة العليا / عام — كافة الأقسام ({departmentCounts.general || 0})
                </option>
                {departments.map(dept => (
                  <option key={dept.id} value={dept.id}>
                    {dept.name} ({departmentCounts[dept.id] || 0})
                  </option>
                ))}
              </select>
            </div>
            <div className="flex flex-wrap items-center gap-1 pt-1">
              <button
                type="button"
                onClick={() => setDeptFilter('all')}
                className={`px-2 py-0.5 rounded-lg border text-[10px] font-bold cursor-pointer ${
                  deptFilter === 'all'
                    ? 'bg-[#8A5832] border-[#8A5832] text-white'
                    : 'bg-white border-[#D8C7B5] text-[#4B3425] hover:border-[#8A5832]'
                }`}
              >
                الكل
              </button>
              {departments.map(dept => (
                <button
                  key={dept.id}
                  type="button"
                  onClick={() =>
                    setDeptFilter(prev => (prev === dept.id ? 'all' : dept.id))
                  }
                  className={`px-2 py-0.5 rounded-lg border text-[10px] font-bold cursor-pointer ${
                    deptFilter === dept.id
                      ? 'bg-[#8A5832] border-[#8A5832] text-white'
                      : 'bg-white border-[#D8C7B5] text-[#4B3425] hover:border-[#8A5832]'
                  }`}
                >
                  {dept.name.replace('قسم ', '')}
                </button>
              ))}
            </div>
          </div>

          {/* 3. General Meeting Search */}
          <div className="lg:col-span-3 space-y-1.5">
            <label className="block text-[11px] font-bold text-[#4B3425] inline-flex items-center gap-1">
              <Search className="w-3.5 h-3.5 text-[#8A5832]" />
              <span>بحث في المحضر واللجنة والأعضاء</span>
            </label>
            <div className="relative">
              <Search className="w-4 h-4 text-[#8A7363] absolute right-3 top-2.5 pointer-events-none" />
              <input
                type="text"
                value={searchQuery}
                onChange={e => setSearchQuery(e.target.value)}
                placeholder="عنوان الاجتماع، اللجنة، المرجع، أو العضو..."
                className="w-full pl-3 pr-9 py-2 bg-white border border-[#D8C7B5] rounded-xl text-xs text-[#2B180D] placeholder-[#9C8A7C] focus:outline-none focus:border-[#8A5832]"
              />
            </div>
            <div>
              <select
                value={archiveModeFilter}
                onChange={e =>
                  setArchiveModeFilter(e.target.value as 'all' | 'auto' | 'manual')
                }
                className="w-full px-2.5 py-1.5 rounded-xl bg-white border border-[#D8C7B5] text-[11px] font-bold text-[#3E2718] focus:outline-none focus:border-[#8A5832]"
              >
                <option value="all">كل أنواع الأرشفة (تلقائي + يدوي)</option>
                <option value="auto">الأرشفة التلقائية فقط</option>
                <option value="manual">الأرشفة اليدوية فقط</option>
              </select>
            </div>
          </div>
        </div>

        {/* Row 2: Advanced Date Range Filter */}
        <div className="p-3 rounded-2xl bg-white border border-[#E6DACD] flex flex-col xl:flex-row xl:items-center justify-between gap-3 text-xs">
          <div className="flex flex-wrap items-center gap-2.5">
            <span className="font-black text-[#2B180D] inline-flex items-center gap-1.5">
              <Calendar className="w-4 h-4 text-[#8A5832]" />
              <span>النطاق الزمني:</span>
            </span>

            {/* Date Field Target Toggle */}
            <div className="inline-flex items-center rounded-xl bg-[#FAF7F2] border border-[#D8C7B5] p-0.5 text-[11px]">
              <button
                type="button"
                onClick={() => setDateTarget('meeting')}
                className={`px-2.5 py-1 rounded-lg font-bold cursor-pointer whitespace-nowrap ${
                  dateTarget === 'meeting'
                    ? 'bg-[#3E2718] text-[#FAF7F2]'
                    : 'text-[#6B5344] hover:text-[#2B180D]'
                }`}
              >
                تاريخ الانعقاد
              </button>
              <button
                type="button"
                onClick={() => setDateTarget('archive')}
                className={`px-2.5 py-1 rounded-lg font-bold cursor-pointer whitespace-nowrap ${
                  dateTarget === 'archive'
                    ? 'bg-[#3E2718] text-[#FAF7F2]'
                    : 'text-[#6B5344] hover:text-[#2B180D]'
                }`}
              >
                تاريخ الأرشفة
              </button>
            </div>

            <div className="flex items-center gap-1.5">
              <span className="text-[11px] font-bold text-[#6B5344]">من:</span>
              <input
                type="date"
                value={dateFrom}
                onChange={e => {
                  setDateFrom(e.target.value);
                  setActivePreset('all');
                }}
                className="px-2.5 py-1.5 bg-[#FAF7F2] border border-[#D8C7B5] rounded-xl text-xs tabular-nums text-[#2B180D] focus:outline-none focus:border-[#8A5832]"
              />
            </div>

            <div className="flex items-center gap-1.5">
              <span className="text-[11px] font-bold text-[#6B5344]">إلى:</span>
              <input
                type="date"
                value={dateTo}
                onChange={e => {
                  setDateTo(e.target.value);
                  setActivePreset('all');
                }}
                className="px-2.5 py-1.5 bg-[#FAF7F2] border border-[#D8C7B5] rounded-xl text-xs tabular-nums text-[#2B180D] focus:outline-none focus:border-[#8A5832]"
              />
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
            <span className="text-[#6B5344] font-bold ml-1">فترة سريعة:</span>
            {[
              { key: 'all' as const, label: 'كافة التواريخ' },
              { key: '30d' as const, label: 'آخر 30 يوماً' },
              { key: '90d' as const, label: 'آخر 90 يوماً' },
              { key: 'this_month' as const, label: 'هذا الشهر' },
              { key: 'this_year' as const, label: 'هذا العام' }
            ].map(preset => (
              <button
                key={preset.key}
                type="button"
                onClick={() => applyDatePreset(preset.key)}
                className={`px-2.5 py-1 rounded-lg border font-bold cursor-pointer whitespace-nowrap transition-colors ${
                  activePreset === preset.key &&
                  ((preset.key === 'all' && !dateFrom && !dateTo) ||
                    (preset.key !== 'all' && (dateFrom !== '' || dateTo !== '')))
                    ? 'bg-[#3E2718] border-[#3E2718] text-[#FAF7F2]'
                    : 'bg-[#FAF7F2] border-[#D8C7B5] hover:border-[#8A5832] text-[#3E2718]'
                }`}
              >
                {preset.label}
              </button>
            ))}
          </div>
        </div>

        {/* Active Filter Criteria Chips */}
        {hasActiveFilter && (
          <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
            <span className="text-[#6B5344] font-bold inline-flex items-center gap-1 ml-1">
              <Filter className="w-3.5 h-3.5 text-[#8A5832]" />
              <span>الفلاتر المطبّقة:</span>
            </span>

            {decisionKeywordTags.map(tag => (
              <button
                key={tag}
                type="button"
                onClick={() => removeDecisionKeywordTag(tag)}
                className="px-2.5 py-1 rounded-lg bg-[#FAF0E4] border border-[#E0CEBA] text-[#3E2718] font-bold inline-flex items-center gap-1 cursor-pointer hover:bg-[#F2E0CE]"
              >
                <span>كلمة قرار: {tag}</span>
                <X className="w-3 h-3 text-[#8A5832]" />
              </button>
            ))}

            {decisionKeywordInput.trim() && (
              <button
                type="button"
                onClick={() => setDecisionKeywordInput('')}
                className="px-2.5 py-1 rounded-lg bg-[#FAF0E4] border border-[#E0CEBA] text-[#3E2718] font-bold inline-flex items-center gap-1 cursor-pointer hover:bg-[#F2E0CE]"
              >
                <span>نص القرار: {decisionKeywordInput.trim()}</span>
                <X className="w-3 h-3 text-[#8A5832]" />
              </button>
            )}

            {deptFilter !== 'all' && (
              <button
                type="button"
                onClick={() => setDeptFilter('all')}
                className="px-2.5 py-1 rounded-lg bg-[#EBF3EC] border border-[#C5DEC9] text-[#3A5A40] font-bold inline-flex items-center gap-1 cursor-pointer"
              >
                <span>القسم: {activeDeptLabel}</span>
                <X className="w-3 h-3" />
              </button>
            )}

            {(dateFrom || dateTo) && (
              <button
                type="button"
                onClick={() => {
                  setDateFrom('');
                  setDateTo('');
                  setActivePreset('all');
                }}
                className="px-2.5 py-1 rounded-lg bg-white border border-[#D8C7B5] text-[#2B180D] font-bold inline-flex items-center gap-1 cursor-pointer tabular-nums"
              >
                <span>
                  {dateTarget === 'archive' ? 'الأرشفة' : 'الانعقاد'}: {dateFrom || '...'} ←{' '}
                  {dateTo || '...'}
                </span>
                <X className="w-3 h-3 text-[#8A5832]" />
              </button>
            )}

            {archiveModeFilter !== 'all' && (
              <button
                type="button"
                onClick={() => setArchiveModeFilter('all')}
                className="px-2.5 py-1 rounded-lg bg-white border border-[#D8C7B5] text-[#2B180D] font-bold inline-flex items-center gap-1 cursor-pointer"
              >
                <span>النوع: {archiveModeFilter === 'auto' ? 'تلقائية' : 'يدوية'}</span>
                <X className="w-3 h-3 text-[#8A5832]" />
              </button>
            )}

            {searchQuery.trim() && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                className="px-2.5 py-1 rounded-lg bg-white border border-[#D8C7B5] text-[#2B180D] font-bold inline-flex items-center gap-1 cursor-pointer"
              >
                <span>بحث عام: {searchQuery.trim()}</span>
                <X className="w-3 h-3 text-[#8A5832]" />
              </button>
            )}
          </div>
        )}

        {/* Sub-view Switcher */}
        <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-[#E6DACD] text-xs">
          <div className="flex items-center gap-1 p-1 bg-white border border-[#D8C7B5] rounded-xl w-fit">
            <button
              type="button"
              onClick={() => setSubView('meetings')}
              className={`px-3 py-1.5 rounded-lg font-bold text-xs inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap ${
                subView === 'meetings'
                  ? 'bg-[#3E2718] text-[#FAF7F2]'
                  : 'text-[#4B3425] hover:bg-[#FAF7F2]'
              }`}
            >
              <Archive className="w-3.5 h-3.5" />
              <span>سجل الاجتماعات المؤرشفة ({filteredArchived.length})</span>
            </button>
            <button
              type="button"
              onClick={() => setSubView('decisions')}
              className={`px-3 py-1.5 rounded-lg font-bold text-xs inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap ${
                subView === 'decisions'
                  ? 'bg-[#3E2718] text-[#FAF7F2]'
                  : 'text-[#4B3425] hover:bg-[#FAF7F2]'
              }`}
            >
              <ListChecks className="w-3.5 h-3.5" />
              <span>سجل القرارات والتوصيات ({archivedDecisions.length})</span>
            </button>
          </div>

          {activeDecisionKeywords.length > 0 && subView === 'meetings' && (
            <button
              type="button"
              onClick={() => setSubView('decisions')}
              className="px-3 py-1.5 rounded-xl bg-[#FAF0E4] border border-[#E0CEBA] text-[#8A5832] hover:bg-[#F2E0CE] font-bold text-[11px] inline-flex items-center gap-1.5 cursor-pointer"
            >
              <ListChecks className="w-3.5 h-3.5" />
              <span>عرض {archivedDecisions.length} قرار مطابق بشكل مفرد</span>
            </button>
          )}
        </div>
      </div>

      {/* Sub-view 1: Archived Meetings Table */}
      {subView === 'meetings' && (
        <div className="bg-white border border-[#DDD0C0] rounded-3xl overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-right border-collapse">
              <thead>
                <tr className="border-b border-[#E6DACD] bg-[#FAF7F2] text-[11px] font-bold text-[#6D5545]">
                  <th className="py-3 px-4">الاجتماع واللجنة</th>
                  <th className="py-3 px-3">القسم / التخصص</th>
                  <th className="py-3 px-3 whitespace-nowrap">تاريخ الانعقاد</th>
                  <th className="py-3 px-3 whitespace-nowrap">تاريخ الأرشفة والسبب</th>
                  <th className="py-3 px-3 text-center">القرارات</th>
                  <th className="py-3 px-3 text-center">التوقيعات</th>
                  <th className="py-3 px-3 text-center">الالتزام بالقرارات</th>
                  <th className="py-3 px-4 text-center">الإجراءات</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EFE6DC] text-xs">
                {filteredArchived.length === 0 ? (
                  <tr>
                    <td colSpan={8} className="py-12 px-6 text-center text-[#7A6354] space-y-2">
                      <p className="font-bold text-[#2B180D]">
                        {archivedMeetings.length === 0
                          ? 'لا توجد اجتماعات منتهية في سجل الأرشيف بعد.'
                          : 'لا توجد نتائج في الأرشيف مطابقة لخيارات البحث المتقدم أو النطاق الزمني أو القسم.'}
                      </p>
                      {hasActiveFilter && (
                        <button
                          type="button"
                          onClick={resetFilters}
                          className="mt-2 px-4 py-1.5 rounded-xl bg-[#FAF0E4] border border-[#E0CEBA] text-[#3E2718] font-bold text-xs cursor-pointer"
                        >
                          مسح الفلاتر وعرض كامل الأرشيف
                        </button>
                      )}
                    </td>
                  </tr>
                ) : (
                  filteredArchived.map(record => {
                    const signedCount = (record.signatures || []).filter(s => s.signed).length;
                    const deptLabel = getMeetingDepartmentLabel(record, departments);
                    const matchingDecisions =
                      activeDecisionKeywords.length > 0
                        ? (record.decisions || []).filter(dec =>
                            doesDecisionMatchKeywords(dec, activeDecisionKeywords, 'any')
                          )
                        : [];

                    return (
                      <tr key={record.id} className="hover:bg-[#FAF7F2]/70 transition-colors">
                        <td className="py-3 px-4 max-w-sm">
                          <div className="font-bold text-[#2B180D] leading-snug">
                            <HighlightedText text={record.title} terms={highlightTerms} />
                          </div>
                          <div className="text-[11px] text-[#7A6354] mt-0.5">
                            <HighlightedText text={record.committeeName} terms={highlightTerms} /> ·{' '}
                            {record.meetingType} · {record.referenceCode || '5.3'}
                          </div>
                          {matchingDecisions.length > 0 && (
                            <div className="mt-2 p-2 rounded-xl bg-[#FAF7F2] border border-[#E6DACD] space-y-1 text-[11px]">
                              <div className="font-bold text-[#8A5832]">
                                قرارات مطابقة ({matchingDecisions.length}):
                              </div>
                              {matchingDecisions.slice(0, 2).map((dec, i) => (
                                <div key={i} className="text-[#3E2718] leading-relaxed">
                                  • <HighlightedText text={dec} terms={highlightTerms} />
                                </div>
                              ))}
                            </div>
                          )}
                        </td>
                        <td className="py-3 px-3 text-[11px] font-bold text-[#3E2718]">
                          {deptLabel}
                        </td>
                        <td className="py-3 px-3 whitespace-nowrap tabular-nums">
                          <div className="font-bold text-[#2B180D]">{record.date}</div>
                          <div className="text-[11px] text-[#7A6354]">
                            {record.hijriDate ? `${record.hijriDate} · ` : ''}
                            {record.status}
                          </div>
                        </td>
                        <td className="py-3 px-3 max-w-[230px]">
                          <div className="font-bold text-[#3A5A40] tabular-nums">
                            {record.archivedAt.slice(0, 10)} ·{' '}
                            {record.archiveMode === 'auto' ? 'أرشفة تلقائية' : 'أرشفة يدوية'}
                          </div>
                          <div
                            className="text-[11px] text-[#6B5344] truncate"
                            title={record.archiveReason}
                          >
                            {record.archiveReason}
                          </div>
                        </td>
                        <td className="py-3 px-3 text-center font-bold text-[#8A5832] tabular-nums">
                          {(record.decisions || []).length} قرار
                        </td>
                        <td className="py-3 px-3 text-center font-bold tabular-nums">
                          <button
                            type="button"
                            onClick={() => onSignMeeting?.(record)}
                            className={`px-2.5 py-1 rounded-lg border text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer transition-colors ${
                              signedCount === (record.signatures || []).length && signedCount > 0
                                ? 'bg-[#EBF3EC] border-[#C5DEC9] text-[#3A5A40] hover:bg-[#DCEBDD]'
                                : 'bg-[#FAF0E4] border-[#E0CEBA] text-[#8A5832] hover:bg-[#F2E0CE]'
                            }`}
                            title="فتح نافذة التوقيع الإلكتروني على المحضر والقرارات"
                          >
                            <PenTool className="w-3 h-3" />
                            <span>
                              {signedCount} / {(record.signatures || []).length}
                            </span>
                          </button>
                        </td>
                        <td className="py-3 px-3 text-center whitespace-nowrap">
                          {record.decisionComplianceEval ? (
                            <button
                              type="button"
                              onClick={() => onEvaluateCompliance?.(record)}
                              className={`px-2.5 py-1 rounded-lg border text-[11px] font-black inline-flex items-center gap-1 cursor-pointer tabular-nums ${
                                record.decisionComplianceEval.overallScore >= 85
                                  ? 'bg-[#EBF3EC] text-[#3A5A40] border-[#C5DEC9] hover:bg-[#DCEBDD]'
                                  : record.decisionComplianceEval.overallScore >= 70
                                  ? 'bg-[#FAF0E4] text-[#8A5832] border-[#E0CEBA] hover:bg-[#F2E0CE]'
                                  : 'bg-[#FDF0EE] text-[#A24838] border-[#F2C4BE] hover:bg-[#FADBD6]'
                              }`}
                              title="عرض أو تحديث تقييم جودة الالتزام بالقرارات"
                            >
                              <Star className="w-3 h-3 fill-current" />
                              <span>{record.decisionComplianceEval.overallScore}%</span>
                              <span className="opacity-75">
                                ({record.decisionComplianceEval.averageStars}/5)
                              </span>
                            </button>
                          ) : (
                            <button
                              type="button"
                              onClick={() => onEvaluateCompliance?.(record)}
                              className="px-2.5 py-1 rounded-lg bg-[#FAF0E4] hover:bg-[#F2E0CE] text-[#8A5832] border border-[#E0CEBA] font-bold text-[11px] inline-flex items-center gap-1 cursor-pointer"
                            >
                              <Award className="w-3 h-3" />
                              <span>تقييم الالتزام</span>
                            </button>
                          )}
                        </td>
                        <td className="py-3 px-4 text-center whitespace-nowrap">
                          <div className="inline-flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => onViewMeeting(record)}
                              className="px-2.5 py-1.5 rounded-lg bg-[#3E2718] hover:bg-[#2B1B10] text-[#FAF7F2] font-bold text-[11px] inline-flex items-center gap-1 cursor-pointer whitespace-nowrap"
                            >
                              <Eye className="w-3.5 h-3.5 text-[#E2B77D]" />
                              <span>عرض المحضر</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => onSignMeeting?.(record)}
                              className="p-1.5 rounded-lg bg-[#FAF0E4] hover:bg-[#F2E0CE] text-[#8A5832] border border-[#E0CEBA] cursor-pointer"
                              title="التوقيع الإلكتروني على المحضر والقرارات"
                            >
                              <PenTool className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => handleRestore(record)}
                              className="px-2.5 py-1.5 rounded-lg bg-[#EBF3EC] hover:bg-[#D9EBDC] text-[#3A5A40] border border-[#C5DEC9] font-bold text-[11px] inline-flex items-center gap-1 cursor-pointer whitespace-nowrap"
                              title="استعادة الاجتماع إلى سجل الاجتماعات النشطة"
                            >
                              <ArchiveRestore className="w-3.5 h-3.5" />
                              <span>استعادة</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteId(record.id)}
                              className="p-1.5 rounded-lg bg-[#FDF0EE] hover:bg-[#FADBD6] text-[#A24838] border border-[#F2C4BE] cursor-pointer"
                              title="حذف نهائي من الأرشيف"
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
      )}

      {/* Sub-view 2: Archived Decisions Ledger */}
      {subView === 'decisions' && (
        <div className="bg-white border border-[#DDD0C0] rounded-3xl overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-right border-collapse">
              <thead>
                <tr className="border-b border-[#E6DACD] bg-[#FAF7F2] text-[11px] font-bold text-[#6D5545]">
                  <th className="py-3 px-4 w-12 text-center">#</th>
                  <th className="py-3 px-4">القرار / التوصية المعتمدة</th>
                  <th className="py-3 px-3">الاجتماع المرجعي</th>
                  <th className="py-3 px-3">القسم</th>
                  <th className="py-3 px-3 whitespace-nowrap">التاريخ</th>
                  <th className="py-3 px-4 text-center">المحضر</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EFE6DC] text-xs">
                {archivedDecisions.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="py-12 px-6 text-center text-[#7A6354] space-y-2">
                      <p className="font-bold text-[#2B180D]">
                        لا توجد قرارات مؤرشفة مطابقة للكلمات المفتاحية أو النطاق الزمني أو القسم المحدد.
                      </p>
                      {hasActiveFilter && (
                        <button
                          type="button"
                          onClick={resetFilters}
                          className="mt-2 px-4 py-1.5 rounded-xl bg-[#FAF0E4] border border-[#E0CEBA] text-[#3E2718] font-bold text-xs cursor-pointer"
                        >
                          مسح الفلاتر وعرض كافة القرارات
                        </button>
                      )}
                    </td>
                  </tr>
                ) : (
                  archivedDecisions.map((item, idx) => (
                    <tr key={item.key} className="hover:bg-[#FAF7F2]/70 transition-colors">
                      <td className="py-3 px-4 text-center font-bold text-[#8A5832] tabular-nums">
                        {idx + 1}
                      </td>
                      <td className="py-3 px-4 font-bold text-[#2B180D] leading-relaxed max-w-md">
                        <HighlightedText text={item.decisionText} terms={highlightTerms} />
                      </td>
                      <td className="py-3 px-3 max-w-xs">
                        <div className="font-semibold text-[#3E2718] leading-snug">
                          <HighlightedText text={item.meeting.title} terms={highlightTerms} />
                        </div>
                        <div className="text-[11px] text-[#7A6354]">
                          {item.meeting.committeeName} · قرار #{item.decisionOrder}
                        </div>
                      </td>
                      <td className="py-3 px-3 text-[11px] font-bold text-[#4B3425]">
                        {item.deptLabel}
                      </td>
                      <td className="py-3 px-3 whitespace-nowrap tabular-nums">
                        <div className="font-bold text-[#2B180D]">{item.meeting.date}</div>
                        <div className="text-[10px] text-[#3A5A40]">
                          أُرشف: {item.meeting.archivedAt.slice(0, 10)}
                        </div>
                      </td>
                      <td className="py-3 px-4 text-center whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() => onViewMeeting(item.meeting)}
                          className="px-2.5 py-1.5 rounded-lg bg-[#3E2718] hover:bg-[#2B1B10] text-[#FAF7F2] font-bold text-[11px] inline-flex items-center gap-1 cursor-pointer whitespace-nowrap"
                        >
                          <Eye className="w-3.5 h-3.5 text-[#E2B77D]" />
                          <span>المحضر</span>
                        </button>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Permanent Delete Confirmation Modal */}
      {confirmDeleteId && (
        <div className="fixed inset-0 z-50 bg-[#2B180D]/70 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white border border-[#DDD0C0] rounded-3xl max-w-sm w-full p-6 space-y-4">
            <div className="flex items-center gap-2 text-[#A24838] font-black text-sm">
              <ShieldAlert className="w-5 h-5" />
              <span>تأكيد الحذف النهائي من الأرشيف</span>
            </div>
            <p className="text-xs text-[#4B3425] leading-relaxed">
              هل أنت متأكد من حذف هذا السجل المؤرشف وقراراته نهائياً من قاعدة البيانات؟ لا يمكن التراجع عن هذا الإجراء.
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
                  deleteArchivedMeeting(confirmDeleteId);
                  setConfirmDeleteId(null);
                }}
                className="px-4 py-2 rounded-xl bg-[#A24838] text-white font-bold text-xs cursor-pointer"
              >
                نعم، حذف نهائي
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
