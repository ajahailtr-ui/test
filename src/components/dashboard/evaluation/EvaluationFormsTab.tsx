import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Activity,
  BookOpen,
  Building2,
  CheckCircle2,
  ClipboardList,
  Code2,
  Compass,
  Download,
  Edit3,
  ExternalLink,
  Eye,
  FileDown,
  FileSpreadsheet,
  FileText,
  GraduationCap,
  Image as ImageIcon,
  Layers,
  MessageSquare,
  Plus,
  Printer,
  RefreshCw,
  Save,
  Search,
  Trash2,
  X
} from 'lucide-react';
import { useApp } from '../../../context/AppContext';
import {
  computeFormSummaryMetrics,
  OFFICIAL_FORM_TEMPLATES,
  OFFICIAL_GUIDE_DOCUMENTS,
  OfficialFormTemplateDefinition
} from '../../../data/evaluationFormsData';
import {
  EVALUATION_ATTACHMENTS,
  EVALUATION_DRIVE_FOLDER_URL
} from '../../../data/evaluationSeedData';
import {
  DepartmentId,
  EvaluationFormRecord,
  EvaluationFormStatus,
  FormRowData,
  OfficialFormTemplateId
} from '../../../types';
import {
  EvaluationModelBannerKey,
  generateEvaluationModelBanner
} from '../../../utils/evaluationFormBanners';
import { downloadElementAsPdf, triggerCourseReportPrint } from '../../../utils/pdfExport';
import { EvaluationGraduateTracksTab } from './EvaluationGraduateTracksTab';
import {
  OfficialFormRecordChart,
  SpecialtyFormsOverviewChart
} from './EvaluationModelCharts';
import { EvaluationStakeholderNotesTab } from './EvaluationStakeholderNotesTab';
import { EvaluationTrainerPortfolioTab } from './EvaluationTrainerPortfolioTab';

export type FormsSubView =
  | 'records'
  | 'templates'
  | 'guides'
  | 'trainer_portfolio'
  | 'stakeholder_feedback'
  | 'graduate_tracks';

type SpecialtyTabId = 'civil' | 'surveying' | 'software' | 'medical';

const SPECIALTY_TABS: {
  id: SpecialtyTabId;
  label: string;
  code: string;
  subtitle: string;
}[] = [
  {
    id: 'civil',
    label: 'الإنشاءات المدنية',
    code: 'CIV',
    subtitle: 'دبلوم تقنية الهندسة المدنية والإنشائية'
  },
  {
    id: 'surveying',
    label: 'المساحة',
    code: 'SUR',
    subtitle: 'دبلوم تقنية المساحة والخرائط'
  },
  {
    id: 'software',
    label: 'برمجيات الحاسب',
    code: 'SOF',
    subtitle: 'دبلوم تقنية البرمجة وتطوير الأنظمة'
  },
  {
    id: 'medical',
    label: 'الأجهزة الطبية',
    code: 'MED',
    subtitle: 'دبلوم تقنية الأجهزة الطبية والمسار التجسيري'
  }
];

function matchesSpecialtyTab(
  deptId: DepartmentId | 'all',
  tabId: SpecialtyTabId,
  includeShared: boolean
): boolean {
  if (deptId === 'all') return includeShared;
  if (tabId === 'medical') return deptId === 'medical' || deptId === 'bridging';
  return deptId === tabId;
}

interface EvaluationFormsTabProps {
  initialSubSection?: FormsSubView;
}

