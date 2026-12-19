import React, { useMemo, useState } from 'react';
import {
  AlertCircle,
  BookOpen,
  Calendar,
  CheckCircle2,
  ClipboardList,
  MessageSquare,
  Send,
  Sparkles,
  Star,
  User
} from 'lucide-react';
import {
  DepartmentId,
  Exam,
  SurveyDomainAverages,
  SurveyRatings,
  TraineeSurveyResult
} from '../../types';
import { formatLevelLabel } from '../../utils/levels';

interface TraineeSurveyModalProps {
  isOpen: boolean;
  exam: Exam;
  departmentName: string;
  defaultTrainerName: string;
  traineeId: string;
  traineeName: string;
  traineeNationalId?: string;
  isTimeExpired?: boolean;
  onCompleteSurvey: (surveyData: Omit<TraineeSurveyResult, 'id' | 'submittedAt'>) => void;
  onBackToExam?: () => void;
}

type RatingKey = keyof SurveyRatings;

interface SurveyDomainSpec {
  id: keyof SurveyDomainAverages;
  title: string;
  subtitle: string;
  items: { key: RatingKey; label: string }[];
}

const SURVEY_DOMAINS: SurveyDomainSpec[] = [
  {
    id: 'learningSources',
    title: '1. مصادر التعلم',
    subtitle: '(كل ما يستخدمه المدرب لنقل وشرح المعرفة والمهارات للمتدرب)',
    items: [
      {
        key: 'reading_sources',
        label: 'مصادر القراءة والاطلاع الخاصة بالمحتوى (كتاب – حقيبة تدريبية – ملخصات)'
      },
      {
        key: 'media_sources',
        label: 'الوسائط التعليمية (اللوحات – الرسوم – المواد التعليمية الرقمية)'
      }
    ]
  },
  {
    id: 'activities',
    title: '2. معايير الأنشطة',
    subtitle: '(الشروط والمواصفات الخاصة بتصميم الأنشطة)',
    items: [
      {
        key: 'activity_content',
        label: 'تصميم الأنشطة مناسب من حيث المحتوى'
      },
      {
        key: 'activity_time',
        label: 'تصميم الأنشطة مناسب من حيث الوقت المخصص'
      }
    ]
  },
  {
    id: 'teachingMethods',
    title: '3. إستراتيجيات وطرائق التدريس',
    subtitle: '(الطرق والأساليب التي يستخدمها المدرب في شرح المهارات والمعارف)',
    items: [
      {
        key: 'teaching_strategy',
        label: 'الإستراتيجية التعليمية مناسبة'
      },
      {
        key: 'teaching_methods',
        label: 'طرق التدريس المستخدمة مناسبة'
      }
    ]
  },
  {
    id: 'tasks',
    title: '4. المهام التعليمية',
    subtitle: '(الواجبات والمهارات التي يكلفها المدرب للمتدرب بعد الانتهاء من الجلسة التدريبية)',
    items: [
      {
        key: 'tasks_count',
        label: 'عدد المهام مناسب للمحتوى المقدم'
      },
      {
        key: 'tasks_time',
        label: 'المهام التعليمية مناسبة من حيث الوقت المخصص'
      }
    ]
  },
  {
    id: 'evaluation',
    title: '5. نسب تقييم أعمال المتدربين وطرقها',
    subtitle: '(أعمال الفترة – الاختبار العملي - الاختبار النظري)',
    items: [
      {
        key: 'evaluation_ratios',
        label: 'نسب التقييم مناسبة للمقرر'
      },
      {
        key: 'evaluation_comprehensive',
        label: 'يتضمن التقييم الجانب العملي والنظري'
      }
    ]
  }
];

const SCALE_OPTIONS: { value: number; label: string; short: string; activeClass: string }[] = [
  {
    value: 1,
    label: 'ضعيف (1)',
    short: 'ضعيف',
    activeClass: 'bg-rose-600 text-white border-rose-700 shadow-sm'
  },
  {
    value: 2,
    label: 'مقبول (2)',
    short: 'مقبول',
    activeClass: 'bg-amber-600 text-white border-amber-700 shadow-sm'
  },
  {
    value: 3,
    label: 'جيد (3)',
    short: 'جيد',
    activeClass: 'bg-[#B87C40] text-white border-[#8A5832] shadow-sm'
  },
  {
    value: 4,
    label: 'جيد جداً (4)',
    short: 'جيد جداً',
    activeClass: 'bg-[#588157] text-white border-[#3A5A40] shadow-sm'
  },
  {
    value: 5,
    label: 'ممتاز (5)',
    short: 'ممتاز',
    activeClass: 'bg-[#2C4A32] text-white border-[#1E3523] shadow-sm'
  }
];

