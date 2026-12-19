import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Award,
  BookOpen,
  Check,
  CheckCircle2,
  ClipboardCheck,
  Download,
  Edit3,
  ExternalLink,
  FileDown,
  FileSpreadsheet,
  FileText,
  FolderOpen,
  Layers,
  Plus,
  Printer,
  Save,
  Search,
  ShieldAlert,
  Trash2,
  Users,
  X
} from 'lucide-react';
import { useApp } from '../../../context/AppContext';
import {
  DRIVE_PACK_FILES,
  STRATEGY_COLUMNS_META,
  TRAINER_PORTFOLIO_SUBFOLDER_URL
} from '../../../data/evaluationDrivePackData';
import { ACADEMIC_TERM } from '../../../data/initialData';
import {
  Course,
  DepartmentId,
  LectureMainTaskRow,
  LecturePrepAttendanceRow,
  StrategyObjectiveMatrixRow,
  SyllabusDetailedRow,
  TrainerPortfolioRecord,
  TrainerPortfolioRecordType,
  TrainerUnitPlanItem
} from '../../../types';
import { isCourseAvailableToTrainee } from '../../../utils/courseAccess';
import { generateEvaluationModelBanner } from '../../../utils/evaluationFormBanners';
import { formatLevelLabel } from '../../../utils/levels';
import { downloadElementAsPdf, triggerCourseReportPrint } from '../../../utils/pdfExport';
import { isPortfolioVisibleToUser } from '../../../utils/permissions';
import {
  TrainerPortfolioOverviewChart,
  TrainerPortfolioRecordChart
} from './EvaluationModelCharts';

const RECORD_TYPE_META: Record<
  TrainerPortfolioRecordType,
  {
    label: string;
    shortLabel: string;
    badgeClass: string;
    docName: string;
    blueprintHint: string;
    requiredSections: string[];
  }
> = {
  trainer_card: {
    label: 'بطاقة مدرب وتوصيف مقرر',
    shortLabel: 'بطاقة المدرب',
    badgeClass: 'bg-[#FAF0E4] text-[#8A5832] border-[#E0CEBA]',
    docName: 'بطاقة مدرب - هندسة كهربية 2.docx',
    blueprintHint: 'يتضمن بيانات المدرب، وصف المقرر، الهدف العام، السلامة المهنية، وخطة الوحدات التدريبية.',
    requiredSections: ['بيانات المدرب والساعات', 'توزيع الدرجات والهدف العام', 'جدول الوحدات التدريبية']
  },
  lecture_prep: {
    label: 'تحضير المحاضرات وكشف الحضور (8 أسابيع)',
    shortLabel: 'تحضير المحاضرات',
    badgeClass: 'bg-[#EBF3EC] text-[#3A5A40] border-[#C5DEC9]',
    docName: 'تحضير هندسة كهربية 2.docx',
    blueprintHint: 'يتضمن عنوان المحاضرة، الأهداف التفصيلية، المهارات التطبيقية، وكشف حضور وتقييم 8 أسابيع.',
    requiredSections: ['موضوع المحاضرة والأسبوع', 'الأهداف والمهارات التطبيقية', 'كشف الحضور والتقييم (8 أسابيع)']
  },
  training_strategies: {
    label: 'نموذج تحديد استراتيجيات التدريب (14×6)',
    shortLabel: 'استراتيجيات التدريب',
    badgeClass: 'bg-[#E8F1F5] text-[#2C4F6B] border-[#C4DBE6]',
    docName: 'نموذج تحديد استراتيجيات التدريب-هندسة كهربائية 1.docx',
    blueprintHint: 'مصفوفة تفاعلية لربط الأهداف التدريبية للمقرر باستراتيجيات التدريس والتدريب المعتمدة.',
    requiredSections: ['الأهداف التدريبية للمقرر', 'ربط الاستراتيجيات الست لكل هدف', 'الاعتماد والتوقيعات']
  },
  course_syllabus: {
    label: 'الوصف والمنهج التفصيلي النظري والعملي',
    shortLabel: 'المنهج التفصيلي',
    badgeClass: 'bg-[#F3EDF7] text-[#5B3A70] border-[#DFCEF0]',
    docName: 'هندسه كهربائيه 2.docx',
    blueprintHint: 'توزيع وحدات المنهج وساعاتها النظرية والعملية والمحتوى التفصيلي وأدوات التقويم.',
    requiredSections: ['وحدات المنهج وساعاته', 'تفصيل النظري والعملي', 'أدوات التقويم والاعتماد']
  }
};

type PortfolioFilterType = TrainerPortfolioRecordType | 'all';

const createBlankUnitRow = (): TrainerUnitPlanItem => ({
  unitTitle: '',
  detailedObjectives: '',
  trainingWeek: '',
  trainingHours: 0,
  teachingStrategy: '',
  evaluationMethod: ''
});

const createBlankAttendanceRow = (traineeName = ''): LecturePrepAttendanceRow => ({
  traineeName,
  weeks: Array.from({ length: 8 }, () => ({ attended: false, evalScore: '' })),
  totalNote: ''
});

const createBlankStrategyRow = (): StrategyObjectiveMatrixRow => ({
  objectiveText: '',
  traditionalLecture: false,
  liveDemos: false,
  interactiveExercises: false,
  projectBased: false,
  interactiveWorkshops: false,
  practicalSimulation: false
});

const createBlankSyllabusRow = (): SyllabusDetailedRow => ({
  unit: '',
  hours: 0,
  content: '',
  theoretical: 0,
  practical: 0,
  evaluationTool: ''
});

const ALL_PORTFOLIO_TYPES: TrainerPortfolioRecordType[] = [
  'trainer_card',
  'lecture_prep',
  'training_strategies',
  'course_syllabus'
];

export interface EvaluationTrainerPortfolioTabProps {
  scopedDepartmentId?: DepartmentId | 'all';
  scopedCourse?: Course;
  hideHeaderToolbar?: boolean;
}

