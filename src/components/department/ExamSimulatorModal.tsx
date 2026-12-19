import React, { useEffect, useState } from 'react';
import {
  AlertCircle,
  AlertTriangle,
  ArrowRight,
  Award,
  BookOpen,
  Calendar,
  Check,
  CheckCircle2,
  Clock,
  Cpu,
  ExternalLink,
  Eye,
  FileCheck2,
  FileText,
  HelpCircle,
  Image as ImageIcon,
  Layers,
  Lock,
  Maximize2,
  Minimize2,
  Repeat,
  RotateCcw,
  Save,
  Send,
  ShieldCheck,
  Sigma,
  Sparkles,
  User,
  X,
  XCircle,
  ZoomIn
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import {
  Exam,
  ExamSubmission,
  Question,
  QuestionImage,
  TraineeSurveyResult
} from '../../types';
import { gradeEssayAnswer } from '../../utils/essayAutoGrader';
import {
  formatExamLevelsFull,
  getExamScheduleStatus,
  getTraineeAttemptAllowance,
  getTraineeExamRoleAssignment,
  getTraineeExamRoleMeta
} from '../../utils/examAccess';
import { getQuestionImages } from '../../utils/imageUpload';
import { containsMathDelimiters } from '../../utils/mathRenderer';
import { Logo } from '../common/Logo';
import { MathText } from '../common/MathText';
import { MathEquationModal } from './MathEquationModal';
import { TraineeSurveyModal } from './TraineeSurveyModal';

interface ExamSimulatorModalProps {
  exam: Exam;
  isOpen: boolean;
  onClose: () => void;
  initialSubmission?: ExamSubmission | null;
}

export const ExamSimulatorModal: React.FC<ExamSimulatorModalProps> = ({
  exam,
  isOpen,
  onClose,
  initialSubmission = null
}) => {
  const { currentUser, submitExam, submitSurveyResult, departments, users, submissions } = useApp();

  const [currentQIndex, setCurrentQIndex] = useState(0);
  const [answers, setAnswers] = useState<Record<string, string | number>>(
    () => initialSubmission?.answers || {}
  );
  const [isSubmitted, setIsSubmitted] = useState(Boolean(initialSubmission));
  const [submittedRecord, setSubmittedRecord] = useState<ExamSubmission | null>(
    initialSubmission
  );
  const [timeLeftSeconds, setTimeLeftSeconds] = useState(exam.durationMinutes * 60);
  const [isStandaloneView, setIsStandaloneView] = useState(false);
  const [saveSuccessNotification, setSaveSuccessNotification] = useState(false);
  const [surveySavedBanner, setSurveySavedBanner] = useState(false);
  const [isSurveyRequiredOpen, setIsSurveyRequiredOpen] = useState(false);
  const [isTimeExpiredForSurvey, setIsTimeExpiredForSurvey] = useState(false);
  const [zoomedImage, setZoomedImage] = useState<QuestionImage | null>(null);
  const [isEssayMathOpen, setIsEssayMathOpen] = useState(false);
  const [unansweredWarningIndices, setUnansweredWarningIndices] = useState<number[] | null>(null);
  const essayTextareaRef = React.useRef<HTMLTextAreaElement>(null);

  // Selected student to assign submission to (defaults to current user)
  const [traineeNameInput, setTraineeNameInput] = useState(
    initialSubmission?.traineeName || currentUser.name
  );
  const [traineeIdInput] = useState(initialSubmission?.traineeId || currentUser.id);

  const dept = departments.find(d => d.id === exam.departmentId);
  const deptTrainerUser =
    users.find(
      u => u.role === 'trainer' && u.departmentId === exam.departmentId && !u.canAccessAllDepartments
    ) || users.find(u => u.role === 'trainer' && u.departmentId === exam.departmentId);
  const defaultTrainerName = deptTrainerUser?.name || dept?.deptTrainer || dept?.headOfDept || 'مدرب المقرر';

  // Ensure every fresh exam starts completely clean with zero pre-selected answers
  useEffect(() => {
    if (!isOpen) return;
    setCurrentQIndex(0);
    setAnswers(initialSubmission?.answers ? { ...initialSubmission.answers } : {});
    setIsSubmitted(Boolean(initialSubmission));
    setSubmittedRecord(initialSubmission || null);
    setTimeLeftSeconds(exam.durationMinutes * 60);
    setSaveSuccessNotification(false);
    setSurveySavedBanner(false);
    setIsSurveyRequiredOpen(false);
    setIsTimeExpiredForSurvey(false);
    setUnansweredWarningIndices(null);
    setTraineeNameInput(initialSubmission?.traineeName || currentUser.name);
  }, [isOpen, exam.id, initialSubmission?.id]);

  const autoSubmitRef = React.useRef<() => void>(() => {});

  const effectiveTraineeId = traineeIdInput || currentUser.id;
  const scheduleStatus = getExamScheduleStatus(exam);
  const isTraineeLockedByFutureDate =
    currentUser.role === 'trainee' &&
    scheduleStatus.isFutureScheduled &&
    !initialSubmission;
  const roleAssignment = getTraineeExamRoleAssignment(exam, effectiveTraineeId);
  const roleMeta = roleAssignment
    ? getTraineeExamRoleMeta(roleAssignment.role)
    : null;
  const attemptAllowance = getTraineeAttemptAllowance(
    exam,
    submissions,
    effectiveTraineeId
  );

  // Timer countdown (pauses while survey modal is open, locked by future date, or after submission)
  useEffect(() => {
    if (!isOpen || isSubmitted || isSurveyRequiredOpen || isTraineeLockedByFutureDate) return;

    const timer = setInterval(() => {
      setTimeLeftSeconds(prev => {
        if (prev <= 1) {
          clearInterval(timer);
          autoSubmitRef.current();
          return 0;
        }
        return prev - 1;
      });
    }, 1000);

    return () => clearInterval(timer);
  }, [isOpen, isSubmitted, isSurveyRequiredOpen, isTraineeLockedByFutureDate]);

  if (!isOpen) return null;

  const currentQuestion = exam.questions[currentQIndex];
  const totalQuestions = exam.questions.length;

  const formatTime = (seconds: number) => {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
  };

  const isQuestionAnswered = (q: Question) => {
    const ans = answers[q.id];
    if (q.type === 'essay') {
      return typeof ans === 'string' && ans.trim().length > 0;
    }
    return ans !== undefined && ans !== '';
  };

  const handleSelectAnswer = (optionIdx: number) => {
    if (isSubmitted || !currentQuestion) return;
    setAnswers(prev => ({
      ...prev,
      [currentQuestion.id]: optionIdx
    }));
  };

  const handleEssayChange = (text: string) => {
    if (isSubmitted || !currentQuestion) return;
    setAnswers(prev => ({
      ...prev,
      [currentQuestion.id]: text
    }));
  };

  const handleInsertMathIntoEssay = (formattedLatex: string) => {
    if (!currentQuestion || isSubmitted) return;
    const currentVal =
      typeof answers[currentQuestion.id] === 'string'
        ? (answers[currentQuestion.id] as string)
        : '';
    const el = essayTextareaRef.current;
    if (!el) {
      const sep = currentVal && !currentVal.endsWith(' ') ? ' ' : '';
      handleEssayChange(`${currentVal}${sep}${formattedLatex}`);
      setIsEssayMathOpen(false);
      return;
    }
    const start = el.selectionStart ?? currentVal.length;
    const end = el.selectionEnd ?? currentVal.length;
    const before = currentVal.slice(0, start);
    const after = currentVal.slice(end);
    const needLead = before.length > 0 && !before.endsWith(' ') && !before.endsWith('\n');
    const needTrail = after.length > 0 && !after.startsWith(' ') && !after.startsWith('\n');
    const inserted = `${needLead ? ' ' : ''}${formattedLatex}${needTrail ? ' ' : ''}`;
    handleEssayChange(before + inserted + after);
    setIsEssayMathOpen(false);
    requestAnimationFrame(() => {
      el.focus();
      const pos = before.length + inserted.length;
      el.setSelectionRange(pos, pos);
    });
  };

  const hasEssayQuestions = exam.questions.some(q => q.type === 'essay');
  const hasManualEssayQuestions = exam.questions.some(
    q => q.type === 'essay' && q.essayGradingMode !== 'auto'
  );

  const calculateResults = () => {
    let autoEarned = 0;
    let essayEarned = 0;
    let autoMaxScore = 0;
    let essayMaxScore = 0;
    const computedEssayGrades: Record<string, number> = {};

    exam.questions.forEach(q => {
      if (q.type === 'essay') {
        essayMaxScore += q.score;
        const storedGrade = submittedRecord?.essayGrades?.[q.id];
        if (typeof storedGrade === 'number') {
          essayEarned += storedGrade;
          computedEssayGrades[q.id] = storedGrade;
        } else if (q.essayGradingMode === 'auto') {
          const graded = gradeEssayAnswer(
            typeof answers[q.id] === 'string' ? (answers[q.id] as string) : '',
            typeof q.correctAnswer === 'string' ? q.correctAnswer : '',
            q.score
          );
          essayEarned += graded.score;
          computedEssayGrades[q.id] = graded.score;
        }
      } else {
        autoMaxScore += q.score;
        if (answers[q.id] === q.correctAnswer) {
          autoEarned += q.score;
        }
      }
    });

    const isPendingManual =
      hasManualEssayQuestions &&
      (submittedRecord ? Boolean(submittedRecord.pendingManualGrading) : true);

    const earned = autoEarned + essayEarned;
    const percentage =
      exam.totalScore > 0 ? Math.round((earned / exam.totalScore) * 100) : 0;
    const isPassed = isPendingManual ? false : earned >= exam.passingScore;

    return {
      earned,
      autoEarned,
      essayEarned,
      autoMaxScore,
      essayMaxScore,
      computedEssayGrades,
      percentage,
      isPassed,
      isPendingManual
    };
  };

  const finalizeExamSubmission = (
    surveyPayload?: Omit<TraineeSurveyResult, 'id' | 'submittedAt'>
  ) => {
    const {
      earned,
      computedEssayGrades,
      percentage,
      isPassed,
      isPendingManual
    } = calculateResults();
    const saved = submitExam({
      examId: exam.id,
      examTitle: exam.title,
      departmentId: exam.departmentId,
      courseCode: exam.courseCode,
      traineeId: effectiveTraineeId,
      traineeName: surveyPayload?.traineeName || traineeNameInput || currentUser.name,
      traineeNationalId: currentUser.nationalId || '1029384756',
      score: earned,
      totalScore: exam.totalScore,
      percentage,
      isPassed,
      answers,
      pendingManualGrading: isPendingManual,
      attemptNumber: attemptAllowance.usedAttempts + 1,
      ...(roleMeta ? { traineeExamRole: roleMeta.label } : {}),
      ...(hasEssayQuestions ? { essayGrades: computedEssayGrades } : {})
    });

    if (surveyPayload) {
      submitSurveyResult({
        ...surveyPayload,
        submissionId: saved.id
      });
      setSurveySavedBanner(true);
    }

    setUnansweredWarningIndices(null);
    setIsSurveyRequiredOpen(false);
    setIsTimeExpiredForSurvey(false);
    setSubmittedRecord(saved);
    setIsSubmitted(true);
    setSaveSuccessNotification(true);
  };

  const requestFinalSubmit = (fromTimer = false) => {
    if (currentUser.role === 'trainee') {
      setUnansweredWarningIndices(null);
      setIsTimeExpiredForSurvey(fromTimer);
      setIsSurveyRequiredOpen(true);
      return;
    }
    finalizeExamSubmission();
  };

  autoSubmitRef.current = () => requestFinalSubmit(true);

  const handleSubmit = () => {
    const unansweredIndices = exam.questions
      .map((q, idx) => (!isQuestionAnswered(q) ? idx : -1))
      .filter(idx => idx !== -1);

    if (unansweredIndices.length > 0) {
      setUnansweredWarningIndices(unansweredIndices);
      return;
    }
    requestFinalSubmit(false);
  };

  const handleRestartExam = () => {
    setAnswers({});
    setSubmittedRecord(null);
    setIsSubmitted(false);
    setTimeLeftSeconds(exam.durationMinutes * 60);
    setCurrentQIndex(0);
    setSaveSuccessNotification(false);
    setSurveySavedBanner(false);
    setIsSurveyRequiredOpen(false);
    setIsTimeExpiredForSurvey(false);
    setUnansweredWarningIndices(null);
  };

  const result = calculateResults();

  // Container styling depending on standalone view mode
  const containerClasses = isStandaloneView
    ? 'fixed inset-0 z-50 bg-[#F6F1EA] overflow-y-auto flex flex-col justify-between'
    : 'fixed inset-0 z-50 bg-[#2B180D]/75 backdrop-blur-sm flex items-center justify-center p-3 sm:p-5 overflow-y-auto';

  const modalBoxClasses = isStandaloneView
    ? 'w-full max-w-5xl mx-auto my-4 flex-1 flex flex-col justify-between px-4'
    : 'bg-[#FAF7F2] border border-[#DDD0C0] rounded-3xl max-w-4xl w-full p-5 sm:p-6 shadow-2xl my-6 flex flex-col justify-between max-h-[94vh] overflow-hidden text-[#2C1D11]';

  return (
    <div className={containerClasses} dir="rtl">
      {/* Standalone View Top Navigation Bar */}
      {isStandaloneView && (
        <div className="bg-[#FAF7F2] border-b border-[#DDD0C0] px-4 py-3 shadow-xs sticky top-0 z-40">
          <div className="max-w-5xl mx-auto flex items-center justify-between">
            <div className="flex items-center gap-3">
              <Logo size="sm" showText={false} />
              <div>
                <span className="text-xs font-black text-[#0F2A4A] block">
                  معهد أجا العالي للتدريب
                </span>
                <span className="text-[10px] text-[#7A6354]">
                  بيئة الاختبارات الرقمية الذكية • وضع صفحة الويب المنفصلة
                </span>
              </div>
            </div>

            <div className="flex items-center gap-2">
              <button
                onClick={() => setIsStandaloneView(false)}
                className="px-3 py-1.5 rounded-xl bg-[#EFE4D6] hover:bg-[#E2D5C7] text-[#3E2718] font-bold text-xs flex items-center gap-1.5 transition-colors cursor-pointer"
                title="الرجوع للوضع العادي"
              >
                <Minimize2 className="w-3.5 h-3.5" />
                <span>تصغير للشاشة العادية</span>
              </button>
              <button
                onClick={onClose}
                className="p-1.5 rounded-xl text-[#7A6354] hover:text-[#2B180D] hover:bg-[#ECE1D4] cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
          </div>
        </div>
      )}

      <div className={modalBoxClasses}>
        {/* ================= TOP BANNER: Department & Exam Title Header ================= */}
        <section className="relative rounded-2xl overflow-hidden border border-[#D8C7B5] shadow-md bg-[#2D1C12] mb-4 shrink-0">
          <div className="relative h-32 sm:h-36 w-full">
            {(exam.bannerUrl || dept?.bannerUrl) && (
              <img
                src={exam.bannerUrl || dept?.bannerUrl}
                alt={exam.title}
                className="w-full h-full object-cover object-center filter brightness-75 contrast-110"
                referrerPolicy="no-referrer"
              />
            )}
            {/* Measured warm nescafe gradient scrim */}
            <div className="absolute inset-0 bg-gradient-to-t from-[#23150B] via-[#23150B]/70 to-[#23150B]/30" />

            {/* Banner Content overlay */}
            <div className="absolute inset-0 p-4 sm:p-5 flex flex-col justify-between">
              {/* Top Bar inside banner */}
              <div className="flex items-center justify-between gap-3">
                <div className="flex items-center gap-2">
                  <span className="px-2.5 py-0.5 rounded-full bg-[#EFE6DC]/95 backdrop-blur-xs text-[#0F2A4A] text-[10px] font-black shadow-xs">
                    معهد أجا العالي للتدريب
                  </span>
                  <span className="text-[10px] text-[#E2B77D] font-bold hidden sm:inline">
                    {dept?.name} • كود: {exam.courseCode}
                  </span>
                </div>

                <div className="flex items-center gap-2">
                  {/* Standalone Page View Toggle Button */}
                  <button
                    onClick={() => setIsStandaloneView(!isStandaloneView)}
                    className="px-2.5 py-1 rounded-xl bg-white/90 hover:bg-white text-[#2B180D] text-[10px] font-bold flex items-center gap-1 backdrop-blur-xs transition-colors cursor-pointer shadow-xs"
                    title={isStandaloneView ? 'تصغير للشاشة العادية' : 'معاينة في صفحة ويب منفصلة بالكامل'}
                  >
                    {isStandaloneView ? <Minimize2 className="w-3 h-3" /> : <Maximize2 className="w-3 h-3" />}
                    <span>{isStandaloneView ? 'نافذة عادية' : 'صفحة ويب منفصلة'}</span>
                  </button>

                  <button
                    onClick={onClose}
                    className="p-1 rounded-lg bg-black/40 text-[#EBE3D7] hover:text-white hover:bg-black/60 transition-colors cursor-pointer"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
              </div>

              {/* Bottom: Exam Title & Key Details */}
              <div className="space-y-1">
                <h2 className="text-lg sm:text-xl md:text-2xl font-black text-[#FDFBF7] tracking-tight leading-snug drop-shadow-sm flex items-center gap-2">
                  <Award className="w-5 h-5 text-[#E2B77D] shrink-0" />
                  <span>{exam.title}</span>
                </h2>

                <div className="flex flex-wrap items-center gap-2 text-[11px] text-[#EBE3D7]">
                  <span className="font-semibold">المقرر: <strong className="text-[#E2B77D]">{exam.courseName}</strong></span>
                  <span>•</span>
                  <span>المستويات المستهدفة: <strong className="text-white font-bold">{formatExamLevelsFull(exam)}</strong></span>
                  <span>•</span>
                  <span>الدرجة الكلية: <strong className="text-[#E2B77D] font-mono">{exam.totalScore} درجة</strong></span>
                  <span>•</span>
                  <span>الأسئلة: <strong className="text-white font-bold">{totalQuestions} فقرة</strong></span>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Top Controls: Timer & Submitter selection */}
        <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-[#E6DACD] text-xs">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-[11px] text-[#7A6354] font-bold">اسم المختبر المسجل للدرجة:</span>
            <input
              type="text"
              value={traineeNameInput}
              disabled={isSubmitted}
              onChange={e => setTraineeNameInput(e.target.value)}
              placeholder="اسم المتدرب..."
              className="px-2.5 py-1 bg-white border border-[#D8C7B5] rounded-lg text-xs font-bold text-[#2B180D] focus:outline-none focus:border-[#8A5832] max-w-[180px]"
            />
            {roleMeta && (
              <span
                className={`text-[10px] font-bold px-2.5 py-1 rounded-lg border inline-flex items-center gap-1 ${roleMeta.badgeClass}`}
              >
                <ShieldCheck className="w-3 h-3" />
                <span>الدور: {roleMeta.label}</span>
              </span>
            )}
            <span className="text-[10px] font-bold px-2.5 py-1 rounded-lg bg-[#FAF0E4] text-[#8A5832] border border-[#E0CEBA] inline-flex items-center gap-1">
              <Repeat className="w-3 h-3" />
              <span>
                {submittedRecord?.attemptNumber
                  ? `المحاولة #${submittedRecord.attemptNumber}`
                  : `المحاولة #${attemptAllowance.usedAttempts + 1}`}
              </span>
            </span>
          </div>

          <div className="flex items-center gap-3">
            {/* Live Countdown Timer */}
            {!isSubmitted && !isTraineeLockedByFutureDate && (
              <div className="flex items-center gap-1.5 px-3 py-1 rounded-xl bg-[#EFE4D6] border border-[#D5C2AE] text-[#5C3A21] font-mono text-sm font-bold shadow-xs">
                <Clock className="w-4 h-4 text-[#8A5832]" />
                <span>{formatTime(timeLeftSeconds)}</span>
              </div>
            )}
            <span className="text-[10px] text-[#7A6354]">
              {isTraineeLockedByFutureDate
                ? `يُفتح بداية من ${scheduleStatus.formattedStartDate}`
                : isSubmitted
                ? 'تم إغلاق المحاولة وتسليم النتيجة'
                : `المتبقي من الوقت المحدد (${exam.durationMinutes} دقيقة)`}
            </span>
          </div>
        </div>

        {/* Success Alert Banner when grade is saved to database */}
        {saveSuccessNotification && (
          <div className="my-3 p-3.5 rounded-2xl bg-[#EBF3EC] border border-[#588157]/40 text-[#2C4A32] flex flex-wrap items-center justify-between gap-2 shadow-xs animate-in fade-in duration-300">
            <div className="flex items-center gap-2 text-xs font-bold">
              <CheckCircle2 className="w-5 h-5 text-[#3A5A40] shrink-0" />
              <span>
                {surveySavedBanner
                  ? `تم تسليم الاختبار بنجاح وحفظ الدرجة (${result.earned} من ${exam.totalScore}) ونتيجة استطلاع آراء المتدربين بقاعدة البيانات باسم (${traineeNameInput})!`
                  : `تم تسليم الاختبار بنجاح وحفظ الدرجة (${result.earned} من ${exam.totalScore}) بسجل قاعدة البيانات المركزية باسم (${traineeNameInput})!`}
              </span>
            </div>
            <span className="text-[10px] px-2.5 py-1 rounded-lg bg-white border border-[#588157]/30 text-[#3A5A40] font-black">
              {surveySavedBanner ? 'الاختبار + الاستطلاع محفوظان ✓' : 'محفوظ في قاعدة البيانات ✓'}
            </span>
          </div>
        )}

        {/* Exam Body: Scheduled Lock OR Active Test OR Results Screen */}
        <div className="flex-1 overflow-y-auto py-3 pr-1">
          {isTraineeLockedByFutureDate ? (
            <div className="my-8 p-8 rounded-3xl bg-sky-50 border border-sky-200 text-center space-y-3 max-w-lg mx-auto">
              <div className="w-14 h-14 rounded-2xl bg-sky-100 text-sky-800 flex items-center justify-center mx-auto">
                <Lock className="w-7 h-7" />
              </div>
              <h3 className="text-base font-black text-[#0F2A4A]">
                هذا الاختبار مجدول لتاريخ قادم
              </h3>
              <p className="text-xs text-sky-900 leading-relaxed">
                الاختبار منشور ومرئي في جدولك التدريبي، وسيصبح متاحاً للتقديم والإجابة تلقائياً بداية من:{' '}
                <strong className="block mt-1 text-sm text-[#8A5832]">
                  {scheduleStatus.formattedStartDate}
                </strong>
              </p>
            </div>
          ) : !isSubmitted ? (
            <div className="space-y-4">
              {/* Question Navigation Pills (Green = Answered, Dark = Current Unanswered, Neutral = Unanswered) */}
              <div className="space-y-2 pb-2.5 border-b border-[#E6DACD]">
                <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
                  <span className="font-bold text-[#4B3425]">
                    تقدم الإجابة:{' '}
                    <strong className="text-[#2E7D32] tabular-nums">
                      {exam.questions.filter(isQuestionAnswered).length} / {totalQuestions}
                    </strong>{' '}
                    أسئلة مجاب عنها
                  </span>
                  <div className="flex flex-wrap items-center gap-3 text-[10px] font-bold text-[#6D5545]">
                    <span className="inline-flex items-center gap-1 text-[#2E7D32]">
                      <span className="w-2.5 h-2.5 rounded-full bg-[#2E7D32] inline-block" />
                      <span>تمت الإجابة (أخضر)</span>
                    </span>
                    <span className="inline-flex items-center gap-1">
                      <span className="w-2.5 h-2.5 rounded-full bg-[#F4EDE4] border border-[#CBB7A2] inline-block" />
                      <span>لم يُجب بعد</span>
                    </span>
                  </div>
                </div>

                <div className="flex flex-wrap gap-1.5">
                  {exam.questions.map((q, idx) => {
                    const isAnswered = isQuestionAnswered(q);
                    const isCurrent = idx === currentQIndex;

                    return (
                      <button
                        key={q.id}
                        type="button"
                        onClick={() => setCurrentQIndex(idx)}
                        className={`relative min-w-9 h-9 px-2 rounded-xl text-xs font-black transition-all cursor-pointer flex items-center justify-center gap-1 ${
                          isAnswered && isCurrent
                            ? 'bg-[#2E7D32] text-white border border-[#1B5E20] ring-2 ring-[#3E2718] ring-offset-1 shadow-sm'
                            : isAnswered
                            ? 'bg-[#2E7D32] text-white border border-[#1B5E20] shadow-xs hover:bg-[#1B5E20]'
                            : isCurrent
                            ? 'bg-[#3E2718] text-[#FAF7F2] ring-2 ring-[#C89D66] shadow-xs'
                            : 'bg-[#F4EDE4] text-[#6D5545] border border-[#DDD0C0] hover:border-[#8A5832]'
                        }`}
                        title={isAnswered ? `سؤال ${idx + 1} (تمت الإجابة)` : `سؤال ${idx + 1} (لم تتم الإجابة بعد)`}
                      >
                        {isAnswered && <Check className="w-3 h-3 stroke-[3] shrink-0" />}
                        <span className="tabular-nums">{idx + 1}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Current Question Card */}
              {currentQuestion && (
                <div className="p-5 rounded-2xl bg-white border border-[#DDD0C0] space-y-4 text-xs shadow-xs">
                  <div className="flex flex-wrap items-center justify-between gap-2 text-[#7A6354]">
                    <div className="flex items-center gap-2">
                      <span className="font-bold text-[#8A5832] text-sm">
                        السؤال {currentQIndex + 1} من {totalQuestions}
                      </span>
                      <span className="text-[11px] font-semibold text-[#5C4535]">
                        ·{' '}
                        {currentQuestion.type === 'mcq'
                          ? 'اختيار من متعدد'
                          : currentQuestion.type === 'true_false'
                          ? 'صواب / خطأ'
                          : currentQuestion.essayGradingMode === 'auto'
                          ? 'سؤال مقالي (تصحيح ذاتي آلي)'
                          : 'سؤال مقالي (تصحيح يدوي)'}
                      </span>
                    </div>
                    <span className="font-bold text-[#3E2718] tabular-nums px-2.5 py-0.5 rounded-lg bg-[#FAF7F2] border border-[#E0D5C7]">
                      الدرجة: {currentQuestion.score} درجات
                    </span>
                  </div>

                  {/* Question text (supports mixed Arabic text & KaTeX math equations) */}
                  <div className="text-sm md:text-base font-bold text-[#2B180D] leading-relaxed">
                    <MathText text={currentQuestion.text} />
                  </div>

                  {/* Attached Question Images (1 or more, uncropped with zoom lightbox) */}
                  {(() => {
                    const qImages = getQuestionImages(currentQuestion);
                    if (qImages.length === 0) return null;
                    return (
                      <div
                        className={`grid gap-3 ${
                          qImages.length === 1
                            ? 'grid-cols-1 max-w-xl mx-auto'
                            : 'grid-cols-1 sm:grid-cols-2'
                        }`}
                      >
                        {qImages.map((img, imgIdx) => (
                          <div
                            key={img.id || imgIdx}
                            className="group relative rounded-2xl overflow-hidden border border-[#D8C7B5] bg-[#FAF7F2] shadow-xs"
                          >
                            <div
                              className="relative flex items-center justify-center bg-[#F6F1EA] p-2 cursor-zoom-in"
                              onClick={() => setZoomedImage(img)}
                            >
                              <img
                                src={img.url}
                                alt={img.caption || `صورة توضيحية للسؤال ${currentQIndex + 1}`}
                                className="w-full max-h-72 object-contain rounded-lg"
                              />
                              <button
                                type="button"
                                onClick={e => {
                                  e.stopPropagation();
                                  setZoomedImage(img);
                                }}
                                className="absolute bottom-3 left-3 px-2.5 py-1 rounded-lg bg-black/65 hover:bg-black/80 text-white text-[10px] font-bold flex items-center gap-1 opacity-85 group-hover:opacity-100 transition-opacity cursor-pointer"
                                title="تكبير الصورة للمعاينة الدقيقة"
                              >
                                <ZoomIn className="w-3.5 h-3.5" />
                                <span>تكبير</span>
                              </button>
                            </div>
                            {img.caption && (
                              <div className="p-2 text-center text-[11px] font-semibold text-[#5C3A21] border-t border-[#E6DACD] bg-[#F6F1EA]">
                                {img.caption}
                              </div>
                            )}
                          </div>
                        ))}
                      </div>
                    );
                  })()}

                  {/* Answer Area: Essay OR MCQ / True-False */}
                  {currentQuestion.type === 'essay' ? (
                    <div className="space-y-3 pt-2">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <label className="font-bold text-xs text-[#2B180D] flex items-center gap-1.5">
                          <FileText className="w-4 h-4 text-[#8A5832]" />
                          <span>اكتب إجابتك المقالية بالتفصيل:</span>
                        </label>

                        <button
                          type="button"
                          onClick={() => setIsEssayMathOpen(true)}
                          className="px-3 py-1 rounded-lg bg-[#EBF0F7] hover:bg-[#DCE6F3] text-[#1E3A5F] border border-[#C6D5E8] text-[11px] font-bold flex items-center gap-1 cursor-pointer"
                        >
                          <Sigma className="w-3.5 h-3.5" />
                          <span>إدراج معادلة رياضية في الإجابة</span>
                        </button>
                      </div>

                      <textarea
                        ref={essayTextareaRef}
                        rows={6}
                        value={
                          typeof answers[currentQuestion.id] === 'string'
                            ? (answers[currentQuestion.id] as string)
                            : ''
                        }
                        onChange={e => handleEssayChange(e.target.value)}
                        placeholder="اكتب إجابتك المقالية هنا بوضوح... يمكنك تضمين خطوات الحل الرياضي أو المعادلات باستخدام الزر أعلاه."
                        className="w-full p-3.5 rounded-2xl bg-[#FAF7F2] border border-[#D8C7B5] focus:border-[#8A5832] focus:bg-white focus:outline-none text-xs sm:text-sm text-[#2B180D] leading-relaxed"
                      />

                      <div className="flex items-center justify-between text-[11px] text-[#7A6354] tabular-nums">
                        <span>
                          عدد الكلمات:{' '}
                          <strong className="text-[#2B180D]">
                            {typeof answers[currentQuestion.id] === 'string' &&
                            (answers[currentQuestion.id] as string).trim()
                              ? (answers[currentQuestion.id] as string).trim().split(/\s+/).length
                              : 0}
                          </strong>
                        </span>
                        <span>
                          عدد الأحرف:{' '}
                          <strong className="text-[#2B180D]">
                            {typeof answers[currentQuestion.id] === 'string'
                              ? (answers[currentQuestion.id] as string).length
                              : 0}
                          </strong>
                        </span>
                      </div>

                      {typeof answers[currentQuestion.id] === 'string' &&
                        containsMathDelimiters(answers[currentQuestion.id] as string) && (
                          <div className="p-3 rounded-xl bg-[#FAF7F2] border border-[#D8C7B5] space-y-1">
                            <span className="text-[10px] font-bold text-[#8A5832] block">
                              معاينة المعادلات في إجابتك:
                            </span>
                            <div className="text-xs sm:text-sm text-[#2B180D]">
                              <MathText text={answers[currentQuestion.id] as string} />
                            </div>
                          </div>
                        )}
                    </div>
                  ) : (
                    <div
                      className={`pt-2 ${
                        currentQuestion.type === 'true_false'
                          ? 'grid grid-cols-1 sm:grid-cols-2 gap-3'
                          : 'space-y-2.5'
                      }`}
                    >
                      {(currentQuestion.options ||
                        (currentQuestion.type === 'true_false' ? ['صواب', 'خطأ'] : [])
                      ).map((option, optIdx) => {
                        const isSelected = answers[currentQuestion.id] === optIdx;
                        const optImg = currentQuestion.optionImages?.[optIdx]?.trim();

                        return (
                          <div
                            key={optIdx}
                            role="button"
                            tabIndex={0}
                            onClick={() => handleSelectAnswer(optIdx)}
                            onKeyDown={e => {
                              if (e.key === 'Enter' || e.key === ' ') {
                                e.preventDefault();
                                handleSelectAnswer(optIdx);
                              }
                            }}
                            className={`w-full text-right p-3.5 rounded-xl border text-xs font-semibold transition-all flex flex-col gap-2.5 cursor-pointer ${
                              isSelected
                                ? 'bg-[#EFE4D6] border-[#8A5832] text-[#2B180D] shadow-xs ring-1 ring-[#8A5832]/30'
                                : 'bg-[#FAF7F2] border-[#E0D5C7] text-[#4A3222] hover:border-[#8A5832] hover:bg-[#F4ECE2]'
                            }`}
                          >
                            <div className="flex items-center justify-between gap-3">
                              <div className="flex items-center gap-3">
                                <span
                                  className={`w-6 h-6 rounded-full border flex items-center justify-center text-xs font-bold shrink-0 ${
                                    isSelected
                                      ? 'border-[#8A5832] bg-[#3E2718] text-[#FAF7F2]'
                                      : 'border-[#CBB7A2] text-[#7A6354]'
                                  }`}
                                >
                                  {currentQuestion.type === 'true_false'
                                    ? optIdx === 0
                                      ? '✓'
                                      : '✗'
                                    : String.fromCharCode(65 + optIdx)}
                                </span>
                                <span className="text-xs sm:text-sm">
                                  <MathText text={option} />
                                </span>
                              </div>

                              {isSelected && (
                                <CheckCircle2 className="w-5 h-5 text-[#8A5832] shrink-0" />
                              )}
                            </div>

                            {optImg && (
                              <div className="pr-9">
                                <div className="relative inline-flex items-center justify-center rounded-xl border border-[#D8C7B5] bg-white p-1.5 group">
                                  <img
                                    src={optImg}
                                    alt={`صورة الخيار ${String.fromCharCode(65 + optIdx)}: ${option}`}
                                    className="max-h-40 max-w-full sm:max-w-xs object-contain rounded-lg"
                                  />
                                  <button
                                    type="button"
                                    onClick={e => {
                                      e.stopPropagation();
                                      setZoomedImage({
                                        id: `opt-zoom-${currentQuestion.id}-${optIdx}`,
                                        url: optImg,
                                        caption: `صورة الإجابة (${String.fromCharCode(65 + optIdx)}): ${option}`
                                      });
                                    }}
                                    className="absolute bottom-2 left-2 px-2 py-0.5 rounded-md bg-black/65 hover:bg-black/80 text-white text-[10px] font-bold flex items-center gap-1 opacity-85 group-hover:opacity-100 transition-opacity cursor-pointer"
                                    title="تكبير صورة الإجابة"
                                  >
                                    <ZoomIn className="w-3 h-3" />
                                    <span>تكبير</span>
                                  </button>
                                </div>
                              </div>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              )}
            </div>
          ) : (
            /* Results Screen */
            <div className="space-y-5 text-center py-2">
              <div className="inline-flex p-4 rounded-full bg-[#FAF7F2] border border-[#E0D5C7] shadow-xs">
                {result.isPendingManual ? (
                  <Clock className="w-14 h-14 text-[#8A5832]" />
                ) : result.isPassed ? (
                  <CheckCircle2 className="w-14 h-14 text-emerald-700" />
                ) : (
                  <XCircle className="w-14 h-14 text-rose-700" />
                )}
              </div>

              <div>
                <h4 className="text-xl font-bold text-[#2B180D] mb-1">
                  {result.isPendingManual
                    ? 'تم استلام إجاباتك وبانتظار تصحيح الأسئلة المقالية'
                    : result.isPassed
                    ? 'تهانينا! تم اجتياز الاختبار بنجاح'
                    : 'لم يتم تحقيق درجة الاجتياز المطلوبة'}
                </h4>
                <p className="text-xs text-[#7A6354]">
                  {result.isPendingManual
                    ? `تم حفظ إجاباتك في قاعدة البيانات باسم (${traineeNameInput}). درجتك المبدئية من الأسئلة الموضوعية: ${result.autoEarned} / ${result.autoMaxScore} درجة، وتبقى ${result.essayMaxScore} درجة للأسئلة المقالية يعتمدها المدرب.`
                    : `تم حفظ وتوثيق النتيجة تلقائياً في قاعدة بيانات معهد أجا للمتدرب: ${traineeNameInput}`}
                </p>
              </div>

              {/* Grade details KPIs */}
              <div className="grid grid-cols-3 gap-3 max-w-md mx-auto">
                <div className="p-3.5 bg-white border border-[#E0D5C7] rounded-2xl shadow-xs">
                  <div className="text-[11px] text-[#7A6354] font-bold">
                    {result.isPendingManual ? 'الدرجة التلقائية المبدئية' : 'الدرجة المكتسبة'}
                  </div>
                  <div className="text-2xl font-black text-[#8A5832] tabular-nums mt-1">
                    {submittedRecord && !result.isPendingManual && submittedRecord.examScore !== undefined
                      ? `${submittedRecord.examScore} / 60`
                      : `${result.earned} / ${exam.totalScore}`}
                  </div>
                </div>

                <div className="p-3.5 bg-white border border-[#E0D5C7] rounded-2xl shadow-xs">
                  <div className="text-[11px] text-[#7A6354] font-bold">النسبة المئوية</div>
                  <div className="text-2xl font-black text-[#2B180D] tabular-nums mt-1">
                    {result.isPendingManual ? `${result.percentage}%*` : `${result.percentage}%`}
                  </div>
                </div>

                <div className="p-3.5 bg-white border border-[#E0D5C7] rounded-2xl shadow-xs">
                  <div className="text-[11px] text-[#7A6354] font-bold">الحالة المعتمدة</div>
                  <div
                    className={`text-sm sm:text-base font-black mt-1.5 ${
                      result.isPendingManual
                        ? 'text-[#8A5832]'
                        : result.isPassed
                        ? 'text-emerald-700'
                        : 'text-rose-700'
                    }`}
                  >
                    {result.isPendingManual
                      ? 'قيد التصحيح'
                      : result.isPassed
                      ? 'ناجح ✓'
                      : 'راسب ✗'}
                  </div>
                </div>
              </div>

              {submittedRecord?.trainerFeedback && (
                <div className="max-w-xl mx-auto p-3.5 rounded-2xl bg-[#FAF0E4] border border-[#E0CEBA] text-right text-xs text-[#3E2718]">
                  <div className="font-bold text-[#8A5832] mb-1">ملاحظات المدرب على التقييم:</div>
                  <p className="leading-relaxed">{submittedRecord.trainerFeedback}</p>
                </div>
              )}

              {/* Review answers detail */}
              <div className="text-right space-y-3 pt-4 border-t border-[#E6DACD]">
                <h5 className="font-bold text-[#2B180D] text-xs flex items-center justify-between">
                  <span>مراجعة الإجابات وتوزيع الدرجات:</span>
                  <span className="text-[11px] text-[#7A6354]">
                    ({exam.questions.filter(isQuestionAnswered).length} إجابات مسجلة)
                  </span>
                </h5>

                <div className="space-y-2 max-h-64 overflow-y-auto pr-1">
                  {exam.questions.map((q, idx) => {
                    const userAns = answers[q.id];

                    if (q.type === 'essay') {
                      const essayScoreAwarded =
                        submittedRecord?.essayGrades?.[q.id] ??
                        result.computedEssayGrades[q.id];
                      const isGraded = typeof essayScoreAwarded === 'number';
                      const isAutoEssay = q.essayGradingMode === 'auto';
                      const traineeText =
                        typeof userAns === 'string' && userAns.trim()
                          ? userAns
                          : 'لم يتم كتابة إجابة مقالية';

                      return (
                        <div
                          key={q.id}
                          className="p-3.5 rounded-xl border bg-[#FAF7F2] border-[#D8C7B5] text-[#2B180D] text-xs shadow-xs space-y-2"
                        >
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <div className="flex flex-wrap items-center gap-1.5 font-bold">
                              <span>
                                س {idx + 1} (مقالي): <MathText text={q.text} />
                              </span>
                              <span
                                className={`text-[10px] px-2 py-0.5 rounded border font-bold inline-flex items-center gap-1 ${
                                  isAutoEssay
                                    ? 'bg-[#EBF3EC] text-[#2C4A32] border-[#C5DEC9]'
                                    : 'bg-[#EBF0F7] text-[#1E3A5F] border-[#C6D5E8]'
                                }`}
                              >
                                {isAutoEssay && <Cpu className="w-3 h-3" />}
                                <span>{isAutoEssay ? 'تصحيح ذاتي آلي' : 'تصحيح يدوي'}</span>
                              </span>
                            </div>
                            <span className="font-bold tabular-nums shrink-0 text-[#8A5832]">
                              {isGraded
                                ? `${essayScoreAwarded} / ${q.score}`
                                : `قيد التصحيح (${q.score} درجات)`}
                            </span>
                          </div>

                          <div className="p-2.5 rounded-lg bg-white border border-[#E6DACD]">
                            <div className="text-[10px] font-bold text-[#7A6354] mb-1">
                              إجابتك المكتوبة:
                            </div>
                            <div className="text-xs text-[#2B180D] leading-relaxed">
                              <MathText text={traineeText} />
                            </div>
                          </div>

                          {typeof q.correctAnswer === 'string' && q.correctAnswer.trim() && (
                            <div className="p-2.5 rounded-lg bg-[#EBF3EC]/60 border border-[#C5DEC9]">
                              <div className="text-[10px] font-bold text-[#3A5A40] mb-1">
                                الإجابة النموذجية الإرشادية:
                              </div>
                              <div className="text-xs text-[#2C4A32] leading-relaxed">
                                <MathText text={q.correctAnswer} />
                              </div>
                            </div>
                          )}

                          {q.modelAnswerImage && (
                            <img
                              src={q.modelAnswerImage}
                              alt="صورة الحل النموذجي"
                              onClick={() =>
                                setZoomedImage({
                                  id: `review-model-${q.id}`,
                                  url: q.modelAnswerImage!,
                                  caption: `صورة الحل النموذجي - س ${idx + 1}`
                                })
                              }
                              className="w-24 h-16 object-contain rounded-lg border border-black/15 bg-white cursor-zoom-in"
                            />
                          )}

                          {q.explanation && (
                            <div className="text-[10px] text-[#7A6354]">
                              توضيح: <MathText text={q.explanation} />
                            </div>
                          )}
                        </div>
                      );
                    }

                    const isCorrect = userAns === q.correctAnswer;
                    const resolvedOptions =
                      q.options || (q.type === 'true_false' ? ['صواب', 'خطأ'] : undefined);

                    return (
                      <div
                        key={q.id}
                        className={`p-3 rounded-xl border text-xs shadow-xs ${
                          isCorrect
                            ? 'bg-[#EBF3EC] border-[#C5DEC9] text-[#2C4A32]'
                            : 'bg-[#FDF0EE] border-[#F2C4BE] text-[#6B2820]'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2 mb-1">
                          <span className="font-bold">
                            س {idx + 1}: <MathText text={q.text} />
                          </span>
                          <span className="font-bold tabular-nums shrink-0">
                            {isCorrect ? `+${q.score}` : '0'} / {q.score}
                          </span>
                        </div>
                        <div className="text-[11px] opacity-90 font-medium space-y-1.5">
                          <div>
                            الإجابة الصحيحة:{' '}
                            <strong>
                              <MathText
                                text={
                                  resolvedOptions
                                    ? resolvedOptions[Number(q.correctAnswer)]
                                    : q.correctAnswer
                                }
                              />
                            </strong>
                          </div>
                          {q.optionImages?.[Number(q.correctAnswer)] && (
                            <img
                              src={q.optionImages[Number(q.correctAnswer)]}
                              alt="صورة الإجابة الصحيحة"
                              onClick={() =>
                                setZoomedImage({
                                  id: `review-opt-${q.id}`,
                                  url: q.optionImages![Number(q.correctAnswer)],
                                  caption: `صورة الإجابة الصحيحة - س ${idx + 1}`
                                })
                              }
                              className="w-20 h-14 object-contain rounded-lg border border-black/15 bg-white/90 cursor-zoom-in"
                            />
                          )}
                        </div>
                        {getQuestionImages(q).length > 0 && (
                          <div className="flex flex-wrap gap-1.5 mt-2">
                            {getQuestionImages(q).map(img => (
                              <img
                                key={img.id}
                                src={img.url}
                                alt={img.caption || 'صورة السؤال'}
                                onClick={() => setZoomedImage(img)}
                                className="w-14 h-10 object-contain rounded-lg border border-black/10 bg-white/80 cursor-zoom-in"
                              />
                            ))}
                          </div>
                        )}
                        {q.explanation && (
                          <div className="text-[10px] text-[#7A6354] mt-1">
                            توضيح: <MathText text={q.explanation} />
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Footer Navigation & Submit Actions */}
        <div className="pt-3 border-t border-[#E6DACD] flex items-center justify-between mt-2">
          {isTraineeLockedByFutureDate ? (
            <div className="w-full flex justify-end">
              <button
                type="button"
                onClick={onClose}
                className="px-6 py-2 rounded-xl bg-[#3E2718] hover:bg-[#2B180D] text-[#FAF7F2] font-bold text-xs cursor-pointer shadow-md transition-all"
              >
                إغلاق والعودة لقائمة الاختبارات
              </button>
            </div>
          ) : !isSubmitted ? (
            <>
              <button
                type="button"
                disabled={currentQIndex === 0}
                onClick={() => setCurrentQIndex(prev => prev - 1)}
                className="px-4 py-2 rounded-xl bg-[#EDE3D6] hover:bg-[#E2D5C7] disabled:opacity-40 text-[#4A3222] font-bold text-xs cursor-pointer transition-colors"
              >
                السابق
              </button>

              <div className="flex items-center gap-2">
                {currentQIndex < totalQuestions - 1 && (
                  <button
                    type="button"
                    onClick={() => setCurrentQIndex(prev => prev + 1)}
                    className="px-5 py-2 rounded-xl bg-[#3E2718] hover:bg-[#2B180D] text-[#FAF7F2] font-bold text-xs cursor-pointer shadow-md transition-all"
                  >
                    السؤال التالي
                  </button>
                )}
                <button
                  type="button"
                  onClick={handleSubmit}
                  className={`px-5 py-2 rounded-xl font-black text-xs flex items-center gap-2 cursor-pointer shadow-md transition-all ${
                    currentQIndex === totalQuestions - 1
                      ? 'bg-gradient-to-r from-[#3A5A40] to-[#2D4632] hover:from-[#2D4632] hover:to-[#1E3022] text-[#FAF7F2] px-6 py-2.5'
                      : 'bg-[#EBF3EC] hover:bg-[#DCEBDD] text-[#2C4A32] border border-[#588157]/40'
                  }`}
                >
                  <Send className="w-3.5 h-3.5" />
                  <span>
                    {currentQIndex === totalQuestions - 1
                      ? 'إنهاء وتسليم الاختبار وحفظ الدرجة'
                      : 'تسليم الاختبار'}
                  </span>
                </button>
              </div>
            </>
          ) : (
            <div className="w-full flex items-center justify-between gap-3">
              {(currentUser.role !== 'trainee' || attemptAllowance.canStartAttempt) ? (
                <button
                  type="button"
                  onClick={handleRestartExam}
                  className="px-4 py-2 rounded-xl bg-[#EDE3D6] hover:bg-[#E2D5C7] text-[#4A3222] font-bold text-xs flex items-center gap-1.5 cursor-pointer transition-colors"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span>
                    {currentUser.role === 'trainee'
                      ? `إعادة الاختبار (بدء المحاولة #${attemptAllowance.usedAttempts + 1})`
                      : 'إعادة خوض الاختبار للتجربة'}
                  </span>
                </button>
              ) : (
                <div className="text-[11px] font-bold text-[#7A6354]">
                  {attemptAllowance.statusText}
                </div>
              )}

              <button
                type="button"
                onClick={onClose}
                className="px-6 py-2 rounded-xl bg-[#3E2718] hover:bg-[#2B180D] text-[#FAF7F2] font-bold text-xs cursor-pointer shadow-md transition-all"
              >
                إغلاق والعودة لقائمة الاختبارات والنتائج
              </button>
            </div>
          )}
        </div>
      </div>

      {isStandaloneView && (
        <div className="text-center py-3 text-xs text-[#7B6353] border-t border-[#DDD0C0] bg-[#FAF7F2]">
          معهد أجا العالي للتدريب • الإدارة العامة للمناهج والاختبارات • بيئة الاختبارات الرقمية الذكية
        </div>
      )}

      {/* Zoom Lightbox Modal for inspecting fine diagram details */}
      {zoomedImage && (
        <div
          className="fixed inset-0 z-[70] bg-black/85 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={() => setZoomedImage(null)}
        >
          <div
            className="relative max-w-4xl w-full bg-[#FAF7F2] rounded-2xl overflow-hidden border border-[#DDD0C0] shadow-2xl"
            onClick={e => e.stopPropagation()}
          >
            <div className="flex items-center justify-between px-4 py-3 border-b border-[#E6DACD] bg-white">
              <span className="text-xs font-bold text-[#2B180D]">
                {zoomedImage.caption || 'معاينة صورة السؤال بالحجم الكامل'}
              </span>
              <button
                type="button"
                onClick={() => setZoomedImage(null)}
                className="p-1.5 rounded-lg text-[#7A6354] hover:text-[#2B180D] hover:bg-[#EFE4D6] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-4 flex items-center justify-center bg-[#F6F1EA] max-h-[82vh]">
              <img
                src={zoomedImage.url}
                alt={zoomedImage.caption || 'صورة السؤال'}
                className="max-w-full max-h-[74vh] object-contain rounded-lg"
              />
            </div>
          </div>
        </div>
      )}

      {/* Math Equation Modal for Essay Responses */}
      <MathEquationModal
        isOpen={isEssayMathOpen}
        targetLabel="الإجابة المقالية"
        onClose={() => setIsEssayMathOpen(false)}
        onInsert={handleInsertMathIntoEssay}
      />

      {/* Incomplete Exam Submission Warning Modal (In-App Alert) */}
      {unansweredWarningIndices && unansweredWarningIndices.length > 0 && (
        <div
          className="fixed inset-0 z-[75] bg-[#2B180D]/80 backdrop-blur-xs flex items-center justify-center p-4"
          dir="rtl"
        >
          <div className="bg-[#FAF7F2] border-2 border-amber-500/60 rounded-3xl max-w-md w-full p-6 shadow-2xl space-y-4 text-xs">
            <div className="flex items-start gap-3 pb-3 border-b border-[#E6DACD]">
              <div className="p-2.5 rounded-2xl bg-amber-100 text-amber-800 shrink-0">
                <AlertTriangle className="w-6 h-6" />
              </div>
              <div>
                <h4 className="font-black text-sm text-[#2B180D]">
                  تنبيه: توجد أسئلة لم تقم بالإجابة عنها!
                </h4>
                <p className="text-[11px] text-[#6B5344] mt-1 leading-relaxed">
                  لقد أجبت على{' '}
                  <strong className="text-[#2E7D32] tabular-nums">
                    {totalQuestions - unansweredWarningIndices.length}
                  </strong>{' '}
                  من أصل{' '}
                  <strong className="text-[#2B180D] tabular-nums">{totalQuestions}</strong> أسئلة، وما تزال{' '}
                  <strong className="text-amber-800 tabular-nums">
                    {unansweredWarningIndices.length}
                  </strong>{' '}
                  أسئلة بدون إجابة.
                </p>
              </div>
            </div>

            <div className="space-y-2">
              <div className="text-[11px] font-bold text-[#4B3425]">
                اضغط على رقم أي سؤال متبقٍ للانتقال إليه مباشرة واستكماله:
              </div>
              <div className="flex flex-wrap gap-1.5">
                {unansweredWarningIndices.map(qIdx => (
                  <button
                    key={qIdx}
                    type="button"
                    onClick={() => {
                      setCurrentQIndex(qIdx);
                      setUnansweredWarningIndices(null);
                    }}
                    className="px-3 py-1.5 rounded-xl bg-amber-50 hover:bg-amber-100 border border-amber-300 text-amber-900 font-bold text-xs cursor-pointer transition-colors"
                  >
                    سؤال {qIdx + 1}
                  </button>
                ))}
              </div>
            </div>

            <div className="flex flex-col sm:flex-row items-center gap-2 pt-2 border-t border-[#E6DACD]">
              <button
                type="button"
                onClick={() => {
                  setCurrentQIndex(unansweredWarningIndices[0]);
                  setUnansweredWarningIndices(null);
                }}
                className="w-full sm:flex-1 py-2.5 px-4 rounded-xl bg-[#3E2718] hover:bg-[#2B180D] text-[#FAF7F2] font-bold text-xs cursor-pointer shadow-sm"
              >
                العودة لاستكمال الأسئلة
              </button>
              <button
                type="button"
                onClick={() => requestFinalSubmit(false)}
                className="w-full sm:w-auto py-2.5 px-4 rounded-xl bg-amber-600 hover:bg-amber-700 text-white font-bold text-xs cursor-pointer"
              >
                {currentUser.role === 'trainee'
                  ? 'المتابعة لاستبيان التسليم رغم النقص'
                  : 'تسليم الاختبار الآن رغم النقص'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Mandatory Post-Exam Trainee Survey Modal */}
      {isSurveyRequiredOpen && (
        <TraineeSurveyModal
          isOpen={isSurveyRequiredOpen}
          exam={exam}
          departmentName={dept?.name || ''}
          defaultTrainerName={defaultTrainerName}
          traineeId={traineeIdInput || currentUser.id}
          traineeName={traineeNameInput || currentUser.name}
          traineeNationalId={currentUser.nationalId}
          isTimeExpired={isTimeExpiredForSurvey}
          onBackToExam={() => setIsSurveyRequiredOpen(false)}
          onCompleteSurvey={surveyData => finalizeExamSubmission(surveyData)}
        />
      )}
    </div>
  );
};
