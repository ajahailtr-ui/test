import React, { useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  Building2,
  CheckCircle2,
  ClipboardList,
  Download,
  Edit3,
  ExternalLink,
  FileDown,
  GitCommitHorizontal,
  MessageSquare,
  Plus,
  Printer,
  Save,
  Search,
  Sparkles,
  Trash2,
  X
} from 'lucide-react';
import { useApp } from '../../../context/AppContext';
import { DRIVE_PACK_FILES } from '../../../data/evaluationDrivePackData';
import { ACADEMIC_TERM } from '../../../data/initialData';
import {
  DepartmentId,
  EmployerObservationRow,
  ModificationDecisionItem,
  StakeholderCriterionScore,
  StakeholderFeedbackRecord,
  StakeholderFeedbackRecordType
} from '../../../types';
import { generateEvaluationModelBanner } from '../../../utils/evaluationFormBanners';
import { downloadElementAsPdf, triggerCourseReportPrint } from '../../../utils/pdfExport';
import {
  StakeholderFeedbackOverviewChart,
  StakeholderRecordChart
} from './EvaluationModelCharts';

const DEFAULT_CRITERIA_DOMAINS = [
  'تعديلات على مصادر التدريب والتعلم',
  'تعديلات على الأنشطة التدريبية',
  'إستراتيجيات وطرائق التدريب',
  'المهام التدريبية والواجبات',
  'نسب تقييم أعمال المتدربين وطرقها'
];

function computeActionStatus(avg: number): 'متابعة إيجابية' | 'للمتابعة' | 'تدخل عاجل' {
  if (avg <= 2.5) return 'تدخل عاجل';
  if (avg <= 3.5) return 'للمتابعة';
  return 'متابعة إيجابية';
}

export interface EvaluationStakeholderNotesTabProps {
  scopedDepartmentId?: DepartmentId | 'all';
  hideHeaderToolbar?: boolean;
}

