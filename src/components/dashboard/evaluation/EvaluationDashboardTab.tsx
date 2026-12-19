import React, { useMemo, useState } from 'react';
import {
  ArrowLeft,
  Award,
  BarChart3,
  BookOpen,
  CalendarCheck2,
  CheckCircle2,
  ClipboardCheck,
  FileDown,
  FileSpreadsheet,
  Filter,
  GitBranch,
  GraduationCap,
  MessageSquare,
  Printer,
  RotateCcw,
  ShieldCheck,
  Star,
  Users,
  X
} from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ComposedChart,
  Legend,
  Line,
  Pie,
  PieChart,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis
} from 'recharts';
import { useApp } from '../../../context/AppContext';
import { ACADEMIC_TERM } from '../../../data/initialData';
import { buildDefaultWorkflowSteps } from '../../../data/evaluationSeedData';
import { DepartmentId, EvaluationWorkflowRecord, Exam } from '../../../types';
import {
  EvaluationDashboardExportSnapshot,
  exportEvaluationDashboardToExcel
} from '../../../utils/evaluationDashboardExport';
import { doesMeetingMatchDepartmentFilter } from '../../../utils/meetingArchiving';
import { SpecialtyResultsRecharts } from '../../common/SpecialtyResultsRecharts';
import { EvaluationDashboardReportModal } from './EvaluationDashboardReportModal';

export type EvaluationDashboardTargetTab =
  | 'meetings'
  | 'acceptance'
  | 'workflow'
  | 'forms'
  | 'trainer_portfolio'
  | 'stakeholder_feedback'
  | 'graduate_tracks'
  | 'grading';

interface EvaluationDashboardTabProps {
  onNavigateTab: (tab: EvaluationDashboardTargetTab) => void;
}

interface CustomTooltipPayloadItem {
  name?: string;
  value?: number | string;
  color?: string;
  dataKey?: string;
  payload?: Record<string, unknown>;
}

interface CustomTooltipProps {
  active?: boolean;
  payload?: CustomTooltipPayloadItem[];
  label?: string | number;
  unit?: string;
}

const GENERAL_WORKFLOW_ID = 'general-evaluation-pipeline';

const STEP_SHORT_LABELS: Record<number, string> = {
  1: '1. إعداد الأداة',
  2: '2. معايير القبول',
  3: '3. تحكيم الأسئلة',
  4: '4. التدقيق الداخلي',
  5: '5. الاعتماد والنشر'
};

const ChartTooltipBox: React.FC<CustomTooltipProps> = ({
  active,
  payload,
  label,
  unit = ''
}) => {
  if (!active || !payload || payload.length === 0) return null;

  const fullTitle =
    (payload[0]?.payload?.fullTitle as string | undefined) ||
    (payload[0]?.payload?.fullLabel as string | undefined) ||
    (label !== undefined ? String(label) : '');

  return (
    <div
      dir="rtl"
      className="bg-white border border-[#D8C7B5] rounded-xl px-3.5 py-2.5 shadow-md text-xs text-[#2B180D] max-w-[260px] space-y-1.5"
    >
      {fullTitle && (
        <div className="font-black text-[#2B180D] border-b border-[#EFE6DC] pb-1 leading-snug">
          {fullTitle}
        </div>
      )}
      <div className="space-y-1">
        {payload.map((entry, idx) => (
          <div key={idx} className="flex items-center justify-between gap-4 tabular-nums">
            <span className="flex items-center gap-1.5 text-[#5A4232]">
              <span
                className="w-2.5 h-2.5 rounded-xs shrink-0"
                style={{ backgroundColor: entry.color || '#8A5832' }}
              />
              <span>{entry.name}</span>
            </span>
            <strong className="font-black text-[#2B180D]">
              {entry.value}
              {unit}
            </strong>
          </div>
        ))}
      </div>
    </div>
  );
};

