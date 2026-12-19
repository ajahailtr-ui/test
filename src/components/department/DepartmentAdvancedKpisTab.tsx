import React, { useMemo, useRef, useState } from 'react';
import {
  Activity,
  AlertTriangle,
  Award,
  BarChart3,
  BookOpen,
  CheckCircle2,
  ClipboardCheck,
  Download,
  FileDown,
  Filter,
  GraduationCap,
  Printer,
  RotateCcw,
  Search,
  Target,
  TrendingDown,
  TrendingUp,
  Users
} from 'lucide-react';
import {
  Area,
  AreaChart,
  Bar,
  CartesianGrid,
  ComposedChart,
  Legend,
  Line,
  PolarAngleAxis,
  PolarGrid,
  PolarRadiusAxis,
  Radar,
  RadarChart,
  ReferenceLine,
  ResponsiveContainer,
  Scatter,
  ScatterChart,
  Tooltip,
  XAxis,
  YAxis,
  ZAxis
} from 'recharts';
import * as XLSX from 'xlsx';
import { useApp } from '../../context/AppContext';
import { DepartmentId, ExamSubmission } from '../../types';
import {
  ALL_LEVELS,
  formatFullLevelLabel,
  formatLevelLabel,
  formatShortLevelLabel
} from '../../utils/levels';
import { downloadElementAsPdf, triggerCourseReportPrint } from '../../utils/pdfExport';
import {
  filterCoursesForUser,
  isPortfolioVisibleToUser,
  isSubmissionVisibleToUser,
  isSurveyVisibleToUser
} from '../../utils/permissions';
import {
  getSubmissionCourseworkPart,
  getSubmissionExamPart,
  getSubmissionFinalScore
} from '../common/SpecialtyResultsRecharts';

interface DepartmentAdvancedKpisTabProps {
  departmentId: DepartmentId;
}

type DiagnosticViewMode = 'courses' | 'trainees';
type CourseStatusFilter = 'all' | 'needs_attention' | 'high_performing' | 'no_data';
type TraineePriorityFilter = 'all' | 'support_needed' | 'pending_grading' | 'honors';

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