const SPECIALIZATION_OPTIONS = [
  'المساحة',
  'الإنشاءات المدنية',
  'برمجيات الحاسب',
  'الأجهزة الطبية',
  'تجسيري'
];

const mapDepartmentToSpecialization = (deptId: DepartmentId, deptName: string): string => {
  if (deptId === 'surveying') return 'المساحة';
  if (deptId === 'civil') return 'الإنشاءات المدنية';
  if (deptId === 'software') return 'برمجيات الحاسب';
  if (deptId === 'medical') return 'الأجهزة الطبية';
  if (deptId === 'bridging') return 'تجسيري';
  return deptName || 'المساحة';
};

const formatHijriDate = (isoDate: string): string => {
  try {
    const dt = isoDate ? new Date(`${isoDate}T12:00:00`) : new Date();
    return new Intl.DateTimeFormat('ar-SA-u-ca-islamic', {
      day: 'numeric',
      month: 'long',
      year: 'numeric'
    }).format(dt);
  } catch {
    return '';
  }
};

export const TraineeSurveyModal: React.FC<TraineeSurveyModalProps> = ({
  isOpen,
  exam,
  departmentName,
  defaultTrainerName,
  traineeId,
  traineeName,
  traineeNationalId,
  isTimeExpired = false,
  onCompleteSurvey,
  onBackToExam
}) => {
  const todayStr = new Date().toISOString().slice(0, 10);

  const [respondentName, setRespondentName] = useState(traineeName);
  const [courseNameInput, setCourseNameInput] = useState(exam.courseName);
  const [courseSpecialization, setCourseSpecialization] = useState(
    mapDepartmentToSpecialization(exam.departmentId, departmentName)
  );
  const [courseLevel, setCourseLevel] = useState(formatLevelLabel(exam.levelNumber));
  const [courseDate, setCourseDate] = useState(todayStr);
  const [trainerName, setTrainerName] = useState(defaultTrainerName || 'مدرب المقرر المعتمد');
  const [courseType, setCourseType] = useState<'عملي' | 'نظري' | 'نظري + عملي' | ''>('نظري + عملي');

  const [ratings, setRatings] = useState<Partial<Record<RatingKey, number>>>({});
  const [strengths, setStrengths] = useState('');
  const [improvements, setImprovements] = useState('');
  const [suggestions, setSuggestions] = useState('');
  const [validationError, setValidationError] = useState('');

  const hijriDateLabel = useMemo(() => formatHijriDate(courseDate), [courseDate]);

  const totalIndicators = 10;
  const completedIndicatorsCount = Object.values(ratings).filter(
    v => typeof v === 'number' && v >= 1 && v <= 5
  ).length;

  const progressPct = Math.round((completedIndicatorsCount / totalIndicators) * 100);

  if (!isOpen) return null;

  const handleSetRating = (key: RatingKey, value: number) => {
    setRatings(prev => ({ ...prev, [key]: value }));
    if (validationError) setValidationError('');
  };

  const handleSubmitSurvey = (e: React.FormEvent) => {
    e.preventDefault();
    setValidationError('');

    if (!respondentName.trim()) {
      setValidationError('يرجى إدخال اسم المتدرب.');
      return;
    }
    if (!courseNameInput.trim()) {
      setValidationError('يرجى التحقق من اسم المقرر.');
      return;
    }
    if (!trainerName.trim()) {
      setValidationError('يرجى إدخال اسم المدرب.');
      return;
    }
    if (!courseType) {
      setValidationError('يرجى اختيار نوع المقرر (عملي / نظري / نظري + عملي).');
      return;
    }

    const allKeys: RatingKey[] = [
      'reading_sources',
      'media_sources',
      'activity_content',
      'activity_time',
      'teaching_strategy',
      'teaching_methods',
      'tasks_count',
      'tasks_time',
      'evaluation_ratios',
      'evaluation_comprehensive'
    ];

    const missingCount = allKeys.filter(k => !ratings[k]).length;
    if (missingCount > 0) {
      setValidationError(
        `يجب تقييم جميع بنود الاستطلاع العشرة قبل تسليم الاختبار (متبقٍ ${missingCount} مؤشرات بدون تقييم).`
      );
      return;
    }

    const fullRatings: SurveyRatings = {
      reading_sources: ratings.reading_sources!,
      media_sources: ratings.media_sources!,
      activity_content: ratings.activity_content!,
      activity_time: ratings.activity_time!,
      teaching_strategy: ratings.teaching_strategy!,
      teaching_methods: ratings.teaching_methods!,
      tasks_count: ratings.tasks_count!,
      tasks_time: ratings.tasks_time!,
      evaluation_ratios: ratings.evaluation_ratios!,
      evaluation_comprehensive: ratings.evaluation_comprehensive!
    };

    const round2 = (n: number) => Math.round(n * 100) / 100;

    const domainAverages: SurveyDomainAverages = {
      learningSources: round2((fullRatings.reading_sources + fullRatings.media_sources) / 2),
      activities: round2((fullRatings.activity_content + fullRatings.activity_time) / 2),
      teachingMethods: round2((fullRatings.teaching_strategy + fullRatings.teaching_methods) / 2),
      tasks: round2((fullRatings.tasks_count + fullRatings.tasks_time) / 2),
      evaluation: round2(
        (fullRatings.evaluation_ratios + fullRatings.evaluation_comprehensive) / 2
      )
    };

    const sumAll = Object.values(fullRatings).reduce((acc, val) => acc + val, 0);
    const averageScore = round2(sumAll / allKeys.length);

    const ratingLevel: TraineeSurveyResult['ratingLevel'] =
      averageScore >= 4.5
        ? 'ممتاز'
        : averageScore >= 3.5
        ? 'جيد جداً'
        : averageScore >= 2.5
        ? 'جيد'
        : averageScore >= 1.5
        ? 'مقبول'
        : 'ضعيف';

    onCompleteSurvey({
      examId: exam.id,
      examTitle: exam.title,
      departmentId: exam.departmentId,
      courseCode: exam.courseCode,
      courseName: courseNameInput.trim(),
      courseSpecialization,
      courseLevel,
      courseDate,
      courseDateHijri: hijriDateLabel,
      courseType,
      trainerName: trainerName.trim(),
      traineeId,
      traineeName: respondentName.trim(),
      ...(traineeNationalId ? { traineeNationalId } : {}),
      ratings: fullRatings,
      domainAverages,
      averageScore,
      ratingLevel,
      ...(strengths.trim() ? { strengths: strengths.trim() } : {}),
      ...(improvements.trim() ? { improvements: improvements.trim() } : {}),
      ...(suggestions.trim() ? { suggestions: suggestions.trim() } : {})
    });
  };

  return (
    <div
      className="fixed inset-0 z-[80] bg-[#2B180D]/85 backdrop-blur-sm flex items-center justify-center p-3 sm:p-5 overflow-y-auto"
      dir="rtl"
    >
      <div className="bg-[#FAF7F2] border border-[#DDD0C0] rounded-3xl max-w-4xl w-full shadow-2xl my-4 flex flex-col max-h-[94vh] overflow-hidden text-[#2C1D11]">
        {/* Header */}
        <div className="bg-gradient-to-l from-[#3E2718] via-[#5C3A21] to-[#3E2718] text-[#FAF7F2] px-6 py-5 border-b border-[#8A5832]/40 shrink-0">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <div className="p-2.5 rounded-2xl bg-[#FAF7F2]/10 border border-[#E2B77D]/30">
                <ClipboardList className="w-6 h-6 text-[#E2B77D]" />
              </div>
              <div>
                <div className="text-[11px] font-bold text-[#E2B77D]">
                  معهد أجا العالي للتدريب • نموذج جمع البيانات الإلزامي
                </div>
                <h3 className="text-lg sm:text-xl font-black">نموذج جمع ملاحظات المتدربين</h3>
              </div>
            </div>

            <div className="px-3.5 py-2 rounded-2xl bg-black/25 border border-white/15 text-center">
              <div className="text-[10px] text-[#E2B77D] font-bold">اكتمال التقييم</div>
              <div className="text-sm font-black tabular-nums">
                {completedIndicatorsCount} / {totalIndicators} مؤشر ({progressPct}%)
              </div>
            </div>
          </div>

          <div className="mt-3 p-2.5 rounded-xl bg-amber-500/15 border border-amber-300/35 text-[11px] text-[#FDF6EC] flex items-center gap-2">
            <Sparkles className="w-4 h-4 text-[#E2B77D] shrink-0" />
            <span>
              {isTimeExpired
                ? 'انتهى وقت الاختبار! يرجى تعبئة استبيان تقييم المقرر التالي لإتمام تسليم إجاباتك وحفظ الدرجة رسمياً في قاعدة البيانات.'
                : 'خطوة مطلوبة لإتمام تسليم الاختبار: يرجى استكمال نموذج جمع ملاحظات المتدربين أدناه ليتم اعتماد تسليم الاختبار وحفظ النتيجة.'}
            </span>
          </div>

          {/* Progress Bar */}
          <div className="w-full h-1.5 bg-white/15 rounded-full overflow-hidden mt-3">
            <div
              className="h-full bg-gradient-to-r from-[#E2B77D] to-[#74C69D] transition-all duration-300"
              style={{ width: `${progressPct}%` }}
            />
          </div>
        </div>

        {/* Scrollable Form Body */}
        <form onSubmit={handleSubmitSurvey} className="flex-1 overflow-y-auto p-5 sm:p-6 space-y-6">
          {validationError && (
            <div className="p-3.5 rounded-2xl bg-rose-50 border border-rose-300 text-rose-900 text-xs font-bold flex items-center gap-2 sticky top-0 z-20 shadow-sm">
              <AlertCircle className="w-4 h-4 text-rose-600 shrink-0" />
              <span>{validationError}</span>
            </div>
          )}

          {/* Section 1: معلومات المقرر التدريبي */}
          <div className="p-4 sm:p-5 rounded-2xl bg-white border border-[#DDD0C0] space-y-4 shadow-xs">
            <h4 className="text-sm font-black text-[#2B180D] pb-2 border-b border-[#EFE6DC] flex items-center gap-2">
              <BookOpen className="w-4 h-4 text-[#8A5832]" />
              <span>معلومات المقرر التدريبي</span>
            </h4>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 text-xs">
              <div>
                <label className="block font-bold text-[#4B3425] mb-1">
                  اسم المتدرب <span className="text-rose-600">*</span>
                </label>
                <div className="relative">
                  <User className="w-3.5 h-3.5 text-[#8A7363] absolute right-3 top-2.5" />
                  <input
                    type="text"
                    required
                    value={respondentName}
                    onChange={e => setRespondentName(e.target.value)}
                    className="w-full pr-8 pl-3 py-2 bg-[#FAF7F2] border border-[#D8C7B5] rounded-xl font-bold text-[#2B180D] focus:outline-none focus:border-[#8A5832]"
                  />
                </div>
              </div>

              <div>
                <label className="block font-bold text-[#4B3425] mb-1">
                  اسم المقرر <span className="text-rose-600">*</span>
                </label>
                <input
                  type="text"
                  required
                  value={courseNameInput}
                  onChange={e => setCourseNameInput(e.target.value)}
                  className="w-full px-3 py-2 bg-[#FAF7F2] border border-[#D8C7B5] rounded-xl font-bold text-[#2B180D] focus:outline-none focus:border-[#8A5832]"
                />
              </div>

              <div>
                <label className="block font-bold text-[#4B3425] mb-1">
                  التخصص <span className="text-rose-600">*</span>
                </label>
                <select
                  value={courseSpecialization}
                  onChange={e => setCourseSpecialization(e.target.value)}
                  className="w-full px-3 py-2 bg-[#FAF7F2] border border-[#D8C7B5] rounded-xl font-bold text-[#2B180D] focus:outline-none focus:border-[#8A5832]"
                >
                  {SPECIALIZATION_OPTIONS.map(sp => (
                    <option key={sp} value={sp}>
                      {sp}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block font-bold text-[#4B3425] mb-1">
                  المستوى <span className="text-rose-600">*</span>
                </label>
                <input
                  type="text"
                  required
                  value={courseLevel}
                  onChange={e => setCourseLevel(e.target.value)}
                  className="w-full px-3 py-2 bg-[#FAF7F2] border border-[#D8C7B5] rounded-xl font-bold text-[#2B180D] focus:outline-none focus:border-[#8A5832]"
                />
              </div>

              <div>
                <label className="block font-bold text-[#4B3425] mb-1">
                  تاريخ المقرر <span className="text-rose-600">*</span>
                </label>
                <div className="relative">
                  <Calendar className="w-3.5 h-3.5 text-[#8A7363] absolute right-3 top-2.5" />
                  <input
                    type="date"
                    required
                    value={courseDate}
                    onChange={e => setCourseDate(e.target.value)}
                    className="w-full pr-8 pl-3 py-2 bg-[#FAF7F2] border border-[#D8C7B5] rounded-xl font-bold text-[#2B180D] focus:outline-none focus:border-[#8A5832]"
                  />
                </div>
                {hijriDateLabel && (
                  <div className="text-[10px] text-[#3A5A40] font-bold mt-1">
                    الموافق هجرياً: {hijriDateLabel}
                  </div>
                )}
              </div>

              <div>
                <label className="block font-bold text-[#4B3425] mb-1">
                  اسم المدرب <span className="text-rose-600">*</span>
                </label>
                <input
                  type="text"
                  required
                  value={trainerName}
                  onChange={e => setTrainerName(e.target.value)}
                  className="w-full px-3 py-2 bg-[#FAF7F2] border border-[#D8C7B5] rounded-xl font-bold text-[#2B180D] focus:outline-none focus:border-[#8A5832]"
                />
              </div>
            </div>

            <div className="pt-2 border-t border-[#EFE6DC]">
              <label className="block text-xs font-bold text-[#4B3425] mb-2">
                نوع المقرر <span className="text-rose-600">*</span>
              </label>
              <div className="grid grid-cols-3 gap-2.5 max-w-lg text-xs">
                {(['عملي', 'نظري', 'نظري + عملي'] as const).map(typeOption => {
                  const selected = courseType === typeOption;
                  return (
                    <button
                      key={typeOption}
                      type="button"
                      onClick={() => setCourseType(typeOption)}
                      className={`py-2 px-3 rounded-xl border font-bold transition-all cursor-pointer ${
                        selected
                          ? 'bg-[#3E2718] text-[#FAF7F2] border-[#3E2718] shadow-xs'
                          : 'bg-[#FAF7F2] text-[#4B3425] border-[#D8C7B5] hover:border-[#8A5832]'
                      }`}
                    >
                      {typeOption}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Section 2: All 5 Evaluation Domains */}
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2 px-1">
              <h4 className="text-sm font-black text-[#2B180D] flex items-center gap-2">
                <Star className="w-4 h-4 text-[#8A5832]" />
                <span>مؤشرات تقييم المقرر والعملية التدريبية (جميع البنود مطلوبة)</span>
              </h4>
              <span className="text-[11px] font-bold text-[#7A6354]">
                مقياس التقييم: 1 (ضعيف) إلى 5 (ممتاز)
              </span>
            </div>

            {SURVEY_DOMAINS.map(domain => (
              <div
                key={domain.id}
                className="p-4 sm:p-5 rounded-2xl bg-white border border-[#DDD0C0] space-y-4 shadow-xs"
              >
                <div className="pb-2 border-b border-[#EFE6DC]">
                  <div className="text-sm font-black text-[#3E2718]">{domain.title}</div>
                  <div className="text-[11px] text-[#7A6354] mt-0.5">{domain.subtitle}</div>
                </div>

                <div className="space-y-3.5">
                  {domain.items.map(item => {
                    const selectedVal = ratings[item.key];
                    return (
                      <div
                        key={item.key}
                        className={`p-3.5 rounded-xl border transition-colors ${
                          selectedVal
                            ? 'bg-[#FBFDFB] border-[#C5DEC9]'
                            : 'bg-[#FAF7F2] border-[#E6DACD]'
                        }`}
                      >
                        <div className="flex items-start justify-between gap-2 mb-2.5">
                          <span className="text-xs font-bold text-[#2B180D] leading-relaxed">
                            {item.label} <span className="text-rose-600">*</span>
                          </span>
                          {selectedVal && (
                            <span className="text-[10px] font-black text-[#3A5A40] bg-[#EBF3EC] px-2 py-0.5 rounded-lg shrink-0">
                              {SCALE_OPTIONS.find(s => s.value === selectedVal)?.label}
                            </span>
                          )}
                        </div>

                        <div className="grid grid-cols-5 gap-1.5 sm:gap-2">
                          {SCALE_OPTIONS.map(opt => {
                            const isSelected = selectedVal === opt.value;
                            return (
                              <button
                                key={opt.value}
                                type="button"
                                onClick={() => handleSetRating(item.key, opt.value)}
                                className={`py-2 px-1.5 rounded-xl border text-[11px] font-bold transition-all cursor-pointer flex flex-col items-center justify-center gap-0.5 ${
                                  isSelected
                                    ? opt.activeClass
                                    : 'bg-white hover:bg-[#EFE4D6] text-[#4B3425] border-[#D8C7B5]'
                                }`}
                              >
                                <span className="text-sm font-black tabular-nums">{opt.value}</span>
                                <span className="text-[10px] leading-tight">{opt.short}</span>
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            ))}
          </div>

          {/* Section 3: ملاحظات إضافية */}
          <div className="p-4 sm:p-5 rounded-2xl bg-white border border-[#DDD0C0] space-y-3 shadow-xs">
            <h4 className="text-sm font-black text-[#2B180D] pb-2 border-b border-[#EFE6DC] flex items-center gap-2">
              <MessageSquare className="w-4 h-4 text-[#8A5832]" />
              <span>ملاحظات إضافية (اختياري)</span>
            </h4>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-xs">
              <div>
                <label className="block font-bold text-[#4B3425] mb-1">
                  ما هي أبرز نقاط القوة في هذه المقرر؟
                </label>
                <textarea
                  rows={3}
                  value={strengths}
                  onChange={e => setStrengths(e.target.value)}
                  placeholder="اكتب نقاط القوة..."
                  className="w-full p-2.5 bg-[#FAF7F2] border border-[#D8C7B5] rounded-xl text-xs text-[#2B180D] focus:outline-none focus:border-[#8A5832]"
                />
              </div>

              <div>
                <label className="block font-bold text-[#4B3425] mb-1">
                  ما هي أبرز نقاط الضعف أو التحسينات المطلوبة؟
                </label>
                <textarea
                  rows={3}
                  value={improvements}
                  onChange={e => setImprovements(e.target.value)}
                  placeholder="اكتب التحسينات المطلوبة..."
                  className="w-full p-2.5 bg-[#FAF7F2] border border-[#D8C7B5] rounded-xl text-xs text-[#2B180D] focus:outline-none focus:border-[#8A5832]"
                />
              </div>

              <div>
                <label className="block font-bold text-[#4B3425] mb-1">
                  اقتراحات عامة لتحسين المقرر:
                </label>
                <textarea
                  rows={3}
                  value={suggestions}
                  onChange={e => setSuggestions(e.target.value)}
                  placeholder="اكتب اقتراحاتك..."
                  className="w-full p-2.5 bg-[#FAF7F2] border border-[#D8C7B5] rounded-xl text-xs text-[#2B180D] focus:outline-none focus:border-[#8A5832]"
                />
              </div>
            </div>
          </div>

          {/* Sticky Footer Actions inside Form */}
          <div className="pt-4 border-t border-[#E6DACD] flex flex-wrap items-center justify-between gap-3">
            {onBackToExam && !isTimeExpired ? (
              <button
                type="button"
                onClick={onBackToExam}
                className="px-4 py-2.5 rounded-xl bg-[#EDE3D6] hover:bg-[#E0D4C5] text-[#3E2718] font-bold text-xs cursor-pointer"
              >
                العودة لمراجعة إجابات الاختبار
              </button>
            ) : (
              <span className="text-[11px] font-bold text-[#7A6354]">
                سيتم حفظ النتيجة في جدول «نتيجة استطلاع آراء المتدربين»
              </span>
            )}

            <button
              type="submit"
              className="px-6 py-3 rounded-xl bg-gradient-to-r from-[#588157] to-[#3A5A40] hover:from-[#496E48] hover:to-[#2F4934] text-white font-black text-xs flex items-center gap-2 cursor-pointer shadow-md"
            >
              <CheckCircle2 className="w-4 h-4" />
              <Send className="w-3.5 h-3.5" />
              <span>اعتماد الاستبيان وتسليم الاختبار نهائياً</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
