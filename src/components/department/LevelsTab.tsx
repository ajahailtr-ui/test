import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  BarChart3,
  BookOpen,
  Building2,
  Check,
  CheckCircle2,
  Clock,
  CopyPlus,
  Eye,
  EyeOff,
  FileCheck2,
  FileDown,
  FilePlus2,
  Globe,
  ImagePlus,
  Layers,
  Lock,
  Play,
  Plus,
  Power,
  RotateCcw,
  Sparkles,
  Trash2,
  Users,
  X
} from 'lucide-react';
import {
  Bar,
  CartesianGrid,
  ComposedChart,
  Legend,
  Line,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis
} from 'recharts';
import { useApp } from '../../context/AppContext';
import {
  ACTIVE_LEVELS_BY_DEPT,
  GENERAL_NON_SPECIALIZED_COURSE_PRESETS,
  GeneralCoursePreset
} from '../../data/activeSchedule';
import { Course, DepartmentId, Exam } from '../../types';
import { generateCourseBanner } from '../../utils/bannerGenerator';
import {
  doesCourseMatchLevel,
  isCourseActiveInCurrentTerm,
  isCourseAvailableToTrainee
} from '../../utils/courseAccess';
import { processQuestionImageFile } from '../../utils/imageUpload';
import {
  ALL_LEVELS,
  COMPLEMENTARY_LEVEL,
  formatFullLevelLabel,
  formatLevelLabel,
  formatShortLevelLabel,
  getDefaultLevelForDepartment
} from '../../utils/levels';
import { downloadElementAsPdf } from '../../utils/pdfExport';
import {
  ADMIN_ONLY_COURSES_NOTICE,
  canBuildExams,
  canManageCourse,
  canManageDepartment,
  filterCoursesForUser,
  isAdminUser,
  isEnglishSpecializationTrainer,
  isExamVisibleToUser,
  isGeneralNonSpecializedCourse,
  isMohammedMorsyTrainer
} from '../../utils/permissions';
import { getDefaultSaudiAvatar } from '../../utils/saudiAvatars';
import { CourseTrainerPortfolioModal } from './CourseTrainerPortfolioModal';
import { ExamSimulatorModal } from './ExamSimulatorModal';
import { ExamsTab } from './ExamsTab';
import { ExamWizardModal } from './ExamWizardModal';

interface LevelsTabProps {
  departmentId: DepartmentId;
}

const DEPT_CODE_PREFIX: Record<DepartmentId, string> = {
  surveying: 'SSRV',
  civil: 'CCIV',
  software: 'IPRG',
  medical: 'EBMT',
  bridging: 'BRDG'
};

