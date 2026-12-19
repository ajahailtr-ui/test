import React, { useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  CheckCircle2,
  Clock,
  Cpu,
  Edit3,
  FileCheck2,
  FileDown,
  GitBranch,
  GripVertical,
  Image as ImageIcon,
  RotateCcw,
  Save,
  Search,
  Send,
  XCircle
} from 'lucide-react';
import { useApp } from '../../../context/AppContext';
import { buildDefaultWorkflowSteps } from '../../../data/evaluationSeedData';
import {
  DepartmentId,
  EvaluationWorkflowRecord,
  Exam,
  QuestionReviewNote,
  WorkflowStepState
} from '../../../types';
import { formatExamLevelsFull } from '../../../utils/examAccess';
import { downloadElementAsPdf } from '../../../utils/pdfExport';
import { MathText } from '../../common/MathText';
import { WorkflowSummaryRecharts } from './EvaluationModelCharts';

interface EvaluationWorkflowTabProps {
  onOpenDepartment: (deptId: DepartmentId) => void;
}

type ProgressBoardColumnKey = 'in_review' | 'published' | 'needs_revision';

interface ProgressBoardColumnDef {
  key: ProgressBoardColumnKey;
  title: string;
  subtitle: string;
  targetStatus: WorkflowStepState['status'];
  headerBg: string;
  headerBorder: string;
  titleColor: string;
  dropRing: string;
  cardAccent: string;
}

const PROGRESS_BOARD_COLUMNS: ProgressBoardColumnDef[] = [
  {
    key: 'in_review',
    title: 'قيد المراجعة',
    subtitle: 'خطوات يجري فحصها ومراجعتها من فريق التقويم',
    targetStatus: 'in_progress',
    headerBg: 'bg-[#FAF0E4]',
    headerBorder: 'border-[#E0CEBA]',
    titleColor: 'text-[#8A5832]',
    dropRing: 'ring-2 ring-[#8A5832] bg-[#FAF0E4]/50',
    cardAccent: 'border-[#E0CEBA] bg-white hover:border-[#8A5832]'
  },
  {
    key: 'published',
    title: 'تم النشر',
    subtitle: 'خطوات مكتملة ومعتمدة ومتاحة للنشر',
    targetStatus: 'completed',
    headerBg: 'bg-[#EBF3EC]',
    headerBorder: 'border-[#C5DEC9]',
    titleColor: 'text-[#3A5A40]',
    dropRing: 'ring-2 ring-[#3A5A40] bg-[#EBF3EC]/50',
    cardAccent: 'border-[#C5DEC9] bg-white hover:border-[#3A5A40]'
  },
  {
    key: 'needs_revision',
    title: 'تحتاج تعديل',
    subtitle: 'خطوات مرجعة للمدرب أو اللجنة لاستيفاء ملاحظات',
    targetStatus: 'needs_revision',
    headerBg: 'bg-[#FDF0EE]',
    headerBorder: 'border-[#F2C4BE]',
    titleColor: 'text-[#A24838]',
    dropRing: 'ring-2 ring-[#A24838] bg-[#FDF0EE]/50',
    cardAccent: 'border-[#F2C4BE] bg-white hover:border-[#A24838]'
  }
];

const GENERAL_WORKFLOW_ID = 'general-evaluation-pipeline';

const mapStepStatusToBoardColumn = (
  status: WorkflowStepState['status']
): ProgressBoardColumnKey => {
  if (status === 'completed') return 'published';
  if (status === 'needs_revision') return 'needs_revision';
  return 'in_review';
};

