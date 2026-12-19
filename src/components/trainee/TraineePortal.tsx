import React, { useEffect, useState } from 'react';
import {
  Award,
  BookOpen,
  Calendar,
  Camera,
  CheckCircle2,
  Clock,
  Edit2,
  Eye,
  GraduationCap,
  Layers,
  Lock,
  Mail,
  Phone,
  Play,
  Repeat,
  Save,
  ShieldCheck,
  Sparkles,
  TrendingUp,
  User,
  UserCheck,
  X
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { DepartmentId, Exam, ExamSubmission } from '../../types';
import { generateCourseBanner } from '../../utils/bannerGenerator';
import {
  doesCourseMatchLevel,
  getAvailableCoursesForTrainee,
  getTraineeLevelEvaluationStatus,
  getTraineeLevelProgress,
  hasTraineeCompletedCourse,
  hasTraineePassedCourse,
  isCourseActiveInCurrentTerm,
  isCourseAvailableToTrainee
} from '../../utils/courseAccess';
import {
  formatExamLevelsBadge,
  formatExamLevelsFull,
  getExamScheduleStatus,
  getExamTargetLevels,
  getTraineeAttemptAllowance,
  getTraineeExamRoleAssignment,
  getTraineeExamRoleMeta,
  isExamTargetedToTrainee
} from '../../utils/examAccess';
import { ALL_LEVELS, COMPLEMENTARY_LEVEL, formatFullLevelLabel, formatLevelLabel } from '../../utils/levels';
import { getDefaultSaudiAvatar, SAUDI_CARTOON_AVATARS } from '../../utils/saudiAvatars';
import { ExamSimulatorModal } from '../department/ExamSimulatorModal';
import { TraineeGuideTab } from './TraineeGuideTab';

export const TraineePortal: React.FC = () => {
  const { currentUser, courses, exams, submissions, departments, updateTraineeProfile } = useApp();

  const [activeSubTab, setActiveSubTab] = useState<'exams' | 'courses' | 'my_results' | 'trainee_guide'>(() => {
    try {
      const saved = localStorage.getItem('aja_trainee_subtab_v8');
      if (
        saved === 'exams' ||
        saved === 'courses' ||
        saved === 'my_results' ||
        saved === 'trainee_guide'
      ) {
        return saved;
      }
    } catch {
      // ignore storage errors
    }
    return 'exams';
  });

  useEffect(() => {
    try {
      localStorage.setItem('aja_trainee_subtab_v8', activeSubTab);
    } catch {
      // ignore storage errors
    }
  }, [activeSubTab]);
  const [selectedExamToTake, setSelectedExamToTake] = useState<Exam | null>(null);
  const [selectedSubmissionForPreview, setSelectedSubmissionForPreview] =
    useState<ExamSubmission | null>(null);
  const [examScopeFilter, setExamScopeFilter] = useState<'my_level' | 'my_dept'>('my_level');
  const [examScheduleFilter, setExamScheduleFilter] = useState<'all' | 'available_now' | 'upcoming'>('all');
  const [nowMs, setNowMs] = useState<number>(() => Date.now());

  useEffect(() => {
    const timer = setInterval(() => setNowMs(Date.now()), 30000);
    return () => clearInterval(timer);
  }, []);

  const traineeLevel = currentUser.levelNumber || (currentUser.departmentId === 'bridging' ? COMPLEMENTARY_LEVEL : 4);
  const traineeDeptId = currentUser.departmentId || 'civil';
  const traineeDept = departments.find(d => d.id === traineeDeptId);
  const [selectedCurriculumLevel, setSelectedCurriculumLevel] = useState<number>(traineeLevel);
  const [dismissedPromotionBanner, setDismissedPromotionBanner] = useState(false);

  useEffect(() => {
    setSelectedCurriculumLevel(traineeLevel);
    setDismissedPromotionBanner(false);
  }, [traineeLevel, currentUser.id]);

  // Edit Profile Modal States
  const [isEditModalOpen, setIsEditModalOpen] = useState(false);
  const [editName, setEditName] = useState(currentUser.name);
  const [editAvatar, setEditAvatar] = useState(
    currentUser.avatar || getDefaultSaudiAvatar(currentUser.traineeNumber ?? currentUser.id)
  );
  const [editPhone, setEditPhone] = useState(currentUser.phone || '');
  const [editNationalId, setEditNationalId] = useState(currentUser.nationalId || '');
  const [editEmail, setEditEmail] = useState(currentUser.email);
  const [editPassword, setEditPassword] = useState(currentUser.password || '');
  const [saveSuccessMsg, setSaveSuccessMsg] = useState('');

  // All department courses across all levels + currently unlocked/assigned courses
  const deptCourses = courses.filter(c => c.departmentId === traineeDeptId);
  const myCourses = getAvailableCoursesForTrainee(courses, currentUser);

  const mySubmissions = submissions.filter(s => s.traineeId === currentUser.id);
  const levelProgress = getTraineeLevelProgress(currentUser, courses, mySubmissions);
  const evalStatus = getTraineeLevelEvaluationStatus(currentUser, courses, mySubmissions);

  // Strictly scope published exams to the trainee's designated department ONLY
  const deptPublishedExams = exams.filter(
    e => e.status === 'published' && e.departmentId === traineeDeptId
  );
  const myLevelPublishedExams = deptPublishedExams.filter(e =>
    isExamTargetedToTrainee(e, {
      id: currentUser.id,
      departmentId: traineeDeptId,
      levelNumber: traineeLevel
    })
  );
  const myDeptPublishedExams = deptPublishedExams;
  const scopedExams =
    examScopeFilter === 'my_level' ? myLevelPublishedExams : myDeptPublishedExams;

  const myExams = scopedExams.filter(exam => {
    const schedule = getExamScheduleStatus(exam, nowMs);
    if (examScheduleFilter === 'available_now') return schedule.isAvailableNow;
    if (examScheduleFilter === 'upcoming') return schedule.isFutureScheduled;
    return true;
  });
  const availableNowExamsCount = scopedExams.filter(
    e => getExamScheduleStatus(e, nowMs).isAvailableNow
  ).length;
  const upcomingExamsCount = scopedExams.filter(
    e => getExamScheduleStatus(e, nowMs).isFutureScheduled
  ).length;

  // Courses to display inside the currently chosen level tab
  const visibleLevelCourses = deptCourses.filter(c =>
    doesCourseMatchLevel(c, selectedCurriculumLevel)
  );
  const visibleLevelsList =
    traineeDeptId === 'bridging'
      ? [COMPLEMENTARY_LEVEL]
      : ALL_LEVELS.filter(
          lvl =>
            lvl !== COMPLEMENTARY_LEVEL ||
            deptCourses.some(c => doesCourseMatchLevel(c, COMPLEMENTARY_LEVEL))
        );

  const gradedSubmissions = mySubmissions.filter(s => !s.pendingManualGrading);
  const avgMyScore =
    gradedSubmissions.length > 0
      ? Math.round(
          gradedSubmissions.reduce((acc, s) => acc + (s.finalTotalScore || s.percentage), 0) / gradedSubmissions.length
        )
      : null;

  const currentAvatarSrc =
    currentUser.avatar || getDefaultSaudiAvatar(currentUser.traineeNumber ?? currentUser.id);

  const handleSaveProfile = (e: React.FormEvent) => {
    e.preventDefault();
    updateTraineeProfile(currentUser.id, {
      name: editName.trim(),
      avatar: editAvatar.trim() || getDefaultSaudiAvatar(currentUser.traineeNumber ?? currentUser.id),
      phone: editPhone.trim(),
      nationalId: editNationalId.trim(),
      email: editEmail.trim(),
      password: editPassword.trim() || currentUser.password
    });

    setSaveSuccessMsg('تم تحديث بيانات ملفك الشخصي بنجاح!');
    setTimeout(() => {
      setIsEditModalOpen(false);
      setSaveSuccessMsg('');
    }, 1200);
  };

  const handleDeviceAvatarUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      const reader = new FileReader();
      reader.onload = event => {
        if (event.target?.result) {
          setEditAvatar(event.target.result as string);
        }
      };
      reader.readAsDataURL(file);
    }
  };

  return (
    <div className="space-y-6 max-w-7xl mx-auto" dir="rtl">
      {/* ================= Requirement: Prominent Department Banner with Trainee Avatar & Current Level ================= */}
      <section className="relative rounded-3xl overflow-hidden border border-[#D8C7B5] shadow-xl bg-[#2D1C12]">
        {/* Department Banner Image Backdrop */}
        <div className="relative h-64 sm:h-72 md:h-80 w-full">
          {traineeDept?.bannerUrl && (
            <img
              src={traineeDept.bannerUrl}
              alt={traineeDept.name}
              className="w-full h-full object-cover object-center filter brightness-80 contrast-105"
              referrerPolicy="no-referrer"
            />
          )}
          {/* Deep warm nescafe gradient scrim */}
          <div className="absolute inset-0 bg-gradient-to-t from-[#23150B] via-[#23150B]/70 to-[#23150B]/20" />
          <div className="absolute top-0 right-0 left-0 h-2 bg-gradient-to-r from-[#8A5832] via-[#C89D66] to-[#588157]" />

          {/* Banner Content overlay */}
          <div className="absolute inset-0 p-6 sm:p-8 flex flex-col justify-between">
            {/* Top row */}
            <div className="flex items-center justify-between">
              <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[#FAF7F2]/90 backdrop-blur-xs text-[#0F2A4A] text-xs font-black shadow-xs">
                <span>معهد أجا العالي للتدريب</span>
                <span className="text-[#8A5832]">• قسم {traineeDept?.name}</span>
              </div>

              {/* Edit Profile Action Button */}
              <button
                type="button"
                onClick={() => {
                  setEditName(currentUser.name);
                  setEditAvatar(currentAvatarSrc);
                  setEditPhone(currentUser.phone || '');
                  setEditNationalId(currentUser.nationalId || '');
                  setEditEmail(currentUser.email);
                  setEditPassword(currentUser.password || '');
                  setIsEditModalOpen(true);
                }}
                className="px-3.5 py-1.5 rounded-xl bg-white/95 hover:bg-white text-[#3E2718] font-bold text-xs flex items-center gap-1.5 shadow-md transition-all cursor-pointer"
              >
                <Edit2 className="w-3.5 h-3.5 text-[#8A5832]" />
                <span>تعديل بيانات المتدرب</span>
              </button>
            </div>

            {/* Bottom Row: Trainee Details & Prominent Current Level */}
            <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
              <div className="flex items-center gap-4">
                {/* Trainee Avatar with edit badge */}
                <div className="relative">
                  <div className="w-20 h-20 sm:w-24 sm:h-24 rounded-2xl overflow-hidden border-2 border-white/80 shadow-lg bg-[#FAF7F2] shrink-0">
                    <img
                      src={currentAvatarSrc}
                      alt={currentUser.name}
                      className="w-full h-full object-cover"
                    />
                  </div>
                  <button
                    type="button"
                    onClick={() => setIsEditModalOpen(true)}
                    className="absolute -bottom-1 -left-1 p-1.5 rounded-lg bg-[#3E2718] text-[#FAF7F2] hover:bg-[#2B1B10] cursor-pointer shadow-xs"
                    title="تعديل الصورة"
                  >
                    <Camera className="w-3 h-3 text-[#E2B77D]" />
                  </button>
                </div>

                <div className="text-white">
                  <h1 className="text-xl sm:text-2xl md:text-3xl font-black drop-shadow-sm">
                    {currentUser.name}
                  </h1>
                  <p className="text-xs text-[#EAE0D5] mt-1 flex flex-wrap items-center gap-3">
                    <span>الهوية: <strong className="text-white">{currentUser.nationalId || '1122334455'}</strong></span>
                    <span>•</span>
                    <span>الجوال: <strong className="text-white">{currentUser.phone || '05XXXXXXXX'}</strong></span>
                    <span>•</span>
                    <span className="text-[#E2B77D] font-bold">بوابة الاختبارات الرقمية</span>
                  </p>
                </div>
              </div>

              {/* Requirement: Prominent Current Level Badge overlaid on Department Banner */}
              <div className="p-3.5 sm:p-4 rounded-2xl bg-[#FAF7F2]/95 backdrop-blur-md border border-white/40 text-center shrink-0 shadow-xl self-start md:self-auto">
                <div className="text-[10px] sm:text-[11px] text-[#7A6354] font-bold">
                  المستوى التدريبي المقيد به حالياً
                </div>
                <div className="text-2xl sm:text-3xl font-black text-[#8A5832] mt-0.5">
                  {formatLevelLabel(traineeLevel)}
                </div>
                <div className="text-[10px] text-[#3A5A40] font-bold mt-1 bg-[#EBF3EC] px-2 py-0.5 rounded-full inline-block">
                  {myCourses.length} مقررات معتمدة لهذا المستوى
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Trainee Promotion Notification Banner */}
      {typeof currentUser.promotedFromLevel === 'number' && !dismissedPromotionBanner && (
        <div className="p-4 rounded-2xl bg-[#EBF3EC] border border-[#B8D4BC] text-[#2C4A32] flex items-center justify-between gap-3 shadow-xs">
          <div className="flex items-start gap-2.5 text-xs">
            <Sparkles className="w-5 h-5 text-[#3A5A40] shrink-0 mt-0.5" />
            <div>
              <div className="font-black text-sm">
                مبارك! تم ترحيلك إلى {formatFullLevelLabel(traineeLevel)} (من {formatLevelLabel(currentUser.promotedFromLevel)})
              </div>
              <p className="text-[11px] text-[#3A5A40] mt-0.5">
                {currentUser.lastPromotionReason || 'ترقية مستوى'} — تم تفعيل وإتاحة مقررات مستواك النشطة لهذا الفصل تلقائياً أدناه.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setDismissedPromotionBanner(true)}
            className="p-1.5 rounded-lg hover:bg-[#DCEBDD] text-[#2C4A32] cursor-pointer shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Trainee Quick KPIs */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="p-4 rounded-2xl bg-[#FAF7F2] border border-[#DDD0C0] shadow-xs flex items-center gap-3">
          <div className="p-3 rounded-xl bg-[#EFE4D6] text-[#8A5832]">
            <BookOpen className="w-5 h-5" />
          </div>
          <div>
            <div className="text-xs text-[#7A6354] font-semibold">المقررات النشطة المتاحة لمستواك</div>
            <div className="text-xl font-bold text-[#2B180D] tabular-nums">{myCourses.length} مقررات</div>
          </div>
        </div>

        <div className="p-4 rounded-2xl bg-[#FAF7F2] border border-[#DDD0C0] shadow-xs flex items-center gap-3">
          <div className="p-3 rounded-xl bg-[#EBF3EC] text-[#3A5A40]">
            <Clock className="w-5 h-5" />
          </div>
          <div>
            <div className="text-xs text-[#7A6354] font-semibold">
              اختبارات مستواك ({formatLevelLabel(traineeLevel)})
            </div>
            <div className="text-xl font-bold text-[#2B180D] tabular-nums">
              {myLevelPublishedExams.length} اختبار
            </div>
          </div>
        </div>

        <div className="p-4 rounded-2xl bg-[#FAF7F2] border border-[#DDD0C0] shadow-xs flex items-center gap-3">
          <div className="p-3 rounded-xl bg-[#E5EDF0] text-[#3E5C76]">
            <Award className="w-5 h-5" />
          </div>
          <div>
            <div className="text-xs text-[#7A6354] font-semibold">معدل درجاتك التراكمي</div>
            <div className="text-xl font-bold text-[#2B180D] tabular-nums">
              {avgMyScore !== null ? `${avgMyScore}%` : 'بانتظار الرصد'}
            </div>
          </div>
        </div>
      </div>

      {/* Sub-tabs */}
      <div className="flex p-1 bg-[#ECE1D4] border border-[#DDD0C0] rounded-2xl overflow-x-auto gap-1">
        <button
          type="button"
          onClick={() => setActiveSubTab('exams')}
          className={`flex-1 min-w-[165px] py-2.5 px-3 text-xs font-bold rounded-xl transition-all cursor-pointer whitespace-nowrap ${
            activeSubTab === 'exams'
              ? 'bg-[#3E2718] text-[#FAF7F2] shadow-sm'
              : 'text-[#6D5545] hover:text-[#2B180D]'
          }`}
        >
          الاختبارات المتاحة والقادمة ({myLevelPublishedExams.length})
        </button>

        <button
          type="button"
          onClick={() => setActiveSubTab('courses')}
          className={`flex-1 min-w-[180px] py-2.5 px-3 text-xs font-bold rounded-xl transition-all cursor-pointer whitespace-nowrap ${
            activeSubTab === 'courses'
              ? 'bg-[#3E2718] text-[#FAF7F2] shadow-sm'
              : 'text-[#6D5545] hover:text-[#2B180D]'
          }`}
        >
          الخطة والمستويات والمقررات ({deptCourses.length} · متاح {myCourses.length})
        </button>

        <button
          type="button"
          onClick={() => setActiveSubTab('my_results')}
          className={`flex-1 min-w-[155px] py-2.5 px-3 text-xs font-bold rounded-xl transition-all cursor-pointer whitespace-nowrap ${
            activeSubTab === 'my_results'
              ? 'bg-[#3E2718] text-[#FAF7F2] shadow-sm'
              : 'text-[#6D5545] hover:text-[#2B180D]'
          }`}
        >
          سجل درجاتي ونتائجي ({mySubmissions.length})
        </button>

        <button
          type="button"
          onClick={() => setActiveSubTab('trainee_guide')}
          className={`flex-1 min-w-[175px] py-2.5 px-3 text-xs font-bold rounded-xl transition-all cursor-pointer inline-flex items-center justify-center gap-1.5 whitespace-nowrap ${
            activeSubTab === 'trainee_guide'
              ? 'bg-[#3E2718] text-[#FAF7F2] shadow-sm'
              : 'text-[#6D5545] hover:text-[#2B180D]'
          }`}
        >
          <BookOpen className={`w-3.5 h-3.5 ${activeSubTab === 'trainee_guide' ? 'text-[#E2B77D]' : 'text-[#8A5832]'}`} />
          <span>دليل المتدرب الشامل (21 صفحة)</span>
        </button>
      </div>

      {/* ================= TAB 1: All Published Exams + Active Level Courses ================= */}
      {activeSubTab === 'exams' && (
        <div className="space-y-4">
          {/* Active Courses Summary Card for Trainee's Current Level */}
          {myCourses.length > 0 && (
            <div className="p-4 rounded-2xl bg-[#FAF7F2] border border-[#C5DEC9] space-y-3 shadow-xs">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2 text-xs font-black text-[#2C4A32]">
                  <CheckCircle2 className="w-4 h-4 text-[#3A5A40]" />
                  <span>
                    المقررات النشطة المعتمدة لمستواك ({formatLevelLabel(traineeLevel)}) — {myCourses.length} مقررات
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => setActiveSubTab('courses')}
                  className="text-[11px] font-bold text-[#8A5832] hover:underline cursor-pointer"
                >
                  عرض تفاصيل الخطة والمستويات ←
                </button>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
                {myCourses.map(course => {
                  const passed = hasTraineePassedCourse(course.code, currentUser.id, mySubmissions);
                  const activeTerm = isCourseActiveInCurrentTerm(course);
                  return (
                    <div
                      key={course.code}
                      className="p-3 rounded-xl bg-white border border-[#DDD0C0] flex flex-col justify-between gap-1.5 text-xs"
                    >
                      <div className="flex items-center justify-between gap-1.5">
                        <span className="font-mono text-[10px] font-bold text-[#8A5832]">
                          {course.code}
                        </span>
                        <span className="text-[10px] font-bold text-[#3A5A40]">
                          {passed ? '✓ مجتاز' : activeTerm ? 'نشط بالفصل' : 'مسند لك'}
                        </span>
                      </div>
                      <div className="font-bold text-[#2B180D] line-clamp-1">{course.nameAr}</div>
                      <div className="text-[10px] text-[#7A6354] tabular-nums">
                        {course.creditHours} و.م · {course.contactHours} س.أ
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* Scope & Date Filter Bar */}
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 bg-[#FAF7F2] p-3.5 rounded-2xl border border-[#DDD0C0]">
            <div className="flex flex-wrap p-1 bg-[#ECE1D4] rounded-xl w-fit gap-1">
              <button
                type="button"
                onClick={() => setExamScopeFilter('my_level')}
                className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                  examScopeFilter === 'my_level'
                    ? 'bg-[#3E2718] text-white shadow-xs'
                    : 'text-[#6D5545] hover:text-[#2B180D]'
                }`}
              >
                مستواي وتخصصي ({myLevelPublishedExams.length})
              </button>
              <button
                type="button"
                onClick={() => setExamScopeFilter('my_dept')}
                className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                  examScopeFilter === 'my_dept'
                    ? 'bg-[#3E2718] text-white shadow-xs'
                    : 'text-[#6D5545] hover:text-[#2B180D]'
                }`}
              >
                كافة مستويات تخصصي ({myDeptPublishedExams.length})
              </button>
            </div>

            <div className="flex flex-wrap items-center gap-2 text-[11px] font-bold">
              <button
                type="button"
                onClick={() => setExamScheduleFilter('all')}
                className={`px-3 py-1.5 rounded-xl border transition-all cursor-pointer ${
                  examScheduleFilter === 'all'
                    ? 'bg-[#FAF0E4] border-[#8A5832] text-[#3E2718]'
                    : 'bg-white border-[#DDD0C0] text-[#7A6354] hover:border-[#8A5832]'
                }`}
              >
                الكل ({scopedExams.length})
              </button>
              <button
                type="button"
                onClick={() => setExamScheduleFilter('available_now')}
                className={`px-3 py-1.5 rounded-xl border transition-all cursor-pointer flex items-center gap-1 ${
                  examScheduleFilter === 'available_now'
                    ? 'bg-[#EBF3EC] border-[#3A5A40] text-[#2C4A32]'
                    : 'bg-white border-[#DDD0C0] text-[#7A6354] hover:border-[#3A5A40]'
                }`}
              >
                <CheckCircle2 className="w-3.5 h-3.5" />
                <span>متاح الآن — تاريخ حالي/سابق ({availableNowExamsCount})</span>
              </button>
              <button
                type="button"
                onClick={() => setExamScheduleFilter('upcoming')}
                className={`px-3 py-1.5 rounded-xl border transition-all cursor-pointer flex items-center gap-1 ${
                  examScheduleFilter === 'upcoming'
                    ? 'bg-sky-50 border-sky-400 text-sky-900'
                    : 'bg-white border-[#DDD0C0] text-[#7A6354] hover:border-sky-400'
                }`}
              >
                <Calendar className="w-3.5 h-3.5" />
                <span>قادمة — متاحة بموعدها ({upcomingExamsCount})</span>
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {myExams.length === 0 ? (
              <div className="col-span-2 py-12 text-center text-[#7A6354] bg-[#FAF7F2] rounded-3xl border border-[#DDD0C0]">
                <Clock className="w-10 h-10 mx-auto mb-2 text-[#C4B19F]" />
                <p className="font-bold text-[#2B180D]">لا توجد اختبارات تطابق معايير العرض الحالية</p>
                <p className="text-xs text-[#8A7363] mt-1">
                  يمكنك اختيار "كل التواريخ" لعرض كافة الاختبارات المنشورة السابقة والقادمة.
                </p>
              </div>
            ) : (
              myExams.map(exam => {
                const examDept = departments.find(d => d.id === exam.departmentId);
                const examAttempts = mySubmissions
                  .filter(s => s.examId === exam.id)
                  .sort(
                    (a, b) =>
                      Date.parse(b.submittedAt || '') - Date.parse(a.submittedAt || '')
                  );
                const latestAttempt = examAttempts[0] || null;
                const schedule = getExamScheduleStatus(exam, nowMs);
                const attemptInfo = getTraineeAttemptAllowance(
                  exam,
                  mySubmissions,
                  currentUser.id,
                  nowMs
                );
                const roleAssignment = getTraineeExamRoleAssignment(exam, currentUser.id);
                const roleMeta = roleAssignment
                  ? getTraineeExamRoleMeta(roleAssignment.role)
                  : null;

                return (
                  <div
                    key={exam.id}
                    className="rounded-2xl bg-white border border-[#DDD0C0] hover:border-[#8A5832] transition-all flex flex-col justify-between overflow-hidden shadow-xs"
                  >
                    {/* Exam Banner Thumbnail if available */}
                    {exam.bannerUrl && (
                      <div className="h-28 w-full overflow-hidden relative">
                        <img
                          src={exam.bannerUrl}
                          alt={exam.title}
                          className="w-full h-full object-cover"
                        />
                        <div className="absolute inset-0 bg-gradient-to-t from-black/70 to-transparent p-2.5 flex items-end justify-between gap-2">
                          <span className="text-white text-xs font-black truncate">{exam.title}</span>
                          {examDept && (
                            <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-black/55 text-[#E2B77D] shrink-0">
                              قسم {examDept.name}
                            </span>
                          )}
                        </div>
                      </div>
                    )}

                    <div className="p-5 flex-1 flex flex-col justify-between">
                      <div>
                        <div className="flex flex-wrap items-center justify-between gap-1.5 mb-2">
                          <span
                            className="text-[11px] font-mono font-bold px-2 py-0.5 rounded bg-[#FAF7F2] text-[#8A5832] border border-[#DDD0C0]"
                            title={formatExamLevelsFull(exam)}
                          >
                            {exam.courseCode} · {formatExamLevelsBadge(exam)}
                          </span>

                          {schedule.isFutureScheduled ? (
                            <span className="text-[10px] font-bold px-2.5 py-0.5 rounded-full bg-sky-50 text-sky-900 border border-sky-200 inline-flex items-center gap-1">
                              <Calendar className="w-3 h-3 text-sky-700" />
                              <span>قريبًا: {schedule.countdownLabel}</span>
                            </span>
                          ) : latestAttempt ? (
                            latestAttempt.pendingManualGrading ? (
                              <span className="text-[10px] font-bold px-2.5 py-0.5 rounded-full bg-amber-50 text-amber-800 border border-amber-300">
                                قيد التصحيح اليدوي ({examAttempts.length} محاولة)
                              </span>
                            ) : (
                              <span className="text-[10px] font-bold px-2.5 py-0.5 rounded-full bg-[#EBF3EC] text-[#3A5A40] border border-[#C5DEC9]">
                                آخر نتيجة: {latestAttempt.finalTotalScore || latestAttempt.percentage}% · ({examAttempts.length} محاولة)
                              </span>
                            )
                          ) : (
                            <span className="text-[10px] font-bold px-2.5 py-0.5 rounded-full bg-[#FFF7ED] text-[#C2410C] border border-[#FFEDD5]">
                              متاح للتقديم الآن
                            </span>
                          )}
                        </div>

                        <h4 className="text-base font-bold text-[#2B180D] mb-1">{exam.title}</h4>
                        <div className="text-xs text-[#8A7363] mb-2">
                          {exam.courseName}
                          {examDept && ` · قسم ${examDept.name}`}
                        </div>

                        {/* Trainee Role + Schedule Start Date + Multi-Attempt Badges */}
                        <div className="flex flex-wrap items-center gap-1.5 mb-3">
                          <span
                            className={`text-[10px] font-bold px-2 py-0.5 rounded-lg border inline-flex items-center gap-1 ${
                              roleMeta
                                ? roleMeta.badgeClass
                                : 'bg-[#FAF7F2] text-[#5C4535] border-[#DDD0C0]'
                            }`}
                          >
                            <ShieldCheck className="w-3 h-3" />
                            <span>
                              دورك: {roleMeta ? roleMeta.label : 'مختبر متاح له التقديم'}
                            </span>
                          </span>

                          <span className="text-[10px] font-bold px-2 py-0.5 rounded-lg bg-[#FAF0E4] text-[#8A5832] border border-[#E0CEBA] inline-flex items-center gap-1">
                            <Repeat className="w-3 h-3" />
                            <span>{attemptInfo.statusText}</span>
                          </span>
                        </div>

                        {roleAssignment?.notes && (
                          <div className="mb-2.5 px-2.5 py-1.5 rounded-xl bg-violet-50 border border-violet-200 text-[11px] text-violet-900">
                            ملاحظة الدور المسند: <strong>{roleAssignment.notes}</strong>
                          </div>
                        )}

                        {getExamTargetLevels(exam).length > 1 && (
                          <div className="mb-2 text-[10px] font-bold text-[#4B3425] bg-[#FAF7F2] px-2.5 py-1 rounded-lg border border-[#E6DACD]">
                            المستويات المشمولة: <span className="text-[#8A5832]">{formatExamLevelsFull(exam)}</span>
                          </div>
                        )}

                        {schedule.isFutureScheduled ? (
                          <div className="mb-3 p-2.5 rounded-xl bg-sky-50 border border-sky-200 text-[11px] text-sky-900 flex items-start gap-2">
                            <Lock className="w-4 h-4 text-sky-700 shrink-0 mt-0.5" />
                            <div>
                              <div className="font-bold">
                                الاختبار منشور ومجدول بتاريخ قادم
                              </div>
                              <div className="text-[10px] text-sky-800 mt-0.5">
                                يُفتح للتقديم تلقائياً بداية من:{' '}
                                <strong>{schedule.formattedStartDate}</strong>
                              </div>
                            </div>
                          </div>
                        ) : (
                          <div className="mb-3 text-[11px] text-[#5C4535] flex items-center gap-1.5">
                            <Calendar className="w-3.5 h-3.5 text-[#3A5A40]" />
                            <span>
                              {schedule.scheduleTimingLabel} — {schedule.formattedStartDate}
                            </span>
                          </div>
                        )}

                        <p className="text-xs text-[#5C4535] line-clamp-2 mb-4 leading-relaxed">
                          {exam.instructions}
                        </p>
                      </div>

                      <div>
                        <div className="grid grid-cols-3 gap-2 py-2 px-3 bg-[#FAF7F2] rounded-xl border border-[#E6DACD] text-center text-xs mb-3">
                          <div>
                            <div className="text-[10px] text-[#7A6354]">الأسئلة</div>
                            <div className="font-bold text-[#2B180D] tabular-nums mt-0.5">
                              {exam.questions.length} فقرة
                            </div>
                          </div>
                          <div className="border-x border-[#E0D5C7]">
                            <div className="text-[10px] text-[#7A6354]">درجة الاختبار</div>
                            <div className="font-bold text-[#8A5832] tabular-nums mt-0.5">
                              {exam.totalScore || 60} درجة
                            </div>
                          </div>
                          <div>
                            <div className="text-[10px] text-[#7A6354]">المدة</div>
                            <div className="font-bold text-[#2B180D] tabular-nums mt-0.5">
                              {exam.durationMinutes} دقيقة
                            </div>
                          </div>
                        </div>

                        <div className="space-y-2">
                          {schedule.isFutureScheduled ? (
                            <button
                              type="button"
                              disabled
                              className="w-full py-2.5 px-4 rounded-xl font-bold text-xs flex items-center justify-center gap-2 bg-[#ECE1D4] text-[#7A6354] border border-[#D8C7B5] cursor-not-allowed"
                            >
                              <Lock className="w-3.5 h-3.5" />
                              <span>متاح بداية من {schedule.formattedStartDate}</span>
                            </button>
                          ) : attemptInfo.canStartAttempt ? (
                            <button
                              type="button"
                              onClick={() => {
                                setSelectedSubmissionForPreview(null);
                                setSelectedExamToTake(exam);
                              }}
                              className="w-full py-2.5 px-4 rounded-xl font-bold text-xs flex items-center justify-center gap-2 cursor-pointer shadow-sm transition-all bg-[#3E2718] hover:bg-[#2B180D] text-[#FAF7F2]"
                            >
                              {latestAttempt ? (
                                <>
                                  <Repeat className="w-3.5 h-3.5 text-[#E2B77D]" />
                                  <span>
                                    إعادة الاختبار (بدء المحاولة #{attemptInfo.usedAttempts + 1})
                                  </span>
                                </>
                              ) : (
                                <>
                                  <Play className="w-3.5 h-3.5 text-[#E2B77D]" />
                                  <span>بدء جلسة الاختبار الرقمي</span>
                                </>
                              )}
                            </button>
                          ) : (
                            <div className="w-full py-2 px-3 rounded-xl bg-amber-50 border border-amber-200 text-amber-900 font-bold text-[11px] text-center">
                              تم استنفاد عدد المحاولات المسموح بها لهذا الاختبار ({attemptInfo.maxAttempts})
                            </div>
                          )}

                          {latestAttempt && (
                            <button
                              type="button"
                              onClick={() => {
                                setSelectedSubmissionForPreview(latestAttempt);
                                setSelectedExamToTake(exam);
                              }}
                              className="w-full py-2 px-4 rounded-xl bg-[#EDE3D6] hover:bg-[#E2D5C7] text-[#4A3222] font-bold text-xs flex items-center justify-center gap-2 cursor-pointer transition-all"
                            >
                              <Eye className="w-3.5 h-3.5 text-[#8A5832]" />
                              <span>
                                معاينة آخر محاولة (#{latestAttempt.attemptNumber || examAttempts.length})
                              </span>
                            </button>
                          )}
                        </div>
                      </div>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>
      )}

      {/* ================= TAB 2: All Levels & Courses (Enrolled Unlocked / Others Locked) ================= */}
      {activeSubTab === 'courses' && (
        <div className="space-y-5">
          {/* Current Level Progress & Auto-Promotion Status Banner */}
          <div className="p-4 rounded-2xl bg-[#FAF7F2] border border-[#DDD0C0] flex flex-col md:flex-row md:items-center justify-between gap-3">
            <div className="flex items-start gap-3">
              <div className="p-2.5 rounded-xl bg-[#EFE4D6] text-[#8A5832] shrink-0">
                <Layers className="w-5 h-5" />
              </div>
              <div className="space-y-0.5 text-xs">
                <div className="font-black text-[#2B180D]">
                  خطة المقررات النشطة والمستويات — قسم {traineeDept?.name}
                </div>
                <p className="text-[11px] text-[#6B5344]">
                  تُفتح المقررات النشطة لمستواك الحالي ({formatLevelLabel(traineeLevel)}) تلقائياً حسب الخطة المعتمدة، وعند اجتيازك لجميع مقررات مستواك{' '}
                  <strong className="text-[#3A5A40]">يتم ترحيلك تلقائياً إلى المستوى الأعلى</strong>.
                </p>
              </div>
            </div>

            <div
              className={`px-3.5 py-2 rounded-xl border text-xs font-bold shrink-0 flex items-center gap-2 ${
                evalStatus.isEligibleForPromotion || levelProgress.allCurrentPassed
                  ? 'bg-[#EBF3EC] border-[#C5DEC9] text-[#2C4A32]'
                  : 'bg-white border-[#D8C7B5] text-[#4B3425]'
              }`}
            >
              {evalStatus.isEligibleForPromotion || levelProgress.allCurrentPassed ? (
                <>
                  <CheckCircle2 className="w-4 h-4 text-[#3A5A40]" />
                  <span>
                    اجتزت جميع مقررات مستواك ({evalStatus.passedCount}/{evalStatus.totalCount})
                    {evalStatus.nextLevel ? ` · مؤهل لـ ${formatLevelLabel(evalStatus.nextLevel)}` : ''}
                  </span>
                </>
              ) : (
                <>
                  <TrendingUp className="w-4 h-4 text-[#8A5832]" />
                  <span className="tabular-nums">
                    اجتياز المستوى الحالي: {evalStatus.passedCount} من {evalStatus.totalCount} مقررات ({evalStatus.passProgressPercent}%)
                  </span>
                </>
              )}
            </div>
          </div>

          {/* All Levels Tabs Strip */}
          <div className="grid grid-cols-3 sm:grid-cols-5 lg:grid-cols-9 gap-2 bg-[#FAF7F2] p-2 rounded-2xl border border-[#DDD0C0]">
            {visibleLevelsList.map(lvl => {
              const lvlCourses = deptCourses.filter(c => doesCourseMatchLevel(c, lvl));
              const unlockedInLvl = lvlCourses.filter(c =>
                isCourseAvailableToTrainee(c, currentUser)
              ).length;
              const isSelectedTab = selectedCurriculumLevel === lvl;
              const isMyLevel = lvl === traineeLevel;

              return (
                <button
                  key={lvl}
                  type="button"
                  onClick={() => setSelectedCurriculumLevel(lvl)}
                  className={`p-2.5 rounded-xl border text-center transition-all cursor-pointer relative ${
                    isSelectedTab
                      ? 'bg-[#3E2718] text-[#FAF7F2] border-[#8A5832] shadow-sm'
                      : unlockedInLvl > 0
                      ? 'bg-[#EBF3EC] border-[#588157]/40 text-[#2C4A32] hover:border-[#3A5A40]'
                      : 'bg-white border-[#E0D5C7] text-[#6D5545] hover:border-[#8A5832]'
                  }`}
                >
                  <div className="text-[10px] font-bold leading-none">
                    {lvl === COMPLEMENTARY_LEVEL ? 'تجسيري' : 'المستوى'}
                  </div>
                  <div className="text-sm font-black mt-1 tabular-nums">
                    {lvl === COMPLEMENTARY_LEVEL ? 'التكميلي' : lvl}
                  </div>
                  <div
                    className={`text-[10px] mt-1 font-semibold tabular-nums ${
                      isSelectedTab ? 'text-[#E2B77D]' : unlockedInLvl > 0 ? 'text-[#3A5A40]' : 'text-[#8A7363]'
                    }`}
                  >
                    {unlockedInLvl > 0
                      ? `متاح ${unlockedInLvl}/${lvlCourses.length}`
                      : `${lvlCourses.length} مغلق`}
                  </div>
                  {isMyLevel && (
                    <span className="block text-[9px] mt-0.5 font-black text-[#C89D66]">
                      مستواك الحالي
                    </span>
                  )}
                </button>
              );
            })}
          </div>

          {/* Courses Grid for Selected Level */}
          {visibleLevelCourses.length === 0 ? (
            <div className="py-10 text-center text-[#7A6354] bg-[#FAF7F2] rounded-3xl border border-[#DDD0C0] text-xs">
              لا توجد مقررات مسجلة ضمن {formatFullLevelLabel(selectedCurriculumLevel)} لهذا القسم.
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-4">
              {visibleLevelCourses.map(course => {
                const isAvailable = isCourseAvailableToTrainee(course, currentUser);
                const isCompleted = hasTraineeCompletedCourse(
                  course.code,
                  currentUser.id,
                  mySubmissions
                );
                const courseExam = isAvailable
                  ? deptPublishedExams.find(e => e.courseCode === course.code)
                  : undefined;

                const bannerSrc =
                  course.bannerUrl ||
                  generateCourseBanner({
                    code: course.code,
                    nameAr: course.nameAr,
                    nameEn: course.nameEn,
                    departmentId: course.departmentId,
                    level: course.level
                  });

                return (
                  <div
                    key={course.code}
                    className={`rounded-2xl border shadow-xs flex flex-col justify-between overflow-hidden transition-all ${
                      isAvailable
                        ? 'bg-white border-[#C5DEC9] hover:border-[#3A5A40]'
                        : 'bg-[#F5F1EB] border-[#E0D5C7] opacity-85'
                    }`}
                  >
                    {/* Course Banner with Lock/Available Overlay */}
                    <div className="h-24 w-full overflow-hidden relative bg-[#2D1C12]">
                      <img
                        src={bannerSrc}
                        alt={course.nameAr}
                        className={`w-full h-full object-cover ${!isAvailable ? 'grayscale opacity-55' : ''}`}
                      />
                      <div className="absolute inset-0 bg-gradient-to-t from-black/70 via-black/15 to-transparent p-2.5 flex items-end justify-between">
                        {isAvailable ? (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-[#3A5A40] text-white text-[10px] font-bold shadow-xs">
                            <CheckCircle2 className="w-3 h-3" />
                            <span>{isCompleted ? 'متاح · تم تقديم الاختبار' : 'متاح ومسجل حالياً'}</span>
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-[#3E2718]/90 text-[#F3D7B0] text-[10px] font-bold shadow-xs">
                            <Lock className="w-3 h-3" />
                            <span>مغلق حتى الإسناد من المدرب</span>
                          </span>
                        )}
                      </div>
                    </div>

                      <div className="p-5 flex-1 flex flex-col justify-between">
                      <div>
                        <div className="flex items-center justify-between mb-2">
                          <span className="text-[10px] font-mono font-bold px-2 py-0.5 rounded bg-[#FAF7F2] text-[#8A5832] border border-[#DDD0C0]">
                            {course.code}
                          </span>
                          <span className="text-[10px] text-[#7A6354] font-semibold">
                            {isCourseActiveInCurrentTerm(course) ? 'مقرر نشط بالفصل · ' : ''}
                            {course.isGeneralCourse ? 'مادة عامة · ' : ''}
                            {course.creditHours} ساعات معتمدة
                          </span>
                        </div>
                        <h4 className="text-sm font-bold text-[#2B180D] mb-1">{course.nameAr}</h4>
                        <div className="text-[11px] text-[#8A7363] mb-3">{course.nameEn}</div>
                        {course.description && (
                          <p className="text-xs text-[#5C4535] leading-relaxed line-clamp-3">
                            {course.description}
                          </p>
                        )}
                      </div>

                      <div className="pt-3 mt-4 border-t border-[#F0E6DC] space-y-2.5">
                        <div className="flex items-center justify-between text-[11px]">
                          <span className="text-[#3A5A40] font-bold">
                            {formatFullLevelLabel(course.level)}
                          </span>
                          <span className="text-[#8A5832] font-semibold">
                            {course.contactHours} ساعات اتصال
                          </span>
                        </div>

                        {isAvailable ? (
                          courseExam ? (
                            <button
                              type="button"
                              disabled={getExamScheduleStatus(courseExam, nowMs).isFutureScheduled}
                              onClick={() => {
                                setSelectedSubmissionForPreview(null);
                                setSelectedExamToTake(courseExam);
                              }}
                              className={`w-full py-2 px-3 rounded-xl text-[11px] font-bold flex items-center justify-center gap-1.5 ${
                                getExamScheduleStatus(courseExam, nowMs).isFutureScheduled
                                  ? 'bg-[#ECE1D4] text-[#7A6354] cursor-not-allowed'
                                  : 'bg-[#3E2718] hover:bg-[#2B1B10] text-[#FAF7F2] cursor-pointer'
                              }`}
                            >
                              {getExamScheduleStatus(courseExam, nowMs).isFutureScheduled ? (
                                <>
                                  <Lock className="w-3 h-3" />
                                  <span>يُفتح {getExamScheduleStatus(courseExam, nowMs).formattedStartDate}</span>
                                </>
                              ) : (
                                <>
                                  <Play className="w-3 h-3 text-[#E2B77D]" />
                                  <span>فتح اختبار المقرر</span>
                                </>
                              )}
                            </button>
                          ) : (
                            <div className="py-1.5 px-2.5 rounded-lg bg-[#EBF3EC] text-[#2C4A32] text-[10px] font-bold text-center">
                              مقرر نشط ومتاح في خطتك الحالية
                            </div>
                          )
                        ) : (
                          <div className="py-1.5 px-2.5 rounded-lg bg-[#EDE3D6] text-[#6B5344] text-[10px] font-semibold flex items-center justify-center gap-1.5">
                            <Lock className="w-3 h-3 text-[#8A5832]" />
                            <span>يُفتح بعد إسناده من المدرب</span>
                          </div>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* ================= TAB 3: Results ================= */}
      {activeSubTab === 'my_results' && (
        <div className="bg-white border border-[#DDD0C0] rounded-2xl overflow-hidden shadow-xs">
          <div className="overflow-x-auto">
            <table className="w-full text-right border-collapse">
              <thead>
                <tr className="border-b border-[#E6DACD] bg-[#FAF7F2] text-[11px] font-bold text-[#6D5545]">
                  <th className="py-3 px-4">عنوان الاختبار</th>
                  <th className="py-3 px-4">رمز المقرر</th>
                  <th className="py-3 px-4 text-center">الاختبار (من 60)</th>
                  <th className="py-3 px-4 text-center">أعمال السنة (من 40)</th>
                  <th className="py-3 px-4 text-center">المجموع الكلي (من 100)</th>
                  <th className="py-3 px-4 text-center">الحالة</th>
                  <th className="py-3 px-4">تاريخ التسليم</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EFE6DC] text-xs">
                {mySubmissions.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="py-12 text-center text-[#8A7363]">
                      <Award className="w-8 h-8 mx-auto mb-2 text-[#C4B19F]" />
                      <p className="font-semibold text-[#2B180D]">لم تقم بتقديم أي اختبارات بعد</p>
                    </td>
                  </tr>
                ) : (
                  mySubmissions.map(sub => {
                    const ex = sub.examScore !== undefined ? sub.examScore : Math.round((sub.score / (sub.totalScore || 60)) * 60);
                    const cw = sub.courseworkScore !== undefined ? sub.courseworkScore : 35;
                    const tot = Math.min(100, ex + cw);

                    return (
                      <tr key={sub.id} className="hover:bg-[#FAF7F2]/60 transition-colors">
                        <td className="py-3 px-4 font-bold text-[#2B180D]">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span>{sub.examTitle}</span>
                            {sub.attemptNumber && (
                              <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-[#FAF0E4] text-[#8A5832] border border-[#E0CEBA]">
                                المحاولة #{sub.attemptNumber}
                              </span>
                            )}
                            {sub.traineeExamRole && (
                              <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-violet-50 text-violet-900 border border-violet-200">
                                {sub.traineeExamRole}
                              </span>
                            )}
                          </div>
                          {sub.trainerFeedback && (
                            <div className="text-[10px] font-normal text-[#6D5545] mt-0.5 line-clamp-1">
                              ملاحظة المدرب: {sub.trainerFeedback}
                            </div>
                          )}
                        </td>
                        <td className="py-3 px-4 font-mono font-bold text-[#8A5832]">{sub.courseCode}</td>
                        <td className="py-3 px-4 text-center tabular-nums font-bold text-[#2B180D]">
                          {sub.pendingManualGrading ? 'بانتظار التصحيح' : `${ex} / 60`}
                        </td>
                        <td className="py-3 px-4 text-center tabular-nums font-bold text-[#3A5A40]">
                          {cw} / 40
                        </td>
                        <td className="py-3 px-4 text-center tabular-nums font-black text-[#8A5832] text-sm">
                          {sub.pendingManualGrading ? '—' : `${tot} / 100`}
                        </td>
                        <td className="py-3 px-4 text-center">
                          {sub.pendingManualGrading ? (
                            <span className="text-[10px] font-bold px-2.5 py-0.5 rounded-full border bg-amber-50 text-amber-800 border-amber-300">
                              قيد التصحيح اليدوي
                            </span>
                          ) : (
                            <span
                              className={`text-[10px] font-bold px-2.5 py-0.5 rounded-full border ${
                                tot >= 60
                                  ? 'bg-[#EBF3EC] text-[#3A5A40] border-[#C5DEC9]'
                                  : 'bg-[#FDF0EE] text-[#A24838] border-[#F2C4BE]'
                              }`}
                            >
                              {tot >= 60 ? 'ناجح' : 'راسب'}
                            </span>
                          )}
                        </td>
                        <td className="py-3 px-4 text-[#7A6354] text-[11px] tabular-nums">
                          {sub.submittedAt.slice(0, 16).replace('T', ' ')}
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* ================= TAB 4: Dedicated Full Trainee Guide (دليل المتدرب الشامل) ================= */}
      {activeSubTab === 'trainee_guide' && <TraineeGuideTab />}

      {/* ================= EDIT TRAINEE PROFILE MODAL ================= */}
      {isEditModalOpen && (
        <div className="fixed inset-0 z-50 bg-[#2B180D]/75 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-[#FAF7F2] border border-[#DDD0C0] rounded-3xl max-w-lg w-full p-6 shadow-2xl space-y-4 text-xs max-h-[90vh] overflow-y-auto" dir="rtl">
            <div className="flex items-center justify-between pb-3 border-b border-[#E6DACD]">
              <div className="flex items-center gap-2">
                <div className="p-2 rounded-xl bg-[#FAF0E4] text-[#8A5832]">
                  <Edit2 className="w-4 h-4" />
                </div>
                <div>
                  <h4 className="font-bold text-sm text-[#2B180D]">تعديل بيانات المتدرب</h4>
                  <p className="text-[11px] text-[#7A6354]">
                    يمكنك تعديل صورتك الشخصية، مستواك التدريبي، وبيانات التواصل
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setIsEditModalOpen(false)}
                className="text-[#8A7363] hover:text-[#2B180D] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {saveSuccessMsg && (
              <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                <span>{saveSuccessMsg}</span>
              </div>
            )}

            <form onSubmit={handleSaveProfile} className="space-y-4">
              {/* Profile Picture / Avatar */}
              <div>
                <label className="block font-bold text-[#4B3425] mb-2">الصورة الشخصية:</label>
                <div className="flex items-center gap-4 mb-3">
                  <div className="w-16 h-16 rounded-2xl overflow-hidden border border-[#D8C7B5] bg-white shrink-0">
                    {editAvatar ? (
                      <img src={editAvatar} alt="معاينة" className="w-full h-full object-cover" />
                    ) : (
                      <div className="w-full h-full flex items-center justify-center bg-[#EFE4D6] text-[#8A5832]">
                        <User className="w-8 h-8" />
                      </div>
                    )}
                  </div>

                  <div className="space-y-1.5 flex-1">
                    <label
                      htmlFor="trainee-avatar-upload"
                      className="px-3 py-1.5 rounded-xl bg-[#3E2718] hover:bg-[#2B1B10] text-white font-bold text-xs inline-flex items-center gap-1.5 cursor-pointer shadow-xs"
                    >
                      <Camera className="w-3.5 h-3.5 text-[#E2B77D]" />
                      <span>رفع صورة من جهازك</span>
                      <input
                        type="file"
                        id="trainee-avatar-upload"
                        accept="image/*"
                        onChange={handleDeviceAvatarUpload}
                        className="hidden"
                      />
                    </label>
                    <input
                      type="text"
                      placeholder="أو ضع رابط صورة مباشر..."
                      value={editAvatar}
                      onChange={e => setEditAvatar(e.target.value)}
                      className="w-full px-3 py-1.5 bg-white border border-[#D8C7B5] rounded-xl text-xs text-[#2B180D] focus:outline-none focus:border-[#8A5832]"
                    />
                  </div>
                </div>

                {/* Preset Saudi Male Cartoon / 3D Avatars */}
                <div className="space-y-1.5">
                  <span className="text-[10px] text-[#7A6354] font-bold block">
                    اختر شخصية كرتونية سعودية جاهزة:
                  </span>
                  <div className="flex flex-wrap items-center gap-2">
                    {SAUDI_CARTOON_AVATARS.map(preset => (
                      <button
                        key={preset.id}
                        type="button"
                        onClick={() => setEditAvatar(preset.url)}
                        title={preset.label}
                        className={`w-10 h-10 rounded-xl overflow-hidden border transition-all cursor-pointer bg-white ${
                          editAvatar === preset.url
                            ? 'ring-2 ring-[#8A5832] border-[#8A5832] scale-105'
                            : 'border-[#D8C7B5] hover:border-[#8A5832]'
                        }`}
                      >
                        <img src={preset.url} alt={preset.label} className="w-full h-full object-cover" />
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              {/* Full Name */}
              <div>
                <label className="block font-bold text-[#4B3425] mb-1">الاسم الكامل *</label>
                <div className="relative">
                  <User className="w-4 h-4 text-[#8A7363] absolute right-3 top-2.5" />
                  <input
                    type="text"
                    required
                    value={editName}
                    onChange={e => setEditName(e.target.value)}
                    className="w-full pl-3 pr-9 py-2 bg-white border border-[#D8C7B5] rounded-xl text-xs text-[#2B180D] focus:outline-none focus:border-[#8A5832]"
                  />
                </div>
              </div>

              {/* Current Level Info (Trainer-Managed) */}
              <div className="p-3 rounded-xl bg-[#EFE4D6]/60 border border-[#D8C7B5] flex items-center justify-between gap-2">
                <div>
                  <span className="text-[11px] font-bold text-[#4B3425] block">
                    المستوى التدريبي المسجل حالياً
                  </span>
                  <span className="text-[10px] text-[#7A6354]">
                    يتم إسناد مقررات المستوى القادم عبر مدرب القسم بعد إنهاء مقرراتك الحالية
                  </span>
                </div>
                <span className="px-3 py-1 rounded-lg bg-[#3E2718] text-[#E2B77D] font-black text-xs shrink-0">
                  {formatFullLevelLabel(traineeLevel)}
                </span>
              </div>

              {/* Contact Info (Phone & National ID) */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-[#4B3425] mb-1">رقم الهوية الوطنية</label>
                  <input
                    type="text"
                    value={editNationalId}
                    onChange={e => setEditNationalId(e.target.value)}
                    className="w-full px-3 py-2 bg-white border border-[#D8C7B5] rounded-xl text-xs text-[#2B180D] focus:outline-none focus:border-[#8A5832]"
                  />
                </div>
                <div>
                  <label className="block font-bold text-[#4B3425] mb-1">رقم الجوال</label>
                  <div className="relative">
                    <Phone className="w-3.5 h-3.5 text-[#8A7363] absolute right-3 top-2.5" />
                    <input
                      type="text"
                      value={editPhone}
                      onChange={e => setEditPhone(e.target.value)}
                      className="w-full pl-3 pr-8 py-2 bg-white border border-[#D8C7B5] rounded-xl text-xs text-[#2B180D] focus:outline-none focus:border-[#8A5832]"
                    />
                  </div>
                </div>
              </div>

              {/* Email & Password */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-[#4B3425] mb-1">البريد الإلكتروني</label>
                  <div className="relative">
                    <Mail className="w-3.5 h-3.5 text-[#8A7363] absolute right-3 top-2.5" />
                    <input
                      type="email"
                      value={editEmail}
                      onChange={e => setEditEmail(e.target.value)}
                      className="w-full pl-3 pr-8 py-2 bg-white border border-[#D8C7B5] rounded-xl text-xs text-[#2B180D] focus:outline-none focus:border-[#8A5832]"
                    />
                  </div>
                </div>
                <div>
                  <label className="block font-bold text-[#4B3425] mb-1">تغيير كلمة المرور</label>
                  <div className="relative">
                    <Lock className="w-3.5 h-3.5 text-[#8A7363] absolute right-3 top-2.5" />
                    <input
                      type="password"
                      placeholder="كلمة مرور جديدة (اختياري)"
                      value={editPassword}
                      onChange={e => setEditPassword(e.target.value)}
                      className="w-full pl-3 pr-8 py-2 bg-white border border-[#D8C7B5] rounded-xl text-xs text-[#2B180D] focus:outline-none focus:border-[#8A5832]"
                    />
                  </div>
                </div>
              </div>

              <div className="flex items-center gap-2 pt-2">
                <button
                  type="submit"
                  className="flex-1 py-2.5 rounded-xl bg-[#3E2718] hover:bg-[#2B180D] text-[#FAF7F2] font-bold text-xs flex items-center justify-center gap-1.5 cursor-pointer shadow-sm transition-all"
                >
                  <Save className="w-4 h-4 text-[#E2B77D]" />
                  <span>حفظ التعديلات وتحديث الحساب</span>
                </button>
                <button
                  type="button"
                  onClick={() => setIsEditModalOpen(false)}
                  className="px-4 py-2.5 rounded-xl bg-[#E2D5C7] text-[#4A3222] font-bold text-xs cursor-pointer"
                >
                  إلغاء
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Exam Simulator Modal */}
      {selectedExamToTake && (
        <ExamSimulatorModal
          exam={selectedExamToTake}
          isOpen={!!selectedExamToTake}
          onClose={() => {
            setSelectedExamToTake(null);
            setSelectedSubmissionForPreview(null);
          }}
          initialSubmission={selectedSubmissionForPreview}
        />
      )}
    </div>
  );
};
