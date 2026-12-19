import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Award,
  BarChart3,
  Calendar,
  CheckCircle2,
  Clock,
  Eye,
  EyeOff,
  FileCheck2,
  FileDown,
  FilePlus2,
  Filter,
  Globe,
  Image as ImageIcon,
  ImagePlus,
  Lock,
  Play,
  Repeat,
  RotateCcw,
  Search,
  ShieldCheck,
  Trash2,
  Users,
  X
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
import { Course, DepartmentId, Exam } from '../../types';
import {
  formatExamLevelsBadge,
  formatExamLevelsFull,
  getExamScheduleStatus,
  getExamTargetLevels,
  isExamAssignedToLevel
} from '../../utils/examAccess';
import { getQuestionImages } from '../../utils/imageUpload';
import {
  ALL_LEVELS,
  formatFullLevelLabel
} from '../../utils/levels';
import { downloadElementAsPdf } from '../../utils/pdfExport';
import {
  ADMIN_ONLY_EXAMS_DELETE_NOTICE,
  canBuildExams,
  canManageDepartment,
  isAdminUser,
  isExamVisibleToUser
} from '../../utils/permissions';
import { ExamSimulatorModal } from './ExamSimulatorModal';
import { ExamTraineeRolesModal } from './ExamTraineeRolesModal';
import { ExamWizardModal } from './ExamWizardModal';
import { ReuseExamModal } from './ReuseExamModal';

interface ExamsTabProps {
  departmentId: DepartmentId;
  focusedCourse?: Course | null;
  onClearFocusedCourse?: () => void;
  embedded?: boolean;
}