export const EvaluationWorkflowTab: React.FC<EvaluationWorkflowTabProps> = ({
  onOpenDepartment
}) => {
  const {
    exams,
    departments,
    evaluationWorkflows,
    currentUser,
    saveEvaluationWorkflow,
    updateExam
  } = useApp();

  const [searchQuery, setSearchQuery] = useState('');
  const [deptFilter, setDeptFilter] = useState<DepartmentId | 'all'>('all');
  const [decisionFilter, setDecisionFilter] = useState<
    'all' | 'pending_review' | 'approved_published' | 'returned_for_revision'
  >('all');
  const [selectedExamId, setSelectedExamId] = useState<string>('');
  const [revisionCommentsDraft, setRevisionCommentsDraft] = useState<string | null>(null);
  const [stepNoteDraft, setStepNoteDraft] = useState('');
  const [activeNoteStep, setActiveNoteStep] = useState<number | null>(null);
  const [feedbackBanner, setFeedbackBanner] = useState('');

  // Drag & Drop State
  const [draggedStepNumber, setDraggedStepNumber] = useState<number | null>(null);
  const [dragOverColumn, setDragOverColumn] = useState<ProgressBoardColumnKey | null>(null);
  const [isExportingPdf, setIsExportingPdf] = useState(false);
  const workflowReportRef = useRef<HTMLDivElement>(null);

  const handleDownloadWorkflowPdf = async () => {
    if (!workflowReportRef.current || isExportingPdf) return;
    setIsExportingPdf(true);
    try {
      await new Promise(resolve => setTimeout(resolve, 140));
      const res = await downloadElementAsPdf({
        element: workflowReportRef.current,
        fileName: `تقرير_مسار_التقويم_${activeWorkflow.courseCode || 'EVAL'}`
      });
      if (res.ok) {
        setFeedbackBanner(`تم تحميل تقرير مسار التقويم بصيغة PDF (${res.pages ?? 1} صفحة).`);
        setTimeout(() => setFeedbackBanner(''), 4000);
      }
    } finally {
      setIsExportingPdf(false);
    }
  };

  const getWorkflowForExam = (exam: Exam): EvaluationWorkflowRecord => {
    const existing = evaluationWorkflows.find(w => w.examId === exam.id || w.id === exam.id);
    if (existing) return existing;

    const isPublished = exam.status === 'published';
    return {
      id: exam.id,
      examId: exam.id,
      examTitle: exam.title,
      departmentId: exam.departmentId,
      courseCode: exam.courseCode,
      currentStep: isPublished ? 5 : 2,
      steps: buildDefaultWorkflowSteps(exam.title, isPublished),
      questionReviews: {},
      finalDecision: isPublished ? 'approved_published' : 'pending_review',
      updatedAt: new Date().toISOString().slice(0, 10)
    };
  };

  const getGeneralPipelineWorkflow = (): EvaluationWorkflowRecord => {
    const existing = evaluationWorkflows.find(
      w => w.id === GENERAL_WORKFLOW_ID || w.examId === GENERAL_WORKFLOW_ID
    );
    if (existing) return existing;

    return {
      id: GENERAL_WORKFLOW_ID,
      examId: GENERAL_WORKFLOW_ID,
      examTitle: 'المسار التنفيذي العام لعمليات التقويم بالمعهد',
      departmentId: 'civil',
      courseCode: 'GENERAL-EVAL',
      currentStep: 2,
      steps: buildDefaultWorkflowSteps('المسار العام للتقويم والاختبارات', false),
      questionReviews: {},
      finalDecision: 'pending_review',
      updatedAt: new Date().toISOString().slice(0, 10)
    };
  };

  const filteredExams = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return exams.filter(exam => {
      const wf = getWorkflowForExam(exam);
      const matchesDept = deptFilter === 'all' || exam.departmentId === deptFilter;
      const matchesDecision =
        decisionFilter === 'all' || wf.finalDecision === decisionFilter;
      const matchesQuery =
        !q ||
        exam.title.toLowerCase().includes(q) ||
        exam.courseCode.toLowerCase().includes(q) ||
        exam.courseName.toLowerCase().includes(q);
      return matchesDept && matchesDecision && matchesQuery;
    });
  }, [exams, evaluationWorkflows, searchQuery, deptFilter, decisionFilter]);

  const activeExam: Exam | null =
    exams.length === 0
      ? null
      : filteredExams.find(e => e.id === selectedExamId) ||
        exams.find(e => e.id === selectedExamId) ||
        filteredExams[0] ||
        null;

  const activeWorkflow: EvaluationWorkflowRecord = activeExam
    ? getWorkflowForExam(activeExam)
    : getGeneralPipelineWorkflow();

  const publishedWorkflowsCount = exams.filter(
    e => getWorkflowForExam(e).finalDecision === 'approved_published'
  ).length;
  const revisionCount = exams.filter(
    e => getWorkflowForExam(e).finalDecision === 'returned_for_revision'
  ).length;
  const pendingCount = exams.filter(
    e => getWorkflowForExam(e).finalDecision === 'pending_review'
  ).length;

  const stepsInReviewCount = activeWorkflow.steps.filter(
    s => mapStepStatusToBoardColumn(s.status) === 'in_review'
  ).length;
  const stepsPublishedCount = activeWorkflow.steps.filter(
    s => mapStepStatusToBoardColumn(s.status) === 'published'
  ).length;
  const stepsRevisionCount = activeWorkflow.steps.filter(
    s => mapStepStatusToBoardColumn(s.status) === 'needs_revision'
  ).length;
  const completionPct =
    activeWorkflow.steps.length > 0
      ? Math.round((stepsPublishedCount / activeWorkflow.steps.length) * 100)
      : 0;

  const persistWorkflowUpdate = (nextWf: EvaluationWorkflowRecord, banner?: string) => {
    saveEvaluationWorkflow({
      ...nextWf,
      updatedAt: new Date().toISOString().slice(0, 10)
    });
    if (banner) {
      setFeedbackBanner(banner);
      setTimeout(() => setFeedbackBanner(''), 4000);
    }
  };

  const deriveFinalDecisionFromSteps = (
    steps: WorkflowStepState[]
  ): EvaluationWorkflowRecord['finalDecision'] => {
    const step5 = steps.find(s => s.stepNumber === 5);
    const allCompleted = steps.every(s => s.status === 'completed');
    const hasRevision = steps.some(s => s.status === 'needs_revision');

    if (allCompleted || step5?.status === 'completed') {
      return 'approved_published';
    }
    if (hasRevision) {
      return 'returned_for_revision';
    }
    return 'pending_review';
  };

  const handleMoveStepToColumn = (
    stepNumber: number,
    targetColumn: ProgressBoardColumnKey
  ) => {
    const colDef = PROGRESS_BOARD_COLUMNS.find(c => c.key === targetColumn);
    if (!colDef) return;

    const targetStep = activeWorkflow.steps.find(s => s.stepNumber === stepNumber);
    if (!targetStep) return;

    const today = new Date().toISOString().slice(0, 10);
    const nextStatus = colDef.targetStatus;

    const nextSteps: WorkflowStepState[] = activeWorkflow.steps.map(s => {
      if (s.stepNumber !== stepNumber) return s;
      return {
        ...s,
        status: nextStatus,
        ...(nextStatus === 'completed'
          ? {
              completedBy: currentUser.name,
              completedAt: today
            }
          : {})
      };
    });

    const firstIncomplete =
      nextSteps.find(s => s.status !== 'completed')?.stepNumber ?? 5;
    const nextDecision = deriveFinalDecisionFromSteps(nextSteps);

    if (activeExam && nextDecision === 'approved_published' && activeExam.status !== 'published') {
      updateExam(activeExam.id, { status: 'published' });
    }

    persistWorkflowUpdate(
      {
        ...activeWorkflow,
        currentStep: firstIncomplete,
        steps: nextSteps,
        finalDecision: nextDecision,
        ...(nextDecision !== 'pending_review'
          ? { decisionBy: currentUser.name, decisionAt: today }
          : {})
      },
      `تم نقل "${targetStep.title}" إلى حالة "${colDef.title}" وحفظ التحديث في Firebase.`
    );
  };

  const handleDragStart = (e: React.DragEvent<HTMLDivElement>, stepNumber: number) => {
    setDraggedStepNumber(stepNumber);
    e.dataTransfer.effectAllowed = 'move';
    e.dataTransfer.setData('text/plain', String(stepNumber));
  };

  const handleDragEnd = () => {
    setDraggedStepNumber(null);
    setDragOverColumn(null);
  };

  const handleColumnDragOver = (
    e: React.DragEvent<HTMLDivElement>,
    colKey: ProgressBoardColumnKey
  ) => {
    e.preventDefault();
    e.dataTransfer.dropEffect = 'move';
    if (dragOverColumn !== colKey) {
      setDragOverColumn(colKey);
    }
  };

  const handleColumnDrop = (
    e: React.DragEvent<HTMLDivElement>,
    colKey: ProgressBoardColumnKey
  ) => {
    e.preventDefault();
    const rawStep = e.dataTransfer.getData('text/plain');
    const stepNum = draggedStepNumber ?? (rawStep ? Number(rawStep) : null);
    setDraggedStepNumber(null);
    setDragOverColumn(null);

    if (!stepNum || Number.isNaN(stepNum)) return;
    handleMoveStepToColumn(stepNum, colKey);
  };

  const handleSaveStepNote = (stepNumber: number) => {
    const nextSteps = activeWorkflow.steps.map(s =>
      s.stepNumber === stepNumber ? { ...s, notes: stepNoteDraft.trim() } : s
    );
    persistWorkflowUpdate(
      {
        ...activeWorkflow,
        steps: nextSteps
      },
      'تم حفظ ملاحظات الخطوة التنفيذية في Firebase.'
    );
    setActiveNoteStep(null);
    setStepNoteDraft('');
  };

  const handleResetDefaultBoard = () => {
    const defaultSteps = buildDefaultWorkflowSteps(activeWorkflow.examTitle, false);
    persistWorkflowUpdate(
      {
        ...activeWorkflow,
        currentStep: 2,
        steps: defaultSteps,
        finalDecision: 'pending_review'
      },
      'تمت إعادة خطوات المراجعة التوثيقية دون المساس بنشر الاختبار المتاح للمتدربين.'
    );
  };

  const handleQuestionReviewChange = (
    questionId: string,
    patch: Partial<QuestionReviewNote>
  ) => {
    const existing = activeWorkflow.questionReviews[questionId] || {
      questionId,
      status: 'pending'
    };
    const nextMap: Record<string, QuestionReviewNote> = {
      ...activeWorkflow.questionReviews,
      [questionId]: {
        ...existing,
        ...patch,
        reviewerName: currentUser.name
      }
    };
    persistWorkflowUpdate({
      ...activeWorkflow,
      questionReviews: nextMap
    });
  };

  const handleApproveAllQuestions = () => {
    if (!activeExam) return;
    const nextMap: Record<string, QuestionReviewNote> = { ...activeWorkflow.questionReviews };
    activeExam.questions.forEach(q => {
      nextMap[q.id] = {
        questionId: q.id,
        status: 'approved',
        note: nextMap[q.id]?.note || 'تمت المراجعة والاعتماد',
        reviewerName: currentUser.name
      };
    });
    const nextSteps = activeWorkflow.steps.map(s =>
      s.stepNumber <= 4
        ? {
            ...s,
            status: 'completed' as const,
            completedBy: currentUser.name,
            completedAt: new Date().toISOString().slice(0, 10)
          }
        : s
    );
    persistWorkflowUpdate(
      {
        ...activeWorkflow,
        currentStep: 5,
        steps: nextSteps,
        questionReviews: nextMap
      },
      `تم اعتماد جميع أسئلة الاختبار (${activeExam.questions.length} سؤال) ونقل خطوات المراجعة إلى "تم النشر" في Firebase.`
    );
  };

  const handleFinalPublishDecision = () => {
    const today = new Date().toISOString().slice(0, 10);
    const completedSteps = activeWorkflow.steps.map(s => ({
      ...s,
      status: 'completed' as const,
      completedBy: s.completedBy || currentUser.name,
      completedAt: s.completedAt || today
    }));

    if (activeExam) {
      updateExam(activeExam.id, { status: 'published' });
    }
    persistWorkflowUpdate(
      {
        ...activeWorkflow,
        currentStep: 5,
        steps: completedSteps,
        finalDecision: 'approved_published',
        decisionBy: currentUser.name,
        decisionAt: today,
        revisionComments: (revisionCommentsDraft ?? activeWorkflow.revisionComments ?? '').trim()
      },
      `تم اعتماد "${activeWorkflow.examTitle}" وإتاحته للنشر وحفظ الحالة في Firebase.`
    );
  };

  const handleReturnForRevision = () => {
    const today = new Date().toISOString().slice(0, 10);
    const commentText =
      (revisionCommentsDraft ?? activeWorkflow.revisionComments ?? '').trim() ||
      'يرجى مراجعة الأسئلة المحددة وإعادة التعديل قبل الاعتماد النهائي للنشر.';

    const updatedSteps = activeWorkflow.steps.map(s =>
      s.stepNumber === 3 || s.stepNumber === 5
        ? {
            ...s,
            status: 'needs_revision' as const,
            notes: commentText
          }
        : s
    );

    persistWorkflowUpdate(
      {
        ...activeWorkflow,
        currentStep: 3,
        steps: updatedSteps,
        finalDecision: 'returned_for_revision',
        decisionBy: currentUser.name,
        decisionAt: today,
        revisionComments: commentText
      },
      `تم توثيق ملاحظات التعديل على "${activeWorkflow.examTitle}" وحفظها في Firebase.`
    );
  };

  const decisionBadge = (decision: EvaluationWorkflowRecord['finalDecision']) => {
    switch (decision) {
      case 'approved_published':
        return {
          label: 'تم النشر',
          cls: 'bg-[#EBF3EC] text-[#3A5A40] border-[#C5DEC9]'
        };
      case 'returned_for_revision':
        return {
          label: 'تحتاج تعديل',
          cls: 'bg-[#FDF0EE] text-[#A24838] border-[#F2C4BE]'
        };
      default:
        return {
          label: 'قيد المراجعة',
          cls: 'bg-[#FAF0E4] text-[#8A5832] border-[#E0CEBA]'
        };
    }
  };

  return (
    <div className="space-y-6" dir="rtl">
      {/* Header Strip */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 bg-white border border-[#DDD0C0] rounded-3xl p-5">
        <div className="space-y-1">
          <div className="flex items-center gap-2 text-xs font-bold text-[#8A5832]">
            <GitBranch className="w-4 h-4 shrink-0" />
            <span>لوحة التقدم التفاعلية (Progress Board)</span>
            <span aria-hidden="true">·</span>
            <span className="text-[#6B5344]">سحب وإفلات الخطوات التنفيذية وحفظها في Firebase</span>
          </div>
          <h3 className="text-lg font-black text-[#2B180D]">
            تسلسل عمليات التقويم — متابعة الخطوات التنفيذية ومراجعة الأسئلة
          </h3>
          <p className="text-xs text-[#6B5344]">
            اسحب بطاقة أي خطوة تنفيذية وأفلتها بين الأعمدة (قيد المراجعة، تم النشر، تحتاج تعديل) أو استخدم أزرار النقل السريع، ويتم الحفظ فوراً في قاعدة البيانات.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3 shrink-0">
          <div className="flex flex-wrap items-center gap-4 px-4 py-2.5 rounded-2xl bg-[#FAF7F2] border border-[#E0D5C7] text-xs tabular-nums">
            <div>
              <span className="text-[#7A6354] ml-1">قيد المراجعة:</span>
              <strong className="font-black text-[#8A5832]">
                {exams.length > 0 ? pendingCount : stepsInReviewCount}
              </strong>
            </div>
            <span className="text-[#D8C7B5]">·</span>
            <div>
              <span className="text-[#7A6354] ml-1">تم النشر:</span>
              <strong className="font-black text-[#3A5A40]">
                {exams.length > 0 ? publishedWorkflowsCount : stepsPublishedCount}
              </strong>
            </div>
            <span className="text-[#D8C7B5]">·</span>
            <div>
              <span className="text-[#7A6354] ml-1">تحتاج تعديل:</span>
              <strong className="font-black text-[#A24838]">
                {exams.length > 0 ? revisionCount : stepsRevisionCount}
              </strong>
            </div>
          </div>

          <button
            type="button"
            onClick={handleDownloadWorkflowPdf}
            disabled={isExportingPdf}
            className="px-3.5 py-2.5 rounded-xl bg-[#EBF3EC] hover:bg-[#DCEBDD] border border-[#C5DEC9] text-[#2C4A32] font-bold text-xs inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap disabled:opacity-50"
          >
            <FileDown className="w-4 h-4 text-[#3A5A40]" />
            <span>{isExportingPdf ? 'جارٍ التصدير...' : 'تصدير PDF'}</span>
          </button>
        </div>
      </div>

      <div className="p-3.5 rounded-2xl bg-[#EBF3EC] border border-[#C5DEC9] text-[#2C4A32] text-xs font-bold flex items-center gap-2.5">
        <CheckCircle2 className="w-4 h-4 shrink-0 text-[#3A5A40]" />
        <span>
          سياسة النشر المباشر مفعّلة: بمجرد إضافة المدرب للاختبار واعتماده يتم نشره وإظهاره فوراً للمتدربين في المستويات المحددة دون الحاجة للرجوع إلى اللجان الفرعية للتقويم، وتُستخدم هذه اللوحة للتوثيق والمتابعة الجودة.
        </span>
      </div>

      {feedbackBanner && (
        <div className="p-3.5 rounded-2xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-bold flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-600" />
          <span>{feedbackBanner}</span>
        </div>
      )}

      {/* Printable Workflow Analytics & Board Wrapper */}
      <div ref={workflowReportRef} className="space-y-5">
        <WorkflowSummaryRecharts
          activeWorkflow={activeWorkflow}
          activeExam={activeExam}
          disableAnimation={isExportingPdf}
        />

      {/* Exam Queue Selector Strip (when exams exist) */}
      {exams.length > 0 && (
        <div className="bg-white border border-[#DDD0C0] rounded-3xl p-4 space-y-3">
          <div className="flex flex-col md:flex-row items-center gap-3">
            <div className="relative flex-1 w-full">
              <Search className="w-4 h-4 text-[#8A7363] absolute right-3 top-2.5" />
              <input
                type="text"
                value={searchQuery}
                onChange={e => setSearchQuery(e.target.value)}
                placeholder="ابحث باسم الاختبار أو رمز المقرر..."
                className="w-full pl-3 pr-9 py-2 bg-[#FAF7F2] border border-[#D8C7B5] rounded-xl text-xs text-[#2B180D]"
              />
            </div>

            <div className="flex flex-wrap items-center gap-2 w-full md:w-auto">
              <select
                value={deptFilter}
                onChange={e => setDeptFilter(e.target.value as DepartmentId | 'all')}
                className="py-2 px-3 bg-[#FAF7F2] border border-[#D8C7B5] rounded-xl text-xs text-[#2B180D]"
              >
                <option value="all">جميع الأقسام</option>
                {departments.map(d => (
                  <option key={d.id} value={d.id}>
                    {d.name}
                  </option>
                ))}
              </select>

              <select
                value={decisionFilter}
                onChange={e => setDecisionFilter(e.target.value as typeof decisionFilter)}
                className="py-2 px-3 bg-[#FAF7F2] border border-[#D8C7B5] rounded-xl text-xs text-[#2B180D]"
              >
                <option value="all">جميع حالات الاعتماد</option>
                <option value="pending_review">قيد المراجعة</option>
                <option value="approved_published">تم النشر</option>
                <option value="returned_for_revision">تحتاج تعديل</option>
              </select>
            </div>
          </div>

          {filteredExams.length === 0 ? (
            <div className="py-4 text-center text-xs text-[#7A6354]">
              لا توجد اختبارات تطابق معايير التصفية الحالية.
            </div>
          ) : (
            <div className="flex items-stretch gap-2.5 overflow-x-auto pb-1">
              {filteredExams.map(exam => {
                const wf = getWorkflowForExam(exam);
                const badge = decisionBadge(wf.finalDecision);
                const isSelected = activeExam?.id === exam.id;
                const doneCount = wf.steps.filter(s => s.status === 'completed').length;

                return (
                  <button
                    key={exam.id}
                    type="button"
                    onClick={() => {
                      setSelectedExamId(exam.id);
                      setRevisionCommentsDraft(null);
                    }}
                    className={`min-w-[235px] max-w-[270px] text-right p-3 rounded-2xl border transition-all cursor-pointer shrink-0 flex flex-col justify-between gap-1.5 ${
                      isSelected
                        ? 'bg-[#3E2718] text-[#FAF7F2] border-[#3E2718] shadow-xs'
                        : 'bg-[#FAF7F2] border-[#E0D5C7] hover:border-[#8A5832] text-[#2B180D]'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span
                        className={`text-[10px] font-mono font-bold ${
                          isSelected ? 'text-[#E2B77D]' : 'text-[#8A5832]'
                        }`}
                      >
                        {exam.courseCode}
                      </span>
                      <span
                        className={`text-[10px] font-bold px-2 py-0.5 rounded border ${
                          isSelected
                            ? 'bg-white/15 text-white border-white/25'
                            : badge.cls
                        }`}
                      >
                        {badge.label}
                      </span>
                    </div>
                    <div className="font-black text-xs leading-snug line-clamp-1">{exam.title}</div>
                    <div
                      className={`text-[10px] tabular-nums flex items-center justify-between ${
                        isSelected ? 'text-[#E5D5C3]' : 'text-[#7A6354]'
                      }`}
                    >
                      <span>{exam.questions.length} سؤال</span>
                      <span>
                        منجز {doneCount}/{wf.steps.length}
                      </span>
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* Active Workflow Progress Board Container */}
      <div className="bg-white border border-[#DDD0C0] rounded-3xl p-5 space-y-5">
        {/* Active Record Context Bar & Overall Progress Bar */}
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 pb-4 border-b border-[#EFE6DC]">
          <div className="space-y-1">
            {activeExam ? (
              <>
                <div className="text-[11px] font-bold text-[#8A5832]">
                  {departments.find(d => d.id === activeExam.departmentId)?.name} ·{' '}
                  {formatExamLevelsFull(activeExam)} ·{' '}
                  <span className="font-mono">{activeExam.courseCode}</span>
                </div>
                <h4 className="text-base font-black text-[#2B180D]">{activeExam.title}</h4>
                <div className="text-[11px] text-[#6B5344] tabular-nums">
                  {activeExam.questions.length} سؤال · الدرجة الكلية {activeExam.totalScore} · المدة{' '}
                  {activeExam.durationMinutes} دقيقة
                </div>
              </>
            ) : (
              <>
                <div className="text-[11px] font-bold text-[#8A5832]">
                  مسار التقويم العام للمعهد · محفوظ تلقائياً في Firebase
                </div>
                <h4 className="text-base font-black text-[#2B180D]">
                  {activeWorkflow.examTitle}
                </h4>
                <p className="text-[11px] text-[#6B5344]">
                  يمكنك سحب وإفلات الخطوات الخمس الآن وتحديث حالاتها وملاحظاتها، وعند إضافة أي اختبار في الأقسام سيظهر مساره المستقل هنا.
                </p>
              </>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            <div className="px-3.5 py-2 rounded-xl bg-[#FAF7F2] border border-[#E0D5C7] min-w-[170px]">
              <div className="flex items-center justify-between text-[11px] font-bold text-[#4B3425] mb-1 tabular-nums">
                <span>نسبة الإنجاز</span>
                <span className="text-[#3A5A40] font-black">{completionPct}%</span>
              </div>
              <div className="w-full h-2 rounded-full bg-[#E6DACD] overflow-hidden">
                <div
                  className="h-full bg-[#3A5A40] transition-all duration-200"
                  style={{ width: `${completionPct}%` }}
                />
              </div>
            </div>

            {activeExam && (
              <button
                type="button"
                onClick={() => onOpenDepartment(activeExam.departmentId)}
                className="px-3 py-2 rounded-xl bg-[#FAF7F2] border border-[#D8C7B5] hover:border-[#8A5832] text-[#3E2718] font-bold text-xs inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
              >
                <Edit3 className="w-3.5 h-3.5 text-[#8A5832]" />
                <span>فتح الاختبار في القسم</span>
              </button>
            )}

            <button
              type="button"
              onClick={handleResetDefaultBoard}
              className="px-3 py-2 rounded-xl bg-white border border-[#D8C7B5] hover:border-[#8A5832] text-[#4B3425] font-bold text-xs inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
            >
              <RotateCcw className="w-3.5 h-3.5 text-[#8A5832]" />
              <span>إعادة التهيئة</span>
            </button>
          </div>
        </div>

        {/* Interactive 3-Column Drag-and-Drop Progress Board */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 items-stretch">
          {PROGRESS_BOARD_COLUMNS.map(col => {
            const columnSteps = activeWorkflow.steps.filter(
              s => mapStepStatusToBoardColumn(s.status) === col.key
            );
            const isDropTarget = dragOverColumn === col.key;

            return (
              <div
                key={col.key}
                onDragOver={e => handleColumnDragOver(e, col.key)}
                onDragLeave={() => {
                  if (dragOverColumn === col.key) setDragOverColumn(null);
                }}
                onDrop={e => handleColumnDrop(e, col.key)}
                className={`rounded-2xl border border-[#DDD0C0] bg-[#FAF7F2] p-3.5 flex flex-col gap-3 min-h-[340px] transition-all ${
                  isDropTarget ? col.dropRing : ''
                }`}
              >
                {/* Column Header */}
                <div
                  className={`p-3 rounded-xl border ${col.headerBg} ${col.headerBorder} flex items-center justify-between gap-2`}
                >
                  <div>
                    <div className={`font-black text-sm flex items-center gap-1.5 ${col.titleColor}`}>
                      {col.key === 'in_review' && <Clock className="w-4 h-4 shrink-0" />}
                      {col.key === 'published' && <CheckCircle2 className="w-4 h-4 shrink-0" />}
                      {col.key === 'needs_revision' && (
                        <AlertTriangle className="w-4 h-4 shrink-0" />
                      )}
                      <span>{col.title}</span>
                    </div>
                    <p className="text-[11px] text-[#6B5344] mt-0.5">{col.subtitle}</p>
                  </div>

                  <span className="px-2.5 py-1 rounded-lg bg-white border border-[#E0D5C7] text-xs font-black text-[#2B180D] tabular-nums shrink-0">
                    {columnSteps.length}
                  </span>
                </div>

                {/* Column Dropzone Cards */}
                <div className="flex-1 space-y-2.5">
                  {columnSteps.length === 0 ? (
                    <div className="h-full min-h-[180px] rounded-xl border-2 border-dashed border-[#D8C7B5] bg-white/50 flex flex-col items-center justify-center p-4 text-center text-xs text-[#7A6354]">
                      <span>لا توجد خطوات في عمود «{col.title}»</span>
                      <span className="text-[11px] mt-1">
                        اسحب بطاقة خطوة وأفلتها هنا لتغيير حالتها
                      </span>
                    </div>
                  ) : (
                    columnSteps.map(step => {
                      const isBeingDragged = draggedStepNumber === step.stepNumber;
                      return (
                        <div
                          key={step.stepNumber}
                          draggable
                          onDragStart={e => handleDragStart(e, step.stepNumber)}
                          onDragEnd={handleDragEnd}
                          className={`p-3.5 rounded-2xl border transition-all space-y-2.5 text-xs select-none ${
                            col.cardAccent
                          } ${
                            isBeingDragged
                              ? 'opacity-45 scale-[0.98] cursor-grabbing'
                              : 'cursor-grab hover:shadow-xs'
                          }`}
                        >
                          {/* Card Top Line */}
                          <div className="flex items-start justify-between gap-2">
                            <div className="flex items-start gap-2">
                              <span
                                className="mt-0.5 text-[#9C8A7C] hover:text-[#3E2718] shrink-0"
                                title="اسحب لتحريك الخطوة"
                              >
                                <GripVertical className="w-4 h-4" />
                              </span>
                              <div className="space-y-1">
                                <div className="text-[10px] font-mono font-bold text-[#8A5832] tabular-nums">
                                  خطوة {String(step.stepNumber).padStart(2, '0')}
                                </div>
                                <div className="font-black text-[#2B180D] leading-snug">
                                  {step.title}
                                </div>
                              </div>
                            </div>

                            <button
                              type="button"
                              onClick={() => {
                                setActiveNoteStep(
                                  activeNoteStep === step.stepNumber ? null : step.stepNumber
                                );
                                setStepNoteDraft(step.notes || '');
                              }}
                              className="px-2 py-1 rounded-lg bg-[#FAF7F2] hover:bg-[#FAF0E4] border border-[#E0D5C7] text-[10px] font-bold text-[#4B3425] cursor-pointer shrink-0 whitespace-nowrap"
                            >
                              ملاحظة
                            </button>
                          </div>

                          <p className="text-[11px] text-[#6B5344] leading-relaxed">
                            {step.description}
                          </p>

                          {step.completedBy && col.key === 'published' && (
                            <div className="text-[10px] text-[#3A5A40] font-bold tabular-nums">
                              اعتمدت بواسطة: {step.completedBy} ({step.completedAt || ''})
                            </div>
                          )}

                          {step.notes && (
                            <div className="text-[11px] text-[#4B3425] bg-[#FAF7F2] px-2.5 py-1.5 rounded-lg border border-[#E6DACD]">
                              <span className="font-bold">ملاحظة: </span>
                              {step.notes}
                            </div>
                          )}

                          {activeNoteStep === step.stepNumber && (
                            <div className="flex gap-1.5 pt-1">
                              <input
                                type="text"
                                value={stepNoteDraft}
                                onChange={e => setStepNoteDraft(e.target.value)}
                                placeholder="اكتب ملاحظة للخطوة..."
                                className="flex-1 px-2.5 py-1.5 bg-[#FAF7F2] border border-[#D8C7B5] rounded-lg text-[11px]"
                              />
                              <button
                                type="button"
                                onClick={() => handleSaveStepNote(step.stepNumber)}
                                className="px-3 py-1.5 rounded-lg bg-[#3E2718] text-white font-bold text-[11px] cursor-pointer whitespace-nowrap"
                              >
                                حفظ
                              </button>
                            </div>
                          )}

                          {/* Accessible One-Click State Transition Buttons */}
                          <div className="pt-2 border-t border-[#EFE6DC] flex flex-wrap items-center gap-1">
                            {PROGRESS_BOARD_COLUMNS.map(targetCol => {
                              const isCurrent = targetCol.key === col.key;
                              return (
                                <button
                                  key={targetCol.key}
                                  type="button"
                                  disabled={isCurrent}
                                  onClick={() =>
                                    handleMoveStepToColumn(step.stepNumber, targetCol.key)
                                  }
                                  className={`flex-1 py-1 px-2 rounded-lg text-[10px] font-bold transition-colors whitespace-nowrap ${
                                    isCurrent
                                      ? `${targetCol.headerBg} ${targetCol.titleColor} border ${targetCol.headerBorder} cursor-default`
                                      : 'bg-[#FAF7F2] hover:bg-[#EDE3D6] text-[#4B3425] border border-[#E0D5C7] cursor-pointer'
                                  }`}
                                >
                                  {targetCol.title}
                                </button>
                              );
                            })}
                          </div>
                        </div>
                      );
                    })
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* When no exams exist yet: Quick Department Links to create exams */}
      {exams.length === 0 && (
        <div className="bg-[#FAF7F2] border border-[#DDD0C0] rounded-3xl p-5 flex flex-col md:flex-row items-center justify-between gap-4">
          <div className="space-y-0.5 text-center md:text-right">
            <h5 className="font-black text-sm text-[#2B180D]">
              ربط لوحة التقدم باختبارات الأقسام التخصصية
            </h5>
            <p className="text-xs text-[#6B5344]">
              لا توجد اختبارات مضافة في خطة الفصل حتى الآن؛ افتح أي قسم لإضافة اختبار ومراجعة أسئلته سؤالاً بسؤال عبر هذه اللوحة.
            </p>
          </div>
          <div className="flex flex-wrap items-center justify-center gap-2 shrink-0">
            {departments.map(d => (
              <button
                key={d.id}
                type="button"
                onClick={() => onOpenDepartment(d.id)}
                className="px-3 py-2 rounded-xl bg-[#3E2718] hover:bg-[#2B1B10] text-[#FAF7F2] text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer whitespace-nowrap"
              >
                <span>{d.name}</span>
                <ArrowLeft className="w-3 h-3 text-[#E2B77D]" />
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Question-by-Question Review Panel (for Active Exam) */}
      {activeExam && (
        <div className="bg-white border border-[#DDD0C0] rounded-3xl p-5 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-3 border-b border-[#EFE6DC]">
            <div>
              <h5 className="font-black text-sm text-[#2B180D] flex items-center gap-1.5">
                <FileCheck2 className="w-4 h-4 text-[#8A5832]" />
                <span>مراجعة وتحكيم أسئلة الاختبار ({activeExam.questions.length} سؤال)</span>
              </h5>
              <p className="text-[11px] text-[#7A6354]">
                مراجعة كل سؤال مع خياراته أو نمط تصحيحه ثم اعتمادها أو تدوين ملاحظات التعديل المطلوبة
              </p>
            </div>

            {activeExam.questions.length > 0 && (
              <button
                type="button"
                onClick={handleApproveAllQuestions}
                className="px-3.5 py-2 rounded-xl bg-[#EBF3EC] hover:bg-[#D9EBDC] text-[#3A5A40] border border-[#C5DEC9] font-bold text-xs cursor-pointer whitespace-nowrap shrink-0"
              >
                اعتماد جميع الأسئلة دفعة واحدة
              </button>
            )}
          </div>

          {activeExam.questions.length === 0 ? (
            <div className="py-8 text-center text-xs text-[#7A6354]">
              هذا الاختبار لا يحتوي على أسئلة بعد. افتحه في القسم لإضافة الأسئلة ثم عد لمراجعته.
            </div>
          ) : (
            <div className="space-y-3 max-h-[520px] overflow-y-auto pl-1">
              {activeExam.questions.map((q, idx) => {
                const qRev = activeWorkflow.questionReviews[q.id] || {
                  questionId: q.id,
                  status: 'pending'
                };
                const qTypeLabel =
                  q.type === 'mcq'
                    ? 'اختيار من متعدد'
                    : q.type === 'true_false'
                    ? 'صواب / خطأ'
                    : q.essayGradingMode === 'auto'
                    ? 'مقالي (تصحيح ذاتي)'
                    : 'مقالي (تصحيح يدوي)';
                const hasImages =
                  Boolean(q.imageUrl) ||
                  Boolean(q.images && q.images.length > 0) ||
                  Boolean(q.optionImages && q.optionImages.some(Boolean));

                return (
                  <div
                    key={q.id}
                    className={`p-4 rounded-2xl border space-y-2.5 text-xs ${
                      qRev.status === 'approved'
                        ? 'bg-[#F7FBF8] border-[#C5DEC9]'
                        : qRev.status === 'needs_revision'
                        ? 'bg-[#FDF4F3] border-[#F2C4BE]'
                        : 'bg-[#FAF7F2] border-[#E0D5C7]'
                    }`}
                  >
                    <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-2">
                      <div className="space-y-1">
                        <div className="flex flex-wrap items-center gap-2 text-[11px] text-[#7A6354]">
                          <span className="font-black text-[#8A5832]">سؤال {idx + 1}</span>
                          <span aria-hidden="true">·</span>
                          <span className="font-bold text-[#3E2718]">{qTypeLabel}</span>
                          <span aria-hidden="true">·</span>
                          <span className="tabular-nums">{q.score} درجة</span>
                          {q.type === 'essay' && q.essayGradingMode === 'auto' && (
                            <span className="inline-flex items-center gap-1 text-[#3A5A40] font-bold">
                              <Cpu className="w-3 h-3" />
                              آلي
                            </span>
                          )}
                          {hasImages && (
                            <span className="inline-flex items-center gap-1 text-[#8A5832] font-bold">
                              <ImageIcon className="w-3 h-3" />
                              يتضمن صور
                            </span>
                          )}
                        </div>
                        <div className="font-bold text-[#2B180D] text-sm leading-relaxed">
                          <MathText text={q.text} />
                        </div>
                      </div>

                      <div className="flex items-center gap-1.5 shrink-0">
                        <button
                          type="button"
                          onClick={() =>
                            handleQuestionReviewChange(q.id, { status: 'approved' })
                          }
                          className={`px-2.5 py-1.5 rounded-lg font-bold text-[11px] inline-flex items-center gap-1 cursor-pointer whitespace-nowrap ${
                            qRev.status === 'approved'
                              ? 'bg-[#3A5A40] text-white'
                              : 'bg-white border border-[#C5DEC9] text-[#3A5A40]'
                          }`}
                        >
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          <span>معتمد</span>
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            handleQuestionReviewChange(q.id, { status: 'needs_revision' })
                          }
                          className={`px-2.5 py-1.5 rounded-lg font-bold text-[11px] inline-flex items-center gap-1 cursor-pointer whitespace-nowrap ${
                            qRev.status === 'needs_revision'
                              ? 'bg-[#A24838] text-white'
                              : 'bg-white border border-[#F2C4BE] text-[#A24838]'
                          }`}
                        >
                          <XCircle className="w-3.5 h-3.5" />
                          <span>تعديل</span>
                        </button>
                      </div>
                    </div>

                    {q.options && q.options.length > 0 && (
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 pt-1">
                        {q.options.map((opt, oIdx) => {
                          const isCorrect = Number(q.correctAnswer) === oIdx;
                          return (
                            <div
                              key={oIdx}
                              className={`px-3 py-1.5 rounded-lg border text-[11px] flex items-center justify-between ${
                                isCorrect
                                  ? 'bg-[#EBF3EC] border-[#C5DEC9] text-[#2C4A32] font-bold'
                                  : 'bg-white border-[#E6DACD] text-[#4B3425]'
                              }`}
                            >
                              <MathText text={opt} />
                              {isCorrect && <span>(صحيحة)</span>}
                            </div>
                          );
                        })}
                      </div>
                    )}

                    {q.type === 'essay' && (
                      <div className="p-2.5 rounded-lg bg-white border border-[#E6DACD] text-[11px] text-[#4B3425]">
                        <span className="font-bold text-[#2B180D]">الإجابة النموذجية / معيار التصحيح: </span>
                        <MathText text={String(q.correctAnswer || 'تقييم يدوي بواسطة المدرب')} />
                      </div>
                    )}

                    <input
                      type="text"
                      value={qRev.note || ''}
                      onChange={e =>
                        handleQuestionReviewChange(q.id, { note: e.target.value })
                      }
                      placeholder="ملاحظة المحكم على هذا السؤال (اختياري)..."
                      className="w-full px-3 py-1.5 bg-white border border-[#D8C7B5] rounded-lg text-[11px]"
                    />
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* Final Decision Box: Publish vs Return for Revision */}
      <div className="bg-[#FAF7F2] border border-[#DDD0C0] rounded-3xl p-5 space-y-4">
        <div className="space-y-1">
          <h5 className="font-black text-sm text-[#2B180D]">
            الاعتماد التنفيذي النهائي: تم النشر أو الإعادة للتعديل
          </h5>
          <p className="text-[11px] text-[#6B5344]">
            يمكنك نقل كافة الخطوات إلى «تم النشر» أو «تحتاج تعديل» مباشرة وتوثيق التوجيهات وحفظها في Firebase.
          </p>
        </div>

        <div>
          <label className="block font-bold text-xs text-[#4B3425] mb-1">
            توجيهات الاعتماد أو أسباب الحاجة للتعديل
          </label>
          <textarea
            rows={2}
            value={revisionCommentsDraft ?? activeWorkflow.revisionComments ?? ''}
            onChange={e => setRevisionCommentsDraft(e.target.value)}
            placeholder="اكتب ملاحظات اللجنة عند الإتاحة للنشر أو تفاصيل البنود المطلوب تعديلها..."
            className="w-full px-3 py-2 bg-white border border-[#D8C7B5] rounded-xl text-xs text-[#2B180D]"
          />
        </div>

        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
          <button
            type="button"
            onClick={handleFinalPublishDecision}
            className="flex-1 py-3 px-4 rounded-xl bg-[#3A5A40] hover:bg-[#2C4631] text-white font-black text-xs flex items-center justify-center gap-2 cursor-pointer transition-colors whitespace-nowrap"
          >
            <Send className="w-4 h-4" />
            <span>اعتماد الكل (تم النشر)</span>
          </button>

          <button
            type="button"
            onClick={handleReturnForRevision}
            className="flex-1 py-3 px-4 rounded-xl bg-[#A24838] hover:bg-[#84382B] text-white font-black text-xs flex items-center justify-center gap-2 cursor-pointer transition-colors whitespace-nowrap"
          >
            <RotateCcw className="w-4 h-4" />
            <span>إعادة للتعديل (تحتاج تعديل)</span>
          </button>

          <button
            type="button"
            onClick={() =>
              persistWorkflowUpdate(
                {
                  ...activeWorkflow,
                  revisionComments: (
                    revisionCommentsDraft ??
                    activeWorkflow.revisionComments ??
                    ''
                  ).trim()
                },
                'تم حفظ التقدم والملاحظات في Firebase.'
              )
            }
            className="py-3 px-4 rounded-xl bg-[#3E2718] hover:bg-[#2B1B10] text-[#FAF7F2] font-bold text-xs flex items-center justify-center gap-2 cursor-pointer whitespace-nowrap"
          >
            <Save className="w-4 h-4 text-[#E2B77D]" />
            <span>حفظ في Firebase</span>
          </button>
        </div>
      </div>
      </div>
    </div>
  );
};
