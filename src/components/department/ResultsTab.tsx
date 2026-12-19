import React, { useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  Award,
  BookOpen,
  Calendar,
  Check,
  CheckCircle2,
  CheckSquare,
  ChevronDown,
  ChevronLeft,
  Clock,
  Cpu,
  Download,
  Edit3,
  Eye,
  FileDown,
  FileText,
  Filter,
  Layers,
  PieChart as PieChartIcon,
  Printer,
  RefreshCw,
  Save,
  Search,
  SlidersHorizontal,
  Square,
  Trash2,
  TrendingUp,
  UserCheck,
  Users,
  X,
  XCircle
} from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis
} from 'recharts';
import { useApp } from '../../context/AppContext';
import { Course, DepartmentId, Exam, ExamSubmission } from '../../types';
import {
  ALL_LEVELS,
  formatFullLevelLabel,
  formatLevelLabel,
  formatShortLevelLabel
} from '../../utils/levels';
import { downloadElementAsPdf, triggerCourseReportPrint } from '../../utils/pdfExport';
import {
  canManageDepartment,
  filterCoursesForUser,
  isExamVisibleToUser,
  isSubmissionVisibleToUser
} from '../../utils/permissions';
import { scaleExamQuestionsToTotal } from '../../utils/submissionGrading';
import { MathText } from '../common/MathText';
import { SpecialtyResultsRecharts } from '../common/SpecialtyResultsRecharts';
import { AttemptResponsesModal } from './AttemptResponsesModal';
import { ExamWizardModal } from './ExamWizardModal';
import { SurveyResultsSection } from './SurveyResultsSection';

interface ResultsTabProps {
  departmentId: DepartmentId;
}