export const ExamsTab: React.FC<ExamsTabProps> = ({
  departmentId,
  focusedCourse = null,
  onClearFocusedCourse,
  embedded = false
}) => {
  const {
    exams,
    courses,
    departments,
    deleteExam,
    updateExam,
    currentUser,
    submissions,
    evaluationWorkflows
  } = useApp();

  const [searchTerm, setSearchTerm] = useState('');
  const [selectedLevel, setSelectedLevel] = useState<number | 'all'>('all');
  const [statusFilter, setStatusFilter] = useState<'all' | 'published' | 'draft'>('all');
  const [scheduleFilter, setScheduleFilter] = useState<'all' | 'available_now' | 'upcoming'>('all');
  const [nowMs, setNowMs] = useState<number>(() => Date.now());

  const [isWizardOpen, setIsWizardOpen] = useState(false);
  const [editingExam, setEditingExam] = useState<Exam | null>(null);
  const [wizardInitialStep, setWizardInitialStep] = useState<1 | 2 | 3>(1);
  const [simulatorExam, setSimulatorExam] = useState<Exam | null>(null);
  const [rolesModalExam, setRolesModalExam] = useState<Exam | null>(null);
  const [reuseModalExam, setReuseModalExam] = useState<Exam | null>(null);
  const [pendingDeleteExam, setPendingDeleteExam] = useState<Exam | null>(null);
  const [deleteExamPassword, setDeleteExamPassword] = useState('');
  const [deleteExamError, setDeleteExamError] = useState('');
  const [showDeleteExamPassword, setShowDeleteExamPassword] = useState(false);
  const [examsActionNotice, setExamsActionNotice] = useState('');
  const [isExportingPdf, setIsExportingPdf] = useState(false);
  const examsPdfRef = useRef<HTMLDivElement>(null);

  const isAdmin = isAdminUser(currentUser);
  const canBuild = canBuildExams(currentUser);

  useEffect(() => {
    const timer = setInterval(() => setNowMs(Date.now()), 30000);
    return () => clearInterval(timer);
  }, []);

  useEffect(() => {
    if (!examsActionNotice) return;
    const timer = window.setTimeout(() => setExamsActionNotice(''), 5000);
    return () => window.clearTimeout(timer);
  }, [examsActionNotice]);

  const openDeleteExamModal = (exam: Exam) => {
    if (!isAdmin) {
      setExamsActionNotice(ADMIN_ONLY_EXAMS_DELETE_NOTICE);
      return;
    }
    setPendingDeleteExam(exam);
    setDeleteExamPassword('');
    setDeleteExamError('');
    setShowDeleteExamPassword(false);
  };

  const closeDeleteExamModal = () => {
    setPendingDeleteExam(null);
    setDeleteExamPassword('');
    setDeleteExamError('');
    setShowDeleteExamPassword(false);
  };

  const handleConfirmDeleteExam = (e: React.FormEvent) => {
    e.preventDefault();
    if (!pendingDeleteExam) return;
    if (!isAdmin) {
      closeDeleteExamModal();
      setExamsActionNotice(ADMIN_ONLY_EXAMS_DELETE_NOTICE);
      return;
    }
    if (!deleteExamPassword.trim()) {
      setDeleteExamError('يرجى إدخال كلمة المرور المعتمدة لإتمام حذف الاختبار.');
      return;
    }
    const result = deleteExam(pendingDeleteExam.id, deleteExamPassword);
    if (!result.ok) {
      setDeleteExamError(
        result.error || 'كلمة المرور غير صحيحة. لا يمكن حذف الاختبار.'
      );
      return;
    }
    const deletedTitle = pendingDeleteExam.title;
    closeDeleteExamModal();
    setExamsActionNotice(`تم حذف الاختبار (${deletedTitle}) بنجاح.`);
  };

  const currentDept = departments.find(d => d.id === departmentId);

  // Strictly show ONLY exams belonging to this designated department and allowed for this trainer specialization
  const visiblePool = exams.filter(
    e =>
      e.status !== 'archived' &&
      e.departmentId === departmentId &&
      isExamVisibleToUser(currentUser, e, courses)
  );

  const filteredExams = visiblePool.filter(exam => {
    if (focusedCourse) {
      const targetCode = focusedCourse.code.trim().toUpperCase();
      const targetName = focusedCourse.nameAr.trim();
      const examCode = (exam.courseCode || '').trim().toUpperCase();
      const examCourseName = (exam.courseName || '').trim();
      if (examCode !== targetCode && examCourseName !== targetName) {
        return false;
      }
    }

    const matchesSearch =
      exam.title.toLowerCase().includes(searchTerm.toLowerCase()) ||
      exam.courseName.toLowerCase().includes(searchTerm.toLowerCase()) ||
      exam.courseCode.toLowerCase().includes(searchTerm.toLowerCase());

    const matchesLevel =
      selectedLevel === 'all' || isExamAssignedToLevel(exam, selectedLevel);
    const isDraft = exam.status === 'draft';
    const matchesStatus =
      statusFilter === 'all' ||
      (statusFilter === 'draft' && isDraft) ||
      (statusFilter === 'published' && !isDraft);

    const schedule = getExamScheduleStatus(exam, nowMs);
    const matchesSchedule =
      scheduleFilter === 'all' ||
      (scheduleFilter === 'available_now' && schedule.isAvailableNow) ||
      (scheduleFilter === 'upcoming' && schedule.isFutureScheduled);

    return matchesSearch && matchesLevel && matchesStatus && matchesSchedule;
  });

  const canManageActiveDept = canManageDepartment(currentUser, departmentId);
  const isTrainerOrAdmin = currentUser.role === 'trainer' || currentUser.role === 'admin';

  const upcomingCount = visiblePool.filter(
    e => e.status === 'published' && getExamScheduleStatus(e, nowMs).isFutureScheduled
  ).length;
  const availableNowCount = visiblePool.filter(
    e => e.status === 'published' && getExamScheduleStatus(e, nowMs).isAvailableNow
  ).length;

  const draftCount = visiblePool.filter(e => e.status === 'draft').length;

  const scheduleBreakdown = useMemo(() => {
    return [
      { name: 'متاح الآن', value: availableNowCount, color: '#3A5A40' },
      { name: 'تاريخ قادم', value: upcomingCount, color: '#0284C7' },
      { name: 'مسودة', value: draftCount, color: '#D97706' }
    ].filter(item => item.value > 0);
  }, [availableNowCount, upcomingCount, draftCount]);

  const examMetricsData = useMemo(() => {
    return filteredExams.slice(0, 10).map(ex => ({
      name: ex.courseCode || ex.title.slice(0, 12),
      questions: ex.questions.length,
      totalScore: ex.totalScore,
      attempts: submissions.filter(s => s.examId === ex.id).length
    }));
  }, [filteredExams, submissions]);

  const handleExportExamsPdf = async () => {
    if (!examsPdfRef.current || isExportingPdf) return;
    setIsExportingPdf(true);
    try {
      await downloadElementAsPdf({
        element: examsPdfRef.current,
        fileName: `سجل_الاختبارات_${currentDept?.name || departmentId}_${new Date()
          .toISOString()
          .slice(0, 10)}.pdf`,
        backgroundColor: '#ffffff'
      });
    } finally {
      setIsExportingPdf(false);
    }
  };

  return (
    <div className="space-y-6 text-[#2C1D11]" dir="rtl">
      <div ref={examsPdfRef} className="space-y-5">
        {/* Top Header */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h3 className="text-base font-bold text-[#2B180D] flex items-center gap-2">
              <FileCheck2 className="w-4 h-4 text-[#8A5832]" />
              <span>
                {embedded
                  ? `سجل الاختبارات وبنوك الأسئلة بالقسم (${filteredExams.length})`
                  : `سجل الاختبارات الرقمية المتاحة والقادمة (${filteredExams.length})`}
              </span>
            </h3>
            <p className="text-xs text-[#6B5344] mt-0.5">
              تظهر هنا اختبارات قسم {currentDept?.name || ''} المخصصة فقط (بتواريخ سابقة وحالية وقادمة) ولا تظهر لبقية الأقسام الأخرى.
            </p>
          </div>

          <div className="no-print flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              disabled={isExportingPdf}
              onClick={handleExportExamsPdf}
              className="px-3.5 py-2.5 rounded-xl bg-white hover:bg-[#FAF0E4] disabled:opacity-45 border border-[#D8C7B5] text-[#3E2718] font-bold text-xs flex items-center gap-1.5 shadow-xs cursor-pointer transition-all"
            >
              <FileDown className="w-4 h-4 text-[#8A5832]" />
              <span>{isExportingPdf ? 'جاري التصدير...' : 'تصدير PDF'}</span>
            </button>

            {canManageActiveDept && canBuild && (
              <button
                type="button"
                onClick={() => {
                  setEditingExam(null);
                  setWizardInitialStep(focusedCourse ? 2 : 1);
                  setIsWizardOpen(true);
                }}
                className="px-4 py-2.5 rounded-xl bg-[#3E2718] hover:bg-[#2B1B10] text-[#FAF7F2] font-bold text-xs flex items-center gap-2 shadow-md cursor-pointer transition-all"
              >
                <FilePlus2 className="w-4 h-4 text-[#E2B77D]" />
                <span>
                  {focusedCourse
                    ? `بناء اختبار لمقرر ${focusedCourse.nameAr}`
                    : 'إنشاء اختبار جديد (3 خطوات)'}
                </span>
              </button>
            )}
          </div>
        </div>

        {!isAdmin && (
          <div className="no-print p-3 rounded-2xl bg-[#FAF0E4] border border-[#D8C1A8] text-[#5C3D24] text-xs font-bold flex items-center gap-2.5">
            <Lock className="w-4 h-4 text-[#8A5832] shrink-0" />
            <span>
              تنبيه الصلاحيات: بناء الاختبارات متاح للإدارة والمدربين، بينما {ADMIN_ONLY_EXAMS_DELETE_NOTICE}
            </span>
          </div>
        )}

        {examsActionNotice && (
          <div
            className={`no-print p-3 rounded-2xl border text-xs font-bold flex items-center justify-between gap-3 ${
              examsActionNotice === ADMIN_ONLY_EXAMS_DELETE_NOTICE
                ? 'bg-[#FDF0EE] border-[#F2C4BE] text-[#8E3527]'
                : 'bg-[#EBF3EC] border-[#C5DEC9] text-[#2C4A32]'
            }`}
          >
            <div className="flex items-center gap-2">
              {examsActionNotice === ADMIN_ONLY_EXAMS_DELETE_NOTICE ? (
                <Lock className="w-4 h-4 shrink-0" />
              ) : (
                <CheckCircle2 className="w-4 h-4 text-[#3A5A40] shrink-0" />
              )}
              <span>{examsActionNotice}</span>
            </div>
            <button
              type="button"
              onClick={() => setExamsActionNotice('')}
              className="hover:opacity-75 cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        )}

        {focusedCourse && (
          <div className="no-print p-3 rounded-2xl bg-[#EBF3EC] border border-[#C5DEC9] text-[#2C4A32] text-xs font-bold flex flex-wrap items-center justify-between gap-2">
            <span>
              يتم الآن عرض الاختبارات وبنوك الأسئلة الخاصة بمقرر: {focusedCourse.nameAr} ({focusedCourse.code})
            </span>
            {onClearFocusedCourse && (
              <button
                type="button"
                onClick={onClearFocusedCourse}
                className="px-3 py-1 rounded-lg bg-white border border-[#C5DEC9] text-[#2C4A32] hover:bg-[#DCEBDD] cursor-pointer"
              >
                عرض كافة اختبارات القسم ({visiblePool.length})
              </button>
            )}
          </div>
        )}

        {/* Recharts Exam Analytics Strip */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
          <div className="lg:col-span-8 p-4 rounded-2xl bg-[#FAF7F2] border border-[#DDD0C0] space-y-2 shadow-xs">
            <div className="flex items-center justify-between">
              <div className="text-xs font-black text-[#2B180D] flex items-center gap-2">
                <BarChart3 className="w-4 h-4 text-[#8A5832]" />
                <span>تحليل بنوك الاختبارات: الدرجات والأسئلة والمحاولات المسجلة</span>
              </div>
              <span className="text-[10px] font-bold text-[#7A6354]">Recharts</span>
            </div>
            {examMetricsData.length === 0 ? (
              <div className="h-[180px] flex items-center justify-center text-xs text-[#7A6354] bg-white rounded-xl border border-dashed border-[#DDD0C0]">
                لا توجد اختبارات مضافة لعرض الرسم البياني.
              </div>
            ) : (
              <div style={{ width: '100%', height: 185 }} dir="ltr">
                <ResponsiveContainer width="100%" height="100%" minWidth={0}>
                  <BarChart
                    data={examMetricsData}
                    margin={{ top: 8, right: 12, left: 0, bottom: 4 }}
                  >
                    <CartesianGrid strokeDasharray="3 3" stroke="#EFE6DC" />
                    <XAxis dataKey="name" tick={{ fill: '#4B3425', fontSize: 10, fontWeight: 700 }} />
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
                    <Legend wrapperStyle={{ fontSize: 10, fontWeight: 700, direction: 'rtl' }} />
                    <Bar
                      dataKey="totalScore"
                      name="الدرجة الكلية"
                      fill="#8A5832"
                      radius={[5, 5, 0, 0]}
                      maxBarSize={24}
                      isAnimationActive={!isExportingPdf}
                    />
                    <Bar
                      dataKey="questions"
                      name="عدد الأسئلة"
                      fill="#3E2718"
                      radius={[5, 5, 0, 0]}
                      maxBarSize={24}
                      isAnimationActive={!isExportingPdf}
                    />
                    <Bar
                      dataKey="attempts"
                      name="المحاولات"
                      fill="#3A5A40"
                      radius={[5, 5, 0, 0]}
                      maxBarSize={24}
                      isAnimationActive={!isExportingPdf}
                    />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            )}
          </div>

          <div className="lg:col-span-4 p-4 rounded-2xl bg-[#FAF7F2] border border-[#DDD0C0] space-y-2 shadow-xs">
            <div className="text-xs font-black text-[#2B180D]">حالة وجدولة اختبارات القسم</div>
            {scheduleBreakdown.length === 0 ? (
              <div className="h-[180px] flex items-center justify-center text-xs text-[#7A6354] bg-white rounded-xl border border-dashed border-[#DDD0C0]">
                لا توجد بيانات جدولة.
              </div>
            ) : (
              <div style={{ width: '100%', height: 185 }} dir="ltr">
                <ResponsiveContainer width="100%" height="100%" minWidth={0}>
                  <PieChart>
                    <Pie
                      data={scheduleBreakdown}
                      dataKey="value"
                      nameKey="name"
                      cx="50%"
                      cy="48%"
                      innerRadius={36}
                      outerRadius={62}
                      paddingAngle={3}
                      isAnimationActive={!isExportingPdf}
                    >
                      {scheduleBreakdown.map((item, idx) => (
                        <Cell key={item.name || idx} fill={item.color} />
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

      {/* Department Scope Indicator & Schedule Quick Switchers */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div className="inline-flex items-center gap-2 px-3.5 py-2 bg-[#3E2718] text-[#FAF7F2] rounded-2xl w-fit text-xs font-bold shadow-xs">
          <ShieldCheck className="w-4 h-4 text-[#E2B77D]" />
          <span>اختبارات قسم {currentDept?.name || ''} فقط ({visiblePool.length})</span>
        </div>

        <div className="flex flex-wrap items-center gap-2 text-[11px] font-bold">
          <button
            type="button"
            onClick={() => setScheduleFilter('all')}
            className={`px-3 py-1.5 rounded-xl border transition-all cursor-pointer ${
              scheduleFilter === 'all'
                ? 'bg-[#FAF0E4] border-[#8A5832] text-[#3E2718]'
                : 'bg-white border-[#DDD0C0] text-[#7A6354] hover:border-[#8A5832]'
            }`}
          >
            كل التواريخ ({visiblePool.length})
          </button>
          <button
            type="button"
            onClick={() => setScheduleFilter('available_now')}
            className={`px-3 py-1.5 rounded-xl border transition-all cursor-pointer flex items-center gap-1 ${
              scheduleFilter === 'available_now'
                ? 'bg-[#EBF3EC] border-[#3A5A40] text-[#2C4A32]'
                : 'bg-white border-[#DDD0C0] text-[#7A6354] hover:border-[#3A5A40]'
            }`}
          >
            <CheckCircle2 className="w-3.5 h-3.5" />
            <span>متاح الآن — تاريخ حالي/سابق ({availableNowCount})</span>
          </button>
          <button
            type="button"
            onClick={() => setScheduleFilter('upcoming')}
            className={`px-3 py-1.5 rounded-xl border transition-all cursor-pointer flex items-center gap-1 ${
              scheduleFilter === 'upcoming'
                ? 'bg-sky-50 border-sky-400 text-sky-900'
                : 'bg-white border-[#DDD0C0] text-[#7A6354] hover:border-sky-400'
            }`}
          >
            <Calendar className="w-3.5 h-3.5" />
            <span>تاريخ قادم — يُتاح بموعده ({upcomingCount})</span>
          </button>
        </div>
      </div>

      {/* Filter and Search controls */}
      <div className="no-print flex flex-col sm:flex-row items-center gap-3 bg-[#FAF7F2] p-3 rounded-2xl border border-[#DDD0C0]">
        <div className="relative flex-1 w-full">
          <Search className="w-4 h-4 text-[#8A7363] absolute right-3 top-2.5" />
          <input
            type="text"
            placeholder="البحث باسم الاختبار، المقرر، أو الرمز..."
            value={searchTerm}
            onChange={e => setSearchTerm(e.target.value)}
            className="w-full pl-3 pr-9 py-2 bg-white border border-[#D8C7B5] rounded-xl text-xs text-[#2B180D] placeholder-[#9C8A7C] focus:outline-none focus:border-[#8A5832]"
          />
        </div>

        <div className="flex flex-wrap items-center gap-2 w-full sm:w-auto">
          <Filter className="w-4 h-4 text-[#8A7363] shrink-0" />
          <select
            value={selectedLevel}
            onChange={e => setSelectedLevel(e.target.value === 'all' ? 'all' : Number(e.target.value))}
            className="py-2 px-3 bg-white border border-[#D8C7B5] rounded-xl text-xs text-[#2B180D] focus:outline-none focus:border-[#8A5832]"
          >
            <option value="all">كافة المستويات (1 - 8 + التكميلي)</option>
            {ALL_LEVELS.map(lvl => (
              <option key={lvl} value={lvl}>
                {formatFullLevelLabel(lvl)}
              </option>
            ))}
          </select>
          <select
            value={statusFilter}
            onChange={e => setStatusFilter(e.target.value as 'all' | 'published' | 'draft')}
            className="py-2 px-3 bg-white border border-[#D8C7B5] rounded-xl text-xs text-[#2B180D] focus:outline-none focus:border-[#8A5832]"
          >
            <option value="all">كل حالات النشر</option>
            <option value="published">منشور للجميع</option>
            <option value="draft">مسودة للمراجعة</option>
          </select>
        </div>
      </div>

      {/* Exams Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {filteredExams.length === 0 ? (
          <div className="col-span-2 py-12 text-center text-[#7A6354] bg-[#FAF7F2] rounded-3xl border border-[#DDD0C0]">
            <Award className="w-8 h-8 mx-auto mb-2 text-[#C4B19F]" />
            <p className="font-bold text-[#2B180D]">لا توجد اختبارات مطابقة لمعايير التصفية الحالية</p>
            <p className="text-[11px] text-[#8A7363] mt-1">
              جرّب تغيير فلتر التاريخ أو المستوى، أو استخدم زر "إنشاء اختبار جديد".
            </p>
          </div>
        ) : (
          filteredExams.map(exam => {
            const examDept = departments.find(d => d.id === exam.departmentId);
            const canManageThisExam = canManageDepartment(currentUser, exam.departmentId);
            const examSubmissions = submissions.filter(s => s.examId === exam.id);
            const examImagesCount = exam.questions.reduce(
              (sum, q) => sum + getQuestionImages(q).length,
              0
            );
            const avgScore =
              examSubmissions.length > 0
                ? Math.round(
                    examSubmissions.reduce((acc, s) => acc + s.percentage, 0) /
                      examSubmissions.length
                  )
                : null;
            const schedule = getExamScheduleStatus(exam, nowMs);
            const assignedRolesCount = exam.traineeRoles?.length || 0;
            const allowMulti = exam.allowMultipleAttempts !== false;
            const maxAtt = exam.maxAttempts ?? 0;

            return (
              <div
                key={exam.id}
                className="p-5 rounded-2xl bg-white border border-[#DDD0C0] hover:border-[#8A5832] transition-all flex flex-col justify-between shadow-xs overflow-hidden"
              >
                <div>
                  {/* Exam Banner Thumbnail */}
                  {exam.bannerUrl && (
                    <div className="h-28 -mx-5 -mt-5 mb-4 overflow-hidden relative">
                      <img
                        src={exam.bannerUrl}
                        alt={exam.title}
                        className="w-full h-full object-cover filter brightness-90"
                      />
                      <div className="absolute inset-0 bg-gradient-to-t from-black/65 via-transparent to-transparent p-2.5 flex items-end justify-between gap-2">
                        <span className="text-white text-[11px] font-bold truncate max-w-[210px]">
                          {exam.courseName}
                        </span>
                        <div className="flex items-center gap-1.5">
                          {exam.departmentId !== departmentId && examDept && (
                            <span className="text-[10px] text-white font-bold bg-[#8A5832]/90 px-2 py-0.5 rounded">
                              قسم {examDept.name}
                            </span>
                          )}
                          <span
                            className="text-[10px] text-[#E2B77D] font-bold bg-black/55 px-2 py-0.5 rounded"
                            title={formatExamLevelsFull(exam)}
                          >
                            {formatExamLevelsBadge(exam)}
                          </span>
                        </div>
                      </div>
                    </div>
                  )}

                  {/* Top metadata */}
                  <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
                    <span
                      className="text-[11px] font-mono font-bold px-2 py-0.5 rounded bg-[#FAF7F2] text-[#8A5832] border border-[#DDD0C0]"
                      title={formatExamLevelsFull(exam)}
                    >
                      {exam.courseCode} · {formatExamLevelsBadge(exam)}
                    </span>
                    <div className="flex flex-wrap items-center gap-1.5">
                      {examImagesCount > 0 && (
                        <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-[#FAF0E4] text-[#8A5832] border border-[#E0CEBA] flex items-center gap-1">
                          <ImageIcon className="w-3 h-3" />
                          <span>{examImagesCount} صور</span>
                        </span>
                      )}
                      <span
                        className={`text-[10px] font-bold px-2.5 py-0.5 rounded-full border inline-flex items-center gap-1 ${
                          exam.status === 'draft'
                            ? 'bg-amber-50 text-amber-800 border-amber-300'
                            : 'bg-[#EBF3EC] text-[#3A5A40] border-[#C5DEC9]'
                        }`}
                      >
                        {exam.status === 'draft' ? (
                          <>
                            <EyeOff className="w-3 h-3" />
                            <span>مسودة خاصة</span>
                          </>
                        ) : (
                          <>
                            <Globe className="w-3 h-3" />
                            <span>منشور مباشرة</span>
                          </>
                        )}
                      </span>
                      <span className="text-[10px] font-bold px-2.5 py-0.5 rounded-full bg-[#FAF7F2] text-[#5C4535] border border-[#DDD0C0]">
                        {exam.isComprehensive ? 'اختبار شامل' : 'اختبار فصلي'}
                      </span>
                    </div>
                  </div>

                  <h4 className="text-base font-bold text-[#2B180D] mb-1">{exam.title}</h4>
                  <div className="text-xs text-[#8A7363] mb-2">
                    {exam.courseName}
                    {examDept && (
                      <span className="text-[#6D5545] font-semibold">
                        {' '}
                        · قسم {examDept.name}
                      </span>
                    )}
                  </div>

                  {/* Schedule, Multi-Level & Reuse / Role Info Strip */}
                  {getExamTargetLevels(exam).length > 1 && (
                    <div className="mb-2 px-2.5 py-1.5 rounded-xl bg-[#FAF7F2] border border-[#E6DACD] text-[10px] text-[#4B3425] font-bold">
                      مسند إلى مستويات: <span className="text-[#8A5832]">{formatExamLevelsFull(exam)}</span>
                    </div>
                  )}

                  <div className="flex flex-wrap items-center gap-1.5 mb-3">
                    {schedule.isFutureScheduled ? (
                      <span className="text-[10px] font-bold px-2.5 py-1 rounded-lg bg-sky-50 text-sky-900 border border-sky-200 inline-flex items-center gap-1">
                        <Calendar className="w-3 h-3 text-sky-700" />
                        <span>
                          تاريخ قادم: متاح بداية من {schedule.formattedStartDate} ({schedule.countdownLabel})
                        </span>
                      </span>
                    ) : (
                      <span className="text-[10px] font-bold px-2.5 py-1 rounded-lg bg-[#EBF3EC] text-[#2C4A32] border border-[#C5DEC9] inline-flex items-center gap-1">
                        <Clock className="w-3 h-3 text-[#3A5A40]" />
                        <span>
                          {schedule.scheduleTimingLabel} ({schedule.formattedStartDate})
                        </span>
                      </span>
                    )}

                    <span className="text-[10px] font-bold px-2.5 py-1 rounded-lg bg-[#FAF0E4] text-[#8A5832] border border-[#E0CEBA] inline-flex items-center gap-1">
                      <Repeat className="w-3 h-3" />
                      <span>
                        {allowMulti
                          ? maxAtt === 0
                            ? 'محاولات متعددة مفتوحة'
                            : `حتى ${maxAtt} محاولات`
                          : 'محاولة واحدة'}
                        {(exam.reuseCount || 0) > 0 && ` · أُعيد استخدامه (${exam.reuseCount})`}
                      </span>
                    </span>

                    <span className="text-[10px] font-bold px-2.5 py-1 rounded-lg bg-violet-50 text-violet-900 border border-violet-200 inline-flex items-center gap-1">
                      <ShieldCheck className="w-3 h-3 text-violet-700" />
                      <span>أدوار مسندة: {assignedRolesCount} متدرب</span>
                    </span>
                  </div>

                  <p className="text-xs text-[#5C4535] line-clamp-2 mb-3 leading-relaxed">
                    {exam.instructions}
                  </p>

                  {(() => {
                    const wf = evaluationWorkflows.find(w => w.examId === exam.id || w.id === exam.id);
                    if (!wf || wf.finalDecision !== 'returned_for_revision') return null;
                    return (
                      <div className="mb-3 p-2.5 rounded-xl bg-[#FDF0EE] border border-[#F2C4BE] text-[11px] text-[#A24838] space-y-0.5">
                        <div className="font-bold flex items-center gap-1">
                          <RotateCcw className="w-3 h-3 shrink-0" />
                          <span>معاد من لجنة التقويم للتعديل</span>
                        </div>
                        {wf.revisionComments && (
                          <p className="text-[#4B3425] leading-snug">{wf.revisionComments}</p>
                        )}
                      </div>
                    );
                  })()}

                  {/* Badges details */}
                  <div className="grid grid-cols-3 gap-2 py-2.5 px-3 bg-[#FAF7F2] rounded-xl border border-[#E6DACD] mb-4 text-center text-xs">
                    <div>
                      <div className="text-[10px] text-[#7A6354]">الأسئلة</div>
                      <div className="font-bold text-[#2B180D] tabular-nums mt-0.5">
                        {exam.questions.length} فقرات
                      </div>
                    </div>
                    <div className="border-x border-[#E0D5C7]">
                      <div className="text-[10px] text-[#7A6354]">الدرجة الكلية</div>
                      <div className="font-bold text-[#8A5832] tabular-nums mt-0.5">
                        {exam.totalScore} درجة
                      </div>
                    </div>
                    <div>
                      <div className="text-[10px] text-[#7A6354]">المدة الزمنية</div>
                      <div className="font-bold text-[#2B180D] tabular-nums mt-0.5">
                        {exam.durationMinutes} دقيقة
                      </div>
                    </div>
                  </div>
                </div>

                {/* Footer Controls */}
                <div className="pt-3 border-t border-[#E6DACD] space-y-2.5">
                  <div className="flex items-center justify-between text-[11px] text-[#7A6354]">
                    <div className="flex items-center gap-1.5">
                      <Users className="w-3.5 h-3.5 text-[#8A5832]" />
                      <span>
                        المحاولات المسجلة: <strong className="text-[#2B180D]">{examSubmissions.length}</strong>
                        {avgScore !== null && ` (متوسط ${avgScore}%)`}
                      </span>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-1.5">
                    {isTrainerOrAdmin && (
                      <>
                        <button
                          type="button"
                          onClick={() => setRolesModalExam(exam)}
                          className="px-2.5 py-1.5 rounded-lg bg-violet-50 hover:bg-violet-100 text-violet-900 border border-violet-200 text-[11px] font-bold flex items-center gap-1 transition-colors cursor-pointer"
                          title="إسناد أدوار المتدربين الخاصة بهذا الاختبار"
                        >
                          <ShieldCheck className="w-3.5 h-3.5 text-violet-700" />
                          <span>أدوار المتدربين ({assignedRolesCount})</span>
                        </button>

                        <button
                          type="button"
                          onClick={() => setReuseModalExam(exam)}
                          className="px-2.5 py-1.5 rounded-lg bg-[#FAF0E4] hover:bg-[#F2E0CE] text-[#8A5832] border border-[#E0CEBA] text-[11px] font-bold flex items-center gap-1 transition-colors cursor-pointer"
                          title="إعادة استخدام الاختبار لجولة جديدة أو فتح محاولات متعددة"
                        >
                          <Repeat className="w-3.5 h-3.5" />
                          <span>إعادة استخدام</span>
                        </button>
                      </>
                    )}

                    {canManageThisExam && (
                      <button
                        type="button"
                        onClick={() =>
                          updateExam(exam.id, {
                            status: exam.status === 'draft' ? 'published' : 'draft'
                          })
                        }
                        className={`px-2.5 py-1.5 rounded-lg border text-[11px] font-bold flex items-center gap-1 transition-colors cursor-pointer ${
                          exam.status === 'draft'
                            ? 'bg-[#3A5A40] hover:bg-[#2D4632] text-white border-[#3A5A40]'
                            : 'bg-amber-50 hover:bg-amber-100 text-amber-900 border-amber-300'
                        }`}
                      >
                        {exam.status === 'draft' ? (
                          <>
                            <CheckCircle2 className="w-3.5 h-3.5" />
                            <span>إتاحة ونشر</span>
                          </>
                        ) : (
                          <>
                            <EyeOff className="w-3.5 h-3.5" />
                            <span>إيقاف النشر</span>
                          </>
                        )}
                      </button>
                    )}

                    {canManageThisExam && (
                      <>
                        <button
                          type="button"
                          onClick={() => {
                            setEditingExam(exam);
                            setWizardInitialStep(1);
                            setIsWizardOpen(true);
                          }}
                          className="px-2.5 py-1.5 rounded-lg bg-[#FAF7F2] hover:bg-[#EFE4D6] text-[#3E2718] border border-[#DDD0C0] text-[11px] font-bold flex items-center gap-1 transition-colors cursor-pointer"
                          title="تعديل المستويات المستهدفة والجدولة في التخصص"
                        >
                          <Calendar className="w-3.5 h-3.5 text-[#8A5832]" />
                          <span>المستويات والموعد</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setEditingExam(exam);
                            setWizardInitialStep(2);
                            setIsWizardOpen(true);
                          }}
                          className="px-2.5 py-1.5 rounded-lg bg-[#FAF7F2] hover:bg-[#EFE4D6] text-[#3E2718] border border-[#DDD0C0] text-[11px] font-bold flex items-center gap-1 transition-colors cursor-pointer"
                          title="تعديل الأسئلة والصور والجدولة"
                        >
                          <ImagePlus className="w-3.5 h-3.5 text-[#8A5832]" />
                          <span>مراجعة وتعديل</span>
                        </button>
                      </>
                    )}

                    {/* Launch Interactive Simulator & Preview */}
                    <button
                      type="button"
                      onClick={() => setSimulatorExam(exam)}
                      className="px-3.5 py-1.5 rounded-lg bg-[#3E2718] hover:bg-[#2B1B10] text-[#FAF7F2] text-xs font-bold flex items-center gap-1.5 transition-colors cursor-pointer shadow-xs"
                    >
                      <Play className="w-3.5 h-3.5 text-[#E2B77D]" />
                      <span>معاينة وبدء الاختبار</span>
                    </button>

                    {canManageThisExam && (
                      isAdmin ? (
                        <button
                          type="button"
                          onClick={() => openDeleteExamModal(exam)}
                          className="p-1.5 text-rose-700 hover:text-rose-900 hover:bg-rose-50 rounded-lg transition-colors cursor-pointer"
                          title="حذف الاختبار (يتطلب كلمة مرور الإدارة)"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setExamsActionNotice(ADMIN_ONLY_EXAMS_DELETE_NOTICE)}
                          className="p-1.5 text-[#9C8A7C] hover:text-[#8A5832] hover:bg-[#FAF0E4] rounded-lg transition-colors cursor-pointer inline-flex items-center gap-0.5"
                          title={ADMIN_ONLY_EXAMS_DELETE_NOTICE}
                        >
                          <Lock className="w-3.5 h-3.5" />
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )
                    )}
                  </div>
                </div>
              </div>
            );
          })
        )}
      </div>
      </div>

      {/* 3 Step Exam Wizard Modal (Create or Edit) */}
      {isWizardOpen && (
        <ExamWizardModal
          departmentId={editingExam?.departmentId || departmentId}
          isOpen={isWizardOpen}
          editingExam={editingExam}
          initialCourse={editingExam ? null : focusedCourse}
          initialStep={wizardInitialStep}
          onClose={() => {
            setIsWizardOpen(false);
            setEditingExam(null);
          }}
        />
      )}

      {/* Exam Simulator Modal */}
      {simulatorExam && (
        <ExamSimulatorModal
          exam={simulatorExam}
          isOpen={Boolean(simulatorExam)}
          onClose={() => setSimulatorExam(null)}
        />
      )}

      {/* Trainee Exam Roles Assignment Modal */}
      {rolesModalExam && (
        <ExamTraineeRolesModal
          exam={rolesModalExam}
          isOpen={Boolean(rolesModalExam)}
          onClose={() => setRolesModalExam(null)}
        />
      )}

      {/* Reuse / Multiple Rounds Modal */}
      {reuseModalExam && (
        <ReuseExamModal
          exam={reuseModalExam}
          activeDepartmentId={departmentId}
          isOpen={Boolean(reuseModalExam)}
          onClose={() => setReuseModalExam(null)}
        />
      )}

      {/* Password-Protected Delete Exam Modal (Admin Only) */}
      {pendingDeleteExam && (
        <div
          className="fixed inset-0 z-50 bg-[#2B180D]/75 backdrop-blur-xs flex items-center justify-center p-4"
          dir="rtl"
        >
          <form
            onSubmit={handleConfirmDeleteExam}
            className="bg-[#FAF7F2] border border-[#DDD0C0] rounded-3xl max-w-md w-full p-6 shadow-2xl space-y-4"
          >
            <div className="flex items-start justify-between gap-3 pb-3 border-b border-[#E6DACD]">
              <div className="flex items-center gap-2.5">
                <div className="p-2 rounded-xl bg-[#FDF0EE] border border-[#F2C4BE] text-[#A24838] shrink-0">
                  <Lock className="w-4 h-4" />
                </div>
                <div>
                  <h4 className="font-black text-base text-[#2B180D]">تأكيد حذف الاختبار</h4>
                  <p className="text-[11px] text-[#7A6354]">
                    متاح للإدارة فقط · يتطلب إدخال كلمة المرور المعتمدة للحذف
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={closeDeleteExamModal}
                className="text-[#8A7363] hover:text-[#2B180D] cursor-pointer"
                aria-label="إغلاق"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <p className="text-xs text-[#4B3425] leading-relaxed">
              هل أنت متأكد من حذف الاختبار «<strong>{pendingDeleteExam.title}</strong>» (
              <span className="font-mono">{pendingDeleteExam.courseCode}</span>)؟
            </p>

            <div className="space-y-1.5">
              <label className="block text-xs font-bold text-[#3E2718]">
                كلمة مرور حذف الاختبار *
              </label>
              <div className="relative">
                <input
                  type={showDeleteExamPassword ? 'text' : 'password'}
                  autoFocus
                  value={deleteExamPassword}
                  onChange={e => {
                    setDeleteExamPassword(e.target.value);
                    if (deleteExamError) setDeleteExamError('');
                  }}
                  placeholder="أدخل كلمة المرور المعتمدة للحذف"
                  dir="ltr"
                  className="w-full pl-10 pr-3 py-2.5 bg-white border border-[#D8C7B5] rounded-xl text-xs font-mono text-[#2B180D] focus:outline-none focus:border-[#8A5832]"
                />
                <button
                  type="button"
                  onClick={() => setShowDeleteExamPassword(prev => !prev)}
                  className="absolute left-2.5 top-1/2 -translate-y-1/2 text-[#7A6354] hover:text-[#2B180D] cursor-pointer"
                  aria-label={showDeleteExamPassword ? 'إخفاء كلمة المرور' : 'إظهار كلمة المرور'}
                >
                  {showDeleteExamPassword ? (
                    <EyeOff className="w-4 h-4" />
                  ) : (
                    <Eye className="w-4 h-4" />
                  )}
                </button>
              </div>
              {deleteExamError && (
                <p className="text-[11px] font-bold text-[#A24838]">{deleteExamError}</p>
              )}
            </div>

            <div className="flex items-center gap-2 pt-2">
              <button
                type="submit"
                className="flex-1 py-2.5 rounded-xl bg-[#A24838] hover:bg-[#87382A] text-white font-bold text-xs cursor-pointer flex items-center justify-center gap-1.5"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>تأكيد الحذف</span>
              </button>
              <button
                type="button"
                onClick={closeDeleteExamModal}
                className="px-4 py-2.5 rounded-xl bg-[#EDE3D6] text-[#4A3222] font-bold text-xs cursor-pointer"
              >
                إلغاء
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