export const LevelsTab: React.FC<LevelsTabProps> = ({ departmentId }) => {
  const {
    courses,
    exams,
    users,
    departments,
    trainerPortfolios,
    addCourse,
    updateCourse,
    deleteCourse,
    duplicateCourse,
    currentUser,
    assignTraineeToCourse,
    removeTraineeFromCourse
  } = useApp();

  const levels = ALL_LEVELS;
  const isAdmin = isAdminUser(currentUser);
  const canBuild = canBuildExams(currentUser);
  const isEnglishTrainer = isEnglishSpecializationTrainer(currentUser);
  const isMorsy = isMohammedMorsyTrainer(currentUser);
  const isMorsyOutsideSoftware = isMorsy && departmentId !== 'software';
  const canManage = canManageDepartment(currentUser, departmentId);
  const canAddCoursesHere = isAdmin;
  const canOpenTrainerPortfolio = canManage || currentUser.role === 'trainer';

  const deptVisibleCourses = useMemo(
    () => filterCoursesForUser(currentUser, courses.filter(c => c.departmentId === departmentId)),
    [courses, departmentId, currentUser]
  );

  const visibleDeptExams = useMemo(
    () =>
      exams.filter(
        e =>
          e.status !== 'archived' &&
          e.departmentId === departmentId &&
          isExamVisibleToUser(currentUser, e, courses)
      ),
    [exams, departmentId, currentUser, courses]
  );

  const [activeLevel, setActiveLevel] = useState<number>(() => {
    if (isEnglishSpecializationTrainer(currentUser)) {
      const firstMatch = courses.find(
        c =>
          c.departmentId === departmentId &&
          filterCoursesForUser(currentUser, [c]).length > 0
      );
      if (firstMatch) return firstMatch.level;
    }
    if (isMohammedMorsyTrainer(currentUser) && departmentId !== 'software') {
      const firstGen = courses.find(
        c =>
          c.departmentId === departmentId &&
          isGeneralNonSpecializedCourse(c) &&
          isCourseActiveInCurrentTerm(c)
      );
      if (firstGen) return firstGen.level;
    }
    return ACTIVE_LEVELS_BY_DEPT[departmentId]?.[0] ?? getDefaultLevelForDepartment(departmentId);
  });

  const [statusFilter, setStatusFilter] = useState<'all' | 'active' | 'inactive'>('all');
  const [actionFeedback, setActionFeedback] = useState<string>('');
  const [restrictionNotice, setRestrictionNotice] = useState<string>('');

  const [isAddCourseModalOpen, setIsAddCourseModalOpen] = useState(false);
  const [duplicatingCourse, setDuplicatingCourse] = useState<Course | null>(null);
  const [selectedCourseForEnrollment, setSelectedCourseForEnrollment] = useState<Course | null>(null);
  const [selectedCourseForPortfolio, setSelectedCourseForPortfolio] = useState<Course | null>(null);
  const [pendingDeleteCourse, setPendingDeleteCourse] = useState<Course | null>(null);
  const [deleteCoursePassword, setDeleteCoursePassword] = useState('');
  const [deleteCourseError, setDeleteCourseError] = useState('');
  const [showDeleteCoursePassword, setShowDeleteCoursePassword] = useState(false);
  const [examWizardCourse, setExamWizardCourse] = useState<Course | null>(null);
  const [editingCourseExam, setEditingCourseExam] = useState<Exam | null>(null);
  const [wizardInitialStep, setWizardInitialStep] = useState<1 | 2 | 3>(2);
  const [simulatorExam, setSimulatorExam] = useState<Exam | null>(null);
  const [focusedCourseForExams, setFocusedCourseForExams] = useState<Course | null>(null);
  const [isExportingPdf, setIsExportingPdf] = useState(false);
  const levelsPdfRef = useRef<HTMLDivElement>(null);
  const examsSectionRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    setFocusedCourseForExams(null);
  }, [departmentId]);

  // Add Course Form State
  const [newCode, setNewCode] = useState('');
  const [newNameAr, setNewNameAr] = useState('');
  const [newNameEn, setNewNameEn] = useState('');
  const [newCreditHours, setNewCreditHours] = useState(3);
  const [newContactHours, setNewContactHours] = useState(4);
  const [newDesc, setNewDesc] = useState('');
  const [newBannerUrl, setNewBannerUrl] = useState('');
  const [newIsActive, setNewIsActive] = useState(true);
  const [newIsGeneral, setNewIsGeneral] = useState(isMorsyOutsideSoftware);
  const [newActiveLevels, setNewActiveLevels] = useState<number[]>([activeLevel]);
  const [newTargetDeptIds, setNewTargetDeptIds] = useState<DepartmentId[]>([departmentId]);

  // Duplicate Course Form State
  const [dupNewCode, setDupNewCode] = useState('');
  const [dupNewNameAr, setDupNewNameAr] = useState('');
  const [dupNewNameEn, setDupNewNameEn] = useState('');
  const [dupTargetDeptId, setDupTargetDeptId] = useState<DepartmentId>(departmentId);
  const [dupTargetLevel, setDupTargetLevel] = useState<number>(activeLevel);
  const [dupActiveLevels, setDupActiveLevels] = useState<number[]>([activeLevel]);
  const [dupIsActive, setDupIsActive] = useState<boolean>(true);
  const [dupIsGeneral, setDupIsGeneral] = useState<boolean>(false);
  const [dupCopyEnrollments, setDupCopyEnrollments] = useState<boolean>(false);
  const [dupError, setDupError] = useState<string>('');

  const levelCoursesAll = useMemo(
    () => deptVisibleCourses.filter(c => doesCourseMatchLevel(c, activeLevel)),
    [deptVisibleCourses, activeLevel]
  );

  const activeInLevelCount = useMemo(
    () => levelCoursesAll.filter(isCourseActiveInCurrentTerm).length,
    [levelCoursesAll]
  );

  const inactiveInLevelCount = levelCoursesAll.length - activeInLevelCount;

  const levelCourses = useMemo(() => {
    if (statusFilter === 'active') return levelCoursesAll.filter(isCourseActiveInCurrentTerm);
    if (statusFilter === 'inactive') return levelCoursesAll.filter(c => !isCourseActiveInCurrentTerm(c));
    return levelCoursesAll;
  }, [levelCoursesAll, statusFilter]);

  const levelTrainees = useMemo(
    () =>
      users.filter(
        u => u.role === 'trainee' && u.departmentId === departmentId && u.levelNumber === activeLevel
      ),
    [users, departmentId, activeLevel]
  );

  const showTimedFeedback = (msg: string) => {
    setActionFeedback(msg);
    setTimeout(() => setActionFeedback(prev => (prev === msg ? '' : prev)), 4000);
  };

  const showTimedRestrictionNotice = (msg: string = ADMIN_ONLY_COURSES_NOTICE) => {
    setRestrictionNotice(msg);
    setTimeout(() => setRestrictionNotice(prev => (prev === msg ? '' : prev)), 5000);
  };

  const openDeleteCourseModal = (course: Course) => {
    if (!isAdmin) {
      showTimedRestrictionNotice();
      return;
    }
    setPendingDeleteCourse(course);
    setDeleteCoursePassword('');
    setDeleteCourseError('');
    setShowDeleteCoursePassword(false);
  };

  const closeDeleteCourseModal = () => {
    setPendingDeleteCourse(null);
    setDeleteCoursePassword('');
    setDeleteCourseError('');
    setShowDeleteCoursePassword(false);
  };

  const handleConfirmDeleteCourse = (e: React.FormEvent) => {
    e.preventDefault();
    if (!pendingDeleteCourse) return;
    if (!isAdmin) {
      setDeleteCourseError(ADMIN_ONLY_COURSES_NOTICE);
      return;
    }
    if (!deleteCoursePassword.trim()) {
      setDeleteCourseError('يرجى إدخال كلمة المرور المعتمدة لإتمام حذف المقرر.');
      return;
    }
    const result = deleteCourse(pendingDeleteCourse.code, deleteCoursePassword);
    if (!result.ok) {
      setDeleteCourseError(
        result.error || 'كلمة المرور غير صحيحة. لا يمكن حذف المقرر.'
      );
      return;
    }
    const deletedName = pendingDeleteCourse.nameAr;
    closeDeleteCourseModal();
    showTimedFeedback(`تم حذف المقرر (${deletedName}).`);
  };

  const autoGeneratedBannerPreview = generateCourseBanner({
    code: newCode.trim().toUpperCase() || 'CRS-100',
    nameAr: newNameAr.trim() || 'مقرر تخصصي معتمد',
    nameEn: newNameEn.trim(),
    departmentId,
    level: activeLevel
  });

  const handleOpenAddModal = () => {
    if (!isAdmin) {
      showTimedRestrictionNotice();
      return;
    }
    setNewCode('');
    setNewNameAr('');
    setNewNameEn('');
    setNewCreditHours(3);
    setNewContactHours(4);
    setNewDesc('');
    setNewBannerUrl('');
    setNewIsActive(true);
    setNewIsGeneral(isMorsyOutsideSoftware);
    setNewActiveLevels([activeLevel]);
    setNewTargetDeptIds([departmentId]);
    setIsAddCourseModalOpen(true);
  };

  const handleApplyGeneralPreset = (preset: GeneralCoursePreset) => {
    const prefix = DEPT_CODE_PREFIX[departmentId] || 'GEN';
    setNewCode(`${prefix}-${preset.codeSuffix}-${activeLevel}`);
    setNewNameAr(preset.nameAr);
    setNewNameEn(preset.nameEn);
    setNewCreditHours(preset.creditHours);
    setNewContactHours(preset.contactHours);
    setNewDesc(preset.description);
    setNewIsGeneral(true);
  };

  const handleCustomCourseBannerUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const processed = await processQuestionImageFile(file);
      setNewBannerUrl(processed.dataUrl);
    } catch {
      // Keep auto-generated banner on invalid file
    } finally {
      e.target.value = '';
    }
  };

  const buildUniqueCourseCode = (desiredCode: string, targetDept: DepartmentId, existingCodes: Set<string>): string => {
    const prefix = DEPT_CODE_PREFIX[targetDept] || targetDept.toUpperCase();
    let candidate = desiredCode.trim().toUpperCase();
    if (newTargetDeptIds.length > 1 && !candidate.startsWith(prefix)) {
      candidate = `${prefix}-${candidate.replace(/^(SSRV|CCIV|IPRG|EBMT|BRDG)-?/i, '')}`;
    }
    if (!existingCodes.has(candidate)) return candidate;
    let counter = 2;
    while (existingCodes.has(`${candidate}-${counter}`)) {
      counter += 1;
    }
    return `${candidate}-${counter}`;
  };

  const handleAddCourseSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!isAdmin) {
      setIsAddCourseModalOpen(false);
      showTimedRestrictionNotice();
      return;
    }
    if (!newCode.trim() || !newNameAr.trim()) return;

    const cleanNameAr = newNameAr.trim();
    const cleanNameEn = newNameEn.trim() || newCode.trim().toUpperCase();
    const normalizedLevels = Array.from(new Set([activeLevel, ...newActiveLevels])).sort((a, b) => a - b);
    const targetDepts: DepartmentId[] =
      (currentUser.role === 'admin' || isMorsy) && (newIsGeneral || isMorsyOutsideSoftware) && newTargetDeptIds.length > 0
        ? newTargetDeptIds
        : [departmentId];

    const existingCodes = new Set(courses.map(c => c.code.trim().toUpperCase()));
    const createdCodes: string[] = [];

    targetDepts.forEach(tDept => {
      const isGeneralForTarget = isMorsy && tDept !== 'software' ? true : newIsGeneral;
      const finalCode = buildUniqueCourseCode(newCode, tDept, existingCodes);
      existingCodes.add(finalCode);

      const resolvedBanner =
        newBannerUrl.trim() ||
        generateCourseBanner({
          code: finalCode,
          nameAr: cleanNameAr,
          nameEn: cleanNameEn,
          departmentId: tDept,
          level: activeLevel
        });

      const created = addCourse({
        code: finalCode,
        nameAr: cleanNameAr,
        nameEn: cleanNameEn,
        creditHours: Number(newCreditHours),
        contactHours: Number(newContactHours),
        level: activeLevel,
        activeLevels: normalizedLevels,
        departmentId: tDept,
        description:
          newDesc.trim() ||
          (isGeneralForTarget
            ? 'مقرر عام غير تخصصي معتمد ضمن الخطة التدريبية للمعهد.'
            : 'مقرر معتمد ضمن الخطة التدريبية للدبلوم.'),
        bannerUrl: resolvedBanner,
        isActiveInCurrentTerm: newIsActive,
        isGeneralCourse: isGeneralForTarget
      });
      if (created) {
        createdCodes.push(created.code);
      }
    });

    setIsAddCourseModalOpen(false);
    if (createdCodes.length === 0) {
      showTimedRestrictionNotice();
      return;
    }
    showTimedFeedback(
      createdCodes.length > 1
        ? `تمت إضافة المقرر العام في ${createdCodes.length} أقسام بنجاح (${createdCodes.join('، ')}).`
        : `تمت إضافة المقرر (${createdCodes[0]}) بنجاح.`
    );
  };

  const handleOpenDuplicateModal = (course: Course) => {
    if (!isAdmin) {
      showTimedRestrictionNotice();
      return;
    }
    const existingSet = new Set(courses.map(c => c.code.trim().toUpperCase()));
    let suggested = `${course.code.trim().toUpperCase()}-COPY`;
    let idx = 2;
    while (existingSet.has(suggested)) {
      suggested = `${course.code.trim().toUpperCase()}-COPY${idx}`;
      idx += 1;
    }

    setDuplicatingCourse(course);
    setDupNewCode(suggested);
    setDupNewNameAr(`${course.nameAr} (نسخة)`);
    setDupNewNameEn(`${course.nameEn} (Copy)`);
    setDupTargetDeptId(course.departmentId);
    setDupTargetLevel(course.level);
    setDupActiveLevels(
      Array.isArray(course.activeLevels) && course.activeLevels.length > 0
        ? [...course.activeLevels]
        : [course.level]
    );
    setDupIsActive(isCourseActiveInCurrentTerm(course));
    setDupIsGeneral(isMorsyOutsideSoftware ? true : isGeneralNonSpecializedCourse(course));
    setDupCopyEnrollments(false);
    setDupError('');
  };

  const handleDuplicateSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!duplicatingCourse) return;
    if (!isAdmin) {
      setDupError(ADMIN_ONLY_COURSES_NOTICE);
      return;
    }
    const cleanCode = dupNewCode.trim().toUpperCase();
    if (!cleanCode) {
      setDupError('يرجى إدخال رمز المقرر الجديد.');
      return;
    }
    if (courses.some(c => c.code.trim().toUpperCase() === cleanCode)) {
      setDupError(`الرمز (${cleanCode}) مستخدم بالفعل لمقرر آخر، يرجى اختيار رمز مختلف.`);
      return;
    }

    const finalLevels = Array.from(new Set([dupTargetLevel, ...dupActiveLevels])).sort((a, b) => a - b);
    const forcedGeneral = isMorsy && dupTargetDeptId !== 'software' ? true : dupIsGeneral;

    const created = duplicateCourse(duplicatingCourse.code, {
      newCode: cleanCode,
      newNameAr: dupNewNameAr.trim() || `${duplicatingCourse.nameAr} (نسخة)`,
      newNameEn: dupNewNameEn.trim() || `${duplicatingCourse.nameEn} (Copy)`,
      targetLevel: dupTargetLevel,
      targetLevels: finalLevels,
      targetDepartmentId: dupTargetDeptId,
      isActiveInCurrentTerm: dupIsActive,
      isGeneralCourse: forcedGeneral,
      copyEnrollments: dupCopyEnrollments
    });

    if (!created) {
      setDupError('تعذر تكرار المقرر، يرجى التحقق من البيانات المدخلة.');
      return;
    }

    setDuplicatingCourse(null);
    if (dupTargetDeptId === departmentId && finalLevels.includes(activeLevel)) {
      // stay on active level
    } else if (dupTargetDeptId === departmentId) {
      setActiveLevel(dupTargetLevel);
    }
    showTimedFeedback(`تم تكرار المقرر بنجاح برمز جديد: ${created.code}`);
  };

  const toggleLevelInList = (list: number[], setter: React.Dispatch<React.SetStateAction<number[]>>, lvl: number, primaryLevel: number) => {
    if (lvl === primaryLevel && list.length === 1) return;
    setter(prev =>
      prev.includes(lvl) ? prev.filter(x => x !== lvl) : [...prev, lvl].sort((a, b) => a - b)
    );
  };

  const levelsChartData = useMemo(() => {
    return levels.map(lvl => {
      const lvlCourses = deptVisibleCourses.filter(c => doesCourseMatchLevel(c, lvl));
      const lvlTraineesCount = users.filter(
        u => u.role === 'trainee' && u.departmentId === departmentId && u.levelNumber === lvl
      ).length;
      return {
        name: formatShortLevelLabel(lvl),
        coursesCount: lvlCourses.length,
        activeCoursesCount: lvlCourses.filter(isCourseActiveInCurrentTerm).length,
        creditHours: lvlCourses.reduce((sum, c) => sum + c.creditHours, 0),
        contactHours: lvlCourses.reduce((sum, c) => sum + c.contactHours, 0),
        traineesCount: lvlTraineesCount
      };
    });
  }, [levels, deptVisibleCourses, users, departmentId]);

  const handleExportLevelsPdf = async () => {
    if (!levelsPdfRef.current || isExportingPdf) return;
    setIsExportingPdf(true);
    try {
      await downloadElementAsPdf({
        element: levelsPdfRef.current,
        fileName: `خطة_المستويات_${departmentId}_${new Date().toISOString().slice(0, 10)}.pdf`,
        backgroundColor: '#ffffff'
      });
    } finally {
      setIsExportingPdf(false);
    }
  };

  return (
    <div className="space-y-6 text-[#2C1D11]" dir="rtl">
      {restrictionNotice && (
        <div className="p-3.5 rounded-2xl bg-[#FDF0EE] border border-[#F2C4BE] text-[#8E3527] text-xs font-bold flex items-center justify-between gap-2 shadow-xs">
          <div className="flex items-center gap-2">
            <Lock className="w-4 h-4 text-[#A24838] shrink-0" />
            <span>{restrictionNotice}</span>
          </div>
          <button
            type="button"
            onClick={() => setRestrictionNotice('')}
            className="p-1 rounded-lg hover:bg-[#F7DFDC] text-[#8E3527] cursor-pointer"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {actionFeedback && (
        <div className="p-3.5 rounded-2xl bg-[#EBF3EC] border border-[#C5DEC9] text-[#2C4A32] text-xs font-bold flex items-center justify-between gap-2 shadow-xs">
          <div className="flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 text-[#3A5A40] shrink-0" />
            <span>{actionFeedback}</span>
          </div>
          <button
            type="button"
            onClick={() => setActionFeedback('')}
            className="p-1 rounded-lg hover:bg-[#DCEBDD] text-[#2C4A32] cursor-pointer"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {!isAdmin && (
        <div className="p-3.5 rounded-2xl bg-[#FDF0EE] border border-[#F2C4BE] text-[#8E3527] text-xs flex items-start gap-2.5 shadow-xs">
          <Lock className="w-4 h-4 text-[#A24838] shrink-0 mt-0.5" />
          <div>
            <div className="font-black">تنبيه الصلاحيات: {ADMIN_ONLY_COURSES_NOTICE}</div>
            <p className="text-[11px] text-[#7B3B31] mt-0.5">
              يقتصر إنشاء المقررات أو تكرارها أو حذفها وحذف الاختبارات الموجودة بسجل الاختبارات على الإدارة فقط، بينما يتاح للمدربين بناء الاختبارات والأسئلة وتعديلها وإسناد المتدربين وملف المدرب.
            </p>
          </div>
        </div>
      )}

      {isMorsyOutsideSoftware && (
        <div className="p-3.5 rounded-2xl bg-[#FAF0E4] border border-[#DFC9B1] text-[#3E2718] text-xs flex items-start gap-2.5">
          <Globe className="w-4 h-4 text-[#8A5832] shrink-0 mt-0.5" />
          <div>
            <div className="font-black">صلاحية المواد العامة غير التخصصية (د. محمد مرسي)</div>
            <p className="text-[11px] text-[#6B5344] mt-0.5">
              تظهر هنا المواد العامة غير التخصصية لهذا القسم، ويمكنك بناء اختباراتها وإدارة مقرراتها القائمة وإسناد المتدربين وملف المدرب.
            </p>
          </div>
        </div>
      )}

      <div ref={levelsPdfRef} className="space-y-6">
        {/* Top Header */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h3 className="text-base font-bold text-[#2B180D] flex items-center gap-2">
              <Layers className="w-4 h-4 text-[#8A5832]" />
              <span>المستويات التدريبية الثمانية والمستوى التكميلي (خطة الجزء الثاني من الفصل الأول)</span>
            </h3>
            <p className="text-xs text-[#6B5344] mt-0.5">
              تظهر المستويات والمقررات النشطة المعتمدة باللون الأخضر تلقائياً للمتدربين المقيدين عليها، مع اقتصار الإضافة والحذف على الإدارة.
            </p>
          </div>

          <div className="no-print flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => examsSectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' })}
              className="px-3.5 py-2 rounded-xl bg-[#FAF0E4] hover:bg-[#EFE0CE] border border-[#DFC9B1] text-[#3E2718] font-bold text-xs flex items-center gap-1.5 shadow-xs cursor-pointer transition-all"
            >
              <FileCheck2 className="w-4 h-4 text-[#8A5832]" />
              <span className="tabular-nums">سجل الاختبارات ({visibleDeptExams.length})</span>
            </button>

            <button
              type="button"
              disabled={isExportingPdf}
              onClick={handleExportLevelsPdf}
              className="px-3.5 py-2 rounded-xl bg-white hover:bg-[#FAF0E4] disabled:opacity-45 border border-[#D8C7B5] text-[#3E2718] font-bold text-xs flex items-center gap-1.5 shadow-xs cursor-pointer transition-all"
            >
              <FileDown className="w-4 h-4 text-[#8A5832]" />
              <span>{isExportingPdf ? 'جاري التصدير...' : 'تصدير PDF'}</span>
            </button>

            {canAddCoursesHere ? (
              <button
                type="button"
                onClick={handleOpenAddModal}
                className="px-4 py-2 rounded-xl bg-[#3E2718] hover:bg-[#2B1B10] text-[#FAF7F2] font-bold text-xs flex items-center gap-2 shadow-md cursor-pointer transition-all"
              >
                <Plus className="w-4 h-4 text-[#E2B77D]" />
                <span>{`إضافة مقرر لـ ${formatLevelLabel(activeLevel)}`}</span>
              </button>
            ) : (
              canManage && (
                <button
                  type="button"
                  onClick={() => showTimedRestrictionNotice(ADMIN_ONLY_COURSES_NOTICE)}
                  title={ADMIN_ONLY_COURSES_NOTICE}
                  className="px-4 py-2 rounded-xl bg-[#EDE3D6] hover:bg-[#E2D4C5] border border-[#D8C7B5] text-[#6B5344] font-bold text-xs flex items-center gap-1.5 cursor-pointer transition-all"
                >
                  <Lock className="w-3.5 h-3.5 text-[#A24838]" />
                  <span>إضافة مقرر (للإدارة فقط)</span>
                </button>
              )
            )}
          </div>
        </div>

        {/* Recharts Curriculum Overview across All Levels */}
        <div className="p-4 rounded-2xl bg-[#FAF7F2] border border-[#DDD0C0] space-y-2.5 shadow-xs">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="text-xs font-black text-[#2B180D] flex items-center gap-2">
              <BarChart3 className="w-4 h-4 text-[#8A5832]" />
              <span>التحليل البياني للخطة التدريبية: الساعات والمقررات النشطة والمتدربون عبر المستويات</span>
            </div>
            <span className="text-[10px] text-[#7A6354] font-bold tabular-nums">
              {isEnglishTrainer
                ? 'مقررات اللغة الإنجليزية بالقسم: '
                : isMorsyOutsideSoftware
                ? 'المواد العامة غير التخصصية بالقسم: '
                : 'إجمالي مقررات القسم: '}
              {deptVisibleCourses.length} ({deptVisibleCourses.filter(isCourseActiveInCurrentTerm).length} نشط)
            </span>
          </div>

          <div style={{ width: '100%', height: 210 }} dir="ltr">
            <ResponsiveContainer width="100%" height="100%" minWidth={0}>
              <ComposedChart
                data={levelsChartData}
                margin={{ top: 8, right: 12, left: 0, bottom: 6 }}
              >
                <CartesianGrid strokeDasharray="3 3" stroke="#EFE6DC" />
                <XAxis
                  dataKey="name"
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
                <Legend wrapperStyle={{ fontSize: 11, fontWeight: 700, direction: 'rtl' }} />
                <Bar
                  dataKey="creditHours"
                  name="الساعات المعتمدة"
                  fill="#3E2718"
                  radius={[6, 6, 0, 0]}
                  maxBarSize={22}
                  isAnimationActive={!isExportingPdf}
                />
                <Bar
                  dataKey="activeCoursesCount"
                  name="المقررات النشطة"
                  fill="#588157"
                  radius={[6, 6, 0, 0]}
                  maxBarSize={22}
                  isAnimationActive={!isExportingPdf}
                />
                <Line
                  type="monotone"
                  dataKey="traineesCount"
                  name="المتدربون بالمستوى"
                  stroke="#8A5832"
                  strokeWidth={2.5}
                  dot={{ r: 3.5, fill: '#8A5832' }}
                  isAnimationActive={!isExportingPdf}
                />
              </ComposedChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Levels Selector Grid (1-8 + Complementary Level 9) */}
        <div className="grid grid-cols-3 sm:grid-cols-5 lg:grid-cols-9 gap-2 bg-[#FAF7F2] p-2 rounded-2xl border border-[#DDD0C0]">
          {levels.map(lvl => {
            const isCurrent = activeLevel === lvl;
            const isComplementary = lvl === COMPLEMENTARY_LEVEL;
            const lvlCourses = deptVisibleCourses.filter(c => doesCourseMatchLevel(c, lvl));
            const activeCount = lvlCourses.filter(isCourseActiveInCurrentTerm).length;
            const isPdfActiveLvl =
              ACTIVE_LEVELS_BY_DEPT[departmentId]?.includes(lvl) || activeCount > 0;

            return (
              <button
                key={lvl}
                type="button"
                onClick={() => setActiveLevel(lvl)}
                className={`p-2.5 rounded-xl border text-center transition-all cursor-pointer ${
                  isCurrent
                    ? 'bg-[#3E2718] text-[#FAF7F2] border-[#8A5832] font-bold shadow-sm'
                    : isPdfActiveLvl
                    ? 'bg-[#EBF3EC] border-[#B8D4BC] text-[#2C4A32] hover:border-[#3A5A40]'
                    : isComplementary
                    ? 'bg-[#FAF0E4] border-[#E0CEBA] text-[#7A4E2B] hover:border-[#8A5832]'
                    : 'bg-white border-[#E0D5C7] text-[#5C4535] hover:border-[#8A5832] hover:bg-[#F9F6F0]'
                }`}
              >
                <div className="text-[11px] leading-none">
                  {isComplementary ? 'تجسيري' : 'المستوى'}
                </div>
                <div className={`${isComplementary ? 'text-sm py-1' : 'text-lg'} font-black mt-1 tabular-nums`}>
                  {isComplementary ? 'التكميلي' : lvl}
                </div>
                <div className={`text-[10px] mt-0.5 tabular-nums ${isCurrent ? 'text-[#E2B77D]' : isPdfActiveLvl ? 'text-[#3A5A40] font-bold' : 'text-[#8A7363]'}`}>
                  {lvlCourses.length} مقررات {activeCount > 0 ? `· ${activeCount} نشط` : ''}
                </div>
              </button>
            );
          })}
        </div>

        {/* Current Level Overview Card + Active Status Filter */}
        <div className="p-4 rounded-2xl bg-[#FAF7F2] border border-[#DDD0C0] flex flex-col lg:flex-row lg:items-center justify-between gap-3 shadow-xs">
          <div className="flex items-center gap-3">
            <div className="px-2.5 h-10 min-w-[2.5rem] rounded-xl bg-[#EFE4D6] border border-[#D5C2AE] flex items-center justify-center text-[#8A5832] font-bold text-xs shadow-xs">
              {formatShortLevelLabel(activeLevel)}
            </div>
            <div>
              <h4 className="text-sm font-bold text-[#2B180D] flex flex-wrap items-center gap-2">
                <span>مقررات {formatFullLevelLabel(activeLevel)}</span>
                {activeInLevelCount > 0 && (
                  <span className="inline-flex items-center gap-1 text-[11px] font-bold text-[#3A5A40]">
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    <span>مستوى نشط بالفصل الحالي</span>
                  </span>
                )}
              </h4>
              <div className="text-xs text-[#7A6354] flex flex-wrap items-center gap-2 mt-0.5 tabular-nums">
                <span>المقررات: <strong className="text-[#8A5832]">{levelCoursesAll.length}</strong> ({activeInLevelCount} نشط · {inactiveInLevelCount} غير نشط)</span>
                <span>·</span>
                <span>المتدربين بالمستوى: <strong className="text-[#2B180D]">{levelTrainees.length}</strong></span>
                <span>·</span>
                <span>الساعات: <strong className="text-[#2B180D]">{levelCourses.reduce((sum, c) => sum + c.creditHours, 0)} س.م</strong></span>
              </div>
            </div>
          </div>

          <div className="no-print flex items-center gap-1 p-1 bg-[#EDE3D6] border border-[#D8C7B5] rounded-xl self-start lg:self-auto text-[11px] font-bold">
            <button
              type="button"
              onClick={() => setStatusFilter('all')}
              className={`px-3 py-1.5 rounded-lg cursor-pointer transition-colors whitespace-nowrap ${
                statusFilter === 'all' ? 'bg-[#3E2718] text-[#FAF7F2]' : 'text-[#5A4234] hover:text-[#2B180D]'
              }`}
            >
              الكل ({levelCoursesAll.length})
            </button>
            <button
              type="button"
              onClick={() => setStatusFilter('active')}
              className={`px-3 py-1.5 rounded-lg cursor-pointer transition-colors whitespace-nowrap ${
                statusFilter === 'active' ? 'bg-[#3A5A40] text-white' : 'text-[#5A4234] hover:text-[#2B180D]'
              }`}
            >
              النشطة ({activeInLevelCount})
            </button>
            <button
              type="button"
              onClick={() => setStatusFilter('inactive')}
              className={`px-3 py-1.5 rounded-lg cursor-pointer transition-colors whitespace-nowrap ${
                statusFilter === 'inactive' ? 'bg-[#8A5832] text-white' : 'text-[#5A4234] hover:text-[#2B180D]'
              }`}
            >
              غير النشطة ({inactiveInLevelCount})
            </button>
          </div>
        </div>

        {/* Courses List Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {levelCourses.length === 0 ? (
            <div className="md:col-span-2 p-8 text-center rounded-2xl bg-[#FAF7F2] border border-[#DDD0C0] text-xs text-[#6B5344]">
              {isEnglishTrainer
                ? 'لا توجد مقررات لغة إنجليزية مسجلة ضمن هذا المستوى في هذا القسم؛ اختر مستوى آخر يحتوي على مقررات تخصصك.'
                : isMorsyOutsideSoftware
                ? 'لا توجد مواد عامة غير تخصصية مسجلة في هذا المستوى؛ يمكنك إضافة مادة عامة مباشرة من زر الإضافة بالأعلى.'
                : 'لا توجد مقررات مطابقة لخيار العرض الحالي في هذا المستوى.'}
            </div>
          ) : (
            levelCourses.map(course => {
              const isActiveTerm = isCourseActiveInCurrentTerm(course);
              const isGeneral = isGeneralNonSpecializedCourse(course);
              const canManageThisCourse = canManageCourse(currentUser, course);
              const extraLevelsCount = Array.isArray(course.activeLevels) ? course.activeLevels.length : 1;

              const enrolledCount = users.filter(
                u =>
                  u.role === 'trainee' &&
                  u.departmentId === departmentId &&
                  isCourseAvailableToTrainee(course, u)
              ).length;

              const bannerSrc =
                course.bannerUrl ||
                generateCourseBanner({
                  code: course.code,
                  nameAr: course.nameAr,
                  nameEn: course.nameEn,
                  departmentId: course.departmentId,
                  level: course.level
                });

              const coursePortfolioCount = trainerPortfolios.filter(
                p =>
                  p.departmentId === course.departmentId &&
                  (p.courseCode || '').trim().toUpperCase() === course.code.trim().toUpperCase()
              ).length;

              const courseExams = visibleDeptExams.filter(
                e =>
                  (e.courseCode || '').trim().toUpperCase() === course.code.trim().toUpperCase() ||
                  (e.courseName || '').trim() === course.nameAr.trim()
              );
              const latestCourseExam = courseExams[0] || null;

              return (
                <div
                  key={course.code}
                  className={`rounded-2xl bg-white border transition-all flex flex-col justify-between overflow-hidden shadow-xs ${
                    isActiveTerm ? 'border-[#B8D4BC] hover:border-[#3A5A40]' : 'border-[#DDD0C0] hover:border-[#8A5832]'
                  }`}
                >
                  {/* Custom Course Banner */}
                  <div className="h-28 w-full overflow-hidden relative bg-[#2D1C12]">
                    <img
                      src={bannerSrc}
                      alt={course.nameAr}
                      className={`w-full h-full object-cover ${!isActiveTerm ? 'opacity-80' : ''}`}
                    />
                  </div>

                  <div className="p-5 flex-1 flex flex-col justify-between">
                    <div>
                      <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
                        <div className="flex items-center gap-2 text-xs">
                          <span className="font-mono font-bold px-2.5 py-0.5 rounded-md bg-[#FAF7F2] text-[#8A5832] border border-[#DDD0C0]">
                            {course.code}
                          </span>
                          <span
                            className={`inline-flex items-center gap-1 text-[11px] font-bold ${
                              isActiveTerm ? 'text-[#3A5A40]' : 'text-[#7A6354]'
                            }`}
                          >
                            <CheckCircle2 className="w-3.5 h-3.5" />
                            <span>{isActiveTerm ? 'نشط بالفصل' : 'غير نشط حالياً'}</span>
                          </span>
                        </div>

                        <div className="flex items-center gap-1.5 text-[11px] text-[#7A6354] tabular-nums">
                          <Clock className="w-3 h-3 text-[#8A7363]" />
                          <span>{course.creditHours} و.م</span>
                          <span>·</span>
                          <span>{course.contactHours} س.أ</span>
                        </div>
                      </div>

                      <h5 className="text-base font-bold text-[#2B180D] mb-0.5">{course.nameAr}</h5>
                      <div className="text-xs text-[#8A7363] font-sans font-semibold mb-2">{course.nameEn}</div>

                      {(isGeneral || extraLevelsCount > 1 || course.duplicatedFromCode) && (
                        <div className="text-[11px] text-[#6B5344] font-semibold mb-2.5 flex flex-wrap items-center gap-1.5">
                          {isGeneral && <span className="text-[#8A5832]">مادة عامة غير تخصصية</span>}
                          {isGeneral && (extraLevelsCount > 1 || course.duplicatedFromCode) && <span>·</span>}
                          {extraLevelsCount > 1 && (
                            <span className="text-[#3A5A40]">
                              متاح لـ ({course.activeLevels!.map(l => formatShortLevelLabel(l)).join('، ')})
                            </span>
                          )}
                          {extraLevelsCount > 1 && course.duplicatedFromCode && <span>·</span>}
                          {course.duplicatedFromCode && (
                            <span className="font-mono text-[#7A6354]">مكرر من {course.duplicatedFromCode}</span>
                          )}
                        </div>
                      )}

                      <p className="text-xs text-[#5C4535] leading-relaxed line-clamp-3 mb-4">
                        {course.description}
                      </p>

                      {course.prerequisite && (
                        <div className="text-[11px] text-[#6B5344] mb-3 bg-[#FAF7F2] p-2 rounded-xl border border-[#E0D5C7]">
                          المتطلب السابق: <span className="text-[#8A5832] font-mono font-bold">{course.prerequisite}</span>
                        </div>
                      )}

                      {courseExams.length > 0 && (
                        <div className="no-print mb-3 pt-2.5 border-t border-[#E6DACD] flex flex-wrap items-center justify-between gap-2 text-[11px]">
                          <div className="flex items-center gap-1.5 text-[#3E2718] font-bold tabular-nums">
                            <FileCheck2 className="w-3.5 h-3.5 text-[#3A5A40] shrink-0" />
                            <span>اختبارات المقرر: {courseExams.length}</span>
                            {latestCourseExam && (
                              <span className="text-[#7A6354] font-normal">
                                · {latestCourseExam.questions.length} سؤال
                              </span>
                            )}
                          </div>
                          <div className="flex flex-wrap items-center gap-1.5">
                            {latestCourseExam && (
                              <button
                                type="button"
                                onClick={() => setSimulatorExam(latestCourseExam)}
                                className="px-2 py-1 rounded-lg bg-[#EBF3EC] hover:bg-[#DCEBDD] text-[#2C4A32] border border-[#C5DEC9] font-bold inline-flex items-center gap-1 cursor-pointer transition-colors"
                              >
                                <Play className="w-3 h-3" />
                                <span>{currentUser.role === 'trainee' ? 'بدء الاختبار' : 'معاينة'}</span>
                              </button>
                            )}
                            {latestCourseExam && canManageThisCourse && (
                              <button
                                type="button"
                                onClick={() => {
                                  setExamWizardCourse(null);
                                  setWizardInitialStep(2);
                                  setEditingCourseExam(latestCourseExam);
                                }}
                                className="px-2 py-1 rounded-lg bg-[#FAF7F2] hover:bg-[#EFE4D6] text-[#3E2718] border border-[#DDD0C0] font-bold cursor-pointer transition-colors"
                              >
                                تعديل الأسئلة
                              </button>
                            )}
                            <button
                              type="button"
                              onClick={() => {
                                setFocusedCourseForExams(course);
                                examsSectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
                              }}
                              className="px-2 py-1 rounded-lg bg-[#FAF0E4] hover:bg-[#EFE0CE] text-[#8A5832] border border-[#DFC9B1] font-bold cursor-pointer transition-colors"
                            >
                              عرض بالسجل
                            </button>
                          </div>
                        </div>
                      )}
                    </div>

                    <div className="pt-3 border-t border-[#E6DACD] flex flex-wrap items-center justify-between gap-2">
                      <div className="text-xs text-[#7A6354] flex items-center gap-1.5">
                        <Users className="w-3.5 h-3.5 text-[#8A5832]" />
                        <span>المتاح لهم المقرر: <strong className="text-[#2B180D] tabular-nums">{enrolledCount}</strong></span>
                      </div>

                      <div className="no-print flex flex-wrap items-center gap-1.5">
                        {canManageThisCourse && canBuild && (
                          <button
                            type="button"
                            onClick={() => {
                              setEditingCourseExam(null);
                              setWizardInitialStep(2);
                              setExamWizardCourse(course);
                            }}
                            className="text-xs font-bold px-3 py-1.5 rounded-lg bg-[#8A5832] hover:bg-[#6E4425] text-white inline-flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap shadow-xs"
                          >
                            <FilePlus2 className="w-3.5 h-3.5 text-[#F6DFBE]" />
                            <span>بناء الاختبار والأسئلة</span>
                          </button>
                        )}

                        {canOpenTrainerPortfolio && canManageThisCourse && (
                          <button
                            type="button"
                            onClick={() => setSelectedCourseForPortfolio(course)}
                            className="text-xs font-bold px-2.5 py-1.5 rounded-lg bg-[#3E2718] hover:bg-[#2B1B10] text-[#FAF7F2] inline-flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap"
                          >
                            <BookOpen className="w-3.5 h-3.5 text-[#E2B77D]" />
                            <span className="tabular-nums">ملف المدرب ({coursePortfolioCount})</span>
                          </button>
                        )}

                        {canManageThisCourse &&
                          !isEnglishTrainer &&
                          (isAdmin ? (
                            <button
                              type="button"
                              onClick={() => handleOpenDuplicateModal(course)}
                              className="text-xs font-bold px-2.5 py-1.5 rounded-lg bg-[#FAF0E4] hover:bg-[#EFE0CE] text-[#8A5832] border border-[#DFC9B1] inline-flex items-center gap-1 transition-colors cursor-pointer whitespace-nowrap"
                              title="تكرار هذا المقرر إلى مستوى أو قسم آخر"
                            >
                              <CopyPlus className="w-3.5 h-3.5" />
                              <span>تكرار المقرر</span>
                            </button>
                          ) : (
                            <button
                              type="button"
                              onClick={() => showTimedRestrictionNotice(ADMIN_ONLY_COURSES_NOTICE)}
                              title={ADMIN_ONLY_COURSES_NOTICE}
                              className="text-xs font-bold px-2.5 py-1.5 rounded-lg bg-[#EDE3D6] hover:bg-[#E2D4C5] text-[#6B5344] border border-[#D8C7B5] inline-flex items-center gap-1 transition-colors cursor-pointer whitespace-nowrap"
                            >
                              <Lock className="w-3.5 h-3.5 text-[#A24838]" />
                              <span>تكرار (للإدارة)</span>
                            </button>
                          ))}

                        {canManageThisCourse && !isEnglishTrainer && (
                          <button
                            type="button"
                            onClick={() => {
                              updateCourse(course.code, { isActiveInCurrentTerm: !isActiveTerm });
                              showTimedFeedback(
                                !isActiveTerm
                                  ? `تم تفعيل المقرر (${course.nameAr}) للفصل الحالي وإتاحته لمتدربي مستواه.`
                                  : `تم إيقاف نشاط المقرر (${course.nameAr}) في الجدول الحالي.`
                              );
                            }}
                            className={`text-xs font-bold px-2.5 py-1.5 rounded-lg border inline-flex items-center gap-1 transition-colors cursor-pointer whitespace-nowrap ${
                              isActiveTerm
                                ? 'bg-[#EBF3EC] hover:bg-[#DCEBDD] text-[#2C4A32] border-[#C5DEC9]'
                                : 'bg-[#FAF7F2] hover:bg-[#EFE4D6] text-[#6B5344] border-[#DDD0C0]'
                            }`}
                            title={isActiveTerm ? 'إيقاف تفعيل المقرر بالفصل الحالي' : 'تفعيل المقرر بالفصل الحالي'}
                          >
                            <Power className="w-3.5 h-3.5" />
                            <span>{isActiveTerm ? 'نشط' : 'تفعيل'}</span>
                          </button>
                        )}

                        {canManageThisCourse && (
                          <button
                            type="button"
                            onClick={() => setSelectedCourseForEnrollment(course)}
                            className="text-xs font-bold px-2.5 py-1.5 rounded-lg bg-[#FAF7F2] hover:bg-[#EFE4D6] text-[#3E2718] border border-[#DDD0C0] transition-colors cursor-pointer whitespace-nowrap"
                          >
                            إسناد المتدربين
                          </button>
                        )}

                        {isAdmin ? (
                          <button
                            type="button"
                            onClick={() => openDeleteCourseModal(course)}
                            className="p-1.5 text-rose-700 hover:text-rose-900 hover:bg-rose-50 rounded-lg transition-colors cursor-pointer"
                            title="حذف المقرر (متاح للإدارة بكلمة المرور المعتمدة)"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        ) : (
                          canManageThisCourse &&
                          !isEnglishTrainer && (
                            <button
                              type="button"
                              onClick={() => showTimedRestrictionNotice(ADMIN_ONLY_COURSES_NOTICE)}
                              className="p-1.5 text-[#8A7363] hover:text-[#A24838] hover:bg-[#FDF0EE] rounded-lg transition-colors cursor-pointer"
                              title={ADMIN_ONLY_COURSES_NOTICE}
                            >
                              <Lock className="w-3.5 h-3.5" />
                            </button>
                          )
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

      {/* Integrated Exams & Question Banks Registry Section */}
      <div ref={examsSectionRef} className="pt-6 border-t border-[#E0D5C7]">
        <ExamsTab
          departmentId={departmentId}
          focusedCourse={focusedCourseForExams}
          onClearFocusedCourse={() => setFocusedCourseForExams(null)}
          embedded
        />
      </div>

      {/* Add Course Modal */}
      {isAddCourseModalOpen && (
        <div className="fixed inset-0 z-50 bg-[#2B180D]/75 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-[#FAF7F2] border border-[#DDD0C0] rounded-3xl max-w-xl w-full p-6 shadow-2xl text-[#2C1D11] max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between mb-4 pb-3 border-b border-[#E6DACD]">
              <h4 className="text-base font-bold text-[#2B180D] flex items-center gap-2">
                <Plus className="w-5 h-5 text-[#8A5832]" />
                <span>
                  {isMorsyOutsideSoftware
                    ? `إضافة مادة عامة غير تخصصية إلى ${formatLevelLabel(activeLevel)}`
                    : `إضافة مقرر إلى ${formatLevelLabel(activeLevel)}`}
                </span>
              </h4>
              <button
                type="button"
                onClick={() => setIsAddCourseModalOpen(false)}
                className="p-1 rounded-lg text-[#7A6354] hover:text-[#2B180D] hover:bg-[#ECE1D4] cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleAddCourseSubmit} className="space-y-3.5 text-xs">
              {/* General non-specialized presets for Mohammed Morsy or General Course option */}
              {(isMorsy || currentUser.role === 'admin') && (
                <div className="p-3 rounded-2xl bg-white border border-[#DDD0C0] space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-bold text-[#3E2718] flex items-center gap-1.5">
                      <Globe className="w-3.5 h-3.5 text-[#8A5832]" />
                      <span>قوالب سريعة للمواد العامة غير التخصصية</span>
                    </span>
                    <label className="flex items-center gap-1.5 cursor-pointer font-bold text-[#2B180D]">
                      <input
                        type="checkbox"
                        checked={isMorsyOutsideSoftware ? true : newIsGeneral}
                        disabled={isMorsyOutsideSoftware}
                        onChange={e => setNewIsGeneral(e.target.checked)}
                        className="accent-[#8A5832]"
                      />
                      <span>مادة عامة غير تخصصية</span>
                    </label>
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {GENERAL_NON_SPECIALIZED_COURSE_PRESETS.map(preset => (
                      <button
                        key={preset.codeSuffix}
                        type="button"
                        onClick={() => handleApplyGeneralPreset(preset)}
                        className="px-2.5 py-1 rounded-lg bg-[#FAF7F2] hover:bg-[#EFE4D6] border border-[#DDD0C0] text-[11px] font-bold text-[#3E2718] cursor-pointer"
                      >
                        + {preset.nameAr}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {/* Automatic Custom Course Banner Preview */}
              <div className="space-y-2 p-3 rounded-2xl bg-white border border-[#DDD0C0]">
                <div className="flex items-center justify-between">
                  <span className="font-bold text-[#4B3425] flex items-center gap-1.5">
                    <Sparkles className="w-3.5 h-3.5 text-[#8A5832]" />
                    <span>بنر المقرر المخصص</span>
                  </span>
                  <div className="flex items-center gap-1.5">
                    <label className="px-2.5 py-1 rounded-lg bg-[#FAF0E4] hover:bg-[#EFE4D6] text-[#8A5832] border border-[#E0CEBA] font-bold text-[11px] flex items-center gap-1 cursor-pointer">
                      <ImagePlus className="w-3 h-3" />
                      <span>تخصيص صورة</span>
                      <input
                        type="file"
                        accept="image/*"
                        onChange={handleCustomCourseBannerUpload}
                        className="hidden"
                      />
                    </label>
                    {newBannerUrl && (
                      <button
                        type="button"
                        onClick={() => setNewBannerUrl('')}
                        className="px-2 py-1 rounded-lg bg-[#EDE3D6] hover:bg-[#E2D4C5] text-[#4A3222] font-bold text-[11px] flex items-center gap-1 cursor-pointer"
                      >
                        <RotateCcw className="w-3 h-3" />
                        <span>تلقائي</span>
                      </button>
                    )}
                  </div>
                </div>
                <div className="h-24 w-full rounded-xl overflow-hidden border border-[#DDD0C0] bg-[#2D1C12]">
                  <img
                    src={newBannerUrl || autoGeneratedBannerPreview}
                    alt="معاينة بنر المقرر"
                    className="w-full h-full object-cover"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-[#4B3425] font-bold mb-1">رمز المقرر (Course Code) *</label>
                  <input
                    type="text"
                    required
                    placeholder="مثال: CCIV-GEN-201"
                    value={newCode}
                    onChange={e => setNewCode(e.target.value)}
                    className="w-full px-3 py-2 bg-white border border-[#D8C7B5] rounded-xl text-[#2B180D] font-mono focus:outline-none focus:border-[#8A5832]"
                  />
                </div>

                <div>
                  <label className="block text-[#4B3425] font-bold mb-1">اسم المقرر بالعربية *</label>
                  <input
                    type="text"
                    required
                    placeholder="مثال: مهارات الاتصال المهني"
                    value={newNameAr}
                    onChange={e => setNewNameAr(e.target.value)}
                    className="w-full px-3 py-2 bg-white border border-[#D8C7B5] rounded-xl text-[#2B180D] focus:outline-none focus:border-[#8A5832]"
                  />
                </div>
              </div>

              <div>
                <label className="block text-[#4B3425] font-bold mb-1">اسم المقرر بالإنجليزية</label>
                <input
                  type="text"
                  placeholder="مثال: Professional Communication Skills"
                  value={newNameEn}
                  onChange={e => setNewNameEn(e.target.value)}
                  className="w-full px-3 py-2 bg-white border border-[#D8C7B5] rounded-xl text-[#2B180D] focus:outline-none focus:border-[#8A5832]"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-[#4B3425] font-bold mb-1">الساعات المعتمدة (CRH)</label>
                  <input
                    type="number"
                    min="1"
                    max="6"
                    value={newCreditHours}
                    onChange={e => setNewCreditHours(Number(e.target.value))}
                    className="w-full px-3 py-2 bg-white border border-[#D8C7B5] rounded-xl text-[#2B180D] focus:outline-none focus:border-[#8A5832]"
                  />
                </div>

                <div>
                  <label className="block text-[#4B3425] font-bold mb-1">ساعات الاتصال الأسبوعية (CTH)</label>
                  <input
                    type="number"
                    min="1"
                    max="10"
                    value={newContactHours}
                    onChange={e => setNewContactHours(Number(e.target.value))}
                    className="w-full px-3 py-2 bg-white border border-[#D8C7B5] rounded-xl text-[#2B180D] focus:outline-none focus:border-[#8A5832]"
                  />
                </div>
              </div>

              {/* Multi-level active span + Active status toggle */}
              <div className="p-3 rounded-2xl bg-white border border-[#DDD0C0] space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-bold text-[#4B3425]">المستويات المشمولة بالمقرر:</span>
                  <label className="flex items-center gap-1.5 cursor-pointer font-bold text-[#3A5A40]">
                    <input
                      type="checkbox"
                      checked={newIsActive}
                      onChange={e => setNewIsActive(e.target.checked)}
                      className="accent-[#3A5A40]"
                    />
                    <span>تفعيل المقرر في الفصل الحالي</span>
                  </label>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {ALL_LEVELS.map(lvl => {
                    const checked = newActiveLevels.includes(lvl);
                    return (
                      <button
                        key={lvl}
                        type="button"
                        onClick={() => toggleLevelInList(newActiveLevels, setNewActiveLevels, lvl, activeLevel)}
                        className={`px-2 py-1 rounded-lg text-[11px] font-bold border cursor-pointer ${
                          checked
                            ? 'bg-[#3E2718] text-[#FAF7F2] border-[#3E2718]'
                            : 'bg-[#FAF7F2] text-[#5C4535] border-[#DDD0C0]'
                        }`}
                      >
                        {formatShortLevelLabel(lvl)}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Target multiple departments when adding general course */}
              {(currentUser.role === 'admin' || isMorsy) && (newIsGeneral || isMorsyOutsideSoftware) && (
                <div className="p-3 rounded-2xl bg-white border border-[#DDD0C0] space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-bold text-[#4B3425] flex items-center gap-1.5">
                      <Building2 className="w-3.5 h-3.5 text-[#8A5832]" />
                      <span>إضافة المادة العامة في الأقسام التالية:</span>
                    </span>
                    <button
                      type="button"
                      onClick={() =>
                        setNewTargetDeptIds(
                          newTargetDeptIds.length === departments.length
                            ? [departmentId]
                            : departments.map(d => d.id)
                        )
                      }
                      className="text-[11px] font-bold text-[#8A5832] hover:underline cursor-pointer"
                    >
                      {newTargetDeptIds.length === departments.length ? 'هذا القسم فقط' : 'تعميم على كافة الأقسام'}
                    </button>
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {departments.map(dept => {
                      const picked = newTargetDeptIds.includes(dept.id);
                      return (
                        <button
                          key={dept.id}
                          type="button"
                          onClick={() =>
                            setNewTargetDeptIds(prev => {
                              if (prev.includes(dept.id) && prev.length === 1) return prev;
                              return prev.includes(dept.id)
                                ? prev.filter(id => id !== dept.id)
                                : [...prev, dept.id];
                            })
                          }
                          className={`px-2.5 py-1 rounded-lg text-[11px] font-bold border cursor-pointer ${
                            picked
                              ? 'bg-[#3A5A40] text-white border-[#3A5A40]'
                              : 'bg-[#FAF7F2] text-[#5C4535] border-[#DDD0C0]'
                          }`}
                        >
                          {dept.name}
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              <div>
                <label className="block text-[#4B3425] font-bold mb-1">وصف وأهداف المقرر</label>
                <textarea
                  rows={2}
                  placeholder="يتناول المقرر المهارات الأساسية والتطبيقية اللازمة..."
                  value={newDesc}
                  onChange={e => setNewDesc(e.target.value)}
                  className="w-full px-3 py-2 bg-white border border-[#D8C7B5] rounded-xl text-[#2B180D] focus:outline-none focus:border-[#8A5832]"
                />
              </div>

              <div className="pt-3 flex items-center justify-end gap-2 border-t border-[#E6DACD]">
                <button
                  type="button"
                  onClick={() => setIsAddCourseModalOpen(false)}
                  className="px-4 py-2 rounded-xl bg-[#EDE3D6] text-[#4A3222] font-bold hover:bg-[#E2D4C5] transition-colors cursor-pointer"
                >
                  إلغاء
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 rounded-xl bg-[#3E2718] text-[#FAF7F2] font-bold hover:bg-[#2B1B10] transition-colors cursor-pointer shadow-sm"
                >
                  حفظ وإضافة المقرر
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Duplicate Course Modal (تكرار المقرر) */}
      {duplicatingCourse && (
        <div className="fixed inset-0 z-50 bg-[#2B180D]/75 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-[#FAF7F2] border border-[#DDD0C0] rounded-3xl max-w-lg w-full p-6 shadow-2xl text-[#2C1D11] max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between mb-4 pb-3 border-b border-[#E6DACD]">
              <div>
                <h4 className="text-base font-bold text-[#2B180D] flex items-center gap-2">
                  <CopyPlus className="w-5 h-5 text-[#8A5832]" />
                  <span>تكرار المقرر: {duplicatingCourse.nameAr}</span>
                </h4>
                <div className="text-[11px] text-[#7A6354] mt-0.5 font-mono">
                  الأصل: {duplicatingCourse.code} · {formatLevelLabel(duplicatingCourse.level)}
                </div>
              </div>
              <button
                type="button"
                onClick={() => setDuplicatingCourse(null)}
                className="p-1 rounded-lg text-[#7A6354] hover:text-[#2B180D] hover:bg-[#ECE1D4] cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {dupError && (
              <div className="mb-3 p-3 rounded-xl bg-[#FDF0EE] border border-[#F2C4BE] text-[#A24838] text-xs font-bold">
                {dupError}
              </div>
            )}

            <form onSubmit={handleDuplicateSubmit} className="space-y-3.5 text-xs">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-[#4B3425] font-bold mb-1">رمز المقرر الجديد *</label>
                  <input
                    type="text"
                    required
                    value={dupNewCode}
                    onChange={e => setDupNewCode(e.target.value)}
                    className="w-full px-3 py-2 bg-white border border-[#D8C7B5] rounded-xl text-[#2B180D] font-mono focus:outline-none focus:border-[#8A5832]"
                  />
                </div>

                <div>
                  <label className="block text-[#4B3425] font-bold mb-1">القسم المستهدف</label>
                  <select
                    value={dupTargetDeptId}
                    disabled={!isMorsy && currentUser.role !== 'admin'}
                    onChange={e => setDupTargetDeptId(e.target.value as DepartmentId)}
                    className="w-full px-3 py-2 bg-white border border-[#D8C7B5] rounded-xl text-[#2B180D] focus:outline-none focus:border-[#8A5832] disabled:bg-[#EDE3D6]"
                  >
                    {departments.map(d => (
                      <option key={d.id} value={d.id}>
                        {d.name}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-[#4B3425] font-bold mb-1">اسم المقرر الجديد (عربي)</label>
                  <input
                    type="text"
                    required
                    value={dupNewNameAr}
                    onChange={e => setDupNewNameAr(e.target.value)}
                    className="w-full px-3 py-2 bg-white border border-[#D8C7B5] rounded-xl text-[#2B180D] focus:outline-none focus:border-[#8A5832]"
                  />
                </div>
                <div>
                  <label className="block text-[#4B3425] font-bold mb-1">اسم المقرر الجديد (إنجليزي)</label>
                  <input
                    type="text"
                    value={dupNewNameEn}
                    onChange={e => setDupNewNameEn(e.target.value)}
                    className="w-full px-3 py-2 bg-white border border-[#D8C7B5] rounded-xl text-[#2B180D] focus:outline-none focus:border-[#8A5832]"
                  />
                </div>
              </div>

              <div>
                <label className="block text-[#4B3425] font-bold mb-1">المستوى الرئيسي للمقرر المكرر</label>
                <select
                  value={dupTargetLevel}
                  onChange={e => {
                    const lvl = Number(e.target.value);
                    setDupTargetLevel(lvl);
                    setDupActiveLevels(prev => (prev.includes(lvl) ? prev : [...prev, lvl].sort((a, b) => a - b)));
                  }}
                  className="w-full px-3 py-2 bg-white border border-[#D8C7B5] rounded-xl text-[#2B180D] font-bold focus:outline-none focus:border-[#8A5832]"
                >
                  {ALL_LEVELS.map(lvl => (
                    <option key={lvl} value={lvl}>
                      {formatFullLevelLabel(lvl)}
                    </option>
                  ))}
                </select>
              </div>

              <div className="p-3 rounded-2xl bg-white border border-[#DDD0C0] space-y-2">
                <div className="font-bold text-[#4B3425]">ربط المقرر المكرر بعدة مستويات معاً (اختياري):</div>
                <div className="flex flex-wrap gap-1.5">
                  {ALL_LEVELS.map(lvl => {
                    const checked = dupActiveLevels.includes(lvl);
                    return (
                      <button
                        key={lvl}
                        type="button"
                        onClick={() => toggleLevelInList(dupActiveLevels, setDupActiveLevels, lvl, dupTargetLevel)}
                        className={`px-2 py-1 rounded-lg text-[11px] font-bold border cursor-pointer ${
                          checked
                            ? 'bg-[#3E2718] text-[#FAF7F2] border-[#3E2718]'
                            : 'bg-[#FAF7F2] text-[#5C4535] border-[#DDD0C0]'
                        }`}
                      >
                        {formatShortLevelLabel(lvl)}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="p-3 rounded-2xl bg-white border border-[#DDD0C0] space-y-2">
                <label className="flex items-center gap-2 cursor-pointer font-bold text-[#3A5A40]">
                  <input
                    type="checkbox"
                    checked={dupIsActive}
                    onChange={e => setDupIsActive(e.target.checked)}
                    className="accent-[#3A5A40]"
                  />
                  <span>تفعيل النسخة المكررة ضمن مواد الفصل الحالي (تظهر للمتدربين مباشرة)</span>
                </label>

                <label className="flex items-center gap-2 cursor-pointer font-bold text-[#3E2718]">
                  <input
                    type="checkbox"
                    checked={isMorsy && dupTargetDeptId !== 'software' ? true : dupIsGeneral}
                    disabled={isMorsy && dupTargetDeptId !== 'software'}
                    onChange={e => setDupIsGeneral(e.target.checked)}
                    className="accent-[#8A5832]"
                  />
                  <span>تصنيف النسخة كمادة عامة غير تخصصية</span>
                </label>

                <label className="flex items-center gap-2 cursor-pointer font-bold text-[#4B3425]">
                  <input
                    type="checkbox"
                    checked={dupCopyEnrollments}
                    onChange={e => setDupCopyEnrollments(e.target.checked)}
                    className="accent-[#8A5832]"
                  />
                  <span>نسخ قوائم إسناد المتدربين اليدوية من المقرر الأصلي</span>
                </label>
              </div>

              <div className="pt-3 flex items-center justify-end gap-2 border-t border-[#E6DACD]">
                <button
                  type="button"
                  onClick={() => setDuplicatingCourse(null)}
                  className="px-4 py-2 rounded-xl bg-[#EDE3D6] text-[#4A3222] font-bold hover:bg-[#E2D4C5] cursor-pointer"
                >
                  إلغاء
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 rounded-xl bg-[#3E2718] text-[#FAF7F2] font-bold hover:bg-[#2B1B10] cursor-pointer shadow-sm flex items-center gap-1.5"
                >
                  <CopyPlus className="w-4 h-4 text-[#E2B77D]" />
                  <span>تنفيذ تكرار المقرر</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Enroll Trainees to Course Modal */}
      {selectedCourseForEnrollment && (
        <div className="fixed inset-0 z-50 bg-[#2B180D]/75 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-[#FAF7F2] border border-[#DDD0C0] rounded-3xl max-w-lg w-full p-6 shadow-2xl text-[#2C1D11]">
            <div className="flex items-center justify-between mb-4 pb-3 border-b border-[#E6DACD]">
              <div>
                <h4 className="text-base font-bold text-[#2B180D]">
                  إسناد المتدربين لمقرر: {selectedCourseForEnrollment.nameAr}
                </h4>
                <div className="text-xs text-[#8A5832] font-mono font-bold mt-0.5">
                  {selectedCourseForEnrollment.code} · {formatLevelLabel(selectedCourseForEnrollment.level)}
                </div>
              </div>
              <button
                type="button"
                onClick={() => setSelectedCourseForEnrollment(null)}
                className="p-1 rounded-lg text-[#7A6354] hover:text-[#2B180D] hover:bg-[#ECE1D4] cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="space-y-3 max-h-80 overflow-y-auto pr-1">
              <p className="text-xs text-[#6B5344]">
                حدد المتدربين لإسناد هذا المقرر إليهم أو إزالتهم:
              </p>

              {users
                .filter(u => u.role === 'trainee' && u.departmentId === departmentId)
                .map(trainee => {
                  const isEnrolled = isCourseAvailableToTrainee(
                    selectedCourseForEnrollment,
                    trainee
                  );
                  const isDefaultByLevel =
                    doesCourseMatchLevel(selectedCourseForEnrollment, trainee.levelNumber || 1) &&
                    isCourseActiveInCurrentTerm(selectedCourseForEnrollment);

                  return (
                    <div
                      key={trainee.id}
                      className="flex items-center justify-between p-3 rounded-xl bg-white border border-[#DDD0C0] text-xs shadow-xs"
                    >
                      <div className="flex items-center gap-2.5">
                        <img
                          src={
                            trainee.avatar ||
                            getDefaultSaudiAvatar(trainee.traineeNumber ?? trainee.id)
                          }
                          alt={trainee.name}
                          className="w-8 h-8 rounded-full object-cover border border-[#D8C7B5] shrink-0"
                        />
                        <div>
                          <div className="font-bold text-[#2B180D]">{trainee.name}</div>
                          <div className="text-[11px] text-[#7A6354]">
                            {formatLevelLabel(trainee.levelNumber)} · هوية: {trainee.nationalId}
                          </div>
                        </div>
                      </div>

                      {isDefaultByLevel ? (
                        <span className="px-3 py-1.5 rounded-lg font-bold flex items-center gap-1.5 bg-[#EBF3EC] text-[#3A5A40] border border-[#C5DEC9]">
                          <Check className="w-3.5 h-3.5" />
                          <span>مفتوح تلقائياً بالمستوى النشط</span>
                        </span>
                      ) : (
                        <button
                          type="button"
                          onClick={() => {
                            if (isEnrolled) {
                              removeTraineeFromCourse(trainee.id, selectedCourseForEnrollment.code);
                            } else {
                              assignTraineeToCourse(trainee.id, selectedCourseForEnrollment.code);
                            }
                          }}
                          className={`px-3 py-1.5 rounded-lg font-bold flex items-center gap-1.5 transition-colors cursor-pointer ${
                            isEnrolled
                              ? 'bg-[#EBF3EC] text-[#3A5A40] border border-[#C5DEC9] hover:bg-rose-100 hover:text-rose-800'
                              : 'bg-[#F2ECE3] text-[#4A3222] border border-[#D8C7B5] hover:bg-[#E7DDCF]'
                          }`}
                        >
                          {isEnrolled ? (
                            <>
                              <Check className="w-3.5 h-3.5" />
                              <span>مسند للمقرر</span>
                            </>
                          ) : (
                            <>
                              <Plus className="w-3.5 h-3.5" />
                              <span>إسناد المقرر</span>
                            </>
                          )}
                        </button>
                      )}
                    </div>
                  );
                })}
            </div>

            <div className="pt-4 border-t border-[#E6DACD] mt-4 flex justify-end">
              <button
                type="button"
                onClick={() => setSelectedCourseForEnrollment(null)}
                className="px-5 py-2 rounded-xl bg-[#3E2718] hover:bg-[#2B1B10] text-[#FAF7F2] font-bold text-xs cursor-pointer shadow-sm transition-all"
              >
                تم والعودة
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Course Scoped Complete Trainer Portfolio Modal */}
      {selectedCourseForPortfolio && (
        <CourseTrainerPortfolioModal
          course={selectedCourseForPortfolio}
          onClose={() => setSelectedCourseForPortfolio(null)}
        />
      )}

      {/* Delete Course Password-Protected Confirmation Modal */}
      {pendingDeleteCourse && (
        <div
          className="fixed inset-0 z-50 bg-[#2B180D]/75 backdrop-blur-xs flex items-center justify-center p-4"
          dir="rtl"
        >
          <form
            onSubmit={handleConfirmDeleteCourse}
            className="bg-[#FAF7F2] border border-[#DDD0C0] rounded-3xl max-w-md w-full p-6 shadow-2xl space-y-4"
          >
            <div className="flex items-start justify-between gap-3 pb-3 border-b border-[#E6DACD]">
              <div className="flex items-center gap-2.5">
                <div className="p-2 rounded-xl bg-[#FDF0EE] border border-[#F2C4BE] text-[#A24838] shrink-0">
                  <Lock className="w-4 h-4" />
                </div>
                <div>
                  <h4 className="font-black text-base text-[#2B180D]">تأكيد حذف المقرر</h4>
                  <p className="text-[11px] text-[#7A6354]">
                    متاح للإدارة فقط · يتطلب حذف أي مقرر إدخال كلمة المرور المعتمدة
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={closeDeleteCourseModal}
                className="text-[#8A7363] hover:text-[#2B180D] cursor-pointer"
                aria-label="إغلاق"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <p className="text-xs text-[#4B3425] leading-relaxed">
              هل أنت متأكد من حذف المقرر «<strong>{pendingDeleteCourse.nameAr}</strong>» (
              <span className="font-mono">{pendingDeleteCourse.code}</span>)؟
            </p>

            <div className="space-y-1.5">
              <label className="block text-xs font-bold text-[#3E2718]">
                كلمة مرور حذف المقرر *
              </label>
              <div className="relative">
                <input
                  type={showDeleteCoursePassword ? 'text' : 'password'}
                  autoFocus
                  value={deleteCoursePassword}
                  onChange={e => {
                    setDeleteCoursePassword(e.target.value);
                    if (deleteCourseError) setDeleteCourseError('');
                  }}
                  placeholder="أدخل كلمة المرور المعتمدة للحذف"
                  dir="ltr"
                  className="w-full pl-10 pr-3 py-2.5 bg-white border border-[#D8C7B5] rounded-xl text-xs font-mono text-[#2B180D] focus:outline-none focus:border-[#8A5832]"
                />
                <button
                  type="button"
                  onClick={() => setShowDeleteCoursePassword(prev => !prev)}
                  className="absolute left-2.5 top-1/2 -translate-y-1/2 text-[#7A6354] hover:text-[#2B180D] cursor-pointer"
                  aria-label={showDeleteCoursePassword ? 'إخفاء كلمة المرور' : 'إظهار كلمة المرور'}
                >
                  {showDeleteCoursePassword ? (
                    <EyeOff className="w-4 h-4" />
                  ) : (
                    <Eye className="w-4 h-4" />
                  )}
                </button>
              </div>
              {deleteCourseError && (
                <p className="text-[11px] font-bold text-[#A24838]">{deleteCourseError}</p>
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
                onClick={closeDeleteCourseModal}
                className="px-4 py-2.5 rounded-xl bg-[#EDE3D6] text-[#4A3222] font-bold text-xs cursor-pointer"
              >
                إلغاء
              </button>
            </div>
          </form>
        </div>
      )}
      {/* Course-Scoped Exam & Question Builder Modal */}
      {(examWizardCourse || editingCourseExam) && (
        <ExamWizardModal
          departmentId={departmentId}
          isOpen={Boolean(examWizardCourse || editingCourseExam)}
          onClose={() => {
            setExamWizardCourse(null);
            setEditingCourseExam(null);
          }}
          editingExam={editingCourseExam}
          initialCourse={editingCourseExam ? null : examWizardCourse}
          initialStep={wizardInitialStep}
          onExamCreated={created => {
            setExamWizardCourse(null);
            setEditingCourseExam(null);
            showTimedFeedback(`تم بناء وحفظ اختبار «${created.title}» بنجاح.`);
          }}
          onExamSaved={saved => {
            setExamWizardCourse(null);
            setEditingCourseExam(null);
            showTimedFeedback(`تم تحديث الاختبار والأسئلة لـ «${saved.title}» بنجاح.`);
          }}
        />
      )}

      {/* Quick Exam Preview / Simulator Modal */}
      {simulatorExam && (
        <ExamSimulatorModal
          exam={simulatorExam}
          isOpen={Boolean(simulatorExam)}
          onClose={() => setSimulatorExam(null)}
        />
      )}
    </div>
  );
};