export const EvaluationDashboardTab: React.FC<EvaluationDashboardTabProps> = ({
  onNavigateTab
}) => {
  const {
    currentUser,
    departments,
    exams,
    evaluationWorkflows,
    evaluationMeetings,
    archivedMeetings,
    criteriaReviews,
    evaluationFormRecords,
    trainerPortfolios,
    stakeholderFeedbacks,
    graduateTracks,
    submissions
  } = useApp();

  const [deptFilter, setDeptFilter] = useState<DepartmentId | 'all'>('all');
  const [meetingTypeFilter, setMeetingTypeFilter] = useState<
    'all' | 'دوري' | 'تحكيم ومراجعة' | 'طارئ'
  >('all');
  const [isPdfReportOpen, setIsPdfReportOpen] = useState(false);
  const [exportFeedbackBanner, setExportFeedbackBanner] = useState('');

  const resolveExamWorkflow = (exam: Exam): EvaluationWorkflowRecord => {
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

  // Active workflows scope (all exam workflows + general pipeline when applicable)
  const scopedWorkflows = useMemo<EvaluationWorkflowRecord[]>(() => {
    const filteredExams =
      deptFilter === 'all' ? exams : exams.filter(e => e.departmentId === deptFilter);

    const examWfs = filteredExams.map(resolveExamWorkflow);

    const savedGeneral = evaluationWorkflows.find(
      w => w.id === GENERAL_WORKFLOW_ID || w.examId === GENERAL_WORKFLOW_ID
    );
    const fallbackGeneral: EvaluationWorkflowRecord = savedGeneral || {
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

    if (examWfs.length === 0) {
      return deptFilter === 'all' || fallbackGeneral.departmentId === deptFilter
        ? [fallbackGeneral]
        : [];
    }

    if (deptFilter === 'all' && savedGeneral) {
      return [savedGeneral, ...examWfs];
    }

    return examWfs;
  }, [exams, evaluationWorkflows, deptFilter]);

  // Step completion statistics for Recharts BarChart (1..5)
  const stepCompletionChartData = useMemo(() => {
    const stepNumbers = [1, 2, 3, 4, 5];
    return stepNumbers.map(num => {
      let completed = 0;
      let inReview = 0;
      let needsRevision = 0;
      let fullTitle = STEP_SHORT_LABELS[num] || `الخطوة ${num}`;

      scopedWorkflows.forEach(wf => {
        const found = wf.steps.find(s => s.stepNumber === num);
        if (!found) return;
        fullTitle = found.title;
        if (found.status === 'completed') completed += 1;
        else if (found.status === 'needs_revision') needsRevision += 1;
        else inReview += 1;
      });

      const total = completed + inReview + needsRevision;
      const completionPct = total > 0 ? Math.round((completed / total) * 100) : 0;
      const inReviewPct = total > 0 ? Math.round((inReview / total) * 100) : 0;
      const revisionPct = total > 0 ? Math.max(0, 100 - completionPct - inReviewPct) : 0;

      return {
        stepNumber: num,
        name: STEP_SHORT_LABELS[num] || `خطوة ${num}`,
        fullTitle,
        completionPct,
        inReviewPct,
        revisionPct,
        completedCount: completed,
        inReviewCount: inReview,
        needsRevisionCount: needsRevision,
        totalCount: total
      };
    });
  }, [scopedWorkflows]);

  // Donut distribution of all workflow step statuses
  const workflowStateSummary = useMemo(() => {
    let completed = 0;
    let inReview = 0;
    let needsRevision = 0;

    scopedWorkflows.forEach(wf => {
      wf.steps.forEach(step => {
        if (step.status === 'completed') completed += 1;
        else if (step.status === 'needs_revision') needsRevision += 1;
        else inReview += 1;
      });
    });

    const total = completed + inReview + needsRevision;
    const completionPct = total > 0 ? Math.round((completed / total) * 100) : 0;

    const pieData = [
      { name: 'تم النشر (مكتمل)', value: completed, color: '#3A5A40' },
      { name: 'قيد المراجعة', value: inReview, color: '#C89D66' },
      { name: 'تحتاج تعديل', value: needsRevision, color: '#A24838' }
    ].filter(item => item.value > 0);

    return { completed, inReview, needsRevision, total, completionPct, pieData };
  }, [scopedWorkflows]);

  // Combine active and archived meetings so completed meetings remain reflected in analytics
  const allMeetings = useMemo(
    () => [...evaluationMeetings, ...archivedMeetings],
    [evaluationMeetings, archivedMeetings]
  );

  // Meetings analytics for Recharts
  const filteredMeetings = useMemo(() => {
    return allMeetings.filter(m => {
      const matchesDept = deptFilter === 'all' || doesMeetingMatchDepartmentFilter(m, deptFilter);
      const matchesType = meetingTypeFilter === 'all' || m.meetingType === meetingTypeFilter;
      return matchesDept && matchesType;
    });
  }, [allMeetings, deptFilter, meetingTypeFilter]);

  const meetingsMetrics = useMemo(() => {
    const approvedCount = filteredMeetings.filter(m => m.status === 'معتمد').length;
    const activeHeldCount = filteredMeetings.filter(m => m.status === 'منعقد').length;
    const scheduledCount = filteredMeetings.filter(m => m.status === 'مجدول').length;
    const totalHeldCount = approvedCount + activeHeldCount;
    const totalCount = filteredMeetings.length;
    const executionRatePct = totalCount > 0 ? Math.round((totalHeldCount / totalCount) * 100) : 0;

    let totalInvited = 0;
    let totalAttended = 0;
    let totalDecisions = 0;
    let totalSigned = 0;

    filteredMeetings.forEach(m => {
      const members = m.teamMembers || [];
      totalInvited += members.length;
      totalAttended += members.filter(mem => mem.attended).length;
      totalDecisions += (m.decisions || []).length;
      totalSigned += (m.signatures || []).filter(sig => sig.signed).length;
    });

    const attendanceRatePct =
      totalInvited > 0 ? Math.round((totalAttended / totalInvited) * 100) : 0;

    // Group meetings by type for BarChart
    const types: Array<'دوري' | 'تحكيم ومراجعة' | 'طارئ'> = [
      'دوري',
      'تحكيم ومراجعة',
      'طارئ'
    ];
    const byTypeChartData = types.map(t => {
      const list = allMeetings.filter(m => m.meetingType === t);
      return {
        name: t,
        fullTitle: `اجتماعات: ${t}`,
        منعقد_ومعتمد: list.filter(m => m.status === 'معتمد' || m.status === 'منعقد').length,
        مجدول: list.filter(m => m.status === 'مجدول').length,
        الإجمالي: list.length
      };
    });

    // Chronological meetings timeline (date, attendance, decisions, held flag)
    const chronologicalChartData = [...filteredMeetings]
      .sort((a, b) => (a.date || '').localeCompare(b.date || ''))
      .map((m, idx) => {
        const members = m.teamMembers || [];
        const attended = members.filter(mem => mem.attended).length;
        const rate = members.length > 0 ? Math.round((attended / members.length) * 100) : 0;
        const isHeld = m.status === 'معتمد' || m.status === 'منعقد';
        return {
          name: m.date ? m.date.slice(5) : `اجتماع ${idx + 1}`,
          fullTitle: `${m.title} (${m.status})`,
          الحاضرون: attended,
          القرارات: (m.decisions || []).length,
          التوقيعات: (m.signatures || []).filter(s => s.signed).length,
          نسبة_الحضور: rate,
          isHeld
        };
      });

    return {
      approvedCount,
      activeHeldCount,
      scheduledCount,
      totalHeldCount,
      totalCount,
      executionRatePct,
      totalDecisions,
      totalSigned,
      attendanceRatePct,
      byTypeChartData,
      chronologicalChartData
    };
  }, [filteredMeetings, allMeetings]);

  // Decision compliance evaluation analytics across active & archived meetings
  const decisionComplianceAnalytics = useMemo(() => {
    const evaluatedMeetings = [...filteredMeetings]
      .filter(m => Boolean(m.decisionComplianceEval))
      .sort((a, b) => (a.date || '').localeCompare(b.date || ''));

    const evaluatedCount = evaluatedMeetings.length;
    const totalMeetings = filteredMeetings.length;

    const averageCompliancePct =
      evaluatedCount > 0
        ? Math.round(
            evaluatedMeetings.reduce(
              (sum, m) => sum + (m.decisionComplianceEval?.overallScore || 0),
              0
            ) / evaluatedCount
          )
        : 0;

    const averageStars =
      evaluatedCount > 0
        ? Number(
            (
              evaluatedMeetings.reduce(
                (sum, m) => sum + (m.decisionComplianceEval?.averageStars || 0),
                0
              ) / evaluatedCount
            ).toFixed(1)
          )
        : 0;

    let totalEvaluatedDecisions = 0;
    let fullyExecutedCount = 0;
    let inProgressCount = 0;
    let needsFollowupCount = 0;

    evaluatedMeetings.forEach(m => {
      const items = m.decisionComplianceEval?.items || [];
      totalEvaluatedDecisions += items.length;
      items.forEach(item => {
        if (item.executionStatus === 'منفذ بالكامل') fullyExecutedCount += 1;
        else if (item.executionStatus === 'قيد التنفيذ') inProgressCount += 1;
        else needsFollowupCount += 1;
      });
    });

    const chartData = evaluatedMeetings.map((m, idx) => ({
      name: m.date ? m.date.slice(5) : `اجتماع ${idx + 1}`,
      fullTitle: `${m.title} (${m.decisionComplianceEval?.evaluatorName || 'رئيس الفريق'})`,
      نسبة_الالتزام: m.decisionComplianceEval?.overallScore || 0,
      التقييم_بالنجوم: m.decisionComplianceEval?.averageStars || 0
    }));

    return {
      evaluatedMeetings,
      evaluatedCount,
      totalMeetings,
      averageCompliancePct,
      averageStars,
      totalEvaluatedDecisions,
      fullyExecutedCount,
      inProgressCount,
      needsFollowupCount,
      chartData
    };
  }, [filteredMeetings]);

  // Criteria & Forms analytics
  const filteredCriteriaReviews = useMemo(
    () =>
      deptFilter === 'all'
        ? criteriaReviews
        : criteriaReviews.filter(r => r.departmentId === deptFilter || r.departmentId === 'all'),
    [criteriaReviews, deptFilter]
  );

  const criteriaChartData = useMemo(() => {
    return filteredCriteriaReviews.map((r, idx) => {
      const deptName =
        r.departmentId === 'all'
          ? 'عام'
          : departments.find(d => d.id === r.departmentId)?.name.replace('دبلوم ', '') ||
            r.departmentId;
      return {
        name: `${deptName} (${idx + 1})`,
        fullTitle: r.toolName,
        الفاعلية: r.effectivenessScore,
        status: r.readinessStatus
      };
    });
  }, [filteredCriteriaReviews, departments]);

  const avgCriteriaScore = useMemo(() => {
    if (criteriaChartData.length === 0) return 0;
    const sum = criteriaChartData.reduce((acc, item) => acc + item.الفاعلية, 0);
    return Math.round(sum / criteriaChartData.length);
  }, [criteriaChartData]);

  const readyCriteriaCount = useMemo(
    () => filteredCriteriaReviews.filter(r => r.readinessStatus === 'جاهز ومعتمد').length,
    [filteredCriteriaReviews]
  );

  const filteredForms = useMemo(
    () =>
      deptFilter === 'all'
        ? evaluationFormRecords
        : evaluationFormRecords.filter(
            f => f.departmentId === deptFilter || f.departmentId === 'all'
          ),
    [evaluationFormRecords, deptFilter]
  );

  const formsAnalytics = useMemo(() => {
    const approved = filteredForms.filter(f => f.status === 'معتمد').length;
    const inReview = filteredForms.filter(f => f.status === 'قيد المراجعة').length;
    const draft = filteredForms.filter(f => f.status === 'مسودة').length;

    const statusChart = [
      { name: 'معتمد', value: approved, color: '#3A5A40' },
      { name: 'قيد المراجعة', value: inReview, color: '#8A5832' },
      { name: 'مسودة', value: draft, color: '#9C8A7C' }
    ].filter(s => s.value > 0);

    return {
      total: filteredForms.length,
      approved,
      inReview,
      draft,
      statusChart
    };
  }, [filteredForms]);

  const filteredSubmissionsCount = useMemo(
    () =>
      deptFilter === 'all'
        ? submissions.length
        : submissions.filter(s => s.departmentId === deptFilter).length,
    [submissions, deptFilter]
  );

  const exportSnapshot = useMemo<EvaluationDashboardExportSnapshot>(() => {
    const deptFilterLabel =
      deptFilter === 'all'
        ? 'كافة الأقسام والتخصصات'
        : departments.find(d => d.id === deptFilter)?.name || deptFilter;
    const meetingTypeLabel =
      meetingTypeFilter === 'all'
        ? 'جميع أنواع الاجتماعات'
        : meetingTypeFilter === 'دوري'
        ? 'الاجتماعات الدورية'
        : meetingTypeFilter === 'تحكيم ومراجعة'
        ? 'اجتماعات التحكيم والمراجعة'
        : 'الاجتماعات الطارئة';

    return {
      academicTerm: ACADEMIC_TERM,
      deptFilterLabel,
      meetingTypeLabel,
      exportedAt: new Date().toISOString().slice(0, 16).replace('T', ' '),
      exportedBy: currentUser.name,
      departments,
      workflowStateSummary: {
        completed: workflowStateSummary.completed,
        inReview: workflowStateSummary.inReview,
        needsRevision: workflowStateSummary.needsRevision,
        total: workflowStateSummary.total,
        completionPct: workflowStateSummary.completionPct
      },
      stepCompletionChartData,
      scopedWorkflows,
      meetingsMetrics: {
        approvedCount: meetingsMetrics.approvedCount,
        activeHeldCount: meetingsMetrics.activeHeldCount,
        scheduledCount: meetingsMetrics.scheduledCount,
        totalHeldCount: meetingsMetrics.totalHeldCount,
        totalCount: meetingsMetrics.totalCount,
        executionRatePct: meetingsMetrics.executionRatePct,
        totalDecisions: meetingsMetrics.totalDecisions,
        totalSigned: meetingsMetrics.totalSigned,
        attendanceRatePct: meetingsMetrics.attendanceRatePct
      },
      filteredMeetings,
      archivedMeetingsCount: archivedMeetings.length,
      decisionComplianceAnalytics: {
        evaluatedCount: decisionComplianceAnalytics.evaluatedCount,
        totalMeetings: decisionComplianceAnalytics.totalMeetings,
        averageCompliancePct: decisionComplianceAnalytics.averageCompliancePct,
        averageStars: decisionComplianceAnalytics.averageStars,
        totalEvaluatedDecisions: decisionComplianceAnalytics.totalEvaluatedDecisions,
        fullyExecutedCount: decisionComplianceAnalytics.fullyExecutedCount,
        inProgressCount: decisionComplianceAnalytics.inProgressCount,
        needsFollowupCount: decisionComplianceAnalytics.needsFollowupCount
      },
      filteredCriteriaReviews,
      avgCriteriaScore,
      readyCriteriaCount,
      formsAnalytics: {
        total: formsAnalytics.total,
        approved: formsAnalytics.approved,
        inReview: formsAnalytics.inReview,
        draft: formsAnalytics.draft
      },
      filteredForms,
      filteredSubmissionsCount
    };
  }, [
    deptFilter,
    meetingTypeFilter,
    departments,
    currentUser.name,
    workflowStateSummary,
    stepCompletionChartData,
    scopedWorkflows,
    meetingsMetrics,
    filteredMeetings,
    archivedMeetings.length,
    decisionComplianceAnalytics,
    filteredCriteriaReviews,
    avgCriteriaScore,
    readyCriteriaCount,
    formsAnalytics,
    filteredForms,
    filteredSubmissionsCount
  ]);

  const handleExportExcel = () => {
    const fileName = exportEvaluationDashboardToExcel(exportSnapshot);
    setExportFeedbackBanner(`تم تصدير تقرير الإحصائيات بنجاح إلى ملف Excel (${fileName}).`);
    setTimeout(() => setExportFeedbackBanner(''), 5000);
  };

  const hasActiveFilter = deptFilter !== 'all' || meetingTypeFilter !== 'all';

  return (
    <div className="space-y-6" dir="rtl">
      {/* Dashboard Filter & Action Bar */}
      <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-4 bg-white border border-[#DDD0C0] rounded-3xl p-5">
        <div className="space-y-1">
          <div className="flex items-center gap-2 text-xs font-bold text-[#8A5832]">
            <BarChart3 className="w-4 h-4 shrink-0" />
            <span>لوحة البيانات التحليلية لعمليات التقويم</span>
            <span aria-hidden="true">·</span>
            <span className="text-[#6B5344]">تحديث فوري مرتبط بسجلات Firebase</span>
          </div>
          <h3 className="text-lg font-black text-[#2B180D]">
            مؤشرات إنجاز خطوات التقويم والاجتماعات المنعقدة وجاهزية الأدوات
          </h3>
          <p className="text-xs text-[#6B5344]">
            متابعة بصرية لنسب إتمام مراحل تسلسل التقويم الخمس، إحصائيات اجتماعات اللجنة المنعقدة والمجدولة، ومعدلات فاعلية أدوات القياس.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <div className="flex items-center gap-1.5 text-xs text-[#6B5344]">
            <Filter className="w-3.5 h-3.5 text-[#8A5832] shrink-0" />
            <select
              value={deptFilter}
              onChange={e => setDeptFilter(e.target.value as DepartmentId | 'all')}
              className="py-2 px-3 bg-[#FAF7F2] border border-[#D8C7B5] rounded-xl text-xs font-bold text-[#2B180D] focus:outline-none focus:border-[#8A5832]"
            >
              <option value="all">كافة الأقسام والتخصصات</option>
              {departments.map(d => (
                <option key={d.id} value={d.id}>
                  {d.name}
                </option>
              ))}
            </select>
          </div>

          <select
            value={meetingTypeFilter}
            onChange={e =>
              setMeetingTypeFilter(e.target.value as 'all' | 'دوري' | 'تحكيم ومراجعة' | 'طارئ')
            }
            className="py-2 px-3 bg-[#FAF7F2] border border-[#D8C7B5] rounded-xl text-xs font-bold text-[#2B180D] focus:outline-none focus:border-[#8A5832]"
          >
            <option value="all">جميع أنواع الاجتماعات</option>
            <option value="دوري">الاجتماعات الدورية</option>
            <option value="تحكيم ومراجعة">اجتماعات التحكيم والمراجعة</option>
            <option value="طارئ">الاجتماعات الطارئة</option>
          </select>

          {hasActiveFilter && (
            <button
              type="button"
              onClick={() => {
                setDeptFilter('all');
                setMeetingTypeFilter('all');
              }}
              className="px-3 py-2 rounded-xl bg-[#FAF7F2] border border-[#D8C7B5] hover:border-[#8A5832] text-[#4B3425] font-bold text-xs inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0"
            >
              <RotateCcw className="w-3.5 h-3.5 text-[#8A5832]" />
              <span>إعادة الضبط</span>
            </button>
          )}

          <button
            type="button"
            onClick={handleExportExcel}
            className="px-3.5 py-2 rounded-xl bg-[#EBF3EC] hover:bg-[#DCEBDD] border border-[#C5DEC9] text-[#3A5A40] font-bold text-xs inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0"
            title="تنزيل إحصائيات اللوحة الكاملة كملف Excel متعدد الأوراق"
          >
            <FileDown className="w-3.5 h-3.5" />
            <span>تصدير Excel</span>
          </button>

          <button
            type="button"
            onClick={() => setIsPdfReportOpen(true)}
            className="px-3.5 py-2 rounded-xl bg-[#3E2718] hover:bg-[#2B1B10] text-[#FAF7F2] font-bold text-xs inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0"
            title="معاينة وحفظ تقرير إحصائيات لوحة البيانات بصيغة PDF"
          >
            <Printer className="w-3.5 h-3.5 text-[#E2B77D]" />
            <span>تصدير PDF</span>
          </button>
        </div>
      </div>

      {exportFeedbackBanner && (
        <div className="p-3.5 rounded-2xl bg-[#EBF3EC] border border-[#C5DEC9] text-[#3A5A40] text-xs font-bold flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <FileSpreadsheet className="w-4 h-4 shrink-0" />
            <span>{exportFeedbackBanner}</span>
          </div>
          <button
            type="button"
            onClick={() => setExportFeedbackBanner('')}
            className="text-[#3A5A40] cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Top 5 KPI Summary Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3.5">
        <div className="p-4 rounded-2xl bg-white border border-[#DDD0C0] flex flex-col justify-between gap-2">
          <div className="flex items-center justify-between text-xs text-[#6B5344]">
            <span className="font-bold">نسبة إنجاز خطوات التقويم</span>
            <GitBranch className="w-4 h-4 text-[#3A5A40] shrink-0" />
          </div>
          <div className="text-2xl font-black text-[#3A5A40] tabular-nums">
            {workflowStateSummary.completionPct}%
          </div>
          <div className="text-[11px] text-[#6B5344] tabular-nums flex items-center justify-between gap-2">
            <span>
              {workflowStateSummary.completed} من {workflowStateSummary.total} خطوة منجزة
            </span>
            <button
              type="button"
              onClick={() => onNavigateTab('workflow')}
              className="text-[#8A5832] hover:underline font-bold cursor-pointer whitespace-nowrap shrink-0"
            >
              إدارة اللوحة
            </button>
          </div>
        </div>

        <div className="p-4 rounded-2xl bg-white border border-[#DDD0C0] flex flex-col justify-between gap-2">
          <div className="flex items-center justify-between text-xs text-[#6B5344]">
            <span className="font-bold">عدد الاجتماعات المنعقدة</span>
            <CalendarCheck2 className="w-4 h-4 text-[#8A5832] shrink-0" />
          </div>
          <div className="flex items-baseline gap-2 tabular-nums">
            <span className="text-2xl font-black text-[#2B180D]">
              {meetingsMetrics.totalHeldCount}
            </span>
            <span className="text-xs font-bold text-[#6B5344]">
              من إجمالي {meetingsMetrics.totalCount} اجتماع
            </span>
          </div>
          <div className="text-[11px] text-[#6B5344] tabular-nums flex items-center justify-between gap-2">
            <span>
              معتمد: {meetingsMetrics.approvedCount} · مجدول: {meetingsMetrics.scheduledCount} · مؤرشف: {archivedMeetings.length}
            </span>
            <button
              type="button"
              onClick={() => onNavigateTab('meetings')}
              className="text-[#8A5832] hover:underline font-bold cursor-pointer whitespace-nowrap shrink-0"
            >
              السجل
            </button>
          </div>
        </div>

        <div className="p-4 rounded-2xl bg-white border border-[#DDD0C0] flex flex-col justify-between gap-2">
          <div className="flex items-center justify-between text-xs text-[#6B5344]">
            <span className="font-bold">متوسط الالتزام بالقرارات</span>
            <Award className="w-4 h-4 text-[#8A5832] shrink-0" />
          </div>
          <div className="flex items-baseline gap-2 tabular-nums">
            <span
              className={`text-2xl font-black ${
                decisionComplianceAnalytics.evaluatedCount === 0
                  ? 'text-[#6B5344]'
                  : decisionComplianceAnalytics.averageCompliancePct >= 85
                  ? 'text-[#3A5A40]'
                  : 'text-[#8A5832]'
              }`}
            >
              {decisionComplianceAnalytics.evaluatedCount > 0
                ? `${decisionComplianceAnalytics.averageCompliancePct}%`
                : '—'}
            </span>
            {decisionComplianceAnalytics.evaluatedCount > 0 && (
              <span className="text-xs font-black text-[#8A5832] inline-flex items-center gap-0.5">
                <Star className="w-3.5 h-3.5 fill-[#C89D66]" />
                <span>{decisionComplianceAnalytics.averageStars}/5</span>
              </span>
            )}
          </div>
          <div className="text-[11px] text-[#6B5344] tabular-nums flex items-center justify-between gap-2">
            <span>
              {decisionComplianceAnalytics.evaluatedCount} من {decisionComplianceAnalytics.totalMeetings} اجتماع مقيّم
            </span>
            <button
              type="button"
              onClick={() => onNavigateTab('meetings')}
              className="text-[#8A5832] hover:underline font-bold cursor-pointer whitespace-nowrap shrink-0"
            >
              تقييم
            </button>
          </div>
        </div>

        <div className="p-4 rounded-2xl bg-white border border-[#DDD0C0] flex flex-col justify-between gap-2">
          <div className="flex items-center justify-between text-xs text-[#6B5344]">
            <span className="font-bold">متوسط فاعلية أدوات التقويم</span>
            <ShieldCheck className="w-4 h-4 text-[#3A5A40] shrink-0" />
          </div>
          <div className="text-2xl font-black text-[#2B180D] tabular-nums">
            {avgCriteriaScore}%
          </div>
          <div className="text-[11px] text-[#6B5344] tabular-nums flex items-center justify-between gap-2">
            <span>
              {readyCriteriaCount} من {criteriaChartData.length} أداة جاهزة ومعتمدة
            </span>
            <button
              type="button"
              onClick={() => onNavigateTab('acceptance')}
              className="text-[#8A5832] hover:underline font-bold cursor-pointer whitespace-nowrap shrink-0"
            >
              المعايير
            </button>
          </div>
        </div>

        <div className="p-4 rounded-2xl bg-white border border-[#DDD0C0] flex flex-col justify-between gap-2">
          <div className="flex items-center justify-between text-xs text-[#6B5344]">
            <span className="font-bold">النماذج المعتمدة وسجل الرصد</span>
            <FileSpreadsheet className="w-4 h-4 text-[#8A5832] shrink-0" />
          </div>
          <div className="flex items-baseline gap-2 tabular-nums">
            <span className="text-2xl font-black text-[#2B180D]">
              {formsAnalytics.approved}
            </span>
            <span className="text-xs font-bold text-[#6B5344]">
              من {formsAnalytics.total} نموذج رسمي
            </span>
          </div>
          <div className="text-[11px] text-[#6B5344] tabular-nums flex items-center justify-between gap-2">
            <span>{filteredSubmissionsCount} نتيجة اختبار مرصودة</span>
            <button
              type="button"
              onClick={() => onNavigateTab('forms')}
              className="text-[#8A5832] hover:underline font-bold cursor-pointer whitespace-nowrap shrink-0"
            >
              النماذج
            </button>
          </div>
        </div>
      </div>

      {/* Primary Row: Evaluation Step Completion Charts (Bar + Donut) */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5 items-stretch">
        {/* Step-by-Step Completion Percentage Bar Chart */}
        <div className="lg:col-span-2 bg-white border border-[#DDD0C0] rounded-3xl p-5 flex flex-col justify-between gap-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-[#EFE6DC] pb-3">
            <div>
              <h4 className="font-black text-sm text-[#2B180D] flex items-center gap-2">
                <ClipboardCheck className="w-4 h-4 text-[#3A5A40] shrink-0" />
                <span>نسب إنجاز خطوات تسلسل عمليات التقويم الخمس (%)</span>
              </h4>
              <p className="text-[11px] text-[#6B5344] mt-0.5">
                مقارنة نسبة الإتمام لكل مرحلة تنفيذية عبر{' '}
                <span className="tabular-nums font-bold">{scopedWorkflows.length}</span> مسار تقويم نشط
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigateTab('workflow')}
              className="px-3 py-1.5 rounded-xl bg-[#FAF7F2] hover:bg-[#FAF0E4] border border-[#D8C7B5] text-[#3E2718] font-bold text-[11px] inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0"
            >
              <span>فتح لوحة التقدم</span>
              <ArrowLeft className="w-3.5 h-3.5 text-[#8A5832]" />
            </button>
          </div>

          {scopedWorkflows.length === 0 ? (
            <div className="h-[290px] flex flex-col items-center justify-center text-center text-xs text-[#7A6354] bg-[#FAF7F2] rounded-2xl border border-dashed border-[#D8C7B5] p-6">
              <p className="font-bold text-[#2B180D]">لا توجد مسارات تقويم مطابقة للقسم المحدد</p>
              <p className="text-[11px] mt-1">اختر «كافة الأقسام» أو أضف اختباراً جديداً في القسم.</p>
            </div>
          ) : (
            <div dir="ltr" className="w-full h-[290px]">
              <ResponsiveContainer width="100%" height="100%" minWidth={0}>
                <BarChart
                  data={stepCompletionChartData}
                  margin={{ top: 12, right: 16, left: 0, bottom: 10 }}
                  barGap={6}
                >
                  <CartesianGrid strokeDasharray="3 3" stroke="#EFE6DC" vertical={false} />
                  <XAxis
                    dataKey="name"
                    tick={{ fill: '#4B3425', fontSize: 11, fontWeight: 700 }}
                    axisLine={{ stroke: '#DDD0C0' }}
                    tickLine={false}
                  />
                  <YAxis
                    domain={[0, 100]}
                    tickFormatter={val => `${val}%`}
                    tick={{ fill: '#6B5344', fontSize: 11 }}
                    axisLine={false}
                    tickLine={false}
                    width={42}
                  />
                  <Tooltip content={<ChartTooltipBox unit="%" />} />
                  <Legend
                    wrapperStyle={{ fontSize: 11, paddingTop: 8 }}
                    formatter={val => <span className="text-[#3E2718] font-bold">{val}</span>}
                  />
                  <Bar
                    dataKey="completionPct"
                    name="تم النشر / منجز (%)"
                    stackId="step"
                    fill="#3A5A40"
                    radius={[0, 0, 0, 0]}
                    maxBarSize={44}
                  />
                  <Bar
                    dataKey="inReviewPct"
                    name="قيد المراجعة (%)"
                    stackId="step"
                    fill="#C89D66"
                    radius={[0, 0, 0, 0]}
                    maxBarSize={44}
                  />
                  <Bar
                    dataKey="revisionPct"
                    name="تحتاج تعديل (%)"
                    stackId="step"
                    fill="#A24838"
                    radius={[6, 6, 0, 0]}
                    maxBarSize={44}
                  />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>

        {/* Overall Step Distribution Donut Chart */}
        <div className="bg-white border border-[#DDD0C0] rounded-3xl p-5 flex flex-col justify-between gap-4">
          <div className="border-b border-[#EFE6DC] pb-3">
            <h4 className="font-black text-sm text-[#2B180D] flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 text-[#8A5832] shrink-0" />
              <span>توزيع حالات خطوات التقويم</span>
            </h4>
            <p className="text-[11px] text-[#6B5344] mt-0.5 tabular-nums">
              إجمالي الخطوات المتتبعة: {workflowStateSummary.total} خطوة
            </p>
          </div>

          <div dir="ltr" className="relative w-full h-[220px]">
            <ResponsiveContainer width="100%" height="100%" minWidth={0}>
              <PieChart>
                <Pie
                  data={workflowStateSummary.pieData}
                  dataKey="value"
                  nameKey="name"
                  cx="50%"
                  cy="50%"
                  innerRadius={58}
                  outerRadius={86}
                  paddingAngle={3}
                  stroke="#FFFFFF"
                  strokeWidth={2}
                >
                  {workflowStateSummary.pieData.map((entry, idx) => (
                    <Cell key={idx} fill={entry.color} />
                  ))}
                </Pie>
                <Tooltip content={<ChartTooltipBox unit=" خطوة" />} />
              </PieChart>
            </ResponsiveContainer>

            {/* Center KPI overlay */}
            <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
              <span className="text-2xl font-black text-[#2B180D] tabular-nums">
                {workflowStateSummary.completionPct}%
              </span>
              <span className="text-[11px] font-bold text-[#6B5344]">نسبة الإنجاز</span>
            </div>
          </div>

          <div className="space-y-2 border-t border-[#EFE6DC] pt-3 text-xs tabular-nums">
            <div className="flex items-center justify-between">
              <span className="flex items-center gap-2 text-[#3E2718] font-bold">
                <span className="w-2.5 h-2.5 rounded-xs bg-[#3A5A40]" />
                <span>تم النشر / مكتمل</span>
              </span>
              <strong className="text-[#3A5A40] font-black">
                {workflowStateSummary.completed} خطوة
              </strong>
            </div>
            <div className="flex items-center justify-between">
              <span className="flex items-center gap-2 text-[#3E2718] font-bold">
                <span className="w-2.5 h-2.5 rounded-xs bg-[#C89D66]" />
                <span>قيد المراجعة</span>
              </span>
              <strong className="text-[#8A5832] font-black">
                {workflowStateSummary.inReview} خطوة
              </strong>
            </div>
            <div className="flex items-center justify-between">
              <span className="flex items-center gap-2 text-[#3E2718] font-bold">
                <span className="w-2.5 h-2.5 rounded-xs bg-[#A24838]" />
                <span>تحتاج تعديل</span>
              </span>
              <strong className="text-[#A24838] font-black">
                {workflowStateSummary.needsRevision} خطوة
              </strong>
            </div>
          </div>
        </div>
      </div>

      {/* Second Row: Held Meetings Count & Timeline Analytics */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5 items-stretch">
        {/* Meetings Count by Type & Status (Held vs Scheduled) */}
        <div className="bg-white border border-[#DDD0C0] rounded-3xl p-5 flex flex-col justify-between gap-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-[#EFE6DC] pb-3">
            <div>
              <h4 className="font-black text-sm text-[#2B180D] flex items-center gap-2">
                <Users className="w-4 h-4 text-[#8A5832] shrink-0" />
                <span>الاجتماعات المنعقدة والمجدولة حسب التصنيف</span>
              </h4>
              <p className="text-[11px] text-[#6B5344] mt-0.5 tabular-nums">
                نسبة انعقاد الاجتماعات:{' '}
                <strong className="text-[#3A5A40]">{meetingsMetrics.executionRatePct}%</strong> · نسبة
                حضور الأعضاء:{' '}
                <strong className="text-[#8A5832]">{meetingsMetrics.attendanceRatePct}%</strong>
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigateTab('meetings')}
              className="px-3 py-1.5 rounded-xl bg-[#FAF7F2] hover:bg-[#FAF0E4] border border-[#D8C7B5] text-[#3E2718] font-bold text-[11px] inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0"
            >
              <span>سجل الاجتماعات</span>
              <ArrowLeft className="w-3.5 h-3.5 text-[#8A5832]" />
            </button>
          </div>

          <div dir="ltr" className="w-full h-[260px]">
            <ResponsiveContainer width="100%" height="100%" minWidth={0}>
              <BarChart
                data={meetingsMetrics.byTypeChartData}
                margin={{ top: 10, right: 16, left: 0, bottom: 8 }}
                barGap={8}
              >
                <CartesianGrid strokeDasharray="3 3" stroke="#EFE6DC" vertical={false} />
                <XAxis
                  dataKey="name"
                  tick={{ fill: '#4B3425', fontSize: 11, fontWeight: 700 }}
                  axisLine={{ stroke: '#DDD0C0' }}
                  tickLine={false}
                />
                <YAxis
                  allowDecimals={false}
                  tick={{ fill: '#6B5344', fontSize: 11 }}
                  axisLine={false}
                  tickLine={false}
                  width={32}
                />
                <Tooltip content={<ChartTooltipBox unit=" اجتماع" />} />
                <Legend
                  wrapperStyle={{ fontSize: 11, paddingTop: 6 }}
                  formatter={val => <span className="text-[#3E2718] font-bold">{val}</span>}
                />
                <Bar
                  dataKey="منعقد_ومعتمد"
                  name="منعقد ومعتمد"
                  fill="#3A5A40"
                  radius={[6, 6, 0, 0]}
                  maxBarSize={42}
                />
                <Bar
                  dataKey="مجدول"
                  name="مجدول (قادم)"
                  fill="#C89D66"
                  radius={[6, 6, 0, 0]}
                  maxBarSize={42}
                />
              </BarChart>
            </ResponsiveContainer>
          </div>

          <div className="grid grid-cols-3 gap-2 pt-2 border-t border-[#EFE6DC] text-center text-xs tabular-nums">
            <div className="p-2.5 rounded-xl bg-[#FAF7F2]">
              <div className="text-base font-black text-[#3A5A40]">
                {meetingsMetrics.totalHeldCount}
              </div>
              <div className="text-[11px] text-[#6B5344]">اجتماع منعقد ومعتمد</div>
            </div>
            <div className="p-2.5 rounded-xl bg-[#FAF7F2]">
              <div className="text-base font-black text-[#8A5832]">
                {meetingsMetrics.totalDecisions}
              </div>
              <div className="text-[11px] text-[#6B5344]">قرار وتوصية موثقة</div>
            </div>
            <div className="p-2.5 rounded-xl bg-[#FAF7F2]">
              <div className="text-base font-black text-[#2B180D]">
                {meetingsMetrics.totalSigned}
              </div>
              <div className="text-[11px] text-[#6B5344]">توقيع اعتماد</div>
            </div>
          </div>
        </div>

        {/* Chronological Meetings Attendance & Decisions ComposedChart */}
        <div className="bg-white border border-[#DDD0C0] rounded-3xl p-5 flex flex-col justify-between gap-4">
          <div className="border-b border-[#EFE6DC] pb-3">
            <h4 className="font-black text-sm text-[#2B180D] flex items-center gap-2">
              <CalendarCheck2 className="w-4 h-4 text-[#3A5A40] shrink-0" />
              <span>السجل الزمني للاجتماعات (الحضور والقرارات والتوقيعات)</span>
            </h4>
            <p className="text-[11px] text-[#6B5344] mt-0.5">
              تتبع مؤشرات الانعقاد والمشاركة لكل اجتماع دوري أو تحكيمي حسب التاريخ
            </p>
          </div>

          {meetingsMetrics.chronologicalChartData.length === 0 ? (
            <div className="h-[260px] flex flex-col items-center justify-center text-center text-xs text-[#7A6354] bg-[#FAF7F2] rounded-2xl border border-dashed border-[#D8C7B5] p-6">
              <p className="font-bold text-[#2B180D]">لا توجد اجتماعات مسجلة ضمن هذا التصنيف</p>
              <button
                type="button"
                onClick={() => onNavigateTab('meetings')}
                className="mt-3 px-4 py-2 rounded-xl bg-[#3E2718] text-white text-xs font-bold cursor-pointer"
              >
                إضافة اجتماع جديد
              </button>
            </div>
          ) : (
            <div dir="ltr" className="w-full h-[260px]">
              <ResponsiveContainer width="100%" height="100%" minWidth={0}>
                <ComposedChart
                  data={meetingsMetrics.chronologicalChartData}
                  margin={{ top: 10, right: 16, left: 0, bottom: 8 }}
                >
                  <CartesianGrid strokeDasharray="3 3" stroke="#EFE6DC" vertical={false} />
                  <XAxis
                    dataKey="name"
                    tick={{ fill: '#4B3425', fontSize: 11, fontWeight: 700 }}
                    axisLine={{ stroke: '#DDD0C0' }}
                    tickLine={false}
                  />
                  <YAxis
                    allowDecimals={false}
                    tick={{ fill: '#6B5344', fontSize: 11 }}
                    axisLine={false}
                    tickLine={false}
                    width={32}
                  />
                  <Tooltip content={<ChartTooltipBox />} />
                  <Legend
                    wrapperStyle={{ fontSize: 11, paddingTop: 6 }}
                    formatter={val => <span className="text-[#3E2718] font-bold">{val}</span>}
                  />
                  <Bar
                    dataKey="الحاضرون"
                    name="الأعضاء الحاضرون"
                    fill="#3E2718"
                    radius={[5, 5, 0, 0]}
                    maxBarSize={28}
                  />
                  <Bar
                    dataKey="القرارات"
                    name="القرارات المعتمدة"
                    fill="#8A5832"
                    radius={[5, 5, 0, 0]}
                    maxBarSize={28}
                  />
                  <Line
                    type="monotone"
                    dataKey="التوقيعات"
                    name="التوقيعات المنجزة"
                    stroke="#3A5A40"
                    strokeWidth={2.5}
                    dot={{ r: 4, fill: '#3A5A40', strokeWidth: 2, stroke: '#FFFFFF' }}
                  />
                </ComposedChart>
              </ResponsiveContainer>
            </div>
          )}

          {/* Recent Meetings Quick Summary List (clean hairline table) */}
          <div className="border-t border-[#EFE6DC] pt-3 space-y-1.5 text-xs">
            {filteredMeetings.slice(0, 3).map(m => (
              <div
                key={m.id}
                className="flex items-center justify-between gap-3 py-1.5 border-b border-[#F3ECE4] last:border-b-0"
              >
                <div className="min-w-0">
                  <div className="font-bold text-[#2B180D] truncate">{m.title}</div>
                  <div className="text-[11px] text-[#6B5344] tabular-nums">
                    {m.date} · {m.meetingType} · {m.teamMembers.filter(t => t.attended).length} عضو
                  </div>
                </div>
                <span
                  className={`text-[11px] font-black shrink-0 whitespace-nowrap ${
                    m.status === 'معتمد'
                      ? 'text-[#3A5A40]'
                      : m.status === 'منعقد'
                      ? 'text-[#8A5832]'
                      : 'text-[#6B5344]'
                  }`}
                >
                  {m.status}
                </span>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Chair Decision Compliance Evaluation Performance Row */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5 items-stretch">
        {/* Compliance Score per Meeting BarChart */}
        <div className="lg:col-span-2 bg-white border border-[#DDD0C0] rounded-3xl p-5 flex flex-col justify-between gap-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-[#EFE6DC] pb-3">
            <div>
              <h4 className="font-black text-sm text-[#2B180D] flex items-center gap-2">
                <Award className="w-4 h-4 text-[#8A5832] shrink-0" />
                <span>أداء جودة الالتزام بقرارات الاجتماعات (تقييم رئيس فريق التقويم)</span>
              </h4>
              <p className="text-[11px] text-[#6B5344] mt-0.5 tabular-nums">
                متوسط الأداء العام:{' '}
                <strong className="text-[#3A5A40]">
                  {decisionComplianceAnalytics.evaluatedCount > 0
                    ? `${decisionComplianceAnalytics.averageCompliancePct}%`
                    : '—'}
                </strong>{' '}
                · متوسط التقييم:{' '}
                <strong className="text-[#8A5832]">
                  {decisionComplianceAnalytics.evaluatedCount > 0
                    ? `${decisionComplianceAnalytics.averageStars} / 5 نجوم`
                    : '—'}
                </strong>{' '}
                · عبر {decisionComplianceAnalytics.evaluatedCount} اجتماع مقيّم
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigateTab('meetings')}
              className="px-3 py-1.5 rounded-xl bg-[#FAF7F2] hover:bg-[#FAF0E4] border border-[#D8C7B5] text-[#3E2718] font-bold text-[11px] inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0"
            >
              <span>تقييم التزام الاجتماعات</span>
              <ArrowLeft className="w-3.5 h-3.5 text-[#8A5832]" />
            </button>
          </div>

          {decisionComplianceAnalytics.chartData.length === 0 ? (
            <div className="h-[240px] flex flex-col items-center justify-center text-center text-xs text-[#7A6354] bg-[#FAF7F2] rounded-2xl border border-dashed border-[#D8C7B5] p-6">
              <p className="font-bold text-[#2B180D]">
                لا توجد تقييمات التزام مسجلة للاجتماعات ضمن التصفية الحالية
              </p>
              <button
                type="button"
                onClick={() => onNavigateTab('meetings')}
                className="mt-3 px-4 py-2 rounded-xl bg-[#3E2718] text-white text-xs font-bold cursor-pointer"
              >
                فتح اللقاءات والاجتماعات لتقييم الالتزام
              </button>
            </div>
          ) : (
            <div dir="ltr" className="w-full h-[240px]">
              <ResponsiveContainer width="100%" height="100%" minWidth={0}>
                <BarChart
                  data={decisionComplianceAnalytics.chartData}
                  margin={{ top: 12, right: 16, left: 0, bottom: 8 }}
                >
                  <CartesianGrid strokeDasharray="3 3" stroke="#EFE6DC" vertical={false} />
                  <XAxis
                    dataKey="name"
                    tick={{ fill: '#4B3425', fontSize: 11, fontWeight: 700 }}
                    axisLine={{ stroke: '#DDD0C0' }}
                    tickLine={false}
                  />
                  <YAxis
                    domain={[0, 100]}
                    tickFormatter={val => `${val}%`}
                    tick={{ fill: '#6B5344', fontSize: 11 }}
                    axisLine={false}
                    tickLine={false}
                    width={42}
                  />
                  <Tooltip content={<ChartTooltipBox unit="%" />} />
                  <ReferenceLine
                    y={80}
                    stroke="#8A5832"
                    strokeDasharray="4 4"
                    label={{
                      value: 'المستهدف 80%',
                      position: 'insideTopRight',
                      fill: '#8A5832',
                      fontSize: 10
                    }}
                  />
                  <Bar
                    dataKey="نسبة_الالتزام"
                    name="نسبة الالتزام بالقرارات"
                    radius={[6, 6, 0, 0]}
                    maxBarSize={46}
                  >
                    {decisionComplianceAnalytics.chartData.map((entry, idx) => (
                      <Cell
                        key={idx}
                        fill={
                          entry.نسبة_الالتزام >= 85
                            ? '#3A5A40'
                            : entry.نسبة_الالتزام >= 70
                            ? '#C89D66'
                            : '#A24838'
                        }
                      />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>

        {/* Decision Compliance Status Breakdown & Chair Score Card */}
        <div className="bg-white border border-[#DDD0C0] rounded-3xl p-5 flex flex-col justify-between gap-4">
          <div className="border-b border-[#EFE6DC] pb-3">
            <h4 className="font-black text-sm text-[#2B180D] flex items-center gap-2">
              <Star className="w-4 h-4 fill-[#C89D66] text-[#8A5832] shrink-0" />
              <span>ملخص جودة الالتزام بالقرارات</span>
            </h4>
            <p className="text-[11px] text-[#6B5344] mt-0.5 tabular-nums">
              قرارات مقيّمة: {decisionComplianceAnalytics.totalEvaluatedDecisions} قرار
            </p>
          </div>

          {/* Highlighted Overall Average Box */}
          <div className="p-4 rounded-2xl bg-[#FAF7F2] border border-[#E6DACD] flex items-center justify-between gap-3 tabular-nums">
            <div>
              <div className="text-[11px] font-bold text-[#6B5344]">متوسط الأداء الكلي</div>
              <div className="text-3xl font-black text-[#3A5A40] mt-0.5">
                {decisionComplianceAnalytics.evaluatedCount > 0
                  ? `${decisionComplianceAnalytics.averageCompliancePct}%`
                  : '—'}
              </div>
            </div>
            <div className="text-left space-y-1">
              <div className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-white border border-[#D8C7B5] font-black text-xs text-[#2B180D]">
                <Star className="w-3.5 h-3.5 fill-[#C89D66] text-[#8A5832]" />
                <span>
                  {decisionComplianceAnalytics.evaluatedCount > 0
                    ? `${decisionComplianceAnalytics.averageStars} / 5`
                    : '—'}
                </span>
              </div>
              <div className="text-[10px] text-[#6B5344]">اعتماد رئيس فريق التقويم</div>
            </div>
          </div>

          {/* Decision Execution Tiers */}
          <div className="space-y-2 text-xs tabular-nums">
            <div className="flex items-center justify-between">
              <span className="flex items-center gap-2 text-[#3E2718] font-bold">
                <span className="w-2.5 h-2.5 rounded-xs bg-[#3A5A40]" />
                <span>قرارات منفذة بالكامل</span>
              </span>
              <strong className="font-black text-[#3A5A40]">
                {decisionComplianceAnalytics.fullyExecutedCount}
              </strong>
            </div>
            <div className="flex items-center justify-between">
              <span className="flex items-center gap-2 text-[#3E2718] font-bold">
                <span className="w-2.5 h-2.5 rounded-xs bg-[#C89D66]" />
                <span>قيد التنفيذ</span>
              </span>
              <strong className="font-black text-[#8A5832]">
                {decisionComplianceAnalytics.inProgressCount}
              </strong>
            </div>
            <div className="flex items-center justify-between">
              <span className="flex items-center gap-2 text-[#3E2718] font-bold">
                <span className="w-2.5 h-2.5 rounded-xs bg-[#A24838]" />
                <span>متعثرة / تحتاج متابعة</span>
              </span>
              <strong className="font-black text-[#A24838]">
                {decisionComplianceAnalytics.needsFollowupCount}
              </strong>
            </div>
          </div>

          {/* Latest Evaluated Meetings */}
          <div className="border-t border-[#EFE6DC] pt-3 space-y-1.5 text-xs">
            {decisionComplianceAnalytics.evaluatedMeetings.length === 0 ? (
              <div className="text-[11px] text-[#7A6354] text-center py-2">
                لم يتم اعتماد أي تقييم التزام حتى الآن.
              </div>
            ) : (
              [...decisionComplianceAnalytics.evaluatedMeetings]
                .reverse()
                .slice(0, 3)
                .map(m => (
                  <div
                    key={m.id}
                    className="flex items-center justify-between gap-2 py-1 border-b border-[#F3ECE4] last:border-b-0"
                  >
                    <div className="min-w-0">
                      <div className="font-bold text-[#2B180D] truncate">{m.title}</div>
                      <div className="text-[10px] text-[#6B5344] truncate">
                        {m.decisionComplianceEval?.evaluatorName} · {m.decisionComplianceEval?.evaluatedAt}
                      </div>
                    </div>
                    <span className="font-black text-[11px] text-[#3A5A40] tabular-nums shrink-0">
                      {m.decisionComplianceEval?.overallScore}%
                    </span>
                  </div>
                ))
            )}
          </div>
        </div>
      </div>

      {/* Fourth Row: Criteria Effectiveness & Official Forms Status + Workflow Summary Table */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5 items-stretch">
        {/* Acceptance Criteria Effectiveness Score BarChart */}
        <div className="lg:col-span-2 bg-white border border-[#DDD0C0] rounded-3xl p-5 flex flex-col justify-between gap-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-[#EFE6DC] pb-3">
            <div>
              <h4 className="font-black text-sm text-[#2B180D] flex items-center gap-2">
                <ShieldCheck className="w-4 h-4 text-[#3A5A40] shrink-0" />
                <span>درجة فاعلية أدوات التقويم وفق معايير القبول (%)</span>
              </h4>
              <p className="text-[11px] text-[#6B5344] mt-0.5">
                مقارنة درجة الفاعلية لكل أداة تقويم مع حد الجاهزية المعتمد (80%)
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigateTab('acceptance')}
              className="px-3 py-1.5 rounded-xl bg-[#FAF7F2] hover:bg-[#FAF0E4] border border-[#D8C7B5] text-[#3E2718] font-bold text-[11px] inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0"
            >
              <span>مراجعة المعايير</span>
              <ArrowLeft className="w-3.5 h-3.5 text-[#8A5832]" />
            </button>
          </div>

          {criteriaChartData.length === 0 ? (
            <div className="h-[240px] flex items-center justify-center text-xs text-[#7A6354] bg-[#FAF7F2] rounded-2xl border border-dashed border-[#D8C7B5]">
              لا توجد مراجعات معايير قبول مسجلة لهذا القسم.
            </div>
          ) : (
            <div dir="ltr" className="w-full h-[240px]">
              <ResponsiveContainer width="100%" height="100%" minWidth={0}>
                <BarChart
                  data={criteriaChartData}
                  margin={{ top: 12, right: 16, left: 0, bottom: 8 }}
                >
                  <CartesianGrid strokeDasharray="3 3" stroke="#EFE6DC" vertical={false} />
                  <XAxis
                    dataKey="name"
                    tick={{ fill: '#4B3425', fontSize: 11, fontWeight: 700 }}
                    axisLine={{ stroke: '#DDD0C0' }}
                    tickLine={false}
                  />
                  <YAxis
                    domain={[0, 100]}
                    tickFormatter={val => `${val}%`}
                    tick={{ fill: '#6B5344', fontSize: 11 }}
                    axisLine={false}
                    tickLine={false}
                    width={42}
                  />
                  <Tooltip content={<ChartTooltipBox unit="%" />} />
                  <ReferenceLine
                    y={80}
                    stroke="#8A5832"
                    strokeDasharray="4 4"
                    label={{
                      value: 'الحد الأدنى 80%',
                      position: 'insideTopRight',
                      fill: '#8A5832',
                      fontSize: 10
                    }}
                  />
                  <Bar
                    dataKey="الفاعلية"
                    name="نسبة الفاعلية"
                    radius={[6, 6, 0, 0]}
                    maxBarSize={46}
                  >
                    {criteriaChartData.map((item, idx) => (
                      <Cell
                        key={idx}
                        fill={
                          item.الفاعلية >= 85
                            ? '#3A5A40'
                            : item.الفاعلية >= 70
                            ? '#C89D66'
                            : '#A24838'
                        }
                      />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>

        {/* Official Drive Forms Readiness Donut */}
        <div className="bg-white border border-[#DDD0C0] rounded-3xl p-5 flex flex-col justify-between gap-4">
          <div className="flex items-center justify-between gap-2 border-b border-[#EFE6DC] pb-3">
            <div>
              <h4 className="font-black text-sm text-[#2B180D] flex items-center gap-2">
                <FileSpreadsheet className="w-4 h-4 text-[#8A5832] shrink-0" />
                <span>حالة النماذج الرسمية</span>
              </h4>
              <p className="text-[11px] text-[#6B5344] mt-0.5 tabular-nums">
                إجمالي السجلات: {formsAnalytics.total} نموذج
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigateTab('forms')}
              className="text-[11px] font-bold text-[#8A5832] hover:underline cursor-pointer whitespace-nowrap shrink-0"
            >
              فتح النماذج
            </button>
          </div>

          <div dir="ltr" className="relative w-full h-[185px]">
            <ResponsiveContainer width="100%" height="100%" minWidth={0}>
              <PieChart>
                <Pie
                  data={formsAnalytics.statusChart}
                  dataKey="value"
                  nameKey="name"
                  cx="50%"
                  cy="50%"
                  innerRadius={48}
                  outerRadius={74}
                  paddingAngle={3}
                  stroke="#FFFFFF"
                  strokeWidth={2}
                >
                  {formsAnalytics.statusChart.map((entry, idx) => (
                    <Cell key={idx} fill={entry.color} />
                  ))}
                </Pie>
                <Tooltip content={<ChartTooltipBox unit=" نموذج" />} />
              </PieChart>
            </ResponsiveContainer>
            <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center tabular-nums">
              <span className="text-xl font-black text-[#2B180D]">{formsAnalytics.total}</span>
              <span className="text-[10px] font-bold text-[#6B5344]">نموذج</span>
            </div>
          </div>

          <div className="space-y-1.5 border-t border-[#EFE6DC] pt-3 text-xs tabular-nums">
            <div className="flex items-center justify-between">
              <span className="flex items-center gap-2 text-[#3E2718]">
                <span className="w-2.5 h-2.5 rounded-xs bg-[#3A5A40]" />
                <span>معتمد</span>
              </span>
              <strong className="font-black text-[#3A5A40]">{formsAnalytics.approved}</strong>
            </div>
            <div className="flex items-center justify-between">
              <span className="flex items-center gap-2 text-[#3E2718]">
                <span className="w-2.5 h-2.5 rounded-xs bg-[#8A5832]" />
                <span>قيد المراجعة</span>
              </span>
              <strong className="font-black text-[#8A5832]">{formsAnalytics.inReview}</strong>
            </div>
            <div className="flex items-center justify-between">
              <span className="flex items-center gap-2 text-[#3E2718]">
                <span className="w-2.5 h-2.5 rounded-xs bg-[#9C8A7C]" />
                <span>مسودة</span>
              </span>
              <strong className="font-black text-[#6B5344]">{formsAnalytics.draft}</strong>
            </div>
          </div>
        </div>
      </div>

      {/* High-Density Workflow Completion Breakdown Table */}
      <div className="bg-white border border-[#DDD0C0] rounded-3xl overflow-hidden">
        <div className="px-5 py-4 border-b border-[#EFE6DC] flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div>
            <h4 className="font-black text-sm text-[#2B180D]">
              جدول تفاصيل إنجاز مسارات التقويم
            </h4>
            <p className="text-[11px] text-[#6B5344]">
              تفصيل نسب الإنجاز لكل اختبار أو مسار تقويم محفوظ في قاعدة البيانات
            </p>
          </div>
          <button
            type="button"
            onClick={() => onNavigateTab('workflow')}
            className="px-3.5 py-2 rounded-xl bg-[#3E2718] hover:bg-[#2B1B10] text-[#FAF7F2] font-bold text-xs inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0"
          >
            <span>تحديث الخطوات على اللوحة</span>
            <ArrowLeft className="w-3.5 h-3.5 text-[#E2B77D]" />
          </button>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-right border-collapse">
            <thead>
              <tr className="border-b border-[#E6DACD] bg-[#FAF7F2] text-[11px] font-bold text-[#6D5545]">
                <th className="py-2.5 px-4">المسار / الاختبار</th>
                <th className="py-2.5 px-4">القسم والرمز</th>
                <th className="py-2.5 px-4 text-center">الخطوات المنجزة</th>
                <th className="py-2.5 px-4">نسبة الإنجاز</th>
                <th className="py-2.5 px-4 text-center">القرار الحالي</th>
                <th className="py-2.5 px-4 text-center">آخر تحديث</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#EFE6DC] text-xs">
              {scopedWorkflows.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-8 text-center text-[#7A6354]">
                    لا توجد مسارات مطابقة للتصفية الحالية.
                  </td>
                </tr>
              ) : (
                scopedWorkflows.map(wf => {
                  const doneCount = wf.steps.filter(s => s.status === 'completed').length;
                  const totalSteps = wf.steps.length || 5;
                  const pct = Math.round((doneCount / totalSteps) * 100);
                  const deptLabel =
                    departments.find(d => d.id === wf.departmentId)?.name || wf.departmentId;
                  const statusLabel =
                    wf.finalDecision === 'approved_published'
                      ? 'تم النشر'
                      : wf.finalDecision === 'returned_for_revision'
                      ? 'تحتاج تعديل'
                      : 'قيد المراجعة';
                  const statusCls =
                    wf.finalDecision === 'approved_published'
                      ? 'text-[#3A5A40]'
                      : wf.finalDecision === 'returned_for_revision'
                      ? 'text-[#A24838]'
                      : 'text-[#8A5832]';

                  return (
                    <tr key={wf.id} className="hover:bg-[#FAF7F2]/60 transition-colors">
                      <td className="py-2.5 px-4 font-bold text-[#2B180D]">{wf.examTitle}</td>
                      <td className="py-2.5 px-4 text-[#6B5344]">
                        {deptLabel} · <span className="font-mono font-bold">{wf.courseCode}</span>
                      </td>
                      <td className="py-2.5 px-4 text-center font-bold tabular-nums">
                        {doneCount} / {totalSteps}
                      </td>
                      <td className="py-2.5 px-4 min-w-[160px]">
                        <div className="flex items-center gap-2 tabular-nums">
                          <div className="flex-1 h-2 rounded-full bg-[#EFE6DC] overflow-hidden">
                            <div
                              className="h-full bg-[#3A5A40] transition-all"
                              style={{ width: `${pct}%` }}
                            />
                          </div>
                          <span className="font-black text-[#2B180D] w-9 text-left">{pct}%</span>
                        </div>
                      </td>
                      <td className={`py-2.5 px-4 text-center font-black ${statusCls}`}>
                        {statusLabel}
                      </td>
                      <td className="py-2.5 px-4 text-center font-mono text-[#6B5344] tabular-nums">
                        {wf.updatedAt}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Student Results & Specialty Pass Rates Recharts Analytics */}
      <div className="bg-white border border-[#DDD0C0] rounded-3xl p-5">
        <SpecialtyResultsRecharts departmentId={deptFilter} />
      </div>

      {/* Drive Pack Dedicated Evaluation Sections Summary Cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="bg-white border border-[#DDD0C0] rounded-3xl p-5 flex flex-col justify-between gap-3">
          <div className="flex items-center justify-between gap-2">
            <span className="font-black text-sm text-[#2B180D] flex items-center gap-2">
              <BookOpen className="w-4 h-4 text-[#8A5832]" />
              <span>ملف المدرب الكامل</span>
            </span>
            <span className="text-lg font-black text-[#8A5832] tabular-nums">
              {trainerPortfolios.length} سجل
            </span>
          </div>
          <p className="text-[11px] text-[#6B5344]">
            بطاقات المدرب، كشوف التحضير والحضور لـ 8 أسابيع، مصفوفة استراتيجيات التدريب (14×6)، والمنهج التفصيلي.
          </p>
          <button
            type="button"
            onClick={() => onNavigateTab('trainer_portfolio')}
            className="px-3.5 py-2 rounded-xl bg-[#FAF7F2] hover:bg-[#FAF0E4] border border-[#D8C7B5] text-[#3E2718] font-bold text-xs inline-flex items-center justify-between cursor-pointer"
          >
            <span>فتح قسم ملف المدرب الكامل</span>
            <ArrowLeft className="w-3.5 h-3.5 text-[#8A5832]" />
          </button>
        </div>

        <div className="bg-white border border-[#DDD0C0] rounded-3xl p-5 flex flex-col justify-between gap-3">
          <div className="flex items-center justify-between gap-2">
            <span className="font-black text-sm text-[#2B180D] flex items-center gap-2">
              <MessageSquare className="w-4 h-4 text-[#8A5832]" />
              <span>ملاحظات المتدربين وأصحاب العمل</span>
            </span>
            <span className="text-lg font-black text-[#8A5832] tabular-nums">
              {stakeholderFeedbacks.length} تقرير
            </span>
          </div>
          <p className="text-[11px] text-[#6B5344]">
            تحليل الاستبانات وتطبيق قاعدة التدخل العاجل (≤ 2.5)، ملاحظات 7 جهات عمل، وسجل قرارات التعديل.
          </p>
          <button
            type="button"
            onClick={() => onNavigateTab('stakeholder_feedback')}
            className="px-3.5 py-2 rounded-xl bg-[#FAF7F2] hover:bg-[#FAF0E4] border border-[#D8C7B5] text-[#3E2718] font-bold text-xs inline-flex items-center justify-between cursor-pointer"
          >
            <span>فتح قسم الملاحظات والتعديلات</span>
            <ArrowLeft className="w-3.5 h-3.5 text-[#8A5832]" />
          </button>
        </div>

        <div className="bg-white border border-[#DDD0C0] rounded-3xl p-5 flex flex-col justify-between gap-3">
          <div className="flex items-center justify-between gap-2">
            <span className="font-black text-sm text-[#2B180D] flex items-center gap-2">
              <GraduationCap className="w-4 h-4 text-[#3A5A40]" />
              <span>مسارات وملاحظات الخريجين</span>
            </span>
            <span className="text-lg font-black text-[#3A5A40] tabular-nums">
              {graduateTracks.length} خريج
            </span>
          </div>
          <p className="text-[11px] text-[#6B5344]">
            تتبع المسارات الأربعة (البكالوريوس، التوظيف، العمل الحر، التحسين الوظيفي) ومؤشرات المواءمة.
          </p>
          <button
            type="button"
            onClick={() => onNavigateTab('graduate_tracks')}
            className="px-3.5 py-2 rounded-xl bg-[#FAF7F2] hover:bg-[#FAF0E4] border border-[#D8C7B5] text-[#3E2718] font-bold text-xs inline-flex items-center justify-between cursor-pointer"
          >
            <span>فتح قسم مسارات الخريجين</span>
            <ArrowLeft className="w-3.5 h-3.5 text-[#3A5A40]" />
          </button>
        </div>
      </div>

      {isPdfReportOpen && (
        <EvaluationDashboardReportModal
          snapshot={exportSnapshot}
          deptFilter={deptFilter}
          onClose={() => setIsPdfReportOpen(false)}
          onExcelExported={fileName => {
            setExportFeedbackBanner(`تم تصدير تقرير الإحصائيات بنجاح إلى ملف Excel (${fileName}).`);
            setTimeout(() => setExportFeedbackBanner(''), 5000);
          }}
        />
      )}
    </div>
  );
};
