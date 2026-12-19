import React, { useMemo } from 'react';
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
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis
} from 'recharts';
import { Award, BarChart3, CheckCircle2, GraduationCap, TrendingUp } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { DepartmentId, ExamSubmission } from '../../types';
import { formatLevelLabel } from '../../utils/levels';
import {
  filterCoursesForUser,
  isExamVisibleToUser,
  isSubmissionVisibleToUser
} from '../../utils/permissions';

interface SpecialtyResultsRechartsProps {
  departmentId?: DepartmentId | 'all';
  compact?: boolean;
  disableAnimation?: boolean;
  title?: string;
}

const GRADE_COLORS = ['#3A5A40', '#588157', '#C89D66', '#D4A373', '#A24838'];

const SPECIALTY_SHORT_LABELS: Record<string, string> = {
  civil: 'المدني',
  surveying: 'المساحة',
  software: 'البرمجيات',
  medical: 'الأجهزة الطبية',
  bridging: 'التكميلي'
};

export function getSubmissionFinalScore(s: ExamSubmission): number {
  if (typeof s.finalTotalScore === 'number') {
    return Math.min(100, Math.max(0, Math.round(s.finalTotalScore * 10) / 10));
  }
  const examPart =
    typeof s.examScore === 'number' ? s.examScore : Math.round((s.percentage / 100) * 60);
  const cwPart = typeof s.courseworkScore === 'number' ? s.courseworkScore : 32;
  return Math.min(100, Math.max(0, Math.round((examPart + cwPart) * 10) / 10));
}

export function getSubmissionExamPart(s: ExamSubmission): number {
  if (typeof s.examScore === 'number') return Math.round(s.examScore * 10) / 10;
  return Math.round(((s.percentage / 100) * 60) * 10) / 10;
}

export function getSubmissionCourseworkPart(s: ExamSubmission): number {
  if (typeof s.courseworkScore === 'number') return Math.round(s.courseworkScore * 10) / 10;
  return 32;
}

