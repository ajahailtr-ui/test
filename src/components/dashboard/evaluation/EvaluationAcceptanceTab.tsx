import React, { useMemo, useRef, useState } from 'react';
import {
  CheckCircle2,
  ClipboardCheck,
  Edit3,
  Eye,
  FileDown,
  Plus,
  Printer,
  Save,
  Search,
  ShieldAlert,
  ShieldCheck,
  Sliders,
  Trash2,
  X
} from 'lucide-react';
import { useApp } from '../../../context/AppContext';
import {
  DEFAULT_ACCEPTANCE_CRITERIA,
  OFFICIAL_ALIGNMENT_MATRIX
} from '../../../data/evaluationSeedData';
import { ACADEMIC_TERM } from '../../../data/initialData';
import {
  AcceptanceCriterionItem,
  DepartmentId,
  EvaluationCriteriaReview
} from '../../../types';
import { downloadElementAsPdf, triggerCourseReportPrint } from '../../../utils/pdfExport';
import {
  AcceptanceSummaryRecharts,
  SingleAcceptanceReviewChart
} from './EvaluationModelCharts';

const buildInitialChecklist = (): AcceptanceCriterionItem[] =>
  DEFAULT_ACCEPTANCE_CRITERIA.map(item => ({
    ...item,
    met: true,
    score: 5,
    notes: ''
  }));

const computeEffectiveness = (items: AcceptanceCriterionItem[]): number => {
  if (items.length === 0) return 0;
  const max = items.length * 5;
  const total = items.reduce((sum, item) => sum + (item.met ? item.score : Math.min(2, item.score)), 0);
  return Math.round((total / max) * 100);
};

const suggestReadiness = (
  score: number,
  checklist: AcceptanceCriterionItem[]
): EvaluationCriteriaReview['readinessStatus'] => {
  const unmet = checklist.filter(i => !i.met).length;
  if (score >= 88 && unmet === 0) return 'جاهز ومعتمد';
  if (score >= 70 && unmet <= 1) return 'جاهز بملاحظات';
  if (score >= 50) return 'يتطلب تحسين وتعديل';
  return 'غير مقبول';
};