export const ResultsTab: React.FC<ResultsTabProps> = ({ departmentId }) => {
  const {
    currentUser,
    submissions,
    courses,
    exams,
    users,
    updateSubmissionGrade,
    deleteSubmissions,
    updateExam,
    departments
  } = useApp();

  const canManageResults = canManageDepartment(currentUser, departmentId);

  const [searchTerm, setSearchTerm] = useState('');
  const [selectedLevelFilter, setSelectedLevelFilter] = useState<number | 'all'>('all');
  const [selectedCourseCode, setSelectedCourseCode] = useState<string | null>(null);
  const [selectedStatusFilter, setSelectedStatusFilter] = useState<'all' | 'passed' | 'failed' | 'pending'>('all');

  // Attempt Selection, Deletion & Response Review States
  const [selectedAttemptIds, setSelectedAttemptIds] = useState<string[]>([]);
  const [pendingDeleteAttempts, setPendingDeleteAttempts] = useState<ExamSubmission[]>([]);
  const [viewingAttemptSubmission, setViewingAttemptSubmission] = useState<ExamSubmission | null>(null);
  const [actionFeedback, setActionFeedback] = useState<string>('');

  // Exam Total Score Modification States
  const [isExamScoreModalOpen, setIsExamScoreModalOpen] = useState(false);
  const [scoreModalExamId, setScoreModalExamId] = useState<string>('');
  const [scoreModalNewTotal, setScoreModalNewTotal] = useState<number>(60);
  const [scoreModalPassingScore, setScoreModalPassingScore] = useState<number>(36);
  const [examScoreWizardTarget, setExamScoreWizardTarget] = useState<Exam | null>(null);

  // Grade Editing State
  const [editingSubmission, setEditingSubmission] = useState<ExamSubmission | null>(null);
  const [editExamScore, setEditExamScore] = useState<number>(0);
  const [editCourseworkScore, setEditCourseworkScore] = useState<number>(0);
  const [essayGradesDraft, setEssayGradesDraft] = useState<Record<string, number>>({});
  const [editTrainerFeedback, setEditTrainerFeedback] = useState('');
  const [editSaveNotification, setEditSaveNotification] = useState('');

  // Printable Course Report Modal States
  const [isReportModalOpen, setIsReportModalOpen] = useState(false);
  const [reportCourseCode, setReportCourseCode] = useState<string>('');
  const [reportDateFrom, setReportDateFrom] = useState<string>('');
  const [reportDateTo, setReportDateTo] = useState<string>('');
  const [selectedReportSubIds, setSelectedReportSubIds] = useState<string[]>([]);
  const [isExportingDeptPdf, setIsExportingDeptPdf] = useState(false);
  const [isExportingCoursePdf, setIsExportingCoursePdf] = useState(false);
  const deptResultsPdfRef = useRef<HTMLDivElement>(null);
  const courseReportSheetRef = useRef<HTMLDivElement>(null);

  // Department metadata
  const dept = departments.find(d => d.id === departmentId);
  const deptCourses = filterCoursesForUser(
    currentUser,
    courses.filter(c => c.departmentId === departmentId)
  );
  const deptExams = exams.filter(
    e => e.departmentId === departmentId && isExamVisibleToUser(currentUser, e, courses)
  );
  const deptSubmissions = submissions.filter(
    s =>
      s.departmentId === departmentId &&
      isSubmissionVisibleToUser(currentUser, s, courses, exams)
  );
  const deptTrainees = users.filter(u => u.role === 'trainee' && u.departmentId === departmentId);

  useEffect(() => {
    const validIds = new Set(deptSubmissions.map(s => s.id));
    setSelectedAttemptIds(prev => {
      const next = prev.filter(id => validIds.has(id));
      return next.length === prev.length ? prev : next;
    });
  }, [submissions, departmentId]);

  useEffect(() => {
    if (!actionFeedback) return;
    const timer = window.setTimeout(() => setActionFeedback(''), 5000);
    return () => window.clearTimeout(timer);
  }, [actionFeedback]);

  // Group courses by level (1 to 8 + Complementary)
  const coursesByLevel = ALL_LEVELS.map(level => ({
    level,
    courses: deptCourses.filter(c => c.level === level)
  }));

  // Selected course object if active
  const selectedCourse = deptCourses.find(c => c.code === selectedCourseCode) || null;

  // Submissions filtered by current course if selected, otherwise all department
  const activeSubmissions = selectedCourseCode
    ? deptSubmissions.filter(s => s.courseCode === selectedCourseCode)
    : deptSubmissions;

  const filteredSubmissions = activeSubmissions.filter(sub => {
    const matchesSearch =
      sub.traineeName.toLowerCase().includes(searchTerm.toLowerCase()) ||
      sub.examTitle.toLowerCase().includes(searchTerm.toLowerCase()) ||
      (sub.traineeNationalId && sub.traineeNationalId.includes(searchTerm));

    const matchesStatus =
      selectedStatusFilter === 'all' ||
      (selectedStatusFilter === 'pending' && Boolean(sub.pendingManualGrading)) ||
      (selectedStatusFilter === 'passed' && !sub.pendingManualGrading && sub.isPassed) ||
      (selectedStatusFilter === 'failed' && !sub.pendingManualGrading && !sub.isPassed);

    return matchesSearch && matchesStatus;
  });

  // Calculate statistics
  const totalCount = activeSubmissions.length;
  const passedCount = activeSubmissions.filter(s => s.isPassed).length;
  const passRate = totalCount > 0 ? Math.round((passedCount / totalCount) * 100) : 0;

  // 60/40 Averages
  const avgExamScore =
    totalCount > 0
      ? Math.round(
          activeSubmissions.reduce(
            (sum, s) => sum + (s.examScore !== undefined ? s.examScore : (s.score / (s.totalScore || 60)) * 60),
            0
          ) / totalCount
        )
      : 0;

  const avgCourseworkScore =
    totalCount > 0
      ? Math.round(
          activeSubmissions.reduce(
            (sum, s) => sum + (s.courseworkScore !== undefined ? s.courseworkScore : 0),
            0
          ) / totalCount
        )
      : 0;

  const avgTotalScore = totalCount > 0 ? Math.min(100, avgExamScore + avgCourseworkScore) : 0;

  // Grade distributions
  const gradeDistribution = [
    { label: 'ممتاز (90 - 100)', count: activeSubmissions.filter(s => (s.finalTotalScore || s.percentage) >= 90).length, color: '#3A5A40' },
    { label: 'جيد جداً (80 - 89)', count: activeSubmissions.filter(s => {
      const tot = s.finalTotalScore || s.percentage;
      return tot >= 80 && tot < 90;
    }).length, color: '#588157' },
    { label: 'جيد (70 - 79)', count: activeSubmissions.filter(s => {
      const tot = s.finalTotalScore || s.percentage;
      return tot >= 70 && tot < 80;
    }).length, color: '#B87C40' },
    { label: 'مقبول (60 - 69)', count: activeSubmissions.filter(s => {
      const tot = s.finalTotalScore || s.percentage;
      return tot >= 60 && tot < 70;
    }).length, color: '#D4A373' },
    { label: 'راسب (< 60)', count: activeSubmissions.filter(s => (s.finalTotalScore || s.percentage) < 60).length, color: '#A24838' }
  ];

  const editingExam = editingSubmission ? exams.find(e => e.id === editingSubmission.examId) : undefined;
  const editingEssayQuestions = editingExam?.questions.filter(q => q.type === 'essay') || [];

  const getObjectiveEarnedScore = (sub: ExamSubmission | null, examObj = exams.find(e => e.id === sub?.examId)) => {
    if (!sub || !examObj) return 0;
    return examObj.questions.reduce((acc, q) => {
      if (q.type === 'essay') return acc;
      return sub.answers?.[q.id] === q.correctAnswer ? acc + q.score : acc;
    }, 0);
  };

  const getExamMaxRawScore = (sub: ExamSubmission | null, examObj = exams.find(e => e.id === sub?.examId)) => {
    if (examObj && examObj.questions.length > 0) {
      return examObj.questions.reduce((acc, q) => acc + q.score, 0) || examObj.totalScore || 60;
    }
    return sub?.totalScore || 60;
  };

  const handleOpenEditGrade = (sub: ExamSubmission) => {
    setEditingSubmission(sub);
    const currExam = sub.examScore !== undefined ? sub.examScore : (sub.score / (sub.totalScore || 60)) * 60;
    const currCoursework = sub.courseworkScore !== undefined ? sub.courseworkScore : 35;
    setEditExamScore(Math.round(currExam));
    setEditCourseworkScore(Math.round(currCoursework));
    setEssayGradesDraft(sub.essayGrades ? { ...sub.essayGrades } : {});
    setEditTrainerFeedback(sub.trainerFeedback || '');
    setEditSaveNotification('');
  };

  const handleEssayGradeChange = (questionId: string, maxScore: number, rawValue: number) => {
    if (!editingSubmission) return;
    const clamped = Math.min(maxScore, Math.max(0, Number.isNaN(rawValue) ? 0 : rawValue));
    const nextDraft = { ...essayGradesDraft, [questionId]: clamped };
    setEssayGradesDraft(nextDraft);

    if (editingExam) {
      const objectiveScore = getObjectiveEarnedScore(editingSubmission, editingExam);
      const essaySum = editingEssayQuestions.reduce(
        (sum, q) => sum + (nextDraft[q.id] !== undefined ? Number(nextDraft[q.id]) : 0),
        0
      );
      const maxRaw = getExamMaxRawScore(editingSubmission, editingExam);
      const scaledExam = Math.min(60, Math.round(((objectiveScore + essaySum) / maxRaw) * 60));
      setEditExamScore(scaledExam);
    }
  };

  const handleSaveGrade = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingSubmission) return;

    updateSubmissionGrade(editingSubmission.id, editExamScore, editCourseworkScore, {
      ...(editingEssayQuestions.length > 0 ? { essayGrades: essayGradesDraft } : {}),
      pendingManualGrading: false,
      trainerFeedback: editTrainerFeedback.trim()
    });
    setEditSaveNotification('تم حفظ وتعديل درجات الاختبار وأعمال السنة وتصحيح الأسئلة المقالية بنجاح!');
    setTimeout(() => {
      setEditingSubmission(null);
      setEditSaveNotification('');
    }, 1200);
  };

  const getGradeTitle = (score: number) => {
    if (score >= 90) return { title: 'ممتاز', color: 'text-[#3A5A40] bg-[#EBF3EC] border-[#C5DEC9]' };
    if (score >= 80) return { title: 'جيد جداً', color: 'text-[#588157] bg-[#EBF3EC] border-[#C5DEC9]' };
    if (score >= 70) return { title: 'جيد', color: 'text-[#8A5832] bg-[#FAF0E4] border-[#E0CEBA]' };
    if (score >= 60) return { title: 'مقبول', color: 'text-[#A67543] bg-[#FAF7F2] border-[#DDD0C0]' };
    return { title: 'راسب', color: 'text-[#A24838] bg-[#FDF0EE] border-[#F2C4BE]' };
  };

  const computeMatchingReportSubs = (cCode: string, fromDate: string, toDate: string) => {
    return deptSubmissions.filter(sub => {
      if (cCode && sub.courseCode !== cCode) return false;
      const subDay = (sub.submittedAt || '').slice(0, 10);
      if (fromDate && subDay < fromDate) return false;
      if (toDate && subDay > toDate) return false;
      return true;
    });
  };

  const handleOpenReportModal = () => {
    setViewingAttemptSubmission(null);
    const initialCourse = selectedCourseCode || deptCourses[0]?.code || '';
    setReportCourseCode(initialCourse);
    setReportDateFrom('');
    setReportDateTo('');
    const initialMatches = computeMatchingReportSubs(initialCourse, '', '');
    setSelectedReportSubIds(initialMatches.map(s => s.id));
    setIsReportModalOpen(true);
  };

  const handleOpenAttemptResponses = (sub: ExamSubmission) => {
    setIsReportModalOpen(false);
    setViewingAttemptSubmission(sub);
  };

  const visibleAttemptIds = filteredSubmissions.map(s => s.id);
  const allVisibleAttemptsSelected =
    visibleAttemptIds.length > 0 && visibleAttemptIds.every(id => selectedAttemptIds.includes(id));

  const handleToggleSelectAllAttempts = () => {
    if (allVisibleAttemptsSelected) {
      const visibleSet = new Set(visibleAttemptIds);
      setSelectedAttemptIds(prev => prev.filter(id => !visibleSet.has(id)));
    } else {
      setSelectedAttemptIds(prev => Array.from(new Set([...prev, ...visibleAttemptIds])));
    }
  };

  const handleToggleAttemptSelection = (subId: string) => {
    setSelectedAttemptIds(prev =>
      prev.includes(subId) ? prev.filter(id => id !== subId) : [...prev, subId]
    );
  };

  const handleRequestBulkDelete = () => {
    const selectedSet = new Set(selectedAttemptIds);
    const targets = deptSubmissions.filter(s => selectedSet.has(s.id));
    if (targets.length > 0) {
      setPendingDeleteAttempts(targets);
    }
  };

  const handleConfirmDeleteAttempts = () => {
    if (pendingDeleteAttempts.length === 0) return;
    const idsToDelete = pendingDeleteAttempts.map(s => s.id);
    deleteSubmissions(idsToDelete);
    const deleteSet = new Set(idsToDelete);
    setSelectedAttemptIds(prev => prev.filter(id => !deleteSet.has(id)));
    if (viewingAttemptSubmission && deleteSet.has(viewingAttemptSubmission.id)) {
      setViewingAttemptSubmission(null);
    }
    setPendingDeleteAttempts([]);
    setActionFeedback(
      idsToDelete.length === 1
        ? 'تم حذف محاولة المتدرب المحددة بنجاح.'
        : `تم حذف ${idsToDelete.length} محاولات محددة بنجاح.`
    );
  };

  const handleOpenExamScoreModal = () => {
    const preferred =
      (selectedCourseCode && deptExams.find(e => e.courseCode === selectedCourseCode)) ||
      deptExams[0];
    if (!preferred) return;
    const currentRaw =
      preferred.questions.length > 0
        ? preferred.questions.reduce((sum, q) => sum + (Number(q.score) || 0), 0) ||
          preferred.totalScore ||
          60
        : preferred.totalScore || 60;
    setScoreModalExamId(preferred.id);
    setScoreModalNewTotal(currentRaw);
    setScoreModalPassingScore(preferred.passingScore || Math.round(currentRaw * 0.6));
    setIsExamScoreModalOpen(true);
  };

  const handleSelectExamForScoreModal = (examId: string) => {
    setScoreModalExamId(examId);
    const target = deptExams.find(e => e.id === examId);
    if (target) {
      const currentRaw =
        target.questions.length > 0
          ? target.questions.reduce((sum, q) => sum + (Number(q.score) || 0), 0) ||
            target.totalScore ||
            60
          : target.totalScore || 60;
      setScoreModalNewTotal(currentRaw);
      setScoreModalPassingScore(target.passingScore || Math.round(currentRaw * 0.6));
    }
  };

  const handleApplyExamScoreModification = (e: React.FormEvent) => {
    e.preventDefault();
    const targetExam = deptExams.find(ex => ex.id === scoreModalExamId);
    if (!targetExam) return;

    const cleanNewTotal = Math.max(1, Number(scoreModalNewTotal) || 60);
    const scaledQuestions = scaleExamQuestionsToTotal(targetExam.questions, cleanNewTotal);
    const computedTotal =
      scaledQuestions.length > 0
        ? scaledQuestions.reduce((sum, q) => sum + (Number(q.score) || 0), 0)
        : cleanNewTotal;
    const cleanPassing = Math.min(
      computedTotal,
      Math.max(1, Number(scoreModalPassingScore) || Math.round(computedTotal * 0.6))
    );

    const affectedCount = deptSubmissions.filter(s => s.examId === targetExam.id).length;

    updateExam(targetExam.id, {
      questions: scaledQuestions,
      totalScore: computedTotal,
      passingScore: cleanPassing
    });

    setIsExamScoreModalOpen(false);
    setActionFeedback(
      affectedCount > 0
        ? `تم تعديل درجة اختبار (${targetExam.title}) إلى ${computedTotal} وإعادة احتساب ${affectedCount} محاولة متدرب تلقائياً بالتناسب.`
        : `تم تحديث درجة اختبار (${targetExam.title}) إلى ${computedTotal} بنجاح.`
    );
  };

  const handleReportFilterChange = (nextCourse: string, nextFrom: string, nextTo: string) => {
    setReportCourseCode(nextCourse);
    setReportDateFrom(nextFrom);
    setReportDateTo(nextTo);
    const nextMatches = computeMatchingReportSubs(nextCourse, nextFrom, nextTo);
    setSelectedReportSubIds(nextMatches.map(s => s.id));
  };

  const handleToggleReportSub = (subId: string) => {
    setSelectedReportSubIds(prev =>
      prev.includes(subId) ? prev.filter(id => id !== subId) : [...prev, subId]
    );
  };

  const handlePrintCourseReport = () => {
    triggerCourseReportPrint();
  };

  const handleDownloadDeptResultsPdf = async () => {
    if (!deptResultsPdfRef.current || isExportingDeptPdf) return;
    setIsExportingDeptPdf(true);
    try {
      await downloadElementAsPdf({
        element: deptResultsPdfRef.current,
        fileName: `نتائج_${selectedCourse?.code || dept?.name || departmentId}_${new Date()
          .toISOString()
          .slice(0, 10)}.pdf`,
        backgroundColor: '#ffffff'
      });
    } finally {
      setIsExportingDeptPdf(false);
    }
  };

  const handleDownloadCourseReportPdf = async () => {
    if (!courseReportSheetRef.current || isExportingCoursePdf) return;
    setIsExportingCoursePdf(true);
    try {
      await downloadElementAsPdf({
        element: courseReportSheetRef.current,
        fileName: `كشف_درجات_${activeReportCourse?.code || departmentId}_${new Date()
          .toISOString()
          .slice(0, 10)}.pdf`,
        backgroundColor: '#ffffff'
      });
    } finally {
      setIsExportingCoursePdf(false);
    }
  };

  const activeReportCourse = deptCourses.find(c => c.code === reportCourseCode) || null;
  const reportMatchingSubs = computeMatchingReportSubs(
    reportCourseCode,
    reportDateFrom,
    reportDateTo
  );
  const reportSelectedSubs = reportMatchingSubs.filter(s => selectedReportSubIds.includes(s.id));

  return (
    <div className="space-y-6 text-[#2C1D11]" dir="rtl">
      <div ref={deptResultsPdfRef} className="space-y-6">
        {/* Top Header */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h3 className="text-base font-bold text-[#2B180D] flex items-center gap-2">
              <Award className="w-5 h-5 text-[#8A5832]" />
              <span>كشوف النتائج والرسوم البيانية للمقررات (توزيع 60 اختبار / 40 أعمال سنة)</span>
            </h3>
            <p className="text-xs text-[#6B5344] mt-0.5">
              استعراض المقررات مرتبة بالمستويات، الرسوم البيانية التخصصية، وتعديل درجات الاختبار وأعمال السنة.
            </p>
          </div>

          <div className="no-print flex flex-wrap items-center gap-2 shrink-0">
            {canManageResults && deptExams.length > 0 && (
              <button
                type="button"
                onClick={handleOpenExamScoreModal}
                className="px-4 py-2.5 rounded-xl bg-[#FAF0E4] hover:bg-[#F2E0CE] border border-[#D8C1A8] text-[#8A5832] font-bold text-xs flex items-center gap-2 cursor-pointer shadow-xs transition-colors"
              >
                <SlidersHorizontal className="w-4 h-4" />
                <span>تعديل درجة الاختبار</span>
              </button>
            )}

            <button
              type="button"
              disabled={isExportingDeptPdf}
              onClick={handleDownloadDeptResultsPdf}
              className="px-4 py-2.5 rounded-xl bg-white hover:bg-[#FAF0E4] disabled:opacity-45 border border-[#D8C7B5] text-[#3E2718] font-bold text-xs flex items-center gap-2 cursor-pointer shadow-xs transition-colors"
            >
              <FileDown className="w-4 h-4 text-[#8A5832]" />
              <span>{isExportingDeptPdf ? 'جاري التصدير...' : 'تحميل النتائج PDF'}</span>
            </button>

            <button
              type="button"
              onClick={handleOpenReportModal}
              className="px-4 py-2.5 rounded-xl bg-[#3E2718] hover:bg-[#2B1B10] text-[#FAF7F2] font-bold text-xs flex items-center gap-2 cursor-pointer shadow-sm transition-colors"
            >
              <Printer className="w-4 h-4 text-[#E2B77D]" />
              <span>طباعة وتصدير تقرير المادة</span>
            </button>
          </div>
        </div>

        {actionFeedback && (
          <div className="no-print p-3 rounded-2xl bg-[#EBF3EC] border border-[#C5DEC9] text-[#2C4A32] text-xs font-bold flex items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 text-[#3A5A40] shrink-0" />
              <span>{actionFeedback}</span>
            </div>
            <button
              type="button"
              onClick={() => setActionFeedback('')}
              className="text-[#3A5A40] hover:text-[#2B180D] cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        )}

      {/* ================= Courses Organized by Levels (1 to 8 + Complementary) ================= */}
      <div className="p-5 rounded-3xl bg-[#FAF7F2] border border-[#DDD0C0] shadow-sm space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-[#E6DACD]">
          <div className="flex items-center gap-2">
            <div className="p-2 rounded-xl bg-[#EFE4D6] text-[#8A5832]">
              <Layers className="w-4 h-4" />
            </div>
            <div>
              <h4 className="text-xs font-bold text-[#2B180D]">المقررات التدريبية مرتبة حسب المستويات (1 - 8 + التكميلي)</h4>
              <p className="text-[10px] text-[#7A6354]">
                اضغط على أي مقرر لاستعراض نتائجه ورسومه البيانية وتعديل درجات متدربيه
              </p>
            </div>
          </div>

          {/* Level Filter Pills */}
          <div className="flex flex-wrap items-center gap-1">
            <button
              onClick={() => setSelectedLevelFilter('all')}
              className={`px-2.5 py-1 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                selectedLevelFilter === 'all'
                  ? 'bg-[#3E2718] text-[#FAF7F2] shadow-xs'
                  : 'bg-[#EDE3D6] text-[#6D5545] hover:text-[#2B180D]'
              }`}
            >
              كافة المستويات
            </button>
            {ALL_LEVELS.map(lvl => (
              <button
                key={lvl}
                onClick={() => setSelectedLevelFilter(lvl)}
                className={`px-2 py-1 rounded-lg text-[11px] font-bold transition-all cursor-pointer ${
                  selectedLevelFilter === lvl
                    ? 'bg-[#3E2718] text-[#FAF7F2] shadow-xs'
                    : 'bg-[#EDE3D6] text-[#6D5545] hover:text-[#2B180D]'
                }`}
              >
                {formatShortLevelLabel(lvl)}
              </button>
            ))}
          </div>
        </div>

        {/* Level Blocks with Courses */}
        <div className="space-y-4 max-h-80 overflow-y-auto pr-1">
          {coursesByLevel
            .filter(lvlObj => selectedLevelFilter === 'all' || lvlObj.level === selectedLevelFilter)
            .filter(lvlObj => lvlObj.courses.length > 0 || selectedLevelFilter === lvlObj.level)
            .map(lvlObj => (
              <div key={lvlObj.level} className="space-y-2">
                <div className="flex items-center gap-2 text-xs font-black text-[#5C4535]">
                  <span className="w-2 h-2 rounded-full bg-[#8A5832]" />
                  <span>{formatFullLevelLabel(lvlObj.level)}</span>
                  <span className="text-[10px] text-[#8A7363] font-normal">
                    ({lvlObj.courses.length} مقررات معتمدة)
                  </span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
                  {lvlObj.courses.map(course => {
                    const isSelected = selectedCourseCode === course.code;
                    const courseSubs = deptSubmissions.filter(s => s.courseCode === course.code);
                    const courseAvg = courseSubs.length > 0
                      ? Math.round(courseSubs.reduce((sum, s) => sum + (s.finalTotalScore || s.percentage), 0) / courseSubs.length)
                      : 0;

                    return (
                      <button
                        key={course.code}
                        onClick={() => setSelectedCourseCode(isSelected ? null : course.code)}
                        className={`p-3 rounded-2xl border text-right transition-all cursor-pointer flex flex-col justify-between ${
                          isSelected
                            ? 'bg-white border-[#8A5832] ring-2 ring-[#8A5832]/25 shadow-md'
                            : 'bg-white/70 hover:bg-white border-[#DDD0C0] hover:border-[#8A5832]'
                        }`}
                      >
                        <div className="flex items-start justify-between gap-2 mb-1.5 w-full">
                          <span className="text-[10px] font-mono font-bold px-2 py-0.5 rounded bg-[#FAF7F2] text-[#8A5832] border border-[#DDD0C0]">
                            {course.code}
                          </span>
                          <span className="text-[10px] font-bold text-[#3A5A40] bg-[#EBF3EC] px-2 py-0.5 rounded-full">
                            متوسط: {courseAvg}%
                          </span>
                        </div>
                        <div className="font-bold text-xs text-[#2B180D] line-clamp-1 mb-1">
                          {course.nameAr}
                        </div>
                        <div className="text-[10px] text-[#7A6354] flex items-center justify-between w-full pt-1 border-t border-[#F0E6DC]">
                          <span>{course.creditHours} ساعات معتمدة</span>
                          <span className="font-bold text-[#8A5832] flex items-center gap-0.5">
                            {isSelected ? 'المقرر محدد' : 'استعراض النتائج'}
                            <ChevronLeft className="w-3 h-3" />
                          </span>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>
            ))}
        </div>

        {selectedCourseCode && (
          <div className="pt-2 flex items-center justify-between border-t border-[#E6DACD]">
            <div className="flex items-center gap-2 text-xs">
              <span className="font-bold text-[#2B180D]">المقرر النشط المحدد:</span>
              <span className="font-black text-[#8A5832] bg-[#FAF0E4] px-2.5 py-1 rounded-xl border border-[#E0CEBA]">
                {selectedCourse?.nameAr} ({selectedCourse?.code})
              </span>
            </div>
            <button
              onClick={() => setSelectedCourseCode(null)}
              className="text-xs text-[#8A5832] font-bold hover:underline cursor-pointer"
            >
              إلغاء التحديد وعرض كافة المقررات
            </button>
          </div>
        )}
      </div>

      {/* KPI Cards (60 Exam / 40 Coursework Grade Breakdown) */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <div className="p-4 rounded-2xl bg-[#FAF7F2] border border-[#DDD0C0] text-center shadow-xs">
          <div className="text-[11px] text-[#7A6354] font-semibold mb-1">متوسط درجة الاختبار</div>
          <div className="text-2xl font-black text-[#8A5832] tabular-nums">
            {avgExamScore} <span className="text-xs font-bold text-[#7A6354]">/ 60</span>
          </div>
          <div className="text-[10px] text-[#8A7363] mt-1 font-medium">الوزن النسبي: 60 درجة</div>
        </div>

        <div className="p-4 rounded-2xl bg-[#FAF7F2] border border-[#DDD0C0] text-center shadow-xs">
          <div className="text-[11px] text-[#7A6354] font-semibold mb-1">متوسط أعمال السنة</div>
          <div className="text-2xl font-black text-[#3A5A40] tabular-nums">
            {avgCourseworkScore} <span className="text-xs font-bold text-[#7A6354]">/ 40</span>
          </div>
          <div className="text-[10px] text-[#8A7363] mt-1 font-medium">الوزن النسبي: 40 درجة</div>
        </div>

        <div className="p-4 rounded-2xl bg-[#FAF7F2] border border-[#DDD0C0] text-center shadow-xs">
          <div className="text-[11px] text-[#7A6354] font-semibold mb-1">المجموع الكلي العام</div>
          <div className="text-2xl font-black text-[#2B180D] tabular-nums">
            {avgTotalScore} <span className="text-xs font-bold text-[#7A6354]">/ 100</span>
          </div>
          <div className="text-[10px] text-[#8A7363] mt-1 font-medium">الاختبار + أعمال السنة</div>
        </div>

        <div className="p-4 rounded-2xl bg-[#FAF7F2] border border-[#DDD0C0] text-center shadow-xs">
          <div className="text-[11px] text-[#7A6354] font-semibold mb-1">نسبة الاجتياز العامة</div>
          <div className="text-2xl font-black text-[#2B180D] tabular-nums">
            {passRate}%
          </div>
          <div className="text-[10px] text-[#8A7363] mt-1 font-medium">حد النجاح الأدنى 60%</div>
        </div>
      </div>

      {/* Specialty Results Analytics via Recharts */}
      <div className="p-5 rounded-3xl bg-[#FAF7F2] border border-[#DDD0C0] shadow-xs">
        <SpecialtyResultsRecharts
          departmentId={departmentId}
          compact
          disableAnimation={isExportingDeptPdf}
        />
      </div>

      {/* Expressive Recharts Visualizations: Grade Distribution */}
      <div className="p-5 rounded-3xl bg-[#FAF7F2] border border-[#DDD0C0] shadow-xs space-y-4">
        <div className="flex items-center justify-between">
          <h4 className="text-xs font-bold text-[#2B180D] flex items-center gap-2">
            <PieChartIcon className="w-4 h-4 text-[#8A5832]" />
            <span>
              {selectedCourse
                ? `توزيع تقديرات مقرر (${selectedCourse.nameAr}) — Recharts`
                : 'توزيع تقديرات مقررات القسم — Recharts'}
            </span>
          </h4>
          <span className="text-[11px] text-[#7A6354] font-semibold">مقياس التقديرات المعتمد (من 100)</span>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
          <div className="lg:col-span-7 bg-white border border-[#E0D5C7] rounded-2xl p-3">
            <div style={{ width: '100%', height: 220 }} dir="ltr">
              <ResponsiveContainer width="100%" height="100%" minWidth={0}>
                <BarChart
                  data={gradeDistribution}
                  margin={{ top: 10, right: 12, left: 0, bottom: 12 }}
                >
                  <CartesianGrid strokeDasharray="3 3" stroke="#EFE6DC" />
                  <XAxis
                    dataKey="label"
                    tick={{ fill: '#4B3425', fontSize: 10, fontWeight: 700 }}
                  />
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
                  <Bar
                    dataKey="count"
                    name="عدد المتدربين"
                    radius={[6, 6, 0, 0]}
                    maxBarSize={40}
                    isAnimationActive={!isExportingDeptPdf}
                  >
                    {gradeDistribution.map((entry, idx) => (
                      <Cell key={entry.label || idx} fill={entry.color} />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>

          <div className="lg:col-span-5 bg-white border border-[#E0D5C7] rounded-2xl p-3">
            {gradeDistribution.every(g => g.count === 0) ? (
              <div className="h-[220px] flex items-center justify-center text-xs text-[#7A6354] bg-[#FAF7F2] rounded-xl border border-dashed border-[#DDD0C0]">
                لا توجد درجات مرصودة لعرض نسب التقديرات.
              </div>
            ) : (
              <div style={{ width: '100%', height: 220 }} dir="ltr">
                <ResponsiveContainer width="100%" height="100%" minWidth={0}>
                  <PieChart>
                    <Pie
                      data={gradeDistribution.filter(g => g.count > 0)}
                      dataKey="count"
                      nameKey="label"
                      cx="50%"
                      cy="48%"
                      innerRadius={42}
                      outerRadius={74}
                      paddingAngle={3}
                      isAnimationActive={!isExportingDeptPdf}
                    >
                      {gradeDistribution
                        .filter(g => g.count > 0)
                        .map((entry, idx) => (
                          <Cell key={entry.label || idx} fill={entry.color} />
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
                    <Legend wrapperStyle={{ fontSize: 10, fontWeight: 700, direction: 'rtl' }} />
                  </PieChart>
                </ResponsiveContainer>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Filter and Search controls */}
      <div className="no-print flex flex-col sm:flex-row items-center gap-3 bg-[#FAF7F2] p-3 rounded-2xl border border-[#DDD0C0]">
        <div className="relative flex-1 w-full">
          <Search className="w-4 h-4 text-[#8A7363] absolute right-3 top-2.5" />
          <input
            type="text"
            placeholder="البحث باسم المتدرب، عنوان الاختبار، أو رقم الهوية..."
            value={searchTerm}
            onChange={e => setSearchTerm(e.target.value)}
            className="w-full pl-3 pr-9 py-2 bg-white border border-[#D8C7B5] rounded-xl text-xs text-[#2B180D] placeholder-[#9C8A7C] focus:outline-none focus:border-[#8A5832]"
          />
        </div>

        <div className="flex items-center gap-2 w-full sm:w-auto">
          <Filter className="w-4 h-4 text-[#8A7363] shrink-0" />
          <select
            value={selectedStatusFilter}
            onChange={e => setSelectedStatusFilter(e.target.value as any)}
            className="py-2 px-3 bg-white border border-[#D8C7B5] rounded-xl text-xs text-[#2B180D] focus:outline-none focus:border-[#8A5832]"
          >
            <option value="all">كافة الحالات</option>
            <option value="pending">قيد تصحيح المقالي</option>
            <option value="passed">ناجح فقط (&gt;= 60)</option>
            <option value="failed">راسب فقط (&lt; 60)</option>
          </select>
        </div>
      </div>

      {/* Bulk Selection Action Bar */}
      {canManageResults && selectedAttemptIds.length > 0 && (
        <div className="no-print flex flex-wrap items-center justify-between gap-3 p-3.5 rounded-2xl bg-[#FDF0EE] border border-[#E6BCB5] text-xs">
          <div className="flex items-center gap-2.5 font-bold text-[#7A2E22]">
            <CheckSquare className="w-4 h-4 text-[#A24838]" />
            <span className="tabular-nums">
              تم تحديد {selectedAttemptIds.length} محاولة من سجل النتائج
            </span>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setSelectedAttemptIds([])}
              className="px-3 py-1.5 rounded-xl bg-white hover:bg-[#FAF7F2] border border-[#D8C7B5] text-[#4B3425] font-bold cursor-pointer"
            >
              إلغاء التحديد
            </button>
            <button
              type="button"
              onClick={handleRequestBulkDelete}
              className="px-4 py-1.5 rounded-xl bg-[#A24838] hover:bg-[#89392B] text-white font-bold flex items-center gap-1.5 cursor-pointer shadow-xs"
            >
              <Trash2 className="w-3.5 h-3.5" />
              <span>حذف المحاولات المحددة ({selectedAttemptIds.length})</span>
            </button>
          </div>
        </div>
      )}

      {/* Submissions & Grades Table with Edit, Delete & Attempt Review Capabilities */}
      <div className="bg-white border border-[#DDD0C0] rounded-2xl overflow-hidden shadow-xs">
        <div className="overflow-x-auto">
          <table className="w-full text-right border-collapse">
            <thead>
              <tr className="border-b border-[#E6DACD] bg-[#FAF7F2] text-[11px] font-bold text-[#6D5545]">
                {canManageResults && (
                  <th className="py-3 px-3 w-10 text-center no-print">
                    <input
                      type="checkbox"
                      checked={allVisibleAttemptsSelected}
                      onChange={handleToggleSelectAllAttempts}
                      disabled={visibleAttemptIds.length === 0}
                      title="تحديد أو إلغاء تحديد كافة المحاولات المعروضة"
                      className="w-4 h-4 accent-[#8A5832] rounded cursor-pointer align-middle"
                    />
                  </th>
                )}
                <th className="py-3 px-4">اسم المتدرب والهوية</th>
                <th className="py-3 px-4">المقرر / الاختبار</th>
                <th className="py-3 px-3 text-center">الاختبار (من 60)</th>
                <th className="py-3 px-3 text-center">أعمال السنة (من 40)</th>
                <th className="py-3 px-3 text-center">المجموع (من 100)</th>
                <th className="py-3 px-3 text-center">التقدير العام</th>
                <th className="py-3 px-3 text-center">الحالة</th>
                <th className="py-3 px-4 text-center no-print">إجراءات</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#EFE6DC] text-xs">
              {filteredSubmissions.length === 0 ? (
                <tr>
                  <td colSpan={canManageResults ? 9 : 8} className="py-12 text-center text-[#8A7363]">
                    <Award className="w-8 h-8 mx-auto mb-2 text-[#C4B19F]" />
                    <p className="font-semibold text-[#2B180D]">لا توجد نتائج مسجلة تطابق معايير التصفية</p>
                  </td>
                </tr>
              ) : (
                filteredSubmissions.map(sub => {
                  const subExam = exams.find(e => e.id === sub.examId);
                  const rawMax =
                    subExam && subExam.questions.length > 0
                      ? subExam.questions.reduce((acc, q) => acc + (Number(q.score) || 0), 0) ||
                        subExam.totalScore ||
                        sub.totalScore ||
                        60
                      : subExam?.totalScore || sub.totalScore || 60;
                  const examPart =
                    sub.examScore !== undefined
                      ? sub.examScore
                      : rawMax > 0
                      ? Math.round((sub.score / rawMax) * 60)
                      : 0;
                  const cwPart = sub.courseworkScore !== undefined ? sub.courseworkScore : 35;
                  const totalPart = Math.min(100, examPart + cwPart);
                  const gradeBadge = getGradeTitle(totalPart);
                  const hasEssayQuestions =
                    Boolean(sub.pendingManualGrading) ||
                    Boolean(subExam?.questions.some(q => q.type === 'essay'));
                  const isRowSelected = selectedAttemptIds.includes(sub.id);

                  return (
                    <tr
                      key={sub.id}
                      className={`transition-colors ${
                        isRowSelected ? 'bg-[#FAF0E4]/55' : 'hover:bg-[#FAF7F2]/60'
                      }`}
                    >
                      {canManageResults && (
                        <td className="py-3 px-3 text-center no-print">
                          <input
                            type="checkbox"
                            checked={isRowSelected}
                            onChange={() => handleToggleAttemptSelection(sub.id)}
                            aria-label={`تحديد محاولة ${sub.traineeName}`}
                            className="w-4 h-4 accent-[#8A5832] rounded cursor-pointer align-middle"
                          />
                        </td>
                      )}

                      <td className="py-3 px-4">
                        <div className="font-bold text-[#2B180D]">{sub.traineeName}</div>
                        <div className="text-[11px] text-[#7A6354] font-mono">
                          {sub.traineeNationalId || '10XXXXXXXX'}
                        </div>
                      </td>

                      <td className="py-3 px-4">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="font-semibold text-[#3E2718]">{sub.examTitle}</span>
                          {sub.attemptNumber && (
                            <span className="text-[10px] font-bold text-[#8A5832] tabular-nums">
                              · محاولة #{sub.attemptNumber}
                            </span>
                          )}
                          {sub.traineeExamRole && (
                            <span className="text-[10px] font-semibold text-[#6D5545]">
                              · {sub.traineeExamRole}
                            </span>
                          )}
                        </div>
                        <div className="font-mono text-[#8A5832] text-[11px] font-bold mt-0.5">
                          {sub.courseCode}
                        </div>
                      </td>

                      <td className="py-3 px-3 text-center tabular-nums font-bold text-[#2B180D]">
                        <span className="px-2 py-0.5 rounded bg-[#FAF7F2] border border-[#E0D5C7]">
                          {examPart} <span className="text-[10px] text-[#8A7363]">/ 60</span>
                        </span>
                        <div className="text-[10px] text-[#7A6354] font-normal mt-0.5">
                          خام: {sub.score} / {rawMax}
                        </div>
                      </td>

                      <td className="py-3 px-3 text-center tabular-nums font-bold text-[#3A5A40]">
                        <span className="px-2 py-0.5 rounded bg-[#EBF3EC] border border-[#C5DEC9]">
                          {cwPart} <span className="text-[10px] text-[#588157]">/ 40</span>
                        </span>
                      </td>

                      <td className="py-3 px-3 text-center tabular-nums font-black text-[#8A5832] text-sm">
                        {totalPart} <span className="text-[10px] text-[#8A7363]">/ 100</span>
                      </td>

                      <td className="py-3 px-3 text-center">
                        {sub.pendingManualGrading ? (
                          <span className="text-[10px] font-bold px-2 py-0.5 rounded-md border bg-amber-50 text-amber-800 border-amber-200">
                            بانتظار التصحيح
                          </span>
                        ) : (
                          <span className={`text-[10px] font-bold px-2 py-0.5 rounded-md border ${gradeBadge.color}`}>
                            {gradeBadge.title}
                          </span>
                        )}
                      </td>

                      <td className="py-3 px-3 text-center">
                        {sub.pendingManualGrading ? (
                          <span className="text-[10px] font-bold px-2.5 py-0.5 rounded-full border bg-amber-50 text-amber-800 border-amber-300 inline-flex items-center gap-1">
                            <Clock className="w-3 h-3" />
                            <span>قيد تصحيح المقالي</span>
                          </span>
                        ) : (
                          <span
                            className={`text-[10px] font-bold px-2.5 py-0.5 rounded-full border ${
                              totalPart >= 60
                                ? 'bg-[#EBF3EC] text-[#3A5A40] border-[#C5DEC9]'
                                : 'bg-[#FDF0EE] text-[#A24838] border-[#F2C4BE]'
                            }`}
                          >
                            {totalPart >= 60 ? 'ناجح' : 'راسب'}
                          </span>
                        )}
                      </td>

                      <td className="py-3 px-4 text-center no-print">
                        <div className="flex flex-wrap items-center justify-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => handleOpenAttemptResponses(sub)}
                            className="px-2.5 py-1 rounded-lg bg-[#3E2718] hover:bg-[#2B1B10] text-[#FAF7F2] font-bold text-[11px] flex items-center gap-1 transition-colors cursor-pointer"
                            title="استعراض إجابات المتدرب في هذه المحاولة وطباعتها"
                          >
                            <Eye className="w-3 h-3 text-[#E2B77D]" />
                            <span>استعراض وطباعة</span>
                          </button>

                          <button
                            type="button"
                            onClick={() => handleOpenEditGrade(sub)}
                            className={`px-2.5 py-1 rounded-lg border font-bold text-[11px] flex items-center gap-1 transition-colors cursor-pointer ${
                              sub.pendingManualGrading
                                ? 'bg-amber-100 hover:bg-amber-200 text-amber-900 border-amber-300'
                                : 'bg-[#FAF0E4] hover:bg-[#F2E0CE] text-[#8A5832] border-[#E0CEBA]'
                            }`}
                            title="تعديل درجات الاختبار وأعمال السنة وتصحيح الأسئلة المقالية"
                          >
                            <Edit3 className="w-3 h-3" />
                            <span>
                              {sub.pendingManualGrading
                                ? 'تصحيح المقالي'
                                : hasEssayQuestions
                                ? 'تصحيح ومراجعة'
                                : 'تعديل الدرجات'}
                            </span>
                          </button>

                          {canManageResults && (
                            <button
                              type="button"
                              onClick={() => setPendingDeleteAttempts([sub])}
                              className="p-1.5 rounded-lg bg-[#FDF0EE] hover:bg-[#FADBD6] text-[#A24838] border border-[#F2C4BE] transition-colors cursor-pointer"
                              title="حذف هذه المحاولة"
                              aria-label={`حذف محاولة ${sub.traineeName}`}
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          )}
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

      {/* Trainee Feedback Survey Results (نتيجة استطلاع آراء المتدربين) */}
      <SurveyResultsSection departmentId={departmentId} />

      {/* Edit Grade & Manual Essay Grading Modal */}
      {editingSubmission && (
        <div className="fixed inset-0 z-50 bg-[#2B180D]/75 backdrop-blur-sm flex items-center justify-center p-4">
          <div
            className={`bg-[#FAF7F2] border border-[#DDD0C0] rounded-3xl w-full p-6 shadow-2xl space-y-4 text-xs ${
              editingEssayQuestions.length > 0 ? 'max-w-2xl max-h-[90vh] overflow-y-auto' : 'max-w-md'
            }`}
          >
            <div className="flex items-center justify-between pb-3 border-b border-[#E6DACD]">
              <div className="flex items-center gap-2">
                <div className="p-2 rounded-xl bg-[#FAF0E4] text-[#8A5832]">
                  <Edit3 className="w-4 h-4" />
                </div>
                <div>
                  <h4 className="font-bold text-sm text-[#2B180D]">
                    {editingEssayQuestions.length > 0
                      ? 'تصحيح الأسئلة المقالية ورصد الدرجات'
                      : 'تعديل درجات المتدرب'}
                  </h4>
                  <p className="text-[11px] text-[#7A6354]">
                    {editingSubmission.traineeName} • {editingSubmission.courseCode}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setEditingSubmission(null)}
                className="text-[#8A7363] hover:text-[#2B180D] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {editSaveNotification && (
              <div className="p-2.5 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                <span>{editSaveNotification}</span>
              </div>
            )}

            <form onSubmit={handleSaveGrade} className="space-y-4">
              {/* Manual Essay Grading Section */}
              {editingEssayQuestions.length > 0 && (
                <div className="p-4 rounded-2xl bg-white border border-[#D8C7B5] space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-[#EFE6DC]">
                    <div className="flex items-center gap-2 font-bold text-[#2B180D] text-xs">
                      <FileText className="w-4 h-4 text-[#8A5832]" />
                      <span>تصحيح الأسئلة المقالية ({editingEssayQuestions.length} فقرات)</span>
                    </div>
                    <div className="text-[11px] text-[#7A6354]">
                      الدرجات الموضوعية التلقائية:{' '}
                      <strong className="text-[#3A5A40]">
                        {getObjectiveEarnedScore(editingSubmission, editingExam)}
                      </strong>{' '}
                      • إجمالي درجة الاختبار الخام:{' '}
                      <strong className="text-[#8A5832]">
                        {getObjectiveEarnedScore(editingSubmission, editingExam) +
                          editingEssayQuestions.reduce(
                            (sum, q) => sum + (Number(essayGradesDraft[q.id]) || 0),
                            0
                          )}{' '}
                        / {getExamMaxRawScore(editingSubmission, editingExam)}
                      </strong>
                    </div>
                  </div>

                  <div className="space-y-3 max-h-80 overflow-y-auto pl-1">
                    {editingEssayQuestions.map((q, idx) => {
                      const traineeAns = editingSubmission.answers?.[q.id];
                      const currentAward = essayGradesDraft[q.id] ?? 0;

                      return (
                        <div
                          key={q.id}
                          className="p-3.5 rounded-xl bg-[#FAF7F2] border border-[#E6DACD] space-y-2.5"
                        >
                          <div className="flex items-start justify-between gap-3">
                            <div className="font-bold text-[#2B180D] leading-relaxed">
                              <span className="text-[#8A5832] ml-1">سؤال مقالي {idx + 1}:</span>
                              <MathText text={q.text} />
                            </div>
                            <div className="flex items-center gap-1.5 shrink-0">
                              <span
                                className={`px-2 py-0.5 rounded border text-[10px] font-bold inline-flex items-center gap-1 ${
                                  q.essayGradingMode === 'auto'
                                    ? 'bg-[#EBF3EC] text-[#2C4A32] border-[#C5DEC9]'
                                    : 'bg-[#EBF0F7] text-[#1E3A5F] border-[#C6D5E8]'
                                }`}
                              >
                                {q.essayGradingMode === 'auto' && <Cpu className="w-3 h-3" />}
                                <span>
                                  {q.essayGradingMode === 'auto'
                                    ? 'تصحيح ذاتي آلي (قابل للتعديل)'
                                    : 'تصحيح يدوي'}
                                </span>
                              </span>
                              <span className="px-2 py-0.5 rounded bg-[#FAF0E4] text-[#8A5832] border border-[#E0CEBA] text-[10px] font-bold">
                                من {q.score} درجة
                              </span>
                            </div>
                          </div>

                          <div className="p-2.5 rounded-lg bg-white border border-[#E0D5C7]">
                            <div className="text-[10px] font-bold text-[#7A6354] mb-1">
                              إجابة المتدرب:
                            </div>
                            {traineeAns !== undefined && String(traineeAns).trim() !== '' ? (
                              <div className="text-xs text-[#2B180D] leading-relaxed whitespace-pre-wrap">
                                <MathText text={String(traineeAns)} />
                              </div>
                            ) : (
                              <div className="text-xs text-[#A24838] italic">
                                لم يقم المتدرب بكتابة إجابة لهذا السؤال.
                              </div>
                            )}
                          </div>

                          {(q.correctAnswer || q.modelAnswerImage) && (
                            <div className="p-2.5 rounded-lg bg-[#EBF3EC]/60 border border-[#C5DEC9]">
                              <div className="text-[10px] font-bold text-[#3A5A40] mb-1">
                                الإجابة النموذجية الاسترشادية:
                              </div>
                              {q.correctAnswer && (
                                <div className="text-xs text-[#2B180D] leading-relaxed">
                                  <MathText text={String(q.correctAnswer)} />
                                </div>
                              )}
                              {q.modelAnswerImage && (
                                <img
                                  src={q.modelAnswerImage}
                                  alt="صورة الإجابة النموذجية"
                                  className="mt-2 max-h-32 rounded-lg border border-[#C5DEC9] object-contain bg-white p-1"
                                />
                              )}
                            </div>
                          )}

                          <div className="flex items-center justify-between gap-3 pt-1">
                            <label className="text-[11px] font-bold text-[#4B3425]">
                              الدرجة المستحقة لهذا السؤال (0 - {q.score}):
                            </label>
                            <div className="flex items-center gap-1.5">
                              <input
                                type="number"
                                min={0}
                                max={q.score}
                                step="0.5"
                                value={currentAward}
                                onChange={e =>
                                  handleEssayGradeChange(q.id, q.score, Number(e.target.value))
                                }
                                className="w-24 px-2.5 py-1.5 bg-white border border-[#D8C7B5] rounded-lg text-center font-bold text-[#2B180D] focus:outline-none focus:border-[#8A5832]"
                              />
                              <span className="text-[11px] text-[#7A6354] font-bold">
                                / {q.score}
                              </span>
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* Exam score (out of 60) */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <div className="flex items-center justify-between mb-1">
                    <label className="font-bold text-[#4B3425]">درجة الاختبار النهائي (من 60) *</label>
                    <span className="text-[10px] text-[#8A5832] font-semibold">الحد الأقصى 60</span>
                  </div>
                  <input
                    type="number"
                    min="0"
                    max="60"
                    required
                    value={editExamScore}
                    onChange={e => setEditExamScore(Math.min(60, Math.max(0, Number(e.target.value))))}
                    className="w-full px-3 py-2 bg-white border border-[#D8C7B5] rounded-xl text-sm font-bold text-[#2B180D] focus:outline-none focus:border-[#8A5832]"
                  />
                </div>

                {/* Coursework score (out of 40) */}
                <div>
                  <div className="flex items-center justify-between mb-1">
                    <label className="font-bold text-[#4B3425]">أعمال السنة والأنشطة (من 40) *</label>
                    <span className="text-[10px] text-[#3A5A40] font-semibold">الحد الأقصى 40</span>
                  </div>
                  <input
                    type="number"
                    min="0"
                    max="40"
                    required
                    value={editCourseworkScore}
                    onChange={e => setEditCourseworkScore(Math.min(40, Math.max(0, Number(e.target.value))))}
                    className="w-full px-3 py-2 bg-white border border-[#D8C7B5] rounded-xl text-sm font-bold text-[#3A5A40] focus:outline-none focus:border-[#3A5A40]"
                  />
                </div>
              </div>

              {/* Trainer Feedback */}
              <div>
                <label className="block font-bold text-[#4B3425] mb-1">
                  ملاحظات المدرب للمتدرب (اختياري)
                </label>
                <textarea
                  rows={2}
                  value={editTrainerFeedback}
                  onChange={e => setEditTrainerFeedback(e.target.value)}
                  placeholder="أضف تعليقاً أو توجيهاً للمتدرب حول إجاباته المقالية وأدائه..."
                  className="w-full px-3 py-2 bg-white border border-[#D8C7B5] rounded-xl text-xs text-[#2B180D] focus:outline-none focus:border-[#8A5832]"
                />
              </div>

              {/* Live Calculated Total & Status */}
              <div className="p-3.5 rounded-2xl bg-[#EDE3D6] border border-[#D8C7B5] flex items-center justify-between">
                <div>
                  <div className="text-[10px] text-[#6D5545] font-semibold">المجموع النهائي المحسوب</div>
                  <div className="text-xl font-black text-[#8A5832]">
                    {Math.min(100, editExamScore + editCourseworkScore)} / 100
                  </div>
                </div>
                <div className="text-left">
                  <div className="text-[10px] text-[#6D5545] font-semibold">التقدير والحالة</div>
                  <div className="text-xs font-bold text-[#2B180D] mt-0.5">
                    {getGradeTitle(editExamScore + editCourseworkScore).title} •{' '}
                    <span className={editExamScore + editCourseworkScore >= 60 ? 'text-[#3A5A40]' : 'text-red-700'}>
                      {editExamScore + editCourseworkScore >= 60 ? 'ناجح' : 'راسب'}
                    </span>
                  </div>
                </div>
              </div>

              <div className="flex items-center gap-2 pt-2">
                <button
                  type="submit"
                  className="flex-1 py-2.5 rounded-xl bg-[#3E2718] hover:bg-[#2B180D] text-[#FAF7F2] font-bold text-xs flex items-center justify-center gap-1.5 cursor-pointer shadow-sm transition-all"
                >
                  <Save className="w-4 h-4 text-[#E2B77D]" />
                  <span>
                    {editingEssayQuestions.length > 0
                      ? 'اعتماد التصحيح وحفظ الدرجة النهائية'
                      : 'تأكيد وحفظ الدرجة'}
                  </span>
                </button>
                <button
                  type="button"
                  onClick={() => setEditingSubmission(null)}
                  className="px-4 py-2.5 rounded-xl bg-[#E2D5C7] text-[#4A3222] font-bold text-xs cursor-pointer"
                >
                  إلغاء
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
      {/* ================= PRINTABLE COURSE REPORT MODAL (Date Range & Checkboxes) ================= */}
      {isReportModalOpen && (
        <div
          className="fixed inset-0 z-50 bg-[#2B180D]/80 backdrop-blur-sm flex items-center justify-center p-3 sm:p-5 overflow-y-auto"
          dir="rtl"
        >
          <div className="bg-[#FAF7F2] border border-[#DDD0C0] rounded-3xl max-w-5xl w-full p-5 sm:p-6 shadow-2xl my-4 max-h-[94vh] flex flex-col justify-between overflow-hidden">
            {/* Modal Header */}
            <div className="no-print flex items-center justify-between pb-3 border-b border-[#E6DACD] shrink-0">
              <div className="flex items-center gap-2.5">
                <div className="p-2 rounded-xl bg-[#3E2718] text-[#E2B77D]">
                  <Printer className="w-4 h-4" />
                </div>
                <div>
                  <h4 className="font-black text-sm text-[#2B180D]">
                    إعداد وطباعة تقرير درجات المادة والمتدربين
                  </h4>
                  <p className="text-[11px] text-[#7A6354]">
                    حدد المادة التدريبية والنطاق الزمني واختر المتدربين المطلوب إظهارهم في الكشف المطبوع
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setIsReportModalOpen(false)}
                className="p-1.5 rounded-xl text-[#8A7363] hover:text-[#2B180D] hover:bg-[#EFE4D6] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto py-4 space-y-4 pr-1 text-xs">
              {/* Filter Controls: Course + Date Range */}
              <div className="no-print p-4 rounded-2xl bg-white border border-[#DDD0C0] space-y-3">
                <div className="grid grid-cols-1 md:grid-cols-4 gap-3 items-end">
                  <div className="md:col-span-2">
                    <label className="block font-bold text-[#4B3425] mb-1">
                      المادة / المقرر التدريبي *
                    </label>
                    <select
                      value={reportCourseCode}
                      onChange={e =>
                        handleReportFilterChange(e.target.value, reportDateFrom, reportDateTo)
                      }
                      className="w-full px-3 py-2 bg-[#FAF7F2] border border-[#D8C7B5] rounded-xl text-xs font-bold text-[#2B180D] focus:outline-none focus:border-[#8A5832]"
                    >
                      <option value="">كافة مقررات القسم ({deptSubmissions.length})</option>
                      {deptCourses.map(c => (
                        <option key={c.code} value={c.code}>
                          {c.code} - {c.nameAr} ({formatLevelLabel(c.level)})
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="block font-bold text-[#4B3425] mb-1 flex items-center gap-1">
                      <Calendar className="w-3.5 h-3.5 text-[#8A5832]" />
                      <span>من تاريخ</span>
                    </label>
                    <input
                      type="date"
                      value={reportDateFrom}
                      onChange={e =>
                        handleReportFilterChange(reportCourseCode, e.target.value, reportDateTo)
                      }
                      className="w-full px-3 py-2 bg-[#FAF7F2] border border-[#D8C7B5] rounded-xl text-xs text-[#2B180D] focus:outline-none focus:border-[#8A5832]"
                    />
                  </div>

                  <div>
                    <label className="block font-bold text-[#4B3425] mb-1 flex items-center gap-1">
                      <Calendar className="w-3.5 h-3.5 text-[#8A5832]" />
                      <span>إلى تاريخ</span>
                    </label>
                    <input
                      type="date"
                      value={reportDateTo}
                      onChange={e =>
                        handleReportFilterChange(reportCourseCode, reportDateFrom, e.target.value)
                      }
                      className="w-full px-3 py-2 bg-[#FAF7F2] border border-[#D8C7B5] rounded-xl text-xs text-[#2B180D] focus:outline-none focus:border-[#8A5832]"
                    />
                  </div>
                </div>

                {(reportDateFrom || reportDateTo) && (
                  <div className="flex justify-end">
                    <button
                      type="button"
                      onClick={() => handleReportFilterChange(reportCourseCode, '', '')}
                      className="text-[11px] font-bold text-[#8A5832] hover:underline cursor-pointer"
                    >
                      إعادة تعيين النطاق الزمني (عرض كافة التواريخ)
                    </button>
                  </div>
                )}
              </div>

              {/* Trainee Checkboxes Panel */}
              <div className="no-print p-4 rounded-2xl bg-white border border-[#DDD0C0] space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-[#EFE6DC]">
                  <div className="font-bold text-[#2B180D] flex items-center gap-2">
                    <Users className="w-4 h-4 text-[#8A5832]" />
                    <span>
                      تحديد المتدربين المراد تضمينهم بالتقرير ({reportSelectedSubs.length} من{' '}
                      {reportMatchingSubs.length})
                    </span>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setSelectedReportSubIds(reportMatchingSubs.map(s => s.id))}
                      className="px-2.5 py-1 rounded-lg bg-[#EBF3EC] hover:bg-[#DCEBDD] text-[#2C4A32] border border-[#C5DEC9] text-[11px] font-bold cursor-pointer"
                    >
                      تحديد الكل
                    </button>
                    <button
                      type="button"
                      onClick={() => setSelectedReportSubIds([])}
                      className="px-2.5 py-1 rounded-lg bg-[#F4EDE4] hover:bg-[#EAE0D4] text-[#5C4535] border border-[#DDD0C0] text-[11px] font-bold cursor-pointer"
                    >
                      إلغاء الكل
                    </button>
                  </div>
                </div>

                {reportMatchingSubs.length === 0 ? (
                  <div className="py-6 text-center text-[#8A7363]">
                    لا توجد استجابات مسجلة تطابق المادة والنطاق الزمني المحددين.
                  </div>
                ) : (
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2 max-h-48 overflow-y-auto pr-1">
                    {reportMatchingSubs.map(sub => {
                      const isChecked = selectedReportSubIds.includes(sub.id);
                      const ex =
                        sub.examScore !== undefined
                          ? sub.examScore
                          : Math.round((sub.score / (sub.totalScore || 60)) * 60);
                      const cw = sub.courseworkScore !== undefined ? sub.courseworkScore : 35;
                      const tot = Math.min(100, ex + cw);

                      return (
                        <label
                          key={sub.id}
                          className={`p-2.5 rounded-xl border flex items-center justify-between gap-2 cursor-pointer transition-all ${
                            isChecked
                              ? 'bg-[#EBF3EC]/65 border-[#588157] text-[#2B180D]'
                              : 'bg-[#FAF7F2] border-[#E0D5C7] text-[#6D5545] hover:border-[#8A5832]'
                          }`}
                        >
                          <div className="flex items-center gap-2 min-w-0">
                            <input
                              type="checkbox"
                              checked={isChecked}
                              onChange={() => handleToggleReportSub(sub.id)}
                              className="w-4 h-4 accent-[#3A5A40] rounded cursor-pointer shrink-0"
                            />
                            <div className="min-w-0">
                              <div className="font-bold text-xs truncate">{sub.traineeName}</div>
                              <div className="text-[10px] text-[#7A6354] font-mono">
                                {sub.traineeNationalId || '—'} · {(sub.submittedAt || '').slice(0, 10)}
                              </div>
                            </div>
                          </div>
                          <span className="text-[11px] font-black text-[#8A5832] tabular-nums shrink-0">
                            {sub.pendingManualGrading ? 'معلق' : `${tot}/100`}
                          </span>
                        </label>
                      );
                    })}
                  </div>
                )}
              </div>

              {/* ================= FORMATTED PRINTABLE COURSE SHEET ================= */}
              <div
                id="course-printable-report"
                ref={courseReportSheetRef}
                className="print-course-report-sheet p-6 rounded-2xl bg-white border border-[#D8C7B5] space-y-5 text-[#2C1D11] shadow-xs"
              >
                {/* Official Report Header */}
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b-2 border-[#3E2718]">
                  <div>
                    <div className="text-sm font-black text-[#0F2A4A]">
                      معهد أجا العالي للتدريب • نظام الاختبارات الرقمية الذكية
                    </div>
                    <h3 className="text-lg font-black text-[#2B180D] mt-1">
                      تقرير درجات المتدربين على المادة التدريبية
                    </h3>
                    <div className="flex flex-wrap items-center gap-3 text-[11px] text-[#5C4535] mt-1">
                      <span>
                        القسم: <strong className="text-[#2B180D]">{dept?.name}</strong>
                      </span>
                      <span>•</span>
                      <span>
                        المادة:{' '}
                        <strong className="text-[#8A5832]">
                          {activeReportCourse
                            ? `${activeReportCourse.nameAr} (${activeReportCourse.code})`
                            : 'كافة مقررات القسم'}
                        </strong>
                      </span>
                      {activeReportCourse && (
                        <>
                          <span>•</span>
                          <span>
                            المستوى:{' '}
                            <strong className="text-[#2B180D]">
                              {formatLevelLabel(activeReportCourse.level)}
                            </strong>
                          </span>
                        </>
                      )}
                    </div>
                  </div>

                  <div className="text-[11px] text-[#5C4535] sm:text-left space-y-0.5 shrink-0">
                    <div>
                      الفترة:{' '}
                      <strong className="text-[#2B180D] font-mono">
                        {reportDateFrom || reportDateTo
                          ? `${reportDateFrom || 'البداية'} ← ${reportDateTo || 'اليوم'}`
                          : 'كافة التواريخ'}
                      </strong>
                    </div>
                    <div>
                      تاريخ الطباعة:{' '}
                      <strong className="text-[#2B180D] font-mono">
                        {new Date().toISOString().slice(0, 10)}
                      </strong>
                    </div>
                  </div>
                </div>

                {/* Report Summary Bar */}
                {(() => {
                  const graded = reportSelectedSubs.filter(s => !s.pendingManualGrading);
                  const repAvg =
                    graded.length > 0
                      ? Math.round(
                          graded.reduce((acc, s) => {
                            const ex =
                              s.examScore !== undefined
                                ? s.examScore
                                : Math.round((s.score / (s.totalScore || 60)) * 60);
                            const cw = s.courseworkScore !== undefined ? s.courseworkScore : 35;
                            return acc + Math.min(100, ex + cw);
                          }, 0) / graded.length
                        )
                      : 0;
                  const repPassRate =
                    graded.length > 0
                      ? Math.round(
                          (graded.filter(s => {
                            const ex =
                              s.examScore !== undefined
                                ? s.examScore
                                : Math.round((s.score / (s.totalScore || 60)) * 60);
                            const cw = s.courseworkScore !== undefined ? s.courseworkScore : 35;
                            return ex + cw >= 60;
                          }).length /
                            graded.length) *
                            100
                        )
                      : 0;

                  return (
                    <div className="grid grid-cols-3 gap-3 text-center">
                      <div className="p-2.5 rounded-xl bg-[#FAF7F2] border border-[#E0D5C7]">
                        <div className="text-[10px] text-[#7A6354] font-bold">عدد المتدربين بالتقرير</div>
                        <div className="text-lg font-black text-[#2B180D] tabular-nums">
                          {reportSelectedSubs.length}
                        </div>
                      </div>
                      <div className="p-2.5 rounded-xl bg-[#FAF7F2] border border-[#E0D5C7]">
                        <div className="text-[10px] text-[#7A6354] font-bold">المتوسط العام للدرجات</div>
                        <div className="text-lg font-black text-[#8A5832] tabular-nums">
                          {graded.length > 0 ? `${repAvg} / 100` : '—'}
                        </div>
                      </div>
                      <div className="p-2.5 rounded-xl bg-[#FAF7F2] border border-[#E0D5C7]">
                        <div className="text-[10px] text-[#7A6354] font-bold">نسبة النجاح</div>
                        <div className="text-lg font-black text-[#3A5A40] tabular-nums">
                          {graded.length > 0 ? `${repPassRate}%` : '—'}
                        </div>
                      </div>
                    </div>
                  );
                })()}

                {/* Recharts Course Report Visualization */}
                {reportSelectedSubs.length > 0 && (() => {
                  const chartData = reportSelectedSubs.slice(0, 18).map(sub => {
                    const ex =
                      sub.examScore !== undefined
                        ? sub.examScore
                        : Math.round((sub.score / (sub.totalScore || 60)) * 60);
                    const cw = sub.courseworkScore !== undefined ? sub.courseworkScore : 35;
                    return {
                      name: sub.traineeName.split(' ').slice(0, 2).join(' '),
                      examScore: sub.pendingManualGrading ? 0 : ex,
                      courseworkScore: cw
                    };
                  });
                  return (
                    <div className="p-3.5 rounded-xl bg-[#FAF7F2] border border-[#E0D5C7] space-y-2">
                      <div className="text-[11px] font-black text-[#2B180D]">
                        التحليل البياني لدرجات المتدربين (الاختبار 60 + أعمال السنة 40)
                      </div>
                      <div style={{ width: '100%', height: 200 }} dir="ltr">
                        <ResponsiveContainer width="100%" height="100%" minWidth={0}>
                          <BarChart
                            data={chartData}
                            margin={{ top: 8, right: 12, left: 0, bottom: 8 }}
                          >
                            <CartesianGrid strokeDasharray="3 3" stroke="#EFE6DC" />
                            <XAxis
                              dataKey="name"
                              tick={{ fill: '#4B3425', fontSize: 10, fontWeight: 700 }}
                            />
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
                            <Legend wrapperStyle={{ fontSize: 10, fontWeight: 700, direction: 'rtl' }} />
                            <Bar
                              dataKey="examScore"
                              name="درجة الاختبار (/60)"
                              stackId="tot"
                              fill="#3E2718"
                              maxBarSize={28}
                              isAnimationActive={false}
                            />
                            <Bar
                              dataKey="courseworkScore"
                              name="أعمال السنة (/40)"
                              stackId="tot"
                              fill="#C89D66"
                              radius={[5, 5, 0, 0]}
                              maxBarSize={28}
                              isAnimationActive={false}
                            />
                          </BarChart>
                        </ResponsiveContainer>
                      </div>
                    </div>
                  );
                })()}

                {/* Printable Table */}
                <div className="overflow-x-auto border border-[#D8C7B5] rounded-xl">
                  <table className="w-full text-right border-collapse text-xs">
                    <thead>
                      <tr className="bg-[#FAF7F2] border-b border-[#D8C7B5] text-[11px] font-bold text-[#4B3425]">
                        <th className="py-2.5 px-3 text-center">م</th>
                        <th className="py-2.5 px-3">اسم المتدرب</th>
                        <th className="py-2.5 px-3">رقم الهوية</th>
                        <th className="py-2.5 px-3">تاريخ الاختبار</th>
                        <th className="py-2.5 px-3 text-center">الاختبار (60)</th>
                        <th className="py-2.5 px-3 text-center">أعمال السنة (40)</th>
                        <th className="py-2.5 px-3 text-center">المجموع (100)</th>
                        <th className="py-2.5 px-3 text-center">التقدير</th>
                        <th className="py-2.5 px-3 text-center">الحالة</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#E6DACD]">
                      {reportSelectedSubs.length === 0 ? (
                        <tr>
                          <td colSpan={9} className="py-8 text-center text-[#8A7363]">
                            يرجى تحديد متدرب واحد على الأقل من القائمة أعلاه لإظهار درجاته في التقرير.
                          </td>
                        </tr>
                      ) : (
                        reportSelectedSubs.map((sub, rIdx) => {
                          const ex =
                            sub.examScore !== undefined
                              ? sub.examScore
                              : Math.round((sub.score / (sub.totalScore || 60)) * 60);
                          const cw = sub.courseworkScore !== undefined ? sub.courseworkScore : 35;
                          const tot = Math.min(100, ex + cw);
                          const gr = getGradeTitle(tot);

                          return (
                            <tr key={sub.id}>
                              <td className="py-2 px-3 text-center font-mono text-[#7A6354] tabular-nums">
                                {rIdx + 1}
                              </td>
                              <td className="py-2 px-3 font-bold text-[#2B180D]">
                                {sub.traineeName}
                              </td>
                              <td className="py-2 px-3 font-mono text-[11px] text-[#5C4535]">
                                {sub.traineeNationalId || '—'}
                              </td>
                              <td className="py-2 px-3 font-mono text-[11px] text-[#5C4535] tabular-nums">
                                {(sub.submittedAt || '').slice(0, 10)}
                              </td>
                              <td className="py-2 px-3 text-center font-bold tabular-nums">
                                {sub.pendingManualGrading ? '—' : ex}
                              </td>
                              <td className="py-2 px-3 text-center font-bold tabular-nums">
                                {cw}
                              </td>
                              <td className="py-2 px-3 text-center font-black text-[#8A5832] tabular-nums">
                                {sub.pendingManualGrading ? '—' : tot}
                              </td>
                              <td className="py-2 px-3 text-center font-bold">
                                {sub.pendingManualGrading ? 'بانتظار التصحيح' : gr.title}
                              </td>
                              <td className="py-2 px-3 text-center font-bold">
                                {sub.pendingManualGrading
                                  ? 'قيد التقييم'
                                  : tot >= 60
                                  ? 'ناجح'
                                  : 'راسب'}
                              </td>
                            </tr>
                          );
                        })
                      )}
                    </tbody>
                  </table>
                </div>

                {/* Official Signature Footer */}
                <div className="pt-4 grid grid-cols-2 gap-6 text-[11px] font-bold text-[#5C4535]">
                  <div>
                    <div>مدرب المقرر التدريبي: _______________________</div>
                  </div>
                  <div className="text-left">
                    <div>اعتماد الإدارة وشؤون المتدربين: _______________________</div>
                  </div>
                </div>
              </div>
            </div>

            {/* Modal Footer Actions */}
            <div className="no-print pt-3 border-t border-[#E6DACD] flex items-center justify-between gap-3 shrink-0">
              <span className="text-[11px] text-[#7A6354]">
                سيتم طباعة الكشف الرسمي أعلاه فقط وتجاهل أزرار التحكم.
              </span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setIsReportModalOpen(false)}
                  className="px-4 py-2 rounded-xl bg-[#E2D5C7] text-[#4A3222] font-bold text-xs cursor-pointer"
                >
                  إغلاق
                </button>
                <button
                  type="button"
                  disabled={reportSelectedSubs.length === 0 || isExportingCoursePdf}
                  onClick={handleDownloadCourseReportPdf}
                  className="px-4 py-2.5 rounded-xl bg-white hover:bg-[#FAF0E4] disabled:opacity-45 border border-[#D8C7B5] text-[#3E2718] font-black text-xs flex items-center gap-2 cursor-pointer shadow-xs"
                >
                  <FileDown className="w-4 h-4 text-[#8A5832]" />
                  <span>{isExportingCoursePdf ? 'جاري التصدير...' : 'تحميل التقرير PDF'}</span>
                </button>
                <button
                  type="button"
                  disabled={reportSelectedSubs.length === 0}
                  onClick={handlePrintCourseReport}
                  className="px-5 py-2.5 rounded-xl bg-[#3E2718] hover:bg-[#2B1B10] disabled:opacity-45 text-[#FAF7F2] font-black text-xs flex items-center gap-2 cursor-pointer shadow-md"
                >
                  <Printer className="w-4 h-4 text-[#E2B77D]" />
                  <span>طباعة التقرير ({reportSelectedSubs.length} متدرب)</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ================= DELETE ATTEMPTS CONFIRMATION MODAL ================= */}
      {pendingDeleteAttempts.length > 0 && (
        <div
          className="fixed inset-0 z-50 bg-[#2B180D]/75 backdrop-blur-sm flex items-center justify-center p-4"
          dir="rtl"
        >
          <div className="bg-[#FAF7F2] border border-[#DDD0C0] rounded-3xl max-w-md w-full p-6 shadow-2xl space-y-4 text-xs">
            <div className="flex items-start gap-3 pb-3 border-b border-[#E6DACD]">
              <div className="p-2.5 rounded-xl bg-[#FDF0EE] border border-[#F2C4BE] text-[#A24838] shrink-0">
                <AlertTriangle className="w-5 h-5" />
              </div>
              <div>
                <h4 className="font-black text-sm text-[#2B180D]">
                  تأكيد حذف {pendingDeleteAttempts.length === 1 ? 'المحاولة المحددة' : `${pendingDeleteAttempts.length} محاولات محددة`}
                </h4>
                <p className="text-[11px] text-[#6B5344] mt-1 leading-relaxed">
                  سيتم حذف المحاولات والاستجابات المحددة نهائياً من كشوف النتائج وقاعدة البيانات. لا يمكن التراجع عن هذا الإجراء.
                </p>
              </div>
            </div>

            <div className="max-h-40 overflow-y-auto space-y-1.5 pr-1">
              {pendingDeleteAttempts.map(att => (
                <div
                  key={att.id}
                  className="p-2.5 rounded-xl bg-white border border-[#E0D5C7] flex items-center justify-between gap-2"
                >
                  <div className="min-w-0">
                    <div className="font-bold text-[#2B180D] truncate">{att.traineeName}</div>
                    <div className="text-[10px] text-[#7A6354] truncate">
                      {att.examTitle} · {att.courseCode}
                    </div>
                  </div>
                  <span className="text-[10px] font-bold text-[#8A5832] tabular-nums shrink-0">
                    محاولة #{att.attemptNumber || 1}
                  </span>
                </div>
              ))}
            </div>

            <div className="flex items-center gap-2 pt-2">
              <button
                type="button"
                onClick={handleConfirmDeleteAttempts}
                className="flex-1 py-2.5 rounded-xl bg-[#A24838] hover:bg-[#89392B] text-white font-bold text-xs flex items-center justify-center gap-1.5 cursor-pointer shadow-sm"
              >
                <Trash2 className="w-4 h-4" />
                <span>تأكيد الحذف النهائي ({pendingDeleteAttempts.length})</span>
              </button>
              <button
                type="button"
                onClick={() => setPendingDeleteAttempts([])}
                className="px-4 py-2.5 rounded-xl bg-[#E2D5C7] text-[#4A3222] font-bold text-xs cursor-pointer"
              >
                إلغاء
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ================= EXAM TOTAL SCORE MODIFICATION MODAL (WITH PROPORTIONAL RECALCULATION) ================= */}
      {isExamScoreModalOpen && (() => {
        const activeScoreExam = deptExams.find(e => e.id === scoreModalExamId) || deptExams[0];
        if (!activeScoreExam) return null;
        const currentRaw =
          activeScoreExam.questions.length > 0
            ? activeScoreExam.questions.reduce((sum, q) => sum + (Number(q.score) || 0), 0) ||
              activeScoreExam.totalScore ||
              60
            : activeScoreExam.totalScore || 60;
        const affectedAttemptsCount = deptSubmissions.filter(
          s => s.examId === activeScoreExam.id
        ).length;
        const ratioDisplay =
          currentRaw > 0 ? ((Number(scoreModalNewTotal) || currentRaw) / currentRaw).toFixed(2) : '1.00';

        return (
          <div
            className="fixed inset-0 z-50 bg-[#2B180D]/75 backdrop-blur-sm flex items-center justify-center p-4"
            dir="rtl"
          >
            <div className="bg-[#FAF7F2] border border-[#DDD0C0] rounded-3xl max-w-lg w-full p-6 shadow-2xl space-y-4 text-xs">
              <div className="flex items-center justify-between pb-3 border-b border-[#E6DACD]">
                <div className="flex items-center gap-2.5">
                  <div className="p-2 rounded-xl bg-[#FAF0E4] text-[#8A5832]">
                    <SlidersHorizontal className="w-4 h-4" />
                  </div>
                  <div>
                    <h4 className="font-black text-sm text-[#2B180D]">
                      تعديل درجة الاختبار وإعادة احتساب الاستجابات
                    </h4>
                    <p className="text-[11px] text-[#7A6354]">
                      تُحدّث درجات واستجابات المتدربين تلقائياً لتتناسب مع درجة الاختبار المعدلة
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setIsExamScoreModalOpen(false)}
                  className="text-[#8A7363] hover:text-[#2B180D] cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <form onSubmit={handleApplyExamScoreModification} className="space-y-4">
                <div>
                  <label className="block font-bold text-[#4B3425] mb-1">
                    اختر الاختبار المراد تعديل درجته *
                  </label>
                  <select
                    value={activeScoreExam.id}
                    onChange={e => handleSelectExamForScoreModal(e.target.value)}
                    className="w-full px-3 py-2 bg-white border border-[#D8C7B5] rounded-xl text-xs font-bold text-[#2B180D] focus:outline-none focus:border-[#8A5832]"
                  >
                    {deptExams.map(ex => {
                      const exTotal =
                        ex.questions.length > 0
                          ? ex.questions.reduce((sum, q) => sum + (Number(q.score) || 0), 0) ||
                            ex.totalScore
                          : ex.totalScore;
                      const exSubs = deptSubmissions.filter(s => s.examId === ex.id).length;
                      return (
                        <option key={ex.id} value={ex.id}>
                          {ex.title} ({ex.courseCode}) — الدرجة: {exTotal} ({exSubs} محاولة)
                        </option>
                      );
                    })}
                  </select>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block font-bold text-[#4B3425] mb-1">
                      الدرجة الكلية الجديدة للاختبار *
                    </label>
                    <input
                      type="number"
                      min={1}
                      max={500}
                      required
                      value={scoreModalNewTotal}
                      onChange={e => {
                        const val = Math.max(1, Number(e.target.value) || 1);
                        setScoreModalNewTotal(val);
                        setScoreModalPassingScore(Math.round(val * 0.6));
                      }}
                      className="w-full px-3 py-2 bg-white border border-[#D8C7B5] rounded-xl text-sm font-black text-[#8A5832] tabular-nums focus:outline-none focus:border-[#8A5832]"
                    />
                  </div>

                  <div>
                    <label className="block font-bold text-[#4B3425] mb-1">
                      درجة الاجتياز في الاختبار *
                    </label>
                    <input
                      type="number"
                      min={1}
                      max={Math.max(1, scoreModalNewTotal)}
                      required
                      value={scoreModalPassingScore}
                      onChange={e =>
                        setScoreModalPassingScore(
                          Math.min(scoreModalNewTotal, Math.max(1, Number(e.target.value) || 1))
                        )
                      }
                      className="w-full px-3 py-2 bg-white border border-[#D8C7B5] rounded-xl text-sm font-black text-[#3A5A40] tabular-nums focus:outline-none focus:border-[#3A5A40]"
                    />
                  </div>
                </div>

                <div className="p-3.5 rounded-2xl bg-white border border-[#D8C7B5] space-y-1.5">
                  <div className="flex items-center justify-between text-[11px]">
                    <span className="text-[#6B5344] font-semibold">نسبة التعديل التناسبي للأسئلة:</span>
                    <span className="font-black text-[#8A5832] tabular-nums" dir="ltr">
                      {currentRaw} → {scoreModalNewTotal} ({ratioDisplay}×)
                    </span>
                  </div>
                  <div className="flex items-center justify-between text-[11px]">
                    <span className="text-[#6B5344] font-semibold">المحاولات المتأثرة بإعادة الاحتساب:</span>
                    <span className="font-black text-[#2B180D] tabular-nums">
                      {affectedAttemptsCount} محاولة متدرب
                    </span>
                  </div>
                  <p className="text-[11px] text-[#7A6354] pt-1 border-t border-[#F0E6DC] leading-relaxed">
                    سيُعاد توزيع درجات جميع الأسئلة ({activeScoreExam.questions.length} سؤال) بالتناسب وتُحدّث الدرجة الخام والموزونة (/60) والمجموع (/100) وتقدير كل متدرب فوراً.
                  </p>
                </div>

                <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2 pt-1">
                  <button
                    type="submit"
                    className="flex-1 py-2.5 px-4 rounded-xl bg-[#3E2718] hover:bg-[#2B1B10] text-[#FAF7F2] font-bold text-xs flex items-center justify-center gap-1.5 cursor-pointer shadow-sm"
                  >
                    <RefreshCw className="w-4 h-4 text-[#E2B77D]" />
                    <span>اعتماد التعديل وتحديث الاستجابات</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setIsExamScoreModalOpen(false);
                      setExamScoreWizardTarget(activeScoreExam);
                    }}
                    className="px-4 py-2.5 rounded-xl bg-[#FAF0E4] hover:bg-[#F2E0CE] border border-[#E0CEBA] text-[#8A5832] font-bold text-xs cursor-pointer"
                  >
                    تعديل درجة كل سؤال
                  </button>

                  <button
                    type="button"
                    onClick={() => setIsExamScoreModalOpen(false)}
                    className="px-4 py-2.5 rounded-xl bg-[#E2D5C7] text-[#4A3222] font-bold text-xs cursor-pointer"
                  >
                    إلغاء
                  </button>
                </div>
              </form>
            </div>
          </div>
        );
      })()}

      {/* ================= SINGLE ATTEMPT RESPONSES VIEW & PRINT MODAL ================= */}
      {viewingAttemptSubmission && (
        <AttemptResponsesModal
          submission={viewingAttemptSubmission}
          exam={exams.find(e => e.id === viewingAttemptSubmission.examId)}
          course={courses.find(
            c =>
              c.departmentId === viewingAttemptSubmission.departmentId &&
              c.code === viewingAttemptSubmission.courseCode
          )}
          departmentName={dept?.name || ''}
          onClose={() => setViewingAttemptSubmission(null)}
        />
      )}

      {/* ================= EXAM WIZARD STEP 3 FOR GRANULAR QUESTION SCORE EDITING ================= */}
      {examScoreWizardTarget && (
        <ExamWizardModal
          departmentId={departmentId}
          isOpen={Boolean(examScoreWizardTarget)}
          onClose={() => setExamScoreWizardTarget(null)}
          editingExam={examScoreWizardTarget}
          initialStep={3}
          onExamSaved={savedExam => {
            const affectedCount = deptSubmissions.filter(s => s.examId === savedExam.id).length;
            setActionFeedback(
              affectedCount > 0
                ? `تم حفظ درجات أسئلة (${savedExam.title}) وإعادة احتساب ${affectedCount} محاولة متدرب تلقائياً.`
                : `تم حفظ تعديلات درجات اختبار (${savedExam.title}) بنجاح.`
            );
          }}
        />
      )}
    </div>
  );
};
