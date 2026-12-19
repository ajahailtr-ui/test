import React, { useMemo, useRef, useState } from 'react';
import {
  Activity,
  AlertTriangle,
  ArrowUpRight,
  Award,
  BarChart3,
  CheckCircle2,
  ClipboardCheck,
  Download,
  FileSpreadsheet,
  Filter,
  Gauge,
  GraduationCap,
  Layers,
  Printer,
  RotateCcw,
  Search,
  Target,
  TrendingUp,
  Users
} from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ComposedChart,
  Legend,
  Line,
  LineChart,
  PolarAngleAxis,
  PolarGrid,
  PolarRadiusAxis,
  Radar,
  RadarChart,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis
} from 'recharts';
import * as XLSX from 'xlsx';
import { useApp } from '../../context/AppContext';
import { ACADEMIC_TERM } from '../../data/initialData';
import { Course, DepartmentId, Exam, ExamSubmission } from '../../types';
import { isExamAssignedToLevel } from '../../utils/examAccess';
import { ALL_LEVELS, formatLevelLabel, formatShortLevelLabel } from '../../utils/levels';
import { downloadElementAsPdf, triggerCourseReportPrint } from '../../utils/pdfExport';
import {
  getSubmissionCourseworkPart,
  getSubmissionExamPart,
  getSubmissionFinalScore
} from '../common/SpecialtyResultsRecharts';

interface EngineeringKpiComparisonPanelProps {
  onOpenDepartment?: (deptId: DepartmentId) => void;
}

type DeptScopeMode = 'four_engineering' | 'all_five';
type SortMetricKey =
  | 'passRate'
  | 'avgTotal'
  | 'avgExam'
  | 'honorsRate'
  | 'compositeIndex'
  | 'surveyAvg';
type BenchmarkFilterMode = 'all' | 'needs_intervention' | 'high_performing';

const FOUR_ENGINEERING_IDS: DepartmentId[] = ['civil', 'surveying', 'software', 'medical'];

const DEPT_COLORS: Record<DepartmentId, string> = {
  civil: '#8A5832',
  surveying: '#3A5A40',
  software: '#2C4F6B',
  medical: '#A24838',
  bridging: '#6B5344'
};

const SHORT_DEPT_NAMES: Record<DepartmentId, string> = {
  civil: 'الإنشاءات المدنية',
  surveying: 'المساحة',
  software: 'برمجيات الحاسب',
  medical: 'الأجهزة الطبية',
  bridging: 'التجسيري'
};

const TOOLTIP_STYLE = {
  backgroundColor: '#FAF7F2',
  borderColor: '#DDD0C0',
  borderRadius: 10,
  direction: 'rtl' as const,
  textAlign: 'right' as const,
  fontSize: 12,
  color: '#2B180D'
};

const round1 = (val: number) => Math.round(val * 10) / 10;

interface DeptKpiSummary {
  id: DepartmentId;
  name: string;
  shortName: string;
  code: string;
  color: string;
  traineesCount: number;
  coursesCount: number;
  examsCount: number;
  publishedExamsCount: number;
  submissionsCount: number;
  gradedCount: number;
  pendingGradingCount: number;
  passedCount: number;
  failedCount: number;
  passRate: number;
  avgExam: number;
  avgCoursework: number;
  avgTotal: number;
  examPct: number;
  cwPct: number;
  assessmentGapPct: number;
  honorsCount: number;
  honorsRate: number;
  supportCount: number;
  supportRate: number;
  examParticipationRate: number;
  surveyCount: number;
  surveyAvg: number;
  surveyPct: number;
  portfolioRate: number;
  approvedFormsRate: number;
  graduateCompatRate: number;
  compositeIndex: number;
  bracketCounts: {
    excellent: number;
    veryGood: number;
    good: number;
    acceptable: number;
    fail: number;
  };
  bracketPcts: {
    excellent: number;
    veryGood: number;
    good: number;
    acceptable: number;
    fail: number;
  };
  statusLabel: 'أداء متميز' | 'مستقر' | 'يحتاج تدخل' | 'بانتظار رصد';
  statusKey: 'high' | 'stable' | 'intervention' | 'empty';
}

function resolveSubmissionLevel(
  sub: ExamSubmission,
  courses: Course[],
  exams: Exam[]
): number | null {
  const course = courses.find(
    c =>
      c.departmentId === sub.departmentId &&
      c.code.trim().toUpperCase() === (sub.courseCode || '').trim().toUpperCase()
  );
  if (course) return course.level;
  const exam = exams.find(e => e.id === sub.examId);
  if (exam) return exam.levelNumber;
  return null;
}

export const EngineeringKpiComparisonPanel: React.FC<
  EngineeringKpiComparisonPanelProps