export const EvaluationStakeholderNotesTab: React.FC<EvaluationStakeholderNotesTabProps> = ({
  scopedDepartmentId,
  hideHeaderToolbar = false
}) => {
  const {
    currentUser,
    departments,
    stakeholderFeedbacks,
    addStakeholderFeedback,
    updateStakeholderFeedback,
    deleteStakeholderFeedback
  } = useApp();

  const [subFilter, setSubFilter] = useState<StakeholderFeedbackRecordType | 'all'>('all');
  const [searchTerm, setSearchTerm] = useState('');
  const [pendingDeleteId, setPendingDeleteId] = useState<string | null>(null);
  const [activePrintRecord, setActivePrintRecord] = useState<StakeholderFeedbackRecord | null>(null);
  const [pdfStagingRecord, setPdfStagingRecord] = useState<StakeholderFeedbackRecord | null>(null);
  const [isExportingPdf, setIsExportingPdf] = useState(false);

  const overviewPdfRef = useRef<HTMLDivElement>(null);
  const recordPdfRef = useRef<HTMLDivElement>(null);

  const getScopedDefaultDept = (): DepartmentId | 'all' =>
    scopedDepartmentId && scopedDepartmentId !== 'all' ? scopedDepartmentId : 'surveying';

  const getScopedDeptLabel = (dId: DepartmentId | 'all') =>
    dId === 'all'
      ? 'جميع دبلومات المعهد'
      : departments.find(d => d.id === dId)?.name || 'دبلوم تخصصي';

  // Modal for adding/editing Trainee Notes Analysis
  const [isAddTraineeReportOpen, setIsAddTraineeReportOpen] = useState(false);
  const [editingFeedbackId, setEditingFeedbackId] = useState<string | null>(null);
  const [tTitle, setTTitle] = useState('');
  const [tDeptId, setTDeptId] = useState<DepartmentId | 'all'>(getScopedDefaultDept);
  const [tSpec, setTSpec] = useState(() => getScopedDeptLabel(getScopedDefaultDept()));
  const [tLevelLabel, setTLevelLabel] = useState('المستوى الثالث والرابع');
  const [tCourseName, setTCourseName] = useState('');
  const [tRecommendedAction, setTRecommendedAction] = useState('');
  const [tDomainScores, setTDomainScores] = useState<
    Array<{ domain: string; avgScore: number; notes: string }>
  >(() => DEFAULT_CRITERIA_DOMAINS.map(domain => ({ domain, avgScore: 4.0, notes: '' })));

  // Modal for adding a new Modification Decision Row into modification_decision_log
  const [isAddModModalOpen, setIsAddModModalOpen] = useState(false);
  const [mSource, setMSource] = useState<'المتدربين' | 'الخريجين' | 'أصحاب العمل'>('المتدربين');
  const [mProgram, setMProgram] = useState(() => getScopedDeptLabel(getScopedDefaultDept()));
  const [mCourse, setMCourse] = useState('');
  const [mType, setMType] = useState<'غير رئيسي' | 'رئيسي' | 'استحداث'>('غير رئيسي');
  const [mCategory, setMCategory] = useState('محتوى مقرر');
  const [mProposed, setMProposed] = useState('');
  const [mExecutor, setMExecutor] = useState('مشرف الدبلوم');
  const [mMechanism, setMMechanism] = useState('داخلي / فوري');
  const [mExecStatus, setMExecStatus] = useState<'تم التنفيذ' | 'قيد التنفيذ' | 'للدراسة باللجنة'>(
    'قيد التنفيذ'
  );

  // Modal for adding Employer Feedback row into employer_notes_summary
  const [isAddEmployerOpen, setIsAddEmployerOpen] = useState(false);
  const [eEntityName, setEEntityName] = useState('');
  const [eSector, setESector] = useState('مقاولات وهندسة');
  const [eNotes, setENotes] = useState('');
  const [eLinkedPlan, setELinkedPlan] = useState(true);
  const [eLinkedCourse, setELinkedCourse] = useState(false);

  // General Metadata Edit Modal (for employer summaries or modification logs)
  const [editingMetaRecord, setEditingMetaRecord] = useState<StakeholderFeedbackRecord | null>(null);
  const [metaTitle, setMetaTitle] = useState('');
  const [metaSpec, setMetaSpec] = useState('');
  const [metaDeptId, setMetaDeptId] = useState<DepartmentId | 'all'>('all');
  const [metaStatus, setMetaStatus] = useState<'معتمد' | 'قيد المراجعة' | 'قيد التنفيذ'>('معتمد');
  const [metaRecommendedAction, setMetaRecommendedAction] = useState('');

  const driveFile = useMemo(
    () => DRIVE_PACK_FILES.find(f => f.id === 'dp-trainee-notes'),
    []
  );

  const scopedStakeholderRecords = useMemo(() => {
    return stakeholderFeedbacks.filter(rec => {
      if (!scopedDepartmentId || scopedDepartmentId === 'all') return true;
      if (scopedDepartmentId === 'medical') {
        return rec.departmentId === 'medical' || rec.departmentId === 'bridging' || rec.departmentId === 'all';
      }
      return rec.departmentId === scopedDepartmentId || rec.departmentId === 'all';
    });
  }, [stakeholderFeedbacks, scopedDepartmentId]);

  const filteredRecords = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    return scopedStakeholderRecords.filter(rec => {
      if (subFilter !== 'all' && rec.recordType !== subFilter) return false;
      if (!q) return true;
      return (
        rec.title.toLowerCase().includes(q) ||
        rec.specialization.toLowerCase().includes(q) ||
        (rec.courseName || '').toLowerCase().includes(q) ||
        (rec.recommendedAction || '').toLowerCase().includes(q)
      );
    });
  }, [scopedStakeholderRecords, subFilter, searchTerm]);

  // KPI Metrics across Stakeholder records
  const kpiStats = useMemo(() => {
    const traineeReports = stakeholderFeedbacks.filter(
      r => r.recordType === 'trainee_notes_analysis'
    );
    const avgScore =
      traineeReports.length > 0
        ? Number(
            (
              traineeReports.reduce((s, r) => s + Number(r.overallAverage || 0), 0) /
              traineeReports.length
            ).toFixed(2)
          )
        : 0;
    const urgentCount = traineeReports.reduce(
      (s, r) => s + Number(r.urgentNotesCount || 0),
      0
    );
    const employerEntitiesCount = stakeholderFeedbacks
      .filter(r => r.recordType === 'employer_notes_summary')
      .reduce((s, r) => s + (r.employerEntities?.length || 0), 0);

    const allMods = stakeholderFeedbacks
      .filter(r => r.recordType === 'modification_decision_log')
      .flatMap(r => r.modificationsList || []);
    const executedModsCount = allMods.filter(m => m.executionStatus === 'تم التنفيذ').length;

    return {
      avgScore,
      urgentCount,
      employerEntitiesCount,
      totalMods: allMods.length,
      executedModsCount
    };
  }, [stakeholderFeedbacks]);

  const openCreateTraineeReport = () => {
    const defDept = getScopedDefaultDept();
    setEditingFeedbackId(null);
    setTTitle('');
    setTDeptId(defDept);
    setTSpec(getScopedDeptLabel(defDept));
    setTLevelLabel('المستوى الثالث والرابع');
    setTCourseName('');
    setTRecommendedAction('');
    setTDomainScores(DEFAULT_CRITERIA_DOMAINS.map(domain => ({ domain, avgScore: 4.0, notes: '' })));
    setIsAddTraineeReportOpen(true);
  };

  const openEditRecordModal = (rec: StakeholderFeedbackRecord) => {
    if (rec.recordType === 'trainee_notes_analysis') {
      setEditingFeedbackId(rec.id);
      setTTitle(rec.title);
      setTDeptId(rec.departmentId);
      setTSpec(rec.specialization);
      setTLevelLabel(rec.levelLabel || 'المستوى الأول');
      setTCourseName(rec.courseName || '');
      setTRecommendedAction(rec.recommendedAction || '');
      setTDomainScores(
        rec.criteriaScores && rec.criteriaScores.length > 0
          ? rec.criteriaScores.map(c => ({
              domain: c.domain,
              avgScore: c.average,
              notes: c.notes || ''
            }))
          : DEFAULT_CRITERIA_DOMAINS.map(domain => ({ domain, avgScore: 4.0, notes: '' }))
      );
      setIsAddTraineeReportOpen(true);
    } else {
      setEditingMetaRecord(rec);
      setMetaTitle(rec.title);
      setMetaSpec(rec.specialization);
      setMetaDeptId(rec.departmentId);
      setMetaStatus(rec.status);
      setMetaRecommendedAction(rec.recommendedAction || '');
    }
  };

  const handleSaveMetaEdit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingMetaRecord) return;
    updateStakeholderFeedback(editingMetaRecord.id, {
      title: metaTitle.trim() || editingMetaRecord.title,
      specialization: metaSpec.trim() || editingMetaRecord.specialization,
      departmentId: metaDeptId,
      status: metaStatus,
      ...(metaRecommendedAction.trim()
        ? { recommendedAction: metaRecommendedAction.trim() }
        : {})
    });
    setEditingMetaRecord(null);
  };

  const handleSaveTraineeAnalysis = (e: React.FormEvent) => {
    e.preventDefault();
    const criteriaScores: StakeholderCriterionScore[] = tDomainScores.map(item => {
      const avg = Math.min(5, Math.max(1, Number(item.avgScore) || 3));
      return {
        domain: item.domain,
        scores: [avg],
        average: Number(avg.toFixed(1)),
        actionStatus: computeActionStatus(avg),
        ...(item.notes.trim() ? { notes: item.notes.trim() } : {})
      };
    });

    const overallAvg = Number(
      (
        criteriaScores.reduce((s, c) => s + c.average, 0) / Math.max(1, criteriaScores.length)
      ).toFixed(2)
    );
    const urgentCount = criteriaScores.filter(c => c.actionStatus === 'تدخل عاجل').length;

    const payload = {
      recordType: 'trainee_notes_analysis' as const,
      title:
        tTitle.trim() ||
        `تقرير تلخيص وتحليل ملاحظات المتدربين — ${tCourseName.trim() || tSpec}`,
      departmentId: tDeptId,
      specialization: tSpec.trim() || 'تخصص مهني',
      levelLabel: tLevelLabel.trim() || 'المستوى الأول',
      courseName: tCourseName.trim() || 'مقرر تدريبي',
      reportDate: new Date().toISOString().split('T')[0],
      term: ACADEMIC_TERM,
      preparedBy: currentUser.name,
      approvedBy: 'رئيس فريق التقويم والاختبارات',
      criteriaScores,
      overallAverage: overallAvg,
      urgentNotesCount: urgentCount,
      recommendedAction:
        tRecommendedAction.trim() ||
        (urgentCount > 0
          ? 'تدخل عاجل لمعالجة البنود التي حصلت على متوسط ≤ 2.5 وتعديلها في سجل التعديلات.'
          : 'المتابعة الإيجابية وفق الخطة التدريبية المعتمدة.'),
      status: (urgentCount > 0 ? 'قيد التنفيذ' : 'معتمد') as 'قيد التنفيذ' | 'معتمد',
      sourceDocTitle: 'ملاحظات المتدربين.docx'
    };

    if (editingFeedbackId) {
      updateStakeholderFeedback(editingFeedbackId, payload);
    } else {
      addStakeholderFeedback(payload);
    }

    setIsAddTraineeReportOpen(false);
    setEditingFeedbackId(null);
    setTTitle('');
    setTCourseName('');
    setTRecommendedAction('');
  };

  const handleUpdateModificationStatus = (
    record: StakeholderFeedbackRecord,
    modIdx: number,
    nextStatus: 'تم التنفيذ' | 'قيد التنفيذ' | 'للدراسة باللجنة'
  ) => {
    if (!record.modificationsList) return;
    const nextList = record.modificationsList.map((item, idx) =>
      idx === modIdx
        ? {
            ...item,
            executionStatus: nextStatus,
            ...(nextStatus === 'تم التنفيذ'
              ? { executionDate: new Date().toISOString().split('T')[0] }
              : {})
          }
        : item
    );
    updateStakeholderFeedback(record.id, { modificationsList: nextList });
  };

  const handleAddModificationItem = (e: React.FormEvent) => {
    e.preventDefault();
    const newMod: ModificationDecisionItem = {
      source: mSource,
      programName: mProgram.trim() || 'برنامج تدريبي',
      courseName: mCourse.trim() || 'مقرر تدريبي',
      modificationType: mType,
      observationCategory: mCategory.trim() || 'تحسين مستمر',
      proposedModification: mProposed.trim(),
      executorOwner: mExecutor.trim() || 'مشرف الدبلوم',
      executionMechanism: mMechanism.trim() || 'داخلي / فوري',
      executionStatus: mExecStatus,
      ...(mExecStatus === 'تم التنفيذ'
        ? { executionDate: new Date().toISOString().split('T')[0] }
        : {})
    };

    const existingLog = stakeholderFeedbacks.find(
      r => r.recordType === 'modification_decision_log'
    );
    if (existingLog) {
      updateStakeholderFeedback(existingLog.id, {
        modificationsList: [newMod, ...(existingLog.modificationsList || [])]
      });
    } else {
      addStakeholderFeedback({
        recordType: 'modification_decision_log',
        title: 'نموذج تحليل الملاحظات وقرار التعديل وسجل تنفيذ التعديلات',
        departmentId: 'all',
        specialization: mProgram.trim() || 'جميع البرامج',
        reportDate: new Date().toISOString().split('T')[0],
        term: ACADEMIC_TERM,
        preparedBy: currentUser.name,
        approvedBy: 'إدارة المعهد',
        modificationsList: [newMod],
        status: 'قيد التنفيذ',
        sourceDocTitle: 'ملاحظات المتدربين.docx'
      });
    }

    setIsAddModModalOpen(false);
    setMCourse('');
    setMProposed('');
  };

  const handleAddEmployerEntity = (e: React.FormEvent) => {
    e.preventDefault();
    const newRow: EmployerObservationRow = {
      entityName: eEntityName.trim(),
      sector: eSector.trim() || 'قطاع خاص',
      notes: eNotes.trim(),
      linkedToPlan: eLinkedPlan,
      linkedToCourse: eLinkedCourse
    };

    const existingSummary = stakeholderFeedbacks.find(
      r => r.recordType === 'employer_notes_summary'
    );
    if (existingSummary) {
      updateStakeholderFeedback(existingSummary.id, {
        employerEntities: [newRow, ...(existingSummary.employerEntities || [])]
      });
    } else {
      addStakeholderFeedback({
        recordType: 'employer_notes_summary',
        title: 'تقرير تلخيص وتحليل ملاحظات أصحاب العمل وسوق العمل',
        departmentId: 'all',
        specialization: 'جميع دبلومات المعهد',
        reportDate: new Date().toISOString().split('T')[0],
        term: ACADEMIC_TERM,
        preparedBy: currentUser.name,
        employerEntities: [newRow],
        status: 'معتمد',
        sourceDocTitle: 'ملاحظات المتدربين.docx'
      });
    }

    setIsAddEmployerOpen(false);
    setEEntityName('');
    setENotes('');
  };

  const handlePrintRecord = (rec: StakeholderFeedbackRecord) => {
    setActivePrintRecord(rec);
    setTimeout(() => triggerCourseReportPrint(), 80);
  };

  const handleDownloadOverviewPdf = async () => {
    if (!overviewPdfRef.current || isExportingPdf) return;
    setIsExportingPdf(true);
    try {
      await new Promise(resolve => setTimeout(resolve, 140));
      await downloadElementAsPdf({
        element: overviewPdfRef.current,
        fileName: `تقرير_ملاحظات_المتدربين_وأصحاب_العمل_${new Date().toISOString().slice(0, 10)}`
      });
    } finally {
      setIsExportingPdf(false);
    }
  };

  const handleDownloadRecordPdf = async (rec: StakeholderFeedbackRecord) => {
    if (isExportingPdf) return;
    setIsExportingPdf(true);
    setPdfStagingRecord(rec);
    try {
      await new Promise(resolve => setTimeout(resolve, 260));
      if (recordPdfRef.current) {
        await downloadElementAsPdf({
          element: recordPdfRef.current,
          fileName: `${rec.title}_${rec.reportDate}`
        });
      }
    } finally {
      setPdfStagingRecord(null);
      setIsExportingPdf(false);
    }
  };

  return (
    <div className="space-y-5 text-[#2C1D11]" dir="rtl">
      {/* Section Header */}
      {!hideHeaderToolbar && (
        <div className="p-5 rounded-3xl bg-white border border-[#DDD0C0] shadow-xs flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="space-y-1">
            <div className="flex items-center gap-2 text-xs font-bold text-[#8A5832]">
              <MessageSquare className="w-4 h-4 shrink-0" />
              <span>جمع وتحليل ملاحظات المتدربين وأصحاب العمل وقرارات التعديل</span>
            </div>
            <h3 className="text-lg font-black text-[#2B180D]">
              تطبيق قاعدة القرار التلقائية (≤ 2.5 تدخل عاجل) وسجل تنفيذ التعديلات المعتمدة
            </h3>
            <p className="text-xs text-[#6B5344]">
              متابعة تقارير استطلاعات المتدربين الخمسة، وملاحظات جهات التوظيف بسوق العمل، وقرارات تطوير المناهج والخطط.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            {driveFile && (
              <>
                <a
                  href={driveFile.localUrl}
                  download={driveFile.title}
                  className="px-3.5 py-2.5 rounded-xl bg-[#EBF3EC] hover:bg-[#DCEBDD] border border-[#C5DEC9] text-[#3A5A40] font-bold text-xs inline-flex items-center gap-1.5 whitespace-nowrap"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>تحميل الملف (.docx)</span>
                </a>
                <a
                  href={driveFile.driveUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="px-3 py-2.5 rounded-xl bg-[#FAF7F2] border border-[#D8C7B5] text-[#3E2718] font-bold text-xs inline-flex items-center gap-1 whitespace-nowrap"
                >
                  <ExternalLink className="w-3.5 h-3.5 text-[#8A5832]" />
                  <span>Drive</span>
                </a>
              </>
            )}

            <button
              type="button"
              onClick={handleDownloadOverviewPdf}
              disabled={isExportingPdf}
              className="px-3.5 py-2.5 rounded-xl bg-[#FAF0E4] hover:bg-[#F2E0CE] border border-[#E0CEBA] text-[#8A5832] font-bold text-xs inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap disabled:opacity-50"
            >
              <FileDown className="w-3.5 h-3.5" />
              <span>{isExportingPdf ? 'جارٍ التصدير...' : 'تصدير PDF شامل'}</span>
            </button>

            <button
              type="button"
              onClick={openCreateTraineeReport}
              className="px-3.5 py-2.5 rounded-xl bg-[#3E2718] hover:bg-[#2B1B10] text-[#FAF7F2] font-bold text-xs inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
            >
              <Plus className="w-4 h-4 text-[#E2B77D]" />
              <span>إضافة تحليل ملاحظات</span>
            </button>
          </div>
        </div>
      )}

      {/* Printable Overview Strip + Recharts Analytics */}
      <div ref={overviewPdfRef} className="space-y-4">
        {/* KPI Summary Strip */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
          <div className="p-4 rounded-2xl bg-[#FAF7F2] border border-[#E0D5C7]">
            <div className="text-xs text-[#7A6354] font-semibold">متوسط رضا المتدربين (من 5)</div>
            <div className="text-2xl font-black text-[#3A5A40] mt-1 tabular-nums">
              {kpiStats.avgScore} / 5.0
            </div>
            <div className="text-[10px] text-[#6B5344] mt-0.5">قاعدة &gt; 3.5 = متابعة إيجابية</div>
          </div>

          <div className="p-4 rounded-2xl bg-[#FAF7F2] border border-[#E0D5C7]">
            <div className="text-xs text-[#7A6354] font-semibold">بنود تتطلب تدخل عاجل (≤ 2.5)</div>
            <div className="text-2xl font-black text-[#A24838] mt-1 tabular-nums">
              {kpiStats.urgentCount} بند
            </div>
            <div className="text-[10px] text-[#6B5344] mt-0.5">يُحول تلقائياً لقرار تعديل فوري</div>
          </div>

          <div className="p-4 rounded-2xl bg-[#FAF7F2] border border-[#E0D5C7]">
            <div className="text-xs text-[#7A6354] font-semibold">جهات أصحاب العمل المسجلة</div>
            <div className="text-2xl font-black text-[#8A5832] mt-1 tabular-nums">
              {kpiStats.employerEntitiesCount} جهة
            </div>
            <div className="text-[10px] text-[#6B5344] mt-0.5">ربط مباشر بالخطط والمقررات</div>
          </div>

          <div className="p-4 rounded-2xl bg-[#FAF7F2] border border-[#E0D5C7]">
            <div className="text-xs text-[#7A6354] font-semibold">التعديلات المعتمدة والمنفذة</div>
            <div className="text-2xl font-black text-[#2B180D] mt-1 tabular-nums">
              {kpiStats.executedModsCount} / {kpiStats.totalMods}
            </div>
            <div className="text-[10px] text-[#6B5344] mt-0.5">عبر سجل قرارات التعديل</div>
          </div>
        </div>

        {/* Overview Recharts Analytics */}
        <StakeholderFeedbackOverviewChart
          records={filteredRecords}
          disableAnimation={isExportingPdf}
        />
      </div>

      {/* Sub-Filter & Quick Action Buttons */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 bg-[#FAF7F2] border border-[#DDD0C0] rounded-2xl p-3.5">
        <div className="flex flex-wrap gap-1.5">
          {(
            [
              { key: 'all', label: `الكل (${scopedStakeholderRecords.length})` },
              { key: 'trainee_notes_analysis', label: 'تحليل ملاحظات المتدربين' },
              { key: 'employer_notes_summary', label: 'ملاحظات أصحاب العمل والسوق' },
              { key: 'modification_decision_log', label: 'سجل قرارات وتنفيذ التعديلات' }
            ] as Array<{ key: StakeholderFeedbackRecordType | 'all'; label: string }>
          ).map(btn => (
            <button
              key={btn.key}
              type="button"
              onClick={() => setSubFilter(btn.key)}
              className={`px-3 py-2 rounded-xl text-xs font-bold cursor-pointer transition-all whitespace-nowrap ${
                subFilter === btn.key
                  ? 'bg-[#3E2718] text-[#FAF7F2] shadow-xs'
                  : 'bg-white border border-[#DDD0C0] text-[#4B3425] hover:border-[#8A5832]'
              }`}
            >
              {btn.label}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="relative">
            <Search className="w-3.5 h-3.5 text-[#8A7363] absolute right-3 top-2.5" />
            <input
              type="text"
              value={searchTerm}
              onChange={e => setSearchTerm(e.target.value)}
              placeholder="بحث في التقارير والمقررات..."
              className="pl-3 pr-8 py-1.5 bg-white border border-[#D8C7B5] rounded-xl text-xs text-[#2B180D] focus:outline-none focus:border-[#8A5832]"
            />
          </div>
          <button
            type="button"
            onClick={() => setIsAddEmployerOpen(true)}
            className="px-3 py-1.5 rounded-xl bg-white border border-[#D8C7B5] hover:border-[#8A5832] text-[#3E2718] font-bold text-xs cursor-pointer"
          >
            + جهة عمل
          </button>
          <button
            type="button"
            onClick={() => setIsAddModModalOpen(true)}
            className="px-3 py-1.5 rounded-xl bg-[#FAF0E4] border border-[#E0CEBA] text-[#8A5832] font-bold text-xs cursor-pointer"
          >
            + قرار تعديل
          </button>
        </div>
      </div>

      {/* Records List */}
      <div className="space-y-5">
        {filteredRecords.map(rec => (
          <div
            key={rec.id}
            className="bg-white border border-[#DDD0C0] rounded-3xl overflow-hidden shadow-xs"
          >
            {/* Visual Identity Banner */}
            <div className="w-full h-24 sm:h-28 overflow-hidden bg-[#2D1A0B] border-b border-[#EFE6DC]">
              <img
                src={generateEvaluationModelBanner({
                  modelKey: rec.recordType,
                  title: rec.title,
                  subtitle: `${rec.specialization} · ${rec.preparedBy}`,
                  indicatorCode: '5.3.2',
                  departmentId: rec.departmentId
                })}
                alt={rec.title}
                className="w-full h-full object-cover"
              />
            </div>

            <div className="p-5 space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-[#EFE6DC]">
                <div>
                  <div className="flex flex-wrap items-center gap-2 mb-1 text-[11px] text-[#7A6354]">
                    <span className="font-bold text-[#8A5832]">
                      {rec.recordType === 'trainee_notes_analysis'
                        ? 'تحليل ملاحظات المتدربين (5 مجالات)'
                        : rec.recordType === 'employer_notes_summary'
                        ? 'ملخص أصحاب العمل وسوق العمل'
                        : 'سجل قرارات وتنفيذ التعديلات'}
                    </span>
                    <span>·</span>
                    <span className="tabular-nums">{rec.reportDate}</span>
                    {rec.overallAverage !== undefined && (
                      <>
                        <span>·</span>
                        <span
                          className={`font-black tabular-nums ${
                            rec.overallAverage <= 2.5
                              ? 'text-[#A24838]'
                              : rec.overallAverage <= 3.5
                              ? 'text-amber-700'
                              : 'text-[#3A5A40]'
                          }`}
                        >
                          المتوسط العام: {rec.overallAverage} / 5
                        </span>
                      </>
                    )}
                    {(rec.urgentNotesCount || 0) > 0 && (
                      <>
                        <span>·</span>
                        <span className="font-black text-[#A24838] inline-flex items-center gap-1">
                          <AlertTriangle className="w-3 h-3" />
                          <span>{rec.urgentNotesCount} تدخل عاجل</span>
                        </span>
                      </>
                    )}
                  </div>
                  <h4 className="font-black text-base text-[#2B180D]">{rec.title}</h4>
                  <p className="text-[11px] text-[#6B5344]">
                    {rec.specialization}
                    {rec.levelLabel ? ` · ${rec.levelLabel}` : ''}
                    {rec.courseName ? ` · ${rec.courseName}` : ''}
                    {` · إعداد: ${rec.preparedBy}`}
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => openEditRecordModal(rec)}
                    className="px-3 py-1.5 rounded-xl bg-[#FAF0E4] hover:bg-[#F2E0CE] border border-[#E0CEBA] text-[#8A5832] font-bold text-xs inline-flex items-center gap-1 cursor-pointer"
                  >
                    <Edit3 className="w-3.5 h-3.5" />
                    <span>تعديل وحفظ</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => handleDownloadRecordPdf(rec)}
                    disabled={isExportingPdf}
                    className="px-3 py-1.5 rounded-xl bg-[#EBF3EC] hover:bg-[#DCEBDD] border border-[#C5DEC9] text-[#2C4A32] font-bold text-xs inline-flex items-center gap-1 cursor-pointer disabled:opacity-50"
                  >
                    <FileDown className="w-3.5 h-3.5 text-[#3A5A40]" />
                    <span>PDF</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => handlePrintRecord(rec)}
                    className="px-3 py-1.5 rounded-xl bg-[#FAF7F2] hover:bg-[#FAF0E4] border border-[#D8C7B5] text-[#3E2718] font-bold text-xs inline-flex items-center gap-1 cursor-pointer"
                  >
                    <Printer className="w-3.5 h-3.5 text-[#8A5832]" />
                    <span>طباعة</span>
                  </button>

                  {pendingDeleteId === rec.id ? (
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => {
                          deleteStakeholderFeedback(rec.id);
                          setPendingDeleteId(null);
                        }}
                        className="px-2.5 py-1.5 rounded-lg bg-[#A24838] text-white font-bold text-[11px] cursor-pointer"
                      >
                        تأكيد
                      </button>
                      <button
                        type="button"
                        onClick={() => setPendingDeleteId(null)}
                        className="px-2.5 py-1.5 rounded-lg bg-[#EDE3D6] text-[#4B3425] font-bold text-[11px] cursor-pointer"
                      >
                        إلغاء
                      </button>
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setPendingDeleteId(rec.id)}
                      className="p-2 rounded-xl text-[#A24838] hover:bg-[#FDF0EE] cursor-pointer"
                      title="حذف التقرير"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  )}
                </div>
              </div>

            {/* Per-Record Recharts Graph */}
            <StakeholderRecordChart record={rec} />

            {/* 1. Trainee Criteria Scores Table */}
            {rec.criteriaScores && rec.criteriaScores.length > 0 && (
              <div className="overflow-x-auto border border-[#E6DACD] rounded-2xl">
                <table className="w-full text-right border-collapse text-xs">
                  <thead>
                    <tr className="bg-[#FAF7F2] border-b border-[#E6DACD] text-[11px] font-bold text-[#6D5545]">
                      <th className="py-2.5 px-3">معيار / مجال التقييم</th>
                      <th className="py-2.5 px-3 text-center">التقديرات المرصودة</th>
                      <th className="py-2.5 px-3 text-center">المتوسط</th>
                      <th className="py-2.5 px-3 text-center">قرار القاعدة</th>
                      <th className="py-2.5 px-3">الملاحظات</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#EFE6DC]">
                    {rec.criteriaScores.map((c, idx) => (
                      <tr key={idx}>
                        <td className="py-2 px-3 font-bold text-[#2B180D]">{c.domain}</td>
                        <td className="py-2 px-3 text-center font-mono text-[#6B5344]">
                          [{c.scores.join(' ، ')}]
                        </td>
                        <td className="py-2 px-3 text-center font-black tabular-nums">{c.average} / 5</td>
                        <td className="py-2 px-3 text-center">
                          <span
                            className={`text-[10px] font-black px-2.5 py-0.5 rounded-full border ${
                              c.actionStatus === 'تدخل عاجل'
                                ? 'bg-[#FDF0EE] text-[#A24838] border-[#F2C4BE]'
                                : c.actionStatus === 'للمتابعة'
                                ? 'bg-amber-50 text-amber-800 border-amber-200'
                                : 'bg-[#EBF3EC] text-[#3A5A40] border-[#C5DEC9]'
                            }`}
                          >
                            {c.actionStatus}
                          </span>
                        </td>
                        <td className="py-2 px-3 text-[#4B3425]">{c.notes || '—'}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}

            {/* 2. Employer Entities Table */}
            {rec.employerEntities && rec.employerEntities.length > 0 && (
              <div className="space-y-3">
                <div className="overflow-x-auto border border-[#E6DACD] rounded-2xl">
                  <table className="w-full text-right border-collapse text-xs">
                    <thead>
                      <tr className="bg-[#FAF7F2] border-b border-[#E6DACD] text-[11px] font-bold text-[#6D5545]">
                        <th className="py-2.5 px-3">جهة التوظيف / صاحب العمل</th>
                        <th className="py-2.5 px-3">القطاع</th>
                        <th className="py-2.5 px-3">ملاحظات واحتياجات السوق</th>
                        <th className="py-2.5 px-3 text-center">ارتباط بالخطة</th>
                        <th className="py-2.5 px-3 text-center">ارتباط بالمقرر</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#EFE6DC]">
                      {rec.employerEntities.map((emp, idx) => (
                        <tr key={idx}>
                          <td className="py-2 px-3 font-bold text-[#2B180D] flex items-center gap-1.5">
                            <Building2 className="w-3.5 h-3.5 text-[#8A5832] shrink-0" />
                            <span>{emp.entityName}</span>
                          </td>
                          <td className="py-2 px-3 text-[#6B5344]">{emp.sector}</td>
                          <td className="py-2 px-3 text-[#2B180D]">{emp.notes}</td>
                          <td className="py-2 px-3 text-center font-bold">
                            {emp.linkedToPlan ? (
                              <span className="text-[#3A5A40]">✓ مرتبط بالخطة</span>
                            ) : (
                              <span className="text-[#9C8A7C]">—</span>
                            )}
                          </td>
                          <td className="py-2 px-3 text-center font-bold">
                            {emp.linkedToCourse ? (
                              <span className="text-[#8A5832]">✓ مرتبط بالمقرر</span>
                            ) : (
                              <span className="text-[#9C8A7C]">—</span>
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                {rec.emergingMarketFields && rec.emergingMarketFields.length > 0 && (
                  <div className="p-3 rounded-xl bg-[#FAF7F2] border border-[#E6DACD] flex flex-wrap items-center gap-2 text-xs">
                    <span className="font-black text-[#8A5832] flex items-center gap-1">
                      <Sparkles className="w-3.5 h-3.5" />
                      <span>مجالات سوق العمل الناشئة المقترحة:</span>
                    </span>
                    {rec.emergingMarketFields.map((fld, idx) => (
                      <span
                        key={idx}
                        className="px-2.5 py-0.5 rounded-lg bg-white border border-[#D8C7B5] font-bold text-[#2B180D]"
                      >
                        {fld}
                      </span>
                    ))}
                  </div>
                )}
              </div>
            )}

            {/* 3. Modification Decision Log Table with Live Status Selector */}
            {rec.modificationsList && rec.modificationsList.length > 0 && (
              <div className="overflow-x-auto border border-[#E6DACD] rounded-2xl">
                <table className="w-full text-right border-collapse text-xs">
                  <thead>
                    <tr className="bg-[#FAF7F2] border-b border-[#E6DACD] text-[11px] font-bold text-[#6D5545]">
                      <th className="py-2.5 px-3">المصدر</th>
                      <th className="py-2.5 px-3">البرنامج والمقرر</th>
                      <th className="py-2.5 px-2 text-center">نوع التعديل</th>
                      <th className="py-2.5 px-3">قرار التعديل المقترح</th>
                      <th className="py-2.5 px-3">المسؤول وآلية التنفيذ</th>
                      <th className="py-2.5 px-3 text-center">حالة التنفيذ (تحديث فوري)</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#EFE6DC]">
                    {rec.modificationsList.map((mod, mIdx) => (
                      <tr key={mIdx} className="hover:bg-[#FAF7F2]/60">
                        <td className="py-2.5 px-3 font-bold text-[#8A5832]">{mod.source}</td>
                        <td className="py-2.5 px-3">
                          <div className="font-bold text-[#2B180D]">{mod.programName}</div>
                          <div className="text-[11px] text-[#6B5344]">{mod.courseName}</div>
                        </td>
                        <td className="py-2.5 px-2 text-center">
                          <span className="px-2 py-0.5 rounded bg-[#FAF7F2] border border-[#DDD0C0] font-bold text-[10px]">
                            {mod.modificationType}
                          </span>
                        </td>
                        <td className="py-2.5 px-3 text-[#2B180D] max-w-xs leading-relaxed">
                          <span className="text-[10px] font-bold text-[#6B5344] block">
                            [{mod.observationCategory}]
                          </span>
                          {mod.proposedModification}
                        </td>
                        <td className="py-2.5 px-3 text-[11px] text-[#4B3425]">
                          <div className="font-bold">{mod.executorOwner}</div>
                          <div className="text-[#7A6354]">{mod.executionMechanism}</div>
                        </td>
                        <td className="py-2.5 px-3 text-center">
                          <select
                            value={mod.executionStatus}
                            onChange={e =>
                              handleUpdateModificationStatus(
                                rec,
                                mIdx,
                                e.target.value as 'تم التنفيذ' | 'قيد التنفيذ' | 'للدراسة باللجنة'
                              )
                            }
                            className={`px-2.5 py-1.5 rounded-xl border text-[11px] font-bold cursor-pointer ${
                              mod.executionStatus === 'تم التنفيذ'
                                ? 'bg-[#EBF3EC] border-[#C5DEC9] text-[#3A5A40]'
                                : mod.executionStatus === 'قيد التنفيذ'
                                ? 'bg-amber-50 border-amber-200 text-amber-800'
                                : 'bg-[#FAF7F2] border-[#D8C7B5] text-[#4B3425]'
                            }`}
                          >
                            <option value="تم التنفيذ">تم التنفيذ</option>
                            <option value="قيد التنفيذ">قيد التنفيذ</option>
                            <option value="للدراسة باللجنة">للدراسة باللجنة</option>
                          </select>
                          {mod.executionDate && (
                            <div className="text-[10px] text-[#7A6354] mt-0.5 tabular-nums">
                              {mod.executionDate}
                            </div>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}

            {rec.recommendedAction && (
              <div className="p-3 rounded-xl bg-[#FAF7F2] border border-[#E6DACD] text-xs flex items-start gap-2">
                <GitCommitHorizontal className="w-4 h-4 text-[#8A5832] shrink-0 mt-0.5" />
                <div>
                  <strong className="text-[#2B180D]">التوصية والقرار التنفيذي:</strong>{' '}
                  <span className="text-[#4B3425]">{rec.recommendedAction}</span>
                </div>
              </div>
            )}
            </div>
          </div>
        ))}
      </div>

      {/* Print Helper Sheet (Rendered visibly during print) */}
      {activePrintRecord && (
        <div className="hidden print:block print-course-report-sheet p-4 text-xs" dir="rtl">
          <div className="w-full h-24 rounded-xl overflow-hidden mb-3 border border-[#E6DACD]">
            <img
              src={generateEvaluationModelBanner({
                modelKey: activePrintRecord.recordType,
                title: activePrintRecord.title,
                subtitle: `${activePrintRecord.specialization} · ${activePrintRecord.preparedBy}`,
                indicatorCode: '5.3.2',
                departmentId: activePrintRecord.departmentId
              })}
              alt={activePrintRecord.title}
              className="w-full h-full object-cover"
            />
          </div>
          <h2 className="text-base font-black border-b-2 border-[#3E2718] pb-2 mb-3">
            معهد أجا العالي للتدريب · {activePrintRecord.title}
          </h2>
          <p className="mb-3">
            التخصص: {activePrintRecord.specialization} · التاريخ: {activePrintRecord.reportDate} · المعد:{' '}
            {activePrintRecord.preparedBy}
          </p>
          <div className="mb-4">
            <StakeholderRecordChart record={activePrintRecord} disableAnimation />
          </div>
          {activePrintRecord.criteriaScores && (
            <table className="w-full border-collapse border border-black mb-4">
              <thead>
                <tr>
                  <th className="border border-black p-1.5">المجال</th>
                  <th className="border border-black p-1.5">المتوسط</th>
                  <th className="border border-black p-1.5">الحالة</th>
                </tr>
              </thead>
              <tbody>
                {activePrintRecord.criteriaScores.map((c, i) => (
                  <tr key={i}>
                    <td className="border border-black p-1.5">{c.domain}</td>
                    <td className="border border-black p-1.5 text-center">{c.average}</td>
                    <td className="border border-black p-1.5 text-center">{c.actionStatus}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
          {activePrintRecord.modificationsList && (
            <table className="w-full border-collapse border border-black mb-4">
              <thead>
                <tr>
                  <th className="border border-black p-1.5">البرنامج / المقرر</th>
                  <th className="border border-black p-1.5">التعديل المقترح</th>
                  <th className="border border-black p-1.5">المسؤول</th>
                  <th className="border border-black p-1.5">الحالة</th>
                </tr>
              </thead>
              <tbody>
                {activePrintRecord.modificationsList.map((m, i) => (
                  <tr key={i}>
                    <td className="border border-black p-1.5">{m.programName} - {m.courseName}</td>
                    <td className="border border-black p-1.5">{m.proposedModification}</td>
                    <td className="border border-black p-1.5">{m.executorOwner}</td>
                    <td className="border border-black p-1.5">{m.executionStatus}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      )}

      {/* Offscreen Visible Staging Container for Direct PDF Download */}
      {pdfStagingRecord && (
        <div
          ref={recordPdfRef}
          dir="rtl"
          className="fixed -left-[99999px] top-0 w-[960px] bg-white p-6 space-y-4 pointer-events-none text-xs text-[#2B180D]"
        >
          <div className="w-full h-24 rounded-xl overflow-hidden border border-[#E6DACD]">
            <img
              src={generateEvaluationModelBanner({
                modelKey: pdfStagingRecord.recordType,
                title: pdfStagingRecord.title,
                subtitle: `${pdfStagingRecord.specialization} · ${pdfStagingRecord.preparedBy}`,
                indicatorCode: '5.3.2',
                departmentId: pdfStagingRecord.departmentId
              })}
              alt={pdfStagingRecord.title}
              className="w-full h-full object-cover"
            />
          </div>
          <div className="border-b-2 border-[#3E2718] pb-2">
            <div className="text-[11px] font-bold text-[#8A5832]">
              معهد أجا العالي للتدريب · عمليات التقويم (5.3.2)
            </div>
            <h2 className="text-base font-black">{pdfStagingRecord.title}</h2>
            <p className="text-[11px] text-[#6B5344]">
              التخصص: {pdfStagingRecord.specialization} · التاريخ: {pdfStagingRecord.reportDate} · المعد: {pdfStagingRecord.preparedBy}
            </p>
          </div>
          <StakeholderRecordChart record={pdfStagingRecord} disableAnimation />
          {pdfStagingRecord.criteriaScores && (
            <table className="w-full border-collapse border border-[#D8C7B5] text-[11px]">
              <thead>
                <tr className="bg-[#FAF7F2]">
                  <th className="border border-[#D8C7B5] p-2">المجال</th>
                  <th className="border border-[#D8C7B5] p-2 text-center">المتوسط (من 5)</th>
                  <th className="border border-[#D8C7B5] p-2 text-center">القرار</th>
                </tr>
              </thead>
              <tbody>
                {pdfStagingRecord.criteriaScores.map((c, i) => (
                  <tr key={i}>
                    <td className="border border-[#D8C7B5] p-2 font-bold">{c.domain}</td>
                    <td className="border border-[#D8C7B5] p-2 text-center tabular-nums">{c.average}</td>
                    <td className="border border-[#D8C7B5] p-2 text-center">{c.actionStatus}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
          {pdfStagingRecord.employerEntities && (
            <table className="w-full border-collapse border border-[#D8C7B5] text-[11px]">
              <thead>
                <tr className="bg-[#FAF7F2]">
                  <th className="border border-[#D8C7B5] p-2">جهة التوظيف</th>
                  <th className="border border-[#D8C7B5] p-2">القطاع</th>
                  <th className="border border-[#D8C7B5] p-2">الملاحظات</th>
                </tr>
              </thead>
              <tbody>
                {pdfStagingRecord.employerEntities.map((emp, i) => (
                  <tr key={i}>
                    <td className="border border-[#D8C7B5] p-2 font-bold">{emp.entityName}</td>
                    <td className="border border-[#D8C7B5] p-2">{emp.sector}</td>
                    <td className="border border-[#D8C7B5] p-2">{emp.notes}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
          {pdfStagingRecord.modificationsList && (
            <table className="w-full border-collapse border border-[#D8C7B5] text-[11px]">
              <thead>
                <tr className="bg-[#FAF7F2]">
                  <th className="border border-[#D8C7B5] p-2">البرنامج / المقرر</th>
                  <th className="border border-[#D8C7B5] p-2">التعديل المقترح</th>
                  <th className="border border-[#D8C7B5] p-2">المسؤول</th>
                  <th className="border border-[#D8C7B5] p-2">الحالة</th>
                </tr>
              </thead>
              <tbody>
                {pdfStagingRecord.modificationsList.map((m, i) => (
                  <tr key={i}>
                    <td className="border border-[#D8C7B5] p-2">{m.programName} - {m.courseName}</td>
                    <td className="border border-[#D8C7B5] p-2">{m.proposedModification}</td>
                    <td className="border border-[#D8C7B5] p-2">{m.executorOwner}</td>
                    <td className="border border-[#D8C7B5] p-2 text-center font-bold">{m.executionStatus}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      )}

      {/* Add Trainee Notes Analysis Modal */}
      {isAddTraineeReportOpen && (
        <div className="fixed inset-0 z-50 bg-[#2B180D]/80 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto">
          <div className="bg-[#FAF7F2] border border-[#DDD0C0] rounded-3xl max-w-2xl w-full p-6 shadow-2xl space-y-4 my-6 max-h-[90vh] overflow-y-auto text-xs">
            <div className="flex items-center justify-between pb-3 border-b border-[#E6DACD]">
              <div className="flex items-center gap-2">
                <ClipboardList className="w-5 h-5 text-[#8A5832]" />
                <h4 className="font-black text-sm text-[#2B180D]">
                  {editingFeedbackId
                    ? 'تعديل تقرير تحليل ملاحظات المتدربين'
                    : 'إضافة تقرير تحليل ملاحظات المتدربين (حساب تلقائي للتدخل العاجل ≤ 2.5)'}
                </h4>
              </div>
              <button
                type="button"
                onClick={() => {
                  setIsAddTraineeReportOpen(false);
                  setEditingFeedbackId(null);
                }}
                className="text-[#8A7363] hover:text-[#2B180D] cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="w-full h-24 rounded-2xl overflow-hidden border border-[#E0D5C7]">
              <img
                src={generateEvaluationModelBanner({
                  modelKey: 'trainee_notes_analysis',
                  title: tTitle || `تحليل ملاحظات المتدربين — ${tCourseName || tSpec}`,
                  subtitle: `${tSpec} · ${tLevelLabel}`,
                  indicatorCode: '5.3.2',
                  departmentId: tDeptId
                })}
                alt="تحليل ملاحظات المتدربين"
                className="w-full h-full object-cover"
              />
            </div>

            <form onSubmit={handleSaveTraineeAnalysis} className="space-y-3">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 bg-white p-4 rounded-2xl border border-[#E0D5C7]">
                <div className="sm:col-span-2">
                  <label className="block font-bold text-[#4B3425] mb-1">عنوان التقرير</label>
                  <input
                    type="text"
                    value={tTitle}
                    onChange={e => setTTitle(e.target.value)}
                    placeholder="يُولّد تلقائياً من اسم المقرر إذا تُرك فارغاً"
                    className="w-full px-3 py-2 bg-[#FAF7F2] border border-[#D8C7B5] rounded-xl"
                  />
                </div>
                <div>
                  <label className="block font-bold text-[#4B3425] mb-1">القسم</label>
                  <select
                    value={tDeptId}
                    onChange={e => setTDeptId(e.target.value as DepartmentId | 'all')}
                    className="w-full px-3 py-2 bg-[#FAF7F2] border border-[#D8C7B5] rounded-xl font-bold"
                  >
                    {departments.map(d => (
                      <option key={d.id} value={d.id}>
                        {d.name}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block font-bold text-[#4B3425] mb-1">المقرر *</label>
                  <input
                    type="text"
                    required
                    value={tCourseName}
                    onChange={e => setTCourseName(e.target.value)}
                    className="w-full px-3 py-2 bg-white border border-[#D8C7B5] rounded-xl"
                  />
                </div>
                <div>
                  <label className="block font-bold text-[#4B3425] mb-1">التخصص *</label>
                  <input
                    type="text"
                    required
                    value={tSpec}
                    onChange={e => setTSpec(e.target.value)}
                    className="w-full px-3 py-2 bg-white border border-[#D8C7B5] rounded-xl"
                  />
                </div>
                <div>
                  <label className="block font-bold text-[#4B3425] mb-1">المستوى</label>
                  <input
                    type="text"
                    value={tLevelLabel}
                    onChange={e => setTLevelLabel(e.target.value)}
                    className="w-full px-3 py-2 bg-white border border-[#D8C7B5] rounded-xl"
                  />
                </div>
              </div>

              <div className="bg-white p-4 rounded-2xl border border-[#E0D5C7] space-y-2.5">
                <div className="font-black text-[#2B180D]">متوسطات المجالات الخمسة (من 1 إلى 5)</div>
                {tDomainScores.map((item, idx) => {
                  const st = computeActionStatus(item.avgScore);
                  return (
                    <div
                      key={idx}
                      className="p-2.5 rounded-xl bg-[#FAF7F2] border border-[#E6DACD] flex flex-col sm:flex-row sm:items-center gap-2"
                    >
                      <div className="flex-1 font-bold text-[#2B180D]">{item.domain}</div>
                      <div className="flex items-center gap-2">
                        <input
                          type="number"
                          min={1}
                          max={5}
                          step="0.1"
                          value={item.avgScore}
                          onChange={e =>
                            setTDomainScores(prev =>
                              prev.map((d, i) =>
                                i === idx ? { ...d, avgScore: Number(e.target.value) } : d
                              )
                            )
                          }
                          className="w-20 px-2 py-1 bg-white border border-[#D8C7B5] rounded-lg text-center font-bold"
                        />
                        <span
                          className={`text-[10px] font-black px-2 py-0.5 rounded-full border ${
                            st === 'تدخل عاجل'
                              ? 'bg-[#FDF0EE] text-[#A24838] border-[#F2C4BE]'
                              : st === 'للمتابعة'
                              ? 'bg-amber-50 text-amber-800 border-amber-200'
                              : 'bg-[#EBF3EC] text-[#3A5A40] border-[#C5DEC9]'
                          }`}
                        >
                          {st}
                        </span>
                      </div>
                    </div>
                  );
                })}
              </div>

              <div>
                <label className="block font-bold text-[#4B3425] mb-1">الإجراء والتوصية المقترحة</label>
                <textarea
                  rows={2}
                  value={tRecommendedAction}
                  onChange={e => setTRecommendedAction(e.target.value)}
                  className="w-full px-3 py-2 bg-white border border-[#D8C7B5] rounded-xl"
                />
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="submit"
                  className="flex-1 py-2.5 rounded-xl bg-[#3E2718] text-[#FAF7F2] font-bold text-xs inline-flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <Save className="w-4 h-4 text-[#E2B77D]" />
                  <span>اعتماد وحفظ التقرير</span>
                </button>
                <button
                  type="button"
                  onClick={() => setIsAddTraineeReportOpen(false)}
                  className="px-4 py-2.5 rounded-xl bg-[#EDE3D6] text-[#4B3425] font-bold text-xs cursor-pointer"
                >
                  إلغاء
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Add Modification Decision Modal */}
      {isAddModModalOpen && (
        <div className="fixed inset-0 z-50 bg-[#2B180D]/80 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-[#FAF7F2] border border-[#DDD0C0] rounded-3xl max-w-lg w-full p-6 shadow-2xl space-y-4 text-xs">
            <div className="flex items-center justify-between pb-3 border-b border-[#E6DACD]">
              <h4 className="font-black text-sm text-[#2B180D]">إضافة قرار تعديل جديد للسجل</h4>
              <button
                type="button"
                onClick={() => setIsAddModModalOpen(false)}
                className="text-[#8A7363] cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleAddModificationItem} className="space-y-3">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold mb-1">المصدر</label>
                  <select
                    value={mSource}
                    onChange={e =>
                      setMSource(e.target.value as 'المتدربين' | 'الخريجين' | 'أصحاب العمل')
                    }
                    className="w-full px-3 py-2 bg-white border border-[#D8C7B5] rounded-xl font-bold"
                  >
                    <option value="المتدربين">المتدربين</option>
                    <option value="الخريجين">الخريجين</option>
                    <option value="أصحاب العمل">أصحاب العمل</option>
                  </select>
                </div>
                <div>
                  <label className="block font-bold mb-1">نوع التعديل</label>
                  <select
                    value={mType}
                    onChange={e =>
                      setMType(e.target.value as 'غير رئيسي' | 'رئيسي' | 'استحداث')
                    }
                    className="w-full px-3 py-2 bg-white border border-[#D8C7B5] rounded-xl font-bold"
                  >
                    <option value="غير رئيسي">غير رئيسي</option>
                    <option value="رئيسي">رئيسي</option>
                    <option value="استحداث">استحداث</option>
                  </select>
                </div>
                <div>
                  <label className="block font-bold mb-1">البرنامج</label>
                  <input
                    type="text"
                    required
                    value={mProgram}
                    onChange={e => setMProgram(e.target.value)}
                    className="w-full px-3 py-2 bg-white border border-[#D8C7B5] rounded-xl"
                  />
                </div>
                <div>
                  <label className="block font-bold mb-1">المقرر</label>
                  <input
                    type="text"
                    required
                    value={mCourse}
                    onChange={e => setMCourse(e.target.value)}
                    className="w-full px-3 py-2 bg-white border border-[#D8C7B5] rounded-xl"
                  />
                </div>
                <div>
                  <label className="block font-bold mb-1">مجال الملاحظة</label>
                  <input
                    type="text"
                    value={mCategory}
                    onChange={e => setMCategory(e.target.value)}
                    className="w-full px-3 py-2 bg-white border border-[#D8C7B5] rounded-xl"
                  />
                </div>
                <div>
                  <label className="block font-bold mb-1">حالة التنفيذ</label>
                  <select
                    value={mExecStatus}
                    onChange={e =>
                      setMExecStatus(
                        e.target.value as 'تم التنفيذ' | 'قيد التنفيذ' | 'للدراسة باللجنة'
                      )
                    }
                    className="w-full px-3 py-2 bg-white border border-[#D8C7B5] rounded-xl font-bold"
                  >
                    <option value="تم التنفيذ">تم التنفيذ</option>
                    <option value="قيد التنفيذ">قيد التنفيذ</option>
                    <option value="للدراسة باللجنة">للدراسة باللجنة</option>
                  </select>
                </div>
              </div>
              <div>
                <label className="block font-bold mb-1">التعديل المقترح والقرار *</label>
                <textarea
                  rows={2}
                  required
                  value={mProposed}
                  onChange={e => setMProposed(e.target.value)}
                  className="w-full px-3 py-2 bg-white border border-[#D8C7B5] rounded-xl"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold mb-1">المسؤول عن التنفيذ</label>
                  <input
                    type="text"
                    value={mExecutor}
                    onChange={e => setMExecutor(e.target.value)}
                    className="w-full px-3 py-2 bg-white border border-[#D8C7B5] rounded-xl"
                  />
                </div>
                <div>
                  <label className="block font-bold mb-1">آلية التنفيذ</label>
                  <input
                    type="text"
                    value={mMechanism}
                    onChange={e => setMMechanism(e.target.value)}
                    className="w-full px-3 py-2 bg-white border border-[#D8C7B5] rounded-xl"
                  />
                </div>
              </div>
              <div className="flex items-center gap-2 pt-1">
                <button
                  type="submit"
                  className="flex-1 py-2.5 rounded-xl bg-[#3E2718] text-[#FAF7F2] font-bold text-xs cursor-pointer"
                >
                  حفظ القرار في السجل
                </button>
                <button
                  type="button"
                  onClick={() => setIsAddModModalOpen(false)}
                  className="px-4 py-2.5 rounded-xl bg-[#EDE3D6] text-[#4B3425] font-bold text-xs cursor-pointer"
                >
                  إلغاء
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Add Employer Feedback Modal */}
      {isAddEmployerOpen && (
        <div className="fixed inset-0 z-50 bg-[#2B180D]/80 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-[#FAF7F2] border border-[#DDD0C0] rounded-3xl max-w-md w-full p-6 shadow-2xl space-y-4 text-xs">
            <div className="flex items-center justify-between pb-3 border-b border-[#E6DACD]">
              <h4 className="font-black text-sm text-[#2B180D]">إضافة ملاحظات جهة توظيف جديدة</h4>
              <button
                type="button"
                onClick={() => setIsAddEmployerOpen(false)}
                className="text-[#8A7363] cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleAddEmployerEntity} className="space-y-3">
              <div>
                <label className="block font-bold mb-1">اسم الجهة / الشركة *</label>
                <input
                  type="text"
                  required
                  value={eEntityName}
                  onChange={e => setEEntityName(e.target.value)}
                  className="w-full px-3 py-2 bg-white border border-[#D8C7B5] rounded-xl"
                />
              </div>
              <div>
                <label className="block font-bold mb-1">القطاع</label>
                <input
                  type="text"
                  value={eSector}
                  onChange={e => setESector(e.target.value)}
                  className="w-full px-3 py-2 bg-white border border-[#D8C7B5] rounded-xl"
                />
              </div>
              <div>
                <label className="block font-bold mb-1">الملاحظات والمهارات المطلوبة *</label>
                <textarea
                  rows={2}
                  required
                  value={eNotes}
                  onChange={e => setENotes(e.target.value)}
                  className="w-full px-3 py-2 bg-white border border-[#D8C7B5] rounded-xl"
                />
              </div>
              <div className="flex items-center gap-4">
                <label className="inline-flex items-center gap-1.5 cursor-pointer font-bold">
                  <input
                    type="checkbox"
                    checked={eLinkedPlan}
                    onChange={e => setELinkedPlan(e.target.checked)}
                  />
                  <span>مرتبطة بالخطة التدريبية</span>
                </label>
                <label className="inline-flex items-center gap-1.5 cursor-pointer font-bold">
                  <input
                    type="checkbox"
                    checked={eLinkedCourse}
                    onChange={e => setELinkedCourse(e.target.checked)}
                  />
                  <span>مرتبطة بمقرر</span>
                </label>
              </div>
              <div className="flex items-center gap-2 pt-1">
                <button
                  type="submit"
                  className="flex-1 py-2.5 rounded-xl bg-[#3E2718] text-[#FAF7F2] font-bold text-xs inline-flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <CheckCircle2 className="w-4 h-4 text-[#E2B77D]" />
                  <span>حفظ ملاحظة صاحب العمل</span>
                </button>
                <button
                  type="button"
                  onClick={() => setIsAddEmployerOpen(false)}
                  className="px-4 py-2.5 rounded-xl bg-[#EDE3D6] text-[#4B3425] font-bold text-xs cursor-pointer"
                >
                  إلغاء
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Edit Employer / Modification Log Metadata Modal */}
      {editingMetaRecord && (
        <div className="fixed inset-0 z-50 bg-[#2B180D]/80 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-[#FAF7F2] border border-[#DDD0C0] rounded-3xl max-w-lg w-full p-6 shadow-2xl space-y-4 text-xs">
            <div className="flex items-center justify-between pb-3 border-b border-[#E6DACD]">
              <h4 className="font-black text-sm text-[#2B180D]">تعديل بيانات السجل واعتماده</h4>
              <button
                type="button"
                onClick={() => setEditingMetaRecord(null)}
                className="text-[#8A7363] cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="w-full h-24 rounded-2xl overflow-hidden border border-[#E0D5C7]">
              <img
                src={generateEvaluationModelBanner({
                  modelKey: editingMetaRecord.recordType,
                  title: metaTitle || editingMetaRecord.title,
                  subtitle: `${metaSpec} · ${editingMetaRecord.preparedBy}`,
                  indicatorCode: '5.3.2',
                  departmentId: metaDeptId
                })}
                alt={metaTitle}
                className="w-full h-full object-cover"
              />
            </div>
            <form onSubmit={handleSaveMetaEdit} className="space-y-3">
              <div>
                <label className="block font-bold mb-1">عنوان التقرير / السجل *</label>
                <input
                  type="text"
                  required
                  value={metaTitle}
                  onChange={e => setMetaTitle(e.target.value)}
                  className="w-full px-3 py-2 bg-white border border-[#D8C7B5] rounded-xl"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold mb-1">القسم</label>
                  <select
                    value={metaDeptId}
                    onChange={e => setMetaDeptId(e.target.value as DepartmentId | 'all')}
                    className="w-full px-3 py-2 bg-white border border-[#D8C7B5] rounded-xl font-bold"
                  >
                    <option value="all">جميع الأقسام</option>
                    {departments.map(d => (
                      <option key={d.id} value={d.id}>
                        {d.name}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block font-bold mb-1">الحالة</label>
                  <select
                    value={metaStatus}
                    onChange={e =>
                      setMetaStatus(e.target.value as 'معتمد' | 'قيد المراجعة' | 'قيد التنفيذ')
                    }
                    className="w-full px-3 py-2 bg-white border border-[#D8C7B5] rounded-xl font-bold"
                  >
                    <option value="معتمد">معتمد</option>
                    <option value="قيد المراجعة">قيد المراجعة</option>
                    <option value="قيد التنفيذ">قيد التنفيذ</option>
                  </select>
                </div>
              </div>
              <div>
                <label className="block font-bold mb-1">التخصص / النطاق *</label>
                <input
                  type="text"
                  required
                  value={metaSpec}
                  onChange={e => setMetaSpec(e.target.value)}
                  className="w-full px-3 py-2 bg-white border border-[#D8C7B5] rounded-xl"
                />
              </div>
              <div>
                <label className="block font-bold mb-1">التوصية والقرار التنفيذي</label>
                <textarea
                  rows={2}
                  value={metaRecommendedAction}
                  onChange={e => setMetaRecommendedAction(e.target.value)}
                  className="w-full px-3 py-2 bg-white border border-[#D8C7B5] rounded-xl"
                />
              </div>
              <div className="flex items-center gap-2 pt-1">
                <button
                  type="submit"
                  className="flex-1 py-2.5 rounded-xl bg-[#3E2718] text-[#FAF7F2] font-bold text-xs inline-flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <Save className="w-4 h-4 text-[#E2B77D]" />
                  <span>حفظ التعديلات</span>
                </button>
                <button
                  type="button"
                  onClick={() => setEditingMetaRecord(null)}
                  className="px-4 py-2.5 rounded-xl bg-[#EDE3D6] text-[#4B3425] font-bold text-xs cursor-pointer"
                >
                  إلغاء
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