export const EvaluationFormsTab: React.FC<EvaluationFormsTabProps> = ({
  initialSubSection
}) => {
  const {
    currentUser,
    departments,
    courses,
    submissions,
    evaluationFormRecords,
    trainerPortfolios,
    stakeholderFeedbacks,
    graduateTracks,
    addEvaluationFormRecord,
    updateEvaluationFormRecord,
    deleteEvaluationFormRecord
  } = useApp();

  const [activeDeptTab, setActiveDeptTab] = useState<SpecialtyTabId>('civil');
  const [includeSharedRecords, setIncludeSharedRecords] = useState<boolean>(true);
  const [subView, setSubView] = useState<FormsSubView>(initialSubSection || 'records');
  const [searchTerm, setSearchTerm] = useState('');
  const [templateFilter, setTemplateFilter] = useState<OfficialFormTemplateId | 'all'>('all');
  const [indicatorFilter, setIndicatorFilter] = useState<'all' | '5.3.1' | '5.3.2'>('all');

  useEffect(() => {
    if (initialSubSection) {
      setSubView(initialSubSection);
    }
  }, [initialSubSection]);

  // Form Editor / Viewer Modal State
  const [isEditorOpen, setIsEditorOpen] = useState(false);
  const [isPrintPreviewMode, setIsPrintPreviewMode] = useState(false);
  const [editingRecordId, setEditingRecordId] = useState<string | null>(null);
  const [activeTemplateId, setActiveTemplateId] = useState<OfficialFormTemplateId>('trainer_observation_100');

  const [formDeptId, setFormDeptId] = useState<DepartmentId | 'all'>('all');
  const [formDate, setFormDate] = useState<string>(new Date().toISOString().split('T')[0]);
  const [formTerm, setFormTerm] = useState<string>('الجزء الثاني من الفصل الأول 1448/1449هـ');
  const [formPreparedBy, setFormPreparedBy] = useState<string>(currentUser.name);
  const [formReviewedBy, setFormReviewedBy] = useState<string>('د. أيمن العساف');
  const [formStatus, setFormStatus] = useState<EvaluationFormStatus>('قيد المراجعة');
  const [formMetadata, setFormMetadata] = useState<Record<string, string>>({});
  const [formRows, setFormRows] = useState<FormRowData[]>([]);
  const [formExtraRows, setFormExtraRows] = useState<FormRowData[]>([]);
  const [formNotes, setFormNotes] = useState<string>('');
  const [formStrengths, setFormStrengths] = useState<string>('');
  const [formImprovements, setFormImprovements] = useState<string>('');
  const [formSignOffNote, setFormSignOffNote] = useState<string>('');
  const [saveFeedback, setSaveFeedback] = useState<string>('');

  // Guide Image Lightbox State
  const [selectedGuideId, setSelectedGuideId] = useState<string>(OFFICIAL_GUIDE_DOCUMENTS[0].id);
  const [activePageIndex, setActivePageIndex] = useState<number>(0);
  const [lightboxImage, setLightboxImage] = useState<{ url: string; caption: string } | null>(null);
  const [failedImageUrls, setFailedImageUrls] = useState<Record<string, boolean>>({});

  // Delete Confirmation Modal State
  const [pendingDeleteRecord, setPendingDeleteRecord] = useState<EvaluationFormRecord | null>(null);
  const [isExportingPdf, setIsExportingPdf] = useState(false);
  const [offscreenPdfRecord, setOffscreenPdfRecord] = useState<EvaluationFormRecord | null>(null);
  const formSheetRef = useRef<HTMLDivElement>(null);
  const offscreenSheetRef = useRef<HTMLDivElement>(null);

  const activeTemplate: OfficialFormTemplateDefinition = useMemo(
    () => OFFICIAL_FORM_TEMPLATES.find(t => t.id === activeTemplateId) || OFFICIAL_FORM_TEMPLATES[0],
    [activeTemplateId]
  );

  const deptSummaryCounts = useMemo(() => {
    const counts: Record<
      SpecialtyTabId,
      { forms: number; portfolios: number; feedback: number; graduates: number; total: number }
    > = {
      civil: { forms: 0, portfolios: 0, feedback: 0, graduates: 0, total: 0 },
      surveying: { forms: 0, portfolios: 0, feedback: 0, graduates: 0, total: 0 },
      software: { forms: 0, portfolios: 0, feedback: 0, graduates: 0, total: 0 },
      medical: { forms: 0, portfolios: 0, feedback: 0, graduates: 0, total: 0 }
    };

    SPECIALTY_TABS.forEach(tab => {
      const f = evaluationFormRecords.filter(r =>
        matchesSpecialtyTab(r.departmentId, tab.id, includeSharedRecords)
      ).length;
      const p = trainerPortfolios.filter(r =>
        matchesSpecialtyTab(r.departmentId, tab.id, false)
      ).length;
      const s = stakeholderFeedbacks.filter(r =>
        matchesSpecialtyTab(r.departmentId, tab.id, includeSharedRecords)
      ).length;
      const g = graduateTracks.filter(r =>
        matchesSpecialtyTab(r.departmentId, tab.id, false)
      ).length;
      counts[tab.id] = { forms: f, portfolios: p, feedback: s, graduates: g, total: f + p + s + g };
    });

    return counts;
  }, [evaluationFormRecords, trainerPortfolios, stakeholderFeedbacks, graduateTracks, includeSharedRecords]);

  const activeSpecialtyMeta = useMemo(
    () => SPECIALTY_TABS.find(t => t.id === activeDeptTab) || SPECIALTY_TABS[0],
    [activeDeptTab]
  );

  const filteredRecords = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    return evaluationFormRecords.filter(rec => {
      if (!matchesSpecialtyTab(rec.departmentId, activeDeptTab, includeSharedRecords)) return false;
      if (templateFilter !== 'all' && rec.templateId !== templateFilter) return false;
      if (indicatorFilter !== 'all' && !rec.indicatorCode.includes(indicatorFilter)) return false;
      if (!q) return true;
      return (
        rec.formTitle.toLowerCase().includes(q) ||
        rec.preparedBy.toLowerCase().includes(q) ||
        rec.sourceDocTitle.toLowerCase().includes(q) ||
        Object.values(rec.metadata || {}).some(v => String(v).toLowerCase().includes(q))
      );
    });
  }, [
    evaluationFormRecords,
    activeDeptTab,
    includeSharedRecords,
    templateFilter,
    indicatorFilter,
    searchTerm
  ]);

  const liveMetrics = useMemo(
    () => computeFormSummaryMetrics(activeTemplateId, formRows),
    [activeTemplateId, formRows]
  );

  const openNewFromTemplate = (templateId: OfficialFormTemplateId) => {
    const tpl = OFFICIAL_FORM_TEMPLATES.find(t => t.id === templateId) || OFFICIAL_FORM_TEMPLATES[0];
    const draft = tpl.createDefaultDraft();
    setEditingRecordId(null);
    setActiveTemplateId(tpl.id);
    setFormDeptId(activeDeptTab);
    setFormDate(new Date().toISOString().split('T')[0]);
    setFormTerm('الجزء الثاني من الفصل الأول 1448/1449هـ');
    setFormPreparedBy(currentUser.name);
    setFormReviewedBy('د. أيمن العساف');
    setFormStatus('مسودة');
    setFormMetadata({ ...draft.metadata });
    setFormRows(draft.rows.map(r => ({ ...r })));
    setFormExtraRows((draft.extraRows || []).map(r => ({ ...r })));
    setFormNotes(draft.notes);
    setFormStrengths(draft.strengths);
    setFormImprovements(draft.improvements);
    setFormSignOffNote(draft.signOffNote);
    setSaveFeedback('');
    setIsPrintPreviewMode(false);
    setIsEditorOpen(true);
  };

  const openExistingRecord = (rec: EvaluationFormRecord, printMode = false) => {
    setEditingRecordId(rec.id);
    setActiveTemplateId(rec.templateId);
    setFormDeptId(rec.departmentId);
    setFormDate(rec.recordDate);
    setFormTerm(rec.term);
    setFormPreparedBy(rec.preparedBy);
    setFormReviewedBy(rec.reviewedBy || '');
    setFormStatus(rec.status);
    setFormMetadata({ ...(rec.metadata || {}) });
    setFormRows((rec.rows || []).map(r => ({ ...r })));
    setFormExtraRows((rec.extraRows || []).map(r => ({ ...r })));
    setFormNotes(rec.notes || '');
    setFormStrengths(rec.strengths || '');
    setFormImprovements(rec.improvements || '');
    setFormSignOffNote(rec.signOffNote || '');
    setSaveFeedback('');
    setIsPrintPreviewMode(printMode);
    setIsEditorOpen(true);
  };

  const handleRowCellChange = (
    target: 'primary' | 'extra',
    rowIndex: number,
    key: string,
    value: string | number,
    maxLimit?: number
  ) => {
    const normalizeVal = () => {
      if (typeof value === 'number') {
        if (Number.isNaN(value)) return 0;
        if (maxLimit !== undefined) return Math.min(maxLimit, Math.max(0, value));
        return Math.max(0, value);
      }
      return value;
    };

    const finalVal = normalizeVal();
    if (target === 'primary') {
      setFormRows(prev =>
        prev.map((row, idx) => {
          if (idx !== rowIndex) return row;
          const maxCell =
            activeTemplateId === 'trainer_observation_100' && key === 'earned'
              ? Number(row.maxScore) || 20
              : maxLimit;
          const clamped =
            typeof finalVal === 'number' && maxCell !== undefined
              ? Math.min(maxCell, Math.max(0, finalVal))
              : finalVal;
          return { ...row, [key]: clamped };
        })
      );
    } else {
      setFormExtraRows(prev =>
        prev.map((row, idx) => (idx === rowIndex ? { ...row, [key]: finalVal } : row))
      );
    }
  };

  const handleAddRow = (target: 'primary' | 'extra') => {
    const cols = target === 'primary' ? activeTemplate.columns : activeTemplate.extraColumns || [];
    const emptyRow: FormRowData = {};
    cols.forEach(c => {
      if (c.type === 'number') {
        emptyRow[c.key] = c.min ?? 0;
      } else if (c.type === 'select' && c.options && c.options.length > 0) {
        emptyRow[c.key] = c.options[0];
      } else {
        emptyRow[c.key] = '';
      }
    });
    if (target === 'primary') {
      setFormRows(prev => [...prev, emptyRow]);
    } else {
      setFormExtraRows(prev => [...prev, emptyRow]);
    }
  };

  const handleRemoveRow = (target: 'primary' | 'extra', rowIndex: number) => {
    if (target === 'primary') {
      setFormRows(prev => prev.filter((_, idx) => idx !== rowIndex));
    } else {
      setFormExtraRows(prev => prev.filter((_, idx) => idx !== rowIndex));
    }
  };

  const handlePopulateLiveResults = () => {
    if (activeTemplateId !== 'results_analysis_report') return;

    const rowsFromCourses: FormRowData[] = courses
      .filter(c => formDeptId === 'all' || c.departmentId === formDeptId)
      .map(c => {
        const courseSubs = submissions.filter(s => s.courseCode === c.code);
        const enrolledCount = c.enrolledTraineeIds?.length || courseSubs.length;
        if (courseSubs.length === 0) {
          return null;
        }
        const scores = courseSubs.map(s =>
          s.examScore !== undefined ? s.examScore : Math.round((s.score / (s.totalScore || 60)) * 60)
        );
        const highestScore = Math.max(...scores);
        const lowestScore = Math.min(...scores);
        const below60Count = courseSubs.filter(s => {
          const pct = s.finalTotalScore !== undefined ? s.finalTotalScore : s.percentage;
          return pct < 60;
        }).length;
        const deptName = departments.find(d => d.id === c.departmentId)?.name || c.departmentId;

        return {
          specialization: deptName,
          courseName: `${c.nameAr} (${c.code})`,
          creditHours: c.creditHours,
          enrolledCount: Math.max(enrolledCount, courseSubs.length),
          maxDegree: 60,
          highestScore,
          lowestScore,
          below60Count,
          absentCount: 0,
          deprivedCount: 0,
          toolType: 'اختبار + عملي',
          challenges: below60Count > 0 ? 'يتطلب دعم المهارات الأساسية لبعض المتدربين' : 'أداء مستقر ومتميز'
        } as FormRowData;
      })
      .filter((r): r is FormRowData => r !== null)
      .slice(0, 25);

    if (rowsFromCourses.length > 0) {
      setFormRows(rowsFromCourses);
      setSaveFeedback(`تم استيراد إحصاءات ${rowsFromCourses.length} مقرر من السجل الحي بالمنصة.`);
    } else {
      setSaveFeedback('لا توجد محاولات اختبارات مرصودة حالياً لاستيرادها؛ يمكنك التعبئة يدوياً.');
    }
  };

  const handleSaveForm = (e: React.FormEvent) => {
    e.preventDefault();
    const metrics = computeFormSummaryMetrics(activeTemplateId, formRows);

    const payload: Omit<EvaluationFormRecord, 'id' | 'createdAt' | 'updatedAt'> = {
      templateId: activeTemplate.id,
      formTitle: activeTemplate.title,
      indicatorCode: activeTemplate.indicatorCode,
      sourceDocTitle: activeTemplate.sourceDocTitle,
      departmentId: formDeptId,
      term: formTerm.trim() || '1448/1449هـ',
      recordDate: formDate,
      preparedBy: formPreparedBy.trim() || currentUser.name,
      reviewedBy: formReviewedBy.trim(),
      status: formStatus,
      ...metrics,
      metadata: formMetadata,
      rows: formRows,
      ...(formExtraRows.length > 0 ? { extraRows: formExtraRows } : {}),
      notes: formNotes.trim(),
      strengths: formStrengths.trim(),
      improvements: formImprovements.trim(),
      signOffNote: formSignOffNote.trim()
    };

    if (editingRecordId) {
      updateEvaluationFormRecord(editingRecordId, payload);
      setSaveFeedback('تم تحديث وحفظ النموذج الرسمي بنجاح.');
    } else {
      const created = addEvaluationFormRecord(payload);
      setEditingRecordId(created.id);
      setSaveFeedback('تم إنشاء وحفظ النموذج الجديد في سجل عمليات التقويم.');
    }
  };

  const handlePrintSheet = () => {
    triggerCourseReportPrint();
  };

  const handleDownloadActivePdf = async () => {
    if (!formSheetRef.current || isExportingPdf) return;
    setIsExportingPdf(true);
    try {
      await new Promise(resolve => setTimeout(resolve, 140));
      const res = await downloadElementAsPdf({
        element: formSheetRef.current,
        fileName: `${activeTemplate.shortTitle}_${formDate}`
      });
      setSaveFeedback(
        res.ok
          ? `تم تحميل النموذج بصيغة PDF بنجاح (${res.pages ?? 1} صفحة A4).`
          : res.error || 'تعذر تصدير ملف PDF.'
      );
      setTimeout(() => setSaveFeedback(''), 4000);
    } finally {
      setIsExportingPdf(false);
    }
  };

  const handleDownloadCardPdf = async (rec: EvaluationFormRecord) => {
    if (isExportingPdf) return;
    setIsExportingPdf(true);
    setOffscreenPdfRecord(rec);
    try {
      await new Promise(resolve => setTimeout(resolve, 260));
      if (offscreenSheetRef.current) {
        const res = await downloadElementAsPdf({
          element: offscreenSheetRef.current,
          fileName: `${rec.formTitle}_${rec.recordDate}`
        });
        setSaveFeedback(
          res.ok
            ? `تم تحميل نموذج «${rec.formTitle}» بصيغة PDF (${res.pages ?? 1} صفحة).`
            : res.error || 'تعذر تصدير ملف PDF.'
        );
        setTimeout(() => setSaveFeedback(''), 4000);
      }
    } finally {
      setOffscreenPdfRecord(null);
      setIsExportingPdf(false);
    }
  };

  const getObservationBandLabel = (score: number) => {
    if (score >= 90) return 'ممتاز (90–100)';
    if (score >= 80) return 'جيد جداً (80–89)';
    if (score >= 70) return 'جيد (70–79)';
    if (score >= 60) return 'مقبول (60–69)';
    return 'ضعيف (أقل من 60)';
  };

  const activeGuide =
    OFFICIAL_GUIDE_DOCUMENTS.find(g => g.id === selectedGuideId) || OFFICIAL_GUIDE_DOCUMENTS[0];
  const currentGuidePage = activeGuide.pageImages[activePageIndex] || activeGuide.pageImages[0];

  const getDeptLabel = (deptId: DepartmentId | 'all') =>
    deptId === 'all' ? 'كافة الأقسام والتخصصات' : departments.find(d => d.id === deptId)?.name || deptId;

  return (
    <div className="space-y-6">
      {/* Header Toolbar */}
      <div className="bg-white border border-[#DDD0C0] rounded-3xl p-5 shadow-xs space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div>
            <div className="flex flex-wrap items-center gap-2 text-xs text-[#7A6354] mb-1">
              <span className="font-bold text-[#8A5832]">النماذج والأدلة المعتمدة حسب الأقسام والتخصصات</span>
              <span aria-hidden="true">·</span>
              <span>4 تخصصات رئيسية</span>
              <span aria-hidden="true">·</span>
              <span className="tabular-nums">{OFFICIAL_FORM_TEMPLATES.length} قوالب تفاعلية</span>
              <span aria-hidden="true">·</span>
              <span>ملف المدرب والملاحظات ومسارات الخريجين مدمجة</span>
            </div>
            <h3 className="text-lg font-black text-[#2B180D]">
              حزمة نماذج عمليات التقويم والأدلة الإجرائية وملفات الأقسام
            </h3>
            <p className="text-xs text-[#6B5344] mt-0.5">
              استعراض وإضافة وتعديل وحفظ وطباعة كافة النماذج والأدلة الرسمية وملف المدرب وملاحظات المتدربين وأصحاب العمل ومسارات الخريجين لكل قسم بهوية بصرية مستقلة.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <a
              href={EVALUATION_DRIVE_FOLDER_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="px-3.5 py-2.5 rounded-xl bg-[#FAF7F2] hover:bg-[#FAF0E4] text-[#3E2718] border border-[#D8C7B5] font-bold text-xs inline-flex items-center gap-1.5 whitespace-nowrap shrink-0"
            >
              <ExternalLink className="w-4 h-4 text-[#8A5832]" />
              <span>مجلد Drive الأصلي</span>
            </a>

            <button
              type="button"
              onClick={() => openNewFromTemplate('trainer_observation_100')}
              className="px-4 py-2.5 rounded-xl bg-[#3E2718] hover:bg-[#2B1B10] text-[#FAF7F2] font-bold text-xs inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0 shadow-xs"
            >
              <Plus className="w-4 h-4 text-[#E2B77D]" />
              <span>إضافة نموذج لقسم {activeSpecialtyMeta.label}</span>
            </button>
          </div>
        </div>

        {/* 4 Main Specialty Tabs */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5 pt-1">
          {SPECIALTY_TABS.map(tab => {
            const isSelected = activeDeptTab === tab.id;
            const c = deptSummaryCounts[tab.id];
            const icon =
              tab.id === 'civil' ? (
                <Building2 className={`w-5 h-5 ${isSelected ? 'text-[#E2B77D]' : 'text-[#8A5832]'}`} />
              ) : tab.id === 'surveying' ? (
                <Compass className={`w-5 h-5 ${isSelected ? 'text-[#A3C9A8]' : 'text-[#3A5A40]'}`} />
              ) : tab.id === 'software' ? (
                <Code2 className={`w-5 h-5 ${isSelected ? 'text-[#93C5FD]' : 'text-[#2A6F97]'}`} />
              ) : (
                <Activity className={`w-5 h-5 ${isSelected ? 'text-[#FDA4AF]' : 'text-[#A63446]'}`} />
              );

            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveDeptTab(tab.id)}
                className={`text-right p-3.5 rounded-2xl border transition-all cursor-pointer flex flex-col justify-between gap-2 ${
                  isSelected
                    ? 'bg-[#3E2718] text-[#FAF7F2] border-[#3E2718] shadow-md'
                    : 'bg-[#FAF7F2] text-[#2B180D] border-[#DDD0C0] hover:border-[#8A5832] hover:bg-white'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    {icon}
                    <span className="font-black text-sm">{tab.label}</span>
                  </div>
                  <span
                    className={`font-mono text-[11px] font-bold ${
                      isSelected ? 'text-[#E2B77D]' : 'text-[#8A5832]'
                    }`}
                  >
                    {tab.code}
                  </span>
                </div>

                <div
                  className={`text-[11px] truncate ${
                    isSelected ? 'text-[#E6DACD]' : 'text-[#6B5344]'
                  }`}
                >
                  {tab.subtitle}
                </div>

                <div
                  className={`text-[11px] font-bold pt-1.5 border-t tabular-nums flex items-center justify-between ${
                    isSelected
                      ? 'border-white/15 text-[#F3D7B0]'
                      : 'border-[#E6DACD] text-[#4B3425]'
                  }`}
                >
                  <span>
                    {c.forms} نموذج · {c.portfolios} مدرب
                  </span>
                  <span>
                    {c.feedback} ملاحظات · {c.graduates} خريج
                  </span>
                </div>
              </button>
            );
          })}
        </div>

        {/* Active Department Shared Records Toggle & Summary */}
        <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-2.5 rounded-2xl bg-[#FAF7F2] border border-[#E6DACD] text-xs">
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-black text-[#2B180D]">القسم النشط: {activeSpecialtyMeta.label}</span>
            <span aria-hidden="true" className="text-[#8A7363]">·</span>
            <span className="text-[#6B5344]">
              تشمل هذه المساحة كافة النماذج الرسمية والأدلة وملف المدرب وملاحظات المتدربين وأصحاب العمل ومسارات الخريجين
            </span>
          </div>

          <label className="inline-flex items-center gap-2 cursor-pointer font-bold text-[#3E2718] shrink-0">
            <input
              type="checkbox"
              checked={includeSharedRecords}
              onChange={e => setIncludeSharedRecords(e.target.checked)}
              className="w-4 h-4 accent-[#3E2718] rounded cursor-pointer"
            />
            <span>إدراج النماذج المشتركة للمعهد</span>
          </label>
        </div>

        {/* 6 Merged Sub-Section Tabs Inside Active Specialty */}
        <div className="flex flex-wrap items-center gap-1.5 p-1.5 bg-[#EDE3D6] border border-[#DDD0C0] rounded-2xl">
          <button
            type="button"
            onClick={() => setSubView('records')}
            className={`flex-1 min-w-[155px] py-2.5 px-3 rounded-xl text-xs font-black transition-colors inline-flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0 ${
              subView === 'records'
                ? 'bg-white text-[#2B180D] shadow-xs'
                : 'text-[#4B3425] hover:bg-white/60'
            }`}
          >
            <ClipboardList className="w-4 h-4 text-[#8A5832]" />
            <span className="tabular-nums">
              سجل النماذج ({deptSummaryCounts[activeDeptTab].forms})
            </span>
          </button>

          <button
            type="button"
            onClick={() => setSubView('templates')}
            className={`flex-1 min-w-[155px] py-2.5 px-3 rounded-xl text-xs font-black transition-colors inline-flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0 ${
              subView === 'templates'
                ? 'bg-white text-[#2B180D] shadow-xs'
                : 'text-[#4B3425] hover:bg-white/60'
            }`}
          >
            <FileSpreadsheet className="w-4 h-4 text-[#3A5A40]" />
            <span className="tabular-nums">القوالب العشرة ({OFFICIAL_FORM_TEMPLATES.length})</span>
          </button>

          <button
            type="button"
            onClick={() => setSubView('guides')}
            className={`flex-1 min-w-[150px] py-2.5 px-3 rounded-xl text-xs font-black transition-colors inline-flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0 ${
              subView === 'guides'
                ? 'bg-white text-[#2B180D] shadow-xs'
                : 'text-[#4B3425] hover:bg-white/60'
            }`}
          >
            <ImageIcon className="w-4 h-4 text-[#8A5832]" />
            <span className="tabular-nums">الأدلة الإجرائية ({OFFICIAL_GUIDE_DOCUMENTS.length})</span>
          </button>

          <button
            type="button"
            onClick={() => setSubView('trainer_portfolio')}
            className={`flex-1 min-w-[155px] py-2.5 px-3 rounded-xl text-xs font-black transition-colors inline-flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0 ${
              subView === 'trainer_portfolio'
                ? 'bg-white text-[#2B180D] shadow-xs'
                : 'text-[#4B3425] hover:bg-white/60'
            }`}
          >
            <BookOpen className="w-4 h-4 text-[#8A5832]" />
            <span className="tabular-nums">
              ملف المدرب ({deptSummaryCounts[activeDeptTab].portfolios})
            </span>
          </button>

          <button
            type="button"
            onClick={() => setSubView('stakeholder_feedback')}
            className={`flex-1 min-w-[175px] py-2.5 px-3 rounded-xl text-xs font-black transition-colors inline-flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0 ${
              subView === 'stakeholder_feedback'
                ? 'bg-white text-[#2B180D] shadow-xs'
                : 'text-[#4B3425] hover:bg-white/60'
            }`}
          >
            <MessageSquare className="w-4 h-4 text-[#8A5832]" />
            <span className="tabular-nums">
              ملاحظات المتدربين والعمل ({deptSummaryCounts[activeDeptTab].feedback})
            </span>
          </button>

          <button
            type="button"
            onClick={() => setSubView('graduate_tracks')}
            className={`flex-1 min-w-[165px] py-2.5 px-3 rounded-xl text-xs font-black transition-colors inline-flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0 ${
              subView === 'graduate_tracks'
                ? 'bg-white text-[#2B180D] shadow-xs'
                : 'text-[#4B3425] hover:bg-white/60'
            }`}
          >
            <GraduationCap className="w-4 h-4 text-[#3A5A40]" />
            <span className="tabular-nums">
              مسارات الخريجين ({deptSummaryCounts[activeDeptTab].graduates})
            </span>
          </button>
        </div>
      </div>

      {/* VIEW 1: Saved Filled Official Form Records */}
      {subView === 'records' && (
        <div className="space-y-4">
          {/* Filter Bar */}
          <div className="flex flex-col md:flex-row items-center gap-3 bg-[#FAF7F2] p-3.5 rounded-2xl border border-[#DDD0C0]">
            <div className="relative flex-1 w-full">
              <Search className="w-4 h-4 text-[#8A7363] absolute right-3 top-2.5" />
              <input
                type="text"
                value={searchTerm}
                onChange={e => setSearchTerm(e.target.value)}
                placeholder="بحث بعنوان النموذج، اسم المدرب، المعد، أو المقرر..."
                className="w-full pl-3 pr-9 py-2 bg-white border border-[#D8C7B5] rounded-xl text-xs text-[#2B180D] placeholder-[#9C8A7C] focus:outline-none focus:border-[#8A5832]"
              />
            </div>

            <div className="flex flex-wrap items-center gap-2 w-full md:w-auto">
              <select
                value={templateFilter}
                onChange={e => setTemplateFilter(e.target.value as OfficialFormTemplateId | 'all')}
                className="py-2 px-3 bg-white border border-[#D8C7B5] rounded-xl text-xs text-[#2B180D] focus:outline-none focus:border-[#8A5832]"
              >
                <option value="all">جميع أنواع النماذج</option>
                {OFFICIAL_FORM_TEMPLATES.map(tpl => (
                  <option key={tpl.id} value={tpl.id}>
                    {tpl.shortTitle}
                  </option>
                ))}
              </select>

              <select
                value={indicatorFilter}
                onChange={e => setIndicatorFilter(e.target.value as 'all' | '5.3.1' | '5.3.2')}
                className="py-2 px-3 bg-white border border-[#D8C7B5] rounded-xl text-xs text-[#2B180D] focus:outline-none focus:border-[#8A5832]"
              >
                <option value="all">كل المؤشرات (5.3.1 / 5.3.2)</option>
                <option value="5.3.1">مؤشر 5.3.1 فقط</option>
                <option value="5.3.2">مؤشر 5.3.2 فقط</option>
              </select>
            </div>
          </div>

          {/* Specialty Forms Analytics Overview */}
          <SpecialtyFormsOverviewChart
            records={filteredRecords}
            specialtyLabel={activeSpecialtyMeta.label}
          />

          {/* Records Grid */}
          {filteredRecords.length === 0 ? (
            <div className="bg-white border border-[#DDD0C0] rounded-3xl p-10 text-center space-y-3">
              <FileText className="w-10 h-10 mx-auto text-[#C4B19F]" />
              <div className="font-black text-sm text-[#2B180D]">لا توجد نماذج تطابق معايير البحث الحالية</div>
              <p className="text-xs text-[#7A6354]">يمكنك تعبئة نموذج جديد من أي من القوالب الرسمية العشرة المعتمدة.</p>
              <button
                type="button"
                onClick={() => setSubView('templates')}
                className="px-4 py-2 rounded-xl bg-[#3E2718] text-[#FAF7F2] font-bold text-xs cursor-pointer whitespace-nowrap"
              >
                استعراض القوالب الرسمية
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {filteredRecords.map(rec => {
                const tpl = OFFICIAL_FORM_TEMPLATES.find(t => t.id === rec.templateId);
                const bannerSrc = generateEvaluationModelBanner({
                  modelKey: rec.templateId,
                  title: rec.formTitle,
                  subtitle: `${tpl?.category || 'نموذج تقويم'} · ${getDeptLabel(rec.departmentId)}`,
                  indicatorCode: rec.indicatorCode,
                  departmentId: rec.departmentId
                });
                return (
                  <div
                    key={rec.id}
                    className="bg-white border border-[#DDD0C0] rounded-3xl overflow-hidden flex flex-col justify-between hover:border-[#8A5832] transition-colors shadow-xs"
                  >
                    <div className="h-28 w-full overflow-hidden bg-[#23150B]">
                      <img
                        src={bannerSrc}
                        alt={rec.formTitle}
                        className="w-full h-full object-cover"
                      />
                    </div>

                    <div className="p-5 flex-1 flex flex-col justify-between gap-4">
                      <div className="space-y-2">
                        {/* Unboxed Typographic Metadata Row */}
                        <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-[#7A6354]">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span className="font-bold text-[#3E2718]">
                              {getDeptLabel(rec.departmentId)}
                            </span>
                            <span aria-hidden="true">·</span>
                            <span className="font-mono font-bold text-[#8A5832] tabular-nums">
                              مؤشر {rec.indicatorCode}
                            </span>
                            <span aria-hidden="true">·</span>
                            <span className="tabular-nums">{rec.recordDate}</span>
                          </div>

                          <span
                            className={`font-bold text-[11px] ${
                              rec.status === 'معتمد'
                                ? 'text-[#3A5A40]'
                                : rec.status === 'قيد المراجعة'
                                ? 'text-[#8A5832]'
                                : 'text-[#7A6354]'
                            }`}
                          >
                            {rec.status}
                          </span>
                        </div>

                        <h4 className="font-black text-sm text-[#2B180D] leading-snug">
                          {rec.formTitle}
                        </h4>

                        <div className="text-xs text-[#6B5344] space-y-1">
                          <div>
                            المصدر: <span className="font-semibold text-[#3E2718]">{rec.sourceDocTitle}</span>
                          </div>
                          <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                            <span>الإعداد: <strong className="text-[#2B180D]">{rec.preparedBy}</strong></span>
                            {rec.metadata?.trainerName && (
                              <span>المدرب: <strong className="text-[#2B180D]">{rec.metadata.trainerName}</strong></span>
                            )}
                            {rec.metadata?.courseName && (
                              <span>المقرر: <strong className="text-[#2B180D]">{rec.metadata.courseName}</strong></span>
                            )}
                          </div>
                        </div>
                      </div>

                      <div className="pt-3 border-t border-[#EFE6DC] flex flex-wrap items-center justify-between gap-2">
                        <div className="text-xs font-bold text-[#3E2718] tabular-nums">
                          {rec.totalScore !== undefined && rec.maxScore !== undefined ? (
                            <span>
                              الدرجة: <span className="text-[#3A5A40] font-black">{rec.totalScore} / {rec.maxScore}</span>
                              {rec.achievementRate !== undefined && (
                                <span className="text-[#7A6354] mr-1.5">({rec.achievementRate}%)</span>
                              )}
                            </span>
                          ) : rec.achievementRate !== undefined ? (
                            <span>
                              نسبة الإنجاز: <span className="text-[#3A5A40] font-black">{rec.achievementRate}%</span>
                            </span>
                          ) : (
                            <span>عدد البنود: {rec.rows?.length || 0}</span>
                          )}
                        </div>

                        <div className="flex flex-wrap items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => handleDownloadCardPdf(rec)}
                            disabled={isExportingPdf}
                            className="px-3 py-1.5 rounded-lg bg-[#EBF3EC] hover:bg-[#DCEBDD] text-[#2C4A32] border border-[#C5DEC9] font-bold text-[11px] inline-flex items-center gap-1 cursor-pointer whitespace-nowrap shrink-0 disabled:opacity-50"
                          >
                            <FileDown className="w-3.5 h-3.5 text-[#3A5A40]" />
                            <span>PDF</span>
                          </button>

                          <button
                            type="button"
                            onClick={() => openExistingRecord(rec, true)}
                            className="px-3 py-1.5 rounded-lg bg-[#FAF7F2] hover:bg-[#FAF0E4] text-[#3E2718] border border-[#D8C7B5] font-bold text-[11px] inline-flex items-center gap-1 cursor-pointer whitespace-nowrap shrink-0"
                          >
                            <Printer className="w-3.5 h-3.5 text-[#8A5832]" />
                            <span>طباعة</span>
                          </button>

                          <button
                            type="button"
                            onClick={() => openExistingRecord(rec, false)}
                            className="px-3 py-1.5 rounded-lg bg-[#3E2718] hover:bg-[#2B1B10] text-[#FAF7F2] font-bold text-[11px] inline-flex items-center gap-1 cursor-pointer whitespace-nowrap shrink-0"
                          >
                            <Edit3 className="w-3.5 h-3.5 text-[#E2B77D]" />
                            <span>تعديل وحفظ</span>
                          </button>

                          <button
                            type="button"
                            onClick={() => setPendingDeleteRecord(rec)}
                            aria-label={`حذف ${rec.formTitle}`}
                            className="p-1.5 rounded-lg bg-[#FDF0EE] hover:bg-[#F9DFDB] text-[#A24838] border border-[#F2C4BE] cursor-pointer shrink-0"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* VIEW 2: Interactive 10 Official Form Templates Catalog */}
      {subView === 'templates' && (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {OFFICIAL_FORM_TEMPLATES.map((tpl, idx) => {
            const tplBannerSrc = generateEvaluationModelBanner({
              modelKey: tpl.id,
              title: tpl.title,
              subtitle: `${tpl.category} · ${activeSpecialtyMeta.label}`,
              indicatorCode: tpl.indicatorCode,
              departmentId: activeDeptTab
            });
            return (
              <div
                key={tpl.id}
                className="bg-white border border-[#DDD0C0] rounded-3xl overflow-hidden flex flex-col justify-between hover:border-[#8A5832] transition-colors shadow-xs"
              >
                <div className="h-24 w-full overflow-hidden bg-[#23150B]">
                  <img
                    src={tplBannerSrc}
                    alt={tpl.title}
                    className="w-full h-full object-cover"
                  />
                </div>

                <div className="p-5 flex-1 flex flex-col justify-between gap-4">
                  <div className="space-y-2">
                    <div className="flex items-center justify-between gap-2 text-[11px] text-[#7A6354]">
                      <span className="font-mono font-bold text-[#8A5832] tabular-nums">
                        {String(idx + 1).padStart(2, '0')}. مؤشر {tpl.indicatorCode}
                      </span>
                      <span>{tpl.category}</span>
                    </div>

                    <h4 className="font-black text-sm text-[#2B180D] leading-snug">{tpl.title}</h4>
                    <p className="text-xs text-[#4B3425] leading-relaxed">{tpl.description}</p>

                    <div className="text-[11px] text-[#7A6354] pt-1">
                      المصدر: <span className="font-semibold text-[#3E2718]">{tpl.sourceDocTitle}</span>
                    </div>
                  </div>

                  <div className="pt-3 border-t border-[#EFE6DC] flex items-center justify-between gap-2">
                    <span className="text-[11px] text-[#6B5344] tabular-nums">
                      {tpl.columns.length} حقول{tpl.extraColumns ? ' · جدولان' : ''}
                    </span>
                    <button
                      type="button"
                      onClick={() => openNewFromTemplate(tpl.id)}
                      className="px-3.5 py-2 rounded-xl bg-[#3E2718] hover:bg-[#2B1B10] text-[#FAF7F2] font-bold text-xs inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0"
                    >
                      <Plus className="w-3.5 h-3.5 text-[#E2B77D]" />
                      <span>تعبئة وحفظ للقسم</span>
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* VIEW 3: Extracted Official Guides & Page Images + Source DOCX Downloads */}
      {subView === 'guides' && (
        <div className="space-y-5">
          {/* Guide Selector Strip with Visual Identity Banners */}
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-3">
            {OFFICIAL_GUIDE_DOCUMENTS.map(docGuide => {
              const isSelected = docGuide.id === activeGuide.id;
              const guideBannerSrc = generateEvaluationModelBanner({
                modelKey: docGuide.id as EvaluationModelBannerKey,
                title: docGuide.title,
                subtitle: docGuide.issuer,
                indicatorCode: docGuide.indicatorCode,
                departmentId: activeDeptTab
              });
              return (
                <button
                  key={docGuide.id}
                  type="button"
                  onClick={() => {
                    setSelectedGuideId(docGuide.id);
                    setActivePageIndex(0);
                  }}
                  className={`text-right rounded-2xl border overflow-hidden transition-all cursor-pointer flex flex-col justify-between ${
                    isSelected
                      ? 'bg-[#3E2718] text-[#FAF7F2] border-[#3E2718] shadow-md'
                      : 'bg-white text-[#2B180D] border-[#DDD0C0] hover:border-[#8A5832]'
                  }`}
                >
                  <div className="h-20 w-full overflow-hidden bg-[#23150B]">
                    <img
                      src={guideBannerSrc}
                      alt={docGuide.title}
                      className="w-full h-full object-cover"
                    />
                  </div>
                  <div className="p-3.5 space-y-1.5">
                    <div
                      className={`text-[11px] font-bold tabular-nums ${
                        isSelected ? 'text-[#E2B77D]' : 'text-[#8A5832]'
                      }`}
                    >
                      مؤشر {docGuide.indicatorCode} · {docGuide.pageImages.length} صفحات
                    </div>
                    <div className="font-black text-xs leading-snug">{docGuide.title}</div>
                    <div className={`text-[10px] ${isSelected ? 'text-[#D8C7B5]' : 'text-[#7A6354]'}`}>
                      {docGuide.issuer}
                    </div>
                  </div>
                </button>
              );
            })}
          </div>

          {/* Active Guide Viewer */}
          <div className="bg-white border border-[#DDD0C0] rounded-3xl p-5 grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            <div className="lg:col-span-5 space-y-4">
              <div className="space-y-1.5 border-b border-[#EFE6DC] pb-3">
                <div className="text-[11px] font-bold text-[#8A5832]">
                  {activeGuide.issuer} · مؤشر {activeGuide.indicatorCode}
                </div>
                <h4 className="text-base font-black text-[#2B180D]">{activeGuide.title}</h4>
                <p className="text-xs text-[#4B3425] leading-relaxed">{activeGuide.summary}</p>
              </div>

              <div className="space-y-2">
                <div className="text-xs font-black text-[#2B180D] flex items-center gap-1.5">
                  <BookOpen className="w-4 h-4 text-[#3A5A40]" />
                  <span>أبرز الضوابط والمحتويات المضمنة</span>
                </div>
                <ul className="space-y-2 text-xs text-[#4B3425]">
                  {activeGuide.highlights.map((h, i) => (
                    <li key={i} className="p-2.5 rounded-xl bg-[#FAF7F2] border border-[#EFE6DC]">
                      {h}
                    </li>
                  ))}
                </ul>
              </div>

              {/* Page Thumbnails Selector */}
              <div className="space-y-2">
                <div className="text-xs font-black text-[#2B180D] flex items-center gap-1.5">
                  <Layers className="w-4 h-4 text-[#8A5832]" />
                  <span>صفحات الوثيقة ({activeGuide.pageImages.length})</span>
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                  {activeGuide.pageImages.map((pg, idx) => (
                    <button
                      key={pg.url}
                      type="button"
                      onClick={() => setActivePageIndex(idx)}
                      className={`p-2 rounded-xl border text-right text-[11px] font-bold cursor-pointer transition-colors tabular-nums ${
                        idx === activePageIndex
                          ? 'bg-[#3E2718] text-[#FAF7F2] border-[#3E2718]'
                          : 'bg-[#FAF7F2] text-[#3E2718] border-[#E0D5C7] hover:border-[#8A5832]'
                      }`}
                    >
                      صفحة {idx + 1}
                    </button>
                  ))}
                </div>
              </div>

              {/* Source .docx Files Direct Downloads */}
              <div className="pt-3 border-t border-[#EFE6DC] space-y-2">
                <div className="text-xs font-black text-[#2B180D]">تحميل ملفات Word الأصلية من Drive:</div>
                <div className="flex flex-wrap gap-2">
                  {EVALUATION_ATTACHMENTS.map(att => (
                    <a
                      key={att.id}
                      href={att.localFileUrl}
                      download={att.title}
                      className="px-3 py-1.5 rounded-lg bg-[#EBF3EC] hover:bg-[#D8EAD9] text-[#3A5A40] border border-[#C5DEC9] font-bold text-[11px] inline-flex items-center gap-1 whitespace-nowrap"
                    >
                      <Download className="w-3.5 h-3.5" />
                      <span>{att.title}</span>
                    </a>
                  ))}
                </div>
              </div>
            </div>

            {/* Active Page Image Preview */}
            <div className="lg:col-span-7 space-y-3">
              <div className="flex items-center justify-between gap-2 text-xs">
                <span className="font-bold text-[#2B180D]">{currentGuidePage.caption}</span>
                <button
                  type="button"
                  onClick={() => setLightboxImage(currentGuidePage)}
                  className="px-3 py-1.5 rounded-lg bg-[#FAF7F2] hover:bg-[#FAF0E4] border border-[#D8C7B5] text-[#3E2718] font-bold text-[11px] inline-flex items-center gap-1 cursor-pointer whitespace-nowrap shrink-0"
                >
                  <Eye className="w-3.5 h-3.5 text-[#8A5832]" />
                  <span>تكبير الصفحة</span>
                </button>
              </div>

              <div className="border border-[#DDD0C0] rounded-2xl bg-[#FAF7F2] p-3 flex items-center justify-center min-h-[420px]">
                {failedImageUrls[currentGuidePage.url] ? (
                  <div className="text-center space-y-2 p-8 text-[#6B5344]">
                    <FileText className="w-10 h-10 mx-auto text-[#8A5832]" />
                    <div className="font-bold text-sm text-[#2B180D]">{currentGuidePage.caption}</div>
                    <p className="text-xs">تعذر عرض الصورة؛ يمكنك فتح الوثيقة عبر Google Drive أو تحميل ملف Word الأصلي.</p>
                  </div>
                ) : (
                  <img
                    src={currentGuidePage.url}
                    alt={currentGuidePage.caption}
                    referrerPolicy="no-referrer"
                    onError={() =>
                      setFailedImageUrls(prev => ({ ...prev, [currentGuidePage.url]: true }))
                    }
                    className="max-h-[620px] w-auto object-contain rounded-xl border border-[#E6DACD] bg-white shadow-xs"
                  />
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* VIEW 4: Merged Trainer Portfolio Tab Scoped to Active Department */}
      {subView === 'trainer_portfolio' && (
        <EvaluationTrainerPortfolioTab scopedDepartmentId={activeDeptTab} />
      )}

      {/* VIEW 5: Merged Stakeholder Feedback Tab Scoped to Active Department */}
      {subView === 'stakeholder_feedback' && (
        <EvaluationStakeholderNotesTab scopedDepartmentId={activeDeptTab} />
      )}

      {/* VIEW 6: Merged Graduate Tracks Tab Scoped to Active Department */}
      {subView === 'graduate_tracks' && (
        <EvaluationGraduateTracksTab scopedDepartmentId={activeDeptTab} />
      )}

      {/* Interactive Fillable & Printable Form Modal */}
      {isEditorOpen && (
        <div
          className="fixed inset-0 z-50 bg-[#2B180D]/80 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto print:static print:bg-white print:p-0"
          dir="rtl"
        >
          <div className="bg-[#FAF7F2] border border-[#DDD0C0] rounded-3xl max-w-6xl w-full p-6 shadow-2xl space-y-5 my-4 max-h-[94vh] overflow-y-auto print:max-h-none print:shadow-none print:border-0 print:bg-white print:p-0">
            {/* Modal Top Action Bar */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-[#E6DACD] no-print">
              <div>
                <div className="text-[11px] font-bold text-[#8A5832]">
                  {activeTemplate.sourceDocTitle} · مؤشر {activeTemplate.indicatorCode}
                </div>
                <h4 className="font-black text-base text-[#2B180D]">{activeTemplate.title}</h4>
              </div>

              <div className="flex flex-wrap items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => setIsPrintPreviewMode(prev => !prev)}
                  className="px-3.5 py-2 rounded-xl bg-white hover:bg-[#FAF0E4] text-[#3E2718] border border-[#D8C7B5] font-bold text-xs inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
                >
                  <Eye className="w-4 h-4 text-[#8A5832]" />
                  <span>{isPrintPreviewMode ? 'العودة لوضع التعديل' : 'معاينة قبل الطباعة'}</span>
                </button>

                <button
                  type="submit"
                  form="official-eval-form"
                  className="px-3.5 py-2 rounded-xl bg-[#3A5A40] hover:bg-[#2C4A32] text-white font-bold text-xs inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
                >
                  <Save className="w-4 h-4" />
                  <span>{editingRecordId ? 'حفظ التعديل' : 'حفظ النموذج'}</span>
                </button>

                <button
                  type="button"
                  onClick={handleDownloadActivePdf}
                  disabled={isExportingPdf}
                  className="px-3.5 py-2 rounded-xl bg-[#EBF3EC] hover:bg-[#DCEBDD] text-[#2C4A32] border border-[#C5DEC9] font-bold text-xs inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap disabled:opacity-60"
                >
                  <FileDown className="w-4 h-4 text-[#3A5A40]" />
                  <span>{isExportingPdf ? 'جارٍ التصدير...' : 'تحميل PDF'}</span>
                </button>

                <button
                  type="button"
                  onClick={handlePrintSheet}
                  className="px-3.5 py-2 rounded-xl bg-[#3E2718] hover:bg-[#2B1B10] text-[#FAF7F2] font-bold text-xs inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
                >
                  <Printer className="w-4 h-4 text-[#E2B77D]" />
                  <span>طباعة (A4)</span>
                </button>

                <button
                  type="button"
                  onClick={() => setIsEditorOpen(false)}
                  className="p-2 rounded-xl bg-[#EDE3D6] text-[#4A3222] hover:text-[#2B180D] cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            {saveFeedback && (
              <div className="p-3 rounded-xl bg-[#EBF3EC] border border-[#C5DEC9] text-[#2C4A32] text-xs font-bold flex items-center gap-2 no-print">
                <CheckCircle2 className="w-4 h-4 text-[#3A5A40] shrink-0" />
                <span>{saveFeedback}</span>
              </div>
            )}

            {/* Printable & Interactive Form Sheet */}
            <form id="official-eval-form" onSubmit={handleSaveForm} className="space-y-5">
              <div
                ref={formSheetRef}
                className="print-course-report-sheet bg-white border border-[#DDD0C0] rounded-2xl p-6 space-y-5"
              >
                {/* Unique Visual Identity Banner inside Form Editor & A4 Print Sheet */}
                <div className="rounded-2xl overflow-hidden border border-[#DDD0C0] h-28 sm:h-32 w-full bg-[#23150B]">
                  <img
                    src={generateEvaluationModelBanner({
                      modelKey: activeTemplate.id,
                      title: activeTemplate.title,
                      subtitle: `${activeTemplate.category} · ${getDeptLabel(formDeptId)}`,
                      indicatorCode: activeTemplate.indicatorCode,
                      departmentId: formDeptId
                    })}
                    alt={activeTemplate.title}
                    className="w-full h-full object-cover"
                  />
                </div>

                {/* Official Institute Letterhead Header */}
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b-2 border-[#3E2718]">
                  <div className="space-y-1">
                    <div className="text-[11px] font-bold text-[#8A5832]">
                      المؤسسة العامة للتدريب التقني والمهني · معهد أجا العالي للتدريب
                    </div>
                    <h3 className="text-base font-black text-[#2B180D]">{activeTemplate.title}</h3>
                    <div className="text-[11px] text-[#6B5344]">
                      <span>{formTerm}</span>
                      <span aria-hidden="true"> · </span>
                      <span>{getDeptLabel(formDeptId)}</span>
                      <span aria-hidden="true"> · </span>
                      <span className="tabular-nums">التاريخ: {formDate}</span>
                    </div>
                  </div>

                  {/* Live Score Summary Box */}
                  <div className="text-left sm:text-right bg-[#FAF7F2] border border-[#E0D5C7] rounded-xl px-4 py-2.5 shrink-0">
                    {activeTemplate.scoreSummaryMode === 'observation_100' && (
                      <div className="space-y-0.5 tabular-nums">
                        <div className="text-[10px] text-[#7A6354] font-bold">المجموع النهائي للدرجات</div>
                        <div className="text-lg font-black text-[#3A5A40]">
                          {liveMetrics.totalScore ?? 0} / {liveMetrics.maxScore ?? 100}
                        </div>
                        <div className="text-[11px] font-bold text-[#8A5832]">
                          {getObservationBandLabel(liveMetrics.totalScore ?? 0)}
                        </div>
                      </div>
                    )}
                    {activeTemplate.scoreSummaryMode === 'recommendations_pct' && (
                      <div className="space-y-0.5 tabular-nums">
                        <div className="text-[10px] text-[#7A6354] font-bold">النسبة الإجمالية للتوصيات المنفذة</div>
                        <div className="text-lg font-black text-[#3A5A40]">
                          {liveMetrics.achievementRate ?? 0}%
                        </div>
                      </div>
                    )}
                    {activeTemplate.scoreSummaryMode === 'average_5_to_100' && (
                      <div className="space-y-0.5 tabular-nums">
                        <div className="text-[10px] text-[#7A6354] font-bold">نتيجة تحكيم الأسئلة</div>
                        <div className="text-lg font-black text-[#3A5A40]">
                          {liveMetrics.totalScore ?? 0} / {liveMetrics.maxScore ?? 30} ({liveMetrics.achievementRate ?? 0}%)
                        </div>
                      </div>
                    )}
                    {activeTemplate.scoreSummaryMode === 'performance_weighted_100' && (
                      <div className="space-y-0.5 tabular-nums">
                        <div className="text-[10px] text-[#7A6354] font-bold">المتوسط الموزون الشامل</div>
                        <div className="text-lg font-black text-[#3A5A40]">
                          {liveMetrics.totalScore ?? 0} / 100
                        </div>
                      </div>
                    )}
                    {activeTemplate.scoreSummaryMode === 'none' && (
                      <div className="space-y-0.5">
                        <div className="text-[10px] text-[#7A6354] font-bold">حالة الاعتماد</div>
                        <div className="text-sm font-black text-[#3E2718]">{formStatus}</div>
                      </div>
                    )}
                  </div>
                </div>

                {/* Form Data Recharts Analytics Chart */}
                <OfficialFormRecordChart
                  templateId={activeTemplateId}
                  rows={formRows}
                  extraRows={formExtraRows}
                  disableAnimation={isPrintPreviewMode || isExportingPdf}
                />

                {/* General Record Header Controls (Editable in Edit Mode, Compact Grid in Print) */}
                {!isPrintPreviewMode ? (
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 bg-[#FAF7F2] p-4 rounded-xl border border-[#E6DACD] text-xs no-print">
                    <div>
                      <label className="block font-bold text-[#4B3425] mb-1">القسم / المسار</label>
                      <select
                        value={formDeptId}
                        onChange={e => setFormDeptId(e.target.value as DepartmentId | 'all')}
                        className="w-full px-3 py-2 bg-white border border-[#D8C7B5] rounded-lg"
                      >
                        <option value="all">كافة الأقسام والتخصصات</option>
                        {departments.map(d => (
                          <option key={d.id} value={d.id}>
                            {d.name}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div>
                      <label className="block font-bold text-[#4B3425] mb-1">التاريخ</label>
                      <input
                        type="date"
                        required
                        value={formDate}
                        onChange={e => setFormDate(e.target.value)}
                        className="w-full px-3 py-2 bg-white border border-[#D8C7B5] rounded-lg tabular-nums"
                      />
                    </div>

                    <div>
                      <label className="block font-bold text-[#4B3425] mb-1">معد النموذج / المقيم</label>
                      <input
                        type="text"
                        required
                        value={formPreparedBy}
                        onChange={e => setFormPreparedBy(e.target.value)}
                        className="w-full px-3 py-2 bg-white border border-[#D8C7B5] rounded-lg"
                      />
                    </div>

                    <div>
                      <label className="block font-bold text-[#4B3425] mb-1">الحالة والاعتماد</label>
                      <select
                        value={formStatus}
                        onChange={e => setFormStatus(e.target.value as EvaluationFormStatus)}
                        className="w-full px-3 py-2 bg-white border border-[#D8C7B5] rounded-lg font-bold"
                      >
                        <option value="مسودة">مسودة</option>
                        <option value="قيد المراجعة">قيد المراجعة</option>
                        <option value="معتمد">معتمد</option>
                      </select>
                    </div>

                    {activeTemplate.metaFields.map(mf => (
                      <div key={mf.key}>
                        <label className="block font-bold text-[#4B3425] mb-1">{mf.label}</label>
                        <input
                          type={mf.type || 'text'}
                          value={formMetadata[mf.key] || ''}
                          placeholder={mf.placeholder}
                          onChange={e =>
                            setFormMetadata(prev => ({ ...prev, [mf.key]: e.target.value }))
                          }
                          className="w-full px-3 py-2 bg-white border border-[#D8C7B5] rounded-lg"
                        />
                      </div>
                    ))}

                    <div>
                      <label className="block font-bold text-[#4B3425] mb-1">المعتمد / رئيس القسم</label>
                      <input
                        type="text"
                        value={formReviewedBy}
                        onChange={e => setFormReviewedBy(e.target.value)}
                        className="w-full px-3 py-2 bg-white border border-[#D8C7B5] rounded-lg"
                      />
                    </div>
                  </div>
                ) : (
                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5 text-xs bg-[#FAF7F2] p-3.5 rounded-xl border border-[#E6DACD]">
                    <div><span className="text-[#7A6354]">القسم: </span><strong>{getDeptLabel(formDeptId)}</strong></div>
                    <div><span className="text-[#7A6354]">المعد: </span><strong>{formPreparedBy}</strong></div>
                    <div><span className="text-[#7A6354]">المعتمد: </span><strong>{formReviewedBy || '—'}</strong></div>
                    {activeTemplate.metaFields.map(mf => (
                      <div key={mf.key}>
                        <span className="text-[#7A6354]">{mf.label}: </span>
                        <strong>{formMetadata[mf.key] || '—'}</strong>
                      </div>
                    ))}
                  </div>
                )}

                {/* Special Action for Results Analysis: Auto-Pull from Live Institute Submissions */}
                {!isPrintPreviewMode && activeTemplateId === 'results_analysis_report' && (
                  <div className="flex flex-wrap items-center justify-between gap-2 p-3 rounded-xl bg-[#FAF0E4] border border-[#E0CEBA] text-xs no-print">
                    <span className="font-bold text-[#4B3425]">
                      تعبئة تلقائية لجدول تحليل النتائج من الاختبارات والدرجات المرصودة بالمنصة:
                    </span>
                    <button
                      type="button"
                      onClick={handlePopulateLiveResults}
                      className="px-3 py-1.5 rounded-lg bg-[#3E2718] hover:bg-[#2B1B10] text-[#FAF7F2] font-bold text-[11px] inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
                    >
                      <RefreshCw className="w-3.5 h-3.5 text-[#E2B77D]" />
                      <span>سحب إحصاءات الاختبارات الحية</span>
                    </button>
                  </div>
                )}

                {/* Primary Structured Form Table */}
                <div className="space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <h5 className="font-black text-sm text-[#2B180D]">
                      {activeTemplate.primaryTableTitle}
                    </h5>
                    {!isPrintPreviewMode && activeTemplate.allowAddRows && (
                      <button
                        type="button"
                        onClick={() => handleAddRow('primary')}
                        className="px-3 py-1 rounded-lg bg-[#FAF0E4] hover:bg-[#F2E0CE] text-[#8A5832] border border-[#E0CEBA] font-bold text-[11px] inline-flex items-center gap-1 cursor-pointer whitespace-nowrap no-print"
                      >
                        <Plus className="w-3.5 h-3.5" />
                        <span>إضافة صف</span>
                      </button>
                    )}
                  </div>

                  <div className="overflow-x-auto border border-[#D8C7B5] rounded-xl">
                    <table className="w-full text-right border-collapse text-xs">
                      <thead>
                        <tr className="bg-[#FAF7F2] border-b border-[#D8C7B5] text-[11px] font-black text-[#4B3425]">
                          {activeTemplate.columns.map(col => (
                            <th key={col.key} className={`py-2.5 px-2.5 ${col.widthClass || ''}`}>
                              {col.label}
                            </th>
                          ))}
                          {activeTemplateId === 'results_analysis_report' && (
                            <th className="py-2.5 px-2 text-center w-20">نسبة &lt;60%</th>
                          )}
                          {activeTemplateId === 'comprehensive_tools_alignment' && (
                            <th className="py-2.5 px-2 text-center w-20">المتوسط الموزون</th>
                          )}
                          {!isPrintPreviewMode && activeTemplate.allowAddRows && (
                            <th className="py-2.5 px-2 text-center w-10 no-print">حذف</th>
                          )}
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#EFE6DC]">
                        {formRows.map((row, rowIdx) => {
                          const enrolled = Number(row.enrolledCount) || 0;
                          const below60 = Number(row.below60Count) || 0;
                          const below60Pct = enrolled > 0 ? Math.round((below60 / enrolled) * 100) : 0;

                          const weightedRow =
                            Math.round(
                              ((Number(row.self10) || 0) * 0.1 +
                                (Number(row.trainer40) || 0) * 0.4 +
                                (Number(row.peers20) || 0) * 0.2 +
                                (Number(row.supervisor30) || 0) * 0.3) *
                                10
                            ) / 10;

                          return (
                            <tr key={rowIdx} className="hover:bg-[#FAF7F2]/60 align-top">
                              {activeTemplate.columns.map(col => {
                                const val = row[col.key] ?? '';
                                if (isPrintPreviewMode || col.type === 'readonly') {
                                  return (
                                    <td
                                      key={col.key}
                                      className={`py-2 px-2.5 text-[#2B180D] ${
                                        col.type === 'number' || col.key === 'maxScore' || col.key === 'elementNo'
                                          ? 'tabular-nums font-bold text-center'
                                          : ''
                                      }`}
                                    >
                                      {String(val)}
                                    </td>
                                  );
                                }

                                if (col.type === 'select') {
                                  return (
                                    <td key={col.key} className="py-1.5 px-1.5">
                                      <select
                                        value={String(val)}
                                        onChange={e =>
                                          handleRowCellChange('primary', rowIdx, col.key, e.target.value)
                                        }
                                        className="w-full min-w-[95px] px-2 py-1.5 bg-white border border-[#D8C7B5] rounded-lg text-[11px]"
                                      >
                                        {(col.options || []).map(opt => (
                                          <option key={opt} value={opt}>
                                            {opt}
                                          </option>
                                        ))}
                                      </select>
                                    </td>
                                  );
                                }

                                if (col.type === 'number') {
                                  const maxVal =
                                    activeTemplateId === 'trainer_observation_100' && col.key === 'earned'
                                      ? Number(row.maxScore) || 20
                                      : col.max;
                                  return (
                                    <td key={col.key} className="py-1.5 px-1.5">
                                      <input
                                        type="number"
                                        min={col.min ?? 0}
                                        max={maxVal}
                                        step="0.5"
                                        value={Number(val) || 0}
                                        onChange={e =>
                                          handleRowCellChange(
                                            'primary',
                                            rowIdx,
                                            col.key,
                                            Number(e.target.value),
                                            maxVal
                                          )
                                        }
                                        className="w-full min-w-[60px] px-2 py-1.5 bg-white border border-[#D8C7B5] rounded-lg text-center font-bold tabular-nums text-xs"
                                      />
                                    </td>
                                  );
                                }

                                return (
                                  <td key={col.key} className="py-1.5 px-1.5">
                                    <input
                                      type="text"
                                      value={String(val)}
                                      onChange={e =>
                                        handleRowCellChange('primary', rowIdx, col.key, e.target.value)
                                      }
                                      className="w-full min-w-[115px] px-2 py-1.5 bg-white border border-[#D8C7B5] rounded-lg text-[11px]"
                                    />
                                  </td>
                                );
                              })}

                              {activeTemplateId === 'results_analysis_report' && (
                                <td className="py-2 px-2 text-center font-bold text-[#8A5832] tabular-nums">
                                  {below60Pct}%
                                </td>
                              )}

                              {activeTemplateId === 'comprehensive_tools_alignment' && (
                                <td className="py-2 px-2 text-center font-black text-[#3A5A40] tabular-nums">
                                  {weightedRow}%
                                </td>
                              )}

                              {!isPrintPreviewMode && activeTemplate.allowAddRows && (
                                <td className="py-1.5 px-1.5 text-center no-print">
                                  <button
                                    type="button"
                                    onClick={() => handleRemoveRow('primary', rowIdx)}
                                    disabled={formRows.length <= 1}
                                    className="p-1.5 rounded text-[#A24838] hover:bg-[#FDF0EE] disabled:opacity-30 cursor-pointer"
                                  >
                                    <Trash2 className="w-3.5 h-3.5" />
                                  </button>
                                </td>
                              )}
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                </div>

                {/* Secondary Table if Template Has One */}
                {activeTemplate.extraColumns && activeTemplate.extraColumns.length > 0 && (
                  <div className="space-y-2 pt-2">
                    <div className="flex items-center justify-between gap-2">
                      <h5 className="font-black text-sm text-[#2B180D]">
                        {activeTemplate.extraTableTitle}
                      </h5>
                      {!isPrintPreviewMode && activeTemplate.allowAddRows && (
                        <button
                          type="button"
                          onClick={() => handleAddRow('extra')}
                          className="px-3 py-1 rounded-lg bg-[#FAF0E4] hover:bg-[#F2E0CE] text-[#8A5832] border border-[#E0CEBA] font-bold text-[11px] inline-flex items-center gap-1 cursor-pointer whitespace-nowrap no-print"
                        >
                          <Plus className="w-3.5 h-3.5" />
                          <span>إضافة صف</span>
                        </button>
                      )}
                    </div>

                    <div className="overflow-x-auto border border-[#D8C7B5] rounded-xl">
                      <table className="w-full text-right border-collapse text-xs">
                        <thead>
                          <tr className="bg-[#FAF7F2] border-b border-[#D8C7B5] text-[11px] font-black text-[#4B3425]">
                            {activeTemplate.extraColumns.map(col => (
                              <th key={col.key} className={`py-2.5 px-2.5 ${col.widthClass || ''}`}>
                                {col.label}
                              </th>
                            ))}
                            {!isPrintPreviewMode && activeTemplate.allowAddRows && (
                              <th className="py-2.5 px-2 text-center w-10 no-print">حذف</th>
                            )}
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-[#EFE6DC]">
                          {formExtraRows.map((row, rowIdx) => (
                            <tr key={rowIdx} className="hover:bg-[#FAF7F2]/60 align-top">
                              {activeTemplate.extraColumns!.map(col => {
                                const val = row[col.key] ?? '';
                                if (isPrintPreviewMode || col.type === 'readonly') {
                                  return (
                                    <td
                                      key={col.key}
                                      className={`py-2 px-2.5 text-[#2B180D] ${
                                        col.type === 'number' ? 'tabular-nums font-bold text-center' : ''
                                      }`}
                                    >
                                      {String(val)}
                                    </td>
                                  );
                                }
                                if (col.type === 'select') {
                                  return (
                                    <td key={col.key} className="py-1.5 px-1.5">
                                      <select
                                        value={String(val)}
                                        onChange={e =>
                                          handleRowCellChange('extra', rowIdx, col.key, e.target.value)
                                        }
                                        className="w-full min-w-[95px] px-2 py-1.5 bg-white border border-[#D8C7B5] rounded-lg text-[11px]"
                                      >
                                        {(col.options || []).map(opt => (
                                          <option key={opt} value={opt}>
                                            {opt}
                                          </option>
                                        ))}
                                      </select>
                                    </td>
                                  );
                                }
                                if (col.type === 'number') {
                                  return (
                                    <td key={col.key} className="py-1.5 px-1.5">
                                      <input
                                        type="number"
                                        min={col.min ?? 0}
                                        max={col.max}
                                        value={Number(val) || 0}
                                        onChange={e =>
                                          handleRowCellChange(
                                            'extra',
                                            rowIdx,
                                            col.key,
                                            Number(e.target.value),
                                            col.max
                                          )
                                        }
                                        className="w-full min-w-[60px] px-2 py-1.5 bg-white border border-[#D8C7B5] rounded-lg text-center font-bold tabular-nums text-xs"
                                      />
                                    </td>
                                  );
                                }
                                return (
                                  <td key={col.key} className="py-1.5 px-1.5">
                                    <input
                                      type="text"
                                      value={String(val)}
                                      onChange={e =>
                                        handleRowCellChange('extra', rowIdx, col.key, e.target.value)
                                      }
                                      className="w-full min-w-[115px] px-2 py-1.5 bg-white border border-[#D8C7B5] rounded-lg text-[11px]"
                                    />
                                  </td>
                                );
                              })}
                              {!isPrintPreviewMode && activeTemplate.allowAddRows && (
                                <td className="py-1.5 px-1.5 text-center no-print">
                                  <button
                                    type="button"
                                    onClick={() => handleRemoveRow('extra', rowIdx)}
                                    disabled={formExtraRows.length <= 1}
                                    className="p-1.5 rounded text-[#A24838] hover:bg-[#FDF0EE] disabled:opacity-30 cursor-pointer"
                                  >
                                    <Trash2 className="w-3.5 h-3.5" />
                                  </button>
                                </td>
                              )}
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </div>
                )}

                {/* Strengths / Improvements (for Observation Sheet) + Notes + Sign-Off */}
                {activeTemplate.hasStrengthsAndImprovements && (
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
                    <div>
                      <label className="block font-black text-[#3A5A40] mb-1">نقاط القوة:</label>
                      {isPrintPreviewMode ? (
                        <div className="p-3 rounded-xl bg-[#FAF7F2] border border-[#E6DACD] whitespace-pre-line">
                          {formStrengths || '—'}
                        </div>
                      ) : (
                        <textarea
                          rows={3}
                          value={formStrengths}
                          onChange={e => setFormStrengths(e.target.value)}
                          className="w-full px-3 py-2 bg-[#FAF7F2] border border-[#D8C7B5] rounded-xl"
                        />
                      )}
                    </div>
                    <div>
                      <label className="block font-black text-[#8A5832] mb-1">نقاط التطوير المطلوبة:</label>
                      {isPrintPreviewMode ? (
                        <div className="p-3 rounded-xl bg-[#FAF7F2] border border-[#E6DACD] whitespace-pre-line">
                          {formImprovements || '—'}
                        </div>
                      ) : (
                        <textarea
                          rows={3}
                          value={formImprovements}
                          onChange={e => setFormImprovements(e.target.value)}
                          className="w-full px-3 py-2 bg-[#FAF7F2] border border-[#D8C7B5] rounded-xl"
                        />
                      )}
                    </div>
                  </div>
                )}

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
                  <div>
                    <label className="block font-black text-[#2B180D] mb-1">الملاحظات والتوصيات العامة:</label>
                    {isPrintPreviewMode ? (
                      <div className="p-3 rounded-xl bg-[#FAF7F2] border border-[#E6DACD] whitespace-pre-line">
                        {formNotes || '—'}
                      </div>
                    ) : (
                      <textarea
                        rows={2}
                        value={formNotes}
                        onChange={e => setFormNotes(e.target.value)}
                        className="w-full px-3 py-2 bg-[#FAF7F2] border border-[#D8C7B5] rounded-xl"
                      />
                    )}
                  </div>

                  {activeTemplate.hasSignOffNote && (
                    <div>
                      <label className="block font-black text-[#2B180D] mb-1">
                        إفادة المعني / اعتماد التوقيعات:
                      </label>
                      {isPrintPreviewMode ? (
                        <div className="p-3 rounded-xl bg-[#FAF7F2] border border-[#E6DACD] whitespace-pre-line">
                          {formSignOffNote || '—'}
                        </div>
                      ) : (
                        <textarea
                          rows={2}
                          value={formSignOffNote}
                          onChange={e => setFormSignOffNote(e.target.value)}
                          className="w-full px-3 py-2 bg-[#FAF7F2] border border-[#D8C7B5] rounded-xl"
                        />
                      )}
                    </div>
                  )}
                </div>

                {/* Official Print Footer Signatures */}
                <div className="grid grid-cols-3 gap-4 pt-4 border-t border-[#E6DACD] text-center text-[11px] text-[#4B3425]">
                  <div>
                    <div className="font-bold">معد النموذج / المقيم</div>
                    <div className="mt-1 font-black text-[#2B180D]">{formPreparedBy}</div>
                    <div className="mt-4 border-b border-dashed border-[#C4B19F] w-32 mx-auto" />
                  </div>
                  <div>
                    <div className="font-bold">المراجع / رئيس القسم</div>
                    <div className="mt-1 font-black text-[#2B180D]">{formReviewedBy || '—'}</div>
                    <div className="mt-4 border-b border-dashed border-[#C4B19F] w-32 mx-auto" />
                  </div>
                  <div>
                    <div className="font-bold">إدارة المعهد / الجودة</div>
                    <div className="mt-1 font-black text-[#2B180D]">معهد أجا العالي للتدريب</div>
                    <div className="mt-4 border-b border-dashed border-[#C4B19F] w-32 mx-auto" />
                  </div>
                </div>
              </div>

              {/* Save Action Row */}
              <div className="flex flex-wrap items-center justify-between gap-3 pt-1 no-print">
                <span className="text-[11px] text-[#7A6354]">{activeTemplate.referenceNote}</span>
                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => setIsEditorOpen(false)}
                    className="px-4 py-2.5 rounded-xl bg-[#EDE3D6] text-[#4A3222] font-bold text-xs cursor-pointer whitespace-nowrap"
                  >
                    إغلاق
                  </button>
                  <button
                    type="submit"
                    className="px-5 py-2.5 rounded-xl bg-[#3E2718] hover:bg-[#2B1B10] text-[#FAF7F2] font-bold text-xs inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap shadow-xs"
                  >
                    <Save className="w-4 h-4 text-[#E2B77D]" />
                    <span>{editingRecordId ? 'حفظ التعديلات في قاعدة البيانات' : 'حفظ النموذج في الأرشيف'}</span>
                  </button>
                </div>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Lightbox for Enlarged Guide Page */}
      {lightboxImage && (
        <div
          className="fixed inset-0 z-50 bg-black/80 backdrop-blur-xs flex items-center justify-center p-4"
          dir="rtl"
          onClick={() => setLightboxImage(null)}
        >
          <div
            className="bg-white rounded-3xl max-w-4xl w-full p-4 space-y-3 max-h-[94vh] flex flex-col"
            onClick={e => e.stopPropagation()}
          >
            <div className="flex items-center justify-between gap-3 border-b border-[#EFE6DC] pb-2.5">
              <h5 className="font-black text-sm text-[#2B180D]">{lightboxImage.caption}</h5>
              <button
                type="button"
                onClick={() => setLightboxImage(null)}
                className="p-2 rounded-xl bg-[#FAF7F2] text-[#4B3425] hover:text-[#2B180D] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="overflow-y-auto flex-1 flex items-center justify-center bg-[#FAF7F2] rounded-2xl p-2">
              <img
                src={lightboxImage.url}
                alt={lightboxImage.caption}
                referrerPolicy="no-referrer"
                className="max-w-full h-auto rounded-lg"
              />
            </div>
          </div>
        </div>
      )}

      {/* Delete Confirmation Modal */}
      {pendingDeleteRecord && (
        <div
          className="fixed inset-0 z-50 bg-[#2B180D]/75 backdrop-blur-xs flex items-center justify-center p-4"
          dir="rtl"
        >
          <div className="bg-[#FAF7F2] border border-[#DDD0C0] rounded-3xl max-w-md w-full p-6 shadow-2xl space-y-4">
            <h4 className="font-black text-base text-[#2B180D]">تأكيد حذف النموذج</h4>
            <p className="text-xs text-[#4B3425] leading-relaxed">
              هل أنت متأكد من حذف النموذج «<strong>{pendingDeleteRecord.formTitle}</strong>» المؤرخ في{' '}
              <span className="tabular-nums">{pendingDeleteRecord.recordDate}</span>؟
            </p>
            <div className="flex items-center gap-2 pt-2">
              <button
                type="button"
                onClick={() => {
                  deleteEvaluationFormRecord(pendingDeleteRecord.id);
                  setPendingDeleteRecord(null);
                }}
                className="flex-1 py-2.5 rounded-xl bg-[#A24838] hover:bg-[#87382A] text-white font-bold text-xs cursor-pointer"
              >
                تأكيد الحذف
              </button>
              <button
                type="button"
                onClick={() => setPendingDeleteRecord(null)}
                className="px-4 py-2.5 rounded-xl bg-[#EDE3D6] text-[#4A3222] font-bold text-xs cursor-pointer"
              >
                إلغاء
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Offscreen Visible Staging Sheet for One-Click Card PDF Download */}
      {offscreenPdfRecord && (() => {
        const tpl =
          OFFICIAL_FORM_TEMPLATES.find(t => t.id === offscreenPdfRecord.templateId) ||
          OFFICIAL_FORM_TEMPLATES[0];
        return (
          <div
            ref={offscreenSheetRef}
            dir="rtl"
            className="fixed -left-[99999px] top-0 w-[960px] bg-white p-6 space-y-4 pointer-events-none text-xs text-[#2B180D]"
          >
            <div className="rounded-2xl overflow-hidden border border-[#DDD0C0] h-28 w-full bg-[#23150B]">
              <img
                src={generateEvaluationModelBanner({
                  modelKey: tpl.id,
                  title: offscreenPdfRecord.formTitle,
                  subtitle: `${tpl.category} · ${getDeptLabel(offscreenPdfRecord.departmentId)}`,
                  indicatorCode: offscreenPdfRecord.indicatorCode,
                  departmentId: offscreenPdfRecord.departmentId
                })}
                alt={offscreenPdfRecord.formTitle}
                className="w-full h-full object-cover"
              />
            </div>

            <div className="flex items-center justify-between gap-3 pb-3 border-b-2 border-[#3E2718]">
              <div>
                <div className="text-[11px] font-bold text-[#8A5832]">
                  المؤسسة العامة للتدريب التقني والمهني · معهد أجا العالي للتدريب
                </div>
                <h3 className="text-base font-black text-[#2B180D]">{offscreenPdfRecord.formTitle}</h3>
                <div className="text-[11px] text-[#6B5344]">
                  {offscreenPdfRecord.term} · {getDeptLabel(offscreenPdfRecord.departmentId)} · التاريخ: {offscreenPdfRecord.recordDate}
                </div>
              </div>
              {offscreenPdfRecord.achievementRate !== undefined && (
                <div className="bg-[#FAF7F2] border border-[#E0D5C7] rounded-xl px-4 py-2 text-center">
                  <div className="text-[10px] text-[#7A6354] font-bold">نسبة التحقق</div>
                  <div className="text-lg font-black text-[#3A5A40] tabular-nums">
                    {offscreenPdfRecord.achievementRate}%
                  </div>
                </div>
              )}
            </div>

            <OfficialFormRecordChart
              templateId={offscreenPdfRecord.templateId}
              rows={offscreenPdfRecord.rows || []}
              extraRows={offscreenPdfRecord.extraRows || []}
              disableAnimation
            />

            <table className="w-full text-right border-collapse border border-[#D8C7B5] text-[11px]">
              <thead>
                <tr className="bg-[#FAF7F2] border-b border-[#D8C7B5] font-black text-[#4B3425]">
                  <th className="py-2 px-2.5 w-8 text-center">#</th>
                  {tpl.columns.map(col => (
                    <th key={col.key} className="py-2 px-2.5">
                      {col.label}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EFE6DC]">
                {(offscreenPdfRecord.rows || []).map((row, idx) => (
                  <tr key={idx}>
                    <td className="py-1.5 px-2.5 text-center font-bold tabular-nums">{idx + 1}</td>
                    {tpl.columns.map(col => (
                      <td key={col.key} className="py-1.5 px-2.5">
                        {String(row[col.key] ?? '')}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>

            <div className="grid grid-cols-3 gap-4 pt-4 border-t border-[#E6DACD] text-center text-[11px] text-[#4B3425]">
              <div>
                <div className="font-bold">معد النموذج</div>
                <div className="mt-1 font-black">{offscreenPdfRecord.preparedBy}</div>
              </div>
              <div>
                <div className="font-bold">المراجع / رئيس القسم</div>
                <div className="mt-1 font-black">{offscreenPdfRecord.reviewedBy || '—'}</div>
              </div>
              <div>
                <div className="font-bold">إدارة المعهد / الجودة</div>
                <div className="mt-1 font-black">معهد أجا العالي للتدريب</div>
              </div>
            </div>
          </div>
        );
      })()}
    </div>
  );
};