export const EvaluationTrainerPortfolioTab: React.FC<EvaluationTrainerPortfolioTabProps> = ({
  scopedDepartmentId,
  scopedCourse,
  hideHeaderToolbar = false
}) => {
  const {
    currentUser,
    departments,
    courses,
    users,
    trainerPortfolios,
    addTrainerPortfolio,
    updateTrainerPortfolio,
    deleteTrainerPortfolio
  } = useApp();

  const resolvedDefaultDept: DepartmentId | 'all' =
    scopedCourse?.departmentId || scopedDepartmentId || 'all';

  const [typeFilter, setTypeFilter] = useState<PortfolioFilterType>('all');
  const [deptFilter, setDeptFilter] = useState<DepartmentId | 'all'>(resolvedDefaultDept);
  const [searchTerm, setSearchTerm] = useState('');
  const [inlineToast, setInlineToast] = useState('');

  useEffect(() => {
    if (scopedCourse) {
      setDeptFilter(scopedCourse.departmentId);
    } else if (scopedDepartmentId !== undefined) {
      setDeptFilter(scopedDepartmentId);
    }
  }, [scopedDepartmentId, scopedCourse]);

  // Viewer / Editor Modal
  const [selectedRecord, setSelectedRecord] = useState<TrainerPortfolioRecord | null>(null);
  const [isEditorOpen, setIsEditorOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [saveNotice, setSaveNotice] = useState('');
  const [pendingDeleteId, setPendingDeleteId] = useState<string | null>(null);
  const [isExportingPdf, setIsExportingPdf] = useState(false);
  const [offscreenPdfRecord, setOffscreenPdfRecord] = useState<TrainerPortfolioRecord | null>(null);
  const recordSheetRef = useRef<HTMLDivElement>(null);
  const offscreenPdfRef = useRef<HTMLDivElement>(null);

  const getDeptDisplaySpec = (dId: DepartmentId | 'all') => {
    if (dId === 'all') return 'جميع البرامج التدريبية';
    return departments.find(d => d.id === dId)?.name || 'تقنية مهنية';
  };

  // Form states for editor
  const [fRecordType, setFRecordType] = useState<TrainerPortfolioRecordType>('trainer_card');
  const [fTitle, setFTitle] = useState('');
  const [fDeptId, setFDeptId] = useState<DepartmentId | 'all'>(
    resolvedDefaultDept === 'all' ? 'medical' : resolvedDefaultDept
  );
  const [fSpecialization, setFSpecialization] = useState(() =>
    getDeptDisplaySpec(resolvedDefaultDept === 'all' ? 'medical' : resolvedDefaultDept)
  );
  const [fCourseCode, setFCourseCode] = useState(scopedCourse?.code || '');
  const [fCourseName, setFCourseName] = useState(scopedCourse?.nameAr || '');
  const [fLevelLabel, setFLevelLabel] = useState(
    scopedCourse ? formatLevelLabel(scopedCourse.level) : 'المستوى الثالث'
  );
  const [fTerm, setFTerm] = useState(ACADEMIC_TERM);
  const [fTrainerName, setFTrainerName] = useState(currentUser.name);
  const [fCreditHours, setFCreditHours] = useState(scopedCourse?.creditHours ?? 3);
  const [fTheoreticalHours, setFTheoreticalHours] = useState(
    scopedCourse ? Math.max(1, Math.floor(scopedCourse.contactHours / 2)) : 4
  );
  const [fPracticalHours, setFPracticalHours] = useState(
    scopedCourse ? Math.max(1, Math.ceil(scopedCourse.contactHours / 2)) : 4
  );
  const [fPrerequisite, setFPrerequisite] = useState(scopedCourse?.prerequisite || '');
  const [fCourseDesc, setFCourseDesc] = useState(scopedCourse?.description || '');
  const [fGeneralObjective, setFGeneralObjective] = useState('');
  const [fEquipment, setFEquipment] = useState('');
  const [fSafety, setFSafety] = useState('');
  const [fGradeDist, setFGradeDist] = useState({ coursework: 40, practical: 15, theoretical: 45, total: 100 });
  const [fUnitPlans, setFUnitPlans] = useState<TrainerUnitPlanItem[]>([]);
  const [fLectureWeek, setFLectureWeek] = useState('');
  const [fLectureTopic, setFLectureTopic] = useState('');
  const [fObjectivesText, setFObjectivesText] = useState('');
  const [fSkillsText, setFSkillsText] = useState('');
  const [fMainTasks, setFMainTasks] = useState<LectureMainTaskRow[]>([]);
  const [fAttendance, setFAttendance] = useState<LecturePrepAttendanceRow[]>([]);
  const [fStrategyMatrix, setFStrategyMatrix] = useState<StrategyObjectiveMatrixRow[]>([]);
  const [fSyllabusRows, setFSyllabusRows] = useState<SyllabusDetailedRow[]>([]);
  const [fStatus, setFStatus] = useState<'معتمد' | 'قيد المراجعة' | 'مسودة'>('معتمد');
  const [fTrainerSign, setFTrainerSign] = useState(currentUser.name);
  const [fDiplomaSupSign, setFDiplomaSupSign] = useState('مشرف الدبلوم');
  const [fTrainingSupSign, setFTrainingSupSign] = useState('مشرف التدريب');

  const portfolioDriveFiles = useMemo(
    () => DRIVE_PACK_FILES.filter(f => f.category === 'ملف مدرب كامل'),
    []
  );

  const doesRecordMatchCourse = (rec: TrainerPortfolioRecord, course: Course) => {
    const cCode = course.code.trim().toLowerCase();
    const rCode = (rec.courseCode || '').trim().toLowerCase();
    const cName = course.nameAr.trim().toLowerCase();
    const rName = (rec.courseName || '').trim().toLowerCase();
    return (cCode && rCode === cCode) || (cName && rName === cName);
  };

  const doesRecordMatchDept = (recDeptId: DepartmentId | 'all', filterDept: DepartmentId | 'all') => {
    if (filterDept === 'all') return true;
    if (filterDept === 'medical') {
      return recDeptId === 'medical' || recDeptId === 'bridging' || recDeptId === 'all';
    }
    return recDeptId === filterDept || recDeptId === 'all';
  };

  const scopedBasePortfolios = useMemo(() => {
    return trainerPortfolios.filter(rec => {
      if (!isPortfolioVisibleToUser(currentUser, rec, courses)) {
        return false;
      }
      if (scopedCourse) {
        return doesRecordMatchCourse(rec, scopedCourse);
      }
      if (!doesRecordMatchDept(rec.departmentId, deptFilter)) {
        return false;
      }
      return true;
    });
  }, [trainerPortfolios, deptFilter, scopedCourse, currentUser, courses]);

  const filteredPortfolios = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    return scopedBasePortfolios.filter(rec => {
      if (typeFilter !== 'all' && rec.recordType !== typeFilter) return false;
      if (!q) return true;
      return (
        rec.title.toLowerCase().includes(q) ||
        rec.courseName.toLowerCase().includes(q) ||
        rec.courseCode.toLowerCase().includes(q) ||
        rec.trainerName.toLowerCase().includes(q) ||
        rec.specialization.toLowerCase().includes(q)
      );
    });
  }, [scopedBasePortfolios, typeFilter, searchTerm]);

  const countsByType = useMemo(() => {
    return {
      all: scopedBasePortfolios.length,
      trainer_card: scopedBasePortfolios.filter(p => p.recordType === 'trainer_card').length,
      lecture_prep: scopedBasePortfolios.filter(p => p.recordType === 'lecture_prep').length,
      training_strategies: scopedBasePortfolios.filter(p => p.recordType === 'training_strategies').length,
      course_syllabus: scopedBasePortfolios.filter(p => p.recordType === 'course_syllabus').length
    };
  }, [scopedBasePortfolios]);

  const buildBlankAttendanceRows = (course?: Course): LecturePrepAttendanceRow[] => {
    if (!course) return [createBlankAttendanceRow('')];
    const enrolled = users.filter(
      u => u.role === 'trainee' && u.departmentId === course.departmentId && isCourseAvailableToTrainee(course, u)
    );
    if (enrolled.length === 0) return [createBlankAttendanceRow('')];
    return enrolled.slice(0, 35).map(u => createBlankAttendanceRow(u.name));
  };

  const openCreateModal = (type: TrainerPortfolioRecordType = 'trainer_card') => {
    const defaultDept: DepartmentId | 'all' =
      scopedCourse?.departmentId ||
      (scopedDepartmentId && scopedDepartmentId !== 'all' ? scopedDepartmentId : 'medical');
    const deptObj = departments.find(d => d.id === defaultDept);
    setEditingId(null);
    setFRecordType(type);
    setFTitle(
      scopedCourse
        ? `${RECORD_TYPE_META[type].shortLabel} — ${scopedCourse.nameAr} (${scopedCourse.code})`
        : ''
    );
    setFDeptId(defaultDept);
    setFSpecialization(getDeptDisplaySpec(defaultDept));
    setFCourseCode(scopedCourse?.code || '');
    setFCourseName(scopedCourse?.nameAr || '');
    setFLevelLabel(scopedCourse ? formatLevelLabel(scopedCourse.level) : 'المستوى الأول');
    setFTerm(ACADEMIC_TERM);
    setFTrainerName(
      currentUser.role === 'trainer' ? currentUser.name : deptObj?.deptTrainer || currentUser.name
    );
    setFCreditHours(scopedCourse?.creditHours ?? 3);
    setFTheoreticalHours(scopedCourse ? Math.max(1, Math.floor(scopedCourse.contactHours / 2)) : 3);
    setFPracticalHours(scopedCourse ? Math.max(1, Math.ceil(scopedCourse.contactHours / 2)) : 4);
    setFPrerequisite(scopedCourse?.prerequisite || '');
    setFCourseDesc('');
    setFGeneralObjective('');
    setFEquipment('');
    setFSafety('');
    setFGradeDist({ coursework: 40, practical: 15, theoretical: 45, total: 100 });
    setFUnitPlans(type === 'trainer_card' ? [createBlankUnitRow()] : []);
    setFLectureWeek('');
    setFLectureTopic('');
    setFObjectivesText('');
    setFSkillsText('');
    setFMainTasks([]);
    setFAttendance(type === 'lecture_prep' ? buildBlankAttendanceRows(scopedCourse) : []);
    setFStrategyMatrix(type === 'training_strategies' ? [createBlankStrategyRow()] : []);
    setFSyllabusRows(type === 'course_syllabus' ? [createBlankSyllabusRow()] : []);
    setFStatus('مسودة');
    setFTrainerSign(
      currentUser.role === 'trainer' ? currentUser.name : deptObj?.deptTrainer || currentUser.name
    );
    setFDiplomaSupSign(deptObj?.headOfDept || 'مشرف الدبلوم');
    setFTrainingSupSign('');
    setSaveNotice('');
    setIsEditorOpen(true);
  };

  const openEditModal = (rec: TrainerPortfolioRecord) => {
    setEditingId(rec.id);
    setFRecordType(rec.recordType);
    setFTitle(rec.title);
    setFDeptId(rec.departmentId);
    setFSpecialization(rec.specialization);
    setFCourseCode(rec.courseCode);
    setFCourseName(rec.courseName);
    setFLevelLabel(rec.levelLabel || 'المستوى الثالث');
    setFTerm(rec.term || ACADEMIC_TERM);
    setFTrainerName(rec.trainerName);
    setFCreditHours(rec.creditHours ?? 3);
    setFTheoreticalHours(rec.theoreticalHours ?? 3);
    setFPracticalHours(rec.practicalHours ?? 4);
    setFPrerequisite(rec.prerequisite || '');
    setFCourseDesc(rec.courseDescription || '');
    setFGeneralObjective(rec.generalObjective || '');
    setFEquipment(rec.equipmentAndTools || '');
    setFSafety(rec.safetyInstructions || '');
    setFGradeDist(
      rec.gradeDistribution || { coursework: 40, practical: 15, theoretical: 45, total: 100 }
    );
    setFUnitPlans(rec.unitPlans ? rec.unitPlans.map(u => ({ ...u })) : []);
    setFLectureWeek(rec.lectureWeekLabel || '');
    setFLectureTopic(rec.lectureTopic || '');
    setFObjectivesText((rec.detailedObjectivesList || []).join('\n'));
    setFSkillsText((rec.skillsList || []).join('\n'));
    setFMainTasks(rec.mainTasksAndTools ? rec.mainTasksAndTools.map(t => ({ ...t })) : []);
    setFAttendance(
      rec.attendanceSheet
        ? rec.attendanceSheet.map(a => ({
            ...a,
            weeks: a.weeks.map(w => ({ ...w }))
          }))
        : []
    );
    setFStrategyMatrix(rec.strategyMatrix ? rec.strategyMatrix.map(s => ({ ...s })) : []);
    setFSyllabusRows(
      rec.syllabusDetailedRows ? rec.syllabusDetailedRows.map(s => ({ ...s })) : []
    );
    setFStatus(rec.status);
    setFTrainerSign(rec.supervisorSignOff?.trainerSign || rec.trainerName);
    setFDiplomaSupSign(rec.supervisorSignOff?.diplomaSupervisorSign || 'مشرف الدبلوم');
    setFTrainingSupSign(rec.supervisorSignOff?.trainingSupervisorSign || 'مشرف التدريب');
    setSaveNotice('');
    setIsEditorOpen(true);
  };

  const handleSaveRecord = (e: React.FormEvent) => {
    e.preventDefault();
    const safeCourseName = fCourseName.trim() || 'مقرر تدريبي';
    const safeCourseCode = fCourseCode.trim() || '101 أجد';
    const safeTitle =
      fTitle.trim() || `${RECORD_TYPE_META[fRecordType].shortLabel} — ${safeCourseName}`;
    const safeSpec = fSpecialization.trim() || 'تقنية مهنية';
    const safeTrainer = fTrainerName.trim() || currentUser.name;
    const totalContact = Number(fTheoreticalHours || 0) + Number(fPracticalHours || 0);
    const totalGrade =
      Number(fGradeDist.coursework || 0) +
      Number(fGradeDist.practical || 0) +
      Number(fGradeDist.theoretical || 0);

    const payload: Omit<TrainerPortfolioRecord, 'id' | 'createdAt' | 'updatedAt'> = {
      recordType: fRecordType,
      title: safeTitle,
      departmentId: fDeptId,
      specialization: safeSpec,
      courseCode: safeCourseCode,
      courseName: safeCourseName,
      levelLabel: fLevelLabel.trim() || 'المستوى الأول',
      term: fTerm.trim() || ACADEMIC_TERM,
      trainerName: safeTrainer,
      creditHours: Number(fCreditHours || 0),
      theoreticalHours: Number(fTheoreticalHours || 0),
      practicalHours: Number(fPracticalHours || 0),
      totalContactHours: totalContact,
      ...(fPrerequisite.trim() ? { prerequisite: fPrerequisite.trim() } : {}),
      ...(fCourseDesc.trim() ? { courseDescription: fCourseDesc.trim() } : {}),
      ...(fGeneralObjective.trim() ? { generalObjective: fGeneralObjective.trim() } : {}),
      ...(fEquipment.trim() ? { equipmentAndTools: fEquipment.trim() } : {}),
      ...(fSafety.trim() ? { safetyInstructions: fSafety.trim() } : {}),
      gradeDistribution: {
        coursework: Number(fGradeDist.coursework || 0),
        practical: Number(fGradeDist.practical || 0),
        theoretical: Number(fGradeDist.theoretical || 0),
        total: totalGrade
      },
      ...(fUnitPlans.length > 0 ? { unitPlans: fUnitPlans } : {}),
      ...(fLectureWeek.trim() ? { lectureWeekLabel: fLectureWeek.trim() } : {}),
      ...(fLectureTopic.trim() ? { lectureTopic: fLectureTopic.trim() } : {}),
      ...(fObjectivesText.trim()
        ? {
            detailedObjectivesList: fObjectivesText
              .split('\n')
              .map(s => s.trim())
              .filter(Boolean)
          }
        : {}),
      ...(fSkillsText.trim()
        ? {
            skillsList: fSkillsText
              .split('\n')
              .map(s => s.trim())
              .filter(Boolean)
          }
        : {}),
      ...(fMainTasks.length > 0 ? { mainTasksAndTools: fMainTasks } : {}),
      ...(fAttendance.length > 0 ? { attendanceSheet: fAttendance } : {}),
      ...(fStrategyMatrix.length > 0 ? { strategyMatrix: fStrategyMatrix } : {}),
      ...(fSyllabusRows.length > 0 ? { syllabusDetailedRows: fSyllabusRows } : {}),
      supervisorSignOff: {
        trainerSign: fTrainerSign.trim() || safeTrainer,
        diplomaSupervisorSign: fDiplomaSupSign.trim() || 'مشرف الدبلوم',
        trainingSupervisorSign: fTrainingSupSign.trim() || 'مشرف التدريب'
      },
      status: fStatus,
      sourceDocTitle: RECORD_TYPE_META[fRecordType].docName
    };

    if (editingId) {
      updateTrainerPortfolio(editingId, payload);
      if (selectedRecord && selectedRecord.id === editingId) {
        setSelectedRecord({ ...selectedRecord, ...payload });
      }
      setSaveNotice('تم حفظ وتحديث ملف المدرب في قاعدة البيانات بنجاح.');
    } else {
      const created = addTrainerPortfolio(payload);
      setSelectedRecord(created);
      setSaveNotice('تمت إضافة النموذج الجديد إلى ملف المدرب الكامل بنجاح.');
    }

    setTimeout(() => {
      setIsEditorOpen(false);
      setSaveNotice('');
    }, 900);
  };

  const handleToggleAttendanceCell = (
    record: TrainerPortfolioRecord,
    rowIdx: number,
    weekIdx: number
  ) => {
    if (!record.attendanceSheet) return;
    const nextSheet = record.attendanceSheet.map((row, rIdx) => {
      if (rIdx !== rowIdx) return row;
      const nextWeeks = row.weeks.map((wk, wIdx) =>
        wIdx === weekIdx ? { ...wk, attended: !wk.attended } : wk
      );
      const attendedCount = nextWeeks.filter(w => w.attended).length;
      return {
        ...row,
        weeks: nextWeeks,
        totalNote: `حضور ${attendedCount}/8`
      };
    });
    updateTrainerPortfolio(record.id, { attendanceSheet: nextSheet });
    setSelectedRecord({ ...record, attendanceSheet: nextSheet });
  };

  const handleToggleStrategyCell = (
    record: TrainerPortfolioRecord,
    rowIdx: number,
    strategyKey: (typeof STRATEGY_COLUMNS_META)[number]['key']
  ) => {
    if (!record.strategyMatrix) return;
    const nextMatrix = record.strategyMatrix.map((row, rIdx) =>
      rIdx === rowIdx ? { ...row, [strategyKey]: !row[strategyKey] } : row
    );
    updateTrainerPortfolio(record.id, { strategyMatrix: nextMatrix });
    setSelectedRecord({ ...record, strategyMatrix: nextMatrix });
  };

  const handlePrintModal = () => {
    triggerCourseReportPrint();
  };

  const handleDownloadActivePdf = async () => {
    if (!selectedRecord || !recordSheetRef.current || isExportingPdf) return;
    setIsExportingPdf(true);
    try {
      await new Promise(resolve => setTimeout(resolve, 140));
      const res = await downloadElementAsPdf({
        element: recordSheetRef.current,
        fileName: `${selectedRecord.title}_${selectedRecord.courseCode}`
      });
      if (res.ok) {
        setInlineToast(`تم حفظ ملف المدرب بصيغة PDF بنجاح (${res.pages ?? 1} صفحة).`);
        setTimeout(() => setInlineToast(''), 4000);
      }
    } finally {
      setIsExportingPdf(false);
    }
  };

  const handleDownloadCardPdf = async (rec: TrainerPortfolioRecord) => {
    if (isExportingPdf) return;
    setIsExportingPdf(true);
    setOffscreenPdfRecord(rec);
    try {
      await new Promise(resolve => setTimeout(resolve, 260));
      if (offscreenPdfRef.current) {
        const res = await downloadElementAsPdf({
          element: offscreenPdfRef.current,
          fileName: `${rec.title}_${rec.courseCode}`
        });
        if (res.ok) {
          setInlineToast(`تم تحميل نموذج «${rec.title}» بصيغة PDF بنجاح.`);
          setTimeout(() => setInlineToast(''), 4000);
        }
      }
    } finally {
      setOffscreenPdfRecord(null);
      setIsExportingPdf(false);
    }
  };

  return (
    <div className="space-y-5 text-[#2C1D11]" dir="rtl">
      {/* Section Header */}
      {!hideHeaderToolbar && (
        <div className="p-5 rounded-3xl bg-white border border-[#DDD0C0] shadow-xs flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="space-y-1">
            <div className="flex items-center gap-2 text-xs font-bold text-[#8A5832]">
              <FolderOpen className="w-4 h-4 shrink-0" />
              <span>
                {scopedCourse
                  ? `ملف المدرب الكامل لمقرر: ${scopedCourse.nameAr} (${scopedCourse.code})`
                  : 'حقيبة ملف المدرب الكامل المعتمدة (Google Drive)'}
              </span>
            </div>
            <h3 className="text-lg font-black text-[#2B180D]">
              بطاقة المدرب، تحضير المحاضرات (8 أسابيع)، استراتيجيات التدريب (14×6)، والمنهج التفصيلي
            </h3>
            <p className="text-xs text-[#6B5344]">
              إدارة رقمية وتفاعلية لكافة مكونات ملف المدرب مع تتبع الحضور الأسبوعي ومصفوفة الاستراتيجيات والاعتماد الثلاثي.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <a
              href={TRAINER_PORTFOLIO_SUBFOLDER_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="px-3.5 py-2.5 rounded-xl bg-[#FAF7F2] hover:bg-[#FAF0E4] border border-[#D8C7B5] text-[#3E2718] font-bold text-xs inline-flex items-center gap-1.5 whitespace-nowrap"
            >
              <ExternalLink className="w-3.5 h-3.5 text-[#8A5832]" />
              <span>مجلد ملف المدرب (Drive)</span>
            </a>

            <button
              type="button"
              onClick={() => openCreateModal(typeFilter === 'all' ? 'trainer_card' : typeFilter)}
              className="px-4 py-2.5 rounded-xl bg-[#3E2718] hover:bg-[#2B1B10] text-[#FAF7F2] font-bold text-xs inline-flex items-center gap-1.5 cursor-pointer shadow-sm whitespace-nowrap"
            >
              <Plus className="w-4 h-4 text-[#E2B77D]" />
              <span>إضافة نموذج لملف المدرب</span>
            </button>
          </div>
        </div>
      )}

      {inlineToast && (
        <div className="p-3 rounded-2xl bg-[#EBF3EC] border border-[#C5DEC9] text-[#2C4A32] text-xs font-bold flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 text-[#3A5A40] shrink-0" />
          <span>{inlineToast}</span>
        </div>
      )}

      {/* Quick Download Strip for the 4 Source Files (Hide when in compact course modal unless empty) */}
      {!scopedCourse && (
        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-3">
          {portfolioDriveFiles.map(file => (
            <div
              key={file.id}
              className="p-3.5 rounded-2xl bg-[#FAF7F2] border border-[#E0D5C7] flex flex-col justify-between gap-2.5"
            >
              <div>
                <div className="flex items-center justify-between gap-2 mb-1">
                  <span className="text-[10px] font-black px-2 py-0.5 rounded bg-white border border-[#DDD0C0] text-[#8A5832]">
                    {file.fileType}
                  </span>
                  <span className="text-[10px] text-[#7A6354] font-semibold">نموذج رسمي</span>
                </div>
                <h4 className="font-bold text-xs text-[#2B180D] leading-snug">{file.title}</h4>
                <p className="text-[11px] text-[#6B5344] mt-1 line-clamp-2">{file.description}</p>
              </div>
              <div className="flex items-center gap-2 pt-2 border-t border-[#E6DACD]">
                <a
                  href={file.localUrl}
                  download={file.title}
                  className="flex-1 py-1.5 px-2.5 rounded-lg bg-[#EBF3EC] hover:bg-[#DCEBDD] text-[#3A5A40] border border-[#C5DEC9] font-bold text-[11px] inline-flex items-center justify-center gap-1"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>تحميل الأصل</span>
                </a>
                <a
                  href={file.driveUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="py-1.5 px-2.5 rounded-lg bg-white border border-[#D8C7B5] hover:border-[#8A5832] text-[#4B3425] font-bold text-[11px] inline-flex items-center gap-1"
                >
                  <ExternalLink className="w-3 h-3 text-[#8A5832]" />
                  <span>Drive</span>
                </a>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Category Filter Tabs + Search */}
      <div className="bg-[#FAF7F2] border border-[#DDD0C0] rounded-2xl p-3.5 space-y-3">
        <div className="flex flex-wrap gap-1.5">
          {(
            [
              { key: 'all', label: `الكل (${countsByType.all})` },
              { key: 'trainer_card', label: `بطاقة مدرب وتوصيف (${countsByType.trainer_card})` },
              { key: 'lecture_prep', label: `تحضير وحضور 8 أسابيع (${countsByType.lecture_prep})` },
              { key: 'training_strategies', label: `استراتيجيات التدريب (${countsByType.training_strategies})` },
              { key: 'course_syllabus', label: `الوصف والمنهج التفصيلي (${countsByType.course_syllabus})` }
            ] as Array<{ key: PortfolioFilterType; label: string }>
          ).map(item => (
            <button
              key={item.key}
              type="button"
              onClick={() => setTypeFilter(item.key)}
              className={`px-3 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer whitespace-nowrap ${
                typeFilter === item.key
                  ? 'bg-[#3E2718] text-[#FAF7F2] shadow-xs'
                  : 'bg-white border border-[#DDD0C0] text-[#4B3425] hover:border-[#8A5832]'
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>

        <div className="flex flex-col md:flex-row gap-2.5">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-[#8A7363] absolute right-3 top-2.5" />
            <input
              type="text"
              value={searchTerm}
              onChange={e => setSearchTerm(e.target.value)}
              placeholder="بحث بالعنوان، اسم المقرر، الرمز، التخصص، أو اسم المدرب..."
              className="w-full pl-3 pr-9 py-2 bg-white border border-[#D8C7B5] rounded-xl text-xs text-[#2B180D] focus:outline-none focus:border-[#8A5832]"
            />
          </div>

          {!scopedDepartmentId && !scopedCourse && (
            <select
              value={deptFilter}
              onChange={e => setDeptFilter(e.target.value as DepartmentId | 'all')}
              className="py-2 px-3 bg-white border border-[#D8C7B5] rounded-xl text-xs font-bold text-[#2B180D] focus:outline-none focus:border-[#8A5832]"
            >
              <option value="all">جميع الأقسام</option>
              {departments.map(d => (
                <option key={d.id} value={d.id}>
                  {d.name}
                </option>
              ))}
            </select>
          )}
        </div>
      </div>

      {/* Portfolio Overview Recharts Analytics (shown when there are filled portfolio records) */}
      {filteredPortfolios.length > 0 && (
        <TrainerPortfolioOverviewChart portfolios={filteredPortfolios} />
      )}

      {/* Course-Scoped 4 Designed Models Workspace (Manual Trainer Entry) */}
      {scopedCourse ? (
        <div className="space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 px-1">
            <div>
              <h4 className="text-sm font-black text-[#2B180D]">
                النماذج الأربعة المصممة لمقرر «{scopedCourse.nameAr}» ({scopedCourse.code})
              </h4>
              <p className="text-xs text-[#6B5344]">
                ادخل إلى كل نموذج مصمم أدناه لتعبئة بياناته وحفظه واعتماده وطباعته يدوياً دون تعبئة تلقائية.
              </p>
            </div>
            <span className="text-xs font-bold text-[#8A5832] tabular-nums">
              المكتمل / المعبأ: {ALL_PORTFOLIO_TYPES.filter(t => scopedBasePortfolios.some(p => p.recordType === t)).length} من 4 نماذج
            </span>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            {ALL_PORTFOLIO_TYPES.filter(type => typeFilter === 'all' || typeFilter === type).map(
              (type, idx) => {
                const meta = RECORD_TYPE_META[type];
                const matchingRecords = filteredPortfolios.filter(r => r.recordType === type);
                const primaryRec = matchingRecords[0];
                const bannerUrl = generateEvaluationModelBanner({
                  modelKey: type,
                  title: primaryRec ? primaryRec.title : `${meta.label} — ${scopedCourse.nameAr}`,
                  subtitle: `${scopedCourse.nameAr} (${scopedCourse.code}) · ${formatLevelLabel(scopedCourse.level)}`,
                  indicatorCode: `نموذج ${idx + 1} / 4`,
                  departmentId: scopedCourse.departmentId
                });

                return (
                  <div
                    key={type}
                    className={`bg-white border rounded-3xl overflow-hidden flex flex-col justify-between shadow-xs transition-all ${
                      primaryRec
                        ? 'border-[#C5DEC9] hover:border-[#3A5A40]'
                        : 'border-[#DDD0C0] hover:border-[#8A5832]'
                    }`}
                  >
                    <div className="w-full h-24 sm:h-28 overflow-hidden bg-[#26150B] border-b border-[#EFE6DC]">
                      <img
                        src={bannerUrl}
                        alt={meta.label}
                        className="w-full h-full object-cover"
                      />
                    </div>

                    <div className="p-5 flex-1 flex flex-col justify-between gap-4">
                      <div className="space-y-2.5">
                        <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
                          <span className="font-bold text-[#8A5832]">
                            نموذج ({idx + 1}) · {meta.shortLabel}
                          </span>
                          {primaryRec ? (
                            <span
                              className={`font-black ${
                                primaryRec.status === 'معتمد'
                                  ? 'text-[#3A5A40]'
                                  : primaryRec.status === 'قيد المراجعة'
                                  ? 'text-[#8A5832]'
                                  : 'text-[#5C4535]'
                              }`}
                            >
                              {primaryRec.status} ({matchingRecords.length} سجل)
                            </span>
                          ) : (
                            <span className="font-black text-[#A24838]">
                              بانتظار دخول المدرب وتعبئة البيانات
                            </span>
                          )}
                        </div>

                        <h5 className="font-black text-base text-[#2B180D] leading-snug">
                          {primaryRec ? primaryRec.title : meta.label}
                        </h5>

                        <p className="text-xs text-[#6B5344] leading-relaxed">
                          {meta.blueprintHint}
                        </p>

                        {!primaryRec ? (
                          <div className="p-3 rounded-2xl bg-[#FAF7F2] border border-[#E6DACD] space-y-1.5">
                            <div className="text-[11px] font-bold text-[#4B3425]">
                              الأقسام الجاهزة للتعبئة داخل النموذج:
                            </div>
                            <ul className="space-y-1 text-[11px] text-[#6B5344] list-disc pr-4">
                              {meta.requiredSections.map(sec => (
                                <li key={sec}>{sec}</li>
                              ))}
                            </ul>
                          </div>
                        ) : (
                          <div className="space-y-2">
                            {matchingRecords.map(rec => (
                              <div
                                key={rec.id}
                                className="p-3 rounded-2xl bg-[#FAF7F2] border border-[#E6DACD] space-y-2"
                              >
                                <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-[#6B5344]">
                                  <span>
                                    المدرب: <strong className="text-[#2B180D]">{rec.trainerName}</strong> · آخر تحديث:{' '}
                                    <span className="font-mono">{rec.updatedAt}</span>
                                  </span>
                                  <span className="font-bold text-[#3A5A40]">{rec.status}</span>
                                </div>
                                <div className="flex flex-wrap items-center justify-between gap-2 pt-1 border-t border-[#E6DACD]">
                                  <div className="flex flex-wrap items-center gap-1.5">
                                    <button
                                      type="button"
                                      onClick={() => setSelectedRecord(rec)}
                                      className="px-2.5 py-1.5 rounded-xl bg-[#3E2718] hover:bg-[#2B1B10] text-[#FAF7F2] font-bold text-[11px] inline-flex items-center gap-1 cursor-pointer"
                                    >
                                      <Layers className="w-3.5 h-3.5 text-[#E2B77D]" />
                                      <span>فتح واستعراض</span>
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => openEditModal(rec)}
                                      className="px-2.5 py-1.5 rounded-xl bg-[#FAF0E4] hover:bg-[#F2E0CE] text-[#8A5832] border border-[#E0CEBA] font-bold text-[11px] inline-flex items-center gap-1 cursor-pointer"
                                    >
                                      <Edit3 className="w-3.5 h-3.5" />
                                      <span>تعديل البيانات</span>
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => handleDownloadCardPdf(rec)}
                                      disabled={isExportingPdf}
                                      className="px-2.5 py-1.5 rounded-xl bg-[#EBF3EC] hover:bg-[#DCEBDD] text-[#2C4A32] border border-[#C5DEC9] font-bold text-[11px] inline-flex items-center gap-1 cursor-pointer disabled:opacity-50"
                                    >
                                      <FileDown className="w-3.5 h-3.5 text-[#3A5A40]" />
                                      <span>PDF</span>
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => {
                                        setSelectedRecord(rec);
                                        setTimeout(() => handlePrintModal(), 120);
                                      }}
                                      className="px-2.5 py-1.5 rounded-xl bg-white hover:bg-[#EFE6DC] text-[#3E2718] border border-[#D8C7B5] font-bold text-[11px] inline-flex items-center gap-1 cursor-pointer"
                                    >
                                      <Printer className="w-3.5 h-3.5 text-[#8A5832]" />
                                      <span>طباعة</span>
                                    </button>
                                  </div>

                                  {pendingDeleteId === rec.id ? (
                                    <div className="flex items-center gap-1">
                                      <button
                                        type="button"
                                        onClick={() => {
                                          deleteTrainerPortfolio(rec.id);
                                          setPendingDeleteId(null);
                                          if (selectedRecord?.id === rec.id) setSelectedRecord(null);
                                        }}
                                        className="px-2 py-1 rounded-lg bg-[#A24838] text-white font-bold text-[10px] cursor-pointer"
                                      >
                                        تأكيد
                                      </button>
                                      <button
                                        type="button"
                                        onClick={() => setPendingDeleteId(null)}
                                        className="px-2 py-1 rounded-lg bg-[#EDE3D6] text-[#4B3425] font-bold text-[10px] cursor-pointer"
                                      >
                                        إلغاء
                                      </button>
                                    </div>
                                  ) : (
                                    <button
                                      type="button"
                                      onClick={() => setPendingDeleteId(rec.id)}
                                      className="p-1.5 rounded-lg text-[#A24838] hover:bg-[#FDF0EE] cursor-pointer"
                                      title="حذف السجل"
                                    >
                                      <Trash2 className="w-3.5 h-3.5" />
                                    </button>
                                  )}
                                </div>
                              </div>
                            ))}
                          </div>
                        )}
                      </div>

                      <div className="pt-3 border-t border-[#EFE6DC] flex items-center justify-between gap-2">
                        <button
                          type="button"
                          onClick={() => openCreateModal(type)}
                          className={`flex-1 py-2.5 px-4 rounded-xl font-bold text-xs inline-flex items-center justify-center gap-1.5 cursor-pointer transition-colors ${
                            primaryRec
                              ? 'bg-[#FAF7F2] hover:bg-[#FAF0E4] text-[#3E2718] border border-[#D8C7B5]'
                              : 'bg-[#3E2718] hover:bg-[#2B1B10] text-[#FAF7F2] shadow-xs'
                          }`}
                        >
                          <Plus className="w-4 h-4 text-[#E2B77D]" />
                          <span>
                            {primaryRec
                              ? `إضافة سجل جديد (${meta.shortLabel})`
                              : `الدخول وتعبئة بيانات ${meta.shortLabel}`}
                          </span>
                        </button>
                      </div>
                    </div>
                  </div>
                );
              }
            )}
          </div>
        </div>
      ) : filteredPortfolios.length === 0 ? (
        <div className="py-12 px-6 text-center bg-white border border-[#DDD0C0] rounded-3xl text-xs text-[#7A6354] space-y-3">
          <BookOpen className="w-10 h-10 mx-auto text-[#C4B19F]" />
          <p className="font-bold text-sm text-[#2B180D]">
            لا توجد سجلات مطابقة ضمن ملف المدرب
          </p>
          <div className="flex flex-wrap items-center justify-center gap-2">
            <button
              type="button"
              onClick={() => openCreateModal(typeFilter === 'all' ? 'trainer_card' : typeFilter)}
              className="px-4 py-2 rounded-xl bg-[#3E2718] hover:bg-[#2B1B10] text-[#FAF7F2] font-bold text-xs inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Plus className="w-4 h-4 text-[#E2B77D]" />
              <span>إنشاء نموذج يدوياً</span>
            </button>
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {filteredPortfolios.map(rec => {
            const meta = RECORD_TYPE_META[rec.recordType];
            const deptName =
              rec.departmentId === 'all'
                ? 'عام لجميع الأقسام'
                : departments.find(d => d.id === rec.departmentId)?.name || rec.specialization;
            const totalUnitsHours =
              rec.unitPlans?.reduce((s, u) => s + Number(u.trainingHours || 0), 0) ||
              rec.syllabusDetailedRows?.reduce((s, r) => s + Number(r.hours || 0), 0) ||
              0;
            const bannerUrl = generateEvaluationModelBanner({
              modelKey: rec.recordType,
              title: rec.title,
              subtitle: `${rec.courseName} (${rec.courseCode}) · ${rec.trainerName}`,
              indicatorCode: 'ملف المدرب 5.3',
              departmentId: rec.departmentId
            });

            return (
              <div
                key={rec.id}
                className="bg-white border border-[#DDD0C0] hover:border-[#8A5832] rounded-3xl overflow-hidden flex flex-col justify-between shadow-xs transition-all"
              >
                {/* Distinct Visual Identity Banner */}
                <div className="w-full h-24 sm:h-28 overflow-hidden bg-[#26150B] border-b border-[#EFE6DC]">
                  <img
                    src={bannerUrl}
                    alt={rec.title}
                    className="w-full h-full object-cover"
                  />
                </div>

                <div className="p-5 flex-1 flex flex-col justify-between gap-4">
                  <div className="space-y-2.5">
                    <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-[#6B5344]">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="font-bold text-[#8A5832]">{meta.label}</span>
                        <span>·</span>
                        <span className="font-mono font-bold text-[#3E2718]">{rec.courseCode}</span>
                      </div>
                      <span
                        className={`font-black text-[11px] ${
                          rec.status === 'معتمد'
                            ? 'text-[#3A5A40]'
                            : rec.status === 'قيد المراجعة'
                            ? 'text-[#8A5832]'
                            : 'text-[#7A6354]'
                        }`}
                      >
                        {rec.status}
                      </span>
                    </div>

                    <h4 className="font-black text-base text-[#2B180D] leading-snug">{rec.title}</h4>

                    <div className="flex flex-wrap items-center gap-2 text-[11px] text-[#6B5344]">
                      <span className="font-bold text-[#8A5832]">{rec.trainerName}</span>
                      <span>·</span>
                      <span>{deptName}</span>
                      {rec.levelLabel && (
                        <>
                          <span>·</span>
                          <span>{rec.levelLabel}</span>
                        </>
                      )}
                    </div>

                    {/* Quick Metrics Strip */}
                    <div className="grid grid-cols-3 gap-2 p-2.5 rounded-xl bg-[#FAF7F2] border border-[#EFE6DC] text-center text-[11px] tabular-nums">
                      <div>
                        <div className="text-[#7A6354] text-[10px]">الساعات المعتمدة</div>
                        <div className="font-black text-[#2B180D]">{rec.creditHours} س</div>
                      </div>
                      <div className="border-x border-[#E0D5C7]">
                        <div className="text-[#7A6354] text-[10px]">نظري / عملي</div>
                        <div className="font-black text-[#3A5A40]">
                          {rec.theoreticalHours} / {rec.practicalHours}
                        </div>
                      </div>
                      <div>
                        <div className="text-[#7A6354] text-[10px]">
                          {rec.recordType === 'lecture_prep'
                            ? 'المتدربون بالكشف'
                            : rec.recordType === 'training_strategies'
                            ? 'الأهداف التدريبية'
                            : 'إجمالي الساعات'}
                        </div>
                        <div className="font-black text-[#8A5832]">
                          {rec.recordType === 'lecture_prep'
                            ? `${rec.attendanceSheet?.length || 0} متدرب`
                            : rec.recordType === 'training_strategies'
                            ? `${rec.strategyMatrix?.length || 0} هدفاً`
                            : `${totalUnitsHours || rec.totalContactHours} س`}
                        </div>
                      </div>
                    </div>

                    {rec.gradeDistribution && (
                      <div className="text-[11px] text-[#4B3425] bg-[#FAF0E4]/60 px-3 py-1.5 rounded-xl border border-[#E6DACD] flex flex-wrap items-center justify-between gap-2 tabular-nums">
                        <span className="font-bold text-[#8A5832]">توزيع الدرجات:</span>
                        <span>
                          أعمال الفترة <strong>{rec.gradeDistribution.coursework}</strong> · عملي{' '}
                          <strong>{rec.gradeDistribution.practical}</strong> · نظري{' '}
                          <strong>{rec.gradeDistribution.theoretical}</strong> (المجموع{' '}
                          <strong>{rec.gradeDistribution.total}</strong>)
                        </span>
                      </div>
                    )}
                  </div>

                  {/* Card Actions: Open, Edit, Print, Delete */}
                  <div className="flex flex-wrap items-center justify-between gap-2 pt-3 border-t border-[#EFE6DC]">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => setSelectedRecord(rec)}
                        className="px-3 py-1.5 rounded-xl bg-[#3E2718] hover:bg-[#2B1B10] text-[#FAF7F2] font-bold text-xs inline-flex items-center gap-1.5 cursor-pointer"
                      >
                        <Layers className="w-3.5 h-3.5 text-[#E2B77D]" />
                        <span>فتح وتعديل تفاعلي</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => openEditModal(rec)}
                        className="px-2.5 py-1.5 rounded-xl bg-[#FAF0E4] hover:bg-[#F2E0CE] text-[#8A5832] border border-[#E0CEBA] font-bold text-xs inline-flex items-center gap-1 cursor-pointer"
                      >
                        <Edit3 className="w-3.5 h-3.5" />
                        <span>تعديل وحفظ</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDownloadCardPdf(rec)}
                        disabled={isExportingPdf}
                        className="px-2.5 py-1.5 rounded-xl bg-[#EBF3EC] hover:bg-[#DCEBDD] text-[#2C4A32] border border-[#C5DEC9] font-bold text-xs inline-flex items-center gap-1 cursor-pointer disabled:opacity-50"
                      >
                        <FileDown className="w-3.5 h-3.5 text-[#3A5A40]" />
                        <span>PDF</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setSelectedRecord(rec);
                          setTimeout(() => handlePrintModal(), 120);
                        }}
                        className="px-2.5 py-1.5 rounded-xl bg-[#FAF7F2] hover:bg-[#EFE6DC] text-[#3E2718] border border-[#D8C7B5] font-bold text-xs inline-flex items-center gap-1 cursor-pointer"
                      >
                        <Printer className="w-3.5 h-3.5 text-[#8A5832]" />
                        <span>طباعة</span>
                      </button>
                    </div>

                    {pendingDeleteId === rec.id ? (
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => {
                            deleteTrainerPortfolio(rec.id);
                            setPendingDeleteId(null);
                            if (selectedRecord?.id === rec.id) setSelectedRecord(null);
                          }}
                          className="px-2.5 py-1.5 rounded-lg bg-[#A24838] text-white font-bold text-[11px] cursor-pointer"
                        >
                          تأكيد الحذف
                        </button>
                        <button
                          type="button"
                          onClick={() => setPendingDeleteId(null)}
                          className="px-2.5 py-1.5 rounded-lg bg-[#EDE3D6] text-[#4B3425] font-bold text-[11px] cursor-pointer"
                        >
                          إلغاء
                        </button>
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setPendingDeleteId(rec.id)}
                        className="p-2 rounded-xl text-[#A24838] hover:bg-[#FDF0EE] cursor-pointer"
                        title="حذف السجل"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* ================= INTERACTIVE DETAIL & PRINT MODAL ================= */}
      {selectedRecord && (
        <div className="fixed inset-0 z-50 bg-[#2B180D]/80 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto print:static print:bg-white print:p-0">
          <div className="bg-[#FAF7F2] border border-[#DDD0C0] rounded-3xl max-w-5xl w-full p-6 shadow-2xl space-y-5 my-6 max-h-[92vh] overflow-y-auto text-xs print:shadow-none print:border-0 print:bg-white print:my-0 print:p-2 print:max-h-none">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-[#E6DACD] print:hidden">
              <div className="flex items-center gap-2.5">
                <div className="p-2 rounded-xl bg-[#FAF0E4] text-[#8A5832]">
                  <FileText className="w-5 h-5" />
                </div>
                <div>
                  <h4 className="font-black text-sm text-[#2B180D]">{selectedRecord.title}</h4>
                  <p className="text-[11px] text-[#7A6354]">
                    {selectedRecord.trainerName} · {selectedRecord.courseCode} · آخر تحديث {selectedRecord.updatedAt}
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => openEditModal(selectedRecord)}
                  className="px-3 py-2 rounded-xl bg-[#FAF0E4] border border-[#E0CEBA] text-[#8A5832] font-bold text-xs inline-flex items-center gap-1 cursor-pointer"
                >
                  <Edit3 className="w-3.5 h-3.5" />
                  <span>تحرير البيانات</span>
                </button>
                <button
                  type="button"
                  onClick={handleDownloadActivePdf}
                  disabled={isExportingPdf}
                  className="px-3.5 py-2 rounded-xl bg-[#EBF3EC] hover:bg-[#DCEBDD] border border-[#C5DEC9] text-[#2C4A32] font-bold text-xs inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                >
                  <FileDown className="w-3.5 h-3.5 text-[#3A5A40]" />
                  <span>{isExportingPdf ? 'جارٍ التصدير...' : 'تحميل PDF'}</span>
                </button>
                <button
                  type="button"
                  onClick={handlePrintModal}
                  className="px-3.5 py-2 rounded-xl bg-[#3E2718] text-[#FAF7F2] font-bold text-xs inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <Printer className="w-3.5 h-3.5 text-[#E2B77D]" />
                  <span>طباعة A4</span>
                </button>
                <button
                  type="button"
                  onClick={() => setSelectedRecord(null)}
                  className="p-2 rounded-xl bg-[#EDE3D6] text-[#4B3425] hover:text-[#2B180D] cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            <div
              ref={recordSheetRef}
              className="print-course-report-sheet bg-white border border-[#DDD0C0] rounded-2xl p-5 space-y-5"
            >
              {/* Visual Identity Banner inside Sheet */}
              <div className="w-full h-28 sm:h-32 rounded-2xl overflow-hidden border border-[#E6DACD]">
                <img
                  src={generateEvaluationModelBanner({
                    modelKey: selectedRecord.recordType,
                    title: selectedRecord.title,
                    subtitle: `${selectedRecord.courseName} (${selectedRecord.courseCode}) · ${selectedRecord.trainerName}`,
                    indicatorCode: 'ملف المدرب 5.3',
                    departmentId: selectedRecord.departmentId
                  })}
                  alt={selectedRecord.title}
                  className="w-full h-full object-cover"
                />
              </div>

              {/* Printable Official Header */}
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-3 border-b-2 border-[#3E2718]">
                <div>
                  <div className="text-[11px] font-bold text-[#8A5832]">
                    معهد أجا العالي للتدريب · عمليات التقويم · ملف المدرب الكامل
                  </div>
                  <h3 className="text-base font-black text-[#2B180D] mt-0.5">{selectedRecord.title}</h3>
                </div>
                <div className="text-[11px] text-[#4B3425] sm:text-left">
                  <div>المقرر: <strong>{selectedRecord.courseName} ({selectedRecord.courseCode})</strong></div>
                  <div>المدرب: <strong>{selectedRecord.trainerName}</strong> · الحالة: <strong>{selectedRecord.status}</strong></div>
                </div>
              </div>

              {/* Metadata Grid */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 text-[11px] bg-[#FAF7F2] p-3 rounded-xl border border-[#E6DACD]">
                <div>
                  <span className="text-[#7A6354] block">التخصص / البرنامج</span>
                  <strong className="text-[#2B180D]">{selectedRecord.specialization}</strong>
                </div>
                <div>
                  <span className="text-[#7A6354] block">المستوى / الفصل</span>
                  <strong className="text-[#2B180D]">{selectedRecord.levelLabel}</strong>
                </div>
                <div>
                  <span className="text-[#7A6354] block">الساعات (نظري / عملي / معتمدة)</span>
                  <strong className="text-[#2B180D] tabular-nums">
                    {selectedRecord.theoreticalHours} / {selectedRecord.practicalHours} / {selectedRecord.creditHours}
                  </strong>
                </div>
                <div>
                  <span className="text-[#7A6354] block">المتطلب السابق</span>
                  <strong className="text-[#2B180D]">{selectedRecord.prerequisite || 'لا يوجد'}</strong>
                </div>
              </div>

              {/* Per-Record Recharts Analytics */}
              <TrainerPortfolioRecordChart
                record={selectedRecord}
                disableAnimation={isExportingPdf}
              />

              {/* Description / Objective / Safety */}
              {(selectedRecord.courseDescription || selectedRecord.generalObjective) && (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  {selectedRecord.courseDescription && (
                    <div className="p-3.5 rounded-xl bg-[#FAF7F2] border border-[#E6DACD] space-y-1">
                      <div className="font-black text-[#8A5832]">وصف المقرر التدريبي</div>
                      <p className="text-[#3E2718] leading-relaxed whitespace-pre-line">
                        {selectedRecord.courseDescription}
                      </p>
                    </div>
                  )}
                  {selectedRecord.generalObjective && (
                    <div className="p-3.5 rounded-xl bg-[#FAF7F2] border border-[#E6DACD] space-y-1">
                      <div className="font-black text-[#3A5A40]">الهدف العام للمقرر</div>
                      <p className="text-[#3E2718] leading-relaxed whitespace-pre-line">
                        {selectedRecord.generalObjective}
                      </p>
                    </div>
                  )}
                </div>
              )}

              {(selectedRecord.equipmentAndTools || selectedRecord.safetyInstructions) && (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  {selectedRecord.equipmentAndTools && (
                    <div className="p-3.5 rounded-xl bg-white border border-[#E0D5C7] space-y-1">
                      <div className="font-black text-[#2B180D]">التجهيزات والأدوات والوسائل التدريبية</div>
                      <p className="text-[#4B3425] leading-relaxed whitespace-pre-line">
                        {selectedRecord.equipmentAndTools}
                      </p>
                    </div>
                  )}
                  {selectedRecord.safetyInstructions && (
                    <div className="p-3.5 rounded-xl bg-amber-50/70 border border-amber-200 space-y-1">
                      <div className="font-black text-amber-900 flex items-center gap-1.5">
                        <ShieldAlert className="w-4 h-4" />
                        <span>إرشادات السلامة المهنية</span>
                      </div>
                      <p className="text-amber-950 leading-relaxed whitespace-pre-line">
                        {selectedRecord.safetyInstructions}
                      </p>
                    </div>
                  )}
                </div>
              )}

              {/* Unit Plans Table (Trainer Card) */}
              {selectedRecord.unitPlans && selectedRecord.unitPlans.length > 0 && (
                <div className="space-y-2">
                  <h5 className="font-black text-[#2B180D] flex items-center gap-1.5">
                    <BookOpen className="w-4 h-4 text-[#8A5832]" />
                    <span>توزيع الوحدات التدريبية والأهداف والاستراتيجيات</span>
                  </h5>
                  <div className="overflow-x-auto border border-[#E0D5C7] rounded-xl">
                    <table className="w-full text-right border-collapse">
                      <thead>
                        <tr className="bg-[#FAF7F2] border-b border-[#E0D5C7] text-[11px] font-bold text-[#6D5545]">
                          <th className="py-2 px-3">اسم الوحدة</th>
                          <th className="py-2 px-3">الأهداف التفصيلية</th>
                          <th className="py-2 px-3">الأسبوع</th>
                          <th className="py-2 px-2 text-center">الساعات</th>
                          <th className="py-2 px-3">استراتيجية التدريب</th>
                          <th className="py-2 px-3">طريقة التقويم</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#EFE6DC]">
                        {selectedRecord.unitPlans.map((u, idx) => (
                          <tr key={idx}>
                            <td className="py-2 px-3 font-bold text-[#2B180D]">{u.unitTitle}</td>
                            <td className="py-2 px-3 text-[#4B3425]">{u.detailedObjectives}</td>
                            <td className="py-2 px-3">{u.trainingWeek}</td>
                            <td className="py-2 px-2 text-center font-bold tabular-nums">{u.trainingHours}</td>
                            <td className="py-2 px-3">{u.teachingStrategy}</td>
                            <td className="py-2 px-3">{u.evaluationMethod}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}

              {/* Lecture Prep Section + Interactive 8-Week Attendance Sheet */}
              {(selectedRecord.lectureTopic ||
                (selectedRecord.detailedObjectivesList && selectedRecord.detailedObjectivesList.length > 0) ||
                (selectedRecord.attendanceSheet && selectedRecord.attendanceSheet.length > 0)) && (
                <div className="space-y-4">
                  {(selectedRecord.lectureWeekLabel || selectedRecord.lectureTopic) && (
                    <div className="p-3.5 rounded-xl bg-[#EBF3EC]/60 border border-[#C5DEC9] flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <span className="text-[11px] font-bold text-[#3A5A40]">موضوع المحاضرة ({selectedRecord.lectureWeekLabel}):</span>
                        <div className="font-black text-sm text-[#2B180D]">{selectedRecord.lectureTopic}</div>
                      </div>
                    </div>
                  )}

                  {selectedRecord.detailedObjectivesList && selectedRecord.detailedObjectivesList.length > 0 && (
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                      <div className="p-3.5 rounded-xl bg-[#FAF7F2] border border-[#E6DACD] space-y-1.5">
                        <div className="font-black text-[#2B180D]">الأهداف التفصيلية للمحاضرة</div>
                        <ul className="space-y-1 list-disc pr-4 text-[#4B3425]">
                          {selectedRecord.detailedObjectivesList.map((obj, idx) => (
                            <li key={idx}>{obj}</li>
                          ))}
                        </ul>
                      </div>
                      {selectedRecord.skillsList && selectedRecord.skillsList.length > 0 && (
                        <div className="p-3.5 rounded-xl bg-[#FAF7F2] border border-[#E6DACD] space-y-1.5">
                          <div className="font-black text-[#3A5A40]">المهارات العملية المستهدفة</div>
                          <ul className="space-y-1 list-disc pr-4 text-[#4B3425]">
                            {selectedRecord.skillsList.map((sk, idx) => (
                              <li key={idx}>{sk}</li>
                            ))}
                          </ul>
                        </div>
                      )}
                    </div>
                  )}

                  {selectedRecord.mainTasksAndTools && selectedRecord.mainTasksAndTools.length > 0 && (
                    <div className="overflow-x-auto border border-[#E0D5C7] rounded-xl">
                      <table className="w-full text-right border-collapse">
                        <thead>
                          <tr className="bg-[#FAF7F2] border-b border-[#E0D5C7] text-[11px] font-bold text-[#6D5545]">
                            <th className="py-2 px-3">المهمة / المهارة الرئيسية</th>
                            <th className="py-2 px-3">أداة التقييم</th>
                            <th className="py-2 px-3">الاستراتيجية التدريبية</th>
                            <th className="py-2 px-3">النشاط التطبيقي</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-[#EFE6DC]">
                          {selectedRecord.mainTasksAndTools.map((task, idx) => (
                            <tr key={idx}>
                              <td className="py-2 px-3 font-bold text-[#2B180D]">{task.task}</td>
                              <td className="py-2 px-3">{task.evaluationTool}</td>
                              <td className="py-2 px-3">{task.strategy}</td>
                              <td className="py-2 px-3">{task.activity}</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}

                  {selectedRecord.attendanceSheet && selectedRecord.attendanceSheet.length > 0 && (
                    <div className="space-y-2">
                      <div className="flex items-center justify-between gap-2">
                        <h5 className="font-black text-[#2B180D] flex items-center gap-1.5">
                          <Users className="w-4 h-4 text-[#3A5A40]" />
                          <span>كشف الحضور والتقييم الأسبوعي (8 أسابيع — اضغط على أي أسبوع لتبديل الحضور)</span>
                        </h5>
                      </div>
                      <div className="overflow-x-auto border border-[#E0D5C7] rounded-xl">
                        <table className="w-full text-right border-collapse">
                          <thead>
                            <tr className="bg-[#FAF7F2] border-b border-[#E0D5C7] text-[11px] font-bold text-[#6D5545]">
                              <th className="py-2 px-3">اسم المتدرب</th>
                              {[1, 2, 3, 4, 5, 6, 7, 8].map(w => (
                                <th key={w} className="py-2 px-2 text-center">أ{w}</th>
                              ))}
                              <th className="py-2 px-3 text-center">ملخص التقييم</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-[#EFE6DC]">
                            {selectedRecord.attendanceSheet.map((row, rIdx) => (
                              <tr key={rIdx} className="hover:bg-[#FAF7F2]/60">
                                <td className="py-2 px-3 font-bold text-[#2B180D] whitespace-nowrap">
                                  {row.traineeName}
                                </td>
                                {row.weeks.map((wk, wIdx) => (
                                  <td key={wIdx} className="py-1.5 px-1.5 text-center">
                                    <button
                                      type="button"
                                      onClick={() =>
                                        handleToggleAttendanceCell(selectedRecord, rIdx, wIdx)
                                      }
                                      className={`w-10 py-1 rounded-lg border font-bold text-[10px] tabular-nums cursor-pointer transition-colors ${
                                        wk.attended
                                          ? 'bg-[#EBF3EC] border-[#C5DEC9] text-[#2C4A32]'
                                          : 'bg-[#FDF0EE] border-[#F2C4BE] text-[#A24838]'
                                      }`}
                                      title="اضغط لتبديل الحضور / الغياب وحفظه"
                                    >
                                      {wk.attended ? `✓ ${wk.evalScore}` : 'غائب'}
                                    </button>
                                  </td>
                                ))}
                                <td className="py-2 px-3 text-center font-bold text-[#8A5832] whitespace-nowrap">
                                  {row.totalNote || '—'}
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    </div>
                  )}
                </div>
              )}

              {/* Strategy Matrix (14x6 Interactive Checkmarks) */}
              {selectedRecord.strategyMatrix && selectedRecord.strategyMatrix.length > 0 && (
                <div className="space-y-2">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h5 className="font-black text-[#2B180D] flex items-center gap-1.5">
                      <ClipboardCheck className="w-4 h-4 text-[#2C4F6B]" />
                      <span>مصفوفة ربط الأهداف التدريبية باستراتيجيات التدريب (اضغط لتبديل ✔)</span>
                    </h5>
                  </div>
                  <div className="overflow-x-auto border border-[#E0D5C7] rounded-xl">
                    <table className="w-full text-right border-collapse">
                      <thead>
                        <tr className="bg-[#FAF7F2] border-b border-[#E0D5C7] text-[11px] font-bold text-[#6D5545]">
                          <th className="py-2.5 px-3 min-w-[220px]">الأهداف التدريبية</th>
                          {STRATEGY_COLUMNS_META.map(col => (
                            <th key={col.key} className="py-2.5 px-2 text-center min-w-[95px]">
                              {col.label}
                            </th>
                          ))}
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#EFE6DC]">
                        {selectedRecord.strategyMatrix.map((row, rIdx) => (
                          <tr key={rIdx} className="hover:bg-[#FAF7F2]/60">
                            <td className="py-2 px-3 font-bold text-[#2B180D]">{row.objectiveText}</td>
                            {STRATEGY_COLUMNS_META.map(col => {
                              const checked = Boolean(row[col.key]);
                              return (
                                <td key={col.key} className="py-2 px-2 text-center">
                                  <button
                                    type="button"
                                    onClick={() =>
                                      handleToggleStrategyCell(selectedRecord, rIdx, col.key)
                                    }
                                    className={`w-8 h-8 rounded-lg border inline-flex items-center justify-center cursor-pointer transition-colors ${
                                      checked
                                        ? 'bg-[#3A5A40] border-[#3A5A40] text-white'
                                        : 'bg-white border-[#DDD0C0] text-[#B8A99A] hover:border-[#8A5832]'
                                    }`}
                                    title="اضغط للتبديل والحفظ"
                                  >
                                    {checked ? <Check className="w-4 h-4" /> : '—'}
                                  </button>
                                </td>
                              );
                            })}
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}

              {/* Detailed Syllabus Rows */}
              {selectedRecord.syllabusDetailedRows && selectedRecord.syllabusDetailedRows.length > 0 && (
                <div className="space-y-2">
                  <h5 className="font-black text-[#2B180D] flex items-center gap-1.5">
                    <FileSpreadsheet className="w-4 h-4 text-[#5B3A70]" />
                    <span>المنهج التفصيلي النظري والعملي وأدوات التقويم</span>
                  </h5>
                  <div className="overflow-x-auto border border-[#E0D5C7] rounded-xl">
                    <table className="w-full text-right border-collapse">
                      <thead>
                        <tr className="bg-[#FAF7F2] border-b border-[#E0D5C7] text-[11px] font-bold text-[#6D5545]">
                          <th className="py-2 px-3">الوحدة / الموضوع</th>
                          <th className="py-2 px-2 text-center">الساعات</th>
                          <th className="py-2 px-3">المحتوى التفصيلي</th>
                          <th className="py-2 px-2 text-center">نظري</th>
                          <th className="py-2 px-2 text-center">عملي</th>
                          <th className="py-2 px-3">أداة التقويم</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#EFE6DC]">
                        {selectedRecord.syllabusDetailedRows.map((row, idx) => (
                          <tr key={idx}>
                            <td className="py-2 px-3 font-bold text-[#2B180D]">{row.unit}</td>
                            <td className="py-2 px-2 text-center font-bold tabular-nums">{row.hours}</td>
                            <td className="py-2 px-3 text-[#4B3425]">{row.content}</td>
                            <td className="py-2 px-2 text-center tabular-nums">{row.theoretical}</td>
                            <td className="py-2 px-2 text-center tabular-nums">{row.practical}</td>
                            <td className="py-2 px-3">{row.evaluationTool}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}

              {/* Sign-Off Footer */}
              {selectedRecord.supervisorSignOff && (
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-3 border-t border-[#E6DACD] text-center">
                  <div className="p-3 rounded-xl bg-[#FAF7F2] border border-[#E0D5C7]">
                    <div className="text-[10px] text-[#7A6354]">توقيع مدرب المقرر</div>
                    <div className="font-black text-[#2B180D] mt-1">
                      {selectedRecord.supervisorSignOff.trainerSign}
                    </div>
                  </div>
                  <div className="p-3 rounded-xl bg-[#FAF7F2] border border-[#E0D5C7]">
                    <div className="text-[10px] text-[#7A6354]">اعتماد مشرف الدبلوم</div>
                    <div className="font-black text-[#2B180D] mt-1">
                      {selectedRecord.supervisorSignOff.diplomaSupervisorSign}
                    </div>
                  </div>
                  <div className="p-3 rounded-xl bg-[#FAF7F2] border border-[#E0D5C7]">
                    <div className="text-[10px] text-[#7A6354]">اعتماد مشرف التدريب</div>
                    <div className="font-black text-[#2B180D] mt-1">
                      {selectedRecord.supervisorSignOff.trainingSupervisorSign}
                    </div>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* ================= CREATE / EDIT MODAL ================= */}
      {isEditorOpen && (
        <div className="fixed inset-0 z-50 bg-[#2B180D]/80 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto">
          <div className="bg-[#FAF7F2] border border-[#DDD0C0] rounded-3xl max-w-4xl w-full p-6 shadow-2xl space-y-4 my-6 max-h-[92vh] overflow-y-auto text-xs">
            <div className="flex items-center justify-between pb-3 border-b border-[#E6DACD]">
              <div className="flex items-center gap-2">
                <Award className="w-5 h-5 text-[#8A5832]" />
                <div>
                  <h4 className="font-black text-sm text-[#2B180D]">
                    {editingId ? 'تعديل سجل ملف المدرب الكامل' : 'إضافة سجل جديد لملف المدرب الكامل'}
                  </h4>
                  <p className="text-[11px] text-[#7A6354]">حفظ ومزامنة مباشرة في Firestore</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setIsEditorOpen(false)}
                className="text-[#8A7363] hover:text-[#2B180D] cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="w-full h-24 rounded-2xl overflow-hidden border border-[#E0D5C7]">
              <img
                src={generateEvaluationModelBanner({
                  modelKey: fRecordType,
                  title: fTitle || RECORD_TYPE_META[fRecordType].label,
                  subtitle: `${fCourseName || 'مقرر تدريبي'} (${fCourseCode || '—'}) · ${fTrainerName}`,
                  indicatorCode: 'ملف المدرب 5.3',
                  departmentId: fDeptId
                })}
                alt={RECORD_TYPE_META[fRecordType].label}
                className="w-full h-full object-cover"
              />
            </div>

            {saveNotice && (
              <div className="p-3 rounded-xl bg-[#EBF3EC] border border-[#C5DEC9] text-[#3A5A40] font-bold flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 shrink-0" />
                <span>{saveNotice}</span>
              </div>
            )}

            <form onSubmit={handleSaveRecord} className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 bg-white p-4 rounded-2xl border border-[#E0D5C7]">
                <div>
                  <label className="block font-bold text-[#4B3425] mb-1">نوع النموذج</label>
                  <select
                    value={fRecordType}
                    onChange={e => setFRecordType(e.target.value as TrainerPortfolioRecordType)}
                    className="w-full px-3 py-2 bg-[#FAF7F2] border border-[#D8C7B5] rounded-xl font-bold"
                  >
                    <option value="trainer_card">بطاقة مدرب وتوصيف مقرر</option>
                    <option value="lecture_prep">تحضير محاضرات وكشف حضور 8 أسابيع</option>
                    <option value="training_strategies">مصفوفة استراتيجيات التدريب</option>
                    <option value="course_syllabus">الوصف والمنهج التفصيلي</option>
                  </select>
                </div>

                <div>
                  <label className="block font-bold text-[#4B3425] mb-1">القسم</label>
                  <select
                    value={fDeptId}
                    onChange={e => setFDeptId(e.target.value as DepartmentId | 'all')}
                    className="w-full px-3 py-2 bg-[#FAF7F2] border border-[#D8C7B5] rounded-xl font-bold"
                  >
                    <option value="all">عام</option>
                    {departments.map(d => (
                      <option key={d.id} value={d.id}>
                        {d.name}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block font-bold text-[#4B3425] mb-1">حالة الاعتماد</label>
                  <select
                    value={fStatus}
                    onChange={e => setFStatus(e.target.value as 'معتمد' | 'قيد المراجعة' | 'مسودة')}
                    className="w-full px-3 py-2 bg-[#FAF7F2] border border-[#D8C7B5] rounded-xl font-bold"
                  >
                    <option value="معتمد">معتمد</option>
                    <option value="قيد المراجعة">قيد المراجعة</option>
                    <option value="مسودة">مسودة</option>
                  </select>
                </div>

                <div className="sm:col-span-2">
                  <label className="block font-bold text-[#4B3425] mb-1">عنوان النموذج *</label>
                  <input
                    type="text"
                    required
                    value={fTitle}
                    onChange={e => setFTitle(e.target.value)}
                    placeholder="مثال: بطاقة مدرب — هندسة كهربائية 2"
                    className="w-full px-3 py-2 bg-white border border-[#D8C7B5] rounded-xl"
                  />
                </div>

                <div>
                  <label className="block font-bold text-[#4B3425] mb-1">اسم المدرب *</label>
                  <input
                    type="text"
                    required
                    value={fTrainerName}
                    onChange={e => setFTrainerName(e.target.value)}
                    className="w-full px-3 py-2 bg-white border border-[#D8C7B5] rounded-xl"
                  />
                </div>

                <div>
                  <label className="block font-bold text-[#4B3425] mb-1">اسم المقرر *</label>
                  <input
                    type="text"
                    required
                    value={fCourseName}
                    onChange={e => setFCourseName(e.target.value)}
                    className="w-full px-3 py-2 bg-white border border-[#D8C7B5] rounded-xl"
                  />
                </div>

                <div>
                  <label className="block font-bold text-[#4B3425] mb-1">رمز المقرر *</label>
                  <input
                    type="text"
                    required
                    value={fCourseCode}
                    onChange={e => setFCourseCode(e.target.value)}
                    placeholder="مثال: 112 أجدق"
                    className="w-full px-3 py-2 bg-white border border-[#D8C7B5] rounded-xl font-mono"
                  />
                </div>

                <div>
                  <label className="block font-bold text-[#4B3425] mb-1">التخصص *</label>
                  <input
                    type="text"
                    required
                    value={fSpecialization}
                    onChange={e => setFSpecialization(e.target.value)}
                    className="w-full px-3 py-2 bg-white border border-[#D8C7B5] rounded-xl"
                  />
                </div>

                <div>
                  <label className="block font-bold text-[#4B3425] mb-1">المستوى التدريبي</label>
                  <input
                    type="text"
                    value={fLevelLabel}
                    onChange={e => setFLevelLabel(e.target.value)}
                    className="w-full px-3 py-2 bg-white border border-[#D8C7B5] rounded-xl"
                  />
                </div>

                <div className="grid grid-cols-3 gap-2">
                  <div>
                    <label className="block font-bold text-[#4B3425] mb-1">معتمدة</label>
                    <input
                      type="number"
                      min={0}
                      max={12}
                      value={fCreditHours}
                      onChange={e => setFCreditHours(Number(e.target.value))}
                      className="w-full px-2 py-2 bg-white border border-[#D8C7B5] rounded-xl text-center"
                    />
                  </div>
                  <div>
                    <label className="block font-bold text-[#4B3425] mb-1">نظري</label>
                    <input
                      type="number"
                      min={0}
                      max={20}
                      value={fTheoreticalHours}
                      onChange={e => setFTheoreticalHours(Number(e.target.value))}
                      className="w-full px-2 py-2 bg-white border border-[#D8C7B5] rounded-xl text-center"
                    />
                  </div>
                  <div>
                    <label className="block font-bold text-[#4B3425] mb-1">عملي</label>
                    <input
                      type="number"
                      min={0}
                      max={20}
                      value={fPracticalHours}
                      onChange={e => setFPracticalHours(Number(e.target.value))}
                      className="w-full px-2 py-2 bg-white border border-[#D8C7B5] rounded-xl text-center"
                    />
                  </div>
                </div>

                <div>
                  <label className="block font-bold text-[#4B3425] mb-1">المتطلب السابق</label>
                  <input
                    type="text"
                    value={fPrerequisite}
                    onChange={e => setFPrerequisite(e.target.value)}
                    className="w-full px-3 py-2 bg-white border border-[#D8C7B5] rounded-xl"
                  />
                </div>
              </div>

              {/* Grade Distribution Editor */}
              <div className="bg-white p-4 rounded-2xl border border-[#E0D5C7] space-y-2">
                <div className="font-black text-[#2B180D]">توزيع درجات المقرر (أعمال الفترة / العملي / النظري)</div>
                <div className="grid grid-cols-4 gap-3">
                  <div>
                    <label className="block text-[11px] font-bold text-[#4B3425] mb-1">أعمال الفترة</label>
                    <input
                      type="number"
                      min={0}
                      max={100}
                      value={fGradeDist.coursework}
                      onChange={e =>
                        setFGradeDist(prev => ({ ...prev, coursework: Number(e.target.value) }))
                      }
                      className="w-full px-3 py-1.5 bg-[#FAF7F2] border border-[#D8C7B5] rounded-xl text-center font-bold"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-bold text-[#4B3425] mb-1">الاختبار العملي</label>
                    <input
                      type="number"
                      min={0}
                      max={100}
                      value={fGradeDist.practical}
                      onChange={e =>
                        setFGradeDist(prev => ({ ...prev, practical: Number(e.target.value) }))
                      }
                      className="w-full px-3 py-1.5 bg-[#FAF7F2] border border-[#D8C7B5] rounded-xl text-center font-bold"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-bold text-[#4B3425] mb-1">الاختبار النظري</label>
                    <input
                      type="number"
                      min={0}
                      max={100}
                      value={fGradeDist.theoretical}
                      onChange={e =>
                        setFGradeDist(prev => ({ ...prev, theoretical: Number(e.target.value) }))
                      }
                      className="w-full px-3 py-1.5 bg-[#FAF7F2] border border-[#D8C7B5] rounded-xl text-center font-bold"
                    />
                  </div>
                  <div className="flex flex-col justify-end">
                    <div className="px-3 py-1.5 rounded-xl bg-[#EBF3EC] border border-[#C5DEC9] text-center font-black text-[#3A5A40] tabular-nums">
                      المجموع: {fGradeDist.coursework + fGradeDist.practical + fGradeDist.theoretical}
                    </div>
                  </div>
                </div>
              </div>

              {/* Description & Safety */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3 bg-white p-4 rounded-2xl border border-[#E0D5C7]">
                <div>
                  <label className="block font-bold text-[#4B3425] mb-1">وصف المقرر</label>
                  <textarea
                    rows={3}
                    value={fCourseDesc}
                    onChange={e => setFCourseDesc(e.target.value)}
                    className="w-full px-3 py-2 bg-[#FAF7F2] border border-[#D8C7B5] rounded-xl"
                  />
                </div>
                <div>
                  <label className="block font-bold text-[#4B3425] mb-1">الهدف العام للمقرر</label>
                  <textarea
                    rows={3}
                    value={fGeneralObjective}
                    onChange={e => setFGeneralObjective(e.target.value)}
                    className="w-full px-3 py-2 bg-[#FAF7F2] border border-[#D8C7B5] rounded-xl"
                  />
                </div>
                <div>
                  <label className="block font-bold text-[#4B3425] mb-1">التجهيزات والأدوات المعملية</label>
                  <textarea
                    rows={2}
                    value={fEquipment}
                    onChange={e => setFEquipment(e.target.value)}
                    className="w-full px-3 py-2 bg-[#FAF7F2] border border-[#D8C7B5] rounded-xl"
                  />
                </div>
                <div>
                  <label className="block font-bold text-[#4B3425] mb-1">تعليمات السلامة المهنية</label>
                  <textarea
                    rows={2}
                    value={fSafety}
                    onChange={e => setFSafety(e.target.value)}
                    className="w-full px-3 py-2 bg-[#FAF7F2] border border-[#D8C7B5] rounded-xl"
                  />
                </div>
              </div>

              {/* Type-Specific Editors for All 4 Models */}
              {fRecordType === 'trainer_card' && (
                <div className="bg-white p-4 rounded-2xl border border-[#E0D5C7] space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <div className="font-black text-[#8A5832]">
                      جدول خطة الوحدات التدريبية والأهداف (بطاقة المدرب)
                    </div>
                    <button
                      type="button"
                      onClick={() => setFUnitPlans(prev => [...prev, createBlankUnitRow()])}
                      className="px-2.5 py-1 rounded-lg bg-[#FAF0E4] border border-[#E0CEBA] text-[#8A5832] font-bold text-[11px] cursor-pointer"
                    >
                      + إضافة وحدة تدريبية
                    </button>
                  </div>

                  {fUnitPlans.length === 0 ? (
                    <div className="p-4 rounded-xl bg-[#FAF7F2] border border-dashed border-[#DDD0C0] text-center text-[#7A6354]">
                      اضغط «+ إضافة وحدة تدريبية» لتعبئة خطة الوحدات والأهداف يدوياً.
                    </div>
                  ) : (
                    <div className="space-y-2.5 max-h-72 overflow-y-auto">
                      {fUnitPlans.map((u, idx) => (
                        <div
                          key={idx}
                          className="p-3 rounded-xl bg-[#FAF7F2] border border-[#E6DACD] space-y-2"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="font-black text-[#8A5832] text-[11px]">
                              وحدة تدريبية #{idx + 1}
                            </span>
                            <button
                              type="button"
                              onClick={() =>
                                setFUnitPlans(prev => prev.filter((_, i) => i !== idx))
                              }
                              className="text-[#A24838] hover:bg-[#FDF0EE] p-1 rounded cursor-pointer"
                              title="حذف الوحدة"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                            <input
                              type="text"
                              value={u.unitTitle}
                              onChange={e =>
                                setFUnitPlans(prev =>
                                  prev.map((row, i) =>
                                    i === idx ? { ...row, unitTitle: e.target.value } : row
                                  )
                                )
                              }
                              placeholder="اسم الوحدة التدريبية..."
                              className="sm:col-span-2 px-2.5 py-1.5 bg-white border border-[#D8C7B5] rounded-lg font-bold"
                            />
                            <div className="grid grid-cols-2 gap-1.5">
                              <input
                                type="text"
                                value={u.trainingWeek}
                                onChange={e =>
                                  setFUnitPlans(prev =>
                                    prev.map((row, i) =>
                                      i === idx ? { ...row, trainingWeek: e.target.value } : row
                                    )
                                  )
                                }
                                placeholder="الأسبوع"
                                className="px-2 py-1.5 bg-white border border-[#D8C7B5] rounded-lg"
                              />
                              <input
                                type="number"
                                min={0}
                                max={60}
                                value={u.trainingHours}
                                onChange={e =>
                                  setFUnitPlans(prev =>
                                    prev.map((row, i) =>
                                      i === idx
                                        ? { ...row, trainingHours: Number(e.target.value) }
                                        : row
                                    )
                                  )
                                }
                                placeholder="ساعات"
                                className="px-2 py-1.5 bg-white border border-[#D8C7B5] rounded-lg text-center"
                              />
                            </div>
                          </div>
                          <textarea
                            rows={2}
                            value={u.detailedObjectives}
                            onChange={e =>
                              setFUnitPlans(prev =>
                                prev.map((row, i) =>
                                  i === idx ? { ...row, detailedObjectives: e.target.value } : row
                                )
                              )
                            }
                            placeholder="الأهداف التفصيلية للوحدة..."
                            className="w-full px-2.5 py-1.5 bg-white border border-[#D8C7B5] rounded-lg"
                          />
                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                            <input
                              type="text"
                              value={u.teachingStrategy}
                              onChange={e =>
                                setFUnitPlans(prev =>
                                  prev.map((row, i) =>
                                    i === idx ? { ...row, teachingStrategy: e.target.value } : row
                                  )
                                )
                              }
                              placeholder="استراتيجية التدريب (مثال: محاضرة + تطبيق عملي)"
                              className="px-2.5 py-1.5 bg-white border border-[#D8C7B5] rounded-lg"
                            />
                            <input
                              type="text"
                              value={u.evaluationMethod}
                              onChange={e =>
                                setFUnitPlans(prev =>
                                  prev.map((row, i) =>
                                    i === idx ? { ...row, evaluationMethod: e.target.value } : row
                                  )
                                )
                              }
                              placeholder="أداة / طريقة التقويم"
                              className="px-2.5 py-1.5 bg-white border border-[#D8C7B5] rounded-lg"
                            />
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}

              {fRecordType === 'lecture_prep' && (
                <div className="bg-white p-4 rounded-2xl border border-[#E0D5C7] space-y-3">
                  <div className="font-black text-[#3A5A40]">بيانات تحضير المحاضرة وكشف الحضور</div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block font-bold text-[#4B3425] mb-1">الأسبوع التدريبي</label>
                      <input
                        type="text"
                        value={fLectureWeek}
                        onChange={e => setFLectureWeek(e.target.value)}
                        placeholder="مثال: الأسبوع الأول والثاني"
                        className="w-full px-3 py-2 bg-[#FAF7F2] border border-[#D8C7B5] rounded-xl"
                      />
                    </div>
                    <div>
                      <label className="block font-bold text-[#4B3425] mb-1">موضوع المحاضرة</label>
                      <input
                        type="text"
                        value={fLectureTopic}
                        onChange={e => setFLectureTopic(e.target.value)}
                        placeholder="اكتب موضوع وعنوان المحاضرة..."
                        className="w-full px-3 py-2 bg-[#FAF7F2] border border-[#D8C7B5] rounded-xl"
                      />
                    </div>
                    <div>
                      <label className="block font-bold text-[#4B3425] mb-1">الأهداف التفصيلية (سطر لكل هدف)</label>
                      <textarea
                        rows={3}
                        value={fObjectivesText}
                        onChange={e => setFObjectivesText(e.target.value)}
                        placeholder="اكتب كل هدف تفصيلي في سطر مستقل..."
                        className="w-full px-3 py-2 bg-[#FAF7F2] border border-[#D8C7B5] rounded-xl"
                      />
                    </div>
                    <div>
                      <label className="block font-bold text-[#4B3425] mb-1">المهارات التطبيقية (سطر لكل مهارة)</label>
                      <textarea
                        rows={3}
                        value={fSkillsText}
                        onChange={e => setFSkillsText(e.target.value)}
                        placeholder="اكتب كل مهارة تطبيقية في سطر مستقل..."
                        className="w-full px-3 py-2 bg-[#FAF7F2] border border-[#D8C7B5] rounded-xl"
                      />
                    </div>
                  </div>

                  {/* Interactive 8-Week Attendance Builder inside Editor */}
                  <div className="pt-2 border-t border-[#EFE6DC] space-y-2">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="font-bold text-[#2B180D]">
                        كشف الحضور والتقييم الأسبوعي (8 أسابيع)
                      </span>
                      <div className="flex items-center gap-1.5">
                        {scopedCourse && (
                          <button
                            type="button"
                            onClick={() => setFAttendance(buildBlankAttendanceRows(scopedCourse))}
                            className="px-2.5 py-1 rounded-lg bg-[#FAF7F2] border border-[#D8C7B5] text-[#4B3425] font-bold text-[11px] cursor-pointer"
                          >
                            استيراد أسماء متدربي المقرر
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() =>
                            setFAttendance(prev => [...prev, createBlankAttendanceRow('')])
                          }
                          className="px-2.5 py-1 rounded-lg bg-[#EBF3EC] border border-[#C5DEC9] text-[#2C4A32] font-bold text-[11px] cursor-pointer"
                        >
                          + إضافة متدرب
                        </button>
                      </div>
                    </div>

                    <div className="overflow-x-auto border border-[#E6DACD] rounded-xl max-h-60 overflow-y-auto">
                      <table className="w-full text-right border-collapse text-[11px]">
                        <thead>
                          <tr className="bg-[#FAF7F2] border-b border-[#E6DACD] font-bold text-[#6D5545]">
                            <th className="py-1.5 px-2 min-w-[140px]">اسم المتدرب</th>
                            {[1, 2, 3, 4, 5, 6, 7, 8].map(w => (
                              <th key={w} className="py-1.5 px-1 text-center">أ{w}</th>
                            ))}
                            <th className="py-1.5 px-2">ملاحظة التقييم</th>
                            <th className="py-1.5 px-1 text-center">حذف</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-[#EFE6DC]">
                          {fAttendance.map((row, rIdx) => (
                            <tr key={rIdx}>
                              <td className="py-1.5 px-2">
                                <input
                                  type="text"
                                  value={row.traineeName}
                                  onChange={e =>
                                    setFAttendance(prev =>
                                      prev.map((r, i) =>
                                        i === rIdx ? { ...r, traineeName: e.target.value } : r
                                      )
                                    )
                                  }
                                  placeholder="اسم المتدرب..."
                                  className="w-full px-2 py-1 bg-white border border-[#D8C7B5] rounded"
                                />
                              </td>
                              {row.weeks.map((wk, wIdx) => (
                                <td key={wIdx} className="py-1 px-0.5 text-center">
                                  <button
                                    type="button"
                                    onClick={() =>
                                      setFAttendance(prev =>
                                        prev.map((r, i) => {
                                          if (i !== rIdx) return r;
                                          const nextWks = r.weeks.map((wItem, wi) =>
                                            wi === wIdx
                                              ? {
                                                  attended: !wItem.attended,
                                                  evalScore: !wItem.attended ? wItem.evalScore || '5' : ''
                                                }
                                              : wItem
                                          );
                                          const cnt = nextWks.filter(x => x.attended).length;
                                          return { ...r, weeks: nextWks, totalNote: `حضور ${cnt}/8` };
                                        })
                                      )
                                    }
                                    className={`w-7 h-7 rounded border font-bold cursor-pointer ${
                                      wk.attended
                                        ? 'bg-[#EBF3EC] border-[#C5DEC9] text-[#2C4A32]'
                                        : 'bg-white border-[#DDD0C0] text-[#9C8A7C]'
                                    }`}
                                    title="تبديل الحضور"
                                  >
                                    {wk.attended ? '✓' : '—'}
                                  </button>
                                </td>
                              ))}
                              <td className="py-1.5 px-2">
                                <input
                                  type="text"
                                  value={row.totalNote || ''}
                                  onChange={e =>
                                    setFAttendance(prev =>
                                      prev.map((r, i) =>
                                        i === rIdx ? { ...r, totalNote: e.target.value } : r
                                      )
                                    )
                                  }
                                  placeholder="ملاحظة..."
                                  className="w-24 px-2 py-1 bg-white border border-[#D8C7B5] rounded"
                                />
                              </td>
                              <td className="py-1.5 px-1 text-center">
                                <button
                                  type="button"
                                  onClick={() =>
                                    setFAttendance(prev => prev.filter((_, i) => i !== rIdx))
                                  }
                                  className="text-[#A24838] hover:bg-[#FDF0EE] p-1 rounded cursor-pointer"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </div>
                </div>
              )}

              {fRecordType === 'training_strategies' && (
                <div className="bg-white p-4 rounded-2xl border border-[#E0D5C7] space-y-3">
                  <div className="flex items-center justify-between">
                    <div className="font-black text-[#2C4F6B]">صفوف أهداف استراتيجيات التدريب</div>
                    <button
                      type="button"
                      onClick={() =>
                        setFStrategyMatrix(prev => [...prev, createBlankStrategyRow()])
                      }
                      className="px-2.5 py-1 rounded-lg bg-[#E8F1F5] text-[#2C4F6B] font-bold text-[11px] cursor-pointer"
                    >
                      + إضافة هدف تدريبي
                    </button>
                  </div>
                  <div className="space-y-2 max-h-60 overflow-y-auto">
                    {fStrategyMatrix.map((row, idx) => (
                      <div key={idx} className="p-2.5 rounded-xl bg-[#FAF7F2] border border-[#E6DACD] space-y-2">
                        <div className="flex items-center gap-2">
                          <input
                            type="text"
                            value={row.objectiveText}
                            onChange={e =>
                              setFStrategyMatrix(prev =>
                                prev.map((r, i) =>
                                  i === idx ? { ...r, objectiveText: e.target.value } : r
                                )
                              )
                            }
                            placeholder={`اكتب الهدف التدريبي رقم ${idx + 1}...`}
                            className="flex-1 px-2.5 py-1.5 bg-white border border-[#D8C7B5] rounded-lg font-bold"
                          />
                          <button
                            type="button"
                            onClick={() =>
                              setFStrategyMatrix(prev => prev.filter((_, i) => i !== idx))
                            }
                            className="text-[#A24838] hover:bg-[#FDF0EE] p-1.5 rounded cursor-pointer"
                            title="حذف الهدف"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                        <div className="flex flex-wrap gap-2">
                          {STRATEGY_COLUMNS_META.map(col => (
                            <label key={col.key} className="inline-flex items-center gap-1 cursor-pointer text-[11px]">
                              <input
                                type="checkbox"
                                checked={Boolean(row[col.key])}
                                onChange={e =>
                                  setFStrategyMatrix(prev =>
                                    prev.map((r, i) =>
                                      i === idx ? { ...r, [col.key]: e.target.checked } : r
                                    )
                                  )
                                }
                              />
                              <span>{col.label}</span>
                            </label>
                          ))}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {fRecordType === 'course_syllabus' && (
                <div className="bg-white p-4 rounded-2xl border border-[#E0D5C7] space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <div className="font-black text-[#5B3A70]">
                      جدول المنهج التفصيلي النظري والعملي وأدوات التقويم
                    </div>
                    <button
                      type="button"
                      onClick={() =>
                        setFSyllabusRows(prev => [...prev, createBlankSyllabusRow()])
                      }
                      className="px-2.5 py-1 rounded-lg bg-[#F3EDF7] border border-[#DFCEF0] text-[#5B3A70] font-bold text-[11px] cursor-pointer"
                    >
                      + إضافة وحدة منهجية
                    </button>
                  </div>

                  {fSyllabusRows.length === 0 ? (
                    <div className="p-4 rounded-xl bg-[#FAF7F2] border border-dashed border-[#DDD0C0] text-center text-[#7A6354]">
                      اضغط «+ إضافة وحدة منهجية» لتعبئة تفاصيل المنهج النظري والعملي يدوياً.
                    </div>
                  ) : (
                    <div className="space-y-2.5 max-h-72 overflow-y-auto">
                      {fSyllabusRows.map((row, idx) => (
                        <div
                          key={idx}
                          className="p-3 rounded-xl bg-[#FAF7F2] border border-[#E6DACD] space-y-2"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="font-black text-[#5B3A70] text-[11px]">
                              بند منهجي #{idx + 1}
                            </span>
                            <button
                              type="button"
                              onClick={() =>
                                setFSyllabusRows(prev => prev.filter((_, i) => i !== idx))
                              }
                              className="text-[#A24838] hover:bg-[#FDF0EE] p-1 rounded cursor-pointer"
                              title="حذف البند"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                          <div className="grid grid-cols-1 sm:grid-cols-4 gap-2">
                            <input
                              type="text"
                              value={row.unit}
                              onChange={e =>
                                setFSyllabusRows(prev =>
                                  prev.map((r, i) =>
                                    i === idx ? { ...r, unit: e.target.value } : r
                                  )
                                )
                              }
                              placeholder="اسم الوحدة / الموضوع..."
                              className="sm:col-span-2 px-2.5 py-1.5 bg-white border border-[#D8C7B5] rounded-lg font-bold"
                            />
                            <input
                              type="number"
                              min={0}
                              max={100}
                              value={row.theoretical}
                              onChange={e =>
                                setFSyllabusRows(prev =>
                                  prev.map((r, i) => {
                                    if (i !== idx) return r;
                                    const th = Number(e.target.value);
                                    return { ...r, theoretical: th, hours: th + Number(r.practical || 0) };
                                  })
                                )
                              }
                              placeholder="ساعات نظري"
                              className="px-2 py-1.5 bg-white border border-[#D8C7B5] rounded-lg text-center"
                            />
                            <input
                              type="number"
                              min={0}
                              max={100}
                              value={row.practical}
                              onChange={e =>
                                setFSyllabusRows(prev =>
                                  prev.map((r, i) => {
                                    if (i !== idx) return r;
                                    const pr = Number(e.target.value);
                                    return { ...r, practical: pr, hours: Number(r.theoretical || 0) + pr };
                                  })
                                )
                              }
                              placeholder="ساعات عملي"
                              className="px-2 py-1.5 bg-white border border-[#D8C7B5] rounded-lg text-center"
                            />
                          </div>
                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                            <input
                              type="text"
                              value={row.content}
                              onChange={e =>
                                setFSyllabusRows(prev =>
                                  prev.map((r, i) =>
                                    i === idx ? { ...r, content: e.target.value } : r
                                  )
                                )
                              }
                              placeholder="المحتوى التفصيلي للوحدة..."
                              className="px-2.5 py-1.5 bg-white border border-[#D8C7B5] rounded-lg"
                            />
                            <input
                              type="text"
                              value={row.evaluationTool}
                              onChange={e =>
                                setFSyllabusRows(prev =>
                                  prev.map((r, i) =>
                                    i === idx ? { ...r, evaluationTool: e.target.value } : r
                                  )
                                )
                              }
                              placeholder="أداة التقويم المعتمدة..."
                              className="px-2.5 py-1.5 bg-white border border-[#D8C7B5] rounded-lg"
                            />
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}

              {/* Sign-Offs */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 bg-white p-4 rounded-2xl border border-[#E0D5C7]">
                <div>
                  <label className="block font-bold text-[#4B3425] mb-1">اسم المدرب الموقع</label>
                  <input
                    type="text"
                    value={fTrainerSign}
                    onChange={e => setFTrainerSign(e.target.value)}
                    className="w-full px-3 py-2 bg-[#FAF7F2] border border-[#D8C7B5] rounded-xl"
                  />
                </div>
                <div>
                  <label className="block font-bold text-[#4B3425] mb-1">مشرف الدبلوم</label>
                  <input
                    type="text"
                    value={fDiplomaSupSign}
                    onChange={e => setFDiplomaSupSign(e.target.value)}
                    className="w-full px-3 py-2 bg-[#FAF7F2] border border-[#D8C7B5] rounded-xl"
                  />
                </div>
                <div>
                  <label className="block font-bold text-[#4B3425] mb-1">مشرف التدريب</label>
                  <input
                    type="text"
                    value={fTrainingSupSign}
                    onChange={e => setFTrainingSupSign(e.target.value)}
                    className="w-full px-3 py-2 bg-[#FAF7F2] border border-[#D8C7B5] rounded-xl"
                  />
                </div>
              </div>

              <div className="flex items-center gap-2 pt-1">
                <button
                  type="submit"
                  className="flex-1 py-2.5 rounded-xl bg-[#3E2718] hover:bg-[#2B1B10] text-[#FAF7F2] font-bold text-xs inline-flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <Save className="w-4 h-4 text-[#E2B77D]" />
                  <span>{editingId ? 'حفظ التعديلات في ملف المدرب' : 'إضافة وحفظ في ملف المدرب'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => setIsEditorOpen(false)}
                  className="px-4 py-2.5 rounded-xl bg-[#EDE3D6] text-[#4B3425] font-bold text-xs cursor-pointer"
                >
                  إلغاء
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Offscreen Visible Staging Sheet for One-Click Card PDF Download */}
      {offscreenPdfRecord && (
        <div
          ref={offscreenPdfRef}
          dir="rtl"
          className="fixed -left-[99999px] top-0 w-[960px] bg-white p-6 space-y-4 pointer-events-none text-xs text-[#2B180D]"
        >
          <div className="w-full h-28 rounded-2xl overflow-hidden border border-[#E6DACD]">
            <img
              src={generateEvaluationModelBanner({
                modelKey: offscreenPdfRecord.recordType,
                title: offscreenPdfRecord.title,
                subtitle: `${offscreenPdfRecord.courseName} (${offscreenPdfRecord.courseCode}) · ${offscreenPdfRecord.trainerName}`,
                indicatorCode: 'ملف المدرب 5.3',
                departmentId: offscreenPdfRecord.departmentId
              })}
              alt={offscreenPdfRecord.title}
              className="w-full h-full object-cover"
            />
          </div>

          <div className="flex items-center justify-between gap-2 pb-3 border-b-2 border-[#3E2718]">
            <div>
              <div className="text-[11px] font-bold text-[#8A5832]">
                معهد أجا العالي للتدريب · عمليات التقويم · ملف المدرب الكامل
              </div>
              <h3 className="text-base font-black text-[#2B180D] mt-0.5">{offscreenPdfRecord.title}</h3>
            </div>
            <div className="text-[11px] text-[#4B3425] text-left">
              <div>المقرر: <strong>{offscreenPdfRecord.courseName} ({offscreenPdfRecord.courseCode})</strong></div>
              <div>المدرب: <strong>{offscreenPdfRecord.trainerName}</strong> · الحالة: <strong>{offscreenPdfRecord.status}</strong></div>
            </div>
          </div>

          <TrainerPortfolioRecordChart record={offscreenPdfRecord} disableAnimation />

          {offscreenPdfRecord.unitPlans && offscreenPdfRecord.unitPlans.length > 0 && (
            <table className="w-full text-right border-collapse border border-[#E0D5C7] text-[11px]">
              <thead>
                <tr className="bg-[#FAF7F2] border-b border-[#E0D5C7] font-bold text-[#6D5545]">
                  <th className="py-2 px-3">اسم الوحدة</th>
                  <th className="py-2 px-3">الأسبوع</th>
                  <th className="py-2 px-2 text-center">الساعات</th>
                  <th className="py-2 px-3">استراتيجية التدريب</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EFE6DC]">
                {offscreenPdfRecord.unitPlans.map((u, idx) => (
                  <tr key={idx}>
                    <td className="py-1.5 px-3 font-bold">{u.unitTitle}</td>
                    <td className="py-1.5 px-3">{u.trainingWeek}</td>
                    <td className="py-1.5 px-2 text-center font-bold tabular-nums">{u.trainingHours}</td>
                    <td className="py-1.5 px-3">{u.teachingStrategy}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}

          {offscreenPdfRecord.supervisorSignOff && (
            <div className="grid grid-cols-3 gap-4 pt-3 border-t border-[#E6DACD] text-center text-[11px]">
              <div>
                <div className="font-bold">توقيع المدرب</div>
                <div className="font-black mt-1">{offscreenPdfRecord.supervisorSignOff.trainerSign}</div>
              </div>
              <div>
                <div className="font-bold">مشرف الدبلوم</div>
                <div className="font-black mt-1">{offscreenPdfRecord.supervisorSignOff.diplomaSupervisorSign}</div>
              </div>
              <div>
                <div className="font-bold">مشرف التدريب</div>
                <div className="font-black mt-1">{offscreenPdfRecord.supervisorSignOff.trainingSupervisorSign}</div>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
