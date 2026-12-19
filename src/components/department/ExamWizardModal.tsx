import React, { useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  Award,
  Calendar,
  Check,
  CheckCircle2,
  CheckSquare,
  ClipboardPaste,
  Clock,
  Cpu,
  Download,
  Edit2,
  Eye,
  FileSpreadsheet,
  FileText,
  HelpCircle,
  Image as ImageIcon,
  ImagePlus,
  Link2,
  ListChecks,
  Loader2,
  Palette,
  Plus,
  RefreshCw,
  Repeat,
  Sigma,
  Sparkles,
  Trash2,
  Upload,
  UserCheck,
  X,
  ZoomIn
} from 'lucide-react';
import * as XLSX from 'xlsx';
import { useApp } from '../../context/AppContext';
import { Course, DepartmentId, Exam, Question, QuestionImage } from '../../types';
import { generateExamIdentityBanner } from '../../utils/bannerGenerator';
import {
  getQuestionImages,
  isSafeImageUrl,
  processQuestionImageFile,
  syncQuestionImageFields
} from '../../utils/imageUpload';
import {
  formatExamLevelsFull,
  normalizeTargetLevels,
  toLocalDateTimeInputValue
} from '../../utils/examAccess';
import {
  ALL_LEVELS,
  formatFullLevelLabel,
  formatLevelLabel,
  formatShortLevelLabel,
  getDefaultLevelForDepartment
} from '../../utils/levels';
import { containsMathDelimiters } from '../../utils/mathRenderer';
import {
  canBuildExams,
  canManageDepartment,
  filterCoursesForUser
} from '../../utils/permissions';
import { scaleExamQuestionsToTotal } from '../../utils/submissionGrading';
import { MathText } from '../common/MathText';
import { MathEquationModal } from './MathEquationModal';

interface ExamWizardModalProps {
  departmentId: DepartmentId;
  isOpen: boolean;
  onClose: () => void;
  editingExam?: Exam | null;
  initialCourse?: Course | null;
  initialStep?: 1 | 2 | 3;
  onExamCreated?: (exam: Exam) => void;
  onExamSaved?: (exam: Exam) => void;
}