> = ({ onOpenDepartment }) => {
  const {
    departments,
    courses,
    exams,
    submissions,
    surveys,
    users,
    trainerPortfolios,
    evaluationFormRecords,
    graduateTracks
  } = useApp();

  const [scopeMode, setScopeMode] = useState<DeptScopeMode>('four_engineering');
  const [levelFilter, setLevelFilter] = useState<number | 'all'>('all');
  const [sortBy, setSortBy] = useState<SortMetricKey>('passRate');
  const [selectedDeptDrill, setSelectedDeptDrill] = useState<DepartmentId | 'all'>('all');
  const [courseFilterMode, setCourseFilterMode] =
    useState<BenchmarkFilterMode>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [isExportingPdf, setIsExportingPdf] = useState(false);
  const [exportNotice, setExportNotice] = useState('');

  const reportRef = useRef<HTMLDivElement>(null);

  const activeDepartments = useMemo(() => {
    if (scopeMode === 'four_engineering') {
      return FOUR_ENGINEERING_IDS.map(id => departments.find(d => d.id === id)).filter(
        (d): d is NonNullable<typeof d> => Boolean(d)
      );
    }
    return departments;
  }, [departments, scopeMode]);

  const activeDepartmentIds = useMemo(
    () => new Set(activeDepartments.map(d => d.id)),
    [activeDepartments]
  );

  // Core KPI engine per department
  const deptKpiList = useMemo<DeptKpiSummary[]>(() => {
    return activeDepartments.map(dept => {
      const deptCourses = courses.filter(
        c =>
          c.departmentId === dept.id &&
          (levelFilter === 'all' || c.level === levelFilter)
      );
      const deptTrainees = users.filter(
        u =>
          u.role === 'trainee' &&
          u.departmentId === dept.id &&
          (levelFilter === 'all' || u.levelNumber === levelFilter)
      );
      const deptExams = exams.filter(
        e =>
          e.departmentId === dept.id &&
          (levelFilter === 'all' || isExamAssignedToLevel(e, levelFilter))
      );
      const publishedExamsCount = deptExams.filter(
        e => e.status === 'published'
      ).length;

      const deptSubmissions = submissions.filter(s => {
        if (s.departmentId !== dept.id) return false;
        if (levelFilter === 'all') return true;
        const lvl = resolveSubmissionLevel(s, courses, exams);
        return lvl === levelFilter;
      });

      const graded = deptSubmissions.filter(s => !s.pendingManualGrading);
      const pendingGradingCount = deptSubmissions.length - graded.length;
      const passedCount = graded.filter(
        s => s.isPassed || getSubmissionFinalScore(s) >= 60
      ).length;
      const failedCount = Math.max(0, graded.length - passedCount);
      const passRate =
        graded.length > 0 ? round1((passedCount / graded.length) * 100) : 0;

      const avgExam =
        graded.length > 0
          ? round1(
              graded.reduce((sum, s) => sum + getSubmissionExamPart(s), 0) /
                graded.length
            )
          : 0;
      const avgCoursework =
        graded.length > 0
          ? round1(
              graded.reduce((sum, s) => sum + getSubmissionCourseworkPart(s), 0) /
                graded.length
            )
          : 0;
      const avgTotal =
        graded.length > 0
          ? round1(
              graded.reduce((sum, s) => sum + getSubmissionFinalScore(s), 0) /
                graded.length
            )
          : 0;

      const examPct = round1((avgExam / 60) * 100);
      const cwPct = round1((avgCoursework / 40) * 100);
      const assessmentGapPct = round1(Math.abs(examPct - cwPct));

      const honorsCount = graded.filter(
        s => getSubmissionFinalScore(s) >= 90
      ).length;
      const supportCount = graded.filter(
        s => getSubmissionFinalScore(s) < 60
      ).length;
      const honorsRate =
        graded.length > 0 ? round1((honorsCount / graded.length) * 100) : 0;
      const supportRate =
        graded.length > 0 ? round1((supportCount / graded.length) * 100) : 0;

      const uniqueExaminees = new Set(
        deptSubmissions.map(s => s.traineeId || s.traineeNationalId || s.traineeName)
      ).size;
      const examParticipationRate =
        deptTrainees.length > 0
          ? Math.min(100, round1((uniqueExaminees / deptTrainees.length) * 100))
          : 0;

      const deptSurveys = surveys.filter(sv => sv.departmentId === dept.id);
      const surveyAvg =
        deptSurveys.length > 0
          ? round1(
              deptSurveys.reduce((sum, sv) => sum + sv.averageScore, 0) /
                deptSurveys.length
            )
          : 0;
      const surveyPct = round1((surveyAvg / 5) * 100);

      // Portfolio completeness across scoped courses (4 models per course)
      const deptPortfolios = trainerPortfolios.filter(
        p => p.departmentId === dept.id
      );
      const courseCodesSet = new Set(
        deptCourses.map(c => c.code.trim().toUpperCase())
      );
      const matchedPairs = new Set(
        deptPortfolios
          .filter(
            p =>
              levelFilter === 'all' ||
              courseCodesSet.has((p.courseCode || '').trim().toUpperCase())
          )
          .map(
            p => `${(p.courseCode || 'GEN').trim().toUpperCase()}::${p.recordType}`
          )
      );
      const requiredPortfolioModels = Math.max(1, deptCourses.length * 4);
      const portfolioRate = Math.min(
        100,
        round1((matchedPairs.size / requiredPortfolioModels) * 100)
      );

      // Evaluation Forms approval rate
      const deptForms = evaluationFormRecords.filter(
        f => f.departmentId === dept.id || f.departmentId === 'all'
      );
      const approvedForms = deptForms.filter(f => f.status === 'معتمد').length;
      const approvedFormsRate =
        deptForms.length > 0
          ? round1((approvedForms / deptForms.length) * 100)
          : 0;

      // Graduate compatibility rate
      const deptGrads = graduateTracks.filter(g => g.departmentId === dept.id);
      const compatibleGrads = deptGrads.filter(g => g.trackCompatible).length;
      const graduateCompatRate =
        deptGrads.length > 0
          ? round1((compatibleGrads / deptGrads.length) * 100)
          : 0;

      // Weighted composite KPI index (grounded strictly in real components)
      const compositeIndex = round1(
        passRate * 0.4 +
          avgTotal * 0.25 +
          surveyPct * 0.15 +
          portfolioRate * 0.1 +
          approvedFormsRate * 0.1
      );

      // Grade brackets
      const excellent = honorsCount;
      const veryGood = graded.filter(s => {
        const sc = getSubmissionFinalScore(s);
        return sc >= 80 && sc < 90;
      }).length;
      const good = graded.filter(s => {
        const sc = getSubmissionFinalScore(s);
        return sc >= 70 && sc < 80;
      }).length;
      const acceptable = graded.filter(s => {
        const sc = getSubmissionFinalScore(s);
        return sc >= 60 && sc < 70;
      }).length;
      const fail = failedCount;

      const toPct = (n: number) =>
        graded.length > 0 ? round1((n / graded.length) * 100) : 0;

      let statusLabel: DeptKpiSummary['statusLabel'] = 'مستقر';
      let statusKey: DeptKpiSummary['statusKey'] = 'stable';
      if (graded.length === 0) {
        statusLabel = 'بانتظار رصد';
        statusKey = 'empty';
      } else if (passRate >= 80 && avgTotal >= 75) {
        statusLabel = 'أداء متميز';
        statusKey = 'high';
      } else if (passRate < 65 || avgTotal < 65) {
        statusLabel = 'يحتاج تدخل';
        statusKey = 'intervention';
      }

      return {
        id: dept.id,
        name: dept.name,
        shortName: SHORT_DEPT_NAMES[dept.id] || dept.name,
        code: dept.code,
        color: DEPT_COLORS[dept.id] || '#8A5832',
        traineesCount: deptTrainees.length,
        coursesCount: deptCourses.length,
        examsCount: deptExams.length,
        publishedExamsCount,
        submissionsCount: deptSubmissions.length,
        gradedCount: graded.length,
        pendingGradingCount,
        passedCount,
        failedCount,
        passRate,
        avgExam,
        avgCoursework,
        avgTotal,
        examPct,
        cwPct,
        assessmentGapPct,
        honorsCount,
        honorsRate,
        supportCount,
        supportRate,
        examParticipationRate,
        surveyCount: deptSurveys.length,
        surveyAvg,
        surveyPct,
        portfolioRate,
        approvedFormsRate,
        graduateCompatRate,
        compositeIndex,
        bracketCounts: { excellent, veryGood, good, acceptable, fail },
        bracketPcts: {
          excellent: toPct(excellent),
          veryGood: toPct(veryGood),
          good: toPct(good),
          acceptable: toPct(acceptable),
          fail: toPct(fail)
        },
        statusLabel,
        statusKey
      };
    });
  }, [
    activeDepartments,
    courses,
    users,
    exams,
    submissions,
    surveys,
    trainerPortfolios,
    evaluationFormRecords,
    graduateTracks,
    levelFilter
  ]);

  const sortedDeptKpis = useMemo(() => {
    return [...deptKpiList].sort((a, b) => {
      if (sortBy === 'passRate') return b.passRate - a.passRate || b.avgTotal - a.avgTotal;
      if (sortBy === 'avgTotal') return b.avgTotal - a.avgTotal;
      if (sortBy === 'avgExam') return b.avgExam - a.avgExam;
      if (sortBy === 'honorsRate') return b.honorsRate - a.honorsRate;
      if (sortBy === 'surveyAvg') return b.surveyAvg - a.surveyAvg;
      return b.compositeIndex - a.compositeIndex;
    });
  }, [deptKpiList, sortBy]);

  // Aggregate metrics across active scope
  const aggregateKpis = useMemo(() => {
    const totalGraded = deptKpiList.reduce((acc, d) => acc + d.gradedCount, 0);
    const totalPassed = deptKpiList.reduce((acc, d) => acc + d.passedCount, 0);
    const totalFailed = deptKpiList.reduce((acc, d) => acc + d.failedCount, 0);
    const totalPending = deptKpiList.reduce((acc, d) => acc + d.pendingGradingCount, 0);
    const totalTrainees = deptKpiList.reduce((acc, d) => acc + d.traineesCount, 0);
    const totalHonors = deptKpiList.reduce((acc, d) => acc + d.honorsCount, 0);

    const overallPassRate =
      totalGraded > 0 ? round1((totalPassed / totalGraded) * 100) : 0;

    const weightedTotal =
      totalGraded > 0
        ? round1(
            deptKpiList.reduce((acc, d) => acc + d.avgTotal * d.gradedCount, 0) /
              totalGraded
          )
        : 0;
    const weightedExam =
      totalGraded > 0
        ? round1(
            deptKpiList.reduce((acc, d) => acc + d.avgExam * d.gradedCount, 0) /
              totalGraded
          )
        : 0;
    const weightedCw =
      totalGraded > 0
        ? round1(
            deptKpiList.reduce(
              (acc, d) => acc + d.avgCoursework * d.gradedCount,
              0
            ) / totalGraded
          )
        : 0;

    const honorsRate =
      totalGraded > 0 ? round1((totalHonors / totalGraded) * 100) : 0;

    const deptsWithData = deptKpiList.filter(d => d.gradedCount > 0);
    const leaderDept =
      deptsWithData.length > 0
        ? [...deptsWithData].sort((a, b) => b.passRate - a.passRate)[0]
        : null;
    const lowestDept =
      deptsWithData.length > 0
        ? [...deptsWithData].sort((a, b) => a.passRate - b.passRate)[0]
        : null;
    const passRateSpread =
      leaderDept && lowestDept
        ? round1(leaderDept.passRate - lowestDept.passRate)
        : 0;

    const avgPortfolioRate =
      deptKpiList.length > 0
        ? round1(
            deptKpiList.reduce((acc, d) => acc + d.portfolioRate, 0) /
              deptKpiList.length
          )
        : 0;
    const avgSurveyScore =
      deptKpiList.filter(d => d.surveyCount > 0).length > 0
        ? round1(
            deptKpiList
              .filter(d => d.surveyCount > 0)
              .reduce((acc, d) => acc + d.surveyAvg, 0) /
              deptKpiList.filter(d => d.surveyCount > 0).length
          )
        : 0;

    return {
      totalGraded,
      totalPassed,
      totalFailed,
      totalPending,
      totalTrainees,
      overallPassRate,
      weightedTotal,
      weightedExam,
      weightedCw,
      honorsRate,
      leaderDept,
      lowestDept,
      passRateSpread,
      avgPortfolioRate,
      avgSurveyScore
    };
  }, [deptKpiList]);

  // 1. Composed Chart data (pass rate + exam % + cw % + honors %)
  const passRateComposedData = useMemo(
    () =>
      sortedDeptKpis.map(d => ({
        name: d.shortName,
        passRate: d.passRate,
        examPct: d.examPct,
        cwPct: d.cwPct,
        honorsRate: d.honorsRate,
        avgTotal: d.avgTotal
      })),
    [sortedDeptKpis]
  );

  // 2. Multi-Axis Radar Data comparing the 4 departments simultaneously
  const radarComparisonData = useMemo(() => {
    const axes: Array<{
      axis: string;
      getVal: (d: DeptKpiSummary) => number;
    }> = [
      { axis: 'معدل الاجتياز', getVal: d => d.passRate },
      { axis: 'متوسط التحصيل', getVal: d => d.avgTotal },
      { axis: 'معدل الامتياز', getVal: d => d.honorsRate },
      { axis: 'رضا المتدربين', getVal: d => d.surveyPct },
      { axis: 'ملف المدرب', getVal: d => d.portfolioRate },
      { axis: 'مشاركة الاختبار', getVal: d => d.examParticipationRate }
    ];

    return axes.map(ax => {
      const row: Record<string, string | number> = { axis: ax.axis };
      activeDepartments.forEach(dept => {
        const found = deptKpiList.find(item => item.id === dept.id);
        row[dept.id] = found ? found[
          ax.axis === 'معدل الاجتياز'
            ? 'passRate'
            : ax.axis === 'متوسط التحصيل'
            ? 'avgTotal'
            : ax.axis === 'معدل الامتياز'
            ? 'honorsRate'
            : ax.axis === 'رضا المتدربين'
            ? 'surveyPct'
            : ax.axis === 'ملف المدرب'
            ? 'portfolioRate'
            : 'examParticipationRate'
        ] : 0;
      });
      return row;
    });
  }, [activeDepartments, deptKpiList]);

  // 3. Level-by-Department Pass Rate Matrix (Levels 1..8 + 9 when applicable)
  const levelMatrixRows = useMemo(() => {
    const targetLevels =
      levelFilter !== 'all'
        ? [levelFilter]
        : scopeMode === 'four_engineering'
        ? ALL_LEVELS.filter(l => l <= 8)
        : ALL_LEVELS;

    return targetLevels.map(lvl => {
      const cells: Record<
        string,
        {
          passRate: number | null;
          passed: number;
          total: number;
          avgTotal: number;
        }
      > = {};

      const linePoint: Record<string, string | number | null> = {
        levelLabel: formatShortLevelLabel(lvl),
        fullLabel: formatLevelLabel(lvl)
      };

      activeDepartments.forEach(dept => {
        const subs = submissions.filter(s => {
          if (s.departmentId !== dept.id || s.pendingManualGrading) return false;
          const resolved = resolveSubmissionLevel(s, courses, exams);
          return resolved === lvl;
        });

        if (subs.length === 0) {
          cells[dept.id] = { passRate: null, passed: 0, total: 0, avgTotal: 0 };
          linePoint[dept.id] = null;
        } else {
          const passed = subs.filter(
            s => s.isPassed || getSubmissionFinalScore(s) >= 60
          ).length;
          const passRate = round1((passed / subs.length) * 100);
          const avgTotal = round1(
            subs.reduce((acc, s) => acc + getSubmissionFinalScore(s), 0) /
              subs.length
          );
          cells[dept.id] = {
            passRate,
            passed,
            total: subs.length,
            avgTotal
          };
          linePoint[dept.id] = passRate;
        }
      });

      return {
        level: lvl,
        levelLabel: formatLevelLabel(lvl),
        cells,
        linePoint
      };
    });
  }, [activeDepartments, submissions, courses, exams, levelFilter, scopeMode]);

  const levelTrajectoryData = useMemo(
    () => levelMatrixRows.map(r => r.linePoint),
    [levelMatrixRows]
  );

  // 4. Grade Brackets Stacked Comparison Data
  const bracketStackedData = useMemo(
    () =>
      sortedDeptKpis.map(d => ({
        name: d.shortName,
        excellent: d.bracketPcts.excellent,
        veryGood: d.bracketPcts.veryGood,
        good: d.bracketPcts.good,
        acceptable: d.bracketPcts.acceptable,
        fail: d.bracketPcts.fail
      })),
    [sortedDeptKpis]
  );

  // 5. Course-level pass rate diagnostic across engineering departments
  const courseBenchmarkRows = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return courses
      .filter(c => {
        if (!activeDepartmentIds.has(c.departmentId)) return false;
        if (selectedDeptDrill !== 'all' && c.departmentId !== selectedDeptDrill)
          return false;
        if (levelFilter !== 'all' && c.level !== levelFilter) return false;
        return true;
      })
      .map(c => {
        const cSubs = submissions.filter(
          s =>
            s.departmentId === c.departmentId &&
            (s.courseCode || '').trim().toUpperCase() ===
              c.code.trim().toUpperCase() &&
            !s.pendingManualGrading
        );
        const passed = cSubs.filter(
          s => s.isPassed || getSubmissionFinalScore(s) >= 60
        ).length;
        const passRate =
          cSubs.length > 0 ? round1((passed / cSubs.length) * 100) : null;
        const avgExam =
          cSubs.length > 0
            ? round1(
                cSubs.reduce((sum, s) => sum + getSubmissionExamPart(s), 0) /
                  cSubs.length
              )
            : 0;
        const avgCw =
          cSubs.length > 0
            ? round1(
                cSubs.reduce(
                  (sum, s) => sum + getSubmissionCourseworkPart(s),
                  0
                ) / cSubs.length
              )
            : 0;
        const avgTotal =
          cSubs.length > 0
            ? round1(
                cSubs.reduce((sum, s) => sum + getSubmissionFinalScore(s), 0) /
                  cSubs.length
              )
            : 0;

        let statusKey: 'intervention' | 'high' | 'stable' | 'empty' = 'stable';
        let statusLabel = 'أداء مستقر';
        if (cSubs.length === 0) {
          statusKey = 'empty';
          statusLabel = 'بانتظار اختبار';
        } else if (passRate !== null && passRate < 65) {
          statusKey = 'intervention';
          statusLabel = 'يتطلب معالجة';
        } else if (passRate !== null && passRate >= 85 && avgTotal >= 80) {
          statusKey = 'high';
          statusLabel = 'اجتياز متميز';
        }

        return {
          code: c.code,
          nameAr: c.nameAr,
          departmentId: c.departmentId,
          deptName: SHORT_DEPT_NAMES[c.departmentId] || c.departmentId,
          level: c.level,
          levelLabel: formatLevelLabel(c.level),
          attempts: cSubs.length,
          passed,
          failed: Math.max(0, cSubs.length - passed),
          passRate,
          avgExam,
          avgCw,
          avgTotal,
          statusKey,
          statusLabel
        };
      })
      .filter(row => {
        if (
          courseFilterMode === 'needs_intervention' &&
          row.statusKey !== 'intervention'
        )
          return false;
        if (courseFilterMode === 'high_performing' && row.statusKey !== 'high')
          return false;
        if (!q) return true;
        return (
          row.nameAr.toLowerCase().includes(q) ||
          row.code.toLowerCase().includes(q) ||
          row.deptName.toLowerCase().includes(q) ||
          row.levelLabel.toLowerCase().includes(q)
        );
      })
      .sort((a, b) => {
        if (a.attempts === 0 && b.attempts > 0) return 1;
        if (b.attempts === 0 && a.attempts > 0) return -1;
        return (a.passRate ?? 0) - (b.passRate ?? 0);
      });
  }, [
    courses,
    activeDepartmentIds,
    selectedDeptDrill,
    levelFilter,
    submissions,
    courseFilterMode,
    searchQuery
  ]);

  const hasActiveFilters =
    scopeMode !== 'four_engineering' ||
    levelFilter !== 'all' ||
    selectedDeptDrill !== 'all' ||
    courseFilterMode !== 'all' ||
    searchQuery.trim() !== '';

  const handleResetFilters = () => {
    setScopeMode('four_engineering');
    setLevelFilter('all');
    setSelectedDeptDrill('all');
    setCourseFilterMode('all');
    setSearchQuery('');
  };

  const handleExportPdf = async () => {
    if (!reportRef.current || isExportingPdf) return;
    setIsExportingPdf(true);
    setExportNotice('');
    await new Promise(resolve => setTimeout(resolve, 140));
    const dateStamp = new Date().toISOString().slice(0, 10);
    const res = await downloadElementAsPdf({
      element: reportRef.current,
      fileName: `لوحة_مؤشرات_KPI_الأقسام_الهندسية_${dateStamp}.pdf`
    });
    setIsExportingPdf(false);
    if (res.ok) {
      setExportNotice(`تم تصدير تقرير KPI والمقارنة الهندسية (${res.fileName}).`);
      setTimeout(() => setExportNotice(''), 5000);
    } else if (res.error) {
      setExportNotice(res.error);
    }
  };

  const handleExportExcel = () => {
    const wb = XLSX.utils.book_new();

    const deptRows = sortedDeptKpis.map((d, idx) => ({
      'الترتيب': idx + 1,
      'القسم': d.name,
      'الكود': d.code,
      'المتدربون': d.traineesCount,
      'المقررات': d.coursesCount,
      'الاختبارات المنشورة': d.publishedExamsCount,
      'المرصود المصحح': d.gradedCount,
      'الناجحون': d.passedCount,
      'الراسبون': d.failedCount,
      'معدل الاجتياز (%)': d.passRate,
      'متوسط الاختبار (/60)': d.avgExam,
      'متوسط أعمال السنة (/40)': d.avgCoursework,
      'المجموع الكلي (/100)': d.avgTotal,
      'معدل الامتياز (%)': d.honorsRate,
      'متوسط الرضا (/5)': d.surveyAvg,
      'اكتمال ملف المدرب (%)': d.portfolioRate,
      'مؤشر الكفاءة المركب': d.compositeIndex,
      'التصنيف': d.statusLabel
    }));
    const wsDepts = XLSX.utils.json_to_sheet(deptRows);
    XLSX.utils.book_append_sheet(wb, wsDepts, 'مقارنة الأقسام');

    const levelRows = levelMatrixRows.map(row => {
      const obj: Record<string, string | number> = {
        'المستوى': row.levelLabel
      };
      activeDepartments.forEach(d => {
        const cell = row.cells[d.id];
        obj[SHORT_DEPT_NAMES[d.id] || d.name] =
          cell && cell.passRate !== null
            ? `${cell.passRate}% (${cell.passed}/${cell.total})`
            : '—';
      });
      return obj;
    });
    const wsLevels = XLSX.utils.json_to_sheet(levelRows);
    XLSX.utils.book_append_sheet(wb, wsLevels, 'مصفوفة المستويات');

    const courseRows = courseBenchmarkRows.slice(0, 120).map(c => ({
      'الكود': c.code,
      'المقرر': c.nameAr,
      'القسم': c.deptName,
      'المستوى': c.levelLabel,
      'المحاولات': c.attempts,
      'الناجحون': c.passed,
      'معدل الاجتياز (%)': c.passRate ?? 0,
      'الاختبار (/60)': c.avgExam,
      'الأعمال (/40)': c.avgCw,
      'المجموع (/100)': c.avgTotal,
      'الحالة': c.statusLabel
    }));
    const wsCourses = XLSX.utils.json_to_sheet(courseRows);
    XLSX.utils.book_append_sheet(wb, wsCourses, 'تشخيص المقررات');

    const dateStamp = new Date().toISOString().slice(0, 10);
    XLSX.writeFile(wb, `مقارنة_KPI_الأقسام_الهندسية_${dateStamp}.xlsx`);
    setExportNotice('تم تحميل ملف Excel الشامل لمقارنة الأقسام الهندسية الأربعة.');
    setTimeout(() => setExportNotice(''), 4000);
  };

  return (
    <div
      ref={reportRef}
      className="space-y-6 text-[#2B180D] print-course-report-sheet"
      dir="rtl"
    >
      {/* Top Executive Header + Actions */}
      <div className="bg-white border border-[#DDD0C0] rounded-2xl p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2 text-xs text-[#6B5344]">
            <span className="font-bold text-[#8A5832]">لوحة مؤشرات قياس الأداء المقارنة</span>
            <span aria-hidden="true">·</span>
            <span>{ACADEMIC_TERM}</span>
            <span aria-hidden="true">·</span>
            <span className="tabular-nums">
              {scopeMode === 'four_engineering'
                ? 'الأقسام الهندسية الأربعة'
                : 'كافة التخصصات (5 أقسام)'}
            </span>
          </div>
          <h2 className="text-xl sm:text-2xl font-black text-[#2B180D] tracking-tight">
            مقارنة معدلات اجتياز المتدربين ومؤشرات KPI للأقسام الهندسية
          </h2>
          <p className="text-xs text-[#6B5344]">
            رصد حي لنسب الاجتياز، توازن الاختبار (60) وأعمال السنة (40)، كفاءة المستويات الدراسية، واكتمال متطلبات التقويم في كل قسم.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0 no-print">
          <button
            type="button"
            onClick={handleExportPdf}
            disabled={isExportingPdf}
            className="px-4 py-2 rounded-xl bg-[#3E2718] hover:bg-[#2B1B10] disabled:opacity-60 text-[#FAF7F2] font-bold text-xs flex items-center gap-2 cursor-pointer transition-colors whitespace-nowrap shrink-0"
          >
            <Download className="w-4 h-4 text-[#E2B77D]" />
            <span>{isExportingPdf ? 'جاري تجهيز PDF...' : 'تصدير PDF'}</span>
          </button>

          <button
            type="button"
            onClick={handleExportExcel}
            className="px-3.5 py-2 rounded-xl bg-[#EBF3EC] hover:bg-[#DDECE0] border border-[#C5DEC9] text-[#3A5A40] font-bold text-xs flex items-center gap-2 cursor-pointer transition-colors whitespace-nowrap shrink-0"
          >
            <FileSpreadsheet className="w-4 h-4" />
            <span>تصدير Excel</span>
          </button>

          <button
            type="button"
            onClick={() => triggerCourseReportPrint()}
            className="px-3.5 py-2 rounded-xl bg-[#FAF7F2] hover:bg-[#F2ECE3] border border-[#DDD0C0] text-[#3E2718] font-bold text-xs flex items-center gap-2 cursor-pointer transition-colors whitespace-nowrap shrink-0"
          >
            <Printer className="w-4 h-4 text-[#8A5832]" />
            <span>طباعة</span>
          </button>
        </div>
      </div>

      {exportNotice && (
        <div className="p-3 rounded-xl bg-[#EBF3EC] border border-[#C5DEC9] text-[#3A5A40] text-xs font-bold flex items-center gap-2 no-print">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>{exportNotice}</span>
        </div>
      )}

      {/* Interactive Scope, Level & Sorting Controls Bar */}
      <div className="bg-[#FAF7F2] border border-[#DDD0C0] rounded-2xl p-4 space-y-3 no-print">
        <div className="flex flex-wrap items-center justify-between gap-3">
          {/* Department Scope Switcher */}
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-xs font-bold text-[#5A4234] inline-flex items-center gap-1.5">
              <Filter className="w-3.5 h-3.5 text-[#8A5832]" />
              <span>نطاق المقارنة:</span>
            </span>
            <div className="flex items-center gap-1 p-1 bg-[#EDE3D6] border border-[#D8C7B5] rounded-xl">
              <button
                type="button"
                onClick={() => setScopeMode('four_engineering')}
                className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                  scopeMode === 'four_engineering'
                    ? 'bg-[#3E2718] text-[#FAF7F2]'
                    : 'text-[#5A4234] hover:text-[#2B180D]'
                }`}
              >
                الأقسام الهندسية الأربعة (4)
              </button>
              <button
                type="button"
                onClick={() => setScopeMode('all_five')}
                className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                  scopeMode === 'all_five'
                    ? 'bg-[#3E2718] text-[#FAF7F2]'
                    : 'text-[#5A4234] hover:text-[#2B180D]'
                }`}
              >
                شامل القسم التجسيري (5)
              </button>
            </div>
          </div>

          {/* Metric Ranking Selector */}
          <div className="flex flex-wrap items-center gap-2">
            <label
              htmlFor="kpi-sort-select"
              className="text-xs font-bold text-[#5A4234]"
            >
              ترتيب الأقسام حسب:
            </label>
            <select
              id="kpi-sort-select"
              value={sortBy}
              onChange={e => setSortBy(e.target.value as SortMetricKey)}
              className="px-3 py-1.5 rounded-xl bg-white border border-[#D8C7B5] text-xs font-bold text-[#2B180D] focus:outline-none focus:border-[#8A5832] cursor-pointer"
            >
              <option value="passRate">معدل اجتياز المتدربين (%)</option>
              <option value="avgTotal">متوسط المجموع الكلي (/100)</option>
              <option value="avgExam">متوسط الاختبار النهائي (/60)</option>
              <option value="honorsRate">نسبة التفوق والامتياز (≥90%)</option>
              <option value="surveyAvg">متوسط رضا المتدربين (/5)</option>
              <option value="compositeIndex">مؤشر الأداء المركب KPI</option>
            </select>

            {hasActiveFilters && (
              <button
                type="button"
                onClick={handleResetFilters}
                className="px-3 py-1.5 rounded-xl bg-white hover:bg-[#F2ECE3] border border-[#DDD0C0] text-xs font-bold text-[#8A5832] inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>إعادة ضبط</span>
              </button>
            )}
          </div>
        </div>

        {/* Training Level Filter Strip */}
        <div className="flex flex-wrap items-center gap-1.5 pt-2 border-t border-[#E6DACD]">
          <span className="text-xs font-bold text-[#5A4234] inline-flex items-center gap-1.5 ml-1">
            <Layers className="w-3.5 h-3.5 text-[#8A5832]" />
            <span>المستوى التدريبي:</span>
          </span>
          <button
            type="button"
            onClick={() => setLevelFilter('all')}
            className={`px-2.5 py-1 rounded-lg text-xs font-bold cursor-pointer transition-colors whitespace-nowrap shrink-0 ${
              levelFilter === 'all'
                ? 'bg-[#3E2718] text-[#FAF7F2]'
                : 'bg-white border border-[#DDD0C0] text-[#5A4234] hover:text-[#2B180D]'
            }`}
          >
            كافة المستويات
          </button>
          {ALL_LEVELS.map(lvl => (
            <button
              key={lvl}
              type="button"
              onClick={() => setLevelFilter(lvl)}
              className={`px-2.5 py-1 rounded-lg text-xs font-bold cursor-pointer transition-colors whitespace-nowrap shrink-0 ${
                levelFilter === lvl
                  ? 'bg-[#8A5832] text-white'
                  : 'bg-white border border-[#DDD0C0] text-[#5A4234] hover:text-[#2B180D]'
              }`}
            >
              {formatLevelLabel(lvl)}
            </button>
          ))}
        </div>
      </div>

      {/* 5 Executive Tabular KPI Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
        <div className="bg-white border border-[#DDD0C0] rounded-2xl p-4 space-y-1">
          <div className="flex items-center justify-between text-xs text-[#6B5344]">
            <span>معدل الاجتياز المجمع</span>
            <Target className="w-4 h-4 text-[#3A5A40]" />
          </div>
          <div className="text-2xl font-black text-[#2B180D] tabular-nums font-mono">
            {aggregateKpis.overallPassRate}%
          </div>
          <div className="text-[11px] text-[#3A5A40] font-bold tabular-nums">
            ناجح: {aggregateKpis.totalPassed} من أصل {aggregateKpis.totalGraded} نتيجة
          </div>
        </div>

        <div className="bg-white border border-[#DDD0C0] rounded-2xl p-4 space-y-1">
          <div className="flex items-center justify-between text-xs text-[#6B5344]">
            <span>الأعلى اجتيازاً والفارق</span>
            <Award className="w-4 h-4 text-[#8A5832]" />
          </div>
          <div className="text-lg font-black text-[#2B180D] truncate">
            {aggregateKpis.leaderDept ? aggregateKpis.leaderDept.shortName : 'لا يوجد رصد'}
          </div>
          <div className="text-[11px] text-[#8A5832] font-bold tabular-nums">
            {aggregateKpis.leaderDept
              ? `${aggregateKpis.leaderDept.passRate}% · فجوة الأقسام: ${aggregateKpis.passRateSpread} نقطة`
              : 'بانتظار رصد نتائج الاختبارات'}
          </div>
        </div>

        <div className="bg-white border border-[#DDD0C0] rounded-2xl p-4 space-y-1">
          <div className="flex items-center justify-between text-xs text-[#6B5344]">
            <span>توازن الدرجات (60 / 40)</span>
            <Gauge className="w-4 h-4 text-[#2C4F6B]" />
          </div>
          <div className="text-2xl font-black text-[#2B180D] tabular-nums font-mono">
            {aggregateKpis.weightedTotal}
            <span className="text-xs font-bold text-[#7A6354]"> / 100</span>
          </div>
          <div className="text-[11px] text-[#5A4234] font-bold tabular-nums">
            الاختبار {aggregateKpis.weightedExam}/60 · الأعمال {aggregateKpis.weightedCw}/40
          </div>
        </div>

        <div className="bg-white border border-[#DDD0C0] rounded-2xl p-4 space-y-1">
          <div className="flex items-center justify-between text-xs text-[#6B5344]">
            <span>الامتياز والدعم الأكاديمي</span>
            <AlertTriangle className="w-4 h-4 text-[#A24838]" />
          </div>
          <div className="text-2xl font-black text-[#2B180D] tabular-nums font-mono">
            {aggregateKpis.honorsRate}%
            <span className="text-xs font-bold text-[#3A5A40] mr-1">امتياز</span>
          </div>
          <div className="text-[11px] text-[#A24838] font-bold tabular-nums">
            دون حد 60: {aggregateKpis.totalFailed} · بانتظار تصحيح: {aggregateKpis.totalPending}
          </div>
        </div>

        <div className="bg-white border border-[#DDD0C0] rounded-2xl p-4 space-y-1">
          <div className="flex items-center justify-between text-xs text-[#6B5344]">
            <span>ملفات المدربين والرضا</span>
            <ClipboardCheck className="w-4 h-4 text-[#3A5A40]" />
          </div>
          <div className="text-2xl font-black text-[#2B180D] tabular-nums font-mono">
            {aggregateKpis.avgPortfolioRate}%
          </div>
          <div className="text-[11px] text-[#5A4234] font-bold tabular-nums">
            اكتمال ملفات المقررات · رضا المتدربين {aggregateKpis.avgSurveyScore}/5
          </div>
        </div>
      </div>

      {/* Department-by-Department Comparative Pass Rate Cards (Flat Single Elevation) */}
      <div className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-base font-black text-[#2B180D]">
              مقارنة الأداء التفصيلية بين الأقسام (مرتبة حسب{' '}
              {sortBy === 'passRate'
                ? 'معدل الاجتياز'
                : sortBy === 'avgTotal'
                ? 'متوسط المجموع'
                : sortBy === 'avgExam'
                ? 'درجة الاختبار'
                : sortBy === 'honorsRate'
                ? 'نسبة الامتياز'
                : sortBy === 'surveyAvg'
                ? 'رضا المتدربين'
                : 'المؤشر المركب'}
              )
            </h3>
            <p className="text-xs text-[#6B5344]">
              كل بطاقة تعرض المؤشرات المعتمدة للقسم وتوزيع الناجحين مقابل المحتاجين للدعم دون أي بيانات تقديرية
            </p>
          </div>
          <span className="text-xs font-bold text-[#7A6354] tabular-nums">
            إجمالي المتدربين المقيدين: {aggregateKpis.totalTrainees}
          </span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-4">
          {sortedDeptKpis.map((d, index) => {
            const statusColorClass =
              d.statusKey === 'high'
                ? 'text-[#3A5A40]'
                : d.statusKey === 'intervention'
                ? 'text-[#A24838]'
                : d.statusKey === 'empty'
                ? 'text-[#7A6354]'
                : 'text-[#8A5832]';

            const passWidth = Math.min(100, Math.max(0, d.passRate));

            return (
              <div
                key={d.id}
                className="bg-white border border-[#DDD0C0] rounded-2xl p-4 flex flex-col justify-between gap-3"
              >
                <div className="space-y-2">
                  <div className="flex items-center justify-between gap-2 text-xs text-[#6B5344]">
                    <span className="font-mono font-bold text-[#8A5832]">
                      #{index + 1} · {d.code}
                    </span>
                    <span className={`font-black ${statusColorClass}`}>
                      {d.statusLabel}
                    </span>
                  </div>

                  <div className="flex items-start justify-between gap-2">
                    <h4 className="text-base font-black text-[#2B180D] leading-snug">
                      {d.name}
                    </h4>
                    <div className="text-left shrink-0">
                      <div className="text-2xl font-black tabular-nums font-mono text-[#2B180D]">
                        {d.passRate}%
                      </div>
                      <div className="text-[10px] font-bold text-[#6B5344]">
                        معدل الاجتياز
                      </div>
                    </div>
                  </div>

                  {/* Pass vs Fail progress bar */}
                  <div className="space-y-1">
                    <div className="h-2 w-full rounded-full bg-[#EFE6DC] overflow-hidden flex">
                      <div
                        className="h-full transition-all"
                        style={{
                          width: `${passWidth}%`,
                          backgroundColor: d.color
                        }}
                      />
                    </div>
                    <div className="flex items-center justify-between text-[11px] text-[#6B5344] tabular-nums">
                      <span>
                        ناجح: <strong className="text-[#3A5A40]">{d.passedCount}</strong> · راسب:{' '}
                        <strong className="text-[#A24838]">{d.failedCount}</strong>
                      </span>
                      <span>
                        مرصود: <strong>{d.gradedCount}</strong>
                      </span>
                    </div>
                  </div>
                </div>

                {/* Hairline metric breakdown rows (no nested cards) */}
                <div className="pt-2.5 border-t border-[#EFE6DC] grid grid-cols-2 gap-x-3 gap-y-1.5 text-xs tabular-nums">
                  <div className="flex items-center justify-between">
                    <span className="text-[#6B5344]">المجموع</span>
                    <strong className="font-mono text-[#2B180D]">{d.avgTotal}/100</strong>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-[#6B5344]">الامتياز</span>
                    <strong className="font-mono text-[#3A5A40]">{d.honorsRate}%</strong>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-[#6B5344]">الاختبار</span>
                    <strong className="font-mono text-[#2B180D]">{d.avgExam}/60</strong>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-[#6B5344]">الأعمال</span>
                    <strong className="font-mono text-[#2B180D]">{d.avgCoursework}/40</strong>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-[#6B5344]">الاستبانات</span>
                    <strong className="font-mono text-[#2B180D]">{d.surveyAvg}/5</strong>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-[#6B5344]">المؤشر العام</span>
                    <strong className="font-mono text-[#8A5832]">{d.compositeIndex}%</strong>
                  </div>
                </div>

                <div className="pt-2 border-t border-[#EFE6DC] flex items-center justify-between text-[11px] text-[#6B5344] tabular-nums">
                  <span>
                    {d.traineesCount} متدرب · {d.coursesCount} مقرر · {d.publishedExamsCount} اختبار
                  </span>
                  {onOpenDepartment && (
                    <button
                      type="button"
                      onClick={() => onOpenDepartment(d.id)}
                      className="text-xs font-black text-[#8A5832] hover:text-[#3E2718] inline-flex items-center gap-1 cursor-pointer whitespace-nowrap shrink-0"
                    >
                      <span>فتح القسم</span>
                      <ArrowUpRight className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Charts Row 1: Pass Rate + Exam/Coursework Balance vs 6-Axis Radar */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <div className="lg:col-span-7 bg-white border border-[#DDD0C0] rounded-2xl p-5 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h4 className="text-sm font-black text-[#2B180D] flex items-center gap-2">
                <BarChart3 className="w-4 h-4 text-[#8A5832]" />
                <span>مقارنة معدل الاجتياز ومكونات التحصيل (الاختبار 60% / الأعمال 40%)</span>
              </h4>
              <p className="text-[11px] text-[#6B5344]">
                نسبة الأداء الفعلي لكل مكون مع خط مرجعي لعتبة الاجتياز (60%)
              </p>
            </div>
          </div>

          <div style={{ width: '100%', height: 280 }} dir="ltr">
            <ResponsiveContainer width="100%" height="100%" minWidth={0}>
              <ComposedChart
                data={passRateComposedData}
                margin={{ top: 12, right: 14, left: 0, bottom: 8 }}
              >
                <CartesianGrid strokeDasharray="3 3" stroke="#EFE6DC" />
                <XAxis
                  dataKey="name"
                  tick={{ fill: '#3E2718', fontSize: 11, fontWeight: 700 }}
                />
                <YAxis domain={[0, 100]} tick={{ fill: '#6B5344', fontSize: 10 }} />
                <Tooltip contentStyle={TOOLTIP_STYLE} />
                <Legend
                  wrapperStyle={{ fontSize: 11, fontWeight: 700, direction: 'rtl' }}
                />
                <ReferenceLine y={60} stroke="#A24838" strokeDasharray="4 4" />
                <Bar
                  dataKey="passRate"
                  name="معدل الاجتياز (%)"
                  fill="#3A5A40"
                  radius={[5, 5, 0, 0]}
                  maxBarSize={28}
                  isAnimationActive={!isExportingPdf}
                />
                <Bar
                  dataKey="examPct"
                  name="كفاءة الاختبار النهائي (%)"
                  fill="#3E2718"
                  radius={[5, 5, 0, 0]}
                  maxBarSize={24}
                  isAnimationActive={!isExportingPdf}
                />
                <Bar
                  dataKey="cwPct"
                  name="كفاءة أعمال السنة (%)"
                  fill="#C89D66"
                  radius={[5, 5, 0, 0]}
                  maxBarSize={24}
                  isAnimationActive={!isExportingPdf}
                />
                <Line
                  type="monotone"
                  dataKey="honorsRate"
                  name="نسبة الامتياز ≥90 (%)"
                  stroke="#2C4F6B"
                  strokeWidth={2.5}
                  dot={{ r: 4, fill: '#2C4F6B' }}
                  isAnimationActive={!isExportingPdf}
                />
              </ComposedChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* 6-Axis Radar Comparison */}
        <div className="lg:col-span-5 bg-white border border-[#DDD0C0] rounded-2xl p-5 space-y-3">
          <div>
            <h4 className="text-sm font-black text-[#2B180D] flex items-center gap-2">
              <Activity className="w-4 h-4 text-[#3A5A40]" />
              <span>رادار مقارنة الكفاءة الشاملة بين الأقسام</span>
            </h4>
            <p className="text-[11px] text-[#6B5344]">
              تقييم متوازي لستة أبعاد أكاديمية وتشغيلية لكل قسم (من 0 إلى 100%)
            </p>
          </div>

          <div style={{ width: '100%', height: 280 }} dir="ltr">
            <ResponsiveContainer width="100%" height="100%" minWidth={0}>
              <RadarChart data={radarComparisonData} outerRadius="68%">
                <PolarGrid stroke="#DDD0C0" />
                <PolarAngleAxis
                  dataKey="axis"
                  tick={{ fill: '#3E2718', fontSize: 10, fontWeight: 700 }}
                />
                <PolarRadiusAxis
                  angle={30}
                  domain={[0, 100]}
                  tick={{ fill: '#7A6354', fontSize: 9 }}
                />
                {activeDepartments.map(dept => (
                  <Radar
                    key={dept.id}
                    name={SHORT_DEPT_NAMES[dept.id] || dept.name}
                    dataKey={dept.id}
                    stroke={DEPT_COLORS[dept.id] || '#8A5832'}
                    fill={DEPT_COLORS[dept.id] || '#8A5832'}
                    fillOpacity={0.12}
                    strokeWidth={2}
                    isAnimationActive={!isExportingPdf}
                  />
                ))}
                <Tooltip contentStyle={TOOLTIP_STYLE} />
                <Legend
                  wrapperStyle={{ fontSize: 10, fontWeight: 700, direction: 'rtl' }}
                />
              </RadarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* Charts Row 2: Pass-Rate Level Progression + Grade Bracket Distribution */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <div className="lg:col-span-7 bg-white border border-[#DDD0C0] rounded-2xl p-5 space-y-3">
          <div>
            <h4 className="text-sm font-black text-[#2B180D] flex items-center gap-2">
              <TrendingUp className="w-4 h-4 text-[#3A5A40]" />
              <span>تطور معدلات الاجتياز عبر المستويات الدراسية بين الأقسام</span>
            </h4>
            <p className="text-[11px] text-[#6B5344]">
              تتبع نقاط القوة أو التراجع في نسب الاجتياز من المستوى الأول حتى الثامن
            </p>
          </div>

          <div style={{ width: '100%', height: 250 }} dir="ltr">
            <ResponsiveContainer width="100%" height="100%" minWidth={0}>
              <LineChart
                data={levelTrajectoryData}
                margin={{ top: 10, right: 14, left: 0, bottom: 8 }}
              >
                <CartesianGrid strokeDasharray="3 3" stroke="#EFE6DC" />
                <XAxis
                  dataKey="levelLabel"
                  tick={{ fill: '#3E2718', fontSize: 11, fontWeight: 700 }}
                />
                <YAxis domain={[0, 100]} tick={{ fill: '#6B5344', fontSize: 10 }} />
                <Tooltip contentStyle={TOOLTIP_STYLE} />
                <Legend
                  wrapperStyle={{ fontSize: 11, fontWeight: 700, direction: 'rtl' }}
                />
                <ReferenceLine y={60} stroke="#A24838" strokeDasharray="4 4" />
                {activeDepartments.map(dept => (
                  <Line
                    key={dept.id}
                    type="monotone"
                    dataKey={dept.id}
                    name={SHORT_DEPT_NAMES[dept.id] || dept.name}
                    stroke={DEPT_COLORS[dept.id] || '#8A5832'}
                    strokeWidth={2.5}
                    connectNulls
                    dot={{ r: 3.5 }}
                    isAnimationActive={!isExportingPdf}
                  />
                ))}
              </LineChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="lg:col-span-5 bg-white border border-[#DDD0C0] rounded-2xl p-5 space-y-3">
          <div>
            <h4 className="text-sm font-black text-[#2B180D] flex items-center gap-2">
              <GraduationCap className="w-4 h-4 text-[#8A5832]" />
              <span>هيكل التقديرات النسبية حسب التخصص (%)</span>
            </h4>
            <p className="text-[11px] text-[#6B5344]">
              توزيع نسب المتدربين على شرائح التقديرات الخمس في كل قسم
            </p>
          </div>

          <div style={{ width: '100%', height: 250 }} dir="ltr">
            <ResponsiveContainer width="100%" height="100%" minWidth={0}>
              <BarChart
                data={bracketStackedData}
                margin={{ top: 10, right: 12, left: 0, bottom: 8 }}
              >
                <CartesianGrid strokeDasharray="3 3" stroke="#EFE6DC" />
                <XAxis
                  dataKey="name"
                  tick={{ fill: '#3E2718', fontSize: 10, fontWeight: 700 }}
                />
                <YAxis domain={[0, 100]} tick={{ fill: '#6B5344', fontSize: 10 }} />
                <Tooltip contentStyle={TOOLTIP_STYLE} />
                <Legend
                  wrapperStyle={{ fontSize: 10, fontWeight: 700, direction: 'rtl' }}
                />
                <Bar
                  dataKey="excellent"
                  stackId="b"
                  name="ممتاز (90-100)"
                  fill="#3A5A40"
                  maxBarSize={36}
                  isAnimationActive={!isExportingPdf}
                />
                <Bar
                  dataKey="veryGood"
                  stackId="b"
                  name="جيد جداً (80-89)"
                  fill="#588157"
                  maxBarSize={36}
                  isAnimationActive={!isExportingPdf}
                />
                <Bar
                  dataKey="good"
                  stackId="b"
                  name="جيد (70-79)"
                  fill="#C89D66"
                  maxBarSize={36}
                  isAnimationActive={!isExportingPdf}
                />
                <Bar
                  dataKey="acceptable"
                  stackId="b"
                  name="مقبول (60-69)"
                  fill="#D4A373"
                  maxBarSize={36}
                  isAnimationActive={!isExportingPdf}
                />
                <Bar
                  dataKey="fail"
                  stackId="b"
                  name="راسب (<60)"
                  fill="#A24838"
                  radius={[4, 4, 0, 0]}
                  maxBarSize={36}
                  isAnimationActive={!isExportingPdf}
                />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* Level-by-Department Pass Rate Heatmap Matrix */}
      <div className="bg-white border border-[#DDD0C0] rounded-2xl p-5 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div>
            <h3 className="text-base font-black text-[#2B180D]">
              مصفوفة معدلات الاجتياز عبر المستويات والأقسام الهندسية
            </h3>
            <p className="text-xs text-[#6B5344]">
              قراءة تقاطعية لمعدل الاجتياز وعدد الناجحين من إجمالي المرصودين في كل مستوى تدريبي
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-3 text-[11px] font-bold text-[#5A4234]">
            <span className="text-[#3A5A40]">مرتفع ≥ 80%</span>
            <span aria-hidden="true">·</span>
            <span className="text-[#8A5832]">مستقر 65%–79%</span>
            <span aria-hidden="true">·</span>
            <span className="text-[#A24838]">يحتاج تدخل &lt; 65%</span>
          </div>
        </div>

        <div className="overflow-x-auto border border-[#EFE6DC] rounded-xl">
          <table className="w-full text-right border-collapse">
            <thead>
              <tr className="bg-[#FAF7F2] border-b border-[#DDD0C0] text-xs font-bold text-[#5A4234]">
                <th className="py-2.5 px-4">المستوى التدريبي</th>
                {activeDepartments.map(dept => (
                  <th key={dept.id} className="py-2.5 px-4 text-center">
                    <span className="block font-black text-[#2B180D]">
                      {SHORT_DEPT_NAMES[dept.id] || dept.name}
                    </span>
                    <span className="text-[10px] font-mono text-[#7A6354]">
                      {dept.code}
                    </span>
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-[#EFE6DC] text-xs">
              {levelMatrixRows.map(row => (
                <tr key={row.level} className="hover:bg-[#FAF7F2]/60">
                  <td className="py-2.5 px-4 font-bold text-[#2B180D] whitespace-nowrap">
                    {row.levelLabel}
                  </td>
                  {activeDepartments.map(dept => {
                    const cell = row.cells[dept.id];
                    if (!cell || cell.passRate === null) {
                      return (
                        <td
                          key={dept.id}
                          className="py-2.5 px-4 text-center text-[#9A8575] tabular-nums"
                        >
                          لا يوجد رصد
                        </td>
                      );
                    }
                    const tone =
                      cell.passRate >= 80
                        ? 'bg-[#EBF3EC] text-[#3A5A40]'
                        : cell.passRate < 65
                        ? 'bg-[#FDF0EE] text-[#A24838]'
                        : 'bg-[#FAF0E4] text-[#8A5832]';
                    const tierText =
                      cell.passRate >= 80
                        ? 'مرتفع'
                        : cell.passRate < 65
                        ? 'تدخل'
                        : 'مستقر';

                    return (
                      <td key={dept.id} className={`py-2 px-3 text-center tabular-nums ${tone}`}>
                        <div className="font-mono font-black text-sm">
                          {cell.passRate}%
                        </div>
                        <div className="text-[10px] font-bold">
                          {tierText} · {cell.passed}/{cell.total} · م.{cell.avgTotal}
                        </div>
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Course Pass-Rate & Diagnostic Outliers Table */}
      <div className="bg-white border border-[#DDD0C0] rounded-2xl p-5 space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div>
            <h3 className="text-base font-black text-[#2B180D]">
              تشخيص المقررات ومواطن الفجوة في معدلات الاجتياز
            </h3>
            <p className="text-xs text-[#6B5344]">
              مرتبة تصاعدياً وفق معدل الاجتياز لإبراز المقررات التي تحتاج إلى خطط دعم ومعالجة عاجلة
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 no-print">
            <select
              aria-label="تصفية القسم"
              value={selectedDeptDrill}
              onChange={e =>
                setSelectedDeptDrill(e.target.value as DepartmentId | 'all')
              }
              className="px-3 py-1.5 rounded-xl bg-[#FAF7F2] border border-[#DDD0C0] text-xs font-bold text-[#2B180D] focus:outline-none focus:border-[#8A5832] cursor-pointer"
            >
              <option value="all">كل الأقسام المعروضة</option>
              {activeDepartments.map(d => (
                <option key={d.id} value={d.id}>
                  {SHORT_DEPT_NAMES[d.id] || d.name}
                </option>
              ))}
            </select>

            <div className="flex items-center gap-1 p-1 bg-[#EDE3D6] rounded-xl border border-[#D8C7B5]">
              <button
                type="button"
                onClick={() => setCourseFilterMode('all')}
                className={`px-2.5 py-1 rounded-lg text-xs font-bold cursor-pointer whitespace-nowrap shrink-0 ${
                  courseFilterMode === 'all'
                    ? 'bg-[#3E2718] text-[#FAF7F2]'
                    : 'text-[#5A4234]'
                }`}
              >
                الكل ({courseBenchmarkRows.length})
              </button>
              <button
                type="button"
                onClick={() => setCourseFilterMode('needs_intervention')}
                className={`px-2.5 py-1 rounded-lg text-xs font-bold cursor-pointer whitespace-nowrap shrink-0 ${
                  courseFilterMode === 'needs_intervention'
                    ? 'bg-[#A24838] text-white'
                    : 'text-[#5A4234]'
                }`}
              >
                تحتاج معالجة (&lt;65%)
              </button>
              <button
                type="button"
                onClick={() => setCourseFilterMode('high_performing')}
                className={`px-2.5 py-1 rounded-lg text-xs font-bold cursor-pointer whitespace-nowrap shrink-0 ${
                  courseFilterMode === 'high_performing'
                    ? 'bg-[#3A5A40] text-white'
                    : 'text-[#5A4234]'
                }`}
              >
                متميزة (≥85%)
              </button>
            </div>

            <div className="relative w-full sm:w-56">
              <Search className="w-3.5 h-3.5 text-[#8A7363] absolute right-3 top-2.5" />
              <input
                type="text"
                value={searchQuery}
                onChange={e => setSearchQuery(e.target.value)}
                placeholder="بحث برمز أو اسم المقرر..."
                className="w-full pl-3 pr-8 py-1.5 rounded-xl bg-[#FAF7F2] border border-[#DDD0C0] text-xs text-[#2B180D] focus:outline-none focus:border-[#8A5832]"
              />
            </div>
          </div>
        </div>

        <div className="overflow-x-auto border border-[#EFE6DC] rounded-xl max-h-[420px] overflow-y-auto">
          <table className="w-full text-right border-collapse">
            <thead className="sticky top-0 bg-[#FAF7F2] z-10 border-b border-[#DDD0C0] text-[11px] font-bold text-[#5A4234]">
              <tr>
                <th className="py-2.5 px-3">الكود</th>
                <th className="py-2.5 px-3">المقرر</th>
                <th className="py-2.5 px-3">القسم</th>
                <th className="py-2.5 px-3">المستوى</th>
                <th className="py-2.5 px-3 text-center">المحاولات</th>
                <th className="py-2.5 px-3 text-center">الاختبار (/60)</th>
                <th className="py-2.5 px-3 text-center">الأعمال (/40)</th>
                <th className="py-2.5 px-3 text-center">المجموع (/100)</th>
                <th className="py-2.5 px-3 text-center">معدل الاجتياز</th>
                <th className="py-2.5 px-3 text-center">الحالة</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#EFE6DC] text-xs">
              {courseBenchmarkRows.length === 0 ? (
                <tr>
                  <td colSpan={10} className="py-8 text-center text-[#7A6354]">
                    لا توجد مقررات مطابقة لمعايير البحث والتصفية الحالية.
                  </td>
                </tr>
              ) : (
                courseBenchmarkRows.slice(0, 60).map(row => (
                  <tr key={`${row.departmentId}-${row.code}`} className="hover:bg-[#FAF7F2]/60">
                    <td className="py-2 px-3 font-mono font-bold text-[#8A5832]">
                      {row.code}
                    </td>
                    <td className="py-2 px-3 font-bold text-[#2B180D] max-w-[220px] truncate">
                      {row.nameAr}
                    </td>
                    <td className="py-2 px-3 text-[#5A4234] whitespace-nowrap">
                      {row.deptName}
                    </td>
                    <td className="py-2 px-3 text-[#6B5344] whitespace-nowrap">
                      {row.levelLabel}
                    </td>
                    <td className="py-2 px-3 text-center font-mono tabular-nums">
                      {row.attempts}
                    </td>
                    <td className="py-2 px-3 text-center font-mono tabular-nums">
                      {row.attempts > 0 ? row.avgExam : '—'}
                    </td>
                    <td className="py-2 px-3 text-center font-mono tabular-nums">
                      {row.attempts > 0 ? row.avgCw : '—'}
                    </td>
                    <td className="py-2 px-3 text-center font-mono font-bold tabular-nums">
                      {row.attempts > 0 ? row.avgTotal : '—'}
                    </td>
                    <td className="py-2 px-3 text-center font-mono font-black tabular-nums">
                      {row.passRate !== null ? `${row.passRate}%` : '—'}
                    </td>
                    <td className="py-2 px-3 text-center whitespace-nowrap">
                      <span
                        className={`text-[11px] font-bold ${
                          row.statusKey === 'intervention'
                            ? 'text-[#A24838]'
                            : row.statusKey === 'high'
                            ? 'text-[#3A5A40]'
                            : row.statusKey === 'empty'
                            ? 'text-[#8A7363]'
                            : 'text-[#8A5832]'
                        }`}
                      >
                        {row.statusLabel}
                      </span>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
