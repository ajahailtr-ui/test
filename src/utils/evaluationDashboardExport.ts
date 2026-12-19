import * as XLSX from 'xlsx';
import { DepartmentInfo } from '../data/initialData';
import {
  ArchivedMeetingRecord,
  EvaluationCriteriaReview,
  EvaluationFormRecord,
  EvaluationMeeting,
  EvaluationWorkflowRecord
} from '../types';
import { getMeetingDepartmentLabel } from './meetingArchiving';

export interface StepCompletionStatRow {
  stepNumber: number;
  name: string;
  fullTitle: string;
  completionPct: number;
  inReviewPct: number;
  revisionPct: number;
  completedCount: number;
  inReviewCount: number;
  needsRevisionCount: number;
  totalCount: number;
}

export interface EvaluationDashboardExportSnapshot {
  academicTerm: string;
  deptFilterLabel: string;
  meetingTypeLabel: string;
  exportedAt: string;
  exportedBy: string;
  departments: DepartmentInfo[];
  workflowStateSummary: {
    completed: number;
    inReview: number;
    needsRevision: number;
    total: number;
    completionPct: number;
  };
  stepCompletionChartData: StepCompletionStatRow[];
  scopedWorkflows: EvaluationWorkflowRecord[];
  meetingsMetrics: {
    approvedCount: number;
    activeHeldCount: number;
    scheduledCount: number;
    totalHeldCount: number;
    totalCount: number;
    executionRatePct: number;
    totalDecisions: number;
    totalSigned: number;
    attendanceRatePct: number;
  };
  filteredMeetings: Array<EvaluationMeeting | ArchivedMeetingRecord>;
  archivedMeetingsCount: number;
  decisionComplianceAnalytics: {
    evaluatedCount: number;
    totalMeetings: number;
    averageCompliancePct: number;
    averageStars: number;
    totalEvaluatedDecisions: number;
    fullyExecutedCount: number;
    inProgressCount: number;
    needsFollowupCount: number;
  };
  filteredCriteriaReviews: EvaluationCriteriaReview[];
  avgCriteriaScore: number;
  readyCriteriaCount: number;
  formsAnalytics: {
    total: number;
    approved: number;
    inReview: number;
    draft: number;
  };
  filteredForms: EvaluationFormRecord[];
  filteredSubmissionsCount: number;
}

function applyRtlAndWidths(ws: XLSX.WorkSheet, widths: number[]) {
  ws['!views'] = [{ rightToLeft: true }];
  ws['!cols'] = widths.map(wch => ({ wch }));
}

