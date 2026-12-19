import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  Award,
  BarChart3,
  BookOpen,
  Building2,
  CheckCircle2,
  CheckSquare,
  ClipboardCheck,
  Clock,
  Cpu,
  Edit3,
  FileSpreadsheet,
  FileText,
  Filter,
  FolderOpen,
  GitBranch,
  Printer,
  Save,
  Search,
  ShieldCheck,
  Square,
  Users,
  X
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { DRIVE_PACK_FILES } from '../../data/evaluationDrivePackData';
import { EVALUATION_ATTACHMENTS } from '../../data/evaluationSeedData';
import { ACADEMIC_TERM } from '../../data/initialData';
import { DepartmentId, ExamSubmission } from '../../types';
import { formatLevelLabel } from '../../utils/levels';
import { MathText } from '../common/MathText';
import { SurveyResultsSection } from '../department/SurveyResultsSection';
import { EvaluationAcceptanceTab } from './evaluation/EvaluationAcceptanceTab';
import { EvaluationAttachmentsModal } from './evaluation/EvaluationAttachmentsModal';
import {
  EvaluationDashboardTab,
  EvaluationDashboardTargetTab
} from './evaluation/EvaluationDashboardTab';
import { EvaluationFormsTab, FormsSubView } from './evaluation/EvaluationFormsTab';
import { EvaluationMeetingsTab } from './evaluation/EvaluationMeetingsTab';
import { EvaluationWorkflowTab } from './evaluation/EvaluationWorkflowTab';

type EvaluationSubTab =
  | 'dashboard'
  | 'meetings'
  | 'acceptance'
  | 'workflow'
  | 'forms'
  | 'grading';

interface EvaluationOperationsTabProps {
  onOpenDepartment: (deptId: DepartmentId) => void;
}