export const SpecialtyResultsRecharts: React.FC<SpecialtyResultsRechartsProps> = ({
  departmentId = 'all',
  compact = false,
  disableAnimation = false,
  title
}) => {
  const { currentUser, departments, submissions, courses, exams, users } = useApp();

  const scopedSubmissions = useMemo(() => {
    const visibleSubs = submissions.filter(s =>
      isSubmissionVisibleToUser(currentUser, s, courses, exams)
    );
    if (departmentId === 'all') return visibleSubs;
    return visibleSubs.filter(s => s.departmentId === departmentId);
  }, [submissions, departmentId, currentUser, courses, exams]);

  const activeDepartment = useMemo(
    () => (departmentId !== 'all' ? departments.find(d => d.id === departmentId) : undefined),
    [departments, departmentId]
  );

  // 1. Cross-specialty breakdown (for All view, or comparison context)
  const specialtyAnalytics = useMemo(() => {
    return departments.map(dept => {
      const deptSubs = submissions.filter(
        s =>
          s.departmentId === dept.id &&
          isSubmissionVisibleToUser(currentUser, s, courses, exams)
      );
      const count = deptSubs.length;
      const passedCount = deptSubs.filter(s => {
        const finalScore = getSubmissionFinalScore(s);
        return s.isPassed || finalScore >= 60;
      }).length;
      const failedCount = Math.max(0, count - passedCount);
      const passRate = count > 0 ? Math.round((passedCount / count) * 100) : 0;

      const avgTotal =
        count > 0
          ? Math.round(
              (deptSubs.reduce((acc, s) => acc + getSubmissionFinalScore(s), 0) / count) * 10
            ) / 10
          : 0;
      const avgExam =
        count > 0
          ? Math.round(
              (deptSubs.reduce((acc, s) => acc + getSubmissionExamPart(s), 0) / count) * 10
            ) / 10
          : 0;
      const avgCoursework =
        count > 0
          ? Math.round(
              (deptSubs.reduce((acc, s) => acc + getSubmissionCourseworkPart(s), 0) * 10) /
                (count * 10)
            )
          : 0;

      const deptTraineesCount = users.filter(
        u => u.role === 'trainee' && u.departmentId === dept.id
      ).length;
      const deptExamsCount = exams.filter(
        e => e.departmentId === dept.id && isExamVisibleToUser(currentUser, e, courses)
      ).length;

      return {
        departmentId: dept.id,
        name: SPECIALTY_SHORT_LABELS[dept.id] || dept.name.replace('قسم ', ''),
        fullName: dept.name,
        submissions: count,
        passed: passedCount,
        failed: failedCount,
        passRate,
        avgTotal,
        avgExam,
        avgCoursework,
        traineesCount: deptTraineesCount,
        examsCount: deptExamsCount
      };
    });
  }, [departments, submissions, users, exams, currentUser, courses]);

  // 2. Course-level breakdown when scoped to a single specialty
  const courseAnalytics = useMemo(() => {
    if (departmentId === 'all') return [];
    const deptCourses = filterCoursesForUser(
      currentUser,
      courses.filter(c => c.departmentId === departmentId)
    );
    const byCode = new Map<string, ExamSubmission[]>();

    scopedSubmissions.forEach(s => {
      const existing = byCode.get(s.courseCode) || [];
      existing.push(s);
      byCode.set(s.courseCode, existing);
    });

    const rows = Array.from(byCode.entries()).map(([courseCode, list]) => {
      const course = deptCourses.find(c => c.code === courseCode);
      const count = list.length;
      const passed = list.filter(s => s.isPassed || getSubmissionFinalScore(s) >= 60).length;
      const avgTotal =
        Math.round(
          (list.reduce((acc, s) => acc + getSubmissionFinalScore(s), 0) / count) * 10
        ) / 10;
      const avgExam =
        Math.round(
          (list.reduce((acc, s) => acc + getSubmissionExamPart(s), 0) / count) * 10
        ) / 10;
      const avgCoursework =
        Math.round(
          (list.reduce((acc, s) => acc + getSubmissionCourseworkPart(s), 0) / count) * 10
        ) / 10;

      return {
        courseCode,
        name: course ? `${course.code}` : courseCode,
        courseName: course ? course.nameAr : courseCode,
        count,
        passed,
        failed: count - passed,
        passRate: Math.round((passed / count) * 100),
        avgTotal,
        avgExam,
        avgCoursework
      };
    });

    // If no submissions yet for this department, map courses with 0 so chart stays grounded in real curriculum
    if (rows.length === 0) {
      return deptCourses.slice(0, 8).map(c => ({
        courseCode: c.code,
        name: c.code,
        courseName: c.nameAr,
        count: 0,
        passed: 0,
        failed: 0,
        passRate: 0,
        avgTotal: 0,
        avgExam: 0,
        avgCoursework: 0
      }));
    }

    return rows.slice(0, 10);
  }, [departmentId, courses, scopedSubmissions, currentUser]);

  // 3. Level breakdown (for scoped department or overall)
  const levelAnalytics = useMemo(() => {
    const map = new Map<number, { subs: ExamSubmission[] }>();
    scopedSubmissions.forEach(s => {
      const course = courses.find(c => c.code === s.courseCode);
      const exam = exams.find(e => e.id === s.examId);
      const level = course?.level || exam?.levelNumber || 1;
      const entry = map.get(level) || { subs: [] };
      entry.subs.push(s);
      map.set(level, entry);
    });

    return Array.from(map.entries())
      .sort((a, b) => a[0] - b[0])
      .map(([levelNum, { subs }]) => {
        const count = subs.length;
        const passed = subs.filter(s => s.isPassed || getSubmissionFinalScore(s) >= 60).length;
        const avgTotal =
          Math.round(
            (subs.reduce((acc, s) => acc + getSubmissionFinalScore(s), 0) / count) * 10
          ) / 10;
        return {
          level: levelNum,
          name: formatLevelLabel(levelNum),
          count,
          passed,
          failed: count - passed,
          passRate: Math.round((passed / count) * 100),
          avgTotal
        };
      });
  }, [scopedSubmissions, courses, exams]);

  // 4. Grade Brackets Distribution
  const gradeBrackets = useMemo(() => {
    const brackets = [
      { name: 'ممتاز (90-100)', min: 90, max: 100, count: 0, color: GRADE_COLORS[0] },
      { name: 'جيد جداً (80-89)', min: 80, max: 89.99, count: 0, color: GRADE_COLORS[1] },
      { name: 'جيد (70-79)', min: 70, max: 79.99, count: 0, color: GRADE_COLORS[2] },
      { name: 'مقبول (60-69)', min: 60, max: 69.99, count: 0, color: GRADE_COLORS[3] },
      { name: 'راسب (< 60)', min: 0, max: 59.99, count: 0, color: GRADE_COLORS[4] }
    ];

    scopedSubmissions.forEach(s => {
      const total = getSubmissionFinalScore(s);
      const target = brackets.find(b => total >= b.min && total <= b.max);
      if (target) target.count += 1;
    });

    return brackets;
  }, [scopedSubmissions]);

  const summary = useMemo(() => {
    const total = scopedSubmissions.length;
    const passed = scopedSubmissions.filter(
      s => s.isPassed || getSubmissionFinalScore(s) >= 60
    ).length;
    const passRate = total > 0 ? Math.round((passed / total) * 100) : 0;
    const avgScore =
      total > 0
        ? Math.round(
            (scopedSubmissions.reduce((acc, s) => acc + getSubmissionFinalScore(s), 0) / total) *
              10
          ) / 10
        : 0;
    const excellenceCount = gradeBrackets[0].count;
    const excellenceRate = total > 0 ? Math.round((excellenceCount / total) * 100) : 0;

    return { total, passed, failed: total - passed, passRate, avgScore, excellenceRate };
  }, [scopedSubmissions, gradeBrackets]);

  const primarySeriesData: Array<{
    name: string;
    passed: number;
    failed: number;
    passRate: number;
    avgTotal: number;
    avgExam: number;
    avgCoursework: number;
  }> = departmentId === 'all' ? specialtyAnalytics : courseAnalytics;
  const chartHeight = compact ? 210 : 250;

  return (
    <div className="space-y-4" dir="rtl">
      {/* Header + Live Numeric Metrics */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div className="space-y-0.5">
          <div className="inline-flex items-center gap-2 text-xs font-bold text-[#8A5832]">
            <BarChart3 className="w-4 h-4" />
            <span>تحليلات Recharts التفاعلية لنتائج الطلاب</span>
          </div>
          <h4 className="text-base sm:text-lg font-black text-[#2B180D]">
            {title ||
              (activeDepartment
                ? `تحليلات النتائج ونسب النجاح — ${activeDepartment.name}`
                : 'مؤشرات نتائج الطلاب ونسب النجاح عبر التخصصات المختلفة')}
          </h4>
        </div>

        <div className="flex flex-wrap items-center gap-3 text-xs text-[#5A4234] tabular-nums bg-[#FAF7F2] border border-[#E0D5C7] rounded-xl px-3.5 py-2">
          <span className="inline-flex items-center gap-1.5">
            <GraduationCap className="w-3.5 h-3.5 text-[#8A5832]" />
            <span>المرصود:</span>
            <strong className="text-[#2B180D] font-black">{summary.total}</strong>
          </span>
          <span aria-hidden="true" className="text-[#C8B8A6]">·</span>
          <span className="inline-flex items-center gap-1.5">
            <CheckCircle2 className="w-3.5 h-3.5 text-[#3A5A40]" />
            <span>نسبة النجاح:</span>
            <strong className="text-[#3A5A40] font-black">{summary.passRate}%</strong>
          </span>
          <span aria-hidden="true" className="text-[#C8B8A6]">·</span>
          <span className="inline-flex items-center gap-1.5">
            <TrendingUp className="w-3.5 h-3.5 text-[#8A5832]" />
            <span>متوسط الدرجة:</span>
            <strong className="text-[#2B180D] font-black">{summary.avgScore} / 100</strong>
          </span>
          <span aria-hidden="true" className="text-[#C8B8A6]">·</span>
          <span className="inline-flex items-center gap-1.5">
            <Award className="w-3.5 h-3.5 text-[#C89D66]" />
            <span>الامتياز:</span>
            <strong className="text-[#2B180D] font-black">{summary.excellenceRate}%</strong>
          </span>
        </div>
      </div>

      {/* Main Charts Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        {/* Chart 1: Composed Bar + Line (Avg Exam/Coursework vs Pass Rate %) */}
        <div className="lg:col-span-7 bg-white border border-[#E0D5C7] rounded-2xl p-4 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h5 className="font-black text-xs sm:text-sm text-[#2B180D]">
                {departmentId === 'all'
                  ? 'متوسط درجات الاختبار (60) وأعمال السنة (40) ونسبة النجاح (%) لكل تخصص'
                  : 'تحليل المقررات: متوسط الاختبار وأعمال السنة ونسبة النجاح (%)'}
              </h5>
              <p className="text-[11px] text-[#6B5344]">
                مقارنة الأداء التحصيلي ونسب الاجتياز الفعلية من واقع السجلات المرصودة
              </p>
            </div>
          </div>

          <div style={{ width: '100%', height: chartHeight }} dir="ltr">
            <ResponsiveContainer width="100%" height="100%" minWidth={0}>
              <ComposedChart
                data={primarySeriesData}
                margin={{ top: 10, right: 14, left: 0, bottom: 8 }}
              >
                <CartesianGrid strokeDasharray="3 3" stroke="#EFE6DC" />
                <XAxis
                  dataKey="name"
                  tick={{ fill: '#5A4234', fontSize: 11, fontWeight: 700 }}
                  axisLine={{ stroke: '#DDD0C0' }}
                />
                <YAxis
                  domain={[0, 100]}
                  tick={{ fill: '#6B5344', fontSize: 10 }}
                  axisLine={{ stroke: '#DDD0C0' }}
                />
                <Tooltip
                  contentStyle={{
                    backgroundColor: '#FAF7F2',
                    borderColor: '#DDD0C0',
                    borderRadius: 12,
                    direction: 'rtl',
                    textAlign: 'right',
                    fontSize: 12
                  }}
                />
                <Legend
                  wrapperStyle={{ fontSize: 11, fontWeight: 700, direction: 'rtl' }}
                />
                <Bar
                  dataKey="avgExam"
                  name="متوسط الاختبار (/60)"
                  stackId="score"
                  fill="#3E2718"
                  radius={[0, 0, 0, 0]}
                  maxBarSize={36}
                  isAnimationActive={!disableAnimation}
                />
                <Bar
                  dataKey="avgCoursework"
                  name="متوسط أعمال السنة (/40)"
                  stackId="score"
                  fill="#C89D66"
                  radius={[6, 6, 0, 0]}
                  maxBarSize={36}
                  isAnimationActive={!disableAnimation}
                />
                <Line
                  type="monotone"
                  dataKey="passRate"
                  name="نسبة النجاح (%)"
                  stroke="#3A5A40"
                  strokeWidth={2.5}
                  dot={{ r: 4, fill: '#3A5A40', strokeWidth: 2, stroke: '#fff' }}
                  isAnimationActive={!disableAnimation}
                />
              </ComposedChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Chart 2: Grade Distribution Pie/Donut */}
        <div className="lg:col-span-5 bg-white border border-[#E0D5C7] rounded-2xl p-4 space-y-3">
          <div>
            <h5 className="font-black text-xs sm:text-sm text-[#2B180D]">
              توزيع التقديرات العامة للمتدربين
            </h5>
            <p className="text-[11px] text-[#6B5344]">
              نسبة كل تقدير من إجمالي {summary.total} نتيجة مرصودة (ناجح: {summary.passed} · راسب: {summary.failed})
            </p>
          </div>

          {summary.total === 0 ? (
            <div
              style={{ height: chartHeight }}
              className="flex flex-col items-center justify-center text-center bg-[#FAF7F2] rounded-xl border border-dashed border-[#DDD0C0] px-4 text-xs text-[#7A6354]"
            >
              لا توجد نتائج اختبارات مرصودة ضمن هذا النطاق لعرض توزيع التقديرات.
            </div>
          ) : (
            <div style={{ width: '100%', height: chartHeight }} dir="ltr">
              <ResponsiveContainer width="100%" height="100%" minWidth={0}>
                <PieChart>
                  <Pie
                    data={gradeBrackets.filter(b => b.count > 0)}
                    dataKey="count"
                    nameKey="name"
                    cx="50%"
                    cy="48%"
                    innerRadius={compact ? 42 : 52}
                    outerRadius={compact ? 72 : 84}
                    paddingAngle={3}
                    isAnimationActive={!disableAnimation}
                  >
                    {gradeBrackets
                      .filter(b => b.count > 0)
                      .map((entry, idx) => (
                        <Cell key={entry.name || idx} fill={entry.color} />
                      ))}
                  </Pie>
                  <Tooltip
                    contentStyle={{
                      backgroundColor: '#FAF7F2',
                      borderColor: '#DDD0C0',
                      borderRadius: 12,
                      direction: 'rtl',
                      textAlign: 'right',
                      fontSize: 12
                    }}
                  />
                  <Legend
                    wrapperStyle={{ fontSize: 10, fontWeight: 700, direction: 'rtl' }}
                  />
                </PieChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>
      </div>

      {/* Bottom Row: Passed vs Failed across Specialties/Levels */}
      {!compact && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          <div className="bg-white border border-[#E0D5C7] rounded-2xl p-4 space-y-2.5">
            <h5 className="font-black text-xs sm:text-sm text-[#2B180D]">
              أعداد الناجحين والراسبين حسب {departmentId === 'all' ? 'التخصص' : 'المقرر'}
            </h5>
            <div style={{ width: '100%', height: 210 }} dir="ltr">
              <ResponsiveContainer width="100%" height="100%" minWidth={0}>
                <BarChart
                  data={primarySeriesData}
                  margin={{ top: 8, right: 12, left: 0, bottom: 6 }}
                >
                  <CartesianGrid strokeDasharray="3 3" stroke="#EFE6DC" />
                  <XAxis dataKey="name" tick={{ fill: '#5A4234', fontSize: 11, fontWeight: 700 }} />
                  <YAxis allowDecimals={false} tick={{ fill: '#6B5344', fontSize: 10 }} />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: '#FAF7F2',
                      borderColor: '#DDD0C0',
                      borderRadius: 12,
                      direction: 'rtl',
                      textAlign: 'right',
                      fontSize: 12
                    }}
                  />
                  <Legend wrapperStyle={{ fontSize: 11, fontWeight: 700, direction: 'rtl' }} />
                  <Bar
                    dataKey="passed"
                    name="ناجح"
                    fill="#3A5A40"
                    radius={[6, 6, 0, 0]}
                    maxBarSize={28}
                    isAnimationActive={!disableAnimation}
                  />
                  <Bar
                    dataKey="failed"
                    name="يحتاج إعادة / راسب"
                    fill="#A24838"
                    radius={[6, 6, 0, 0]}
                    maxBarSize={28}
                    isAnimationActive={!disableAnimation}
                  />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>

          <div className="bg-white border border-[#E0D5C7] rounded-2xl p-4 space-y-2.5">
            <h5 className="font-black text-xs sm:text-sm text-[#2B180D]">
              متوسط التحصيل ونسبة النجاح عبر المستويات التدريبية
            </h5>
            {levelAnalytics.length === 0 ? (
              <div className="h-[210px] flex items-center justify-center text-xs text-[#7A6354] bg-[#FAF7F2] rounded-xl border border-dashed border-[#DDD0C0]">
                ستظهر مقارنة المستويات فور رصد أول نتيجة اختبار.
              </div>
            ) : (
              <div style={{ width: '100%', height: 210 }} dir="ltr">
                <ResponsiveContainer width="100%" height="100%" minWidth={0}>
                  <ComposedChart
                    data={levelAnalytics}
                    margin={{ top: 8, right: 12, left: 0, bottom: 6 }}
                  >
                    <CartesianGrid strokeDasharray="3 3" stroke="#EFE6DC" />
                    <XAxis dataKey="name" tick={{ fill: '#5A4234', fontSize: 10, fontWeight: 700 }} />
                    <YAxis domain={[0, 100]} tick={{ fill: '#6B5344', fontSize: 10 }} />
                    <Tooltip
                      contentStyle={{
                        backgroundColor: '#FAF7F2',
                        borderColor: '#DDD0C0',
                        borderRadius: 12,
                        direction: 'rtl',
                        textAlign: 'right',
                        fontSize: 12
                      }}
                    />
                    <Legend wrapperStyle={{ fontSize: 11, fontWeight: 700, direction: 'rtl' }} />
                    <Bar
                      dataKey="avgTotal"
                      name="متوسط المجموع (/100)"
                      fill="#8A5832"
                      radius={[6, 6, 0, 0]}
                      maxBarSize={30}
                      isAnimationActive={!disableAnimation}
                    />
                    <Line
                      type="monotone"
                      dataKey="passRate"
                      name="نسبة النجاح (%)"
                      stroke="#3A5A40"
                      strokeWidth={2.5}
                      dot={{ r: 4, fill: '#3A5A40' }}
                      isAnimationActive={!disableAnimation}
                    />
                  </ComposedChart>
                </ResponsiveContainer>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