export function exportEvaluationDashboardToExcel(
  snapshot: EvaluationDashboardExportSnapshot
): string {
  const wb = XLSX.utils.book_new();
  wb.Workbook = { Views: [{ RTL: true }] };

  const {
    academicTerm,
    deptFilterLabel,
    meetingTypeLabel,
    exportedAt,
    exportedBy,
    departments,
    workflowStateSummary,
    stepCompletionChartData,
    scopedWorkflows,
    meetingsMetrics,
    filteredMeetings,
    archivedMeetingsCount,
    decisionComplianceAnalytics,
    filteredCriteriaReviews,
    avgCriteriaScore,
    readyCriteriaCount,
    formsAnalytics,
    filteredForms,
    filteredSubmissionsCount
  } = snapshot;

  // Sheet 1: Executive Summary KPIs
  const summaryRows = [
    {
      البند: 'الجهة / المؤسسة',
      القيمة: 'معهد أجا العالي للتدريب — منظومة عمليات التقويم',
      التفاصيل: academicTerm
    },
    {
      البند: 'نطاق القسم / التخصص',
      القيمة: deptFilterLabel,
      التفاصيل: `نوع الاجتماعات: ${meetingTypeLabel}`
    },
    {
      البند: 'تاريخ ووقت التصدير',
      القيمة: exportedAt,
      التفاصيل: `المُصدِّر: ${exportedBy}`
    },
    {
      البند: 'نسبة إنجاز خطوات التقويم الخمس',
      القيمة: `${workflowStateSummary.completionPct}%`,
      التفاصيل: `${workflowStateSummary.completed} مكتملة · ${workflowStateSummary.inReview} قيد المراجعة · ${workflowStateSummary.needsRevision} تحتاج تعديل (إجمالي ${workflowStateSummary.total} خطوة)`
    },
    {
      البند: 'الاجتماعات المنعقدة والمعتمدة',
      القيمة: `${meetingsMetrics.totalHeldCount} من ${meetingsMetrics.totalCount}`,
      التفاصيل: `نسبة الانعقاد: ${meetingsMetrics.executionRatePct}% · معتمد: ${meetingsMetrics.approvedCount} · مجدول: ${meetingsMetrics.scheduledCount} · إجمالي المؤرشف بالنظام: ${archivedMeetingsCount}`
    },
    {
      البند: 'نسبة حضور الأعضاء والقرارات',
      القيمة: `${meetingsMetrics.attendanceRatePct}%`,
      التفاصيل: `إجمالي القرارات: ${meetingsMetrics.totalDecisions} · إجمالي التوقيعات: ${meetingsMetrics.totalSigned}`
    },
    {
      البند: 'متوسط الالتزام بالقرارات (تقييم رئيس فريق التقويم)',
      القيمة:
        decisionComplianceAnalytics.evaluatedCount > 0
          ? `${decisionComplianceAnalytics.averageCompliancePct}% (${decisionComplianceAnalytics.averageStars} / 5)`
          : 'لا يوجد تقييم مسجل بعد',
      التفاصيل: `اجتماعات مقيّمة: ${decisionComplianceAnalytics.evaluatedCount}/${decisionComplianceAnalytics.totalMeetings} · منفذ بالكامل: ${decisionComplianceAnalytics.fullyExecutedCount} · قيد التنفيذ: ${decisionComplianceAnalytics.inProgressCount} · متعثر: ${decisionComplianceAnalytics.needsFollowupCount}`
    },
    {
      البند: 'متوسط فاعلية أدوات التقويم (معايير القبول)',
      القيمة: `${avgCriteriaScore}%`,
      التفاصيل: `${readyCriteriaCount} أداة جاهزة ومعتمدة من إجمالي ${filteredCriteriaReviews.length}`
    },
    {
      البند: 'النماذج الرسمية وسجل الرصد',
      القيمة: `${formsAnalytics.approved} معتمد من ${formsAnalytics.total}`,
      التفاصيل: `قيد المراجعة: ${formsAnalytics.inReview} · مسودة: ${formsAnalytics.draft} · نتائج اختبارات مرصودة: ${filteredSubmissionsCount}`
    }
  ];
  const wsSummary = XLSX.utils.json_to_sheet(summaryRows);
  applyRtlAndWidths(wsSummary, [42, 30, 68]);
  XLSX.utils.book_append_sheet(wb, wsSummary, 'ملخص_المؤشرات_العام');

  // Sheet 2: Workflow Steps & Pipelines
  const stepRows = stepCompletionChartData.map(step => ({
    رقم_الخطوة: step.stepNumber,
    المرحلة: step.fullTitle,
    نسبة_الإنجاز_مئوية: `${step.completionPct}%`,
    تم_النشر_مكتمل: step.completedCount,
    قيد_المراجعة: step.inReviewCount,
    تحتاج_تعديل: step.needsRevisionCount,
    إجمالي_المسارات: step.totalCount
  }));
  const workflowDetailRows = scopedWorkflows.map(wf => {
    const doneCount = wf.steps.filter(s => s.status === 'completed').length;
    const totalSteps = wf.steps.length || 5;
    const pct = Math.round((doneCount / totalSteps) * 100);
    const deptName = departments.find(d => d.id === wf.departmentId)?.name || wf.departmentId;
    const decisionText =
      wf.finalDecision === 'approved_published'
        ? 'تم النشر'
        : wf.finalDecision === 'returned_for_revision'
        ? 'تحتاج تعديل'
        : 'قيد المراجعة';
    return {
      المسار_أو_الاختبار: wf.examTitle,
      القسم: deptName,
      الرمز: wf.courseCode,
      الخطوات_المنجزة: `${doneCount} / ${totalSteps}`,
      نسبة_الإنجاز: `${pct}%`,
      القرار_الحالي: decisionText,
      آخر_تحديث: wf.updatedAt
    };
  });

  const wsSteps = XLSX.utils.json_to_sheet(
    stepRows.length > 0 ? stepRows : [{ ملاحظة: 'لا توجد بيانات خطوات متاحة' }]
  );
  if (workflowDetailRows.length > 0) {
    XLSX.utils.sheet_add_aoa(wsSteps, [[]], { origin: -1 });
    XLSX.utils.sheet_add_aoa(wsSteps, [['تفاصيل مسارات الاختبارات والتقويم']], { origin: -1 });
    XLSX.utils.sheet_add_json(wsSteps, workflowDetailRows, { origin: -1 });
  }
  applyRtlAndWidths(wsSteps, [36, 26, 18, 18, 16, 18, 18]);
  XLSX.utils.book_append_sheet(wb, wsSteps, 'خطوات_ومسارات_التقويم');

  // Sheet 3: Meetings & Decision Compliance
  const meetingRows = filteredMeetings.map((m, idx) => {
    const members = m.teamMembers || [];
    const attended = members.filter(t => t.attended).length;
    const signedCount = (m.signatures || []).filter(s => s.signed).length;
    const isArchived = 'archivedAt' in m;
    const evalObj = m.decisionComplianceEval;
    return {
      م: idx + 1,
      عنوان_الاجتماع: m.title,
      النوع: m.meetingType,
      القسم: getMeetingDepartmentLabel(m, departments),
      التاريخ: m.date,
      الحالة: m.status,
      السجل: isArchived ? `مؤرشف (${m.archivedAt.slice(0, 10)})` : 'نشط',
      الحضور: `${attended} / ${members.length}`,
      عدد_القرارات: (m.decisions || []).length,
      التوقيعات: `${signedCount} / ${(m.signatures || []).length}`,
      نسبة_الالتزام_بالقرارات: evalObj ? `${evalObj.overallScore}%` : 'غير مقيّم',
      تقييم_النجوم: evalObj ? `${evalObj.averageStars} / 5` : '—',
      المقيّم_المعتمد: evalObj ? `${evalObj.evaluatorName} (${evalObj.evaluatorRole})` : '—',
      تاريخ_التقييم: evalObj?.evaluatedAt || '—',
      ملاحظات_التقييم: evalObj?.summaryNotes || ''
    };
  });
  const wsMeetings = XLSX.utils.json_to_sheet(
    meetingRows.length > 0 ? meetingRows : [{ ملاحظة: 'لا توجد اجتماعات مطابقة للتصفية الحالية' }]
  );
  applyRtlAndWidths(wsMeetings, [6, 38, 16, 24, 14, 12, 20, 12, 14, 12, 20, 14, 28, 14, 36]);
  XLSX.utils.book_append_sheet(wb, wsMeetings, 'الاجتماعات_والالتزام');

  // Sheet 4: Acceptance Criteria Reviews
  const criteriaRows = filteredCriteriaReviews.map((r, idx) => {
    const deptName =
      r.departmentId === 'all'
        ? 'عام (كافة الأقسام)'
        : departments.find(d => d.id === r.departmentId)?.name || r.departmentId;
    return {
      م: idx + 1,
      الأداة_أو_الاختبار: r.toolName,
      التصنيف: r.toolCategory,
      القسم: deptName,
      المؤشر: r.indicatorCode,
      درجة_الفاعلية: `${r.effectivenessScore}%`,
      حالة_الجاهزية: r.readinessStatus,
      المراجع: r.reviewerName,
      تاريخ_المراجعة: r.reviewDate
    };
  });
  const wsCriteria = XLSX.utils.json_to_sheet(
    criteriaRows.length > 0 ? criteriaRows : [{ ملاحظة: 'لا توجد مراجعات معايير قبول مسجلة' }]
  );
  applyRtlAndWidths(wsCriteria, [6, 38, 20, 24, 14, 16, 20, 24, 14]);
  XLSX.utils.book_append_sheet(wb, wsCriteria, 'معايير_القبول_والأدوات');

  // Sheet 5: Official Forms Status
  const formRows = filteredForms.map((f, idx) => {
    const deptName =
      f.departmentId === 'all'
        ? 'عام (كافة الأقسام)'
        : departments.find(d => d.id === f.departmentId)?.name || f.departmentId;
    return {
      م: idx + 1,
      اسم_النموذج: f.formTitle,
      المؤشر: f.indicatorCode,
      القسم: deptName,
      المعد: f.preparedBy,
      الحالة: f.status,
      تاريخ_السجل: f.recordDate,
      آخر_تحديث: f.updatedAt
    };
  });
  const wsForms = XLSX.utils.json_to_sheet(
    formRows.length > 0 ? formRows : [{ ملاحظة: 'لا توجد نماذج رسمية ضمن التصفية الحالية' }]
  );
  applyRtlAndWidths(wsForms, [6, 40, 14, 24, 24, 16, 14, 14]);
  XLSX.utils.book_append_sheet(wb, wsForms, 'النماذج_الرسمية');

  const dateStamp = new Date().toISOString().slice(0, 10);
  const fileName = `تقرير_لوحة_بيانات_التقويم_${dateStamp}.xlsx`;
  XLSX.writeFile(wb, fileName);
  return fileName;
}