export const ExamWizardModal: React.FC<ExamWizardModalProps> = ({
  departmentId,
  isOpen,
  onClose,
  editingExam = null,
  initialCourse = null,
  initialStep = 1,
  onExamCreated,
  onExamSaved
}) => {
  const { courses, users, submissions, addExam, updateExam, departments, currentUser } = useApp();
  const existingExamSubmissionsCount = editingExam
    ? submissions.filter(s => s.examId === editingExam.id).length
    : 0;

  const canManageExcel = canManageDepartment(currentUser, departmentId);
  const dept = departments.find(d => d.id === departmentId);
  const deptCourses = filterCoursesForUser(
    currentUser,
    courses.filter(c => c.departmentId === departmentId)
  );

  const isEditMode = Boolean(editingExam);
  const [currentStep, setCurrentStep] = useState<1 | 2 | 3>(initialStep);
  const [wizardError, setWizardError] = useState<string>('');

  // Step 1: Department, Course, Level, Title, Duration, Banner
  const [courseInputMode, setCourseInputMode] = useState<'approved' | 'custom'>('approved');
  const [selectedCourseName, setSelectedCourseName] = useState<string>(deptCourses[0]?.nameAr || '');
  const [customCourseName, setCustomCourseName] = useState<string>('');
  const [customCourseCode, setCustomCourseCode] = useState<string>('');
  const [selectedLevels, setSelectedLevels] = useState<number[]>([
    getDefaultLevelForDepartment(departmentId)
  ]);
  const selectedLevel = selectedLevels[0] ?? getDefaultLevelForDepartment(departmentId);
  const targetedTraineesCount = users.filter(
    u =>
      u.role === 'trainee' &&
      u.departmentId === departmentId &&
      selectedLevels.includes(u.levelNumber ?? (departmentId === 'bridging' ? 9 : 1))
  ).length;
  const [examTitle, setExamTitle] = useState('');
  const [durationMinutes, setDurationMinutes] = useState(45);
  const [instructions, setInstructions] = useState(
    'يرجى قراءة الأسئلة بعناية ومراعاة الكود الهندسي والمعايير الفنية المعتمدة.'
  );
  const [startDate, setStartDate] = useState(() => toLocalDateTimeInputValue(new Date()));
  const [allowMultipleAttempts, setAllowMultipleAttempts] = useState(true);
  const [maxAttempts, setMaxAttempts] = useState<number>(0);

  // Exam Identity Banner
  const [examBannerUrl, setExamBannerUrl] = useState<string>(dept?.bannerUrl || '');
  const [bannerPreviewCaption, setBannerPreviewCaption] = useState('البنر المعتمد للاختبار');

  // Preset identity banners
  const identityBannerPresets = [
    {
      title: 'بنر التخصص المعتمد للقسم',
      url: dept?.bannerUrl || '',
      caption: `هوية قسم ${dept?.name || ''}`
    },
    {
      title: 'الهندسة الإنشائية والتصميم',
      url: 'https://images.unsplash.com/photo-1541888946425-d0fbb186156f?w=1000&auto=format&fit=crop&q=80',
      caption: 'مخططات إنشائية وهياكل خرسانية'
    },
    {
      title: 'المساحة والمسح الجيوديسي',
      url: 'https://images.unsplash.com/photo-1581092160607-ee22621dd758?w=1000&auto=format&fit=crop&q=80',
      caption: 'رصد مساحي وتوتال ستيشن وخرائط'
    },
    {
      title: 'هندسة البرمجيات والأنظمة',
      url: 'https://images.unsplash.com/photo-1555066931-4365d14bab8c?w=1000&auto=format&fit=crop&q=80',
      caption: 'مختبر تطوير برمجيات وحوسبة سحابية'
    },
    {
      title: 'التجهيزات الطبية والسريرية',
      url: 'https://images.unsplash.com/photo-1516549655169-df83a0774514?w=1000&auto=format&fit=crop&q=80',
      caption: 'أجهزة طبية حيوية ومعايرة إلكترونية'
    }
  ];

  // Step 2: Questions pool
  const [questions, setQuestions] = useState<Question[]>([
    {
      id: `q-init-1`,
      text: 'ما هي الطريقة القياسية المتبعة للتحقق من كفاءة الأداء الفني وفق المواصفات المعتمدة؟',
      type: 'mcq',
      options: [
        'إجراء الفحوصات المعملية والميدانية المعتمدة طبقاً للأدلة الإرشادية',
        'الاعتماد على الفحص البصري التقريبي فقط دون أجهزة',
        'تجاهل معايير المعايرة الدورية',
        'تخطي اختبارات الجودة والسلامة'
      ],
      correctAnswer: 0,
      score: 5,
      explanation: 'الفحوصات المعملية والميدانية هي الأساس المعتمد لمطابقة المعايير الهندسية.'
    }
  ]);

  // Excel bulk upload & staged review state
  const [excelImportSuccess, setExcelImportSuccess] = useState('');
  const [isExcelUploading, setIsExcelUploading] = useState(false);
  const [pendingExcelImport, setPendingExcelImport] = useState<{
    fileName: string;
    questions: Question[];
    warnings: string[];
  } | null>(null);
  const [excelImportMode, setExcelImportMode] = useState<'append' | 'replace'>('append');
  const [examPublishStatus, setExamPublishStatus] = useState<'published' | 'draft'>('published');
  const questionsReviewRef = useRef<HTMLDivElement>(null);

  // Current Question Builder / Editor state (inside Step 2)
  const [editingQuestionId, setEditingQuestionId] = useState<string | null>(null);
  const [hasSelectedQuestionType, setHasSelectedQuestionType] = useState<boolean>(false);
  const [qText, setQText] = useState('');
  const [qType, setQType] = useState<'mcq' | 'true_false' | 'essay'>('mcq');
  const [qOptions, setQOptions] = useState<string[]>([
    'الخيار الأول',
    'الخيار الثاني',
    'الخيار الثالث',
    'الخيار الرابع'
  ]);
  const [qOptionImages, setQOptionImages] = useState<string[]>(['', '', '', '']);
  const [uploadingOptionIdx, setUploadingOptionIdx] = useState<number | null>(null);
  const [draggingOptionIdx, setDraggingOptionIdx] = useState<number | null>(null);
  const [optionUrlInputIdx, setOptionUrlInputIdx] = useState<number | null>(null);
  const [optionUrlInputVal, setOptionUrlInputVal] = useState<string>('');
  const [qCorrectAnswer, setQCorrectAnswer] = useState<number>(0);
  const [qEssayGradingMode, setQEssayGradingMode] = useState<'auto' | 'manual'>('manual');
  const [qEssayModelAnswer, setQEssayModelAnswer] = useState<string>('');
  const [qModelAnswerImage, setQModelAnswerImage] = useState<string>('');
  const [isUploadingModelImg, setIsUploadingModelImg] = useState<boolean>(false);
  const [qScore, setQScore] = useState<number>(5);
  const [qImages, setQImages] = useState<QuestionImage[]>([]);
  const [qExternalImageInput, setQExternalImageInput] = useState<string>('');
  const [qExplanation, setQExplanation] = useState<string>('');

  // Math Equation Builder modal state & field refs for cursor-aware insertion
  const [mathTarget, setMathTarget] = useState<
    | null
    | { kind: 'question' }
    | { kind: 'explanation' }
    | { kind: 'essay_model' }
    | { kind: 'option'; idx: number }
  >(null);
  const questionTextareaRef = useRef<HTMLTextAreaElement>(null);
  const explanationInputRef = useRef<HTMLInputElement>(null);
  const essayModelTextareaRef = useRef<HTMLTextAreaElement>(null);
  const optionInputRefs = useRef<Record<number, HTMLInputElement | null>>({});

  // Image upload & preview helpers
  const [isDraggingImage, setIsDraggingImage] = useState(false);
  const [isProcessingImage, setIsProcessingImage] = useState(false);
  const [imageUploadFeedback, setImageUploadFeedback] = useState<string>('');
  const [imageUploadError, setImageUploadError] = useState<string>('');
  const [uploadingQuestionCardId, setUploadingQuestionCardId] = useState<string | null>(null);
  const [lightboxImage, setLightboxImage] = useState<QuestionImage | null>(null);

  const questionFormRef = useRef<HTMLDivElement>(null);

  // Step 3: Total score calculation and passing grade
  const totalScoreCalculated = questions.reduce((sum, q) => sum + (q.score || 0), 0);
  const [passingScore, setPassingScore] = useState<number>(Math.round(totalScoreCalculated * 0.6));

  // Sync modal state when opened for Create vs Edit
  useEffect(() => {
    if (!isOpen) return;

    setWizardError('');
    setImageUploadError('');
    setImageUploadFeedback('');
    setExcelImportSuccess('');
    setPendingExcelImport(null);
    setExcelImportMode('append');
    setEditingQuestionId(null);
    resetQuestionDraft();

    if (editingExam) {
      setCurrentStep(initialStep);
      setExamTitle(editingExam.title);
      setSelectedLevels(
        normalizeTargetLevels(editingExam.levelNumber, editingExam.targetLevelNumbers)
      );
      setDurationMinutes(editingExam.durationMinutes || 45);
      setInstructions(editingExam.instructions || '');
      setStartDate(
        editingExam.startDate
          ? editingExam.startDate.slice(0, 16)
          : toLocalDateTimeInputValue(new Date())
      );
      setExamBannerUrl(editingExam.bannerUrl || dept?.bannerUrl || '');
      setBannerPreviewCaption('البنر الحالي للاختبار');
      setExamPublishStatus(editingExam.status === 'draft' ? 'draft' : 'published');
      setAllowMultipleAttempts(editingExam.allowMultipleAttempts !== false);
      setMaxAttempts(editingExam.maxAttempts ?? 0);

      const foundCourse = deptCourses.find(c => c.nameAr === editingExam.courseName);
      if (foundCourse) {
        setCourseInputMode('approved');
        setSelectedCourseName(foundCourse.nameAr);
      } else {
        setCourseInputMode('custom');
        setCustomCourseName(editingExam.courseName || '');
        setCustomCourseCode(editingExam.courseCode || '');
      }

      setQuestions(
        editingExam.questions.map(q => ({
          ...q,
          ...syncQuestionImageFields(getQuestionImages(q))
        }))
      );
      setPassingScore(editingExam.passingScore || Math.round(editingExam.totalScore * 0.6));
    } else {
      setExamPublishStatus('published');
      setAllowMultipleAttempts(true);
      setMaxAttempts(0);
      setCurrentStep(initialStep);
      setExamTitle(initialCourse ? `اختبار مقرر ${initialCourse.nameAr}` : '');
      setCourseInputMode('approved');
      setSelectedCourseName(initialCourse?.nameAr || deptCourses[0]?.nameAr || '');
      setCustomCourseName('');
      setCustomCourseCode('');
      setSelectedLevels(
        initialCourse
          ? normalizeTargetLevels(initialCourse.level, initialCourse.activeLevels)
          : [getDefaultLevelForDepartment(departmentId)]
      );
      setDurationMinutes(45);
      setInstructions('يرجى قراءة الأسئلة بعناية ومراعاة الكود الهندسي والمعايير الفنية المعتمدة.');
      setStartDate(toLocalDateTimeInputValue(new Date()));
      setExamBannerUrl(initialCourse?.bannerUrl || dept?.bannerUrl || '');
      setBannerPreviewCaption(
        initialCourse ? `بنر مقرر ${initialCourse.nameAr}` : 'البنر المعتمد للاختبار'
      );
      setQuestions([
        {
          id: `q-init-1`,
          text: 'ما هي الطريقة القياسية المتبعة للتحقق من كفاءة الأداء الفني وفق المواصفات المعتمدة؟',
          type: 'mcq',
          options: [
            'إجراء الفحوصات المعملية والميدانية المعتمدة طبقاً للأدلة الإرشادية',
            'الاعتماد على الفحص البصري التقريبي فقط دون أجهزة',
            'تجاهل معايير المعايرة الدورية',
            'تخطي اختبارات الجودة والسلامة'
          ],
          correctAnswer: 0,
          score: 5,
          explanation: 'الفحوصات المعملية والميدانية هي الأساس المعتمد لمطابقة المعايير الهندسية.'
        }
      ]);
      setPassingScore(3);
    }
  }, [isOpen, editingExam?.id, initialCourse?.code]);

  // Effective course metadata
  const effectiveCourseName =
    courseInputMode === 'custom'
      ? customCourseName.trim() || 'مقرر تدريبي حر'
      : selectedCourseName;

  const matchedCourse =
    courses.find(c => c.departmentId === departmentId && c.nameAr === effectiveCourseName) ||
    courses.find(c => c.nameAr === effectiveCourseName);
  const effectiveCourseCode =
    courseInputMode === 'custom'
      ? customCourseCode.trim() || `FREE-${selectedLevel}01`
      : matchedCourse?.code || `CRS-${selectedLevel}`;

  if (!isOpen) return null;

  function resetQuestionDraft() {
    setEditingQuestionId(null);
    setHasSelectedQuestionType(false);
    setQText('');
    setQType('mcq');
    setQOptions(['الخيار الأول', 'الخيار الثاني', 'الخيار الثالث', 'الخيار الرابع']);
    setQOptionImages(['', '', '', '']);
    setUploadingOptionIdx(null);
    setOptionUrlInputIdx(null);
    setOptionUrlInputVal('');
    setQCorrectAnswer(0);
    setQEssayGradingMode('manual');
    setQEssayModelAnswer('');
    setQModelAnswerImage('');
    setIsUploadingModelImg(false);
    setQScore(5);
    setQImages([]);
    setQExternalImageInput('');
    setQExplanation('');
    setImageUploadError('');
    setImageUploadFeedback('');
  }

  const handleSelectQuestionType = (selectedType: 'mcq' | 'true_false' | 'essay') => {
    setQType(selectedType);
    setHasSelectedQuestionType(true);
    setWizardError('');
    if (selectedType === 'mcq') {
      if (qOptions.length === 2 && qOptions[0] === 'صواب' && qOptions[1] === 'خطأ') {
        setQOptions(['الخيار الأول', 'الخيار الثاني', 'الخيار الثالث', 'الخيار الرابع']);
        setQOptionImages(['', '', '', '']);
        setQCorrectAnswer(0);
      }
    } else if (selectedType === 'true_false') {
      setQOptions(['صواب', 'خطأ']);
      setQOptionImages(prev => [prev[0] || '', prev[1] || '']);
      setQCorrectAnswer(prev => (prev === 1 ? 1 : 0));
      setOptionUrlInputIdx(null);
    } else {
      setOptionUrlInputIdx(null);
    }
    requestAnimationFrame(() => {
      questionTextareaRef.current?.focus();
    });
  };

  // Handle uploading banner from device with compression
  const handleDeviceBannerUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const processed = await processQuestionImageFile(file, {
        maxWidth: 1400,
        maxHeight: 700,
        quality: 0.84
      });
      setExamBannerUrl(processed.dataUrl);
      setBannerPreviewCaption(file.name.replace(/\.[^/.]+$/, ''));
      setWizardError('');
    } catch (err) {
      setWizardError(err instanceof Error ? err.message : 'تعذر معالجة صورة البنر.');
    } finally {
      e.target.value = '';
    }
  };

  // Download Excel Template for questions (Trainers & Admins)
  // Note: Images are strictly added manually inside the platform/environment after importing.
  const handleDownloadExcelTemplate = () => {
    if (!canManageExcel) return;
    const templateRows = [
      {
        رقم_السؤال: 1,
        نص_السؤال: 'ما هي الطريقة القياسية المتبعة للتحقق من مطابقة المواد الهندسية للمواصفات المعتمدة؟',
        نوع_السؤال: 'mcq',
        الخيار_1: 'إجراء الفحوصات المعملية والميدانية المعتمدة',
        الخيار_2: 'الاعتماد على الفحص البصري التقديري فقط',
        الخيار_3: 'تجاهل معايرة الأجهزة الدورية',
        الخيار_4: 'تخطي متطلبات السلامة والجودة',
        رقم_الإجابة_الصحيحة: 1,
        طريقة_التصحيح_للمقالي: '',
        الإجابة_النموذجية: '',
        درجة_السؤال: 5,
        الشرح_والتوضيح: 'الفحوصات المعملية والميدانية القياسية هي المرجع الفني المعتمد.'
      },
      {
        رقم_السؤال: 2,
        نص_السؤال: 'أوجد قيمة $x$ في المعادلة التالية: $\\frac{2x + 4}{3} = 6$',
        نوع_السؤال: 'mcq',
        الخيار_1: '$x = 7$',
        الخيار_2: '$x = 5$',
        الخيار_3: '$x = 9$',
        الخيار_4: '$x = 11$',
        رقم_الإجابة_الصحيحة: 1,
        طريقة_التصحيح_للمقالي: '',
        الإجابة_النموذجية: '',
        درجة_السؤال: 5,
        الشرح_والتوضيح: 'بضرب الطرفين في $3$ نحصل على $2x + 4 = 18$ ومنها $x = 7$.'
      },
      {
        رقم_السؤال: 3,
        نص_السؤال: 'تُعد معايرة الأجهزة قبل بدء القياسات الميدانية شرطاً أساسياً لضمان دقة النتائج.',
        نوع_السؤال: 'true_false',
        الخيار_1: 'صواب',
        الخيار_2: 'خطأ',
        الخيار_3: '',
        الخيار_4: '',
        رقم_الإجابة_الصحيحة: 1,
        طريقة_التصحيح_للمقالي: '',
        الإجابة_النموذجية: '',
        درجة_السؤال: 5,
        الشرح_والتوضيح: 'المعايرة المسبقة تمنع الأخطاء المنهجية أثناء القياس.'
      },
      {
        رقم_السؤال: 4,
        نص_السؤال: 'اشرح بإيجاز خطوات ضبط السلامة الهندسية قبل تشغيل المعدات المخبرية مع ذكر معادلة التحقق إن وجدت.',
        نوع_السؤال: 'essay',
        الخيار_1: '',
        الخيار_2: '',
        الخيار_3: '',
        الخيار_4: '',
        رقم_الإجابة_الصحيحة: '',
        طريقة_التصحيح_للمقالي: 'يدوي',
        الإجابة_النموذجية: 'التأكد من مصدر التغذية الكهربائية، فحص التوصيلات الأرضية، معايرة حساسات القياس، وارتداء أدوات السلامة الشخصية.',
        درجة_السؤال: 10,
        الشرح_والتوضيح: 'يصححه المدرب يدوياً ويُمنح المتدرب الدرجة الكاملة عند استيفاء 4 نقاط أساسية.'
      },
      {
        رقم_السؤال: 5,
        نص_السؤال: 'اذكر المقصود بمعايرة أجهزة القياس الطبية والهندسية وأهميتها في ضمان دقة النتائج.',
        نوع_السؤال: 'essay',
        الخيار_1: '',
        الخيار_2: '',
        الخيار_3: '',
        الخيار_4: '',
        رقم_الإجابة_الصحيحة: '',
        طريقة_التصحيح_للمقالي: 'تلقائي',
        الإجابة_النموذجية: 'مقارنة قراءات الجهاز بمرجع قياسي معتمد لضبط الانحراف وضمان دقة القياسات وسلامة التشغيل.',
        درجة_السؤال: 10,
        الشرح_والتوضيح: 'يتم تصحيحه تلقائياً بمقارنة إجابة المتدرب مع الإجابة النموذجية.'
      }
    ];

    const guideRows = [
      {
        العمود: 'نوع_السؤال',
        القيم_المتاحة: 'mcq (اختيار من متعدد) | true_false (صواب وخطأ) | essay (سؤال مقالي)',
        ملاحظة: 'إلزامي لكل صف'
      },
      {
        العمود: 'طريقة_التصحيح_للمقالي',
        القيم_المتاحة: 'يدوي | تلقائي',
        ملاحظة: 'مخصص للأسئلة المقالية (essay) فقط لتحديد هل يصححه المدرب يدوياً أم يصححه النظام تلقائياً'
      },
      {
        العمود: 'الإجابة_النموذجية',
        القيم_المتاحة: 'نص الإجابة النموذجية',
        ملاحظة: 'إلزامي في حال اختيار التصحيح (تلقائي) للأسئلة المقالية'
      },
      {
        العمود: 'إضافة الصور للأسئلة والإجابات',
        القيم_المتاحة: 'تتم يدوياً داخل البرنامج والبيئة',
        ملاحظة: 'بعد رفع الملف واختيار إضافة، ارفع صور السؤال أو خيارات الإجابة يدوياً من داخل بيئة الاختبار'
      }
    ];

    const ws = XLSX.utils.json_to_sheet(templateRows);
    const guideWs = XLSX.utils.json_to_sheet(guideRows);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, 'قالب_الأسئلة');
    XLSX.utils.book_append_sheet(wb, guideWs, 'تعليمات_التعبئة');
    XLSX.writeFile(wb, `قالب_أسئلة_اختبار_${effectiveCourseName || 'معهد_أجا'}.xlsx`);
  };

  // Upload and parse Excel File (.xlsx, .xls, .csv) into staging preview before "إضافة"
  // Note: Images are NOT imported from Excel; trainers upload/attach images manually inside the app.
  const handleExcelFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (!canManageExcel) {
      setWizardError('هذه الميزة متاحة للمدربين والإدارة فقط.');
      e.target.value = '';
      return;
    }

    setWizardError('');
    setExcelImportSuccess('');
    setIsExcelUploading(true);
    const reader = new FileReader();

    reader.onload = evt => {
      try {
        const data = new Uint8Array(evt.target?.result as ArrayBuffer);
        const workbook = XLSX.read(data, { type: 'array' });
        const firstSheetName = workbook.SheetNames[0];
        const worksheet = workbook.Sheets[firstSheetName];
        const rawRows: Record<string, unknown>[] = XLSX.utils.sheet_to_json(worksheet);

        // Filter out completely blank rows
        const jsonRows = rawRows.filter(row =>
          Object.values(row).some(v => v !== undefined && v !== null && String(v).trim() !== '')
        );

        if (!jsonRows || jsonRows.length === 0) {
          setWizardError('ملف الإكسيل فارغ أو لا يحتوي على صفوف بيانات صالحة.');
          setIsExcelUploading(false);
          return;
        }

        const warnings: string[] = [];
        const importedQuestions: Question[] = jsonRows.map((row, idx) => {
          const typeRaw = String(row['نوع_السؤال'] || row['نوع السؤال'] || 'mcq').toLowerCase();
          const parsedType: 'mcq' | 'true_false' | 'essay' =
            typeRaw.includes('essay') || typeRaw.includes('مقالي') || typeRaw.includes('كتابي')
              ? 'essay'
              : typeRaw.includes('true') || typeRaw.includes('صواب') || typeRaw.includes('صح')
              ? 'true_false'
              : 'mcq';

          const opt1 = String(row['الخيار_1'] || row['الخيار 1'] || 'الخيار الأول');
          const opt2 = String(row['الخيار_2'] || row['الخيار 2'] || 'الخيار الثاني');
          const opt3 = row['الخيار_3'] || row['الخيار 3'];
          const opt4 = row['الخيار_4'] || row['الخيار 4'];
          const rawOptions =
            parsedType === 'essay'
              ? undefined
              : parsedType === 'true_false'
              ? ['صواب', 'خطأ']
              : [opt1, opt2, opt3 ? String(opt3) : '', opt4 ? String(opt4) : ''].filter(Boolean);

          const correctRaw =
            row['رقم_الإجابة_الصحيحة'] ||
            row['رقم الإجابة الصحيحة'] ||
            row['الإجابة_الصحيحة'] ||
            1;
          const modelAnswerRaw = String(
            row['الإجابة_النموذجية'] ||
              row['الإجابة النموذجية'] ||
              (parsedType === 'essay' ? row['الإجابة_الصحيحة'] || '' : '')
          ).trim();

          let finalCorrect: string | number = 0;
          if (parsedType === 'essay') {
            finalCorrect = modelAnswerRaw;
          } else {
            let correctIdx = 0;
            const maxOptLen = rawOptions ? rawOptions.length : 2;
            if (typeof correctRaw === 'number') {
              correctIdx = Math.max(0, Math.min(maxOptLen - 1, correctRaw - 1));
            } else if (typeof correctRaw === 'string') {
              const trimmed = correctRaw.trim();
              const numVal = Number(trimmed);
              if (!Number.isNaN(numVal) && numVal >= 1 && numVal <= maxOptLen) {
                correctIdx = numVal - 1;
              } else if (trimmed.includes('2') || trimmed.includes('خطأ') || trimmed.includes('ب')) {
                correctIdx = 1;
              } else if (trimmed.includes('3') || trimmed.includes('ج')) {
                correctIdx = Math.min(maxOptLen - 1, 2);
              } else if (trimmed.includes('4') || trimmed.includes('د')) {
                correctIdx = Math.min(maxOptLen - 1, 3);
              }
            }
            finalCorrect = correctIdx;
          }

          const scoreVal = Number(row['درجة_السؤال'] || row['درجة السؤال'] || row['الدرجة']) || 5;
          const explanation = String(row['الشرح_والتوضيح'] || row['الشرح'] || '').trim();

          const essayGradingRaw = String(
            row['طريقة_التصحيح_للمقالي'] ||
              row['طريقة التصحيح للمقالي'] ||
              row['وضع_التصحيح_للمقالي'] ||
              row['وضع التصحيح للمقالي'] ||
              row['طريقة_التصحيح'] ||
              row['وضع_التصحيح'] ||
              ''
          ).toLowerCase();
          const parsedEssayMode: 'auto' | 'manual' | undefined =
            parsedType === 'essay'
              ? essayGradingRaw.includes('auto') ||
                essayGradingRaw.includes('ذاتي') ||
                essayGradingRaw.includes('تلقائي') ||
                essayGradingRaw.includes('تلقائى') ||
                essayGradingRaw.includes('آلي')
                ? 'auto'
                : 'manual'
              : undefined;

          if (parsedType === 'essay' && parsedEssayMode === 'auto' && !modelAnswerRaw) {
            warnings.push(
              `السؤال المقالي رقم ${idx + 1} محدد كـ (تصحيح تلقائي) دون إجابة نموذجية؛ يمكنك كتابتها عند المراجعة أو تغييره إلى يدوي.`
            );
          }

          const questionTextRaw = String(row['نص_السؤال'] || row['نص السؤال'] || '').trim();
          if (!questionTextRaw) {
            warnings.push(`الصف رقم ${idx + 1} لا يحتوي على نص سؤال واضح، وتم وضع عنوان مؤقت للمراجعة.`);
          }

          return {
            id: `q-excel-${Date.now()}-${idx}`,
            text: questionTextRaw || `السؤال المستورد رقم ${idx + 1}`,
            type: parsedType,
            options: rawOptions,
            correctAnswer: finalCorrect,
            ...(parsedEssayMode ? { essayGradingMode: parsedEssayMode } : {}),
            score: scoreVal,
            ...syncQuestionImageFields([]),
            explanation: explanation || undefined,
            courseCode: effectiveCourseCode,
            courseName: effectiveCourseName
          };
        });

        setPendingExcelImport({
          fileName: file.name,
          questions: importedQuestions,
          warnings
        });
      } catch (err) {
        console.error(err);
        setWizardError(
          'حدث خطأ أثناء قراءة ملف الإكسيل، يرجى التأكد من مطابقة ملفك للأعمدة المحددة في القالب.'
        );
      } finally {
        setIsExcelUploading(false);
        e.target.value = '';
      }
    };

    reader.readAsArrayBuffer(file);
  };

  const handleUpdateStagedEssayMode = (questionId: string, mode: 'auto' | 'manual') => {
    setPendingExcelImport(prev => {
      if (!prev) return null;
      return {
        ...prev,
        questions: prev.questions.map(q =>
          q.id === questionId && q.type === 'essay'
            ? { ...q, essayGradingMode: mode }
            : q
        )
      };
    });
  };

  const handleToggleExistingEssayMode = (questionId: string, mode: 'auto' | 'manual') => {
    setQuestions(prev =>
      prev.map(q =>
        q.id === questionId && q.type === 'essay'
          ? { ...q, essayGradingMode: mode }
          : q
      )
    );
    if (editingQuestionId === questionId) {
      setQEssayGradingMode(mode);
    }
  };

  const handleConfirmExcelImport = () => {
    if (!pendingExcelImport) return;
    const count = pendingExcelImport.questions.length;
    if (excelImportMode === 'replace') {
      setQuestions(pendingExcelImport.questions);
    } else {
      setQuestions(prev => [...prev, ...pendingExcelImport.questions]);
    }
    setPendingExcelImport(null);
    setExcelImportSuccess(
      `تم إدخال ${count} سؤالاً وإجاباتها بنجاح! يمكنك الآن إضافة الصور يدوياً لأي سؤال أو خيار من أزرار «رفع صورة يدوياً» ومراجعة طريقة تصحيح الأسئلة المقالية قبل النشر.`
    );
    requestAnimationFrame(() => {
      questionsReviewRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    });
  };

  // Process one or multiple image files for the current draft question
  const processAndAttachDraftImages = async (files: FileList | File[]) => {
    const fileList = Array.from(files);
    if (fileList.length === 0) return;

    setIsProcessingImage(true);
    setImageUploadError('');
    setImageUploadFeedback('');

    try {
      const addedImages: QuestionImage[] = [];
      let totalOrigKB = 0;
      let totalCompKB = 0;

      for (const file of fileList) {
        const res = await processQuestionImageFile(file);
        totalOrigKB += res.originalSizeKB;
        totalCompKB += res.compressedSizeKB;
        addedImages.push({
          id: `qimg-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
          url: res.dataUrl,
          caption: file.name.replace(/\.[^/.]+$/, ''),
          sizeKB: res.compressedSizeKB
        });
      }

      setQImages(prev => [...prev, ...addedImages]);
      setImageUploadFeedback(
        addedImages.length === 1
          ? `تم رفع وضغط الصورة (${totalOrigKB} KB ← ${totalCompKB} KB) بنجاح`
          : `تم رفع وضغط ${addedImages.length} صور (${totalCompKB} KB إجمالاً) بنجاح`
      );
    } catch (err) {
      setImageUploadError(err instanceof Error ? err.message : 'تعذر رفع الصورة المختارة.');
    } finally {
      setIsProcessingImage(false);
    }
  };

  const handleDeviceImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files.length > 0) {
      await processAndAttachDraftImages(e.target.files);
      e.target.value = '';
    }
  };

  const handleDropQuestionImage = async (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDraggingImage(false);

    if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
      await processAndAttachDraftImages(e.dataTransfer.files);
    }
  };

  const handlePasteQuestionImage = async (e: React.ClipboardEvent<HTMLDivElement>) => {
    const items = e.clipboardData?.items;
    if (!items) return;

    const imageFiles: File[] = [];
    for (let i = 0; i < items.length; i++) {
      const item = items[i];
      if (item.type.startsWith('image/')) {
        const file = item.getAsFile();
        if (file) imageFiles.push(file);
      }
    }

    if (imageFiles.length > 0) {
      e.preventDefault();
      await processAndAttachDraftImages(imageFiles);
    }
  };

  const handleAddExternalImageUrl = () => {
    const url = qExternalImageInput.trim();
    if (!url) return;

    if (!isSafeImageUrl(url)) {
      setImageUploadError(
        'الرابط المدخل غير صالح. يرجى إدخال رابط صورة يبدأ بـ https:// أو http://.'
      );
      return;
    }

    setImageUploadError('');
    setQImages(prev => [
      ...prev,
      {
        id: `qimg-url-${Date.now()}`,
        url,
        caption: ''
      }
    ]);
    setQExternalImageInput('');
    setImageUploadFeedback('تم إرفاق رابط الصورة بنجاح.');
  };

  const handleUpdateDraftImageCaption = (imgId: string, caption: string) => {
    setQImages(prev => prev.map(img => (img.id === imgId ? { ...img, caption } : img)));
  };

  const handleRemoveDraftImage = (imgId: string) => {
    setQImages(prev => prev.filter(img => img.id !== imgId));
  };

  // Quick-attach images directly to an existing question in the list!
  const handleAttachImagesToExistingQuestion = async (
    questionId: string,
    files: FileList | null
  ) => {
    if (!files || files.length === 0) return;

    setUploadingQuestionCardId(questionId);
    setWizardError('');

    try {
      const newImages: QuestionImage[] = [];
      for (const file of Array.from(files)) {
        const res = await processQuestionImageFile(file);
        newImages.push({
          id: `qimg-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
          url: res.dataUrl,
          caption: file.name.replace(/\.[^/.]+$/, ''),
          sizeKB: res.compressedSizeKB
        });
      }

      setQuestions(prev =>
        prev.map(q => {
          if (q.id !== questionId) return q;
          const merged = [...getQuestionImages(q), ...newImages];
          return {
            ...q,
            ...syncQuestionImageFields(merged)
          };
        })
      );

      // Also sync if this question is currently loaded in the editor
      if (editingQuestionId === questionId) {
        setQImages(prev => [...prev, ...newImages]);
      }
    } catch (err) {
      setWizardError(err instanceof Error ? err.message : 'تعذر رفع الصورة للسؤال.');
    } finally {
      setUploadingQuestionCardId(null);
    }
  };

  const handleRemoveImageFromExistingQuestion = (questionId: string, imageId: string) => {
    setQuestions(prev =>
      prev.map(q => {
        if (q.id !== questionId) return q;
        const remaining = getQuestionImages(q).filter(img => img.id !== imageId);
        return {
          ...q,
          ...syncQuestionImageFields(remaining)
        };
      })
    );
    if (editingQuestionId === questionId) {
      setQImages(prev => prev.filter(img => img.id !== imageId));
    }
  };

  // Option configuration & per-option image handlers
  const handleAddMcqOption = () => {
    if (qOptions.length >= 6) return;
    setQOptions(prev => [...prev, `الخيار ${prev.length + 1}`]);
    setQOptionImages(prev => [...prev, '']);
  };

  const handleRemoveMcqOption = (idx: number) => {
    if (qOptions.length <= 2) return;
    setQOptions(prev => prev.filter((_, i) => i !== idx));
    setQOptionImages(prev => prev.filter((_, i) => i !== idx));
    if (qCorrectAnswer === idx) {
      setQCorrectAnswer(0);
    } else if (qCorrectAnswer > idx) {
      setQCorrectAnswer(prev => Math.max(0, prev - 1));
    }
    if (optionUrlInputIdx === idx) {
      setOptionUrlInputIdx(null);
      setOptionUrlInputVal('');
    }
  };

  const handleMoveMcqOption = (idx: number, direction: -1 | 1) => {
    const targetIdx = idx + direction;
    if (targetIdx < 0 || targetIdx >= qOptions.length) return;

    const nextOpts = [...qOptions];
    [nextOpts[idx], nextOpts[targetIdx]] = [nextOpts[targetIdx], nextOpts[idx]];
    setQOptions(nextOpts);

    const nextImgs = [...qOptionImages];
    while (nextImgs.length < nextOpts.length) nextImgs.push('');
    [nextImgs[idx], nextImgs[targetIdx]] = [nextImgs[targetIdx], nextImgs[idx]];
    setQOptionImages(nextImgs);

    if (qCorrectAnswer === idx) {
      setQCorrectAnswer(targetIdx);
    } else if (qCorrectAnswer === targetIdx) {
      setQCorrectAnswer(idx);
    }
  };

  const handleUploadOptionImageFile = async (optIdx: number, file: File | undefined) => {
    if (!file) return;

    setUploadingOptionIdx(optIdx);
    setWizardError('');
    try {
      const processed = await processQuestionImageFile(file, {
        maxWidth: 720,
        maxHeight: 540,
        quality: 0.78
      });
      setQOptionImages(prev => {
        const next = [...prev];
        while (next.length <= optIdx) next.push('');
        next[optIdx] = processed.dataUrl;
        return next;
      });
    } catch (err) {
      setWizardError(err instanceof Error ? err.message : 'تعذر رفع صورة الإجابة.');
    } finally {
      setUploadingOptionIdx(null);
    }
  };

  const handleUploadOptionImage = async (optIdx: number, files: FileList | null) => {
    await handleUploadOptionImageFile(optIdx, files?.[0]);
  };

  const handleDropOptionImage = async (
    optIdx: number,
    e: React.DragEvent<HTMLDivElement>
  ) => {
    e.preventDefault();
    e.stopPropagation();
    setDraggingOptionIdx(null);
    const file = e.dataTransfer.files?.[0];
    if (file) {
      await handleUploadOptionImageFile(optIdx, file);
    }
  };

  const handlePasteOptionImage = async (
    optIdx: number,
    e: React.ClipboardEvent<HTMLDivElement>
  ) => {
    const items = e.clipboardData?.items;
    if (!items) return;
    for (let i = 0; i < items.length; i++) {
      if (items[i].type.startsWith('image/')) {
        const file = items[i].getAsFile();
        if (file) {
          e.preventDefault();
          e.stopPropagation();
          await handleUploadOptionImageFile(optIdx, file);
          return;
        }
      }
    }
  };

  const handleSaveOptionExternalUrl = (optIdx: number) => {
    const url = optionUrlInputVal.trim();
    if (!url) return;
    if (!isSafeImageUrl(url)) {
      setWizardError('رابط صورة الإجابة غير صالح. يرجى إدخال رابط يبدأ بـ https:// أو http://.');
      return;
    }
    setWizardError('');
    setQOptionImages(prev => {
      const next = [...prev];
      while (next.length <= optIdx) next.push('');
      next[optIdx] = url;
      return next;
    });
    setOptionUrlInputIdx(null);
    setOptionUrlInputVal('');
  };

  const handleRemoveOptionImage = (optIdx: number) => {
    setQOptionImages(prev => {
      const next = [...prev];
      if (optIdx < next.length) next[optIdx] = '';
      return next;
    });
  };

  const insertIntoTextAtCursor = (
    currentValue: string,
    snippet: string,
    el: HTMLTextAreaElement | HTMLInputElement | null,
    setter: (val: string) => void
  ) => {
    if (!el) {
      const sep = currentValue && !currentValue.endsWith(' ') ? ' ' : '';
      setter(`${currentValue}${sep}${snippet}`);
      return;
    }
    const start = el.selectionStart ?? currentValue.length;
    const end = el.selectionEnd ?? currentValue.length;
    const before = currentValue.slice(0, start);
    const after = currentValue.slice(end);
    const needLeadingSpace = before.length > 0 && !before.endsWith(' ') && !before.endsWith('\n');
    const needTrailingSpace = after.length > 0 && !after.startsWith(' ') && !after.startsWith('\n');
    const inserted = `${needLeadingSpace ? ' ' : ''}${snippet}${needTrailingSpace ? ' ' : ''}`;
    const nextVal = before + inserted + after;
    setter(nextVal);
    requestAnimationFrame(() => {
      el.focus();
      const pos = before.length + inserted.length;
      el.setSelectionRange(pos, pos);
    });
  };

  const handleUploadEssayModelImage = async (files: FileList | null) => {
    const file = files?.[0];
    if (!file) return;
    setIsUploadingModelImg(true);
    setWizardError('');
    try {
      const processed = await processQuestionImageFile(file, {
        maxWidth: 800,
        maxHeight: 600,
        quality: 0.78
      });
      setQModelAnswerImage(processed.dataUrl);
    } catch (err) {
      setWizardError(
        err instanceof Error ? err.message : 'تعذر رفع صورة الإجابة النموذجية.'
      );
    } finally {
      setIsUploadingModelImg(false);
    }
  };

  const handleInsertMathSnippet = (formattedLatex: string) => {
    if (!mathTarget) return;
    if (mathTarget.kind === 'question') {
      insertIntoTextAtCursor(qText, formattedLatex, questionTextareaRef.current, setQText);
    } else if (mathTarget.kind === 'explanation') {
      insertIntoTextAtCursor(
        qExplanation,
        formattedLatex,
        explanationInputRef.current,
        setQExplanation
      );
    } else if (mathTarget.kind === 'essay_model') {
      insertIntoTextAtCursor(
        qEssayModelAnswer,
        formattedLatex,
        essayModelTextareaRef.current,
        setQEssayModelAnswer
      );
    } else if (mathTarget.kind === 'option') {
      const targetIdx = mathTarget.idx;
      const el = optionInputRefs.current[targetIdx] || null;
      const currentOpt = qOptions[targetIdx] || '';
      insertIntoTextAtCursor(currentOpt, formattedLatex, el, nextVal => {
        setQOptions(prev => prev.map((o, i) => (i === targetIdx ? nextVal : o)));
      });
    }
    setMathTarget(null);
  };

  // Load an existing question into the form for full editing
  const handleStartEditQuestion = (q: Question) => {
    setEditingQuestionId(q.id);
    setHasSelectedQuestionType(true);
    setQText(q.text);
    setQType(q.type);
    if (q.type === 'mcq') {
      const opts = q.options && q.options.length > 0 ? [...q.options] : ['', '', '', ''];
      const optImgs = opts.map((_, i) => q.optionImages?.[i] || '');
      while (opts.length < 2) {
        opts.push('');
        optImgs.push('');
      }
      setQOptions(opts);
      setQOptionImages(optImgs);
      setQEssayModelAnswer('');
      setQModelAnswerImage('');
    } else if (q.type === 'true_false') {
      setQOptions(['صواب', 'خطأ']);
      setQOptionImages([q.optionImages?.[0] || '', q.optionImages?.[1] || '']);
      setQEssayModelAnswer('');
      setQModelAnswerImage('');
    } else {
      setQOptions(['الخيار الأول', 'الخيار الثاني', 'الخيار الثالث', 'الخيار الرابع']);
      setQOptionImages(['', '', '', '']);
      setQEssayGradingMode(q.essayGradingMode === 'auto' ? 'auto' : 'manual');
      setQEssayModelAnswer(typeof q.correctAnswer === 'string' ? q.correctAnswer : '');
      setQModelAnswerImage(q.modelAnswerImage || '');
    }
    if (q.type !== 'essay') {
      setQEssayGradingMode('manual');
    }
    setOptionUrlInputIdx(null);
    setOptionUrlInputVal('');
    setQCorrectAnswer(typeof q.correctAnswer === 'number' ? q.correctAnswer : 0);
    setQScore(q.score || 5);
    setQImages(getQuestionImages(q));
    setQExplanation(q.explanation || '');
    setImageUploadError('');
    setImageUploadFeedback('');
    questionFormRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  };

  // Add new question OR save edits to existing question in Step 2
  const handleSaveQuestion = () => {
    if (!hasSelectedQuestionType) {
      setWizardError('يرجى اختيار نوع السؤال أولاً قبل إدخال بياناته.');
      return;
    }

    if (!qText.trim()) {
      setWizardError('يرجى كتابة نص السؤال قبل إضافته.');
      return;
    }

    let finalOptions: string[] | undefined;
    let finalOptionImages: string[] | undefined;
    let finalCorrectAnswer: string | number = '';
    let finalModelAnswerImage: string | undefined;

    if (qType === 'mcq') {
      const entries = qOptions
        .map((text, idx) => ({
          originalIdx: idx,
          text: text.trim(),
          img: qOptionImages[idx]?.trim() || ''
        }))
        .filter(item => Boolean(item.text || item.img));

      if (entries.length < 2) {
        setWizardError('يرجى إدخال خيارين على الأقل (نص أو صورة) لسؤال الاختيار من متعدد.');
        return;
      }

      const mappedCorrectIdx = entries.findIndex(item => item.originalIdx === qCorrectAnswer);
      if (mappedCorrectIdx === -1) {
        setWizardError('الخيار المحدد كإجابة صحيحة فارغ. يرجى كتابة نصه أو إرفاق صورة له أو تحديد خيار آخر.');
        return;
      }

      finalOptions = entries.map(
        (item, idx) => item.text || `الخيار (${String.fromCharCode(65 + idx)})`
      );
      finalOptionImages = entries.some(item => item.img)
        ? entries.map(item => item.img)
        : undefined;
      finalCorrectAnswer = mappedCorrectIdx;
    } else if (qType === 'true_false') {
      finalOptions = ['صواب', 'خطأ'];
      const tfImg0 = qOptionImages[0]?.trim() || '';
      const tfImg1 = qOptionImages[1]?.trim() || '';
      finalOptionImages = tfImg0 || tfImg1 ? [tfImg0, tfImg1] : undefined;
      finalCorrectAnswer = qCorrectAnswer === 1 ? 1 : 0;
    } else {
      // Essay question
      if (qEssayGradingMode === 'auto' && !qEssayModelAnswer.trim()) {
        setWizardError(
          'عند اختيار التصحيح الذاتي التلقائي بالكمبيوتر، يرجى إدخال الإجابة النموذجية المعتمدة ليتم مطابقة إجابة المتدرب وتصحيحها تلقائياً.'
        );
        return;
      }
      finalOptions = undefined;
      finalOptionImages = undefined;
      finalCorrectAnswer = qEssayModelAnswer.trim();
      finalModelAnswerImage = qModelAnswerImage.trim() || undefined;
    }

    setWizardError('');
    const imageFields = syncQuestionImageFields(qImages);
    const resolvedEssayMode = qType === 'essay' ? qEssayGradingMode : undefined;

    if (editingQuestionId) {
      setQuestions(prev =>
        prev.map(q => {
          if (q.id !== editingQuestionId) return q;
          const updated: Question = {
            ...q,
            text: qText.trim(),
            type: qType,
            options: finalOptions,
            optionImages: finalOptionImages,
            correctAnswer: finalCorrectAnswer,
            modelAnswerImage: finalModelAnswerImage,
            score: qScore || 5,
            ...imageFields,
            explanation: qExplanation.trim() || undefined,
            courseCode: effectiveCourseCode,
            courseName: effectiveCourseName
          };
          if (resolvedEssayMode) {
            updated.essayGradingMode = resolvedEssayMode;
          } else {
            delete updated.essayGradingMode;
          }
          return updated;
        })
      );
      resetQuestionDraft();
      return;
    }

    const newQuestion: Question = {
      id: `q-${Date.now()}`,
      text: qText.trim(),
      type: qType,
      options: finalOptions,
      optionImages: finalOptionImages,
      correctAnswer: finalCorrectAnswer,
      ...(resolvedEssayMode ? { essayGradingMode: resolvedEssayMode } : {}),
      modelAnswerImage: finalModelAnswerImage,
      score: qScore || 5,
      ...imageFields,
      explanation: qExplanation.trim() || undefined,
      courseCode: effectiveCourseCode,
      courseName: effectiveCourseName
    };

    setQuestions(prev => [...prev, newQuestion]);
    resetQuestionDraft();
  };

  const handleDeleteQuestion = (id: string) => {
    setQuestions(prev => prev.filter(q => q.id !== id));
    if (editingQuestionId === id) {
      resetQuestionDraft();
    }
  };

  const handleUpdateQuestionScore = (id: string, newScore: number) => {
    setQuestions(prev =>
      prev.map(q => (q.id === id ? { ...q, score: Math.max(0.5, newScore || 0.5) } : q))
    );
  };

  const handleAutoDistributeScores = (targetTotal: number) => {
    if (questions.length === 0) return;
    setQuestions(prev => scaleExamQuestionsToTotal(prev, targetTotal));
  };

  const toggleTargetLevel = (lvl: number) => {
    setSelectedLevels(prev => {
      if (prev.includes(lvl)) {
        if (prev.length === 1) return prev; // Keep at least one level selected
        return prev.filter(item => item !== lvl);
      }
      return [...prev, lvl].sort((a, b) => a - b);
    });
  };

  const handleFinalSubmit = (overrideStatus?: 'published' | 'draft') => {
    if (questions.length === 0) {
      setWizardError('يرجى إضافة سؤال واحد على الأقل للاختبار.');
      setCurrentStep(2);
      return;
    }

    const normalizedLevels = normalizeTargetLevels(selectedLevel, selectedLevels);
    const primaryLevel = normalizedLevels[0];
    const targetStatus = overrideStatus || examPublishStatus;
    const finalTitle = examTitle.trim() || `اختبار مقرر ${effectiveCourseName}`;
    const effectiveBanner =
      examBannerUrl ||
      generateExamIdentityBanner({
        title: finalTitle,
        courseName: effectiveCourseName,
        departmentId,
        levelNumber: primaryLevel
      });

    const calculatedPassing = Math.round(totalScoreCalculated * 0.6) || passingScore;

    const effectiveMaxAttempts = allowMultipleAttempts
      ? Math.max(0, Number(maxAttempts) || 0)
      : 1;

    if (editingExam) {
      const updated = updateExam(editingExam.id, {
        title: finalTitle,
        departmentId,
        courseCode: effectiveCourseCode,
        courseName: effectiveCourseName,
        levelNumber: primaryLevel,
        targetLevelNumbers: normalizedLevels,
        durationMinutes,
        totalScore: totalScoreCalculated,
        passingScore: calculatedPassing,
        instructions,
        startDate,
        questions,
        bannerUrl: effectiveBanner,
        status: targetStatus,
        allowMultipleAttempts,
        maxAttempts: effectiveMaxAttempts
      });
      if (updated && onExamSaved) onExamSaved(updated);
      onClose();
      return;
    }

    if (!canBuildExams(currentUser)) {
      setWizardError('بناء وحفظ الاختبارات متاح للإدارة والمدربين فقط.');
      return;
    }

    const createdExam = addExam({
      title: finalTitle,
      departmentId,
      courseCode: effectiveCourseCode,
      courseName: effectiveCourseName,
      levelNumber: primaryLevel,
      targetLevelNumbers: normalizedLevels,
      durationMinutes,
      totalScore: totalScoreCalculated,
      passingScore: calculatedPassing,
      instructions,
      startDate,
      questions,
      bannerUrl: effectiveBanner,
      status: targetStatus,
      allowMultipleAttempts,
      maxAttempts: effectiveMaxAttempts,
      reuseCount: 0
    });

    if (!createdExam) {
      setWizardError('تعذر إنشاء الاختبار، يرجى التحقق من الصلاحية.');
      return;
    }

    if (onExamCreated) onExamCreated(createdExam);
    if (onExamSaved) onExamSaved(createdExam);
    onClose();
  };

  const totalImagesCount = questions.reduce(
    (sum, q) => sum + getQuestionImages(q).length,
    0
  );

  return (
    <div
      className="fixed inset-0 z-50 bg-[#2B180D]/70 backdrop-blur-sm flex items-center justify-center p-3 sm:p-5 overflow-y-auto"
      dir="rtl"
    >
      <div className="bg-[#FAF7F2] border border-[#DDD0C0] rounded-3xl max-w-4xl w-full p-5 sm:p-6 shadow-2xl my-6 flex flex-col justify-between max-h-[93vh] overflow-hidden text-[#2C1D11]">
        {/* Header */}
        <div className="flex items-center justify-between pb-4 border-b border-[#E6DACD]">
          <div>
            <h3 className="text-lg font-bold text-[#2B180D] flex items-center gap-2">
              <Award className="w-5 h-5 text-[#8A5832]" />
              <span>
                {isEditMode
                  ? `تعديل الاختبار والأسئلة والصور: ${editingExam?.title}`
                  : 'معالج إنشاء اختبار رقمي جديد (3 خطوات)'}
              </span>
            </h3>
            <p className="text-xs text-[#7A6354] mt-0.5">
              قسم {dept?.name} • معهد أجا العالي للتدريب
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-xl text-[#7A6354] hover:text-[#2B180D] hover:bg-[#ECE1D4] transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* 3 Step Wizard Progress Bar (Clickable for quick navigation) */}
        <div className="py-3.5 border-b border-[#E6DACD]">
          <div className="grid grid-cols-3 gap-2 text-center text-xs font-bold">
            <button
              type="button"
              onClick={() => setCurrentStep(1)}
              className={`p-2 rounded-xl border flex items-center justify-center gap-2 transition-all cursor-pointer ${
                currentStep === 1
                  ? 'bg-[#EFE4D6] border-[#8A5832] text-[#3E2718]'
                  : currentStep > 1
                  ? 'bg-[#EBF3EC] border-[#588157]/40 text-[#3A5A40]'
                  : 'bg-[#F2ECE3] border-[#E0D4C5] text-[#8A7363]'
              }`}
            >
              <span className="w-5 h-5 rounded-full bg-white border border-current flex items-center justify-center text-[10px] font-mono">
                {currentStep > 1 ? <Check className="w-3 h-3" /> : '1'}
              </span>
              <span className="truncate">المقرر والمستوى وبنر الهوية</span>
            </button>

            <button
              type="button"
              onClick={() => setCurrentStep(2)}
              className={`p-2 rounded-xl border flex items-center justify-center gap-2 transition-all cursor-pointer ${
                currentStep === 2
                  ? 'bg-[#EFE4D6] border-[#8A5832] text-[#3E2718]'
                  : currentStep > 2
                  ? 'bg-[#EBF3EC] border-[#588157]/40 text-[#3A5A40]'
                  : 'bg-[#F2ECE3] border-[#E0D4C5] text-[#8A7363]'
              }`}
            >
              <span className="w-5 h-5 rounded-full bg-white border border-current flex items-center justify-center text-[10px] font-mono">
                {currentStep > 2 ? <Check className="w-3 h-3" /> : '2'}
              </span>
              <span className="truncate">
                {canManageExcel ? 'الأسئلة ورفع الصور والإكسيل' : 'الأسئلة وضبط الإجابات والصور'}
              </span>
            </button>

            <button
              type="button"
              onClick={() => setCurrentStep(3)}
              className={`p-2 rounded-xl border flex items-center justify-center gap-2 transition-all cursor-pointer ${
                currentStep === 3
                  ? 'bg-[#EFE4D6] border-[#8A5832] text-[#3E2718]'
                  : 'bg-[#F2ECE3] border-[#E0D4C5] text-[#8A7363] hover:border-[#C4B19F]'
              }`}
            >
              <span className="w-5 h-5 rounded-full bg-white border border-current flex items-center justify-center text-[10px] font-mono">
                3
              </span>
              <span className="truncate">الدرجات والدرجة الكلية</span>
            </button>
          </div>
        </div>

        {/* Inline Error Banner */}
        {wizardError && (
          <div className="mt-3 p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-xs flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <AlertCircle className="w-4 h-4 text-rose-600 shrink-0" />
              <span>{wizardError}</span>
            </div>
            <button
              type="button"
              onClick={() => setWizardError('')}
              className="text-rose-600 hover:text-rose-900 cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        )}

        {/* Step Content Container */}
        <div className="flex-1 overflow-y-auto py-4 pr-1 space-y-4">
          {/* ================= STEP 1 ================= */}
          {currentStep === 1 && (
            <div className="space-y-4 text-xs">
              <div className="p-3.5 rounded-2xl bg-[#F4EDE4] border border-[#DDD0C0] text-[#4A3222] flex items-start gap-2.5">
                <AlertCircle className="w-4 h-4 text-[#8A5832] shrink-0 mt-0.5" />
                <div>
                  <div className="font-bold">
                    الخطوة الأولى: تحديد بيانات الاختبار والمقرر والمستوى وبنر الهوية المخصص
                  </div>
                  <div className="text-[11px] text-[#6B5344] mt-0.5">
                    اختر اسم المقرر المعتمد أو قم بكتابة مقرر جديد بحرية، مع إمكانية تحديد أي مستوى تدريبي وبنر خاص بالاختبار.
                  </div>
                </div>
              </div>

              <div>
                <label className="block text-[#4B3425] font-bold mb-1.5">
                  عنوان الاختبار *
                </label>
                <input
                  type="text"
                  required
                  placeholder="مثال: الاختبار الفصلي الأول في تصميم المنشآت الخرسانية"
                  value={examTitle}
                  onChange={e => setExamTitle(e.target.value)}
                  className="w-full px-3.5 py-2.5 bg-white border border-[#D8C7B5] rounded-xl text-[#2B180D] text-xs focus:outline-none focus:border-[#8A5832]"
                />
              </div>

              {/* Course Selection and Free Input Mode */}
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <label className="block text-[#4B3425] font-bold">
                    المقرر التدريبي *
                  </label>
                  <div className="flex items-center gap-1 bg-[#EAE0D4] p-0.5 rounded-lg border border-[#D8C7B5]">
                    <button
                      type="button"
                      onClick={() => setCourseInputMode('approved')}
                      className={`px-2.5 py-1 rounded-md text-[11px] font-bold transition-all cursor-pointer ${
                        courseInputMode === 'approved'
                          ? 'bg-[#3E2718] text-[#FAF7F2] shadow-xs'
                          : 'text-[#6D5545] hover:text-[#2B180D]'
                      }`}
                    >
                      اختيار مقرر معتمد
                    </button>
                    <button
                      type="button"
                      onClick={() => setCourseInputMode('custom')}
                      className={`px-2.5 py-1 rounded-md text-[11px] font-bold transition-all cursor-pointer ${
                        courseInputMode === 'custom'
                          ? 'bg-[#3E2718] text-[#FAF7F2] shadow-xs'
                          : 'text-[#6D5545] hover:text-[#2B180D]'
                      }`}
                    >
                      + إضافة حرة للمقرر
                    </button>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  {courseInputMode === 'approved' ? (
                    <div>
                      <select
                        value={selectedCourseName}
                        onChange={e => setSelectedCourseName(e.target.value)}
                        className="w-full px-3.5 py-2.5 bg-white border border-[#D8C7B5] rounded-xl text-[#2B180D] text-xs focus:outline-none focus:border-[#8A5832]"
                      >
                        {deptCourses.map(c => (
                          <option key={c.code} value={c.nameAr}>
                            {c.nameAr}
                          </option>
                        ))}
                      </select>
                      <span className="text-[10px] text-[#8A7363] block mt-1">
                        * يتم اختيار اسم المقرر فقط دون ربطه بمستوى محدد
                      </span>
                    </div>
                  ) : (
                    <div>
                      <input
                        type="text"
                        required
                        placeholder="اكتب اسم المقرر التدريبي بحرية..."
                        value={customCourseName}
                        onChange={e => setCustomCourseName(e.target.value)}
                        className="w-full px-3.5 py-2.5 bg-white border border-[#8A5832] rounded-xl text-[#2B180D] text-xs focus:outline-none focus:ring-1 focus:ring-[#8A5832]"
                      />
                      <span className="text-[10px] text-[#8A5832] font-semibold block mt-1">
                        * خانة إضافة حرة: يمكنك كتابة أي اسم مقرر تدريبي
                      </span>
                    </div>
                  )}

                  <div className="space-y-1.5">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="text-[11px] font-bold text-[#4B3425]">
                        المستويات المستهدفة ({selectedLevels.length} محدد ·{' '}
                        <span className="text-[#3A5A40] tabular-nums">{targetedTraineesCount} متدرب مستهدف</span>):
                      </span>
                      <div className="flex flex-wrap items-center gap-1.5">
                        {departmentId !== 'bridging' && (
                          <>
                            <button
                              type="button"
                              onClick={() => setSelectedLevels([1, 2])}
                              className="px-2 py-0.5 rounded-md bg-[#EFE4D6] hover:bg-[#E4D3BE] text-[#3E2718] text-[10px] font-bold cursor-pointer"
                            >
                              الأول + الثاني
                            </button>
                            <button
                              type="button"
                              onClick={() => setSelectedLevels([5, 6])}
                              className="px-2 py-0.5 rounded-md bg-[#EFE4D6] hover:bg-[#E4D3BE] text-[#3E2718] text-[10px] font-bold cursor-pointer"
                            >
                              الخامس + السادس
                            </button>
                          </>
                        )}
                        <button
                          type="button"
                          onClick={() =>
                            setSelectedLevels(
                              selectedLevels.length === ALL_LEVELS.length
                                ? [getDefaultLevelForDepartment(departmentId)]
                                : [...ALL_LEVELS]
                            )
                          }
                          className="text-[10px] font-bold text-[#8A5832] hover:underline cursor-pointer"
                        >
                          {selectedLevels.length === ALL_LEVELS.length
                            ? 'المستوى الافتراضي'
                            : 'تحديد الكل'}
                        </button>
                      </div>
                    </div>
                    <div className="flex flex-wrap gap-1.5 p-2.5 bg-white border border-[#D8C7B5] rounded-xl">
                      {ALL_LEVELS.map(lvl => {
                        const isPicked = selectedLevels.includes(lvl);
                        return (
                          <button
                            key={lvl}
                            type="button"
                            onClick={() => toggleTargetLevel(lvl)}
                            className={`px-2.5 py-1 rounded-lg text-[11px] font-bold border transition-all cursor-pointer flex items-center gap-1 ${
                              isPicked
                                ? 'bg-[#3E2718] text-[#FAF7F2] border-[#3E2718] shadow-xs'
                                : 'bg-[#FAF7F2] text-[#5C4535] border-[#DDD0C0] hover:border-[#8A5832]'
                            }`}
                            title={formatFullLevelLabel(lvl)}
                          >
                            {isPicked && <Check className="w-3 h-3 text-[#E2B77D]" />}
                            <span>{lvl === 9 ? 'التكميلي' : formatShortLevelLabel(lvl)}</span>
                          </button>
                        );
                      })}
                    </div>
                    <span className="text-[10px] text-[#7A6354] block">
                      * يمكنك اختيار مستوى واحد أو عدة مستويات معاً ليظهر الاختبار لجميع متدربيها ({selectedLevels.map(formatLevelLabel).join('، ')}).
                    </span>
                  </div>
                </div>
              </div>

              {/* Dedicated Exam Banner Generator / Customizer */}
              <div className="p-4 rounded-2xl bg-[#FAF7F2] border border-[#D8C7B5] space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <div className="p-1.5 rounded-lg bg-[#EFE4D6] text-[#8A5832]">
                      <Palette className="w-4 h-4" />
                    </div>
                    <div>
                      <span className="font-bold text-[#3E2718] block text-xs">
                        توليد وتخصيص بنر هوية الاختبار
                      </span>
                      <span className="text-[10px] text-[#7A6354]">
                        اختر بنر هوية معبراً عن محتوى الاختبار أو ارفع صورة خاصة من جهازك
                      </span>
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        const generated = generateExamIdentityBanner({
                          title: examTitle.trim() || `اختبار مقرر ${effectiveCourseName}`,
                          courseName: effectiveCourseName,
                          departmentId,
                          levelNumber: selectedLevel
                        });
                        setExamBannerUrl(generated);
                        setBannerPreviewCaption(`بنر هوية مولّد ذكياً لمقرر ${effectiveCourseName}`);
                      }}
                      className="px-2.5 py-1 rounded-lg bg-[#FAF0E4] hover:bg-[#F2E0CE] text-[#8A5832] border border-[#E0CEBA] text-[11px] font-bold cursor-pointer transition-colors flex items-center gap-1"
                    >
                      <Sparkles className="w-3 h-3 text-[#C89D66]" />
                      <span>توليد بنر تلقائي</span>
                    </button>

                    <label
                      htmlFor="device-exam-banner-upload"
                      className="px-2.5 py-1 rounded-lg bg-[#3E2718] hover:bg-[#2B1B10] text-white text-[11px] font-bold cursor-pointer transition-colors flex items-center gap-1"
                    >
                      <Upload className="w-3 h-3 text-[#E2B77D]" />
                      <span>رفع بنر خاص</span>
                      <input
                        type="file"
                        id="device-exam-banner-upload"
                        accept="image/*"
                        onChange={handleDeviceBannerUpload}
                        className="hidden"
                      />
                    </label>
                  </div>
                </div>

                {/* Banner Presets */}
                <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
                  {identityBannerPresets.map((preset, pIdx) => {
                    const isSelected = examBannerUrl === preset.url;
                    return (
                      <button
                        key={pIdx}
                        type="button"
                        onClick={() => {
                          setExamBannerUrl(preset.url);
                          setBannerPreviewCaption(preset.caption);
                        }}
                        className={`group relative rounded-xl overflow-hidden border p-1 text-right transition-all cursor-pointer ${
                          isSelected
                            ? 'ring-2 ring-[#8A5832] border-[#8A5832] shadow-xs'
                            : 'border-[#DDD0C0] hover:border-[#8A5832]'
                        }`}
                      >
                        <div className="h-14 w-full rounded-lg overflow-hidden relative">
                          <img
                            src={preset.url}
                            alt={preset.title}
                            className="w-full h-full object-cover group-hover:scale-105 transition-transform"
                          />
                          <div className="absolute inset-0 bg-black/25" />
                        </div>
                        <span className="text-[10px] font-bold text-[#2B180D] block mt-1 truncate">
                          {preset.title}
                        </span>
                      </button>
                    );
                  })}
                </div>

                {/* Banner Preview */}
                {examBannerUrl && (
                  <div className="relative h-24 rounded-xl overflow-hidden border border-[#D8C7B5] shadow-xs">
                    <img
                      src={examBannerUrl}
                      alt="Exam Banner Preview"
                      className="w-full h-full object-cover filter brightness-85"
                    />
                    <div className="absolute inset-0 bg-gradient-to-t from-black/70 to-transparent p-2.5 flex items-end justify-between">
                      <span className="text-white text-xs font-black">
                        {examTitle || `اختبار مقرر ${effectiveCourseName}`}
                      </span>
                      <span className="text-[10px] text-[#E2B77D] font-bold bg-black/50 px-2 py-0.5 rounded">
                        {bannerPreviewCaption}
                      </span>
                    </div>
                  </div>
                )}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-[#4B3425] font-bold mb-1.5">
                    مدة الاختبار (بالدقائق) *
                  </label>
                  <div className="relative">
                    <Clock className="w-4 h-4 text-[#8A7363] absolute right-3 top-3" />
                    <input
                      type="number"
                      min="10"
                      max="180"
                      value={durationMinutes}
                      onChange={e => setDurationMinutes(Number(e.target.value))}
                      className="w-full pl-3 pr-9 py-2.5 bg-white border border-[#D8C7B5] rounded-xl text-[#2B180D] text-xs focus:outline-none focus:border-[#8A5832]"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-[#4B3425] font-bold mb-1.5">
                    تاريخ ووقت بدء الاختبار
                  </label>
                  <div className="relative">
                    <Calendar className="w-4 h-4 text-[#8A7363] absolute right-3 top-3" />
                    <input
                      type="datetime-local"
                      value={startDate}
                      onChange={e => setStartDate(e.target.value)}
                      className="w-full pl-3 pr-9 py-2.5 bg-white border border-[#D8C7B5] rounded-xl text-[#2B180D] text-xs focus:outline-none focus:border-[#8A5832]"
                    />
                  </div>
                  <span className="text-[10px] text-[#7A6354] block mt-1">
                    تظهر جميع الاختبارات (بتاريخ قادم أو حالي أو سابق) للجميع؛ وإذا كان التاريخ قادماً يُتاح تقديمه بداية من هذا الموعد.
                  </span>
                </div>
              </div>

              {/* Multi-attempt & Exam Reuse Settings */}
              <div className="p-4 rounded-2xl bg-[#FAF7F2] border border-[#D8C7B5] space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2 font-bold text-[#3E2718]">
                    <Repeat className="w-4 h-4 text-[#8A5832]" />
                    <span>سياسة إعادة استخدام الاختبار وتكرار المحاولات</span>
                  </div>
                </div>
                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={allowMultipleAttempts}
                    onChange={e => setAllowMultipleAttempts(e.target.checked)}
                    className="rounded border-[#D8C7B5] text-[#8A5832]"
                  />
                  <span className="font-bold text-[#2B180D]">
                    إتاحة إعادة تقديم الاختبار لمرات متعددة للمتدربين
                  </span>
                </label>

                {allowMultipleAttempts && (
                  <div className="flex flex-wrap items-center gap-2 pr-6">
                    <span className="text-[11px] font-bold text-[#5C4535]">
                      عدد المحاولات المسموحة:
                    </span>
                    <input
                      type="number"
                      min="0"
                      max="100"
                      value={maxAttempts}
                      onChange={e => setMaxAttempts(Number(e.target.value))}
                      className="w-20 px-2.5 py-1 bg-white border border-[#D8C7B5] rounded-lg text-center font-bold text-[#2B180D]"
                    />
                    <span className="text-[10px] text-[#8A5832] font-bold">
                      {maxAttempts === 0 ? '(0 = محاولات مفتوحة بلا حد)' : `(${maxAttempts} محاولات كحد أقصى)`}
                    </span>
                  </div>
                )}
              </div>

              <div>
                <label className="block text-[#4B3425] font-bold mb-1.5">
                  تعليمات وتوجيهات الاختبار للمتدرب
                </label>
                <textarea
                  rows={2}
                  value={instructions}
                  onChange={e => setInstructions(e.target.value)}
                  className="w-full px-3.5 py-2 bg-white border border-[#D8C7B5] rounded-xl text-[#2B180D] text-xs focus:outline-none focus:border-[#8A5832]"
                />
              </div>
            </div>
          )}

          {/* ================= STEP 2 ================= */}
          {currentStep === 2 && (
            <div className="space-y-4 text-xs">
              <div className="p-3.5 rounded-2xl bg-[#F4EDE4] border border-[#DDD0C0] text-[#4A3222] flex items-start gap-2.5">
                <HelpCircle className="w-4 h-4 text-[#8A5832] shrink-0 mt-0.5" />
                <div>
                  <div className="font-bold">
                    الخطوة الثانية: بناء الأسئلة ورفع الصور التوضيحية (من الجهاز / السحب / اللصق)
                  </div>
                  <div className="text-[11px] text-[#6B5344] mt-0.5">
                    يمكنك رفع صورة أو أكثر لأي سؤال مباشرةً من جهازك أو عبر السحب والإفلات أو لصق لقطات الشاشة (Ctrl+V) مع ضغط تلقائي ذكي، كما يمكنك تعديل أي سؤال أو رفع صورة له لاحقاً من القائمة.
                  </div>
                </div>
              </div>

              {/* Excel Bulk Upload and Template Download Card (Trainers & Admins) */}
              {canManageExcel && (
                <div className="p-4 rounded-2xl bg-[#FAF7F2] border border-[#D8C7B5] space-y-3">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div className="flex items-center gap-2.5">
                      <div className="p-2.5 rounded-xl bg-[#EBF3EC] text-[#3A5A40] shrink-0">
                        <FileSpreadsheet className="w-5 h-5" />
                      </div>
                      <div>
                        <span className="font-bold text-[#2B180D] block text-xs">
                          إعداد واستيراد الاختبار من شيت الإكسيل (متاح للمدربين والإدارة)
                        </span>
                        <span className="text-[10px] text-[#7A6354] leading-relaxed block mt-0.5">
                          1. حمّل القالب وحدد للأسئلة المقالية طريقة التصحيح (يدوي / تلقائي) • 2. ارفع الملف واختر «إضافة» • 3. أضف الصور يدوياً من البرنامج ثم راجع وانشر
                        </span>
                      </div>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={handleDownloadExcelTemplate}
                        className="px-3 py-2 rounded-xl bg-white hover:bg-[#F2ECE3] border border-[#D8C7B5] text-[#3E2718] font-bold text-[11px] flex items-center gap-1.5 transition-colors cursor-pointer shadow-xs"
                      >
                        <Download className="w-3.5 h-3.5 text-[#8A5832]" />
                        <span>تحميل القالب</span>
                      </button>

                      <label
                        htmlFor="excel-questions-file-input"
                        className="px-3.5 py-2 rounded-xl bg-[#3A5A40] hover:bg-[#2D4632] text-white font-bold text-[11px] flex items-center gap-1.5 cursor-pointer shadow-sm transition-colors"
                      >
                        <Upload className="w-3.5 h-3.5" />
                        <span>{isExcelUploading ? 'جاري قراءة الملف...' : 'رفع ملف الإكسيل'}</span>
                        <input
                          type="file"
                          id="excel-questions-file-input"
                          accept=".xlsx, .xls, .csv"
                          onChange={handleExcelFileUpload}
                          className="hidden"
                        />
                      </label>
                    </div>
                  </div>

                  {/* Staged Excel Import Review & "إضافة" Confirmation Panel */}
                  {pendingExcelImport && (
                    <div className="p-4 rounded-2xl bg-white border-2 border-[#3A5A40]/40 shadow-sm space-y-3">
                      <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-[#EFE6DC]">
                        <div>
                          <div className="text-xs font-black text-[#2B180D] flex items-center gap-1.5">
                            <FileSpreadsheet className="w-4 h-4 text-[#3A5A40]" />
                            <span>جاهز للإدراج: {pendingExcelImport.fileName}</span>
                          </div>
                          <div className="text-[11px] text-[#6B5344] mt-0.5">
                            تم تحليل{' '}
                            <strong className="text-[#3A5A40]">
                              {pendingExcelImport.questions.length} أسئلة
                            </strong>{' '}
                            ({pendingExcelImport.questions.filter(q => q.type === 'mcq').length} اختيار متعدد •{' '}
                            {pendingExcelImport.questions.filter(q => q.type === 'true_false').length} صواب/خطأ •{' '}
                            {pendingExcelImport.questions.filter(q => q.type === 'essay').length} مقالي)
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() => setPendingExcelImport(null)}
                          className="text-[11px] font-bold text-rose-700 hover:bg-rose-50 px-2.5 py-1 rounded-lg cursor-pointer"
                        >
                          إلغاء الملف
                        </button>
                      </div>

                      <div className="p-2.5 rounded-xl bg-[#FAF0E4] border border-[#E0CEBA] text-[11px] text-[#4A3222] flex items-center gap-2">
                        <ImagePlus className="w-4 h-4 text-[#8A5832] shrink-0" />
                        <span>
                          إضافة الصور للأسئلة والخيارات المرفوعة عبر الإكسيل تتم <strong>يدوياً من داخل البرنامج والبيئة</strong> مباشرة بعد الضغط على «إضافة».
                        </span>
                      </div>

                      {pendingExcelImport.warnings.length > 0 && (
                        <div className="p-2.5 rounded-xl bg-amber-50 border border-amber-200 text-[11px] text-amber-900 space-y-0.5">
                          {pendingExcelImport.warnings.slice(0, 3).map((w, i) => (
                            <div key={i}>• {w}</div>
                          ))}
                        </div>
                      )}

                      {/* Sample preview of parsed questions before Add (with essay grading mode switch) */}
                      <div className="max-h-48 overflow-y-auto space-y-1.5 pl-1">
                        {pendingExcelImport.questions.map((pq, idx) => (
                          <div
                            key={pq.id}
                            className="p-2.5 rounded-xl bg-[#FAF7F2] border border-[#E6DACD] flex flex-wrap items-center justify-between gap-2 text-[11px]"
                          >
                            <div className="min-w-0 flex-1 truncate text-[#2B180D]">
                              <strong className="text-[#8A5832] ml-1">س{idx + 1}:</strong>
                              {pq.text}
                            </div>
                            <div className="flex items-center gap-1.5 shrink-0">
                              {pq.type === 'essay' && (
                                <div className="inline-flex items-center rounded-lg border border-[#D8C7B5] bg-white p-0.5">
                                  <button
                                    type="button"
                                    onClick={() => handleUpdateStagedEssayMode(pq.id, 'manual')}
                                    className={`px-2 py-0.5 rounded-md text-[10px] font-bold cursor-pointer transition-colors ${
                                      pq.essayGradingMode !== 'auto'
                                        ? 'bg-[#1E3A5F] text-white'
                                        : 'text-[#6B5344] hover:text-[#2B180D]'
                                    }`}
                                  >
                                    يدوي
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => handleUpdateStagedEssayMode(pq.id, 'auto')}
                                    className={`px-2 py-0.5 rounded-md text-[10px] font-bold cursor-pointer transition-colors ${
                                      pq.essayGradingMode === 'auto'
                                        ? 'bg-[#3A5A40] text-white'
                                        : 'text-[#6B5344] hover:text-[#2B180D]'
                                    }`}
                                  >
                                    تلقائي
                                  </button>
                                </div>
                              )}
                              <span className="px-2 py-0.5 rounded bg-white border border-[#D8C7B5] text-[10px] font-bold text-[#4B3425]">
                                {pq.type === 'mcq'
                                  ? `${pq.options?.length || 4} خيارات`
                                  : pq.type === 'true_false'
                                  ? 'صواب / خطأ'
                                  : 'مقالي'}{' '}
                                · {pq.score} د
                              </span>
                            </div>
                          </div>
                        ))}
                      </div>

                      <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-[#EFE6DC]">
                        <div className="flex items-center gap-3 text-[11px]">
                          <label className="flex items-center gap-1.5 cursor-pointer font-bold text-[#3E2718]">
                            <input
                              type="radio"
                              name="excel-import-mode"
                              checked={excelImportMode === 'append'}
                              onChange={() => setExcelImportMode('append')}
                              className="accent-[#3A5A40]"
                            />
                            <span>إضافة إلى الأسئلة الحالية</span>
                          </label>
                          <label className="flex items-center gap-1.5 cursor-pointer font-bold text-[#8A5832]">
                            <input
                              type="radio"
                              name="excel-import-mode"
                              checked={excelImportMode === 'replace'}
                              onChange={() => setExcelImportMode('replace')}
                              className="accent-[#8A5832]"
                            />
                            <span>استبدال الأسئلة المبدئية بالكامل</span>
                          </label>
                        </div>

                        <button
                          type="button"
                          onClick={handleConfirmExcelImport}
                          className="px-4 py-2 rounded-xl bg-gradient-to-r from-[#588157] to-[#3A5A40] hover:from-[#496E48] hover:to-[#2F4934] text-white font-black text-xs flex items-center gap-1.5 cursor-pointer shadow-sm"
                        >
                          <Plus className="w-4 h-4" />
                          <span>إضافة الأسئلة وإدراجها للمراجعة ({pendingExcelImport.questions.length})</span>
                        </button>
                      </div>
                    </div>
                  )}

                  {excelImportSuccess && (
                    <div className="p-2.5 rounded-xl bg-emerald-50 border border-emerald-200 text-xs text-emerald-800 flex items-center gap-2">
                      <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                      <span>{excelImportSuccess}</span>
                    </div>
                  )}
                </div>
              )}

              {/* Current Question Count & Images Indicator */}
              <div
                ref={questionsReviewRef}
                className="flex flex-wrap items-center justify-between gap-2 bg-[#F2ECE3] p-3 rounded-2xl border border-[#D8C7B5]"
              >
                <div className="flex items-center gap-3">
                  <span className="font-bold text-[#2B180D]">
                    الأسئلة المعتمدة للمراجعة ({questions.length})
                  </span>
                  <span className="text-[11px] px-2.5 py-0.5 rounded-lg bg-[#EBF3EC] text-[#3A5A40] border border-[#C5DEC9] font-bold flex items-center gap-1">
                    <ImageIcon className="w-3.5 h-3.5" />
                    <span>{totalImagesCount} صور مرفقة بالأسئلة</span>
                  </span>
                </div>
                <span className="text-[11px] text-[#8A5832] font-bold">
                  مجموع الدرجات المبدئي: {questions.reduce((sum, q) => sum + q.score, 0)} درجة
                </span>
              </div>

              {/* Existing Questions List with Thumbnails + Quick Upload + Edit */}
              <div className="space-y-2.5 max-h-64 overflow-y-auto pr-1">
                {questions.map((q, idx) => {
                  const qImgs = getQuestionImages(q);
                  const isBeingEdited = editingQuestionId === q.id;
                  const isCardUploading = uploadingQuestionCardId === q.id;

                  return (
                    <div
                      key={q.id}
                      className={`p-3.5 rounded-2xl border transition-all text-xs shadow-xs ${
                        isBeingEdited
                          ? 'bg-[#FFF8EE] border-[#8A5832] ring-2 ring-[#8A5832]/20'
                          : 'bg-white border-[#E2D5C7]'
                      }`}
                    >
                      <div className="flex items-start justify-between gap-3">
                        <div className="flex-1 min-w-0">
                          <div className="flex flex-wrap items-center gap-2 mb-1.5">
                            <span className="font-bold text-[#8A5832]">س {idx + 1}:</span>
                            <span className="text-[10px] px-2 py-0.5 rounded bg-[#EDE3D6] border border-[#DDD0C0] text-[#4B3425] font-semibold">
                              {q.type === 'mcq'
                                ? 'اختيار من متعدد'
                                : q.type === 'true_false'
                                ? 'صواب / خطأ'
                                : 'سؤال مقالي'}
                            </span>
                            {qImgs.length > 0 && (
                              <span className="text-[10px] px-2 py-0.5 rounded bg-[#EBF3EC] text-[#3A5A40] border border-[#C5DEC9] flex items-center gap-1 font-semibold">
                                <ImageIcon className="w-3 h-3" />
                                <span>
                                  {qImgs.length === 1
                                    ? 'صورة مرفقة'
                                    : `${qImgs.length} صور مرفقة`}
                                </span>
                              </span>
                            )}
                            <span className="text-[#7A6354] tabular-nums font-semibold">
                              ({q.score} درجات)
                            </span>
                            {q.type === 'true_false' && typeof q.correctAnswer === 'number' && (
                              <span className="text-[10px] px-2 py-0.5 rounded bg-[#EBF3EC] text-[#2C4A32] border border-[#C5DEC9] font-bold">
                                ✓ الصحيح: {q.correctAnswer === 1 ? 'خطأ' : 'صواب'}
                              </span>
                            )}
                            {q.type === 'mcq' &&
                              q.options &&
                              typeof q.correctAnswer === 'number' &&
                              q.options[q.correctAnswer] && (
                                <span className="text-[10px] px-2 py-0.5 rounded bg-[#EBF3EC] text-[#2C4A32] border border-[#C5DEC9] font-bold">
                                  ✓ الصحيح: {String.fromCharCode(65 + q.correctAnswer)}
                                </span>
                              )}
                            {q.type === 'essay' && (
                              <div className="inline-flex items-center rounded-lg border border-[#D8C7B5] bg-[#FAF7F2] p-0.5">
                                <button
                                  type="button"
                                  onClick={() => handleToggleExistingEssayMode(q.id, 'manual')}
                                  className={`px-2 py-0.5 rounded-md text-[10px] font-bold cursor-pointer transition-colors ${
                                    q.essayGradingMode !== 'auto'
                                      ? 'bg-[#1E3A5F] text-white'
                                      : 'text-[#6B5344] hover:text-[#2B180D]'
                                  }`}
                                  title="تصحيح يدوي بواسطة المدرب"
                                >
                                  تصحيح يدوي
                                </button>
                                <button
                                  type="button"
                                  onClick={() => handleToggleExistingEssayMode(q.id, 'auto')}
                                  className={`px-2 py-0.5 rounded-md text-[10px] font-bold cursor-pointer transition-colors ${
                                    q.essayGradingMode === 'auto'
                                      ? 'bg-[#3A5A40] text-white'
                                      : 'text-[#6B5344] hover:text-[#2B180D]'
                                  }`}
                                  title="تصحيح تلقائي آلي بواسطة النظام"
                                >
                                  تصحيح تلقائي
                                </button>
                              </div>
                            )}
                            {q.type === 'essay' &&
                              (typeof q.correctAnswer === 'string' && q.correctAnswer.trim()) && (
                                <span className="text-[10px] px-2 py-0.5 rounded bg-[#FAF0E4] text-[#8A5832] border border-[#E0CEBA] font-bold">
                                  ✓ إجابة نموذجية مرفقة
                                </span>
                              )}
                            {q.optionImages?.some(Boolean) && (
                              <span className="text-[10px] px-2 py-0.5 rounded bg-[#FAF0E4] text-[#8A5832] border border-[#E0CEBA] font-bold">
                                صور بالخيارات ({q.optionImages.filter(Boolean).length})
                              </span>
                            )}
                            {(containsMathDelimiters(q.text) ||
                              q.options?.some(o => containsMathDelimiters(o)) ||
                              (typeof q.correctAnswer === 'string' &&
                                containsMathDelimiters(q.correctAnswer))) && (
                              <span className="text-[10px] px-2 py-0.5 rounded bg-[#EBF0F7] text-[#1E3A5F] border border-[#C6D5E8] font-bold">
                                معادلات رياضية
                              </span>
                            )}
                          </div>
                          <div className="text-[#2B180D] font-medium line-clamp-2 leading-relaxed">
                            <MathText text={q.text} />
                          </div>

                          {/* Option Images Mini-Strip */}
                          {q.optionImages?.some(Boolean) && (
                            <div className="flex flex-wrap items-center gap-1.5 mt-2">
                              {q.optionImages.map((oImg, oIdx) =>
                                oImg ? (
                                  <button
                                    key={`${q.id}-oimg-${oIdx}`}
                                    type="button"
                                    onClick={() =>
                                      setLightboxImage({
                                        id: `card-oimg-${q.id}-${oIdx}`,
                                        url: oImg,
                                        caption: `صورة الخيار (${String.fromCharCode(65 + oIdx)}) - س ${idx + 1}`
                                      })
                                    }
                                    className="flex items-center gap-1 px-1.5 py-1 rounded-lg border border-[#E0CEBA] bg-[#FAF7F2] hover:border-[#8A5832] cursor-pointer"
                                    title={`معاينة صورة الخيار ${String.fromCharCode(65 + oIdx)}`}
                                  >
                                    <span className="text-[10px] font-bold text-[#8A5832]">
                                      {String.fromCharCode(65 + oIdx)}:
                                    </span>
                                    <img
                                      src={oImg}
                                      alt={`صورة الخيار ${String.fromCharCode(65 + oIdx)}`}
                                      className="w-8 h-6 object-contain rounded"
                                    />
                                  </button>
                                ) : null
                              )}
                            </div>
                          )}

                          {/* Question Images Thumbnails Strip */}
                          {qImgs.length > 0 && (
                            <div className="flex flex-wrap items-center gap-2 mt-2.5">
                              {qImgs.map(img => (
                                <div
                                  key={img.id}
                                  className="group relative w-20 h-14 rounded-xl overflow-hidden border border-[#D8C7B5] bg-[#FAF7F2] shrink-0"
                                >
                                  <img
                                    src={img.url}
                                    alt={img.caption || `صورة سؤال ${idx + 1}`}
                                    className="w-full h-full object-contain cursor-pointer"
                                    onClick={() => setLightboxImage(img)}
                                  />
                                  <button
                                    type="button"
                                    onClick={() => setLightboxImage(img)}
                                    title="تكبير الصورة"
                                    className="absolute bottom-0.5 right-0.5 p-0.5 rounded bg-black/55 text-white opacity-0 group-hover:opacity-100 transition-opacity cursor-pointer"
                                  >
                                    <ZoomIn className="w-3 h-3" />
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => handleRemoveImageFromExistingQuestion(q.id, img.id)}
                                    title="حذف الصورة"
                                    className="absolute top-0.5 left-0.5 p-0.5 rounded bg-rose-600 text-white opacity-0 group-hover:opacity-100 transition-opacity cursor-pointer"
                                  >
                                    <X className="w-3 h-3" />
                                  </button>
                                </div>
                              ))}
                            </div>
                          )}
                        </div>

                        {/* Card Actions: Quick Upload Image, Edit Question, Delete */}
                        <div className="flex items-center gap-1 shrink-0">
                          <label
                            htmlFor={`quick-img-upload-${q.id}`}
                            className="px-2.5 py-1.5 rounded-lg bg-[#FAF0E4] hover:bg-[#F2E0CE] text-[#8A5832] border border-[#E0CEBA] text-[11px] font-bold flex items-center gap-1 cursor-pointer transition-colors"
                            title="رفع صورة من الجهاز لهذا السؤال مباشرة"
                          >
                            {isCardUploading ? (
                              <Loader2 className="w-3.5 h-3.5 animate-spin" />
                            ) : (
                              <ImagePlus className="w-3.5 h-3.5" />
                            )}
                            <span className="hidden sm:inline">
                              {qImgs.length > 0 ? '+ صورة يدوياً' : 'رفع صورة يدوياً'}
                            </span>
                            <input
                              type="file"
                              id={`quick-img-upload-${q.id}`}
                              accept="image/*"
                              multiple
                              onChange={e => {
                                handleAttachImagesToExistingQuestion(q.id, e.target.files);
                                e.target.value = '';
                              }}
                              className="hidden"
                            />
                          </label>

                          <button
                            type="button"
                            onClick={() => handleStartEditQuestion(q)}
                            className="p-1.5 text-[#3E2718] hover:bg-[#EFE4D6] rounded-lg cursor-pointer transition-colors"
                            title="تعديل نص وخيارات وصور هذا السؤال"
                          >
                            <Edit2 className="w-4 h-4" />
                          </button>

                          <button
                            type="button"
                            onClick={() => handleDeleteQuestion(q.id)}
                            className="p-1.5 text-rose-600 hover:text-rose-800 rounded-lg hover:bg-rose-50 cursor-pointer transition-colors"
                            title="حذف هذا السؤال"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* Question Builder / Editor Form Card (Supports Paste Ctrl+V!) */}
              <div
                ref={questionFormRef}
                onPaste={handlePasteQuestionImage}
                className={`p-5 rounded-2xl border space-y-3.5 transition-all ${
                  editingQuestionId
                    ? 'bg-[#FFF9F1] border-[#8A5832] shadow-md'
                    : 'bg-[#F9F6F0] border-[#DDD0C0]'
                }`}
              >
                <div className="font-bold text-[#2B180D] flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-[#E6DACD]">
                  <div className="flex items-center gap-2">
                    <span>
                      {editingQuestionId
                        ? 'تعديل السؤال المحدد وإدارة صوره وخياراته'
                        : !hasSelectedQuestionType
                        ? '+ تصميم سؤال جديد: الخطوة (1) اختر نوع السؤال قبل الإدخال'
                        : `+ كتابة سؤال جديد (${
                            qType === 'mcq'
                              ? 'اختيار من متعدد'
                              : qType === 'true_false'
                              ? 'صواب / خطأ'
                              : 'سؤال مقالي'
                          })`}
                    </span>
                    {editingQuestionId && (
                      <button
                        type="button"
                        onClick={resetQuestionDraft}
                        className="text-[11px] px-2.5 py-0.5 rounded-lg bg-[#EDE3D6] hover:bg-[#E0D4C5] text-[#5C3A21] cursor-pointer"
                      >
                        إلغاء التعديل
                      </button>
                    )}
                  </div>

                  {hasSelectedQuestionType && (
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="text-[10px] text-[#7A6354] font-semibold">نوع السؤال:</span>
                      <button
                        type="button"
                        onClick={() => handleSelectQuestionType('mcq')}
                        className={`px-2.5 py-1 rounded-lg text-[11px] font-bold cursor-pointer transition-all ${
                          qType === 'mcq'
                            ? 'bg-[#3E2718] text-[#FAF7F2]'
                            : 'bg-[#EDE3D6] text-[#6D5545] hover:text-[#2B180D]'
                        }`}
                      >
                        اختيار من متعدد
                      </button>
                      <button
                        type="button"
                        onClick={() => handleSelectQuestionType('true_false')}
                        className={`px-2.5 py-1 rounded-lg text-[11px] font-bold cursor-pointer transition-all ${
                          qType === 'true_false'
                            ? 'bg-[#3E2718] text-[#FAF7F2]'
                            : 'bg-[#EDE3D6] text-[#6D5545] hover:text-[#2B180D]'
                        }`}
                      >
                        صواب / خطأ
                      </button>
                      <button
                        type="button"
                        onClick={() => handleSelectQuestionType('essay')}
                        className={`px-2.5 py-1 rounded-lg text-[11px] font-bold cursor-pointer transition-all ${
                          qType === 'essay'
                            ? 'bg-[#3E2718] text-[#FAF7F2]'
                            : 'bg-[#EDE3D6] text-[#6D5545] hover:text-[#2B180D]'
                        }`}
                      >
                        سؤال مقالي
                      </button>
                      {!editingQuestionId && (
                        <button
                          type="button"
                          onClick={() => setHasSelectedQuestionType(false)}
                          className="px-2.5 py-1 rounded-lg bg-white hover:bg-[#EFE4D6] border border-[#D8C7B5] text-[#8A5832] text-[10px] font-bold flex items-center gap-1 cursor-pointer"
                          title="العودة لاختيار نوع السؤال"
                        >
                          <RefreshCw className="w-3 h-3" />
                          <span>تغيير النوع</span>
                        </button>
                      )}
                    </div>
                  )}
                </div>

                {/* Mandatory Question-Type Selection Prompt Before Entry */}
                {!hasSelectedQuestionType ? (
                  <div className="py-4 space-y-3">
                    <div className="text-center space-y-1">
                      <p className="text-xs sm:text-sm font-bold text-[#2B180D]">
                        يرجى اختيار نوع السؤال أولاً للبدء في إدخال نصه وإعداداته:
                      </p>
                      <p className="text-[11px] text-[#7A6354]">
                        سيتم فتح نموذج الإدخال المخصص فور اختيار أحد الأنواع الثلاثة التالية
                      </p>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                      <button
                        type="button"
                        onClick={() => handleSelectQuestionType('mcq')}
                        className="p-4 rounded-2xl bg-white hover:bg-[#FAF0E4] border border-[#D8C7B5] hover:border-[#8A5832] text-right transition-all cursor-pointer shadow-xs group space-y-2"
                      >
                        <div className="flex items-center justify-between">
                          <div className="p-2 rounded-xl bg-[#EFE4D6] text-[#8A5832] group-hover:bg-[#3E2718] group-hover:text-[#E2B77D] transition-colors">
                            <ListChecks className="w-5 h-5" />
                          </div>
                          <span className="text-[10px] font-bold text-[#3A5A40]">تصحيح تلقائي</span>
                        </div>
                        <div className="font-black text-sm text-[#2B180D]">
                          1. اختيار من متعدد
                        </div>
                        <p className="text-[11px] text-[#6B5344] leading-relaxed">
                          سؤال يتضمن من 2 إلى 6 خيارات مع دعم المعادلات وإرفاق صور لكل خيار.
                        </p>
                      </button>

                      <button
                        type="button"
                        onClick={() => handleSelectQuestionType('true_false')}
                        className="p-4 rounded-2xl bg-white hover:bg-[#EBF3EC] border border-[#D8C7B5] hover:border-[#3A5A40] text-right transition-all cursor-pointer shadow-xs group space-y-2"
                      >
                        <div className="flex items-center justify-between">
                          <div className="p-2 rounded-xl bg-[#EBF3EC] text-[#3A5A40] group-hover:bg-[#3A5A40] group-hover:text-white transition-colors">
                            <CheckSquare className="w-5 h-5" />
                          </div>
                          <span className="text-[10px] font-bold text-[#3A5A40]">تصحيح تلقائي</span>
                        </div>
                        <div className="font-black text-sm text-[#2B180D]">
                          2. سؤال صواب وخطأ
                        </div>
                        <p className="text-[11px] text-[#6B5344] leading-relaxed">
                          عبارة يُجاب عنها بـ (صواب) أو (خطأ) مع دعم الصور التوضيحية والمعادلات.
                        </p>
                      </button>

                      <button
                        type="button"
                        onClick={() => handleSelectQuestionType('essay')}
                        className="p-4 rounded-2xl bg-white hover:bg-[#EBF0F7] border border-[#D8C7B5] hover:border-[#1E3A5F] text-right transition-all cursor-pointer shadow-xs group space-y-2"
                      >
                        <div className="flex items-center justify-between">
                          <div className="p-2 rounded-xl bg-[#EBF0F7] text-[#1E3A5F] group-hover:bg-[#1E3A5F] group-hover:text-white transition-colors">
                            <FileText className="w-5 h-5" />
                          </div>
                          <span className="text-[10px] font-bold text-[#1E3A5F]">تصحيح ذاتي أو يدوي</span>
                        </div>
                        <div className="font-black text-sm text-[#2B180D]">
                          3. سؤال مقالي (إجابة مفتوحة)
                        </div>
                        <p className="text-[11px] text-[#6B5344] leading-relaxed">
                          يدعم التصحيح الذاتي التلقائي بالكمبيوتر أو التصحيح اليدوي بواسطة المدرب مع نموذج الإجابة.
                        </p>
                      </button>
                    </div>
                  </div>
                ) : (
                  <>
                <div className="space-y-2">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <label className="block text-[#4B3425] font-bold">
                      نص السؤال * <span className="text-[10px] font-normal text-[#7A6354]">(يدعم المعادلات الرياضية والعمليات الحسابية)</span>
                    </label>

                    <div className="flex flex-wrap items-center gap-1.5">
                      {[
                        { label: '+', snippet: '$+$' },
                        { label: '−', snippet: '$-$' },
                        { label: '×', snippet: '$\\times$' },
                        { label: '÷', snippet: '$\\div$' },
                        { label: '=', snippet: '$=$' },
                        { label: 'كسر', snippet: '$\\frac{a}{b}$' },
                        { label: 'جذر', snippet: '$\\sqrt{x}$' },
                        { label: 'أس', snippet: '$x^{2}$' }
                      ].map(qBtn => (
                        <button
                          key={qBtn.label}
                          type="button"
                          onClick={() =>
                            insertIntoTextAtCursor(
                              qText,
                              qBtn.snippet,
                              questionTextareaRef.current,
                              setQText
                            )
                          }
                          className="px-2 py-1 rounded-lg bg-white hover:bg-[#EFE4D6] border border-[#D8C7B5] text-[11px] font-bold text-[#3E2718] cursor-pointer"
                          title={`إدراج ${qBtn.label}`}
                        >
                          {qBtn.label}
                        </button>
                      ))}

                      <button
                        type="button"
                        onClick={() => setMathTarget({ kind: 'question' })}
                        className="px-3 py-1 rounded-lg bg-[#3E2718] hover:bg-[#2B1B10] text-[#FAF7F2] text-[11px] font-bold flex items-center gap-1 cursor-pointer shadow-xs"
                      >
                        <Sigma className="w-3.5 h-3.5 text-[#E2B77D]" />
                        <span>إدراج معادلة / عملية حسابية</span>
                      </button>
                    </div>
                  </div>

                  <textarea
                    ref={questionTextareaRef}
                    rows={3}
                    placeholder="اكتب صيغة السؤال الهندسية أو الرياضية هنا... يمكنك إدراج معادلات أو كتابة $...$ أو لصق لقطة شاشة بضغط Ctrl+V"
                    value={qText}
                    onChange={e => setQText(e.target.value)}
                    className="w-full px-3 py-2 bg-white border border-[#D8C7B5] rounded-xl text-[#2B180D] text-xs focus:outline-none focus:border-[#8A5832]"
                  />

                  {containsMathDelimiters(qText) && (
                    <div className="p-3 rounded-xl bg-white border border-[#D8C7B5] space-y-1">
                      <div className="text-[10px] font-bold text-[#8A5832]">
                        معاينة نص السؤال والمعادلات الرياضية:
                      </div>
                      <div className="text-xs sm:text-sm font-bold text-[#2B180D]">
                        <MathText text={qText} />
                      </div>
                    </div>
                  )}
                </div>

                {/* Enhanced Multi-Image Upload Section (Device + Drag&Drop + Paste + URL) */}
                <div className="bg-[#FAF7F2] p-4 rounded-2xl border border-[#D8C7B5] space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <div className="p-1.5 rounded-lg bg-[#EFE4D6] text-[#8A5832]">
                        <ImageIcon className="w-4 h-4" />
                      </div>
                      <div>
                        <span className="font-bold text-[#3E2718] block text-xs">
                          صور ومخططات السؤال ({qImages.length} مرفقة)
                        </span>
                        <span className="text-[10px] text-[#7A6354]">
                          ارفع صورة أو أكثر من جهازك، أو اسحبها هنا، أو الصق لقطة شاشة (Ctrl+V)
                        </span>
                      </div>
                    </div>

                    {qImages.length > 0 && (
                      <button
                        type="button"
                        onClick={() => {
                          setQImages([]);
                          setImageUploadFeedback('');
                        }}
                        className="text-[11px] text-rose-700 hover:text-rose-900 font-bold cursor-pointer"
                      >
                        حذف كافة الصور
                      </button>
                    )}
                  </div>

                  {/* Drag & Drop Zone */}
                  <div
                    onDragOver={e => {
                      e.preventDefault();
                      e.stopPropagation();
                      setIsDraggingImage(true);
                    }}
                    onDragLeave={e => {
                      e.preventDefault();
                      e.stopPropagation();
                      setIsDraggingImage(false);
                    }}
                    onDrop={handleDropQuestionImage}
                  >
                    <label
                      htmlFor="device-question-image-file"
                      className={`border-2 border-dashed rounded-2xl p-4 flex flex-col items-center justify-center gap-2 cursor-pointer transition-all group ${
                        isDraggingImage
                          ? 'border-[#8A5832] bg-[#EFE4D6] scale-[1.01]'
                          : 'border-[#CBB7A2] hover:border-[#8A5832] bg-[#F4EDE4] hover:bg-[#EFE4D6]'
                      }`}
                    >
                      <input
                        type="file"
                        accept="image/png,image/jpeg,image/webp,image/gif,image/svg+xml"
                        multiple
                        onChange={handleDeviceImageUpload}
                        className="hidden"
                        id="device-question-image-file"
                      />
                      <div className="w-10 h-10 rounded-full bg-[#E5D7C7] group-hover:bg-[#8A5832] group-hover:text-white text-[#5C3A21] flex items-center justify-center transition-colors">
                        {isProcessingImage ? (
                          <Loader2 className="w-5 h-5 animate-spin" />
                        ) : (
                          <Upload className="w-5 h-5" />
                        )}
                      </div>
                      <div className="text-center">
                        <span className="text-xs font-bold text-[#3E2718] group-hover:text-[#8A5832] block">
                          {isProcessingImage
                            ? 'جاري معالجة وضغط الصور تلقائياً...'
                            : isDraggingImage
                            ? 'أفلت الصور هنا لإرفاقها بالسؤال'
                            : 'اضغط لاختيار صورة أو عدة صور من جهازك (أو اسحب وأفلت هنا)'}
                        </span>
                        <span className="text-[10px] text-[#7A6354] mt-0.5 flex items-center justify-center gap-2">
                          <span>PNG, JPG, WebP, GIF حتى 15 ميجابايت</span>
                          <span>•</span>
                          <span className="inline-flex items-center gap-1 text-[#8A5832] font-semibold">
                            <ClipboardPaste className="w-3 h-3" />
                            <span>يدعم اللصق المباشر Ctrl+V</span>
                          </span>
                        </span>
                      </div>
                    </label>
                  </div>

                  {/* External URL Adder */}
                  <div className="flex items-center gap-2 text-[11px]">
                    <div className="relative flex-1">
                      <Link2 className="w-3.5 h-3.5 text-[#8A7363] absolute right-3 top-2.5" />
                      <input
                        type="url"
                        placeholder="أو ضع رابط صورة خارجي مباشر (https://...)..."
                        value={qExternalImageInput}
                        onChange={e => setQExternalImageInput(e.target.value)}
                        onKeyDown={e => {
                          if (e.key === 'Enter') {
                            e.preventDefault();
                            handleAddExternalImageUrl();
                          }
                        }}
                        className="w-full pl-3 pr-9 py-2 bg-white border border-[#D8C7B5] rounded-xl text-[#2B180D] text-xs focus:outline-none focus:border-[#8A5832]"
                      />
                    </div>
                    <button
                      type="button"
                      onClick={handleAddExternalImageUrl}
                      className="px-3.5 py-2 rounded-xl bg-[#EDE3D6] hover:bg-[#E0D4C5] text-[#3E2718] font-bold text-xs cursor-pointer transition-colors shrink-0"
                    >
                      إضافة الرابط
                    </button>
                  </div>

                  {/* Feedback / Errors */}
                  {imageUploadError && (
                    <div className="p-2.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-[11px] flex items-center gap-2">
                      <AlertCircle className="w-4 h-4 text-rose-600 shrink-0" />
                      <span>{imageUploadError}</span>
                    </div>
                  )}

                  {imageUploadFeedback && (
                    <div className="p-2 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-[11px] flex items-center gap-2">
                      <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                      <span>{imageUploadFeedback}</span>
                    </div>
                  )}

                  {/* Attached Images Gallery for Current Question */}
                  {qImages.length > 0 && (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
                      {qImages.map((img, imgIdx) => (
                        <div
                          key={img.id}
                          className="p-3 bg-white rounded-2xl border border-[#D8C7B5] flex items-start gap-3 shadow-xs"
                        >
                          <div className="relative w-24 h-20 shrink-0 rounded-xl overflow-hidden border border-[#D8C7B5] bg-[#FAF7F2] group">
                            <img
                              src={img.url}
                              alt={img.caption || `صورة ${imgIdx + 1}`}
                              className="w-full h-full object-contain cursor-pointer"
                              onClick={() => setLightboxImage(img)}
                            />
                            <button
                              type="button"
                              onClick={() => setLightboxImage(img)}
                              title="معاينة بالحجم الكامل"
                              className="absolute bottom-1 right-1 p-1 rounded-md bg-black/60 text-white opacity-0 group-hover:opacity-100 transition-opacity cursor-pointer"
                            >
                              <ZoomIn className="w-3 h-3" />
                            </button>
                          </div>

                          <div className="flex-1 min-w-0 space-y-1.5">
                            <div className="flex items-center justify-between gap-1">
                              <span className="text-[11px] font-bold text-[#3A5A40] flex items-center gap-1">
                                <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                                <span>صورة {imgIdx + 1}</span>
                                {img.sizeKB && (
                                  <span className="text-[10px] text-[#7A6354] font-normal">
                                    ({img.sizeKB} KB)
                                  </span>
                                )}
                              </span>
                              <button
                                type="button"
                                onClick={() => handleRemoveDraftImage(img.id)}
                                className="p-1 text-rose-600 hover:bg-rose-50 rounded-lg cursor-pointer"
                                title="إزالة الصورة"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </div>

                            <input
                              type="text"
                              placeholder="تسمية توضيحية (مثال: قطاع إنشائي)"
                              value={img.caption || ''}
                              onChange={e =>
                                handleUpdateDraftImageCaption(img.id, e.target.value)
                              }
                              className="w-full px-2.5 py-1.5 bg-[#FAF7F2] border border-[#DDD0C0] rounded-lg text-[11px] text-[#2B180D] focus:outline-none focus:border-[#8A5832]"
                            />
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                {/* Options for MCQ with Full Controls & Per-Option Images */}
                {qType === 'mcq' && (
                  <div className="bg-[#FAF7F2] p-4 rounded-2xl border border-[#D8C7B5] space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <label className="block text-[#2B180D] font-bold text-xs">
                          ضبط خيارات الإجابة وتحديد الخيار الصحيح وإرفاق صور لكل إجابة:
                        </label>
                        <span className="text-[10px] text-[#7A6354]">
                          يمكنك إضافة حتى 6 خيارات، إعادة ترتيبها، حذف غير المطلوب، تعيين الإجابة الصحيحة، ورفع صورة لكل خيار.
                        </span>
                      </div>

                      <div className="flex items-center gap-2">
                        {qOptions.length < 6 && (
                          <button
                            type="button"
                            onClick={handleAddMcqOption}
                            className="px-3 py-1.5 rounded-xl bg-[#3E2718] hover:bg-[#2B1B10] text-[#FAF7F2] font-bold text-[11px] flex items-center gap-1 cursor-pointer shadow-xs"
                          >
                            <Plus className="w-3.5 h-3.5 text-[#E2B77D]" />
                            <span>إضافة خيار</span>
                          </button>
                        )}
                      </div>
                    </div>

                    {/* Active Correct Answer Summary Bar */}
                    <div className="px-3 py-2 rounded-xl bg-[#EBF3EC] border border-[#C5DEC9] text-[#2C4A32] text-[11px] font-bold flex items-center gap-2">
                      <CheckCircle2 className="w-4 h-4 text-[#3A5A40] shrink-0" />
                      <span className="flex flex-wrap items-center gap-1">
                        <span>الخيار الصحيح المحدد حالياً:</span>
                        <strong className="underline">
                          ({String.fromCharCode(65 + qCorrectAnswer)}){' '}
                          {qOptions[qCorrectAnswer]?.trim() ? (
                            <MathText text={qOptions[qCorrectAnswer].trim()} />
                          ) : (
                            `الخيار ${qCorrectAnswer + 1}`
                          )}
                        </strong>
                      </span>
                    </div>

                    <div className="space-y-2.5">
                      {qOptions.map((opt, oIdx) => {
                        const isCorrect = qCorrectAnswer === oIdx;
                        const optImg = qOptionImages[oIdx]?.trim() || '';
                        const isOptUploading = uploadingOptionIdx === oIdx;
                        const isUrlOpen = optionUrlInputIdx === oIdx;
                        const isOptDragging = draggingOptionIdx === oIdx;
                        const hasMath = containsMathDelimiters(opt);

                        return (
                          <div
                            key={oIdx}
                            onDragOver={e => {
                              e.preventDefault();
                              e.stopPropagation();
                              setDraggingOptionIdx(oIdx);
                            }}
                            onDragLeave={e => {
                              e.preventDefault();
                              e.stopPropagation();
                              setDraggingOptionIdx(prev => (prev === oIdx ? null : prev));
                            }}
                            onDrop={e => handleDropOptionImage(oIdx, e)}
                            onPaste={e => handlePasteOptionImage(oIdx, e)}
                            className={`p-3 rounded-2xl border transition-all space-y-2.5 ${
                              isOptDragging
                                ? 'bg-[#EFE4D6] border-[#8A5832] ring-2 ring-[#8A5832]/30'
                                : isCorrect
                                ? 'bg-[#EBF3EC]/65 border-[#588157] ring-1 ring-[#588157]/30'
                                : 'bg-white border-[#D8C7B5]'
                            }`}
                          >
                            {/* Row 1: Select Correct + Text Input + Reorder/Delete */}
                            <div className="flex flex-wrap sm:flex-nowrap items-center gap-2">
                              <button
                                type="button"
                                onClick={() => setQCorrectAnswer(oIdx)}
                                className={`px-2.5 py-1.5 rounded-xl text-[11px] font-bold flex items-center gap-1.5 cursor-pointer shrink-0 transition-all border ${
                                  isCorrect
                                    ? 'bg-[#3A5A40] border-[#3A5A40] text-white shadow-xs'
                                    : 'bg-[#FAF7F2] border-[#D8C7B5] text-[#5C4535] hover:border-[#588157] hover:text-[#3A5A40]'
                                }`}
                                title="تحديد هذا الخيار كإجابة صحيحة"
                              >
                                <span
                                  className={`w-4 h-4 rounded-full flex items-center justify-center text-[10px] font-black ${
                                    isCorrect
                                      ? 'bg-white text-[#3A5A40]'
                                      : 'bg-[#EDE3D6] text-[#5C4535]'
                                  }`}
                                >
                                  {isCorrect ? '✓' : String.fromCharCode(65 + oIdx)}
                                </span>
                                <span>{isCorrect ? 'إجابة صحيحة' : 'تحديد كصحيح'}</span>
                              </button>

                              <input
                                ref={el => {
                                  optionInputRefs.current[oIdx] = el;
                                }}
                                type="text"
                                value={opt}
                                onChange={e => {
                                  const newOpts = [...qOptions];
                                  newOpts[oIdx] = e.target.value;
                                  setQOptions(newOpts);
                                }}
                                placeholder={`اكتب نص الإجابة (${String.fromCharCode(65 + oIdx)}) أو معادلة...`}
                                className="flex-1 min-w-[160px] px-3 py-1.5 bg-white border border-[#D8C7B5] rounded-xl text-xs text-[#2B180D] focus:outline-none focus:border-[#8A5832]"
                              />

                              <div className="flex items-center gap-1 shrink-0">
                                <button
                                  type="button"
                                  disabled={oIdx === 0}
                                  onClick={() => handleMoveMcqOption(oIdx, -1)}
                                  className="p-1.5 rounded-lg bg-[#FAF7F2] hover:bg-[#EFE4D6] disabled:opacity-35 text-[#5C4535] border border-[#E0D5C7] cursor-pointer"
                                  title="نقل الخيار للأعلى"
                                >
                                  <ArrowUp className="w-3.5 h-3.5" />
                                </button>
                                <button
                                  type="button"
                                  disabled={oIdx === qOptions.length - 1}
                                  onClick={() => handleMoveMcqOption(oIdx, 1)}
                                  className="p-1.5 rounded-lg bg-[#FAF7F2] hover:bg-[#EFE4D6] disabled:opacity-35 text-[#5C4535] border border-[#E0D5C7] cursor-pointer"
                                  title="نقل الخيار للأسفل"
                                >
                                  <ArrowDown className="w-3.5 h-3.5" />
                                </button>
                                {qOptions.length > 2 && (
                                  <button
                                    type="button"
                                    onClick={() => handleRemoveMcqOption(oIdx)}
                                    className="p-1.5 rounded-lg text-rose-600 hover:bg-rose-50 border border-transparent hover:border-rose-200 cursor-pointer"
                                    title="حذف هذا الخيار"
                                  >
                                    <Trash2 className="w-3.5 h-3.5" />
                                  </button>
                                )}
                              </div>
                            </div>

                            {/* Live Math Preview for This Option */}
                            {hasMath && (
                              <div className="px-3 py-1.5 rounded-xl bg-[#FAF7F2] border border-[#E6DACD] flex items-center gap-2 text-xs text-[#2B180D]">
                                <span className="text-[10px] font-bold text-[#8A5832] shrink-0">
                                  معاينة الإجابة:
                                </span>
                                <MathText text={opt} className="font-semibold" />
                              </div>
                            )}

                            {/* Row 2: Attach Image (Device / Drop / Paste / URL) & Insert Math Equation */}
                            <div className="flex flex-wrap items-center justify-between gap-2 pt-1.5 border-t border-[#EFE6DC]">
                              <div className="flex flex-wrap items-center gap-1.5">
                                <label
                                  htmlFor={`opt-img-upload-${oIdx}`}
                                  className="px-2.5 py-1 rounded-lg bg-[#FAF0E4] hover:bg-[#F2E0CE] text-[#8A5832] border border-[#E0CEBA] text-[11px] font-bold flex items-center gap-1.5 cursor-pointer transition-colors"
                                  title="يمكنك أيضاً سحب صورة وإفلاتها هنا أو لصقها بضغط Ctrl+V"
                                >
                                  {isOptUploading ? (
                                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                                  ) : (
                                    <ImagePlus className="w-3.5 h-3.5" />
                                  )}
                                  <span>{optImg ? 'تغيير صورة الإجابة' : 'رفع صورة للإجابة'}</span>
                                  <input
                                    type="file"
                                    id={`opt-img-upload-${oIdx}`}
                                    accept="image/png,image/jpeg,image/webp,image/gif,image/svg+xml"
                                    onChange={e => {
                                      handleUploadOptionImage(oIdx, e.target.files);
                                      e.target.value = '';
                                    }}
                                    className="hidden"
                                  />
                                </label>

                                <button
                                  type="button"
                                  onClick={() => {
                                    if (isUrlOpen) {
                                      setOptionUrlInputIdx(null);
                                      setOptionUrlInputVal('');
                                    } else {
                                      setOptionUrlInputIdx(oIdx);
                                      setOptionUrlInputVal(optImg.startsWith('http') ? optImg : '');
                                    }
                                  }}
                                  className="px-2.5 py-1 rounded-lg bg-[#F4EDE4] hover:bg-[#EAE0D4] text-[#5C4535] border border-[#DDD0C0] text-[11px] font-bold flex items-center gap-1 cursor-pointer"
                                >
                                  <Link2 className="w-3 h-3" />
                                  <span>رابط صورة</span>
                                </button>

                                <button
                                  type="button"
                                  onClick={() => setMathTarget({ kind: 'option', idx: oIdx })}
                                  className="px-2.5 py-1 rounded-lg bg-[#EBF0F7] hover:bg-[#DCE6F3] text-[#1E3A5F] border border-[#C6D5E8] text-[11px] font-bold flex items-center gap-1 cursor-pointer"
                                  title="إدراج معادلة رياضية أو عملية حسابية في هذا الخيار"
                                >
                                  <Sigma className="w-3 h-3" />
                                  <span>معادلة رياضية</span>
                                </button>

                                <span className="text-[10px] text-[#8A7363] hidden md:inline">
                                  (يدعم السحب والإفلات أو Ctrl+V)
                                </span>
                              </div>

                              {optImg && (
                                <div className="flex items-center gap-2">
                                  <div
                                    onClick={() =>
                                      setLightboxImage({
                                        id: `draft-opt-img-${oIdx}`,
                                        url: optImg,
                                        caption: `صورة الخيار (${String.fromCharCode(65 + oIdx)}): ${opt}`
                                      })
                                    }
                                    className="relative w-16 h-12 rounded-lg overflow-hidden border border-[#D8C7B5] bg-[#FAF7F2] cursor-zoom-in group"
                                    title="اضغط لمعاينة صورة الإجابة"
                                  >
                                    <img
                                      src={optImg}
                                      alt={`صورة الخيار ${oIdx + 1}`}
                                      className="w-full h-full object-contain"
                                    />
                                  </div>
                                  <button
                                    type="button"
                                    onClick={() => handleRemoveOptionImage(oIdx)}
                                    className="p-1 rounded-lg text-rose-600 hover:bg-rose-50 cursor-pointer"
                                    title="إزالة صورة الإجابة"
                                  >
                                    <X className="w-3.5 h-3.5" />
                                  </button>
                                </div>
                              )}
                            </div>

                            {isUrlOpen && (
                              <div className="flex items-center gap-2 pt-1">
                                <input
                                  type="url"
                                  placeholder="https://example.com/answer-diagram.png"
                                  value={optionUrlInputVal}
                                  onChange={e => setOptionUrlInputVal(e.target.value)}
                                  onKeyDown={e => {
                                    if (e.key === 'Enter') {
                                      e.preventDefault();
                                      handleSaveOptionExternalUrl(oIdx);
                                    }
                                  }}
                                  className="flex-1 px-2.5 py-1.5 bg-white border border-[#D8C7B5] rounded-lg text-[11px] text-[#2B180D] focus:outline-none focus:border-[#8A5832]"
                                />
                                <button
                                  type="button"
                                  onClick={() => handleSaveOptionExternalUrl(oIdx)}
                                  className="px-3 py-1.5 rounded-lg bg-[#3E2718] text-white text-[11px] font-bold cursor-pointer"
                                >
                                  اعتماد
                                </button>
                              </div>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}

                {/* Options for True/False with Optional Per-Option Images */}
                {qType === 'true_false' && (
                  <div className="bg-[#FAF7F2] p-4 rounded-2xl border border-[#D8C7B5] space-y-3">
                    <label className="block text-[#2B180D] font-bold text-xs">
                      تحديد الإجابة الصحيحة (صواب / خطأ) مع إمكانية إرفاق صورة لكل خيار:
                    </label>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      {[
                        { idx: 0, label: 'صواب', textClass: 'text-[#3A5A40]' },
                        { idx: 1, label: 'خطأ', textClass: 'text-rose-700' }
                      ].map(tf => {
                        const isSelected = qCorrectAnswer === tf.idx;
                        const tfImg = qOptionImages[tf.idx]?.trim() || '';
                        const isTfUrlOpen = optionUrlInputIdx === tf.idx;
                        const isTfDragging = draggingOptionIdx === tf.idx;
                        return (
                          <div
                            key={tf.idx}
                            onDragOver={e => {
                              e.preventDefault();
                              e.stopPropagation();
                              setDraggingOptionIdx(tf.idx);
                            }}
                            onDragLeave={e => {
                              e.preventDefault();
                              e.stopPropagation();
                              setDraggingOptionIdx(prev => (prev === tf.idx ? null : prev));
                            }}
                            onDrop={e => handleDropOptionImage(tf.idx, e)}
                            onPaste={e => handlePasteOptionImage(tf.idx, e)}
                            className={`p-3 rounded-2xl border transition-all space-y-2 ${
                              isTfDragging
                                ? 'bg-[#EFE4D6] border-[#8A5832] ring-2 ring-[#8A5832]/30'
                                : isSelected
                                ? 'bg-[#EBF3EC]/65 border-[#588157] ring-1 ring-[#588157]/30'
                                : 'bg-white border-[#D8C7B5]'
                            }`}
                          >
                            <div className="flex items-center justify-between">
                              <label className="flex items-center gap-2 cursor-pointer">
                                <input
                                  type="radio"
                                  name="tfOption"
                                  checked={isSelected}
                                  onChange={() => setQCorrectAnswer(tf.idx)}
                                  className="accent-[#3A5A40] cursor-pointer"
                                />
                                <span className={`font-bold text-xs ${tf.textClass}`}>{tf.label}</span>
                              </label>
                              {isSelected && (
                                <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-[#3A5A40] text-white">
                                  الإجابة الصحيحة ✓
                                </span>
                              )}
                            </div>

                            <div className="flex flex-wrap items-center justify-between gap-2 pt-1 border-t border-[#EFE6DC]">
                              <div className="flex items-center gap-1.5">
                                <label
                                  htmlFor={`tf-img-upload-${tf.idx}`}
                                  className="px-2.5 py-1 rounded-lg bg-[#FAF0E4] hover:bg-[#F2E0CE] text-[#8A5832] border border-[#E0CEBA] text-[11px] font-bold flex items-center gap-1 cursor-pointer"
                                >
                                  {uploadingOptionIdx === tf.idx ? (
                                    <Loader2 className="w-3 h-3 animate-spin" />
                                  ) : (
                                    <ImagePlus className="w-3 h-3" />
                                  )}
                                  <span>{tfImg ? 'تغيير الصورة' : 'صورة للخيار'}</span>
                                  <input
                                    type="file"
                                    id={`tf-img-upload-${tf.idx}`}
                                    accept="image/png,image/jpeg,image/webp,image/gif,image/svg+xml"
                                    onChange={e => {
                                      handleUploadOptionImage(tf.idx, e.target.files);
                                      e.target.value = '';
                                    }}
                                    className="hidden"
                                  />
                                </label>

                                <button
                                  type="button"
                                  onClick={() => {
                                    if (isTfUrlOpen) {
                                      setOptionUrlInputIdx(null);
                                      setOptionUrlInputVal('');
                                    } else {
                                      setOptionUrlInputIdx(tf.idx);
                                      setOptionUrlInputVal(tfImg.startsWith('http') ? tfImg : '');
                                    }
                                  }}
                                  className="px-2 py-1 rounded-lg bg-[#F4EDE4] hover:bg-[#EAE0D4] text-[#5C4535] border border-[#DDD0C0] text-[11px] font-bold flex items-center gap-1 cursor-pointer"
                                >
                                  <Link2 className="w-3 h-3" />
                                  <span>رابط</span>
                                </button>
                              </div>

                              {tfImg && (
                                <div className="flex items-center gap-1.5">
                                  <img
                                    src={tfImg}
                                    alt={tf.label}
                                    onClick={() =>
                                      setLightboxImage({
                                        id: `tf-opt-img-${tf.idx}`,
                                        url: tfImg,
                                        caption: `صورة خيار (${tf.label})`
                                      })
                                    }
                                    className="w-12 h-9 object-contain rounded-lg border border-[#D8C7B5] bg-white cursor-zoom-in"
                                  />
                                  <button
                                    type="button"
                                    onClick={() => handleRemoveOptionImage(tf.idx)}
                                    className="p-1 text-rose-600 hover:bg-rose-50 rounded-lg cursor-pointer"
                                    title="حذف الصورة"
                                  >
                                    <X className="w-3.5 h-3.5" />
                                  </button>
                                </div>
                              )}
                            </div>

                            {isTfUrlOpen && (
                              <div className="flex items-center gap-1.5 pt-1">
                                <input
                                  type="url"
                                  placeholder="https://..."
                                  value={optionUrlInputVal}
                                  onChange={e => setOptionUrlInputVal(e.target.value)}
                                  className="flex-1 px-2 py-1 bg-white border border-[#D8C7B5] rounded-lg text-[11px]"
                                />
                                <button
                                  type="button"
                                  onClick={() => handleSaveOptionExternalUrl(tf.idx)}
                                  className="px-2.5 py-1 rounded-lg bg-[#3E2718] text-white text-[11px] font-bold cursor-pointer"
                                >
                                  حفظ
                                </button>
                              </div>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}

                {/* Essay Question Grading Mode & Model Answer Section */}
                {qType === 'essay' && (
                  <div className="bg-[#FAF7F2] p-4 rounded-2xl border border-[#D8C7B5] space-y-3.5">
                    {/* Grading Mode Choice: Auto (Computer) vs Manual (Trainer) */}
                    <div className="space-y-2">
                      <label className="block text-[#2B180D] font-bold text-xs">
                        طريقة تصحيح السؤال المقالي واحتساب الدرجة *:
                      </label>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                        <button
                          type="button"
                          onClick={() => setQEssayGradingMode('auto')}
                          className={`p-3 rounded-2xl border text-right transition-all cursor-pointer flex items-start gap-2.5 ${
                            qEssayGradingMode === 'auto'
                              ? 'bg-[#EBF3EC] border-[#3A5A40] ring-1 ring-[#3A5A40]/30 shadow-xs'
                              : 'bg-white border-[#D8C7B5] hover:border-[#3A5A40]'
                          }`}
                        >
                          <div
                            className={`p-2 rounded-xl shrink-0 ${
                              qEssayGradingMode === 'auto'
                                ? 'bg-[#3A5A40] text-white'
                                : 'bg-[#EFE4D6] text-[#8A5832]'
                            }`}
                          >
                            <Cpu className="w-4 h-4" />
                          </div>
                          <div>
                            <div className="font-black text-xs text-[#2B180D]">
                              1. تصحيح ذاتي (تلقائي بالكمبيوتر)
                            </div>
                            <p className="text-[10px] text-[#5C4535] mt-0.5 leading-relaxed">
                              يقوم الكمبيوتر بمطابقة إجابة المتدرب مع الإجابة النموذجية واحتساب الدرجة تلقائياً فور تسليم الاختبار.
                            </p>
                          </div>
                        </button>

                        <button
                          type="button"
                          onClick={() => setQEssayGradingMode('manual')}
                          className={`p-3 rounded-2xl border text-right transition-all cursor-pointer flex items-start gap-2.5 ${
                            qEssayGradingMode === 'manual'
                              ? 'bg-[#EBF0F7] border-[#1E3A5F] ring-1 ring-[#1E3A5F]/30 shadow-xs'
                              : 'bg-white border-[#D8C7B5] hover:border-[#1E3A5F]'
                          }`}
                        >
                          <div
                            className={`p-2 rounded-xl shrink-0 ${
                              qEssayGradingMode === 'manual'
                                ? 'bg-[#1E3A5F] text-white'
                                : 'bg-[#EFE4D6] text-[#8A5832]'
                            }`}
                          >
                            <UserCheck className="w-4 h-4" />
                          </div>
                          <div>
                            <div className="font-black text-xs text-[#2B180D]">
                              2. تصحيح يدوي (بواسطة المدرب)
                            </div>
                            <p className="text-[10px] text-[#5C4535] mt-0.5 leading-relaxed">
                              يقوم المدرب بمراجعة الإجابة المقالية يدوياً وتقييمها ورصد الدرجة من قائمة النتائج.
                            </p>
                          </div>
                        </button>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-[#E6DACD]">
                      <div>
                        <label className="block text-[#2B180D] font-bold text-xs">
                          {qEssayGradingMode === 'auto'
                            ? 'الإجابة النموذجية المعتمدة للتصحيح الذاتي *'
                            : 'الإجابة النموذجية الإرشادية للمدرب (اختياري):'}
                        </label>
                        <span className="text-[10px] text-[#7A6354]">
                          {qEssayGradingMode === 'auto'
                            ? 'إلزامية للتصحيح التلقائي: افصل بين العناصر أو النقاط الرئيسية بفاصلة (،) أو سطر جديد لاحتساب الدرجة بدقة.'
                            : 'تظهر هذه الإجابة النموذجية للمدرب أثناء التصحيح اليدوي في تبويب النتائج.'}
                        </span>
                      </div>

                      <button
                        type="button"
                        onClick={() => setMathTarget({ kind: 'essay_model' })}
                        className="px-2.5 py-1 rounded-lg bg-[#EBF0F7] hover:bg-[#DCE6F3] text-[#1E3A5F] border border-[#C6D5E8] text-[11px] font-bold flex items-center gap-1 cursor-pointer"
                      >
                        <Sigma className="w-3.5 h-3.5" />
                        <span>إدراج معادلة في الإجابة النموذجية</span>
                      </button>
                    </div>

                    <textarea
                      ref={essayModelTextareaRef}
                      rows={3}
                      value={qEssayModelAnswer}
                      onChange={e => setQEssayModelAnswer(e.target.value)}
                      placeholder={
                        qEssayGradingMode === 'auto'
                          ? 'اكتب الإجابة النموذجية بدقة ليقوم الكمبيوتر بالمطابقة واحتساب الدرجة (مثال: العنصر الأول، العنصر الثاني، أو القيمة النهائية)...'
                          : 'اكتب عناصر الإجابة النموذجية أو خطوات الحل الرياضي المعتمدة لمساعدتك أثناء التصحيح...'
                      }
                      className="w-full px-3 py-2 bg-white border border-[#D8C7B5] rounded-xl text-xs text-[#2B180D] focus:outline-none focus:border-[#8A5832]"
                    />

                    {containsMathDelimiters(qEssayModelAnswer) && (
                      <div className="p-2.5 rounded-xl bg-white border border-[#E6DACD] text-xs text-[#2B180D]">
                        <span className="text-[10px] font-bold text-[#8A5832] block mb-1">
                          معاينة الإجابة النموذجية:
                        </span>
                        <MathText text={qEssayModelAnswer} />
                      </div>
                    )}

                    {/* Optional Model Answer Image */}
                    <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-[#E6DACD]">
                      <div className="flex items-center gap-2">
                        <label
                          htmlFor="essay-model-img-upload"
                          className="px-3 py-1.5 rounded-lg bg-[#FAF0E4] hover:bg-[#F2E0CE] text-[#8A5832] border border-[#E0CEBA] text-[11px] font-bold flex items-center gap-1.5 cursor-pointer"
                        >
                          {isUploadingModelImg ? (
                            <Loader2 className="w-3.5 h-3.5 animate-spin" />
                          ) : (
                            <ImagePlus className="w-3.5 h-3.5" />
                          )}
                          <span>
                            {qModelAnswerImage
                              ? 'تغيير صورة الحل النموذجي'
                              : 'إرفاق صورة للحل النموذجي (اختياري)'}
                          </span>
                          <input
                            type="file"
                            id="essay-model-img-upload"
                            accept="image/png,image/jpeg,image/webp,image/gif,image/svg+xml"
                            onChange={e => {
                              handleUploadEssayModelImage(e.target.files);
                              e.target.value = '';
                            }}
                            className="hidden"
                          />
                        </label>
                      </div>

                      {qModelAnswerImage && (
                        <div className="flex items-center gap-2">
                          <img
                            src={qModelAnswerImage}
                            alt="صورة الحل النموذجي"
                            onClick={() =>
                              setLightboxImage({
                                id: 'essay-model-img-preview',
                                url: qModelAnswerImage,
                                caption: 'صورة الحل النموذجي للسؤال المقالي'
                              })
                            }
                            className="w-16 h-12 object-contain rounded-lg border border-[#D8C7B5] bg-white cursor-zoom-in"
                          />
                          <button
                            type="button"
                            onClick={() => setQModelAnswerImage('')}
                            className="p-1 text-rose-600 hover:bg-rose-50 rounded-lg cursor-pointer"
                            title="إزالة صورة الحل النموذجي"
                          >
                            <X className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      )}
                    </div>
                  </div>
                )}

                {/* Optional Explanation (with Math Equation Support) */}
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <label className="block text-[#4B3425] font-bold">
                      توضيح الإجابة الصحيحة (يظهر للمتدرب بعد التسليم - اختياري)
                    </label>
                    <button
                      type="button"
                      onClick={() => setMathTarget({ kind: 'explanation' })}
                      className="px-2.5 py-1 rounded-lg bg-[#EBF0F7] hover:bg-[#DCE6F3] text-[#1E3A5F] border border-[#C6D5E8] text-[10px] font-bold flex items-center gap-1 cursor-pointer"
                    >
                      <Sigma className="w-3 h-3" />
                      <span>معادلة في التوضيح</span>
                    </button>
                  </div>
                  <input
                    ref={explanationInputRef}
                    type="text"
                    placeholder="اكتب شرحاً أو خطوات الحل الرياضي لسبب صحة الإجابة..."
                    value={qExplanation}
                    onChange={e => setQExplanation(e.target.value)}
                    className="w-full px-3 py-1.5 bg-white border border-[#D8C7B5] rounded-xl text-xs text-[#2B180D] focus:outline-none focus:border-[#8A5832]"
                  />
                  {containsMathDelimiters(qExplanation) && (
                    <div className="px-3 py-1.5 rounded-xl bg-white border border-[#E6DACD] text-[11px] text-[#5C4535]">
                      <MathText text={qExplanation} />
                    </div>
                  )}
                </div>

                {/* Score & Add/Save button */}
                <div className="pt-2 flex items-center justify-between border-t border-[#E2D5C7]">
                  <div className="flex items-center gap-2">
                    <span className="text-[#6B5344] font-bold">درجة هذا السؤال:</span>
                    <input
                      type="number"
                      min="1"
                      max="50"
                      value={qScore}
                      onChange={e => setQScore(Number(e.target.value))}
                      className="w-16 px-2 py-1 bg-white border border-[#D8C7B5] rounded-lg text-center text-[#2B180D] font-bold"
                    />
                  </div>

                  <button
                    type="button"
                    onClick={handleSaveQuestion}
                    className="px-4 py-2 rounded-xl bg-[#3E2718] hover:bg-[#2B1B10] text-[#FAF7F2] font-bold text-xs flex items-center gap-1.5 cursor-pointer shadow-sm"
                  >
                    {editingQuestionId ? (
                      <>
                        <Check className="w-4 h-4 text-[#E2B77D]" />
                        <span>حفظ تعديلات السؤال</span>
                      </>
                    ) : (
                      <>
                        <Plus className="w-4 h-4 text-[#E2B77D]" />
                        <span>إدراج السؤال للاختبار</span>
                      </>
                    )}
                  </button>
                </div>
                  </>
                )}
              </div>
            </div>
          )}

          {/* ================= STEP 3 ================= */}
          {currentStep === 3 && (
            <div className="space-y-4 text-xs">
              <div className="p-3.5 rounded-2xl bg-[#EBF3EC] border border-[#588157]/40 text-[#2C4A32] flex items-start gap-2.5">
                <CheckCircle2 className="w-4 h-4 text-[#3A5A40] shrink-0 mt-0.5" />
                <div>
                  <div className="font-bold">
                    الخطوة الثالثة: مراجعة درجات الأسئلة والصور والدرجة الكلية للاختبار
                  </div>
                  <div className="text-[11px] text-[#3D5C43] mt-0.5">
                    تحكم في الدرجة المخصصة لكل سؤال والدرجة الكلية ودرجة النجاح، ثم اضغط حفظ ونشر.
                  </div>
                </div>
              </div>

              {isEditMode && existingExamSubmissionsCount > 0 && (
                <div className="p-3.5 rounded-2xl bg-[#FAF0E4] border border-[#D8C1A8] text-[#4B3425] flex items-start gap-2.5">
                  <RefreshCw className="w-4 h-4 text-[#8A5832] shrink-0 mt-0.5" />
                  <div>
                    <div className="font-bold text-[#2B180D]">
                      إعادة احتساب تلقائية لاستجابات المتدربين ({existingExamSubmissionsCount} محاولة مسجلة)
                    </div>
                    <div className="text-[11px] text-[#6B5344] mt-0.5 leading-relaxed">
                      عند تعديل درجات الأسئلة أو تغيير الدرجة الكلية للاختبار، سيتم تلقائياً تحديث درجات
                      واستجابات جميع المتدربين المسجلين على هذا الاختبار بما يتناسب مع الدرجة المعدلة.
                    </div>
                  </div>
                </div>
              )}

              {/* Score Summary Box */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div className="p-4 rounded-2xl bg-white border border-[#DDD0C0] text-center shadow-xs">
                  <div className="text-[11px] text-[#7A6354] mb-1 font-semibold">
                    الدرجة الكلية للاختبار
                  </div>
                  <div className="text-3xl font-black text-[#8A5832] tabular-nums">
                    {totalScoreCalculated}
                  </div>
                  <div className="text-[10px] text-[#8A7363] mt-1">
                    مجموع درجات الأسئلة كاملاً
                  </div>
                </div>

                <div className="p-4 rounded-2xl bg-white border border-[#DDD0C0] text-center shadow-xs">
                  <div className="text-[11px] text-[#7A6354] mb-1 font-semibold">
                    درجة الاجتياز (60%)
                  </div>
                  <div className="text-3xl font-black text-[#3A5A40] tabular-nums">
                    {Math.round(totalScoreCalculated * 0.6)}
                  </div>
                  <div className="text-[10px] text-[#8A7363] mt-1">الحد الأدنى للنجاح</div>
                </div>

                <div className="p-4 rounded-2xl bg-white border border-[#DDD0C0] text-center shadow-xs">
                  <div className="text-[11px] text-[#7A6354] mb-1 font-semibold">
                    إجمالي الأسئلة والصور
                  </div>
                  <div className="text-3xl font-black text-[#2B180D] tabular-nums">
                    {questions.length}
                  </div>
                  <div className="text-[10px] text-[#3A5A40] font-bold mt-1">
                    ({totalImagesCount} صورة مرفقة)
                  </div>
                </div>
              </div>

              {/* Quick distribution buttons */}
              <div className="flex flex-wrap items-center gap-2 p-3 bg-white rounded-2xl border border-[#DDD0C0]">
                <span className="text-[#6B5344] font-bold">توزيع سريع للدرجات:</span>
                {[20, 30, 60, 100].map(target => (
                  <button
                    key={target}
                    type="button"
                    onClick={() => handleAutoDistributeScores(target)}
                    className="px-2.5 py-1 rounded-lg bg-[#EFE6DC] text-[#3E2718] hover:bg-[#E5D7CA] font-bold cursor-pointer"
                  >
                    الدرجة الكلية: {target}
                  </button>
                ))}
              </div>

              {/* Detailed Question Scores Table */}
              <div className="border border-[#DDD0C0] rounded-2xl overflow-hidden bg-white">
                <table className="w-full text-right text-xs">
                  <thead>
                    <tr className="border-b border-[#E6DACD] bg-[#F2ECE3] text-[#5A4333] font-bold">
                      <th className="py-2.5 px-3">رقم</th>
                      <th className="py-2.5 px-3">نص السؤال</th>
                      <th className="py-2.5 px-3">الصور المرفقة</th>
                      <th className="py-2.5 px-3">النوع</th>
                      <th className="py-2.5 px-3 text-center">الدرجة</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#E6DACD]">
                    {questions.map((q, idx) => {
                      const qImgs = getQuestionImages(q);
                      return (
                        <tr key={q.id}>
                          <td className="py-2 px-3 font-bold text-[#8A5832] tabular-nums">
                            {idx + 1}
                          </td>
                          <td className="py-2 px-3 text-[#2B180D] max-w-xs">
                            <div className="line-clamp-2">
                              <MathText text={q.text} />
                            </div>
                          </td>
                          <td className="py-2 px-3">
                            {qImgs.length > 0 ? (
                              <div className="flex items-center gap-1.5">
                                <img
                                  src={qImgs[0].url}
                                  alt={qImgs[0].caption || `صورة ${idx + 1}`}
                                  onClick={() => setLightboxImage(qImgs[0])}
                                  className="w-9 h-7 rounded-md object-contain border border-[#D8C7B5] bg-[#FAF7F2] cursor-pointer"
                                />
                                <span className="text-[#3A5A40] font-bold text-[11px]">
                                  {qImgs.length > 1 ? `${qImgs.length} صور` : 'مرفقة'}
                                </span>
                              </div>
                            ) : (
                              <span className="text-[#9C8A7C]">بدون صورة</span>
                            )}
                          </td>
                          <td className="py-2 px-3 text-[#7A6354]">
                            {q.type === 'mcq'
                              ? 'اختيار متعدد'
                              : q.type === 'true_false'
                              ? 'صواب/خطأ'
                              : q.essayGradingMode === 'auto'
                              ? 'مقالي (تصحيح ذاتي آلي)'
                              : 'مقالي (تصحيح يدوي)'}
                          </td>
                          <td className="py-2 px-3 text-center">
                            <input
                              type="number"
                              min="0.5"
                              max="100"
                              step="0.5"
                              value={q.score}
                              onChange={e =>
                                handleUpdateQuestionScore(q.id, Number(e.target.value))
                              }
                              className="w-16 px-2 py-1 bg-[#FAF7F2] border border-[#D8C7B5] rounded-lg text-center text-[#8A5832] font-black tabular-nums"
                            />
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
              {/* Direct Publish Policy & Target Levels Summary */}
              <div className="p-4 rounded-2xl bg-white border border-[#DDD0C0] space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="font-bold text-[#2B180D] text-xs flex items-center gap-2">
                    <Eye className="w-4 h-4 text-[#8A5832]" />
                    <span>النشر المباشر والإتاحة للمتدربين في المستويات المحددة</span>
                  </div>
                  <span className="text-[10px] font-bold px-2.5 py-1 rounded-full bg-[#EBF3EC] text-[#2C4A32] border border-[#C5DEC9]">
                    يُنشر مباشرة بدون الرجوع للجان الفرعية للتقويم
                  </span>
                </div>

                <div className="p-3 rounded-xl bg-[#FAF7F2] border border-[#E6DACD] text-[11px] text-[#4B3425] space-y-1">
                  <div>
                    <span className="font-bold">المستويات المستهدفة في التخصص: </span>
                    <span className="font-black text-[#3E2718]">
                      {formatExamLevelsFull({ levelNumber: selectedLevel, targetLevelNumbers: selectedLevels })}
                    </span>
                    <span className="text-[#3A5A40] font-bold mx-1.5 tabular-nums">
                      ({targetedTraineesCount} متدرب مستهدف)
                    </span>
                  </div>
                  <div>
                    <span className="font-bold">تاريخ البدء والإتاحة: </span>
                    <span className="font-bold text-[#8A5832]">{startDate ? startDate.replace('T', ' · ') : 'متاح فوراً'}</span>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <button
                    type="button"
                    onClick={() => setExamPublishStatus('published')}
                    className={`p-3 rounded-xl border text-right transition-all cursor-pointer ${
                      examPublishStatus === 'published'
                        ? 'bg-[#EBF3EC] border-[#3A5A40] ring-2 ring-[#3A5A40]/20'
                        : 'bg-[#FAF7F2] border-[#E0D5C7] hover:border-[#8A5832]'
                    }`}
                  >
                    <div className="font-black text-xs text-[#2C4A32] flex items-center gap-1.5">
                      <CheckCircle2 className="w-4 h-4 text-[#3A5A40]" />
                      <span>اعتماد ونشر فوري ومباشر</span>
                    </div>
                    <p className="text-[10px] text-[#5C4535] mt-1">
                      يُنشر فور الاعتماد دون الرجوع للجان الفرعية ويظهر مباشرة لمتدربي المستويات المحددة.
                    </p>
                  </button>

                  <button
                    type="button"
                    onClick={() => setExamPublishStatus('draft')}
                    className={`p-3 rounded-xl border text-right transition-all cursor-pointer ${
                      examPublishStatus === 'draft'
                        ? 'bg-amber-50 border-amber-500 ring-2 ring-amber-500/20'
                        : 'bg-[#FAF7F2] border-[#E0D5C7] hover:border-[#8A5832]'
                    }`}
                  >
                    <div className="font-black text-xs text-amber-900 flex items-center gap-1.5">
                      <FileText className="w-4 h-4 text-amber-700" />
                      <span>حفظ كمسودة خاصة قبل النشر</span>
                    </div>
                    <p className="text-[10px] text-[#6B5344] mt-1">
                      يُحفظ داخل القسم للمدرب فقط لحين اختيار الاعتماد والنشر المباشر.
                    </p>
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Footer Actions (Next, Previous, Submit) */}
        <div className="pt-4 border-t border-[#E6DACD] flex flex-wrap items-center justify-between gap-2 mt-2">
          {currentStep > 1 ? (
            <button
              type="button"
              onClick={() => setCurrentStep((currentStep - 1) as 1 | 2 | 3)}
              className="px-4 py-2 rounded-xl bg-[#EDE3D6] hover:bg-[#E0D4C5] text-[#3E2718] font-bold text-xs flex items-center gap-1.5 cursor-pointer"
            >
              <ArrowRight className="w-4 h-4" />
              <span>الخطوة السابقة</span>
            </button>
          ) : (
            <div />
          )}

          {currentStep < 3 ? (
            <button
              type="button"
              onClick={() => setCurrentStep((currentStep + 1) as 1 | 2 | 3)}
              className="px-5 py-2.5 rounded-xl bg-[#3E2718] hover:bg-[#2B1B10] text-[#FAF7F2] font-bold text-xs flex items-center gap-1.5 cursor-pointer shadow-md"
            >
              <span>
                {currentStep === 1
                  ? 'الخطوة التالية (بناء الأسئلة والصور)'
                  : 'الخطوة التالية (المراجعة والإتاحة)'}
              </span>
              <ArrowLeft className="w-4 h-4 text-[#E2B77D]" />
            </button>
          ) : (
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => handleFinalSubmit('draft')}
                className="px-4 py-2.5 rounded-xl bg-amber-100 hover:bg-amber-200 text-amber-900 border border-amber-300 font-bold text-xs flex items-center gap-1.5 cursor-pointer"
              >
                <FileText className="w-4 h-4" />
                <span>حفظ كمسودة</span>
              </button>
              <button
                type="button"
                onClick={() => handleFinalSubmit('published')}
                className="px-6 py-2.5 rounded-xl bg-gradient-to-r from-[#588157] to-[#3A5A40] hover:from-[#496E48] hover:to-[#2F4934] text-white font-black text-xs flex items-center gap-2 cursor-pointer shadow-md"
              >
                <CheckCircle2 className="w-4 h-4" />
                <span>
                  {isEditMode
                    ? 'اعتماد وحفظ ونشر التعديلات مباشرة'
                    : 'اعتماد ونشر الاختبار مباشرة للمتدربين'}
                </span>
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Fullscreen Lightbox for Previewing Question Image */}
      {lightboxImage && (
        <div
          className="fixed inset-0 z-[60] bg-black/85 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={() => setLightboxImage(null)}
        >
          <div
            className="relative max-w-4xl w-full bg-[#FAF7F2] rounded-2xl overflow-hidden border border-[#DDD0C0] shadow-2xl"
            onClick={e => e.stopPropagation()}
          >
            <div className="flex items-center justify-between px-4 py-3 border-b border-[#E6DACD] bg-white">
              <span className="text-xs font-bold text-[#2B180D]">
                {lightboxImage.caption || 'معاينة صورة السؤال بالحجم الكامل'}
              </span>
              <button
                type="button"
                onClick={() => setLightboxImage(null)}
                className="p-1.5 rounded-lg text-[#7A6354] hover:text-[#2B180D] hover:bg-[#EFE4D6] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-4 flex items-center justify-center bg-[#F6F1EA] max-h-[80vh]">
              <img
                src={lightboxImage.url}
                alt={lightboxImage.caption || 'معاينة الصورة'}
                className="max-w-full max-h-[72vh] object-contain rounded-lg"
              />
            </div>
          </div>
        </div>
      )}

      {/* Interactive Math & Arithmetic Equation Designer Modal */}
      <MathEquationModal
        isOpen={Boolean(mathTarget)}
        targetLabel={
          mathTarget?.kind === 'question'
            ? 'نص السؤال'
            : mathTarget?.kind === 'explanation'
            ? 'توضيح الإجابة'
            : mathTarget?.kind === 'essay_model'
            ? 'الإجابة النموذجية للسؤال المقالي'
            : mathTarget?.kind === 'option'
            ? `الخيار (${String.fromCharCode(65 + mathTarget.idx)})`
            : ''
        }
        defaultDisplayMode={mathTarget?.kind === 'option' ? 'inline' : 'inline'}
        onClose={() => setMathTarget(null)}
        onInsert={handleInsertMathSnippet}
      />
    </div>
  );
};