export const EvaluationAcceptanceTab: React.FC = () => {
  const {
    criteriaReviews,
    departments,
    exams,
    courses,
    currentUser,
    addCriteriaReview,
    updateCriteriaReview,
    deleteCriteriaReview
  } = useApp();

  const [searchQuery, setSearchQuery] = useState('');
  const [deptFilter, setDeptFilter] = useState<DepartmentId | 'all'>('all');
  const [readinessFilter, setReadinessFilter] = useState<
    'all' | EvaluationCriteriaReview['readinessStatus']
  >('all');
  const [showMatrix, setShowMatrix] = useState(true);

  const [viewingReview, setViewingReview] = useState<EvaluationCriteriaReview | null>(null);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingReviewId, setEditingReviewId] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [saveBanner, setSaveBanner] = useState('');
  const [isExportingPdf, setIsExportingPdf] = useState(false);

  const overviewPdfRef = useRef<HTMLDivElement>(null);
  const reviewSheetRef = useRef<HTMLDivElement>(null);

  // Draft fields
  const [toolName, setToolName] = useState('');
  const [toolCategory, setToolCategory] =
    useState<EvaluationCriteriaReview['toolCategory']>('اختبار نظري');
  const [departmentId, setDepartmentId] = useState<DepartmentId | 'all'>('civil');
  const [courseCode, setCourseCode] = useState('');
  const [examId, setExamId] = useState('');
  const [reviewerName, setReviewerName] = useState(currentUser.name);
  const [reviewDate, setReviewDate] = useState(new Date().toISOString().slice(0, 10));
  const [indicatorCode, setIndicatorCode] = useState('5.3.1 & 5.3.2');
  const [checklist, setChecklist] = useState<AcceptanceCriterionItem[]>(buildInitialChecklist);
  const [readinessStatus, setReadinessStatus] =
    useState<EvaluationCriteriaReview['readinessStatus']>('جاهز ومعتمد');
  const [strengths, setStrengths] = useState('');
  const [requiredAdjustments, setRequiredAdjustments] = useState('');
  const [decisionNotes, setDecisionNotes] = useState('');

  const filteredReviews = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return criteriaReviews.filter(rev => {
      const matchesDept = deptFilter === 'all' || rev.departmentId === deptFilter;
      const matchesStatus = readinessFilter === 'all' || rev.readinessStatus === readinessFilter;
      const matchesQuery =
        !q ||
        rev.toolName.toLowerCase().includes(q) ||
        rev.reviewerName.toLowerCase().includes(q) ||
        (rev.courseCode || '').toLowerCase().includes(q);
      return matchesDept && matchesStatus && matchesQuery;
    });
  }, [criteriaReviews, searchQuery, deptFilter, readinessFilter]);

  const approvedToolsCount = criteriaReviews.filter(
    r => r.readinessStatus === 'جاهز ومعتمد'
  ).length;
  const needsImprovementCount = criteriaReviews.filter(
    r => r.readinessStatus === 'يتطلب تحسين وتعديل' || r.readinessStatus === 'غير مقبول'
  ).length;
  const avgEffectiveness = criteriaReviews.length
    ? Math.round(
        criteriaReviews.reduce((sum, r) => sum + r.effectivenessScore, 0) / criteriaReviews.length
      )
    : 0;

  const openCreateModal = () => {
    setEditingReviewId(null);
    const initialList = buildInitialChecklist();
    setToolName('');
    setToolCategory('اختبار نظري');
    setDepartmentId('civil');
    setCourseCode('');
    setExamId('');
    setReviewerName(currentUser.name);
    setReviewDate(new Date().toISOString().slice(0, 10));
    setIndicatorCode('5.3.1 & 5.3.2');
    setChecklist(initialList);
    setReadinessStatus('جاهز ومعتمد');
    setStrengths('');
    setRequiredAdjustments('');
    setDecisionNotes('');
    setSaveBanner('');
    setIsModalOpen(true);
  };

  const openEditModal = (rev: EvaluationCriteriaReview) => {
    setEditingReviewId(rev.id);
    setToolName(rev.toolName);
    setToolCategory(rev.toolCategory);
    setDepartmentId(rev.departmentId);
    setCourseCode(rev.courseCode || '');
    setExamId(rev.examId || '');
    setReviewerName(rev.reviewerName);
    setReviewDate(rev.reviewDate);
    setIndicatorCode(rev.indicatorCode || '5.3.1 & 5.3.2');
    setChecklist(rev.checklist.map(item => ({ ...item })));
    setReadinessStatus(rev.readinessStatus);
    setStrengths(rev.strengths || '');
    setRequiredAdjustments(rev.requiredAdjustments || '');
    setDecisionNotes(rev.decisionNotes || '');
    setSaveBanner('');
    setIsModalOpen(true);
  };

  const handleLinkExam = (selectedExamId: string) => {
    setExamId(selectedExamId);
    const matched = exams.find(ex => ex.id === selectedExamId);
    if (matched) {
      setToolName(`مراجعة أداة تقويم: ${matched.title}`);
      setDepartmentId(matched.departmentId);
      setCourseCode(matched.courseCode);
      setToolCategory(matched.isComprehensive ? 'اختبار شامل' : 'اختبار نظري');
    }
  };

  const handleChecklistItemUpdate = (
    itemId: string,
    patch: Partial<AcceptanceCriterionItem>
  ) => {
    setChecklist(prev => {
      const next = prev.map(item => (item.id === itemId ? { ...item, ...patch } : item));
      const nextScore = computeEffectiveness(next);
      setReadinessStatus(suggestReadiness(nextScore, next));
      return next;
    });
  };

  const currentComputedScore = computeEffectiveness(checklist);

  const handleSaveReview = (e: React.FormEvent) => {
    e.preventDefault();
    if (!toolName.trim() || !reviewerName.trim()) return;

    const payload: Omit<EvaluationCriteriaReview, 'id' | 'createdAt'> = {
      toolName: toolName.trim(),
      toolCategory,
      departmentId,
      ...(courseCode.trim() ? { courseCode: courseCode.trim() } : {}),
      ...(examId ? { examId } : {}),
      reviewerName: reviewerName.trim(),
      reviewDate,
      indicatorCode,
      checklist,
      effectivenessScore: currentComputedScore,
      readinessStatus,
      strengths: strengths.trim(),
      requiredAdjustments: requiredAdjustments.trim(),
      decisionNotes: decisionNotes.trim()
    };

    if (editingReviewId) {
      updateCriteriaReview(editingReviewId, payload);
      setSaveBanner('تم تحديث مراجعة معايير القبول وجاهزية الأداة بنجاح.');
      if (viewingReview?.id === editingReviewId) {
        setViewingReview({ ...viewingReview, ...payload });
      }
    } else {
      const created = addCriteriaReview(payload);
      setSaveBanner('تم اعتماد وحفظ مراجعة أداة التقويم في قاعدة البيانات بنجاح.');
      setViewingReview(created);
    }

    setTimeout(() => {
      setIsModalOpen(false);
      setSaveBanner('');
    }, 600);
  };

  const handlePrintAudit = () => {
    triggerCourseReportPrint();
  };

  const handleDownloadOverviewPdf = async () => {
    if (!overviewPdfRef.current || isExportingPdf) return;
    setIsExportingPdf(true);
    try {
      await new Promise(resolve => setTimeout(resolve, 140));
      await downloadElementAsPdf({
        element: overviewPdfRef.current,
        fileName: `معايير_القبول_وجاهزية_التقويم_${new Date().toISOString().slice(0, 10)}`
      });
    } finally {
      setIsExportingPdf(false);
    }
  };

  const handleDownloadSingleAuditPdf = async () => {
    if (!viewingReview || !reviewSheetRef.current || isExportingPdf) return;
    setIsExportingPdf(true);
    try {
      await new Promise(resolve => setTimeout(resolve, 140));
      await downloadElementAsPdf({
        element: reviewSheetRef.current,
        fileName: `فحص_معايير_القبول_${viewingReview.toolName}`
      });
    } finally {
      setIsExportingPdf(false);
    }
  };

  const statusBadgeStyle = (status: EvaluationCriteriaReview['readinessStatus']) => {
    switch (status) {
      case 'جاهز ومعتمد':
        return 'bg-[#EBF3EC] text-[#3A5A40] border-[#C5DEC9]';
      case 'جاهز بملاحظات':
        return 'bg-[#FAF0E4] text-[#8A5832] border-[#E0CEBA]';
      case 'يتطلب تحسين وتعديل':
        return 'bg-amber-50 text-amber-800 border-amber-200';
      case 'غير مقبول':
        return 'bg-[#FDF0EE] text-[#A24838] border-[#F2C4BE]';
    }
  };

  return (
    <div className="space-y-6" dir="rtl">
      {/* Section Overview Header */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 bg-white border border-[#DDD0C0] rounded-3xl p-5">
        <div className="space-y-1">
          <div className="flex items-center gap-2 text-xs font-bold text-[#3A5A40]">
            <ShieldCheck className="w-4 h-4 shrink-0" />
            <span>معايير وشروط القبول لأدوات التقويم</span>
            <span aria-hidden="true">·</span>
            <span className="font-mono text-[#6B5344]">الصدق، الموثوقية، العدالة، والجاهزية</span>
          </div>
          <h3 className="text-lg font-black text-[#2B180D]">
            مراجعة أدوات التقويم وفاعليتها وجاهزيتها
          </h3>
          <p className="text-xs text-[#6B5344]">
            فحص صلاحية وملاءمة الاختبارات والنماذج العملية وفق مصفوفة المواءمة (40% أعمال سنة / 60% اختبار) ومعايير تحكيم الأسئلة الستة.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3 shrink-0">
          <div className="flex items-center gap-4 px-4 py-2 rounded-2xl bg-[#FAF7F2] border border-[#E0D5C7] text-xs">
            <div>
              <span className="text-[#7A6354] ml-1">متوسط الفاعلية:</span>
              <strong className="font-black text-[#3A5A40] tabular-nums">{avgEffectiveness}%</strong>
            </div>
            <span className="text-[#D8C7B5]">·</span>
            <div>
              <span className="text-[#7A6354] ml-1">جاهز ومعتمد:</span>
              <strong className="font-black text-[#2B180D] tabular-nums">{approvedToolsCount}</strong>
            </div>
            <span className="text-[#D8C7B5]">·</span>
            <div>
              <span className="text-[#7A6354] ml-1">يتطلب تعديل:</span>
              <strong className="font-black text-[#A24838] tabular-nums">{needsImprovementCount}</strong>
            </div>
          </div>

          <button
            type="button"
            onClick={handleDownloadOverviewPdf}
            disabled={isExportingPdf}
            className="px-3.5 py-2.5 rounded-xl bg-[#EBF3EC] hover:bg-[#DCEBDD] border border-[#C5DEC9] text-[#2C4A32] font-bold text-xs flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0 disabled:opacity-50"
          >
            <FileDown className="w-4 h-4 text-[#3A5A40]" />
            <span>{isExportingPdf ? 'جارٍ التصدير...' : 'تصدير PDF'}</span>
          </button>

          <button
            type="button"
            onClick={openCreateModal}
            className="px-4 py-2.5 rounded-xl bg-[#3E2718] hover:bg-[#2B1B10] text-[#FAF7F2] font-bold text-xs flex items-center gap-2 cursor-pointer whitespace-nowrap shrink-0 transition-colors"
          >
            <Plus className="w-4 h-4 text-[#E2B77D]" />
            <span>إجراء مراجعة جديدة لأداة تقويم</span>
          </button>
        </div>
      </div>

      {/* Reference Matrix Toggleable Panel */}
      <div className="bg-[#FAF7F2] border border-[#DDD0C0] rounded-3xl p-5 space-y-4">
        <div className="flex items-center justify-between">
          <div>
            <h4 className="font-black text-sm text-[#2B180D] flex items-center gap-2">
              <Sliders className="w-4 h-4 text-[#8A5832]" />
              <span>مصفوفة مواءمة وشروط القبول المعتمدة لأدوات التقويم (ملفات 5.3.1 و 5.3.2)</span>
            </h4>
            <p className="text-[11px] text-[#7A6354] mt-0.5">
              المرجعية المعيارية لمراجعة الأدوات النظرية والعملية قبل اعتمادها للنشر
            </p>
          </div>
          <button
            type="button"
            onClick={() => setShowMatrix(v => !v)}
            className="px-3 py-1.5 rounded-xl bg-white border border-[#D8C7B5] text-xs font-bold text-[#4B3425] cursor-pointer whitespace-nowrap"
          >
            {showMatrix ? 'إخفاء المصفوفة' : 'عرض المصفوفة'}
          </button>
        </div>

        {showMatrix && (
          <div className="overflow-x-auto bg-white border border-[#E0D5C7] rounded-2xl">
            <table className="w-full text-right border-collapse text-xs">
              <thead>
                <tr className="border-b border-[#E6DACD] bg-[#FAF7F2] text-[11px] font-bold text-[#6D5545]">
                  <th className="py-2.5 px-3">البرنامج التدريبي</th>
                  <th className="py-2.5 px-3">نواتج التعلم المستهدفة</th>
                  <th className="py-2.5 px-3">أدوات التقييم النظري</th>
                  <th className="py-2.5 px-3">أدوات التقييم العملي</th>
                  <th className="py-2.5 px-3 text-center">توزيع الدرجات</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EFE6DC]">
                {OFFICIAL_ALIGNMENT_MATRIX.map(row => (
                  <tr key={row.program} className="hover:bg-[#FAF7F2]/50">
                    <td className="py-2.5 px-3 font-black text-[#2B180D] whitespace-nowrap">{row.program}</td>
                    <td className="py-2.5 px-3 text-[#4B3425]">{row.outcomes.join(' · ')}</td>
                    <td className="py-2.5 px-3 text-[#3E2718]">{row.theoreticalTools}</td>
                    <td className="py-2.5 px-3 text-[#3A5A40] font-medium">{row.practicalTools}</td>
                    <td className="py-2.5 px-3 text-center font-bold text-[#8A5832] whitespace-nowrap tabular-nums">
                      {row.weights}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Filters */}
      <div className="flex flex-col md:flex-row items-center gap-3 bg-[#FAF7F2] p-3.5 rounded-2xl border border-[#DDD0C0]">
        <div className="relative flex-1 w-full">
          <Search className="w-4 h-4 text-[#8A7363] absolute right-3 top-2.5" />
          <input
            type="text"
            value={searchQuery}
            onChange={e => setSearchQuery(e.target.value)}
            placeholder="بحث باسم أداة التقويم، المقرر، أو اسم المراجع..."
            className="w-full pl-3 pr-9 py-2 bg-white border border-[#D8C7B5] rounded-xl text-xs text-[#2B180D] placeholder-[#9C8A7C] focus:outline-none focus:border-[#8A5832]"
          />
        </div>

        <div className="flex flex-wrap items-center gap-2 w-full md:w-auto">
          <select
            value={deptFilter}
            onChange={e => setDeptFilter(e.target.value as DepartmentId | 'all')}
            className="py-2 px-3 bg-white border border-[#D8C7B5] rounded-xl text-xs text-[#2B180D]"
          >
            <option value="all">جميع الأقسام</option>
            {departments.map(d => (
              <option key={d.id} value={d.id}>
                {d.name}
              </option>
            ))}
          </select>

          <select
            value={readinessFilter}
            onChange={e => setReadinessFilter(e.target.value as typeof readinessFilter)}
            className="py-2 px-3 bg-white border border-[#D8C7B5] rounded-xl text-xs text-[#2B180D]"
          >
            <option value="all">جميع حالات الجاهزية</option>
            <option value="جاهز ومعتمد">جاهز ومعتمد</option>
            <option value="جاهز بملاحظات">جاهز بملاحظات</option>
            <option value="يتطلب تحسين وتعديل">يتطلب تحسين وتعديل</option>
            <option value="غير مقبول">غير مقبول</option>
          </select>
        </div>
      </div>

      {/* Acceptance Criteria Recharts Analytics + Records */}
      <div ref={overviewPdfRef} className="space-y-5">
        <AcceptanceSummaryRecharts
          reviews={filteredReviews}
          disableAnimation={isExportingPdf}
        />

        {/* Evaluated Tools & Readiness Records Table */}
        <div className="bg-white border border-[#DDD0C0] rounded-3xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-right border-collapse">
            <thead>
              <tr className="border-b border-[#E6DACD] bg-[#FAF7F2] text-[11px] font-bold text-[#6D5545]">
                <th className="py-3 px-4">أداة التقويم والتصنيف</th>
                <th className="py-3 px-3">القسم / المقرر</th>
                <th className="py-3 px-3">المراجع وتاريخ التحكيم</th>
                <th className="py-3 px-3 text-center">المعايير المستوفاة</th>
                <th className="py-3 px-3 text-center">الفاعلية</th>
                <th className="py-3 px-3 text-center">حالة الجاهزية</th>
                <th className="py-3 px-4 text-center">الإجراءات</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#EFE6DC] text-xs">
              {filteredReviews.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-12 px-6 text-center text-[#7A6354]">
                    لا توجد مراجعات مطابقة للمرشحات المختارة.
                  </td>
                </tr>
              ) : (
                filteredReviews.map(rev => {
                  const deptLabel =
                    rev.departmentId === 'all'
                      ? 'كافة الأقسام'
                      : departments.find(d => d.id === rev.departmentId)?.name || rev.departmentId;
                  const metCount = rev.checklist.filter(c => c.met).length;

                  return (
                    <tr key={rev.id} className="hover:bg-[#FAF7F2]/70 transition-colors">
                      <td className="py-3 px-4 max-w-xs">
                        <div className="font-bold text-[#2B180D]">{rev.toolName}</div>
                        <div className="text-[11px] text-[#7A6354] mt-0.5">
                          {rev.toolCategory} · مؤشر {rev.indicatorCode}
                        </div>
                      </td>
                      <td className="py-3 px-3">
                        <div className="font-semibold text-[#3E2718]">{deptLabel}</div>
                        {rev.courseCode && (
                          <div className="text-[11px] font-mono text-[#8A5832]">{rev.courseCode}</div>
                        )}
                      </td>
                      <td className="py-3 px-3">
                        <div className="font-semibold text-[#2B180D]">{rev.reviewerName}</div>
                        <div className="text-[11px] text-[#7A6354] tabular-nums">{rev.reviewDate}</div>
                      </td>
                      <td className="py-3 px-3 text-center font-bold tabular-nums">
                        {metCount} / {rev.checklist.length}
                      </td>
                      <td className="py-3 px-3 text-center">
                        <div className="font-black text-sm text-[#2B180D] tabular-nums">
                          {rev.effectivenessScore}%
                        </div>
                        <div className="w-20 h-1.5 bg-[#EFE6DC] rounded-full overflow-hidden mx-auto mt-1">
                          <div
                            className={`h-full ${
                              rev.effectivenessScore >= 85
                                ? 'bg-[#3A5A40]'
                                : rev.effectivenessScore >= 70
                                ? 'bg-[#8A5832]'
                                : 'bg-[#A24838]'
                            }`}
                            style={{ width: `${rev.effectivenessScore}%` }}
                          />
                        </div>
                      </td>
                      <td className="py-3 px-3 text-center whitespace-nowrap">
                        <span
                          className={`text-[11px] font-bold px-2.5 py-1 rounded-md border ${statusBadgeStyle(
                            rev.readinessStatus
                          )}`}
                        >
                          {rev.readinessStatus}
                        </span>
                      </td>
                      <td className="py-3 px-4 text-center whitespace-nowrap">
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => setViewingReview(rev)}
                            className="px-2.5 py-1.5 rounded-lg bg-[#3E2718] hover:bg-[#2B1B10] text-[#FAF7F2] font-bold text-[11px] inline-flex items-center gap-1 cursor-pointer whitespace-nowrap"
                          >
                            <Eye className="w-3.5 h-3.5 text-[#E2B77D]" />
                            <span>استعراض</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => openEditModal(rev)}
                            className="p-1.5 rounded-lg bg-[#FAF0E4] hover:bg-[#F2E0CE] text-[#8A5832] border border-[#E0CEBA] cursor-pointer"
                            title="تعديل المراجعة"
                          >
                            <Edit3 className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteId(rev.id)}
                            className="p-1.5 rounded-lg bg-[#FDF0EE] hover:bg-[#FADBD6] text-[#A24838] border border-[#F2C4BE] cursor-pointer"
                            title="حذف السجل"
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

      {/* Delete Confirmation */}
      {confirmDeleteId && (
        <div className="fixed inset-0 z-50 bg-[#2B180D]/70 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white border border-[#DDD0C0] rounded-3xl max-w-sm w-full p-6 space-y-4">
            <div className="flex items-center gap-2 text-[#A24838] font-black text-sm">
              <ShieldAlert className="w-5 h-5" />
              <span>تأكيد حذف سجل المراجعة</span>
            </div>
            <p className="text-xs text-[#4B3425]">
              هل تريد حذف تقييم الجاهزية والفاعلية لهذه الأداة من قاعدة البيانات؟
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
                  deleteCriteriaReview(confirmDeleteId);
                  if (viewingReview?.id === confirmDeleteId) setViewingReview(null);
                  setConfirmDeleteId(null);
                }}
                className="px-4 py-2 rounded-xl bg-[#A24838] text-white font-bold text-xs cursor-pointer"
              >
                حذف السجل
              </button>
            </div>
          </div>
        </div>
      )}

      {/* View & Print Criteria Review Modal */}
      {viewingReview && (
        <div className="fixed inset-0 z-50 bg-[#2B180D]/75 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto print:static print:bg-white print:p-0">
          <div className="bg-[#FAF7F2] border border-[#DDD0C0] rounded-3xl max-w-4xl w-full p-6 space-y-5 my-6 print:shadow-none print:border-0 print:bg-white print:my-0 print:p-0">
            <div className="flex items-center justify-between pb-3 border-b border-[#E6DACD] print:hidden">
              <div className="flex items-center gap-2">
                <ClipboardCheck className="w-5 h-5 text-[#3A5A40]" />
                <h4 className="font-black text-sm text-[#2B180D]">بطاقة فحص معايير وشروط القبول والجاهزية</h4>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => openEditModal(viewingReview)}
                  className="px-3 py-1.5 rounded-xl bg-[#FAF0E4] text-[#8A5832] border border-[#E0CEBA] font-bold text-xs flex items-center gap-1 cursor-pointer"
                >
                  <Edit3 className="w-3.5 h-3.5" />
                  <span>تعديل</span>
                </button>
                <button
                  type="button"
                  onClick={handleDownloadSingleAuditPdf}
                  disabled={isExportingPdf}
                  className="px-3.5 py-1.5 rounded-xl bg-[#EBF3EC] hover:bg-[#DCEBDD] border border-[#C5DEC9] text-[#2C4A32] font-bold text-xs flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                >
                  <FileDown className="w-3.5 h-3.5 text-[#3A5A40]" />
                  <span>{isExportingPdf ? 'جارٍ التصدير...' : 'تحميل التقرير PDF'}</span>
                </button>
                <button
                  type="button"
                  onClick={handlePrintAudit}
                  className="px-3.5 py-1.5 rounded-xl bg-[#3E2718] text-[#FAF7F2] font-bold text-xs flex items-center gap-1.5 cursor-pointer"
                >
                  <Printer className="w-3.5 h-3.5 text-[#E2B77D]" />
                  <span>طباعة تقرير الفحص</span>
                </button>
                <button
                  type="button"
                  onClick={() => setViewingReview(null)}
                  className="p-1.5 text-[#7A6354] hover:text-[#2B180D] cursor-pointer"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
            </div>

            <div
              ref={reviewSheetRef}
              className="print-course-report-sheet bg-white border border-[#DDD0C0] rounded-2xl p-6 space-y-5 text-xs"
            >
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b-2 border-[#3E2718]">
                <div>
                  <div className="text-[11px] font-bold text-[#8A5832]">
                    معهد أجا العالي للتدريب · استمارة مراجعة أدوات التقويم وفاعليتها ({ACADEMIC_TERM})
                  </div>
                  <h3 className="text-lg font-black text-[#2B180D] mt-0.5">{viewingReview.toolName}</h3>
                  <div className="text-[11px] text-[#6B5344] mt-1">
                    المراجع: {viewingReview.reviewerName} · التاريخ: <span className="tabular-nums">{viewingReview.reviewDate}</span> · مؤشر {viewingReview.indicatorCode}
                  </div>
                </div>
                <div className="text-left shrink-0">
                  <div className="text-2xl font-black text-[#3A5A40] tabular-nums">
                    {viewingReview.effectivenessScore}%
                  </div>
                  <div className="text-[11px] font-bold text-[#2B180D]">{viewingReview.readinessStatus}</div>
                </div>
              </div>

              <SingleAcceptanceReviewChart
                review={viewingReview}
                disableAnimation={isExportingPdf}
              />

              <table className="w-full text-right border-collapse border border-[#E6DACD]">
                <thead>
                  <tr className="bg-[#FAF7F2] text-[11px] text-[#6D5545] border-b border-[#E6DACD]">
                    <th className="py-2 px-3">المجال</th>
                    <th className="py-2 px-3">معيار القبول والتحقق</th>
                    <th className="py-2 px-3 text-center">الاستيفاء</th>
                    <th className="py-2 px-3 text-center">الدرجة (1-5)</th>
                    <th className="py-2 px-3">الملاحظات</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#EFE6DC]">
                  {viewingReview.checklist.map(item => (
                    <tr key={item.id}>
                      <td className="py-2.5 px-3 font-bold text-[#3E2718] whitespace-nowrap">{item.domain}</td>
                      <td className="py-2.5 px-3 text-[#2B180D]">{item.criterion}</td>
                      <td className="py-2.5 px-3 text-center font-bold whitespace-nowrap">
                        <span className={item.met ? 'text-[#3A5A40]' : 'text-[#A24838]'}>
                          {item.met ? 'مستوفٍ ✓' : 'غير مستوفٍ'}
                        </span>
                      </td>
                      <td className="py-2.5 px-3 text-center font-black tabular-nums">{item.score} / 5</td>
                      <td className="py-2.5 px-3 text-[#6B5344]">{item.notes || '—'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-4 pt-2">
                <div className="p-3 rounded-xl bg-[#FAF7F2] border border-[#EFE6DC]">
                  <div className="font-bold text-[#3A5A40] mb-1">نقاط القوة والفعالية</div>
                  <p className="text-[#2B180D] leading-relaxed">{viewingReview.strengths || 'لا توجد ملاحظات مسجلة.'}</p>
                </div>
                <div className="p-3 rounded-xl bg-[#FAF7F2] border border-[#EFE6DC]">
                  <div className="font-bold text-[#8A5832] mb-1">التعديلات والتحسينات المطلوبة</div>
                  <p className="text-[#2B180D] leading-relaxed">{viewingReview.requiredAdjustments || 'لا توجد تعديلات مطلوبة.'}</p>
                </div>
                <div className="p-3 rounded-xl bg-[#FAF7F2] border border-[#EFE6DC]">
                  <div className="font-bold text-[#2B180D] mb-1">قرار الجاهزية والاعتماد</div>
                  <p className="text-[#2B180D] leading-relaxed">{viewingReview.decisionNotes || viewingReview.readinessStatus}</p>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Create / Edit Criteria Audit Modal */}
      {isModalOpen && (
        <div className="fixed inset-0 z-50 bg-[#2B180D]/80 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto">
          <div className="bg-[#FAF7F2] border border-[#DDD0C0] rounded-3xl max-w-4xl w-full p-6 shadow-2xl space-y-5 my-6 max-h-[92vh] overflow-y-auto text-xs">
            <div className="flex items-center justify-between pb-3 border-b border-[#E6DACD]">
              <div className="flex items-center gap-2">
                <ShieldCheck className="w-5 h-5 text-[#3A5A40]" />
                <div>
                  <h4 className="font-black text-sm text-[#2B180D]">
                    {editingReviewId ? 'تعديل فحص معايير القبول والجاهزية' : 'فحص ومراجعة أداة تقويم جديدة'}
                  </h4>
                  <p className="text-[11px] text-[#7A6354]">
                    تقييم فاعلية الأداة وجاهزيتها للنشر وفق بنود الصدق والموثوقية والعدالة
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setIsModalOpen(false)}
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

            <form onSubmit={handleSaveReview} className="space-y-4">
              <div className="grid grid-cols-1 md:grid-cols-3 gap-3 bg-white p-4 rounded-2xl border border-[#E0D5C7]">
                <div className="md:col-span-3">
                  <label className="block font-bold text-[#4B3425] mb-1">ربط سريع باختبار مسجل في المنصة (اختياري)</label>
                  <select
                    value={examId}
                    onChange={e => handleLinkExam(e.target.value)}
                    className="w-full px-3 py-2 bg-[#FAF7F2] border border-[#D8C7B5] rounded-xl text-xs font-bold"
                  >
                    <option value="">-- أدخل أداة تقويم يدوياً أو اختر اختباراً لمراجعته --</option>
                    {exams.map(ex => (
                      <option key={ex.id} value={ex.id}>
                        {ex.title} ({ex.courseCode} · {ex.questions.length} سؤال)
                      </option>
                    ))}
                  </select>
                </div>

                <div className="md:col-span-2">
                  <label className="block font-bold text-[#4B3425] mb-1">اسم أداة التقويم / النموذج *</label>
                  <input
                    type="text"
                    required
                    value={toolName}
                    onChange={e => setToolName(e.target.value)}
                    placeholder="مثال: اختبار الفترة الأولى لمقرر ستاتيكا"
                    className="w-full px-3 py-2 bg-[#FAF7F2] border border-[#D8C7B5] rounded-xl text-xs font-bold"
                  />
                </div>

                <div>
                  <label className="block font-bold text-[#4B3425] mb-1">تصنيف الأداة</label>
                  <select
                    value={toolCategory}
                    onChange={e =>
                      setToolCategory(e.target.value as EvaluationCriteriaReview['toolCategory'])
                    }
                    className="w-full px-3 py-2 bg-[#FAF7F2] border border-[#D8C7B5] rounded-xl text-xs font-bold"
                  >
                    <option value="اختبار نظري">اختبار نظري</option>
                    <option value="اختبار عملي">اختبار عملي</option>
                    <option value="اختبار شامل">اختبار شامل</option>
                    <option value="نموذج تقييم أداء">نموذج تقييم أداء</option>
                    <option value="مصفوفة مواءمة">مصفوفة مواءمة</option>
                  </select>
                </div>

                <div>
                  <label className="block font-bold text-[#4B3425] mb-1">القسم</label>
                  <select
                    value={departmentId}
                    onChange={e => setDepartmentId(e.target.value as DepartmentId | 'all')}
                    className="w-full px-3 py-2 bg-[#FAF7F2] border border-[#D8C7B5] rounded-xl text-xs font-bold"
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
                  <label className="block font-bold text-[#4B3425] mb-1">رمز المقرر (اختياري)</label>
                  <select
                    value={courseCode}
                    onChange={e => setCourseCode(e.target.value)}
                    className="w-full px-3 py-2 bg-[#FAF7F2] border border-[#D8C7B5] rounded-xl text-xs"
                  >
                    <option value="">عام / بدون مقرر محدد</option>
                    {courses
                      .filter(c => departmentId === 'all' || c.departmentId === departmentId)
                      .map(c => (
                        <option key={c.code} value={c.code}>
                          {c.nameAr} ({c.code})
                        </option>
                      ))}
                  </select>
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="block font-bold text-[#4B3425] mb-1">تاريخ المراجعة</label>
                    <input
                      type="date"
                      required
                      value={reviewDate}
                      onChange={e => setReviewDate(e.target.value)}
                      className="w-full px-2.5 py-2 bg-[#FAF7F2] border border-[#D8C7B5] rounded-xl text-xs tabular-nums"
                    />
                  </div>
                  <div>
                    <label className="block font-bold text-[#4B3425] mb-1">المؤشر</label>
                    <input
                      type="text"
                      value={indicatorCode}
                      onChange={e => setIndicatorCode(e.target.value)}
                      className="w-full px-2.5 py-2 bg-[#FAF7F2] border border-[#D8C7B5] rounded-xl text-xs font-mono"
                    />
                  </div>
                </div>

                <div className="md:col-span-2">
                  <label className="block font-bold text-[#4B3425] mb-1">اسم المراجع / اللجنة *</label>
                  <input
                    type="text"
                    required
                    value={reviewerName}
                    onChange={e => setReviewerName(e.target.value)}
                    className="w-full px-3 py-2 bg-[#FAF7F2] border border-[#D8C7B5] rounded-xl text-xs font-bold"
                  />
                </div>

                <div>
                  <label className="block font-bold text-[#4B3425] mb-1">
                    نسبة الفاعلية المحسوبة: <strong className="text-[#3A5A40] tabular-nums">{currentComputedScore}%</strong>
                  </label>
                  <select
                    value={readinessStatus}
                    onChange={e =>
                      setReadinessStatus(
                        e.target.value as EvaluationCriteriaReview['readinessStatus']
                      )
                    }
                    className="w-full px-3 py-2 bg-[#FAF7F2] border border-[#D8C7B5] rounded-xl text-xs font-bold"
                  >
                    <option value="جاهز ومعتمد">جاهز ومعتمد</option>
                    <option value="جاهز بملاحظات">جاهز بملاحظات</option>
                    <option value="يتطلب تحسين وتعديل">يتطلب تحسين وتعديل</option>
                    <option value="غير مقبول">غير مقبول</option>
                  </select>
                </div>
              </div>

              {/* Checklist Scoring */}
              <div className="bg-white p-4 rounded-2xl border border-[#E0D5C7] space-y-3">
                <div className="flex items-center justify-between">
                  <span className="font-black text-[#2B180D]">قائمة فحص معايير القبول والتحكيم (6 بنود)</span>
                  <span className="text-[11px] font-bold text-[#3A5A40] tabular-nums">
                    درجة الفاعلية التلقائية: {currentComputedScore}%
                  </span>
                </div>

                <div className="space-y-2.5">
                  {checklist.map(item => (
                    <div
                      key={item.id}
                      className="p-3 rounded-xl bg-[#FAF7F2] border border-[#EFE6DC] space-y-2"
                    >
                      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                        <div>
                          <div className="font-bold text-[#8A5832] text-[11px]">{item.domain}</div>
                          <div className="font-bold text-[#2B180D]">{item.criterion}</div>
                        </div>
                        <div className="flex items-center gap-2 shrink-0">
                          <button
                            type="button"
                            onClick={() => handleChecklistItemUpdate(item.id, { met: !item.met })}
                            className={`px-2.5 py-1 rounded-lg font-bold text-[11px] cursor-pointer ${
                              item.met
                                ? 'bg-[#EBF3EC] text-[#3A5A40] border border-[#C5DEC9]'
                                : 'bg-[#FDF0EE] text-[#A24838] border border-[#F2C4BE]'
                            }`}
                          >
                            {item.met ? 'مستوفٍ ✓' : 'غير مستوفٍ'}
                          </button>

                          <div className="flex items-center gap-1 bg-white border border-[#D8C7B5] rounded-lg p-0.5">
                            {[1, 2, 3, 4, 5].map(val => (
                              <button
                                key={val}
                                type="button"
                                onClick={() => handleChecklistItemUpdate(item.id, { score: val })}
                                className={`w-6 h-6 rounded text-[11px] font-bold cursor-pointer tabular-nums ${
                                  item.score === val
                                    ? 'bg-[#3E2718] text-white'
                                    : 'text-[#6B5344] hover:bg-[#FAF7F2]'
                                }`}
                              >
                                {val}
                              </button>
                            ))}
                          </div>
                        </div>
                      </div>

                      <input
                        type="text"
                        value={item.notes || ''}
                        onChange={e =>
                          handleChecklistItemUpdate(item.id, { notes: e.target.value })
                        }
                        placeholder="ملاحظة فنية حول تحقق المعيار (اختياري)..."
                        className="w-full px-2.5 py-1.5 bg-white border border-[#E0D5C7] rounded-lg text-[11px]"
                      />
                    </div>
                  ))}
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-3 bg-white p-4 rounded-2xl border border-[#E0D5C7]">
                <div>
                  <label className="block font-bold text-[#3A5A40] mb-1">نقاط القوة</label>
                  <textarea
                    rows={2}
                    value={strengths}
                    onChange={e => setStrengths(e.target.value)}
                    className="w-full px-3 py-2 bg-[#FAF7F2] border border-[#D8C7B5] rounded-xl text-xs"
                  />
                </div>
                <div>
                  <label className="block font-bold text-[#8A5832] mb-1">التعديلات المطلوبة</label>
                  <textarea
                    rows={2}
                    value={requiredAdjustments}
                    onChange={e => setRequiredAdjustments(e.target.value)}
                    className="w-full px-3 py-2 bg-[#FAF7F2] border border-[#D8C7B5] rounded-xl text-xs"
                  />
                </div>
                <div>
                  <label className="block font-bold text-[#2B180D] mb-1">قرار وتوصية الاعتماد</label>
                  <textarea
                    rows={2}
                    value={decisionNotes}
                    onChange={e => setDecisionNotes(e.target.value)}
                    className="w-full px-3 py-2 bg-[#FAF7F2] border border-[#D8C7B5] rounded-xl text-xs"
                  />
                </div>
              </div>

              <div className="flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setIsModalOpen(false)}
                  className="px-4 py-2.5 rounded-xl bg-[#E2D5C7] text-[#4A3222] font-bold text-xs cursor-pointer"
                >
                  إلغاء
                </button>
                <button
                  type="submit"
                  className="px-5 py-2.5 rounded-xl bg-[#3E2718] hover:bg-[#2B180D] text-[#FAF7F2] font-bold text-xs flex items-center gap-2 cursor-pointer"
                >
                  <Save className="w-4 h-4 text-[#E2B77D]" />
                  <span>{editingReviewId ? 'حفظ التعديلات' : 'حفظ مراجعة الجاهزية'}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