export const DepartmentAdvancedKpisTab: React.FC<DepartmentAdvancedKpisTabProps> = ({
  departmentId
}) => {
  const {
    currentUser,
    departments,
    courses,
    exams,
    submissions,
    surveys,
    users,
    trainerPortfolios,
    evaluationFormRecords,
    graduateTracks,
    stakeholderFeedbacks
  } = useApp();

  const [levelScope, setLevelScope] = useState<number | 'all'>('all');
  const [viewMode, setViewMode] = useState<DiagnosticViewMode>('courses');
  const [courseStatusFilter, setCourseStatusFilter] = useState<CourseStatusFilter>('all');
  const [traineePriorityFilter, setTraineePriorityFilter] =
    useState<TraineePriorityFilter>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [isExportingPdf, setIsExportingPdf] = useState(false);
  const [exportNotice, setExportNotice] = useState('');

  const reportRef = useRef<HTMLDivElement>(null);

  const dept = useMemo(
    () => departments.find(d => d.id === departmentId),
    [departments, departmentId]
  );

  // Scope courses and submissions by department + optional training level
  const deptCourses = useMemo(
    () =>
      filterCoursesForUser(
        currentUser,
        courses.filter(c => c.departmentId === departmentId)
      ),
    [courses, departmentId, currentUser]
  );

  const scopedCourses = useMemo(
    () =>
      levelScope === 'all'
        ? deptCourses
        : deptCourses.filter(c => c.level === levelScope),
    [deptCourses, levelScope]
  );

  const scopedCourseCodes = useMemo(
    () => new Set(scopedCourses.map(c => c.code.trim().toUpperCase())),
    [scopedCourses]
  );

  const deptTrainees = useMemo(
    () => users.filter(u => u.role === 'trainee' && u.departmentId === departmentId),
    [users, departmentId]
  );

  const scopedTrainees = useMemo(
    () =>
      levelScope === 'all'
        ? deptTrainees
        : deptTrainees.filter(t => (t.levelNumber || 1) === levelScope),
    [deptTrainees, levelScope]
  );

  const deptSubmissions = useMemo(
    () =>
      submissions.filter(
        s =>
          s.departmentId === departmentId &&
          isSubmissionVisibleToUser(currentUser, s, courses, exams)
      ),
    [submissions, departmentId, currentUser, courses, exams]
  );

  const scopedSubmissions = useMemo(() => {
    if (levelScope === 'all') return deptSubmissions;
    return deptSubmissions.filter(s =>
      scopedCourseCodes.has((s.courseCode || '').trim().toUpperCase())
    );
  }, [deptSubmissions, levelScope, scopedCourseCodes]);

  const deptSurveys = useMemo(() => {
    return surveys.filter(
      s => s.departmentId === departmentId && isSurveyVisibleToUser(currentUser, s, courses)
    );
  }, [surveys, departmentId, currentUser, courses]);

  const scopedSurveys = useMemo(() => {
    if (levelScope === 'all') return deptSurveys;
    return deptSurveys.filter(s =>
      scopedCourseCodes.has((s.courseCode || '').trim().toUpperCase())
    );
  }, [deptSurveys, levelScope, scopedCourseCodes]);

  const deptPortfolios = useMemo(
    () =>
      trainerPortfolios.filter(
        p =>
          (p.departmentId === departmentId || p.departmentId === 'all') &&
          isPortfolioVisibleToUser(currentUser, p, courses)
      ),
    [trainerPortfolios, departmentId, currentUser, courses]
  );

  const deptForms = useMemo(
    () =>
      evaluationFormRecords.filter(
        f => f.departmentId === departmentId || f.departmentId === 'all'
      ),
    [evaluationFormRecords, departmentId]
  );

  const deptGraduates = useMemo(
    () => graduateTracks.filter(g => g.departmentId === departmentId),
    [graduateTracks, departmentId]
  );

  const deptFeedbacks = useMemo(
    () =>
      stakeholderFeedbacks.filter(
        f => f.departmentId === departmentId || f.departmentId === 'all'
      ),
    [stakeholderFeedbacks, departmentId]
  );

  // Core KPI Calculations (Active Department vs Institute Benchmark)
  const kpis = useMemo(() => {
    const computeMetricsForSet = (
      subs: ExamSubmission[],
      courseList: typeof scopedCourses,
      surveyList: typeof scopedSurveys,
      portfolioList: typeof deptPortfolios,
      gradList: typeof deptGraduates,
      formsList: typeof deptForms
    ) => {
      const subCount = subs.length;
      const graded = subs.filter(s => !s.pendingManualGrading);
      const passedCount = graded.filter(
        s => s.isPassed || getSubmissionFinalScore(s) >= 60
      ).length;
      const passRate =
        graded.length > 0 ? Math.round((passedCount / graded.length) * 100) : 0;

      const avgTotal =
        graded.length > 0
          ? round1(
              graded.reduce((acc, s) => acc + getSubmissionFinalScore(s), 0) /
                graded.length
            )
          : 0;

      const avgExam60 =
        graded.length > 0
          ? round1(
              graded.reduce((acc, s) => acc + getSubmissionExamPart(s), 0) /
                graded.length
            )
          : 0;

      const avgCoursework40 =
        graded.length > 0
          ? round1(
              graded.reduce((acc, s) => acc + getSubmissionCourseworkPart(s), 0) /
                graded.length
            )
          : 0;

      const examPctOf60 = Math.round((avgExam60 / 60) * 100);
      const cwPctOf40 = Math.round((avgCoursework40 / 40) * 100);
      const alignmentGapPct = cwPctOf40 - examPctOf60;

      const excellenceCount = graded.filter(
        s => getSubmissionFinalScore(s) >= 90
      ).length;
      const excellenceRate =
        graded.length > 0 ? Math.round((excellenceCount / graded.length) * 100) : 0;

      const atRiskCount = graded.filter(
        s => getSubmissionFinalScore(s) < 60
      ).length;
      const pendingGradingCount = subs.filter(s => s.pendingManualGrading).length;

      // Survey index (/5 -> %)
      const surveyAvg5 =
        surveyList.length > 0
          ? round1(
              surveyList.reduce((acc, s) => acc + (s.averageScore || 0), 0) /
                surveyList.length
            )
          : 0;
      const surveyPct = Math.round((surveyAvg5 / 5) * 100);

      // Portfolio completeness: each course targets 4 models
      const requiredModels = courseList.length * 4;
      const matchedModels = courseList.reduce((acc, c) => {
        const distinctTypes = new Set(
          portfolioList
            .filter(
              p =>
                (p.courseCode || '').trim().toUpperCase() ===
                c.code.trim().toUpperCase()
            )
            .map(p => p.recordType)
        );
        return acc + Math.min(4, distinctTypes.size);
      }, 0);
      const portfolioCompletenessPct =
        requiredModels > 0 ? Math.round((matchedModels / requiredModels) * 100) : 0;

      // Graduate & Quality Form readiness
      const gradCompatPct =
        gradList.length > 0
          ? Math.round(
              (gradList.filter(g => g.trackCompatible).length / gradList.length) * 100
            )
          : 0;
      const approvedFormsPct =
        formsList.length > 0
          ? Math.round(
              (formsList.filter(f => f.status === 'معتمد').length / formsList.length) *
                100
            )
          : 0;
      const qualityOutcomeIndex =
        gradList.length > 0 && formsList.length > 0
          ? Math.round((gradCompatPct + approvedFormsPct) / 2)
          : gradList.length > 0
          ? gradCompatPct
          : approvedFormsPct;

      return {
        subCount,
        gradedCount: graded.length,
        passedCount,
        passRate,
        avgTotal,
        avgExam60,
        avgCoursework40,
        examPctOf60,
        cwPctOf40,
        alignmentGapPct,
        excellenceRate,
        atRiskCount,
        pendingGradingCount,
        surveyAvg5,
        surveyPct,
        portfolioCompletenessPct,
        matchedModels,
        requiredModels,
        gradCompatPct,
        approvedFormsPct,
        qualityOutcomeIndex
      };
    };

    const current = computeMetricsForSet(
      scopedSubmissions,
      scopedCourses,
      scopedSurveys,
      deptPortfolios,
      deptGraduates,
      deptForms
    );

    const institute = computeMetricsForSet(
      submissions,
      courses,
      surveys,
      trainerPortfolios,
      graduateTracks,
      evaluationFormRecords
    );

    const passDelta = current.passRate - institute.passRate;
    const scoreDelta = round1(current.avgTotal - institute.avgTotal);

    return { current, institute, passDelta, scoreDelta };
  }, [
    scopedSubmissions,
    scopedCourses,
    scopedSurveys,
    deptPortfolios,
    deptGraduates,
    deptForms,
    submissions,
    courses,
    surveys,
    trainerPortfolios,
    graduateTracks,
    evaluationFormRecords
  ]);

  // 1. 6-Axis Radar Balanced Scorecard Data
  const radarData = useMemo(
    () => [
      {
        axis: 'نسبة النجاح',
        department: kpis.current.passRate,
        institute: kpis.institute.passRate
      },
      {
        axis: 'كفاءة الاختبار',
        department: kpis.current.examPctOf60,
        institute: kpis.institute.examPctOf60
      },
      {
        axis: 'أعمال السنة',
        department: kpis.current.cwPctOf40,
        institute: kpis.institute.cwPctOf40
      },
      {
        axis: 'رضا المتدربين',
        department: kpis.current.surveyPct,
        institute: kpis.institute.surveyPct
      },
      {
        axis: 'اكتمال ملف المدرب',
        department: kpis.current.portfolioCompletenessPct,
        institute: kpis.institute.portfolioCompletenessPct
      },
      {
        axis: 'الاعتماد والمواءمة',
        department: kpis.current.qualityOutcomeIndex,
        institute: kpis.institute.qualityOutcomeIndex
      }
    ],
    [kpis]
  );

  // 2. Per-Course Diagnostic Rows + Scatter Points
  const courseDiagnostics = useMemo(() => {
    return scopedCourses.map(course => {
      const cCode = course.code.trim().toUpperCase();
      const courseSubs = scopedSubmissions.filter(
        s => (s.courseCode || '').trim().toUpperCase() === cCode
      );
      const graded = courseSubs.filter(s => !s.pendingManualGrading);
      const passed = graded.filter(
        s => s.isPassed || getSubmissionFinalScore(s) >= 60
      ).length;
      const passRate =
        graded.length > 0 ? Math.round((passed / graded.length) * 100) : 0;

      const avgExam60 =
        graded.length > 0
          ? round1(
              graded.reduce((acc, s) => acc + getSubmissionExamPart(s), 0) /
                graded.length
            )
          : 0;
      const avgCw40 =
        graded.length > 0
          ? round1(
              graded.reduce((acc, s) => acc + getSubmissionCourseworkPart(s), 0) /
                graded.length
            )
          : 0;
      const avgTotal =
        graded.length > 0
          ? round1(
              graded.reduce((acc, s) => acc + getSubmissionFinalScore(s), 0) /
                graded.length
            )
          : 0;

      const courseSurveys = scopedSurveys.filter(
        sv => (sv.courseCode || '').trim().toUpperCase() === cCode
      );
      const surveyAvg5 =
        courseSurveys.length > 0
          ? round1(
              courseSurveys.reduce((acc, sv) => acc + (sv.averageScore || 0), 0) /
                courseSurveys.length
            )
          : 0;

      const portfolioTypesCount = new Set(
        deptPortfolios
          .filter(p => (p.courseCode || '').trim().toUpperCase() === cCode)
          .map(p => p.recordType)
      ).size;

      const examsCount = exams.filter(
        e =>
          e.departmentId === departmentId &&
          (e.courseCode || '').trim().toUpperCase() === cCode
      ).length;

      let statusKey: 'needs_attention' | 'high_performing' | 'stable' | 'no_data' =
        'no_data';
      let statusLabel = 'لم تُرصد نتائج';
      if (graded.length > 0) {
        if (passRate < 70 || avgTotal < 68 || (surveyAvg5 > 0 && surveyAvg5 < 3.2)) {
          statusKey = 'needs_attention';
          statusLabel = 'يحتاج متابعة وتدخل';
        } else if (passRate >= 85 && avgTotal >= 80) {
          statusKey = 'high_performing';
          statusLabel = 'أداء متميز';
        } else {
          statusKey = 'stable';
          statusLabel = 'أداء مستقر';
        }
      }

      return {
        code: course.code,
        nameAr: course.nameAr,
        level: course.level,
        levelLabel: formatLevelLabel(course.level),
        creditHours: course.creditHours,
        examsCount,
        attempts: courseSubs.length,
        gradedCount: graded.length,
        pendingCount: courseSubs.filter(s => s.pendingManualGrading).length,
        passRate,
        avgExam60,
        avgCw40,
        avgTotal,
        surveyAvg5,
        portfolioModels: portfolioTypesCount,
        statusKey,
        statusLabel
      };
    });
  }, [scopedCourses, scopedSubmissions, scopedSurveys, deptPortfolios, exams, departmentId]);

  const scatterPoints = useMemo(
    () =>
      courseDiagnostics
        .filter(c => c.gradedCount > 0)
        .map(c => ({
          name: `${c.code} - ${c.nameAr}`,
          code: c.code,
          passRate: c.passRate,
          avgTotal: c.avgTotal,
          attempts: Math.max(1, c.attempts)
        })),
    [courseDiagnostics]
  );

  // 3. Level-by-Level Cohort Comparison Chart
  const levelProgressionData = useMemo(() => {
    return ALL_LEVELS.map(lvl => {
      const lvlCourses = deptCourses.filter(c => c.level === lvl);
      if (lvlCourses.length === 0) return null;
      const codes = new Set(lvlCourses.map(c => c.code.trim().toUpperCase()));
      const lvlSubs = deptSubmissions.filter(s =>
        codes.has((s.courseCode || '').trim().toUpperCase())
      );
      const graded = lvlSubs.filter(s => !s.pendingManualGrading);
      const passed = graded.filter(
        s => s.isPassed || getSubmissionFinalScore(s) >= 60
      ).length;

      const avgExamPct =
        graded.length > 0
          ? Math.round(
              (graded.reduce((acc, s) => acc + getSubmissionExamPart(s), 0) /
                graded.length /
                60) *
                100
            )
          : 0;
      const avgCwPct =
        graded.length > 0
          ? Math.round(
              (graded.reduce((acc, s) => acc + getSubmissionCourseworkPart(s), 0) /
                graded.length /
                40) *
                100
            )
          : 0;
      const passRate =
        graded.length > 0 ? Math.round((passed / graded.length) * 100) : 0;

      const lvlSurveys = deptSurveys.filter(sv =>
        codes.has((sv.courseCode || '').trim().toUpperCase())
      );
      const surveyPct =
        lvlSurveys.length > 0
          ? Math.round(
              (lvlSurveys.reduce((acc, sv) => acc + (sv.averageScore || 0), 0) /
                lvlSurveys.length /
                5) *
                100
            )
          : 0;

      return {
        level: lvl,
        name: formatShortLevelLabel(lvl),
        avgExamPct,
        avgCwPct,
        passRate,
        surveyPct
      };
    }).filter((row): row is NonNullable<typeof row> => Boolean(row));
  }, [deptCourses, deptSubmissions, deptSurveys]);

  // 4. Temporal Performance Trend by Submission Date
  const timelineTrendData = useMemo(() => {
    const byDate = new Map<string, ExamSubmission[]>();
    scopedSubmissions.forEach(s => {
      const day = (s.submittedAt || '').slice(0, 10);
      if (!day) return;
      const list = byDate.get(day) || [];
      list.push(s);
      byDate.set(day, list);
    });

    return Array.from(byDate.entries())
      .sort((a, b) => a[0].localeCompare(b[0]))
      .slice(-14)
      .map(([date, list]) => {
        const graded = list.filter(s => !s.pendingManualGrading);
        const avgScore =
          graded.length > 0
            ? round1(
                graded.reduce((acc, s) => acc + getSubmissionFinalScore(s), 0) /
                  graded.length
              )
            : 0;
        const passPct =
          graded.length > 0
            ? Math.round(
                (graded.filter(s => s.isPassed || getSubmissionFinalScore(s) >= 60)
                  .length /
                  graded.length) *
                  100
              )
            : 0;
        return {
          date,
          submissions: list.length,
          avgScore,
          passPct
        };
      });
  }, [scopedSubmissions]);

  // Filtered Courses Matrix
  const filteredCourseDiagnostics = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return courseDiagnostics.filter(c => {
      const matchesStatus =
        courseStatusFilter === 'all' || c.statusKey === courseStatusFilter;
      const matchesSearch =
        !q ||
        c.nameAr.toLowerCase().includes(q) ||
        c.code.toLowerCase().includes(q) ||
        c.levelLabel.toLowerCase().includes(q);
      return matchesStatus && matchesSearch;
    });
  }, [courseDiagnostics, courseStatusFilter, searchQuery]);

  // Trainee Priority Follow-Up Table (computed from scoped trainees & submissions)
  const traineeDiagnostics = useMemo(() => {
    return scopedTrainees.map(t => {
      const tSubs = scopedSubmissions.filter(
        s =>
          s.traineeId === t.id ||
          (t.nationalId && s.traineeNationalId === t.nationalId)
      );
      const graded = tSubs.filter(s => !s.pendingManualGrading);
      const avgScore =
        graded.length > 0
          ? round1(
              graded.reduce((acc, s) => acc + getSubmissionFinalScore(s), 0) /
                graded.length
            )
          : null;
      const passedCount = graded.filter(
        s => s.isPassed || getSubmissionFinalScore(s) >= 60
      ).length;
      const pendingCount = tSubs.filter(s => s.pendingManualGrading).length;

      let priorityKey: 'support_needed' | 'pending_grading' | 'honors' | 'regular' =
        'regular';
      let priorityLabel = 'تقدم منتظم';
      if (pendingCount > 0) {
        priorityKey = 'pending_grading';
        priorityLabel = 'بانتظار تصحيح مقالي';
      } else if (avgScore !== null && avgScore < 60) {
        priorityKey = 'support_needed';
        priorityLabel = 'أولوية دعم أكاديمي';
      } else if (avgScore !== null && avgScore >= 90) {
        priorityKey = 'honors';
        priorityLabel = 'متفوق / مرشح تكريم';
      } else if (tSubs.length === 0) {
        priorityLabel = 'لم يختبر بعد';
      }

      return {
        id: t.id,
        name: t.name,
        nationalId: t.nationalId || '—',
        levelLabel: formatLevelLabel(t.levelNumber),
        attempts: tSubs.length,
        passedCount,
        pendingCount,
        avgScore,
        gapToPass: avgScore !== null && avgScore < 60 ? round1(60 - avgScore) : 0,
        priorityKey,
        priorityLabel
      };
    });
  }, [scopedTrainees, scopedSubmissions]);

  const filteredTraineeDiagnostics = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return traineeDiagnostics.filter(t => {
      const matchesPriority =
        traineePriorityFilter === 'all' || t.priorityKey === traineePriorityFilter;
      const matchesSearch =
        !q ||
        t.name.toLowerCase().includes(q) ||
        t.nationalId.toLowerCase().includes(q) ||
        t.levelLabel.toLowerCase().includes(q);
      return matchesPriority && matchesSearch;
    });
  }, [traineeDiagnostics, traineePriorityFilter, searchQuery]);

  // Stakeholder Feedback & Curriculum Modification Quick Summary
  const stakeholderSummary = useMemo(() => {
    const traineeNoteDocs = deptFeedbacks.filter(
      f => f.recordType === 'trainee_notes_analysis'
    );
    const employerDocs = deptFeedbacks.filter(
      f => f.recordType === 'employer_notes_summary'
    );
    const modDocs = deptFeedbacks.filter(
      f => f.recordType === 'modification_decision_log'
    );
    const totalUrgent = traineeNoteDocs.reduce(
      (sum, f) => sum + (f.urgentNotesCount || 0),
      0
    );
    const executedMods = modDocs.reduce(
      (sum, f) =>
        sum +
        (f.modificationsList?.filter(m => m.executionStatus === 'تم التنفيذ').length ||
          0),
      0
    );
    const totalMods = modDocs.reduce(
      (sum, f) => sum + (f.modificationsList?.length || 0),
      0
    );
    return {
      employerCount: employerDocs.reduce(
        (sum, f) => sum + (f.employerEntities?.length || 0),
        0
      ),
      totalUrgent,
      executedMods,
      totalMods
    };
  }, [deptFeedbacks]);

  const handleDownloadPdf = async () => {
    if (!reportRef.current || isExportingPdf) return;
    setIsExportingPdf(true);
    setExportNotice('');
    try {
      const res = await downloadElementAsPdf({
        element: reportRef.current,
        fileName: `مؤشرات_الأداء_${dept?.code || departmentId}_${new Date()
          .toISOString()
          .slice(0, 10)}.pdf`,
        backgroundColor: '#ffffff'
      });
      if (res.ok) {
        setExportNotice(`تم تصدير تقرير المؤشرات المتقدمة (${res.pages ?? 1} صفحة A4).`);
        setTimeout(() => setExportNotice(''), 4000);
      }
    } finally {
      setIsExportingPdf(false);
    }
  };

  const handleExportExcel = () => {
    const wb = XLSX.utils.book_new();
    const courseRows = filteredCourseDiagnostics.map((c, idx) => ({
      م: idx + 1,
      الرمز: c.code,
      المقرر: c.nameAr,
      المستوى: c.levelLabel,
      المحاولات: c.attempts,
      متوسط_الاختبار_من_60: c.avgExam60,
      متوسط_أعمال_السنة_من_40: c.avgCw40,
      المتوسط_العام_من_100: c.avgTotal,
      نسبة_النجاح: `${c.passRate}%`,
      متوسط_الاستطلاع_من_5: c.surveyAvg5,
      اكتمال_ملف_المدرب: `${c.portfolioModels}/4`,
      الحالة_التشخيصية: c.statusLabel
    }));
    const traineeRows = filteredTraineeDiagnostics.map((t, idx) => ({
      م: idx + 1,
      اسم_المتدرب: t.name,
      رقم_الهوية: t.nationalId,
      المستوى: t.levelLabel,
      المحاولات: t.attempts,
      المقررات_المجتازة: t.passedCount,
      المتوسط_من_100: t.avgScore ?? '—',
      الفجوة_للنجاح: t.gapToPass,
      التصنيف: t.priorityLabel
    }));
    XLSX.utils.book_append_sheet(
      wb,
      XLSX.utils.json_to_sheet(courseRows),
      'تشخيص_المقررات'
    );
    XLSX.utils.book_append_sheet(
      wb,
      XLSX.utils.json_to_sheet(traineeRows),
      'متابعة_المتدربين'
    );
    XLSX.writeFile(
      wb,
      `مؤشرات_الأداء_${dept?.code || departmentId}_${new Date()
        .toISOString()
        .slice(0, 10)}.xlsx`
    );
  };

  const handleResetFilters = () => {
    setLevelScope('all');
    setCourseStatusFilter('all');
    setTraineePriorityFilter('all');
    setSearchQuery('');
  };

  return (
    <div className="space-y-6 text-[#2C1D11]" dir="rtl">
      <div
        ref={reportRef}
        className="print-course-report-sheet space-y-6 bg-white border border-[#DDD0C0] rounded-3xl p-5 sm:p-6"
      >
        {/* Top Workspace Header */}
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 pb-4 border-b border-[#E6DACD]">
          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-2 text-xs text-[#7A6354]">
              <span className="font-bold text-[#8A5832]">
                لوحة القياس والتشخيص التخصصي
              </span>
              <span aria-hidden="true">·</span>
              <span>{dept?.name}</span>
              <span aria-hidden="true">·</span>
              <span className="font-mono">{dept?.code}</span>
              <span aria-hidden="true">·</span>
              <span className="tabular-nums">
                {levelScope === 'all'
                  ? `كافة المستويات (${scopedCourses.length} مقرر)`
                  : `${formatFullLevelLabel(levelScope)} (${scopedCourses.length} مقرر)`}
              </span>
            </div>
            <h3 className="text-lg sm:text-xl font-black text-[#2B180D]">
              تحليلات الأداء المتقدمة ومؤشرات الجودة لقسم {dept?.name}
            </h3>
            <p className="text-xs text-[#6B5344]">
              مقارنة الأداء الفعلي للقسم بمتوسط أقسام المعهد، قياس التوازن بين الاختبار وأعمال السنة، وتشخيص المقررات والمتدربين ذوي الأولوية.
            </p>
          </div>

          <div className="no-print flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              disabled={isExportingPdf}
              onClick={handleDownloadPdf}
              className="px-4 py-2 rounded-xl bg-[#3E2718] hover:bg-[#2B1B10] disabled:opacity-45 text-[#FAF7F2] font-bold text-xs inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0 transition-colors"
            >
              <FileDown className="w-4 h-4 text-[#E2B77D]" />
              <span>{isExportingPdf ? 'جاري التصدير...' : 'تصدير PDF'}</span>
            </button>

            <button
              type="button"
              onClick={handleExportExcel}
              className="px-4 py-2 rounded-xl bg-[#FAF7F2] hover:bg-[#EFE6DC] border border-[#D8C7B5] text-[#3E2718] font-bold text-xs inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0 transition-colors"
            >
              <Download className="w-4 h-4 text-[#3A5A40]" />
              <span>تصدير Excel</span>
            </button>

            <button
              type="button"
              onClick={() => triggerCourseReportPrint()}
              className="px-4 py-2 rounded-xl bg-white hover:bg-[#FAF7F2] border border-[#D8C7B5] text-[#3E2718] font-bold text-xs inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0 transition-colors"
            >
              <Printer className="w-4 h-4 text-[#8A5832]" />
              <span>طباعة A4</span>
            </button>
          </div>
        </div>

        {exportNotice && (
          <div className="no-print px-4 py-2.5 rounded-xl bg-[#EBF3EC] border border-[#C5DEC9] text-[#2C4A32] text-xs font-bold flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 shrink-0" />
            <span>{exportNotice}</span>
          </div>
        )}

        {/* Level Scope Interactive Selector */}
        <div className="no-print flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-[#FAF7F2] border border-[#E0D5C7] rounded-2xl p-2.5">
          <div className="flex items-center gap-2 px-2 text-xs font-bold text-[#4B3425] shrink-0">
            <Filter className="w-3.5 h-3.5 text-[#8A5832]" />
            <span>نطاق المستوى التدريبي:</span>
          </div>
          <div className="flex flex-wrap items-center gap-1">
            <button
              type="button"
              onClick={() => setLevelScope('all')}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold cursor-pointer whitespace-nowrap shrink-0 transition-colors ${
                levelScope === 'all'
                  ? 'bg-[#3E2718] text-[#FAF7F2]'
                  : 'text-[#5C4535] hover:bg-white'
              }`}
            >
              كافة المستويات
            </button>
            {ALL_LEVELS.map(lvl => {
              const hasCourses = deptCourses.some(c => c.level === lvl);
              if (!hasCourses) return null;
              return (
                <button
                  key={lvl}
                  type="button"
                  onClick={() => setLevelScope(lvl)}
                  className={`px-2.5 py-1.5 rounded-lg text-xs font-bold cursor-pointer whitespace-nowrap shrink-0 transition-colors ${
                    levelScope === lvl
                      ? 'bg-[#3E2718] text-[#FAF7F2]'
                      : 'text-[#5C4535] hover:bg-white'
                  }`}
                >
                  {formatShortLevelLabel(lvl)}
                </button>
              );
            })}
          </div>
        </div>

        {/* 5-Column Executive KPIs Grid (Single Elevation, Tabular Numerals) */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
          {/* KPI 1: Pass Rate vs Institute */}
          <div className="p-4 rounded-2xl bg-[#FAF7F2] border border-[#E0D5C7] flex flex-col justify-between gap-2">
            <div className="flex items-center justify-between text-xs text-[#6B5344] font-bold">
              <span>مؤشر النجاح والاجتياز</span>
              <Target className="w-4 h-4 text-[#3A5A40]" />
            </div>
            <div className="text-2xl font-black text-[#2B180D] tabular-nums">
              {kpis.current.passRate}%
            </div>
            <div className="text-[11px] flex items-center gap-1 font-semibold tabular-nums">
              {kpis.passDelta >= 0 ? (
                <>
                  <TrendingUp className="w-3.5 h-3.5 text-[#3A5A40] shrink-0" />
                  <span className="text-[#3A5A40]">
                    +{kpis.passDelta}% عن متوسط المعهد ({kpis.institute.passRate}%)
                  </span>
                </>
              ) : (
                <>
                  <TrendingDown className="w-3.5 h-3.5 text-[#A24838] shrink-0" />
                  <span className="text-[#A24838]">
                    {kpis.passDelta}% عن متوسط المعهد ({kpis.institute.passRate}%)
                  </span>
                </>
              )}
            </div>
          </div>

          {/* KPI 2: Weighted Total & Exam/CW Alignment Gap */}
          <div className="p-4 rounded-2xl bg-[#FAF7F2] border border-[#E0D5C7] flex flex-col justify-between gap-2">
            <div className="flex items-center justify-between text-xs text-[#6B5344] font-bold">
              <span>توازن الاختبار / الأعمال</span>
              <Award className="w-4 h-4 text-[#8A5832]" />
            </div>
            <div className="text-2xl font-black text-[#8A5832] tabular-nums">
              {kpis.current.avgTotal}{' '}
              <span className="text-xs font-bold text-[#7A6354]">/ 100</span>
            </div>
            <div className="text-[11px] text-[#5C4535] tabular-nums">
              اختبار {kpis.current.examPctOf60}% · أعمال {kpis.current.cwPctOf40}%
              {Math.abs(kpis.current.alignmentGapPct) >= 15 && (
                <span className="text-[#A24838] font-bold"> (فجوة {Math.abs(kpis.current.alignmentGapPct)}%)</span>
              )}
            </div>
          </div>

          {/* KPI 3: Trainer Portfolio & Governance Completeness */}
          <div className="p-4 rounded-2xl bg-[#FAF7F2] border border-[#E0D5C7] flex flex-col justify-between gap-2">
            <div className="flex items-center justify-between text-xs text-[#6B5344] font-bold">
              <span>اكتمال ملف المدرب</span>
              <BookOpen className="w-4 h-4 text-[#8A5832]" />
            </div>
            <div className="text-2xl font-black text-[#2B180D] tabular-nums">
              {kpis.current.portfolioCompletenessPct}%
            </div>
            <div className="text-[11px] text-[#5C4535] tabular-nums">
              {kpis.current.matchedModels} من {kpis.current.requiredModels} نموذج مقرر مكتمل
            </div>
          </div>

          {/* KPI 4: Trainee Satisfaction & Graduate Alignment */}
          <div className="p-4 rounded-2xl bg-[#FAF7F2] border border-[#E0D5C7] flex flex-col justify-between gap-2">
            <div className="flex items-center justify-between text-xs text-[#6B5344] font-bold">
              <span>رضا المتدربين والمواءمة</span>
              <GraduationCap className="w-4 h-4 text-[#3A5A40]" />
            </div>
            <div className="text-2xl font-black text-[#3A5A40] tabular-nums">
              {kpis.current.surveyAvg5}{' '}
              <span className="text-xs font-bold text-[#7A6354]">/ 5</span>
            </div>
            <div className="text-[11px] text-[#5C4535] tabular-nums">
              مواءمة الخريجين: {kpis.current.gradCompatPct}% · الاعتماد: {kpis.current.approvedFormsPct}%
            </div>
          </div>

          {/* KPI 5: Intervention & Assessment Workload */}
          <div className="p-4 rounded-2xl bg-[#FAF7F2] border border-[#E0D5C7] flex flex-col justify-between gap-2">
            <div className="flex items-center justify-between text-xs text-[#6B5344] font-bold">
              <span>حالات الدعم والتصحيح</span>
              <AlertTriangle
                className={`w-4 h-4 ${
                  kpis.current.atRiskCount + kpis.current.pendingGradingCount > 0
                    ? 'text-[#A24838]'
                    : 'text-[#3A5A40]'
                }`}
              />
            </div>
            <div className="text-2xl font-black text-[#2B180D] tabular-nums">
              {kpis.current.atRiskCount + kpis.current.pendingGradingCount}
            </div>
            <div className="text-[11px] text-[#5C4535] tabular-nums">
              دون 60%: {kpis.current.atRiskCount} · مقالي معلق: {kpis.current.pendingGradingCount}
            </div>
          </div>
        </div>

        {/* Visual Analytics Pair 1: 6-Axis Radar Benchmark + Course Scatter Diagnostic */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          {/* Radar Balanced Scorecard */}
          <div className="lg:col-span-5 bg-[#FAF7F2] border border-[#E0D5C7] rounded-2xl p-4 space-y-2">
            <div>
              <h4 className="text-sm font-black text-[#2B180D] flex items-center gap-2">
                <Activity className="w-4 h-4 text-[#8A5832]" />
                <span>المقارنة السداسية: القسم مقابل متوسط المعهد</span>
              </h4>
              <p className="text-[11px] text-[#6B5344]">
                مؤشرات قياس معيارية من 100 تغطي التحصيل والجودة والحوكمة
              </p>
            </div>

            <div style={{ width: '100%', height: 270 }} dir="ltr">
              <ResponsiveContainer width="100%" height="100%" minWidth={0}>
                <RadarChart cx="50%" cy="50%" outerRadius="72%" data={radarData}>
                  <PolarGrid stroke="#DDD0C0" />
                  <PolarAngleAxis
                    dataKey="axis"
                    tick={{ fill: '#3E2718', fontSize: 10, fontWeight: 700 }}
                  />
                  <PolarRadiusAxis
                    angle={30}
                    domain={[0, 100]}
                    tick={{ fill: '#8A7363', fontSize: 9 }}
                  />
                  <Radar
                    name={dept?.name || 'القسم الحالي'}
                    dataKey="department"
                    stroke="#8A5832"
                    fill="#8A5832"
                    fillOpacity={0.35}
                    isAnimationActive={!isExportingPdf}
                  />
                  <Radar
                    name="متوسط المعهد"
                    dataKey="institute"
                    stroke="#3A5A40"
                    fill="#3A5A40"
                    fillOpacity={0.18}
                    isAnimationActive={!isExportingPdf}
                  />
                  <Tooltip contentStyle={TOOLTIP_STYLE} />
                  <Legend wrapperStyle={{ fontSize: 11, fontWeight: 700, direction: 'rtl' }} />
                </RadarChart>
              </ResponsiveContainer>
            </div>
          </div>

          {/* Scatter Plot: Course Pass Rate vs Average Score */}
          <div className="lg:col-span-7 bg-[#FAF7F2] border border-[#E0D5C7] rounded-2xl p-4 space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h4 className="text-sm font-black text-[#2B180D] flex items-center gap-2">
                  <BarChart3 className="w-4 h-4 text-[#3A5A40]" />
                  <span>خريطة تشخيص المقررات: نسبة النجاح مقابل متوسط الدرجات</span>
                </h4>
                <p className="text-[11px] text-[#6B5344]">
                  تُبرز المقررات الواقعة أسفل عتبة 60% وتلك التي تحقق أعلى كفاءة تحصيلية
                </p>
              </div>
              <span className="text-[11px] font-bold text-[#7A6354] tabular-nums">
                {scatterPoints.length} مقرر مرصود
              </span>
            </div>

            {scatterPoints.length === 0 ? (
              <div className="h-[270px] flex items-center justify-center text-xs text-[#7A6354] bg-white rounded-xl border border-dashed border-[#DDD0C0]">
                لا توجد استجابات مرصودة ضمن هذا النطاق لعرض خريطة التشتت.
              </div>
            ) : (
              <div style={{ width: '100%', height: 270 }} dir="ltr">
                <ResponsiveContainer width="100%" height="100%" minWidth={0}>
                  <ScatterChart margin={{ top: 14, right: 16, bottom: 14, left: 0 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#E6DACD" />
                    <XAxis
                      type="number"
                      dataKey="passRate"
                      name="نسبة النجاح"
                      unit="%"
                      domain={[0, 100]}
                      tick={{ fill: '#4B3425', fontSize: 10 }}
                    />
                    <YAxis
                      type="number"
                      dataKey="avgTotal"
                      name="متوسط الدرجة"
                      domain={[0, 100]}
                      tick={{ fill: '#4B3425', fontSize: 10 }}
                    />
                    <ZAxis
                      type="number"
                      dataKey="attempts"
                      range={[70, 320]}
                      name="عدد المحاولات"
                    />
                    <ReferenceLine
                      x={60}
                      stroke="#A24838"
                      strokeDasharray="4 4"
                    />
                    <ReferenceLine
                      y={60}
                      stroke="#A24838"
                      strokeDasharray="4 4"
                    />
                    <Tooltip
                      cursor={{ strokeDasharray: '3 3' }}
                      contentStyle={TOOLTIP_STYLE}
                      formatter={(value, name) => [
                        name === 'نسبة النجاح' ? `${value ?? 0}%` : value ?? 0,
                        String(name ?? '')
                      ]}
                    />
                    <Scatter
                      name="مقررات القسم"
                      data={scatterPoints}
                      fill="#8A5832"
                      isAnimationActive={!isExportingPdf}
                    />
                  </ScatterChart>
                </ResponsiveContainer>
              </div>
            )}
          </div>
        </div>

        {/* Visual Analytics Pair 2: Level Progression + Temporal Trajectory */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          {/* ComposedChart: Levels Cohort Comparison */}
          <div className="lg:col-span-6 bg-[#FAF7F2] border border-[#E0D5C7] rounded-2xl p-4 space-y-2">
            <div>
              <h4 className="text-sm font-black text-[#2B180D]">
                مقارنة المستويات التدريبية (الاختبار، الأعمال، النجاح، والرضا)
              </h4>
              <p className="text-[11px] text-[#6B5344]">
                قياس الاتساق عبر المستويات من الأول حتى الثامن والتكميلي (%)
              </p>
            </div>

            {levelProgressionData.length === 0 ? (
              <div className="h-[230px] flex items-center justify-center text-xs text-[#7A6354] bg-white rounded-xl border border-dashed border-[#DDD0C0]">
                لا توجد مقررات مسجلة عبر المستويات في هذا القسم.
              </div>
            ) : (
              <div style={{ width: '100%', height: 230 }} dir="ltr">
                <ResponsiveContainer width="100%" height="100%" minWidth={0}>
                  <ComposedChart
                    data={levelProgressionData}
                    margin={{ top: 10, right: 12, left: 0, bottom: 6 }}
                  >
                    <CartesianGrid strokeDasharray="3 3" stroke="#E6DACD" />
                    <XAxis
                      dataKey="name"
                      tick={{ fill: '#4B3425', fontSize: 10, fontWeight: 700 }}
                    />
                    <YAxis domain={[0, 100]} tick={{ fill: '#6B5344', fontSize: 10 }} />
                    <Tooltip contentStyle={TOOLTIP_STYLE} />
                    <Legend wrapperStyle={{ fontSize: 10, fontWeight: 700, direction: 'rtl' }} />
                    <Bar
                      dataKey="avgExamPct"
                      name="أداء الاختبار %"
                      fill="#3E2718"
                      radius={[4, 4, 0, 0]}
                      maxBarSize={20}
                      isAnimationActive={!isExportingPdf}
                    />
                    <Bar
                      dataKey="avgCwPct"
                      name="أعمال السنة %"
                      fill="#C89D66"
                      radius={[4, 4, 0, 0]}
                      maxBarSize={20}
                      isAnimationActive={!isExportingPdf}
                    />
                    <Line
                      type="monotone"
                      dataKey="passRate"
                      name="نسبة النجاح %"
                      stroke="#3A5A40"
                      strokeWidth={2.5}
                      dot={{ r: 3.5, fill: '#3A5A40' }}
                      isAnimationActive={!isExportingPdf}
                    />
                    <Line
                      type="monotone"
                      dataKey="surveyPct"
                      name="رضا المتدربين %"
                      stroke="#2C4F6B"
                      strokeWidth={2}
                      strokeDasharray="4 4"
                      dot={{ r: 3, fill: '#2C4F6B' }}
                      isAnimationActive={!isExportingPdf}
                    />
                  </ComposedChart>
                </ResponsiveContainer>
              </div>
            )}
          </div>

          {/* AreaChart: Submission Dates & Score Trajectory */}
          <div className="lg:col-span-6 bg-[#FAF7F2] border border-[#E0D5C7] rounded-2xl p-4 space-y-2">
            <div>
              <h4 className="text-sm font-black text-[#2B180D]">
                المسار الزمني لنتائج الاختبارات وحجم التفاعل
              </h4>
              <p className="text-[11px] text-[#6B5344]">
                تطور متوسط الدرجات ونسبة الاجتياز حسب تواريخ تسليم الاختبارات الفعلية
              </p>
            </div>

            {timelineTrendData.length === 0 ? (
              <div className="h-[230px] flex items-center justify-center text-xs text-[#7A6354] bg-white rounded-xl border border-dashed border-[#DDD0C0]">
                سيظهر المنحنى الزمني فور تسجيل تسليمات اختبارات للمتدربين.
              </div>
            ) : (
              <div style={{ width: '100%', height: 230 }} dir="ltr">
                <ResponsiveContainer width="100%" height="100%" minWidth={0}>
                  <AreaChart
                    data={timelineTrendData}
                    margin={{ top: 10, right: 12, left: 0, bottom: 6 }}
                  >
                    <CartesianGrid strokeDasharray="3 3" stroke="#E6DACD" />
                    <XAxis
                      dataKey="date"
                      tick={{ fill: '#4B3425', fontSize: 10 }}
                    />
                    <YAxis domain={[0, 100]} tick={{ fill: '#6B5344', fontSize: 10 }} />
                    <Tooltip contentStyle={TOOLTIP_STYLE} />
                    <Legend wrapperStyle={{ fontSize: 10, fontWeight: 700, direction: 'rtl' }} />
                    <Area
                      type="monotone"
                      dataKey="avgScore"
                      name="متوسط الدرجة (/100)"
                      stroke="#8A5832"
                      fill="#C89D66"
                      fillOpacity={0.35}
                      strokeWidth={2}
                      isAnimationActive={!isExportingPdf}
                    />
                    <Area
                      type="monotone"
                      dataKey="passPct"
                      name="نسبة النجاح اليومية %"
                      stroke="#3A5A40"
                      fill="#3A5A40"
                      fillOpacity={0.18}
                      strokeWidth={2}
                      isAnimationActive={!isExportingPdf}
                    />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            )}
          </div>
        </div>

        {/* Stakeholder & Improvement Decision Governance Strip */}
        <div className="grid grid-cols-1 sm:grid-cols-4 gap-3 py-3 px-4 rounded-2xl bg-[#FAF7F2] border border-[#E0D5C7] text-xs">
          <div className="flex items-center justify-between sm:block">
            <span className="text-[#7A6354] font-semibold block">جهات أصحاب العمل المرصودة</span>
            <span className="font-black text-[#2B180D] text-sm tabular-nums">
              {stakeholderSummary.employerCount} جهة
            </span>
          </div>
          <div className="flex items-center justify-between sm:block">
            <span className="text-[#7A6354] font-semibold block">ملاحظات حرجة للمتابعة</span>
            <span className="font-black text-[#A24838] text-sm tabular-nums">
              {stakeholderSummary.totalUrgent} بند
            </span>
          </div>
          <div className="flex items-center justify-between sm:block">
            <span className="text-[#7A6354] font-semibold block">تعديلات المنهج المنفذة</span>
            <span className="font-black text-[#3A5A40] text-sm tabular-nums">
              {stakeholderSummary.executedMods} من {stakeholderSummary.totalMods}
            </span>
          </div>
          <div className="flex items-center justify-between sm:block">
            <span className="text-[#7A6354] font-semibold block">نسبة التفوق (90 فأعلى)</span>
            <span className="font-black text-[#8A5832] text-sm tabular-nums">
              {kpis.current.excellenceRate}%
            </span>
          </div>
        </div>

        {/* High-Density Diagnostic Tables Section */}
        <div className="space-y-4">
          <div className="no-print flex flex-col lg:flex-row lg:items-center justify-between gap-3">
            {/* Switch between Courses Matrix and Trainees Priority Follow-up */}
            <div className="flex items-center gap-1 p-1 bg-[#EDE3D6] rounded-xl w-fit">
              <button
                type="button"
                onClick={() => setViewMode('courses')}
                className={`px-3.5 py-2 rounded-lg text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0 transition-colors ${
                  viewMode === 'courses'
                    ? 'bg-white text-[#2B180D] shadow-xs'
                    : 'text-[#5C4535] hover:text-[#2B180D]'
                }`}
              >
                <ClipboardCheck className="w-3.5 h-3.5 text-[#8A5832]" />
                <span>مصفوفة تشخيص المقررات ({filteredCourseDiagnostics.length})</span>
              </button>

              <button
                type="button"
                onClick={() => setViewMode('trainees')}
                className={`px-3.5 py-2 rounded-lg text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0 transition-colors ${
                  viewMode === 'trainees'
                    ? 'bg-white text-[#2B180D] shadow-xs'
                    : 'text-[#5C4535] hover:text-[#2B180D]'
                }`}
              >
                <Users className="w-3.5 h-3.5 text-[#3A5A40]" />
                <span>متابعة المتدربين والأولويات ({filteredTraineeDiagnostics.length})</span>
              </button>
            </div>

            {/* Search & Contextual Status Filter */}
            <div className="flex flex-wrap items-center gap-2 flex-1 lg:max-w-xl justify-end">
              <div className="relative flex-1 min-w-[200px]">
                <Search className="w-4 h-4 text-[#8A7363] absolute right-3 top-2.5" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={e => setSearchQuery(e.target.value)}
                  placeholder={
                    viewMode === 'courses'
                      ? 'ابحث برمز المقرر أو اسمه...'
                      : 'ابحث باسم المتدرب أو رقم الهوية...'
                  }
                  className="w-full pl-3 pr-9 py-2 bg-[#FAF7F2] border border-[#D8C7B5] rounded-xl text-xs text-[#2B180D] focus:outline-none focus:border-[#8A5832]"
                />
              </div>

              {viewMode === 'courses' ? (
                <select
                  value={courseStatusFilter}
                  onChange={e =>
                    setCourseStatusFilter(e.target.value as CourseStatusFilter)
                  }
                  className="py-2 px-3 bg-[#FAF7F2] border border-[#D8C7B5] rounded-xl text-xs font-bold text-[#2B180D] focus:outline-none focus:border-[#8A5832]"
                >
                  <option value="all">كل الحالات التشخيصية</option>
                  <option value="needs_attention">مقررات تحتاج متابعة وتدخل</option>
                  <option value="high_performing">أداء متميز (≥ 85%)</option>
                  <option value="no_data">بدون نتائج مرصودة</option>
                </select>
              ) : (
                <select
                  value={traineePriorityFilter}
                  onChange={e =>
                    setTraineePriorityFilter(e.target.value as TraineePriorityFilter)
                  }
                  className="py-2 px-3 bg-[#FAF7F2] border border-[#D8C7B5] rounded-xl text-xs font-bold text-[#2B180D] focus:outline-none focus:border-[#8A5832]"
                >
                  <option value="all">كافة المتدربين</option>
                  <option value="support_needed">أولوية دعم أكاديمي (&lt; 60%)</option>
                  <option value="pending_grading">بانتظار تصحيح المقالي</option>
                  <option value="honors">متفوق (≥ 90%)</option>
                </select>
              )}

              {(levelScope !== 'all' ||
                courseStatusFilter !== 'all' ||
                traineePriorityFilter !== 'all' ||
                searchQuery) && (
                <button
                  type="button"
                  onClick={handleResetFilters}
                  className="px-3 py-2 rounded-xl bg-[#EFE6DC] hover:bg-[#E2D4C5] text-[#4B3425] text-xs font-bold inline-flex items-center gap-1 cursor-pointer whitespace-nowrap shrink-0"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span>إعادة ضبط</span>
                </button>
              )}
            </div>
          </div>

          {/* Table 1: Course KPI Matrix */}
          {viewMode === 'courses' ? (
            <div className="border border-[#DDD0C0] rounded-2xl overflow-hidden bg-white">
              <div className="overflow-x-auto">
                <table className="w-full text-right border-collapse text-xs">
                  <thead>
                    <tr className="bg-[#FAF7F2] border-b border-[#E6DACD] text-[11px] font-bold text-[#5C4535]">
                      <th className="py-2.5 px-3">المقرر التدريبي</th>
                      <th className="py-2.5 px-3">المستوى</th>
                      <th className="py-2.5 px-3 text-center">المحاولات</th>
                      <th className="py-2.5 px-3 text-center">الاختبار (/60)</th>
                      <th className="py-2.5 px-3 text-center">الأعمال (/40)</th>
                      <th className="py-2.5 px-3 text-center">المجموع (/100)</th>
                      <th className="py-2.5 px-3 text-center">النجاح</th>
                      <th className="py-2.5 px-3 text-center">الاستطلاع</th>
                      <th className="py-2.5 px-3 text-center">ملف المدرب</th>
                      <th className="py-2.5 px-3 text-center">الحالة التشخيصية</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#EFE6DC]">
                    {filteredCourseDiagnostics.length === 0 ? (
                      <tr>
                        <td colSpan={10} className="py-10 text-center text-[#7A6354]">
                          <p className="font-bold text-[#2B180D]">
                            لا توجد مقررات مطابقة لمعايير التصفية المحددة
                          </p>
                          <button
                            type="button"
                            onClick={handleResetFilters}
                            className="mt-2 px-3.5 py-1.5 rounded-lg bg-[#3E2718] text-white text-xs font-bold cursor-pointer"
                          >
                            عرض كافة المقررات
                          </button>
                        </td>
                      </tr>
                    ) : (
                      filteredCourseDiagnostics.map(row => (
                        <tr
                          key={row.code}
                          className="hover:bg-[#FAF7F2]/70 transition-colors"
                        >
                          <td className="py-2.5 px-3">
                            <div className="font-bold text-[#2B180D]">{row.nameAr}</div>
                            <div className="text-[11px] font-mono text-[#8A5832]">
                              {row.code} · {row.creditHours} س.م
                            </div>
                          </td>
                          <td className="py-2.5 px-3 text-[#5C4535] whitespace-nowrap">
                            {row.levelLabel}
                          </td>
                          <td className="py-2.5 px-3 text-center font-mono tabular-nums font-bold">
                            {row.attempts}
                          </td>
                          <td className="py-2.5 px-3 text-center font-mono tabular-nums">
                            {row.gradedCount > 0 ? row.avgExam60 : '—'}
                          </td>
                          <td className="py-2.5 px-3 text-center font-mono tabular-nums">
                            {row.gradedCount > 0 ? row.avgCw40 : '—'}
                          </td>
                          <td className="py-2.5 px-3 text-center font-mono tabular-nums font-black text-[#8A5832]">
                            {row.gradedCount > 0 ? row.avgTotal : '—'}
                          </td>
                          <td className="py-2.5 px-3 text-center font-mono tabular-nums font-bold text-[#3A5A40]">
                            {row.gradedCount > 0 ? `${row.passRate}%` : '—'}
                          </td>
                          <td className="py-2.5 px-3 text-center font-mono tabular-nums">
                            {row.surveyAvg5 > 0 ? `${row.surveyAvg5} / 5` : '—'}
                          </td>
                          <td className="py-2.5 px-3 text-center font-mono tabular-nums font-bold">
                            {row.portfolioModels} / 4
                          </td>
                          <td className="py-2.5 px-3 text-center whitespace-nowrap">
                            <span
                              className={`text-[11px] font-bold ${
                                row.statusKey === 'needs_attention'
                                  ? 'text-[#A24838]'
                                  : row.statusKey === 'high_performing'
                                  ? 'text-[#3A5A40]'
                                  : row.statusKey === 'stable'
                                  ? 'text-[#8A5832]'
                                  : 'text-[#7A6354]'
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
          ) : (
            /* Table 2: Trainees Academic Follow-up & Priority */
            <div className="border border-[#DDD0C0] rounded-2xl overflow-hidden bg-white">
              <div className="overflow-x-auto">
                <table className="w-full text-right border-collapse text-xs">
                  <thead>
                    <tr className="bg-[#FAF7F2] border-b border-[#E6DACD] text-[11px] font-bold text-[#5C4535]">
                      <th className="py-2.5 px-3">اسم المتدرب</th>
                      <th className="py-2.5 px-3">رقم الهوية</th>
                      <th className="py-2.5 px-3">المستوى</th>
                      <th className="py-2.5 px-3 text-center">الاختبارات المسجلة</th>
                      <th className="py-2.5 px-3 text-center">المجتازة</th>
                      <th className="py-2.5 px-3 text-center">المتوسط (/100)</th>
                      <th className="py-2.5 px-3 text-center">فجوة النجاح</th>
                      <th className="py-2.5 px-3 text-center">أولوية المتابعة</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#EFE6DC]">
                    {filteredTraineeDiagnostics.length === 0 ? (
                      <tr>
                        <td colSpan={8} className="py-10 text-center text-[#7A6354]">
                          <p className="font-bold text-[#2B180D]">
                            لا يوجد متدربون مطابقون لحالة المتابعة المحددة
                          </p>
                          <button
                            type="button"
                            onClick={handleResetFilters}
                            className="mt-2 px-3.5 py-1.5 rounded-lg bg-[#3E2718] text-white text-xs font-bold cursor-pointer"
                          >
                            عرض كافة المتدربين
                          </button>
                        </td>
                      </tr>
                    ) : (
                      filteredTraineeDiagnostics.map(row => (
                        <tr
                          key={row.id}
                          className="hover:bg-[#FAF7F2]/70 transition-colors"
                        >
                          <td className="py-2.5 px-3 font-bold text-[#2B180D]">
                            {row.name}
                          </td>
                          <td className="py-2.5 px-3 font-mono tabular-nums text-[#5C4535]">
                            {row.nationalId}
                          </td>
                          <td className="py-2.5 px-3 text-[#5C4535] whitespace-nowrap">
                            {row.levelLabel}
                          </td>
                          <td className="py-2.5 px-3 text-center font-mono tabular-nums font-bold">
                            {row.attempts}
                          </td>
                          <td className="py-2.5 px-3 text-center font-mono tabular-nums text-[#3A5A40] font-bold">
                            {row.passedCount}
                          </td>
                          <td className="py-2.5 px-3 text-center font-mono tabular-nums font-black text-[#8A5832]">
                            {row.avgScore !== null ? row.avgScore : '—'}
                          </td>
                          <td className="py-2.5 px-3 text-center font-mono tabular-nums">
                            {row.gapToPass > 0 ? (
                              <span className="text-[#A24838] font-bold">
                                -{row.gapToPass} درجة
                              </span>
                            ) : (
                              '0'
                            )}
                          </td>
                          <td className="py-2.5 px-3 text-center whitespace-nowrap">
                            <span
                              className={`text-[11px] font-bold ${
                                row.priorityKey === 'support_needed'
                                  ? 'text-[#A24838]'
                                  : row.priorityKey === 'pending_grading'
                                  ? 'text-amber-700'
                                  : row.priorityKey === 'honors'
                                  ? 'text-[#3A5A40]'
                                  : 'text-[#5C4535]'
                              }`}
                            >
                              {row.priorityLabel}
                            </span>
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