export const EvaluationOperationsTab: React.FC<EvaluationOperationsTabProps> = ({
  onOpenDepartment
}) => {
  const {
    courses,
    exams,
    submissions,
    users,
    departments,
    evaluationMeetings,
    archivedMeetings,
    criteriaReviews,
    evaluationFormRecords,
    trainerPortfolios,
    stakeholderFeedbacks,
    graduateTracks,
    updateSubmissionGrade
  } = useApp();

  const [formsInitialSection, setFormsInitialSection] = useState<FormsSubView>(() => {
    try {
      const saved = localStorage.getItem('aja_eval_ops_subtab_v8');
      if (
        saved === 'trainer_portfolio' ||
        saved === 'stakeholder_feedback' ||
        saved === 'graduate_tracks'
      ) {
        return saved;
      }
    } catch {
      // ignore storage errors
    }
    return 'records';
  });

  const [activeSubTab, setActiveSubTab] = useState<EvaluationSubTab>(() => {
    try {
      const saved = localStorage.getItem('aja_eval_ops_subtab_v8');
      if (
        saved === 'dashboard' ||
        saved === 'meetings' ||
        saved === 'acceptance' ||
        saved === 'workflow' ||
        saved === 'forms' ||
        saved === 'grading'
      ) {
        return saved;
      }
      if (
        saved === 'trainer_portfolio' ||
        saved === 'stakeholder_feedback' ||
        saved === 'graduate_tracks'
      ) {
        return 'forms';
      }
    } catch {
      // ignore storage errors
    }
    return 'dashboard';
  });

  useEffect(() => {
    try {
      localStorage.setItem('aja_eval_ops_subtab_v8', activeSubTab);
    } catch {
      // ignore storage errors
    }
  }, [activeSubTab]);

  const handleDashboardNavigate = (tab: EvaluationDashboardTargetTab) => {
    if (
      tab === 'trainer_portfolio' ||
      tab === 'stakeholder_feedback' ||
      tab === 'graduate_tracks'
    ) {
      setFormsInitialSection(tab);
      setActiveSubTab('forms');
      return;
    }
    if (tab === 'forms') {
      setFormsInitialSection('records');
      setActiveSubTab('forms');
      return;
    }
    setActiveSubTab(tab);
  };

  const [isAttachmentsOpen, setIsAttachmentsOpen] = useState(false);

  const trainees = users.filter(u => u.role === 'trainee');
  const pendingManualSubmissions = submissions.filter(s => Boolean(s.pendingManualGrading));

  // Filter states for Evaluation Operations table
  const [searchTerm, setSearchTerm] = useState('');
  const [deptFilter, setDeptFilter] = useState<DepartmentId | 'all'>('all');
  const [statusFilter, setStatusFilter] = useState<'all' | 'pending' | 'passed' | 'failed'>('all');

  // Grade & Essay Grading Modal States
  const [editingSubmission, setEditingSubmission] = useState<ExamSubmission | null>(null);
  const [editExamScore, setEditExamScore] = useState<number>(0);
  const [editCourseworkScore, setEditCourseworkScore] = useState<number>(0);
  const [essayGradesDraft, setEssayGradesDraft] = useState<Record<string, number>>({});
  const [editTrainerFeedback, setEditTrainerFeedback] = useState('');
  const [editSaveNotification, setEditSaveNotification] = useState('');

  // Cross-Department Printable Course Evaluation Report Modal
  const [isReportModalOpen, setIsReportModalOpen] = useState(false);
  const [reportDeptId, setReportDeptId] = useState<DepartmentId | 'all'>('all');
  const [reportCourseCode, setReportCourseCode] = useState<string>('');
  const [reportDateFrom, setReportDateFrom] = useState<string>('');
  const [reportDateTo, setReportDateTo] = useState<string>('');
  const [selectedReportSubIds, setSelectedReportSubIds] = useState<string[]>([]);

  const filteredSubmissions = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    return submissions.filter(sub => {
      const matchesDept = deptFilter === 'all' || sub.departmentId === deptFilter;
      const matchesStatus =
        statusFilter === 'all' ||
        (statusFilter === 'pending' && Boolean(sub.pendingManualGrading)) ||
        (statusFilter === 'passed' && !sub.pendingManualGrading && sub.isPassed) ||
        (statusFilter === 'failed' && !sub.pendingManualGrading && !sub.isPassed);
      const matchesQuery =
        !q ||
        sub.traineeName.toLowerCase().includes(q) ||
        (sub.traineeNationalId || '').toLowerCase().includes(q) ||
        sub.examTitle.toLowerCase().includes(q) ||
        sub.courseCode.toLowerCase().includes(q);
      return matchesDept && matchesStatus && matchesQuery;
    });
  }, [submissions, deptFilter, statusFilter, searchTerm]);

  const editingExam = editingSubmission ? exams.find(e => e.id === editingSubmission.examId) : undefined;
  const editingEssayQuestions = editingExam?.questions.filter(q => q.type === 'essay') || [];

  const getObjectiveEarnedScore = (
    sub: ExamSubmission | null,
    examObj = exams.find(e => e.id === sub?.examId)
  ) => {
    if (!sub || !examObj) return 0;
    return examObj.questions.reduce((acc, q) => {
      if (q.type === 'essay') return acc;
      return sub.answers?.[q.id] === q.correctAnswer ? acc + q.score : acc;
    }, 0);
  };

  const getExamMaxRawScore = (
    sub: ExamSubmission | null,
    examObj = exams.find(e => e.id === sub?.examId)
  ) => {
    if (examObj && examObj.questions.length > 0) {
      return examObj.questions.reduce((acc, q) => acc + q.score, 0) || examObj.totalScore || 60;
    }
    return sub?.totalScore || 60;
  };

  const handleOpenEditGrade = (sub: ExamSubmission) => {
    setEditingSubmission(sub);
    const currExam =
      sub.examScore !== undefined ? sub.examScore : (sub.score / (sub.totalScore || 60)) * 60;
    const currCoursework = sub.courseworkScore !== undefined ? sub.courseworkScore : 0;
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
    setEditSaveNotification('تم اعتماد وحفظ درجة التقويم بنجاح!');
    setTimeout(() => {
      setEditingSubmission(null);
      setEditSaveNotification('');
    }, 1000);
  };

  const getGradeTitle = (score: number) => {
    if (score >= 90) return { title: 'ممتاز', color: 'text-[#3A5A40] bg-[#EBF3EC] border-[#C5DEC9]' };
    if (score >= 80) return { title: 'جيد جداً', color: 'text-[#588157] bg-[#EBF3EC] border-[#C5DEC9]' };
    if (score >= 70) return { title: 'جيد', color: 'text-[#8A5832] bg-[#FAF0E4] border-[#E0CEBA]' };
    if (score >= 60) return { title: 'مقبول', color: 'text-[#A67543] bg-[#FAF7F2] border-[#DDD0C0]' };
    return { title: 'راسب', color: 'text-[#A24838] bg-[#FDF0EE] border-[#F2C4BE]' };
  };

  // Report modal helpers
  const reportCoursesList = courses.filter(c => reportDeptId === 'all' || c.departmentId === reportDeptId);

  const computeMatchingReportSubs = (
    dId: DepartmentId | 'all',
    cCode: string,
    fromDate: string,
    toDate: string
  ) => {
    return submissions.filter(sub => {
      if (dId !== 'all' && sub.departmentId !== dId) return false;
      if (cCode && sub.courseCode !== cCode) return false;
      const subDay = (sub.submittedAt || '').slice(0, 10);
      if (fromDate && subDay < fromDate) return false;
      if (toDate && subDay > toDate) return false;
      return true;
    });
  };

  const handleOpenReportModal = () => {
    const initialDept: DepartmentId | 'all' = deptFilter;
    const firstCourse = courses.find(c => initialDept === 'all' || c.departmentId === initialDept)?.code || '';
    setReportDeptId(initialDept);
    setReportCourseCode(firstCourse);
    setReportDateFrom('');
    setReportDateTo('');
    const matches = computeMatchingReportSubs(initialDept, firstCourse, '', '');
    setSelectedReportSubIds(matches.map(s => s.id));
    setIsReportModalOpen(true);
  };

  const handleReportFilterChange = (
    nextDept: DepartmentId | 'all',
    nextCourse: string,
    nextFrom: string,
    nextTo: string
  ) => {
    setReportDeptId(nextDept);
    setReportCourseCode(nextCourse);
    setReportDateFrom(nextFrom);
    setReportDateTo(nextTo);
    const matches = computeMatchingReportSubs(nextDept, nextCourse, nextFrom, nextTo);
    setSelectedReportSubIds(matches.map(s => s.id));
  };

  const handlePrintReport = () => {
    const cleanup = () => {
      document.body.classList.remove('printing-course-report');
      window.removeEventListener('afterprint', cleanup);
    };
    document.body.classList.add('printing-course-report');
    window.addEventListener('afterprint', cleanup);
    setTimeout(() => {
      window.print();
      setTimeout(cleanup, 1200);
    }, 60);
  };

  const reportMatchingSubs = computeMatchingReportSubs(
    reportDeptId,
    reportCourseCode,
    reportDateFrom,
    reportDateTo
  );
  const reportSelectedSubs = reportMatchingSubs.filter(s => selectedReportSubIds.includes(s.id));
  const activeReportCourse = courses.find(c => c.code === reportCourseCode) || null;

  return (
    <section className="space-y-6 text-[#2C1D11]" dir="rtl">
      {/* Section Header */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 bg-[#FAF7F2] border border-[#DDD0C0] rounded-3xl p-5 shadow-xs">
        <div>
          <div className="flex items-center gap-2 text-[#7A4E2B] text-xs font-bold mb-1">
            <ClipboardCheck className="w-4 h-4 text-[#8A5832]" />
            <span>منظومة عمليات التقويم الشاملة</span>
            <span aria-hidden="true">·</span>
            <span>{ACADEMIC_TERM}</span>
          </div>
          <h2 className="text-xl md:text-2xl font-black text-[#2B180D]">
            إدارة عمليات التقويم والاجتماعات ومعايير القبول وسير الاختبارات
          </h2>
          <p className="text-xs text-[#6B5344] mt-0.5">
            توثيق اجتماعات فريق التقويم الدورية، مراجعة فاعلية وجاهزية أدوات التقويم، تتبع تسلسل مراجعة الأسئلة والنشر، ورصد الدرجات والاستطلاعات.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => setIsAttachmentsOpen(true)}
            className="px-4 py-2.5 rounded-xl bg-white hover:bg-[#FAF0E4] text-[#3E2718] border border-[#D8C7B5] font-bold text-xs flex items-center gap-2 cursor-pointer shrink-0 transition-colors whitespace-nowrap"
          >
            <FolderOpen className="w-4 h-4 text-[#8A5832]" />
            <span>الملفات والمرفقات الرسمية ({EVALUATION_ATTACHMENTS.length + DRIVE_PACK_FILES.length})</span>
          </button>

          <button
            type="button"
            onClick={handleOpenReportModal}
            className="px-4 py-2.5 rounded-xl bg-[#3E2718] hover:bg-[#2B1B10] text-[#FAF7F2] font-bold text-xs flex items-center gap-2 cursor-pointer shrink-0 shadow-sm transition-colors whitespace-nowrap"
          >
            <Printer className="w-4 h-4 text-[#E2B77D]" />
            <span>طباعة تقرير تقويم مادة</span>
          </button>
        </div>
      </div>

      {/* Sub-Tabs Bar inside Evaluation Operations */}
      <div className="flex p-1.5 bg-[#EDE3D6] border border-[#DDD0C0] rounded-2xl overflow-x-auto gap-1.5">
        <button
          type="button"
          onClick={() => setActiveSubTab('dashboard')}
          className={`flex-1 min-w-[165px] py-3 px-4 rounded-xl text-xs font-black transition-all flex items-center justify-center gap-2 cursor-pointer whitespace-nowrap shrink-0 ${
            activeSubTab === 'dashboard'
              ? 'bg-[#3E2718] text-[#FAF7F2] shadow-sm'
              : 'text-[#4B3425] hover:bg-white/70'
          }`}
        >
          <BarChart3 className={`w-4 h-4 ${activeSubTab === 'dashboard' ? 'text-[#E2B77D]' : 'text-[#8A5832]'}`} />
          <span>لوحة البيانات والمؤشرات</span>
        </button>

        <button
          type="button"
          onClick={() => setActiveSubTab('meetings')}
          className={`flex-1 min-w-[190px] py-3 px-4 rounded-xl text-xs font-black transition-all flex items-center justify-center gap-2 cursor-pointer whitespace-nowrap shrink-0 ${
            activeSubTab === 'meetings'
              ? 'bg-[#3E2718] text-[#FAF7F2] shadow-sm'
              : 'text-[#4B3425] hover:bg-white/70'
          }`}
        >
          <Users className={`w-4 h-4 ${activeSubTab === 'meetings' ? 'text-[#E2B77D]' : 'text-[#8A5832]'}`} />
          <span>
            اللقاءات والاجتماعات الدورية لفريق التقويم ({evaluationMeetings.length + archivedMeetings.length})
          </span>
        </button>

        <button
          type="button"
          onClick={() => setActiveSubTab('acceptance')}
          className={`flex-1 min-w-[170px] py-3 px-4 rounded-xl text-xs font-black transition-all flex items-center justify-center gap-2 cursor-pointer whitespace-nowrap shrink-0 ${
            activeSubTab === 'acceptance'
              ? 'bg-[#3E2718] text-[#FAF7F2] shadow-sm'
              : 'text-[#4B3425] hover:bg-white/70'
          }`}
        >
          <ShieldCheck className={`w-4 h-4 ${activeSubTab === 'acceptance' ? 'text-[#E2B77D]' : 'text-[#3A5A40]'}`} />
          <span>معايير وشروط القبول ({criteriaReviews.length})</span>
        </button>

        <button
          type="button"
          onClick={() => setActiveSubTab('workflow')}
          className={`flex-1 min-w-[165px] py-3 px-4 rounded-xl text-xs font-black transition-all flex items-center justify-center gap-2 cursor-pointer whitespace-nowrap shrink-0 ${
            activeSubTab === 'workflow'
              ? 'bg-[#3E2718] text-[#FAF7F2] shadow-sm'
              : 'text-[#4B3425] hover:bg-white/70'
          }`}
        >
          <GitBranch className={`w-4 h-4 ${activeSubTab === 'workflow' ? 'text-[#E2B77D]' : 'text-[#8A5832]'}`} />
          <span>تسلسل عمليات التقويم ({exams.length})</span>
        </button>

        <button
          type="button"
          onClick={() => setActiveSubTab('forms')}
          className={`flex-1 min-w-[205px] py-3 px-4 rounded-xl text-xs font-black transition-all flex items-center justify-center gap-2 cursor-pointer whitespace-nowrap shrink-0 ${
            activeSubTab === 'forms'
              ? 'bg-[#3E2718] text-[#FAF7F2] shadow-sm'
              : 'text-[#4B3425] hover:bg-white/70'
          }`}
        >
          <FileSpreadsheet className={`w-4 h-4 ${activeSubTab === 'forms' ? 'text-[#E2B77D]' : 'text-[#3A5A40]'}`} />
          <span className="tabular-nums">
            النماذج والأدلة المعتمدة (
            {evaluationFormRecords.length +
              trainerPortfolios.length +
              stakeholderFeedbacks.length +
              graduateTracks.length}
            )
          </span>
        </button>

        <button
          type="button"
          onClick={() => setActiveSubTab('grading')}
          className={`flex-1 min-w-[170px] py-3 px-4 rounded-xl text-xs font-black transition-all flex items-center justify-center gap-2 cursor-pointer whitespace-nowrap shrink-0 ${
            activeSubTab === 'grading'
              ? 'bg-[#3E2718] text-[#FAF7F2] shadow-sm'
              : 'text-[#4B3425] hover:bg-white/70'
          }`}
        >
          <Award className={`w-4 h-4 ${activeSubTab === 'grading' ? 'text-[#E2B77D]' : 'text-[#B87C40]'}`} />
          <span>رصد الدرجات والتصحيح والاستطلاعات</span>
        </button>
      </div>

      {/* Tab 0: لوحة البيانات والإحصائيات البيانية (Recharts) */}
      {activeSubTab === 'dashboard' && (
        <EvaluationDashboardTab onNavigateTab={handleDashboardNavigate} />
      )}

      {/* Tab 1: اللقاءات والاجتماعات الدورية لفريق التقويم */}
      {activeSubTab === 'meetings' && <EvaluationMeetingsTab />}

      {/* Tab 2: معايير وشروط القبول */}
      {activeSubTab === 'acceptance' && <EvaluationAcceptanceTab />}

      {/* Tab 3: تسلسل عمليات التقويم */}
      {activeSubTab === 'workflow' && (
        <EvaluationWorkflowTab onOpenDepartment={onOpenDepartment} />
      )}

      {/* Tab 4: النماذج والأدلة الرسمية المعتمدة مقسمة على 4 أقسام مدمجة */}
      {activeSubTab === 'forms' && (
        <EvaluationFormsTab initialSubSection={formsInitialSection} />
      )}

      {/* Tab 5: الرصد والتصحيح والتقارير والاستطلاعات (Preserved) */}
      {activeSubTab === 'grading' && (
        <div className="space-y-6">

      {/* Real-time KPI Row */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="p-4 rounded-2xl bg-[#FAF7F2] border border-[#E0D5C7] shadow-xs">
          <div className="flex items-center justify-between text-[#7A6354] text-xs mb-1.5">
            <span>المقررات التدريبية المعتمدة</span>
            <BookOpen className="w-4 h-4 text-[#8A5832]" />
          </div>
          <div className="text-2xl font-black text-[#2B180D] tabular-nums">{courses.length}</div>
          <div className="text-[11px] text-[#7A6354] mt-0.5">عبر 5 دبلومات ومسارات</div>
        </div>

        <div className="p-4 rounded-2xl bg-[#FAF7F2] border border-[#E0D5C7] shadow-xs">
          <div className="flex items-center justify-between text-[#7A6354] text-xs mb-1.5">
            <span>المتدربون المقيدون بالتقويم</span>
            <Users className="w-4 h-4 text-[#3A5A40]" />
          </div>
          <div className="text-2xl font-black text-[#2B180D] tabular-nums">{trainees.length}</div>
          <div className="text-[11px] text-[#3A5A40] mt-0.5 font-semibold">{ACADEMIC_TERM}</div>
        </div>

        <div className="p-4 rounded-2xl bg-[#FAF7F2] border border-[#E0D5C7] shadow-xs">
          <div className="flex items-center justify-between text-[#7A6354] text-xs mb-1.5">
            <span>بانتظار التصحيح اليدوي للمقالي</span>
            <Clock className="w-4 h-4 text-amber-700" />
          </div>
          <div className="text-2xl font-black text-amber-800 tabular-nums">{pendingManualSubmissions.length}</div>
          <div className="text-[11px] text-[#7A6354] mt-0.5">يتطلب مراجعة المدرب أو الإدارة</div>
        </div>

        <div className="p-4 rounded-2xl bg-[#FAF7F2] border border-[#E0D5C7] shadow-xs">
          <div className="flex items-center justify-between text-[#7A6354] text-xs mb-1.5">
            <span>نتائج التقويم المرصودة</span>
            <Award className="w-4 h-4 text-[#B87C40]" />
          </div>
          <div className="text-2xl font-black text-[#2B180D] tabular-nums">{submissions.length}</div>
          <div className="text-[11px] text-[#7A6354] mt-0.5">من إجمالي {exams.length} اختبار مضاف</div>
        </div>
      </div>

      {/* Department Evaluation Operations Matrix */}
      <div className="p-5 rounded-3xl bg-[#FAF7F2] border border-[#DDD0C0] shadow-xs space-y-4">
        <div className="flex items-center justify-between border-b border-[#E6DACD] pb-3">
          <div>
            <h3 className="text-sm font-black text-[#2B180D] flex items-center gap-2">
              <Building2 className="w-4 h-4 text-[#8A5832]" />
              <span>جاهزية عمليات التقويم حسب القسم والتخصص</span>
            </h3>
            <p className="text-[11px] text-[#7A6354] mt-0.5">
              إدارة بنك الأسئلة وإعداد الاختبارات أو مراجعة التقييمات مباشرة داخل أي قسم
            </p>
          </div>
          <span className="text-[11px] font-bold text-[#8A5832] bg-[#FAF0E4] px-2.5 py-1 rounded-lg border border-[#E0CEBA]">
            نظام 60 اختبار / 40 أعمال سنة
          </span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
          {departments.map(dept => {
            const deptCourses = courses.filter(c => c.departmentId === dept.id);
            const deptTrainees = trainees.filter(t => t.departmentId === dept.id);
            const deptExams = exams.filter(e => e.departmentId === dept.id);
            const deptPending = submissions.filter(
              s => s.departmentId === dept.id && Boolean(s.pendingManualGrading)
            );

            return (
              <div
                key={dept.id}
                className="p-4 rounded-2xl bg-white border border-[#E0D5C7] hover:border-[#8A5832] transition-all flex flex-col justify-between gap-3 shadow-xs"
              >
                <div>
                  <div className="flex items-center justify-between gap-2 mb-1">
                    <h4 className="font-black text-sm text-[#2B180D]">{dept.name}</h4>
                    <span className="text-[10px] font-mono font-bold px-2 py-0.5 rounded bg-[#FAF7F2] text-[#8A5832] border border-[#DDD0C0]">
                      {dept.code}
                    </span>
                  </div>
                  <p className="text-[11px] text-[#7A6354]">{dept.deptTrainer}</p>
                </div>

                <div className="grid grid-cols-3 gap-1.5 text-center text-[11px] bg-[#FAF7F2] p-2 rounded-xl border border-[#EFE6DC]">
                  <div>
                    <div className="font-black text-[#2B180D] tabular-nums">{deptCourses.length}</div>
                    <div className="text-[10px] text-[#7A6354]">مقرر</div>
                  </div>
                  <div className="border-x border-[#E0D5C7]">
                    <div className="font-black text-[#3A5A40] tabular-nums">{deptTrainees.length}</div>
                    <div className="text-[10px] text-[#7A6354]">متدرب</div>
                  </div>
                  <div>
                    <div className="font-black text-[#8A5832] tabular-nums">{deptExams.length}</div>
                    <div className="text-[10px] text-[#7A6354]">اختبار</div>
                  </div>
                </div>

                <div className="flex items-center justify-between pt-1">
                  <span className="text-[10px] font-bold text-[#6D5545]">
                    {deptPending.length > 0
                      ? `${deptPending.length} بانتظار تصحيح المقالي`
                      : 'لا توجد طلبات تصحيح معلقة'}
                  </span>
                  <button
                    type="button"
                    onClick={() => onOpenDepartment(dept.id)}
                    className="px-3 py-1.5 rounded-xl bg-[#3E2718] hover:bg-[#2B1B10] text-[#FAF7F2] font-bold text-[11px] flex items-center gap-1 cursor-pointer transition-colors"
                  >
                    <span>فتح القسم</span>
                    <ArrowLeft className="w-3 h-3" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Central Evaluation Grading & Correction Queue */}
      <div className="space-y-4">
        <div className="flex flex-col md:flex-row items-center gap-3 bg-[#FAF7F2] p-3.5 rounded-2xl border border-[#DDD0C0]">
          <div className="relative flex-1 w-full">
            <Search className="w-4 h-4 text-[#8A7363] absolute right-3 top-2.5" />
            <input
              type="text"
              placeholder="بحث في سجل التقويم باسم المتدرب، الهوية الوطنية، المقرر، أو الاختبار..."
              value={searchTerm}
              onChange={e => setSearchTerm(e.target.value)}
              className="w-full pl-3 pr-9 py-2 bg-white border border-[#D8C7B5] rounded-xl text-xs text-[#2B180D] placeholder-[#9C8A7C] focus:outline-none focus:border-[#8A5832]"
            />
          </div>

          <div className="flex flex-wrap items-center gap-2 w-full md:w-auto">
            <Filter className="w-4 h-4 text-[#8A7363] shrink-0" />
            <select
              value={deptFilter}
              onChange={e => setDeptFilter(e.target.value as DepartmentId | 'all')}
              className="py-2 px-3 bg-white border border-[#D8C7B5] rounded-xl text-xs text-[#2B180D] focus:outline-none focus:border-[#8A5832]"
            >
              <option value="all">كافة الأقسام</option>
              {departments.map(d => (
                <option key={d.id} value={d.id}>
                  {d.name}
                </option>
              ))}
            </select>

            <select
              value={statusFilter}
              onChange={e => setStatusFilter(e.target.value as 'all' | 'pending' | 'passed' | 'failed')}
              className="py-2 px-3 bg-white border border-[#D8C7B5] rounded-xl text-xs text-[#2B180D] focus:outline-none focus:border-[#8A5832]"
            >
              <option value="all">جميع حالات التقويم</option>
              <option value="pending">بانتظار التصحيح اليدوي</option>
              <option value="passed">ناجح (&gt;= 60)</option>
              <option value="failed">راسب (&lt; 60)</option>
            </select>
          </div>
        </div>

        <div className="bg-white border border-[#DDD0C0] rounded-3xl overflow-hidden shadow-xs">
          <div className="overflow-x-auto">
            <table className="w-full text-right border-collapse">
              <thead>
                <tr className="border-b border-[#E6DACD] bg-[#FAF7F2] text-[11px] font-bold text-[#6D5545]">
                  <th className="py-3 px-4">المتدرب والهوية</th>
                  <th className="py-3 px-4">القسم والمقرر</th>
                  <th className="py-3 px-3 text-center">الاختبار (60)</th>
                  <th className="py-3 px-3 text-center">أعمال السنة (40)</th>
                  <th className="py-3 px-3 text-center">المجموع (100)</th>
                  <th className="py-3 px-3 text-center">التقدير</th>
                  <th className="py-3 px-3 text-center">الحالة</th>
                  <th className="py-3 px-4 text-center">إجراء التقويم</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EFE6DC] text-xs">
                {filteredSubmissions.length === 0 ? (
                  <tr>
                    <td colSpan={8} className="py-14 px-6 text-center text-[#8A7363]">
                      <ClipboardCheck className="w-10 h-10 mx-auto mb-2.5 text-[#C4B19F]" />
                      <p className="font-bold text-sm text-[#2B180D]">
                        لا توجد محاولات اختبار أو درجات تقويم مرصودة حتى الآن
                      </p>
                      <p className="text-xs text-[#7A6354] mt-1 max-w-md mx-auto">
                        تمت تهيئة الخطة الدراسية لـ {ACADEMIC_TERM} وتصفير الاختبارات السابقة؛ ادخل إلى أي قسم لإضافة اختبارات جديدة وسيظهر رصد المتدربين والتصحيح هنا فوراً.
                      </p>
                    </td>
                  </tr>
                ) : (
                  filteredSubmissions.map(sub => {
                    const examPart =
                      sub.examScore !== undefined
                        ? sub.examScore
                        : Math.round((sub.score / (sub.totalScore || 60)) * 60);
                    const cwPart = sub.courseworkScore !== undefined ? sub.courseworkScore : 0;
                    const totalPart = Math.min(100, examPart + cwPart);
                    const badge = getGradeTitle(totalPart);
                    const deptName = departments.find(d => d.id === sub.departmentId)?.name || sub.departmentId;

                    return (
                      <tr key={sub.id} className="hover:bg-[#FAF7F2]/60 transition-colors">
                        <td className="py-3 px-4">
                          <div className="font-bold text-[#2B180D]">{sub.traineeName}</div>
                          <div className="text-[11px] text-[#7A6354] font-mono">
                            {sub.traineeNationalId || '—'}
                          </div>
                        </td>
                        <td className="py-3 px-4">
                          <div className="font-semibold text-[#3E2718]">{sub.examTitle}</div>
                          <div className="text-[11px] text-[#8A5832] font-bold">
                            {deptName} • <span className="font-mono">{sub.courseCode}</span>
                          </div>
                        </td>
                        <td className="py-3 px-3 text-center font-bold tabular-nums">{examPart} / 60</td>
                        <td className="py-3 px-3 text-center font-bold text-[#3A5A40] tabular-nums">{cwPart} / 40</td>
                        <td className="py-3 px-3 text-center font-black text-[#8A5832] text-sm tabular-nums">
                          {totalPart} / 100
                        </td>
                        <td className="py-3 px-3 text-center">
                          {sub.pendingManualGrading ? (
                            <span className="text-[10px] font-bold px-2 py-0.5 rounded-md border bg-amber-50 text-amber-800 border-amber-200">
                              بانتظار التصحيح
                            </span>
                          ) : (
                            <span className={`text-[10px] font-bold px-2 py-0.5 rounded-md border ${badge.color}`}>
                              {badge.title}
                            </span>
                          )}
                        </td>
                        <td className="py-3 px-3 text-center">
                          {sub.pendingManualGrading ? (
                            <span className="text-[10px] font-bold px-2.5 py-0.5 rounded-full border bg-amber-50 text-amber-800 border-amber-300">
                              قيد التصحيح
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
                        <td className="py-3 px-4 text-center">
                          <button
                            type="button"
                            onClick={() => handleOpenEditGrade(sub)}
                            className="px-2.5 py-1 rounded-lg bg-[#FAF0E4] hover:bg-[#F2E0CE] text-[#8A5832] border border-[#E0CEBA] font-bold text-[11px] inline-flex items-center gap-1 cursor-pointer transition-colors"
                          >
                            <Edit3 className="w-3 h-3" />
                            <span>{sub.pendingManualGrading ? 'تصحيح المقالي' : 'تعديل الدرجة'}</span>
                          </button>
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

      {/* Institute-wide Trainee Survey Results (نتيجة استطلاع آراء المتدربين) */}
      <SurveyResultsSection />
        </div>
      )}

      {/* Official Attachments Modal (531 / 532 Google Drive Documents) */}
      <EvaluationAttachmentsModal
        isOpen={isAttachmentsOpen}
        onClose={() => setIsAttachmentsOpen(false)}
        onOpenFormsTab={() => {
          setIsAttachmentsOpen(false);
          setActiveSubTab('forms');
        }}
      />

      {/* Edit Grade & Manual Essay Grading Modal */}
      {editingSubmission && (
        <div className="fixed inset-0 z-50 bg-[#2B180D]/75 backdrop-blur-sm flex items-center justify-center p-4">
          <div
            className={`bg-[#FAF7F2] border border-[#DDD0C0] rounded-3xl w-full p-6 shadow-2xl space-y-4 text-xs ${
              editingEssayQuestions.length > 0 ? 'max-w-2xl max-h-[90vh] overflow-y-auto' : 'max-w-md'
            }`}
          >
            <div className="flex items-center justify-between pb-3 border-b border-[#E6DACD]">
              <div>
                <h4 className="font-bold text-sm text-[#2B180D]">اعتماد وتعديل درجات التقويم</h4>
                <p className="text-[11px] text-[#7A6354]">
                  {editingSubmission.traineeName} • {editingSubmission.courseCode}
                </p>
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
              {editingEssayQuestions.length > 0 && (
                <div className="p-4 rounded-2xl bg-white border border-[#D8C7B5] space-y-3">
                  <div className="flex items-center justify-between border-b border-[#EFE6DC] pb-2">
                    <span className="font-bold text-[#2B180D] flex items-center gap-1.5">
                      <FileText className="w-4 h-4 text-[#8A5832]" />
                      تصحيح الأسئلة المقالية ({editingEssayQuestions.length})
                    </span>
                    <span className="text-[11px] text-[#7A6354]">
                      درجة الموضوعي: <strong>{getObjectiveEarnedScore(editingSubmission, editingExam)}</strong>
                    </span>
                  </div>

                  <div className="space-y-3 max-h-72 overflow-y-auto pl-1">
                    {editingEssayQuestions.map((q, idx) => {
                      const traineeAns = editingSubmission.answers?.[q.id];
                      const currentAward = essayGradesDraft[q.id] ?? 0;
                      return (
                        <div key={q.id} className="p-3 rounded-xl bg-[#FAF7F2] border border-[#E6DACD] space-y-2">
                          <div className="flex items-start justify-between gap-2">
                            <div className="font-bold text-[#2B180D]">
                              <span className="text-[#8A5832] ml-1">سؤال مقالي {idx + 1}:</span>
                              <MathText text={q.text} />
                            </div>
                            <span className="px-2 py-0.5 rounded border text-[10px] font-bold shrink-0 bg-[#EBF3EC] text-[#2C4A32] border-[#C5DEC9] inline-flex items-center gap-1">
                              {q.essayGradingMode === 'auto' && <Cpu className="w-3 h-3" />}
                              <span>{q.essayGradingMode === 'auto' ? 'تصحيح ذاتي' : 'تصحيح يدوي'}</span>
                            </span>
                          </div>

                          <div className="p-2 rounded-lg bg-white border border-[#E0D5C7] text-[#2B180D]">
                            {traineeAns ? <MathText text={String(traineeAns)} /> : 'لم يتم إدخال إجابة.'}
                          </div>

                          <div className="flex items-center justify-between">
                            <label className="font-bold text-[#4B3425]">الدرجة (من {q.score}):</label>
                            <input
                              type="number"
                              min={0}
                              max={q.score}
                              step="0.5"
                              value={currentAward}
                              onChange={e => handleEssayGradeChange(q.id, q.score, Number(e.target.value))}
                              className="w-24 px-2.5 py-1 bg-white border border-[#D8C7B5] rounded-lg text-center font-bold"
                            />
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-[#4B3425] mb-1">الاختبار النهائي (من 60)</label>
                  <input
                    type="number"
                    min="0"
                    max="60"
                    required
                    value={editExamScore}
                    onChange={e => setEditExamScore(Math.min(60, Math.max(0, Number(e.target.value))))}
                    className="w-full px-3 py-2 bg-white border border-[#D8C7B5] rounded-xl text-sm font-bold text-[#2B180D]"
                  />
                </div>
                <div>
                  <label className="block font-bold text-[#4B3425] mb-1">أعمال السنة (من 40)</label>
                  <input
                    type="number"
                    min="0"
                    max="40"
                    required
                    value={editCourseworkScore}
                    onChange={e => setEditCourseworkScore(Math.min(40, Math.max(0, Number(e.target.value))))}
                    className="w-full px-3 py-2 bg-white border border-[#D8C7B5] rounded-xl text-sm font-bold text-[#3A5A40]"
                  />
                </div>
              </div>

              <div>
                <label className="block font-bold text-[#4B3425] mb-1">ملاحظات التقويم (اختياري)</label>
                <textarea
                  rows={2}
                  value={editTrainerFeedback}
                  onChange={e => setEditTrainerFeedback(e.target.value)}
                  className="w-full px-3 py-2 bg-white border border-[#D8C7B5] rounded-xl text-xs text-[#2B180D]"
                />
              </div>

              <div className="flex items-center gap-2 pt-1">
                <button
                  type="submit"
                  className="flex-1 py-2.5 rounded-xl bg-[#3E2718] hover:bg-[#2B180D] text-[#FAF7F2] font-bold text-xs flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <Save className="w-4 h-4 text-[#E2B77D]" />
                  <span>اعتماد وحفظ الدرجة</span>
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

      {/* Cross-Department Printable Course Evaluation Report Modal */}
      {isReportModalOpen && (
        <div className="fixed inset-0 z-50 bg-[#2B180D]/80 backdrop-blur-sm flex items-center justify-center p-4 overflow-y-auto print:static print:bg-white print:p-0">
          <div className="bg-[#FAF7F2] border border-[#DDD0C0] rounded-3xl max-w-4xl w-full p-6 shadow-2xl space-y-5 text-xs my-6 print:shadow-none print:border-0 print:bg-white print:my-0 print:p-2">
            <div className="flex items-center justify-between pb-3 border-b border-[#E6DACD] print:hidden">
              <div className="flex items-center gap-2">
                <div className="p-2 rounded-xl bg-[#FAF0E4] text-[#8A5832]">
                  <Printer className="w-4 h-4" />
                </div>
                <div>
                  <h4 className="font-bold text-sm text-[#2B180D]">تقرير تقويم المادة والمتدربين</h4>
                  <p className="text-[11px] text-[#7A6354]">{ACADEMIC_TERM}</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setIsReportModalOpen(false)}
                className="text-[#8A7363] hover:text-[#2B180D] cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-4 gap-3 p-4 rounded-2xl bg-white border border-[#E0D5C7] print:hidden">
              <div>
                <label className="block font-bold text-[#4B3425] mb-1">القسم</label>
                <select
                  value={reportDeptId}
                  onChange={e => {
                    const nextDept = e.target.value as DepartmentId | 'all';
                    const nextCourse =
                      courses.find(c => nextDept === 'all' || c.departmentId === nextDept)?.code || '';
                    handleReportFilterChange(nextDept, nextCourse, reportDateFrom, reportDateTo);
                  }}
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
                <label className="block font-bold text-[#4B3425] mb-1">المادة / المقرر</label>
                <select
                  value={reportCourseCode}
                  onChange={e =>
                    handleReportFilterChange(reportDeptId, e.target.value, reportDateFrom, reportDateTo)
                  }
                  className="w-full px-3 py-2 bg-[#FAF7F2] border border-[#D8C7B5] rounded-xl text-xs font-bold"
                >
                  <option value="">كل المقررات</option>
                  {reportCoursesList.map(c => (
                    <option key={c.code} value={c.code}>
                      {c.nameAr} ({c.code})
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block font-bold text-[#4B3425] mb-1">من تاريخ</label>
                <input
                  type="date"
                  value={reportDateFrom}
                  onChange={e =>
                    handleReportFilterChange(reportDeptId, reportCourseCode, e.target.value, reportDateTo)
                  }
                  className="w-full px-3 py-2 bg-[#FAF7F2] border border-[#D8C7B5] rounded-xl text-xs"
                />
              </div>

              <div>
                <label className="block font-bold text-[#4B3425] mb-1">إلى تاريخ</label>
                <input
                  type="date"
                  value={reportDateTo}
                  onChange={e =>
                    handleReportFilterChange(reportDeptId, reportCourseCode, reportDateFrom, e.target.value)
                  }
                  className="w-full px-3 py-2 bg-[#FAF7F2] border border-[#D8C7B5] rounded-xl text-xs"
                />
              </div>
            </div>

            <div className="print-course-report-sheet bg-white border border-[#DDD0C0] rounded-2xl p-6 space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-3 border-b-2 border-[#3E2718]">
                <div>
                  <div className="text-[11px] font-bold text-[#8A5832]">
                    معهد أجا العالي للتدريب • تقرير عمليات التقويم ({ACADEMIC_TERM})
                  </div>
                  <h3 className="text-lg font-black text-[#2B180D]">
                    {activeReportCourse
                      ? `${activeReportCourse.nameAr} (${activeReportCourse.code})`
                      : 'التقرير المجمع لعمليات التقويم'}
                  </h3>
                  {activeReportCourse && (
                    <div className="text-[11px] text-[#6B5344]">
                      المستوى: {formatLevelLabel(activeReportCourse.level)}
                    </div>
                  )}
                </div>
                <div className="text-left text-[11px] text-[#6B5344]">
                  <div>تاريخ الطباعة: {new Date().toLocaleDateString('ar-SA')}</div>
                  <div>عدد السجلات المختارة: {reportSelectedSubs.length}</div>
                </div>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-right border-collapse">
                  <thead>
                    <tr className="border-b border-[#D8C7B5] bg-[#FAF7F2] text-[11px] font-bold text-[#4B3425]">
                      <th className="py-2 px-2 text-center print:hidden">تحديد</th>
                      <th className="py-2 px-3">اسم المتدرب</th>
                      <th className="py-2 px-3">الهوية</th>
                      <th className="py-2 px-3 text-center">الاختبار (60)</th>
                      <th className="py-2 px-3 text-center">أعمال السنة (40)</th>
                      <th className="py-2 px-3 text-center">المجموع (100)</th>
                      <th className="py-2 px-3 text-center">التقدير</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#EFE6DC] text-xs">
                    {reportMatchingSubs.length === 0 ? (
                      <tr>
                        <td colSpan={7} className="py-8 text-center text-[#8A7363]">
                          لا توجد درجات مرصودة تطابق هذه المعايير حالياً.
                        </td>
                      </tr>
                    ) : (
                      reportMatchingSubs.map(sub => {
                        const isChecked = selectedReportSubIds.includes(sub.id);
                        const examPart =
                          sub.examScore !== undefined
                            ? sub.examScore
                            : Math.round((sub.score / (sub.totalScore || 60)) * 60);
                        const cwPart = sub.courseworkScore !== undefined ? sub.courseworkScore : 0;
                        const tot = Math.min(100, examPart + cwPart);

                        return (
                          <tr key={sub.id} className={isChecked ? '' : 'opacity-45 print:hidden'}>
                            <td className="py-2 px-2 text-center print:hidden">
                              <button
                                type="button"
                                onClick={() =>
                                  setSelectedReportSubIds(prev =>
                                    prev.includes(sub.id)
                                      ? prev.filter(id => id !== sub.id)
                                      : [...prev, sub.id]
                                  )
                                }
                                className="text-[#8A5832] cursor-pointer"
                              >
                                {isChecked ? <CheckSquare className="w-4 h-4" /> : <Square className="w-4 h-4" />}
                              </button>
                            </td>
                            <td className="py-2 px-3 font-bold text-[#2B180D]">{sub.traineeName}</td>
                            <td className="py-2 px-3 font-mono">{sub.traineeNationalId || '—'}</td>
                            <td className="py-2 px-3 text-center">{examPart} / 60</td>
                            <td className="py-2 px-3 text-center">{cwPart} / 40</td>
                            <td className="py-2 px-3 text-center font-black text-[#8A5832]">{tot} / 100</td>
                            <td className="py-2 px-3 text-center">{getGradeTitle(tot).title}</td>
                          </tr>
                        );
                      })
                    )}
                  </tbody>
                </table>
              </div>
            </div>

            <div className="flex items-center justify-end gap-2 print:hidden">
              <button
                type="button"
                onClick={() => setIsReportModalOpen(false)}
                className="px-4 py-2.5 rounded-xl bg-[#E2D5C7] text-[#4A3222] font-bold text-xs cursor-pointer"
              >
                إغلاق
              </button>
              <button
                type="button"
                disabled={reportSelectedSubs.length === 0}
                onClick={handlePrintReport}
                className="px-5 py-2.5 rounded-xl bg-[#3E2718] hover:bg-[#2B1B10] disabled:opacity-50 text-[#FAF7F2] font-bold text-xs flex items-center gap-2 cursor-pointer"
              >
                <Printer className="w-4 h-4 text-[#E2B77D]" />
                <span>طباعة التقرير ({reportSelectedSubs.length})</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </section>
  );
};
