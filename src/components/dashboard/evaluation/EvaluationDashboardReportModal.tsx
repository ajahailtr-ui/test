import React, { useRef, useState } from 'react';
import {
  Award,
  CheckCircle2,
  Download,
  FileSpreadsheet,
  FileText,
  Loader2,
  Printer,
  ShieldCheck,
  Star,
  X
} from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis
} from 'recharts';
import { DepartmentId } from '../../../types';
import {
  EvaluationDashboardExportSnapshot,
  exportEvaluationDashboardToExcel
} from '../../../utils/evaluationDashboardExport';
import { getMeetingDepartmentLabel } from '../../../utils/meetingArchiving';
import { downloadElementAsPdf, triggerCourseReportPrint } from '../../../utils/pdfExport';
import { SpecialtyResultsRecharts } from '../../common/SpecialtyResultsRecharts';

interface EvaluationDashboardReportModalProps {
  snapshot: EvaluationDashboardExportSnapshot;
  deptFilter?: DepartmentId | 'all';
  onClose: () => void;
  onExcelExported?: (fileName: string) => void;
}

export const EvaluationDashboardReportModal: React.FC<EvaluationDashboardReportModalProps> = ({
  snapshot,
  deptFilter = 'all',
  onClose,
  onExcelExported
}) => {
  const reportSheetRef = useRef<HTMLDivElement>(null);
  const [includeKpis, setIncludeKpis] = useState(true);
  const [includeWorkflows, setIncludeWorkflows] = useState(true);
  const [includeMeetingsAndCompliance, setIncludeMeetingsAndCompliance] = useState(true);
  const [includeCriteriaAndForms, setIncludeCriteriaAndForms] = useState(true);
  const [includeSpecialtyResults, setIncludeSpecialtyResults] = useState(true);
  const [isExportingPdf, setIsExportingPdf] = useState(false);
  const [pdfFeedback, setPdfFeedback] = useState('');

  const handlePrintPdf = () => {
    triggerCourseReportPrint();
  };

  const handleDirectDownloadPdf = async () => {
    if (!reportSheetRef.current || isExportingPdf) return;
    setIsExportingPdf(true);
    setPdfFeedback('');
    const dateStamp = new Date().toISOString().slice(0, 10);
    const res = await downloadElementAsPdf({
      element: reportSheetRef.current,
      fileName: `تقرير_لوحة_بيانات_التقويم_${dateStamp}.pdf`
    });
    setIsExportingPdf(false);
    if (res.ok) {
      setPdfFeedback(`تم حفظ وتحميل ملف PDF بنجاح (${res.fileName} · ${res.pages || 1} صفحة).`);
    } else if (res.error) {
      setPdfFeedback(res.error);
    }
  };

  const handleDownloadExcel = () => {
    const fileName = exportEvaluationDashboardToExcel(snapshot);
    onExcelExported?.(fileName);
  };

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

  return (
    <div
      className="fixed inset-0 z-50 bg-[#2B180D]/80 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto print:static print:bg-white print:p-0"
      dir="rtl"
    >
      <div className="bg-[#FAF7F2] border border-[#DDD0C0] rounded-3xl max-w-5xl w-full p-6 shadow-2xl space-y-5 my-6 max-h-[94vh] overflow-y-auto print:shadow-none print:border-0 print:bg-white print:my-0 print:p-0 print:max-h-none">
        {/* Top Modal Controls (hidden on PDF print) */}
        <div className="space-y-3 pb-4 border-b border-[#E6DACD] print:hidden no-print">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <div className="w-9 h-9 rounded-xl bg-[#3E2718] text-[#E2B77D] flex items-center justify-center shrink-0">
                <FileText className="w-4 h-4" />
              </div>
              <div>
                <h4 className="font-black text-sm text-[#2B180D]">
                  معاينة وتصدير تقرير أداء عمليات التقويم (PDF / Excel)
                </h4>
                <p className="text-[11px] text-[#6B5344]">
                  تقرير تنفيذي منسّق بمقاس A4 لمراجعة فريق الإدارة خارج المنصة، يعكس الفلاتر المحددة حالياً.
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={handleDownloadExcel}
                className="px-3.5 py-2 rounded-xl bg-[#EBF3EC] hover:bg-[#DCEBDD] border border-[#C5DEC9] text-[#3A5A40] font-bold text-xs inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
              >
                <FileSpreadsheet className="w-4 h-4" />
                <span>تنزيل Excel (.xlsx)</span>
              </button>

              <button
                type="button"
                onClick={handleDirectDownloadPdf}
                disabled={isExportingPdf}
                className="px-4 py-2 rounded-xl bg-[#3E2718] hover:bg-[#2B1B10] disabled:opacity-60 text-[#FAF7F2] font-black text-xs inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
              >
                {isExportingPdf ? (
                  <Loader2 className="w-4 h-4 animate-spin text-[#E2B77D]" />
                ) : (
                  <Download className="w-4 h-4 text-[#E2B77D]" />
                )}
                <span>{isExportingPdf ? 'جاري تجهيز PDF...' : 'تحميل PDF مباشر'}</span>
              </button>

              <button
                type="button"
                onClick={handlePrintPdf}
                className="px-3.5 py-2 rounded-xl bg-white hover:bg-[#FAF0E4] border border-[#D8C7B5] text-[#3E2718] font-bold text-xs inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
              >
                <Printer className="w-4 h-4 text-[#8A5832]" />
                <span>طباعة A4</span>
              </button>

              <button
                type="button"
                onClick={onClose}
                className="p-1.5 text-[#7A6354] hover:text-[#2B180D] cursor-pointer"
                title="إغلاق"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
          </div>

          {pdfFeedback && (
            <div className="p-2.5 rounded-xl bg-[#EBF3EC] border border-[#C5DEC9] text-[#3A5A40] text-xs font-bold flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 shrink-0" />
              <span>{pdfFeedback}</span>
            </div>
          )}

          {/* Section Customization Toggles */}
          <div className="flex flex-wrap items-center gap-3 p-3 rounded-2xl bg-white border border-[#E0D5C7] text-xs">
            <span className="font-black text-[#2B180D]">الأقسام المدرجة في التقرير:</span>
            <label className="inline-flex items-center gap-1.5 cursor-pointer font-bold text-[#3E2718]">
              <input
                type="checkbox"
                checked={includeKpis}
                onChange={e => setIncludeKpis(e.target.checked)}
                className="rounded border-[#D8C7B5]"
              />
              <span>المؤشرات التنفيذية</span>
            </label>
            <label className="inline-flex items-center gap-1.5 cursor-pointer font-bold text-[#3E2718]">
              <input
                type="checkbox"
                checked={includeWorkflows}
                onChange={e => setIncludeWorkflows(e.target.checked)}
                className="rounded border-[#D8C7B5]"
              />
              <span>نسب إنجاز خطوات التقويم</span>
            </label>
            <label className="inline-flex items-center gap-1.5 cursor-pointer font-bold text-[#3E2718]">
              <input
                type="checkbox"
                checked={includeMeetingsAndCompliance}
                onChange={e => setIncludeMeetingsAndCompliance(e.target.checked)}
                className="rounded border-[#D8C7B5]"
              />
              <span>الاجتماعات والالتزام بالقرارات</span>
            </label>
            <label className="inline-flex items-center gap-1.5 cursor-pointer font-bold text-[#3E2718]">
              <input
                type="checkbox"
                checked={includeCriteriaAndForms}
                onChange={e => setIncludeCriteriaAndForms(e.target.checked)}
                className="rounded border-[#D8C7B5]"
              />
              <span>معايير القبول والنماذج الرسمية</span>
            </label>
            <label className="inline-flex items-center gap-1.5 cursor-pointer font-bold text-[#3E2718]">
              <input
                type="checkbox"
                checked={includeSpecialtyResults}
                onChange={e => setIncludeSpecialtyResults(e.target.checked)}
                className="rounded border-[#D8C7B5]"
              />
              <span>تحليلات نتائج التخصصات (Recharts)</span>
            </label>
          </div>
        </div>

        {/* Printable A4 Executive Report Sheet */}
        <div
          ref={reportSheetRef}
          className="print-course-report-sheet bg-white border border-[#DDD0C0] rounded-2xl p-6 sm:p-8 space-y-6 text-xs text-[#2B180D]"
        >
          {/* Official Institute Header */}
          <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4 pb-4 border-b-2 border-[#3E2718] print-avoid-break">
            <div className="space-y-1">
              <div className="text-[11px] font-bold text-[#8A5832]">
                المملكة العربية السعودية · معهد أجا العالي للتدريب · {academicTerm}
              </div>
              <h3 className="text-xl font-black text-[#2B180D]">
                التقرير التحليلي الدوري لإحصائيات عمليات التقويم
              </h3>
              <p className="text-xs text-[#6B5344]">
                ملخص مؤشرات الأداء التنفيذية: خطوات تسلسل التقويم، الاجتماعات المنعقدة، تقييم الالتزام بالقرارات، وجاهزية أدوات القياس.
              </p>
            </div>

            <div className="bg-[#FAF7F2] border border-[#DDD0C0] rounded-xl px-4 py-2.5 text-[11px] space-y-1 shrink-0 tabular-nums">
              <div>
                <span className="text-[#6B5344]">نطاق القسم: </span>
                <strong className="text-[#2B180D]">{deptFilterLabel}</strong>
              </div>
              <div>
                <span className="text-[#6B5344]">تصنيف الاجتماعات: </span>
                <strong className="text-[#2B180D]">{meetingTypeLabel}</strong>
              </div>
              <div>
                <span className="text-[#6B5344]">تاريخ الإصدار: </span>
                <strong className="text-[#2B180D]">{exportedAt}</strong>
              </div>
              <div>
                <span className="text-[#6B5344]">أعدّه: </span>
                <strong className="text-[#2B180D]">{exportedBy}</strong>
              </div>
            </div>
          </div>

          {/* Section 1: Executive KPIs */}
          {includeKpis && (
            <div className="space-y-3 print-avoid-break">
              <h4 className="font-black text-sm text-[#2B180D] border-r-4 border-[#8A5832] pr-2.5">
                أولاً: ملخص مؤشرات الأداء الرئيسية (KPIs)
              </h4>
              <div className="grid grid-cols-2 sm:grid-cols-5 gap-3 tabular-nums">
                <div className="p-3 rounded-xl bg-[#FAF7F2] border border-[#E0D5C7] space-y-1">
                  <div className="text-[10px] font-bold text-[#6B5344]">إنجاز خطوات التقويم</div>
                  <div className="text-xl font-black text-[#3A5A40]">
                    {workflowStateSummary.completionPct}%
                  </div>
                  <div className="text-[10px] text-[#6B5344]">
                    {workflowStateSummary.completed} / {workflowStateSummary.total} خطوة
                  </div>
                </div>

                <div className="p-3 rounded-xl bg-[#FAF7F2] border border-[#E0D5C7] space-y-1">
                  <div className="text-[10px] font-bold text-[#6B5344]">الاجتماعات المنعقدة</div>
                  <div className="text-xl font-black text-[#2B180D]">
                    {meetingsMetrics.totalHeldCount} / {meetingsMetrics.totalCount}
                  </div>
                  <div className="text-[10px] text-[#6B5344]">
                    نسبة الانعقاد {meetingsMetrics.executionRatePct}% · مؤرشف {archivedMeetingsCount}
                  </div>
                </div>

                <div className="p-3 rounded-xl bg-[#FAF7F2] border border-[#E0D5C7] space-y-1">
                  <div className="text-[10px] font-bold text-[#6B5344]">متوسط الالتزام بالقرارات</div>
                  <div className="text-xl font-black text-[#8A5832]">
                    {decisionComplianceAnalytics.evaluatedCount > 0
                      ? `${decisionComplianceAnalytics.averageCompliancePct}%`
                      : '—'}
                  </div>
                  <div className="text-[10px] text-[#6B5344]">
                    {decisionComplianceAnalytics.evaluatedCount > 0
                      ? `${decisionComplianceAnalytics.averageStars}/5 نجوم (${decisionComplianceAnalytics.evaluatedCount} مقيّم)`
                      : 'لا يوجد تقييم مسجل'}
                  </div>
                </div>

                <div className="p-3 rounded-xl bg-[#FAF7F2] border border-[#E0D5C7] space-y-1">
                  <div className="text-[10px] font-bold text-[#6B5344]">فاعلية أدوات التقويم</div>
                  <div className="text-xl font-black text-[#3A5A40]">{avgCriteriaScore}%</div>
                  <div className="text-[10px] text-[#6B5344]">
                    {readyCriteriaCount} / {filteredCriteriaReviews.length} أداة جاهزة
                  </div>
                </div>

                <div className="p-3 rounded-xl bg-[#FAF7F2] border border-[#E0D5C7] space-y-1">
                  <div className="text-[10px] font-bold text-[#6B5344]">النماذج والرصد</div>
                  <div className="text-xl font-black text-[#2B180D]">
                    {formsAnalytics.approved} / {formsAnalytics.total}
                  </div>
                  <div className="text-[10px] text-[#6B5344]">
                    {filteredSubmissionsCount} نتيجة اختبار مرصودة
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* Section 2: 5-Step Progress & Pipelines */}
          {includeWorkflows && (
            <div className="space-y-4">
              <div className="space-y-2.5 print-avoid-break">
                <h4 className="font-black text-sm text-[#2B180D] border-r-4 border-[#3A5A40] pr-2.5">
                  ثانياً: نسب إنجاز مراحل تسلسل عمليات التقويم الخمس
                </h4>
                <table className="w-full text-right border-collapse border border-[#DDD0C0]">
                  <thead>
                    <tr className="bg-[#FAF7F2] text-[11px] font-bold text-[#6D5545] border-b border-[#DDD0C0]">
                      <th className="py-2 px-3">المرحلة التنفيذية</th>
                      <th className="py-2 px-3 text-center">تم النشر / منجز</th>
                      <th className="py-2 px-3 text-center">قيد المراجعة</th>
                      <th className="py-2 px-3 text-center">تحتاج تعديل</th>
                      <th className="py-2 px-3">نسبة الإنجاز</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#EFE6DC] tabular-nums">
                    {stepCompletionChartData.map(step => (
                      <tr key={step.stepNumber}>
                        <td className="py-2 px-3 font-bold text-[#2B180D]">{step.fullTitle}</td>
                        <td className="py-2 px-3 text-center font-black text-[#3A5A40]">
                          {step.completedCount}
                        </td>
                        <td className="py-2 px-3 text-center font-bold text-[#8A5832]">
                          {step.inReviewCount}
                        </td>
                        <td className="py-2 px-3 text-center font-bold text-[#A24838]">
                          {step.needsRevisionCount}
                        </td>
                        <td className="py-2 px-3 min-w-[160px]">
                          <div className="flex items-center gap-2">
                            <div className="flex-1 h-2 rounded-full bg-[#EFE6DC] overflow-hidden">
                              <div
                                className="h-full bg-[#3A5A40]"
                                style={{ width: `${step.completionPct}%` }}
                              />
                            </div>
                            <span className="font-black text-[#2B180D] w-9 text-left">
                              {step.completionPct}%
                            </span>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>

                {stepCompletionChartData.length > 0 && (
                  <div className="bg-[#FAF7F2] border border-[#E6DACD] rounded-xl p-3 mt-2">
                    <div className="text-[11px] font-black text-[#2B180D] mb-2">
                      الرسم البياني لنسب إتمام مراحل التقويم الخمس (%)
                    </div>
                    <div style={{ width: '100%', height: 190 }} dir="ltr">
                      <ResponsiveContainer width="100%" height="100%" minWidth={0}>
                        <BarChart data={stepCompletionChartData}>
                          <CartesianGrid strokeDasharray="3 3" stroke="#E6DACD" />
                          <XAxis dataKey="name" tick={{ fill: '#4B3425', fontSize: 10, fontWeight: 700 }} />
                          <YAxis domain={[0, 100]} tick={{ fill: '#6B5344', fontSize: 10 }} />
                          <Tooltip />
                          <Legend wrapperStyle={{ fontSize: 10, direction: 'rtl' }} />
                          <Bar dataKey="completionPct" stackId="s" name="منجز (%)" fill="#3A5A40" maxBarSize={36} isAnimationActive={false} />
                          <Bar dataKey="inReviewPct" stackId="s" name="قيد المراجعة (%)" fill="#C89D66" maxBarSize={36} isAnimationActive={false} />
                          <Bar dataKey="revisionPct" stackId="s" name="يحتاج تعديل (%)" fill="#A24838" radius={[4, 4, 0, 0]} maxBarSize={36} isAnimationActive={false} />
                        </BarChart>
                      </ResponsiveContainer>
                    </div>
                  </div>
                )}
              </div>

              {scopedWorkflows.length > 0 && (
                <div className="space-y-2 print-avoid-break">
                  <h5 className="font-black text-xs text-[#4B3425]">
                    تفاصيل مسارات الاختبارات والتقويم ({scopedWorkflows.length} مسار)
                  </h5>
                  <table className="w-full text-right border-collapse border border-[#DDD0C0]">
                    <thead>
                      <tr className="bg-[#FAF7F2] text-[10px] font-bold text-[#6D5545] border-b border-[#DDD0C0]">
                        <th className="py-1.5 px-3">المسار / الاختبار</th>
                        <th className="py-1.5 px-3">القسم والرمز</th>
                        <th className="py-1.5 px-3 text-center">الخطوات المنجزة</th>
                        <th className="py-1.5 px-3 text-center">النسبة</th>
                        <th className="py-1.5 px-3 text-center">القرار الحالي</th>
                        <th className="py-1.5 px-3 text-center">آخر تحديث</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#EFE6DC] text-[11px] tabular-nums">
                      {scopedWorkflows.map(wf => {
                        const doneCount = wf.steps.filter(s => s.status === 'completed').length;
                        const totalSteps = wf.steps.length || 5;
                        const pct = Math.round((doneCount / totalSteps) * 100);
                        const deptName =
                          departments.find(d => d.id === wf.departmentId)?.name || wf.departmentId;
                        const statusText =
                          wf.finalDecision === 'approved_published'
                            ? 'تم النشر'
                            : wf.finalDecision === 'returned_for_revision'
                            ? 'تحتاج تعديل'
                            : 'قيد المراجعة';
                        return (
                          <tr key={wf.id}>
                            <td className="py-1.5 px-3 font-bold text-[#2B180D]">{wf.examTitle}</td>
                            <td className="py-1.5 px-3 text-[#6B5344]">
                              {deptName} ({wf.courseCode})
                            </td>
                            <td className="py-1.5 px-3 text-center font-bold">
                              {doneCount} / {totalSteps}
                            </td>
                            <td className="py-1.5 px-3 text-center font-black text-[#3A5A40]">
                              {pct}%
                            </td>
                            <td className="py-1.5 px-3 text-center font-bold">{statusText}</td>
                            <td className="py-1.5 px-3 text-center font-mono text-[#6B5344]">
                              {wf.updatedAt}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          )}

          {/* Section 3: Meetings & Chair Decision Compliance */}
          {includeMeetingsAndCompliance && (
            <div className="space-y-3 print-avoid-break">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h4 className="font-black text-sm text-[#2B180D] border-r-4 border-[#8A5832] pr-2.5">
                  ثالثاً: إحصائيات الاجتماعات وتقييم رئيس فريق التقويم للالتزام بالقرارات
                </h4>
                <div className="flex flex-wrap items-center gap-3 text-[11px] tabular-nums bg-[#FAF7F2] px-3 py-1 rounded-lg border border-[#E0D5C7]">
                  <span>
                    نسبة الحضور: <strong>{meetingsMetrics.attendanceRatePct}%</strong>
                  </span>
                  <span>·</span>
                  <span>
                    القرارات الموثقة: <strong>{meetingsMetrics.totalDecisions}</strong>
                  </span>
                  <span>·</span>
                  <span className="inline-flex items-center gap-1 text-[#3A5A40] font-black">
                    <Award className="w-3.5 h-3.5" />
                    <span>
                      متوسط الالتزام:{' '}
                      {decisionComplianceAnalytics.evaluatedCount > 0
                        ? `${decisionComplianceAnalytics.averageCompliancePct}% (${decisionComplianceAnalytics.averageStars}/5)`
                        : '—'}
                    </span>
                  </span>
                </div>
              </div>

              <div className="grid grid-cols-3 gap-2.5 text-[11px] tabular-nums">
                <div className="p-2.5 rounded-xl bg-[#EBF3EC] border border-[#C5DEC9] text-[#3A5A40] font-bold flex items-center justify-between">
                  <span className="inline-flex items-center gap-1">
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    <span>قرارات منفذة بالكامل</span>
                  </span>
                  <strong className="font-black">{decisionComplianceAnalytics.fullyExecutedCount}</strong>
                </div>
                <div className="p-2.5 rounded-xl bg-[#FAF0E4] border border-[#E0CEBA] text-[#8A5832] font-bold flex items-center justify-between">
                  <span>قرارات قيد التنفيذ</span>
                  <strong className="font-black">{decisionComplianceAnalytics.inProgressCount}</strong>
                </div>
                <div className="p-2.5 rounded-xl bg-[#FDF0EE] border border-[#F2C4BE] text-[#A24838] font-bold flex items-center justify-between">
                  <span>متعثرة / تحتاج متابعة</span>
                  <strong className="font-black">{decisionComplianceAnalytics.needsFollowupCount}</strong>
                </div>
              </div>

              <table className="w-full text-right border-collapse border border-[#DDD0C0]">
                <thead>
                  <tr className="bg-[#FAF7F2] text-[10px] font-bold text-[#6D5545] border-b border-[#DDD0C0]">
                    <th className="py-2 px-3">الاجتماع</th>
                    <th className="py-2 px-2">النوع والقسم</th>
                    <th className="py-2 px-2 text-center">التاريخ</th>
                    <th className="py-2 px-2 text-center">الحالة</th>
                    <th className="py-2 px-2 text-center">الحضور</th>
                    <th className="py-2 px-2 text-center">القرارات</th>
                    <th className="py-2 px-3 text-center">الالتزام بالقرارات</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#EFE6DC] text-[11px] tabular-nums">
                  {filteredMeetings.length === 0 ? (
                    <tr>
                      <td colSpan={7} className="py-4 text-center text-[#7A6354]">
                        لا توجد اجتماعات مطابقة للتصفية الحالية.
                      </td>
                    </tr>
                  ) : (
                    filteredMeetings.map(m => {
                      const attended = (m.teamMembers || []).filter(t => t.attended).length;
                      const totalMem = (m.teamMembers || []).length;
                      const evalObj = m.decisionComplianceEval;
                      return (
                        <tr key={m.id}>
                          <td className="py-2 px-3 font-bold text-[#2B180D]">
                            <div>{m.title}</div>
                            {'archivedAt' in m && (
                              <span className="text-[10px] text-[#3A5A40] font-normal">
                                مؤرشف ({m.archivedAt.slice(0, 10)})
                              </span>
                            )}
                          </td>
                          <td className="py-2 px-2 text-[#6B5344]">
                            {m.meetingType} · {getMeetingDepartmentLabel(m, departments)}
                          </td>
                          <td className="py-2 px-2 text-center">{m.date}</td>
                          <td className="py-2 px-2 text-center font-bold">{m.status}</td>
                          <td className="py-2 px-2 text-center">
                            {attended}/{totalMem}
                          </td>
                          <td className="py-2 px-2 text-center">{(m.decisions || []).length}</td>
                          <td className="py-2 px-3 text-center">
                            {evalObj ? (
                              <span className="inline-flex items-center gap-1 font-black text-[#3A5A40]">
                                <Star className="w-3 h-3 fill-[#C89D66] text-[#8A5832]" />
                                <span>
                                  {evalObj.overallScore}% ({evalObj.averageStars}/5)
                                </span>
                              </span>
                            ) : (
                              <span className="text-[#7A6354]">غير مقيّم</span>
                            )}
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          )}

          {/* Section 4: Acceptance Criteria & Official Forms */}
          {includeCriteriaAndForms && (
            <div className="space-y-3 print-avoid-break">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h4 className="font-black text-sm text-[#2B180D] border-r-4 border-[#3A5A40] pr-2.5">
                  رابعاً: معايير قبول أدوات التقويم والنماذج الرسمية
                </h4>
                <div className="text-[11px] tabular-nums text-[#6B5344] inline-flex items-center gap-2">
                  <ShieldCheck className="w-3.5 h-3.5 text-[#3A5A40]" />
                  <span>
                    النماذج: معتمد {formsAnalytics.approved} · قيد المراجعة {formsAnalytics.inReview} · مسودة{' '}
                    {formsAnalytics.draft}
                  </span>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="border border-[#DDD0C0] rounded-xl overflow-hidden">
                  <div className="bg-[#FAF7F2] px-3 py-2 font-black text-[11px] text-[#2B180D] border-b border-[#DDD0C0]">
                    مراجعات معايير القبول ({filteredCriteriaReviews.length})
                  </div>
                  <table className="w-full text-right border-collapse text-[11px] tabular-nums">
                    <thead>
                      <tr className="bg-[#FAF7F2]/60 text-[10px] text-[#6D5545] border-b border-[#EFE6DC]">
                        <th className="py-1.5 px-2.5">الأداة</th>
                        <th className="py-1.5 px-2 text-center">الفاعلية</th>
                        <th className="py-1.5 px-2.5 text-center">الجاهزية</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#EFE6DC]">
                      {filteredCriteriaReviews.length === 0 ? (
                        <tr>
                          <td colSpan={3} className="py-3 text-center text-[#7A6354]">
                            لا توجد مراجعات ضمن القسم المحدد.
                          </td>
                        </tr>
                      ) : (
                        filteredCriteriaReviews.map(r => (
                          <tr key={r.id}>
                            <td className="py-1.5 px-2.5 font-bold text-[#2B180D]">{r.toolName}</td>
                            <td className="py-1.5 px-2 text-center font-black text-[#3A5A40]">
                              {r.effectivenessScore}%
                            </td>
                            <td className="py-1.5 px-2.5 text-center font-bold">
                              {r.readinessStatus}
                            </td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                </div>

                <div className="border border-[#DDD0C0] rounded-xl overflow-hidden">
                  <div className="bg-[#FAF7F2] px-3 py-2 font-black text-[11px] text-[#2B180D] border-b border-[#DDD0C0]">
                    حالة النماذج الرسمية المعتمدة ({filteredForms.length})
                  </div>
                  <table className="w-full text-right border-collapse text-[11px] tabular-nums">
                    <thead>
                      <tr className="bg-[#FAF7F2]/60 text-[10px] text-[#6D5545] border-b border-[#EFE6DC]">
                        <th className="py-1.5 px-2.5">النموذج</th>
                        <th className="py-1.5 px-2 text-center">المؤشر</th>
                        <th className="py-1.5 px-2.5 text-center">الحالة</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#EFE6DC]">
                      {filteredForms.length === 0 ? (
                        <tr>
                          <td colSpan={3} className="py-3 text-center text-[#7A6354]">
                            لا توجد نماذج ضمن القسم المحدد.
                          </td>
                        </tr>
                      ) : (
                        filteredForms.map(f => (
                          <tr key={f.id}>
                            <td className="py-1.5 px-2.5 font-bold text-[#2B180D]">{f.formTitle}</td>
                            <td className="py-1.5 px-2 text-center font-mono text-[#6B5344]">
                              {f.indicatorCode}
                            </td>
                            <td className="py-1.5 px-2.5 text-center font-bold">{f.status}</td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}

          {/* Section 5: Specialty Student Results & Pass Rates Recharts */}
          {includeSpecialtyResults && (
            <div className="space-y-3 print-avoid-break">
              <h4 className="font-black text-sm text-[#2B180D] border-r-4 border-[#8A5832] pr-2.5">
                خامساً: تحليلات نتائج الطلاب ونسب النجاح في التخصصات (Recharts)
              </h4>
              <SpecialtyResultsRecharts departmentId={deptFilter} compact disableAnimation />
            </div>
          )}

          {/* Administrative Review & Sign-Off Block */}
          <div className="pt-4 border-t-2 border-[#E6DACD] grid grid-cols-1 sm:grid-cols-2 gap-4 text-[11px] print-avoid-break">
            <div className="p-3.5 rounded-xl bg-[#FAF7F2] border border-[#E0D5C7] space-y-2">
              <div className="font-black text-[#2B180D]">اعتماد رئيس فريق التقويم:</div>
              <div className="text-[#6B5344]">الاسم والتوقيع: ........................................</div>
              <div className="text-[#6B5344]">التاريخ: ........ / ........ / 1448هـ</div>
            </div>
            <div className="p-3.5 rounded-xl bg-[#FAF7F2] border border-[#E0D5C7] space-y-2">
              <div className="font-black text-[#2B180D]">مراجعة ومصادقة إدارة المعهد:</div>
              <div className="text-[#6B5344]">الاسم والتوقيع: ........................................</div>
              <div className="text-[#6B5344]">التاريخ: ........ / ........ / 1448هـ</div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
