import {
  EvaluationFormRecord,
  FormRowData,
  OfficialFormTemplateId,
  OfficialGuideDocument
} from '../types';
import { ACADEMIC_TERM } from './initialData';

export interface FormColumnDef {
  key: string;
  label: string;
  type: 'text' | 'number' | 'select' | 'readonly';
  options?: string[];
  min?: number;
  max?: number;
  widthClass?: string;
}

export interface FormMetaFieldDef {
  key: string;
  label: string;
  placeholder?: string;
  type?: 'text' | 'date' | 'time';
}

export interface OfficialFormTemplateDefinition {
  id: OfficialFormTemplateId;
  title: string;
  shortTitle: string;
  indicatorCode: '5.3.1' | '5.3.2' | '5.3.1 & 5.3.2';
  sourceDocTitle: string;
  category: 'تحكيم ومراجعة' | 'تقييم الأداء' | 'تحليل النتائج والتحسين' | 'تخطيط ومواءمة' | 'محاضر رسمية';
  description: string;
  referenceNote: string;
  scoreSummaryMode?: 'observation_100' | 'recommendations_pct' | 'average_5_to_100' | 'performance_weighted_100' | 'none';
  allowAddRows?: boolean;
  primaryTableTitle: string;
  columns: FormColumnDef[];
  extraTableTitle?: string;
  extraColumns?: FormColumnDef[];
  metaFields: FormMetaFieldDef[];
  hasStrengthsAndImprovements?: boolean;
  hasSignOffNote?: boolean;
  createDefaultDraft: () => {
    metadata: Record<string, string>;
    rows: FormRowData[];
    extraRows?: FormRowData[];
    notes: string;
    strengths: string;
    improvements: string;
    signOffNote: string;
  };
}

export const computeFormSummaryMetrics = (
  templateId: OfficialFormTemplateId,
  rows: FormRowData[]
): { totalScore?: number; maxScore?: number; achievementRate?: number } => {
  if (templateId === 'trainer_observation_100') {
    const total = rows.reduce((sum, r) => sum + (Number(r.earned) || 0), 0);
    const max = rows.reduce((sum, r) => sum + (Number(r.maxScore) || 0), 0) || 100;
    return {
      totalScore: Math.round(total * 10) / 10,
      maxScore: max,
      achievementRate: Math.min(100, Math.round((total / max) * 100))
    };
  }

  if (templateId === 'improvement_plans_follow_up') {
    if (rows.length === 0) return { achievementRate: 0 };
    const avg =
      rows.reduce((sum, r) => sum + Math.min(100, Math.max(0, Number(r.progressPct) || 0)), 0) /
      rows.length;
    return {
      achievementRate: Math.round(avg)
    };
  }

  if (templateId === 'honesty_justice_arbitration') {
    if (rows.length === 0) return { totalScore: 0, maxScore: 30, achievementRate: 0 };
    const total = rows.reduce((sum, r) => sum + Math.min(5, Math.max(0, Number(r.score) || 0)), 0);
    const max = rows.length * 5;
    return {
      totalScore: Math.round(total * 10) / 10,
      maxScore: max,
      achievementRate: max > 0 ? Math.round((total / max) * 100) : 0
    };
  }

  if (templateId === 'comprehensive_tools_alignment') {
    if (rows.length === 0) return { achievementRate: 0 };
    const avgWeighted =
      rows.reduce((sum, r) => {
        const s = Number(r.self10) || 0;
        const t = Number(r.trainer40) || 0;
        const p = Number(r.peers20) || 0;
        const sup = Number(r.supervisor30) || 0;
        const rowPct = s * 0.1 + t * 0.4 + p * 0.2 + sup * 0.3;
        return sum + rowPct;
      }, 0) / rows.length;
    return {
      totalScore: Math.round(avgWeighted * 10) / 10,
      maxScore: 100,
      achievementRate: Math.min(100, Math.round(avgWeighted))
    };
  }

  return {};
};

export const OFFICIAL_FORM_TEMPLATES: OfficialFormTemplateDefinition[] = [
  {
    id: 'trainer_observation_100',
    title: 'نموذج تقييم الأداء لأعضاء هيئة التدريب الحضوري داخل (القاعات – المعامل – المختبرات – الورش)',
    shortTitle: 'تقييم أداء المدرب الحضوري (100 درجة)',
    indicatorCode: '5.3.2',
    sourceDocTitle: 'الترميز 532 فقرة 1 و فقرة 2.docx',
    category: 'تقييم الأداء',
    description:
      'البطاقة المعتمدة لرئيس القسم لتقييم أداء عضو هيئة التدريب حضورياً عبر 8 عناصر موزونة (100 درجة معيارية) مع نقاط القوة والتطوير وإفادة المدرب.',
    referenceNote: 'ممتاز (90-100) · جيد جداً (80-89) · جيد (70-79) · مقبول (60-69) · ضعيف (< 60)',
    scoreSummaryMode: 'observation_100',
    allowAddRows: false,
    primaryTableTitle: 'عناصر ومؤشرات تحقيق الأداء (الدرجة المعيارية 100)',
    hasStrengthsAndImprovements: true,
    hasSignOffNote: true,
    metaFields: [
      { key: 'trainerName', label: 'اسم المدرب', placeholder: 'مثال: م. عبدالله العنزي' },
      { key: 'computerNo', label: 'رقم الحاسب / الوظيفي', placeholder: 'مثال: 448102' },
      { key: 'visitNo', label: 'رقم الزيارة', placeholder: 'الزيارة الأولى' },
      { key: 'courseName', label: 'المقرر التدريبي', placeholder: 'المساحة الأرضية 1' },
      { key: 'topic', label: 'موضوع التدريب', placeholder: 'الرفع المساحي والتوتال ستيشن' },
      { key: 'visitTime', label: 'وقت الزيارة', placeholder: '09:30 صباحاً' },
      { key: 'sectionNo', label: 'الشعبة التدريبية', placeholder: 'شعبة 1' }
    ],
    columns: [
      { key: 'elementNo', label: 'م', type: 'readonly', widthClass: 'w-10 text-center' },
      { key: 'element', label: 'العنصر', type: 'readonly' },
      { key: 'indicator', label: 'مؤشر تحقيق الأداء', type: 'readonly' },
      { key: 'maxScore', label: 'الدرجة المعيارية', type: 'readonly', widthClass: 'w-20 text-center' },
      { key: 'earned', label: 'الدرجة المستحقة', type: 'number', min: 0, max: 20, widthClass: 'w-24' },
      { key: 'note', label: 'ملاحظات', type: 'text' }
    ],
    createDefaultDraft: () => ({
      metadata: {
        trainerName: '',
        computerNo: '',
        visitNo: 'الأولى',
        courseName: '',
        topic: '',
        visitTime: '10:00 صباحاً',
        sectionNo: '1'
      },
      rows: [
        { elementNo: 1, element: 'التخطيط ووضوح الأهداف', indicator: 'توفر خطة (ملف المقرر التدريبي – نماذج...)', maxScore: 4, earned: 4, note: '' },
        { elementNo: 1, element: 'التخطيط ووضوح الأهداف', indicator: 'مطابقة موضوع التدريب مع الخطة التدريبية', maxScore: 4, earned: 4, note: '' },
        { elementNo: 1, element: 'التخطيط ووضوح الأهداف', indicator: 'ملاءمة الزمن المحدد لكل وحدة في الخطة حسب المحتوى', maxScore: 4, earned: 4, note: '' },
        { elementNo: 2, element: 'أساليب وطرق التدريب', indicator: 'استخدام أساليب وطرق تدريبية متنوعة', maxScore: 15, earned: 14, note: '' },
        { elementNo: 3, element: 'الإلمام بالمقرر التدريبي', indicator: 'المدرب لديه القدرة على توصيل المعلومات', maxScore: 15, earned: 14, note: '' },
        { elementNo: 3, element: 'الإلمام بالمقرر التدريبي', indicator: 'يجيب على أسئلة واستفسارات المتدربين بشكل فعال', maxScore: 5, earned: 5, note: '' },
        { elementNo: 4, element: 'إدارة القاعة / الورشة التدريبية', indicator: 'إدارة المتدربين داخل (القاعة – المعمل – المختبر – الورشة)', maxScore: 4, earned: 4, note: '' },
        { elementNo: 4, element: 'إدارة القاعة / الورشة التدريبية', indicator: 'إدارة الحوار بشكل إيجابي', maxScore: 4, earned: 4, note: '' },
        { elementNo: 4, element: 'إدارة القاعة / الورشة التدريبية', indicator: 'يدير ويستثمر وقت التدريب بالشكل الأمثل', maxScore: 4, earned: 4, note: '' },
        { elementNo: 5, element: 'تقويم المتدربين', indicator: 'التنوع في استخدام الاختبارات (القصيرة - المتوسطة - المفاجئة...)', maxScore: 8, earned: 8, note: '' },
        { elementNo: 6, element: 'المحافظة على التجهيزات', indicator: 'يحافظ على نظافة التجهيزات وسلامتها', maxScore: 3, earned: 3, note: '' },
        { elementNo: 6, element: 'المحافظة على التجهيزات', indicator: 'يشرف على ترتيب وتنظيم العدد والأدوات في مكان التدريب', maxScore: 3, earned: 3, note: '' },
        { elementNo: 6, element: 'المحافظة على التجهيزات', indicator: 'التأكد من إرجاع المعدات والأجهزة والعدد لوضعها الطبيعي', maxScore: 3, earned: 3, note: '' },
        { elementNo: 7, element: 'اتباع وسائل السلامة', indicator: 'الالتزام بالزي المهني للمدرب والمتدرب', maxScore: 4, earned: 4, note: '' },
        { elementNo: 7, element: 'اتباع وسائل السلامة', indicator: 'تطبيق الإجراءات والاحترازات الوقائية والسلامة المهنية', maxScore: 4, earned: 4, note: '' },
        { elementNo: 7, element: 'اتباع وسائل السلامة', indicator: 'استخدام الأجهزة والمعدات بشكل آمن', maxScore: 4, earned: 4, note: '' },
        { elementNo: 8, element: 'العلاقات والصفات الشخصية', indicator: 'التقيد بمواعيد التدريب', maxScore: 6, earned: 6, note: '' },
        { elementNo: 8, element: 'العلاقات والصفات الشخصية', indicator: 'تقبل التوجيهات ومناقشتها', maxScore: 6, earned: 6, note: '' }
      ],
      notes: 'المحاضرة تفاعلية ومنظمة مع التزام كامل بخطة المقرر وتقويم المتدربين.',
      strengths: '1/ تمكن علمي وعملي واضح.\n2/ توظيف أمثلة تطبيقية من بيئة العمل وتنويع أساليب التقويم.',
      improvements: '1/ توسيع توثيق أنشطة العمل التعاوني.\n2/ تعزيز مشاركة جميع المتدربين في الجزء العملي.',
      signOffNote: 'تم الاطلاع على نتائج الزيارة الدورية والتوصيات والعمل بموجبها.'
    })
  },
  {
    id: 'committee_exam_alignment_review',
    title: 'تقرير اللجان لمراجعة توافق أسئلة الاختبارات (فصلي – نهائي) مع المهارات والمعارف المعتمدة',
    shortTitle: 'تقرير توافق أسئلة الاختبارات (11 معياراً)',
    indicatorCode: '5.3.1 & 5.3.2',
    sourceDocTitle: 'المرفقات المعتمدة · آلية وضع الأسئلة',
    category: 'تحكيم ومراجعة',
    description:
      'نموذج المؤسسة العامة لمراجعة توافق أسئلة الاختبارات النظرية والعملية مع الخطط التدريبية عبر 11 معيار جودة رئيسياً وتوصيات اللجنة.',
    referenceNote: 'المعايير: تجهيز الأسئلة، مراجعتها، نوعها، الشمولية، الوضوح، الدقة، التوازن، البلاغة، الترابط، قابلية القياس، الوقت.',
    scoreSummaryMode: 'none',
    allowAddRows: true,
    primaryTableTitle: 'سجل مراجعة المقررات ومدى تحقق المعايير الـ 11',
    metaFields: [
      { key: 'facilityName', label: 'اسم المنشأة التدريبية', placeholder: 'معهد أجا العالي للتدريب' },
      { key: 'committeeChair', label: 'رئيس لجنة المراجعة', placeholder: 'د. أيمن العساف' }
    ],
    columns: [
      { key: 'courseCodeName', label: 'اسم المقرر ورمزه', type: 'text' },
      { key: 'specialization', label: 'التخصص', type: 'text' },
      { key: 'trainerName', label: 'معد الاختبار', type: 'text' },
      { key: 'examType', label: 'نوع الاختبار', type: 'select', options: ['فصلي أول', 'فصلي ثاني', 'نهائي', 'شامل'] },
      { key: 'prepAndReview', label: 'التجهيز والمراجعة', type: 'select', options: ['متحقق', 'متحقق جزئياً', 'يتطلب تعديل'] },
      { key: 'typeAndScope', label: 'النوع والشمولية', type: 'select', options: ['متحقق', 'متحقق جزئياً', 'يتطلب تعديل'] },
      { key: 'clarityAccuracy', label: 'الوضوح والدقة', type: 'select', options: ['متحقق', 'متحقق جزئياً', 'يتطلب تعديل'] },
      { key: 'balanceRhetoric', label: 'التوازن والبلاغة', type: 'select', options: ['متحقق', 'متحقق جزئياً', 'يتطلب تعديل'] },
      { key: 'cohesionMeasureTime', label: 'الترابط والقياس والزمن', type: 'select', options: ['متحقق', 'متحقق جزئياً', 'يتطلب تعديل'] },
      { key: 'recommendations', label: 'التوصيات', type: 'text' }
    ],
    createDefaultDraft: () => ({
      metadata: {
        facilityName: 'معهد أجا العالي للتدريب',
        committeeChair: 'د. أيمن العساف'
      },
      rows: [
        {
          courseCodeName: 'المساحة الأرضية 1 (SUR-101)',
          specialization: 'دبلوم المساحة',
          trainerName: 'م. عبدالله العنزي',
          examType: 'فصلي أول',
          prepAndReview: 'متحقق',
          typeAndScope: 'متحقق',
          clarityAccuracy: 'متحقق',
          balanceRhetoric: 'متحقق',
          cohesionMeasureTime: 'متحقق',
          recommendations: 'الأسئلة متوافقة مع المهارات المعتمدة ومناسبة للزمن المخصص.'
        },
        {
          courseCodeName: 'برمجة صفحات الإنترنت (SW-301)',
          specialization: 'تقنية البرمجة',
          trainerName: 'م. محمود كمال',
          examType: 'فصلي أول',
          prepAndReview: 'متحقق',
          typeAndScope: 'متحقق',
          clarityAccuracy: 'متحقق',
          balanceRhetoric: 'متحقق جزئياً',
          cohesionMeasureTime: 'متحقق',
          recommendations: 'إضافة سؤال تطبيقي قصير حول تحقق صحة البيانات.'
        }
      ],
      notes: 'تم التحقق من خلو الأسئلة من الأساليب المؤثرة في الجودة مثل (كل ما ذكر صحيح) أو تلميح الإجابة.',
      strengths: '',
      improvements: '',
      signOffNote: ''
    })
  },
  {
    id: 'results_analysis_report',
    title: 'تقرير تحليل نتائج أداء المتدربين وتقدمهم التدريبي',
    shortTitle: 'تقرير تحليل نتائج المتدربين',
    indicatorCode: '5.3.2',
    sourceDocTitle: 'المرفقات المعتمدة · 532 فقرة 2',
    category: 'تحليل النتائج والتحسين',
    description:
      'التقرير الإحصائي الرسمي لتحليل درجات المتدربين حسب المقرر والتخصص (المسجلون، أعلى/أقل درجة، نسبة < 60%، الغياب والحرمان، المعوقات).',
    referenceNote: 'يمكنك تعبئة الصفوف يدوياً أو استيراد الإحصاءات الفعلية من اختبارات المنصة مباشرة.',
    scoreSummaryMode: 'none',
    allowAddRows: true,
    primaryTableTitle: 'بيانات تحليل نتائج أداء المتدربين حسب المقرر',
    metaFields: [
      { key: 'facilityName', label: 'اسم المنشأة التدريبية', placeholder: 'معهد أجا العالي للتدريب' },
      { key: 'examPeriod', label: 'الاختبار / الفترة', placeholder: 'الاختبار الفصلي الأول / النهائي' },
      { key: 'deptName', label: 'القسم التدريبي', placeholder: 'جميع الأقسام الهندسية والتقنية' }
    ],
    columns: [
      { key: 'specialization', label: 'التخصص', type: 'text' },
      { key: 'courseName', label: 'اسم المقرر', type: 'text' },
      { key: 'creditHours', label: 'الساعات', type: 'number', min: 1, max: 12, widthClass: 'w-16' },
      { key: 'enrolledCount', label: 'المسجلون', type: 'number', min: 0, widthClass: 'w-20' },
      { key: 'maxDegree', label: 'القصوى', type: 'number', min: 1, max: 100, widthClass: 'w-20' },
      { key: 'highestScore', label: 'أعلى درجة', type: 'number', min: 0, max: 100, widthClass: 'w-20' },
      { key: 'lowestScore', label: 'أقل درجة', type: 'number', min: 0, max: 100, widthClass: 'w-20' },
      { key: 'below60Count', label: 'أقل من 60%', type: 'number', min: 0, widthClass: 'w-20' },
      { key: 'absentCount', label: 'الغائبون', type: 'number', min: 0, widthClass: 'w-20' },
      { key: 'deprivedCount', label: 'المحرومون', type: 'number', min: 0, widthClass: 'w-20' },
      { key: 'toolType', label: 'آلية القياس', type: 'select', options: ['اختبار', 'اختبار + عملي', 'بحث', 'مشروع'] },
      { key: 'challenges', label: 'المعوقات والتحديات', type: 'text' }
    ],
    createDefaultDraft: () => ({
      metadata: {
        facilityName: 'معهد أجا العالي للتدريب',
        examPeriod: 'الاختبار الفصلي الأول',
        deptName: 'كافة الأقسام التدريبية'
      },
      rows: [
        {
          specialization: 'دبلوم المساحة',
          courseName: 'المساحة الأرضية 1',
          creditHours: 4,
          enrolledCount: 12,
          maxDegree: 60,
          highestScore: 58,
          lowestScore: 39,
          below60Count: 1,
          absentCount: 0,
          deprivedCount: 0,
          toolType: 'اختبار + عملي',
          challenges: 'يحتاج بعض المتدربين لساعات تدريب ميدانية إضافية على التوتال ستيشن.'
        },
        {
          specialization: 'الإنشاءات المدنية',
          courseName: 'ستاتيكا',
          creditHours: 3,
          enrolledCount: 11,
          maxDegree: 60,
          highestScore: 56,
          lowestScore: 35,
          below60Count: 2,
          absentCount: 0,
          deprivedCount: 0,
          toolType: 'اختبار',
          challenges: 'تنوع خلفيات المتدربين في حساب العزوم والقوى.'
        }
      ],
      notes: 'تتم دراسة النتائج مع رؤساء الأقسام لوضع خطط المعالجة والتقوية قبل الاختبار النهائي.',
      strengths: '',
      improvements: '',
      signOffNote: ''
    })
  },
  {
    id: 'improvement_plans_follow_up',
    title: 'نموذج التوصيات وخطط التحسين وتقرير متابعة تنفيذ التوصيات',
    shortTitle: 'التوصيات وخطط التحسين والمتابعة',
    indicatorCode: '5.3.2',
    sourceDocTitle: 'الترميز 532 فقرة 1.docx · نموذج التحسين',
    category: 'تحليل النتائج والتحسين',
    description:
      'دمج لنموذج التوصيات وخطط التحسين مع تقرير متابعة التوصيات: الإجراء التصحيحي، جهة التنفيذ، المعوقات، الحلول المقترحة، ونسبة الإنجاز الإجمالية.',
    referenceNote: 'يتم احتساب النسبة الإجمالية للتوصيات المنفذة تلقائياً من متوسط نسب الإنجاز.',
    scoreSummaryMode: 'recommendations_pct',
    allowAddRows: true,
    primaryTableTitle: 'سجل توصيات التحسين ومتابعة الإنجاز',
    hasSignOffNote: true,
    metaFields: [
      { key: 'facilityName', label: 'اسم المنشأة التدريبية', placeholder: 'معهد أجا العالي للتدريب' },
      { key: 'departmentTitle', label: 'القسم / الإدارة', placeholder: 'وحدة الجودة والقياس والتقويم' },
      { key: 'headName', label: 'اسم رئيس القسم / الإدارة', placeholder: 'د. أيمن العساف' }
    ],
    columns: [
      { key: 'recommendation', label: 'التوصية / توصية التحسين', type: 'text' },
      { key: 'correctiveAction', label: 'الإجراء التصحيحي وآلية التنفيذ', type: 'text' },
      { key: 'owner', label: 'جهة / مسؤول التنفيذ', type: 'text' },
      { key: 'duration', label: 'المدة / تاريخ التنفيذ', type: 'text' },
      { key: 'obstaclesAndSolutions', label: 'المعوقات والحلول المقترحة', type: 'text' },
      { key: 'evidence', label: 'شاهد التحسين / مؤشر الإنجاز', type: 'text' },
      { key: 'status', label: 'الحالة', type: 'select', options: ['متحقق', 'متحقق جزئياً', 'غير متحقق'] },
      { key: 'progressPct', label: 'الإنجاز (%)', type: 'number', min: 0, max: 100, widthClass: 'w-20' }
    ],
    createDefaultDraft: () => ({
      metadata: {
        facilityName: 'معهد أجا العالي للتدريب',
        departmentTitle: 'وحدة الجودة والقياس والتقويم',
        headName: 'د. أيمن العساف'
      },
      rows: [
        {
          recommendation: 'توحيد نموذج رفع الأسئلة عبر الإكسيل مع إرفاق الصور والمعادلات يدوياً داخل المنصة.',
          correctiveAction: 'تفعيل قالب إكسيل موحد وتخصيص شاشة مراجعة الصور والمعادلات قبل النشر.',
          owner: 'فريق المنصة الرقمية ومدربو الأقسام',
          duration: 'أسبوعان',
          obstaclesAndSolutions: 'تنوع صيغ المعادلات ← توفير محرر وصيغ رياضية مدمجة بالمنصة.',
          evidence: 'نماذج الاختبارات المرفوعة وسجل المراجعة',
          status: 'متحقق',
          progressPct: 100
        },
        {
          recommendation: 'ربط تسليم أي اختبار بنموذج جمع البيانات واستطلاع آراء المتدربين.',
          correctiveAction: 'إلزامية تعبئة الاستطلاع ذي الـ 10 مؤشرات وتخزينه في جدول نتائج الاستطلاع.',
          owner: 'وحدة التقويم والجودة',
          duration: 'مستمر طوال الفصل',
          obstaclesAndSolutions: 'ضمان استكمال المتدربين للاستطلاع ← ظهور نافذة الاستطلاع قبل الاعتماد.',
          evidence: 'قاعدة بيانات نتيجة استطلاع آراء المتدربين',
          status: 'متحقق',
          progressPct: 100
        },
        {
          recommendation: 'تنفيذ مراجعات دورية لأدوات تقويم المستوى التكميلي (تجسيري).',
          correctiveAction: 'تكليف مشرف المستوى التكميلي بمواءمة الاختبارات العملية والنظرية.',
          owner: 'م. أحمد المراكبي',
          duration: 'نهاية كل شهر',
          obstaclesAndSolutions: 'حداثة التوصيف لبعض المقررات ← عقد ورشة معايرة شهرية.',
          evidence: 'تقارير لجنة التحكيم ومحاضر القسم',
          status: 'متحقق جزئياً',
          progressPct: 85
        }
      ],
      notes: 'تم استعراض نسب الإنجاز ومقارنة الأداء مع خطة التحسين المعتمدة.',
      strengths: '',
      improvements: '',
      signOffNote: 'اعتماد رئيس القسم / الإدارة لمتابعة تنفيذ التوصيات.'
    })
  },
  {
    id: 'internal_audit_report',
    title: 'تقرير لجنة المراجعة الداخلية عن تحديث ومراجعة منهجيات القياس والتقييم',
    shortTitle: 'تقرير لجنة المراجعة الداخلية',
    indicatorCode: '5.3.1 & 5.3.2',
    sourceDocTitle: 'الترميز 531 مقابلات & 532 فقرة 2.docx',
    category: 'تحكيم ومراجعة',
    description:
      'نموذج التدقيق والمراجعة الداخلية المكون من جزأين: توثيق الفقرات المحدثة وأهميتها وناتجها، وجدول الإجراءات التصحيحية وفرص التحسين.',
    referenceNote: 'يغطي الشاهد الثالث في 5.3.2 (عمليات واضحة للمراجعة والتدقيق الداخلي).',
    scoreSummaryMode: 'none',
    allowAddRows: true,
    primaryTableTitle: 'أولاً: توثيق التحديثات على منهجيات القياس والتقييم',
    extraTableTitle: 'ثانياً: فرص التحسين والإجراءات التصحيحية ومتابعة التنفيذ',
    metaFields: [
      { key: 'facilityName', label: 'اسم المنشأة التدريبية', placeholder: 'معهد أجا العالي للتدريب' },
      { key: 'auditorLead', label: 'رئيس لجنة المراجعة الداخلية', placeholder: 'د. أيمن العساف' }
    ],
    columns: [
      { key: 'updateItem', label: 'تعيين التحديث (الإجراء أو الفقرة)', type: 'text' },
      { key: 'importance', label: 'أهمية التحديث', type: 'text' },
      { key: 'outcome', label: 'الناتج من التحديث', type: 'text' },
      { key: 'owner', label: 'مسؤول التنفيذ', type: 'text' },
      { key: 'challenges', label: 'المعوقات والتحديات', type: 'text' }
    ],
    extraColumns: [
      { key: 'obstacle', label: 'المعوقات والتحديات', type: 'text' },
      { key: 'opportunity', label: 'فرصة التحسين (توصية)', type: 'text' },
      { key: 'correctiveAction', label: 'الإجراء التصحيحي', type: 'text' },
      { key: 'owner', label: 'مسؤول التنفيذ', type: 'text' },
      { key: 'actionDate', label: 'التاريخ', type: 'text' },
      { key: 'followUp', label: 'متابعة التنفيذ', type: 'select', options: ['مكتمل', 'جاري التنفيذ', 'مجدول'] }
    ],
    createDefaultDraft: () => ({
      metadata: {
        facilityName: 'معهد أجا العالي للتدريب',
        auditorLead: 'د. أيمن العساف'
      },
      rows: [
        {
          updateItem: 'تحديث آلية الأسئلة المقالية إلى مسارين (تصحيح ذاتي / تصحيح يدوي)',
          importance: 'ضمان مرونة ودقة التصحيح بين الإجابات القصيرة والتحليلية الطويلة',
          outcome: 'رفع عدالة الرصد وتسريع مراجعة الإجابات المفتوحة في لوحة التقويم',
          owner: 'إدارة الاختبارات والمنصة',
          challenges: 'حاجة المدربين لتحديد نمط التصحيح عند إدخال كل سؤال مقالي'
        },
        {
          updateItem: 'اعتماد مسار المراجعة والموافقة الخماسي قبل نشر أي اختبار',
          importance: 'منع نشر أسئلة غير محكمة أو ناقصة المرفقات',
          outcome: 'استيفاء جميع الاختبارات المنشورة لمعايير الصدق والوضوح والزمن',
          owner: 'لجنة القياس والتقويم',
          challenges: 'ضيق الفترة بين تسليم المسودة وموعد الاختبار'
        }
      ],
      extraRows: [
        {
          obstacle: 'تأخر بعض المدربين في إرفاق الرسومات الهندسية بعد استيراد الإكسيل',
          opportunity: 'إضافة تنبيه مراجعة الصور قبل تفعيل النشر في تسلسل العمليات',
          correctiveAction: 'فحص وجود الصور في الخطوة 3 و 4 ضمن قائمة مراجعة السؤال',
          owner: 'رؤساء الأقسام',
          actionDate: '2026-11-20',
          followUp: 'مكتمل'
        }
      ],
      notes: 'توصي اللجنة باستمرار التدقيق الداخلي قبل كل فترة اختبارات فصلية ونهائية.',
      strengths: '',
      improvements: '',
      signOffNote: ''
    })
  },
  {
    id: 'periodic_update_plan',
    title: 'نموذج خطة تحديث أساليب التقويم بشكل منتظم (الخطة الربعية ومؤشرات الأداء)',
    shortTitle: 'خطة تحديث الأساليب المنتظم (Q1-Q4)',
    indicatorCode: '5.3.2',
    sourceDocTitle: 'الترميز 532 فقرة 2.docx',
    category: 'تخطيط ومواءمة',
    description:
      'خطة معهد أجا العالي للتدريب لتحديث أساليب التقويم: جدول المراجعة الدورية للبرامج، الخطة الربعية (Q1-Q4)، مؤشرات الأداء KPIs، وخطة التحسين.',
    referenceNote: 'يشمل جميع البرامج الأربعة + التجسيري مع متابعة التنفيذ وتوقيعات الاعتماد.',
    scoreSummaryMode: 'none',
    allowAddRows: true,
    primaryTableTitle: 'أولاً: الجدول الزمني الفصلي ومؤشرات المتابعة حسب البرنامج',
    extraTableTitle: 'ثانياً: مؤشرات الأداء الرئيسية (KPIs) وخطة التطوير',
    hasSignOffNote: true,
    metaFields: [
      { key: 'facilityName', label: 'اسم المؤسسة', placeholder: 'معهد أجا العالي للتدريب' },
      { key: 'programDuration', label: 'مدة البرنامج', placeholder: 'عامين ونصف (8 مستويات + التجسيري)' },
      { key: 'effectivePeriod', label: 'فترة سريان الخطة', placeholder: '1448 / 1449هـ' },
      { key: 'executionOwner', label: 'مسؤول التنفيذ', placeholder: 'محاضر لجنة التقويم' }
    ],
    columns: [
      { key: 'quarter', label: 'الفترة / الربع', type: 'text' },
      { key: 'activity', label: 'النشاط', type: 'text' },
      { key: 'targetPrograms', label: 'البرامج المستهدفة', type: 'text' },
      { key: 'reviewer', label: 'مسؤول المراجعة', type: 'text' },
      { key: 'expectedOutputs', label: 'المخرجات المتوقعة', type: 'text' },
      { key: 'status', label: 'حالة التنفيذ', type: 'select', options: ['مكتمل', 'جاري التنفيذ', 'مخطط'] }
    ],
    extraColumns: [
      { key: 'kpiName', label: 'مؤشر الأداء الرئيسي', type: 'text' },
      { key: 'measurementMethod', label: 'طريقة القياس', type: 'text' },
      { key: 'target', label: 'المستهدف', type: 'text' },
      { key: 'weight', label: 'الوزن', type: 'text' },
      { key: 'improvementAction', label: 'إجراء التحسين المقترح', type: 'text' }
    ],
    createDefaultDraft: () => ({
      metadata: {
        facilityName: 'معهد أجا العالي للتدريب',
        programDuration: 'عامين ونصف (8 مستويات + المستوى التكميلي)',
        effectivePeriod: 'العام التدريبي 1448 / 1449هـ',
        executionOwner: 'لجنة القياس والتقويم والجودة'
      },
      rows: [
        {
          quarter: 'الربع الأول',
          activity: 'مراجعة المناهج النظرية وبنوك الأسئلة',
          targetPrograms: 'جميع البرامج + التجسيري',
          reviewer: 'رؤساء الأقسام',
          expectedOutputs: 'تقرير مراجعة المناهج ومصفوفات المواءمة',
          status: 'مكتمل'
        },
        {
          quarter: 'الربع الثاني',
          activity: 'تقييم الأدوات التدريبية والتقييمات العملية',
          targetPrograms: 'المساحة، الأجهزة الطبية، الإنشاءات',
          reviewer: 'م. عبدالله العنزي / م. أحمد المراكبي',
          expectedOutputs: 'تحديث قوائم الأجهزة ومحطات التقييم العملي',
          status: 'جاري التنفيذ'
        },
        {
          quarter: 'الربع الثالث',
          activity: 'تقييم المهام الرقمية والتدريب الميداني',
          targetPrograms: 'برمجيات الحاسب، الإنشاءات المدنية',
          reviewer: 'م. محمود كمال / م. محمد عادل',
          expectedOutputs: 'تطوير دليل التدريب التعاوني والمشاريع',
          status: 'مخطط'
        },
        {
          quarter: 'الربع الرابع',
          activity: 'مراجعة شاملة للأداء ونتائج الاستطلاعات',
          targetPrograms: 'جميع البرامج',
          reviewer: 'إدارة الجودة ومدير المعهد',
          expectedOutputs: 'التقرير السنوي + خطة التحسين للعام التالي',
          status: 'مخطط'
        }
      ],
      extraRows: [
        { kpiName: 'رضا المتدربين عن أدوات التقويم', measurementMethod: 'استبيانات الرضا الإلزامية بعد الاختبارات', target: '≥ 85%', weight: '25%', improvementAction: 'معالجة نقاط الضعف في الاستطلاعات شهرياً' },
        { kpiName: 'توافق الاختبارات مع نواتج التعلم', measurementMethod: 'نماذج تحكيم الأسئلة والمواءمة', target: '≥ 90%', weight: '30%', improvementAction: 'ورش مراجعة وتنقيح الأسئلة قبل النشر' },
        { kpiName: 'كفاءة التطبيق العملي', measurementMethod: 'سجل الملاحظة والاختبارات العملية بالورش والمعامل', target: '≥ 85%', weight: '25%', improvementAction: 'رفع حصة التطبيق العملي والمحاكاة' },
        { kpiName: 'انتظام تحديث الأساليب', measurementMethod: 'محاضر اللجنة وتقارير المراجعة الداخلية', target: '100% فصلياً', weight: '20%', improvementAction: 'توثيق كل تحديث بنموذج قبل/بعد' }
      ],
      notes: 'تم اعتماد هذه الخطة لتنفيذ التحديث الدوري وفق متطلبات معيار 5.3.2.',
      strengths: '',
      improvements: '',
      signOffNote: 'توقيع محاضر لجنة التقويم · مدير المعهد · رئيس لجنة الجودة'
    })
  },
  {
    id: 'honesty_justice_arbitration',
    title: 'نموذج استراتيجيات التحقق من الصدق والعدالة ونماذج تحكيم الأسئلة الامتحانية',
    shortTitle: 'الصدق والعدالة وتحكيم الأسئلة (6 معايير)',
    indicatorCode: '5.3.2',
    sourceDocTitle: 'الترميز 532 فقرة 2.docx',
    category: 'تحكيم ومراجعة',
    description:
      'يشمل جدول تحكيم الأسئلة الامتحانية (الملاءمة، الوضوح، التوازن، العدالة، الصعوبة، الزمن من 1–5) وجدول استراتيجيات الصدق والعدالة الأربعة وتقرير التحكيم النهائي.',
    referenceNote: 'يُحتسب مجموع التحكيم من 30 ونسبة التحقق (%) تلقائياً عند إدخال درجات المعايير الستة.',
    scoreSummaryMode: 'average_5_to_100',
    allowAddRows: true,
    primaryTableTitle: 'الجدول (4): نموذج تحكيم الأسئلة الامتحانية (التقييم من 1 إلى 5)',
    extraTableTitle: 'الجدول (1): استراتيجيات التحقق من الصدق الأكاديمي والعدالة والشفافية والمساءلة',
    hasSignOffNote: true,
    metaFields: [
      { key: 'programName', label: 'البرنامج / التخصص', placeholder: 'دبلوم المساحة / الإنشاءات / البرمجيات' },
      { key: 'courseName', label: 'المقرر المحكّم', placeholder: 'اسم المقرر ورمزه' },
      { key: 'arbitratorName', label: 'اسم محكم الأسئلة', placeholder: 'عضو لجنة التحكيم' }
    ],
    columns: [
      { key: 'criterion', label: 'معيار التحكيم', type: 'text' },
      { key: 'indicator', label: 'مؤشر الأداء', type: 'text' },
      { key: 'score', label: 'التقييم (1-5)', type: 'number', min: 1, max: 5, widthClass: 'w-24' },
      { key: 'notes', label: 'الملاحظات', type: 'text' },
      { key: 'requiredImprovements', label: 'التحسينات المطلوبة', type: 'text' }
    ],
    extraColumns: [
      { key: 'dimension', label: 'البعد', type: 'text' },
      { key: 'strategy', label: 'الاستراتيجية', type: 'text' },
      { key: 'mechanism', label: 'الآلية', type: 'text' },
      { key: 'owners', label: 'المسؤولون', type: 'text' },
      { key: 'timeline', label: 'الزمن', type: 'text' }
    ],
    createDefaultDraft: () => ({
      metadata: {
        programName: 'جميع الدبلومات التقنية والهندسية',
        courseName: '',
        arbitratorName: 'لجنة التحكيم والقياس'
      },
      rows: [
        { criterion: 'الملاءمة للمخرجات', indicator: 'تغطية نواتج التعلم المستهدفة', score: 5, notes: 'مطابق لمصفوفة المواءمة', requiredImprovements: 'لا يوجد' },
        { criterion: 'الوضوح والصياغة', indicator: 'خلو الأسئلة من الغموض', score: 5, notes: 'صياغة علمية ولغوية سليمة', requiredImprovements: 'لا يوجد' },
        { criterion: 'التوازن', indicator: 'توزيع الأسئلة على مستويات Bloom المعرفية', score: 4, notes: 'تغطية جيدة للتذكر والتطبيق والتحليل', requiredImprovements: 'زيادة سؤال تحليل متقدم' },
        { criterion: 'العدالة', indicator: 'خلو الأسئلة من التحيز', score: 5, notes: 'التزام كامل بعدالة القياس وتكافؤ الفرص', requiredImprovements: 'لا يوجد' },
        { criterion: 'الصعوبة والسهولة', indicator: 'تناسب مستوى الصعوبة مع المستوى الدراسي', score: 4, notes: 'متدرجة بشكل مناسب', requiredImprovements: 'مراجعة معامل التمييز بعد الرصد' },
        { criterion: 'الزمن', indicator: 'مناسبة وقت الامتحان لعدد الأسئلة', score: 5, notes: 'زمن كافٍ للاختبار الموضوعي والمقالي', requiredImprovements: 'لا يوجد' }
      ],
      extraRows: [
        { dimension: 'الصدق الأكاديمي', strategy: 'تطوير معايير تقييم موحدة', mechanism: 'وضع دليل معايير التقييم لكل برنامج', owners: 'لجنة الجودة والأقسام', timeline: 'سنوي' },
        { dimension: 'العدالة في التقييم', strategy: 'تنويع أدوات التقييم', mechanism: 'استخدام الاختبارات العملية والنظرية ومشروعات التخرج', owners: 'مدربو المقررات', timeline: 'فصل دراسي' },
        { dimension: 'الشفافية', strategy: 'نشر معايير التقييم للمتدربين', mechanism: 'توزيع خطة وتوزيع الدرجات (60/40) بداية كل فصل', owners: 'شؤون المتدربين والمدربون', timeline: 'فصل دراسي' },
        { dimension: 'المساءلة', strategy: 'نظام التظلمات ومراجعة الدرجات', mechanism: 'لجنة استماع ونموذج تعديل الدرجات الموثق', owners: 'لجنة الاختبارات', timeline: 'مستمر' }
      ],
      notes: 'قرار لجنة التحكيم النهائي: الأداة محكمة وصالحة وتستوفي شروط الصدق والعدالة.',
      strengths: '',
      improvements: '',
      signOffNote: 'اعتماد محكم الأسئلة ورئيس القسم.'
    })
  },
  {
    id: 'department_council_minutes',
    title: 'نموذج محضر اجتماع مجلس القسم لمناقشة تحليل نتائج المتدربين وخطط التحسين والتوصيات',
    shortTitle: 'محضر اجتماع مجلس القسم',
    indicatorCode: '5.3.1 & 5.3.2',
    sourceDocTitle: 'الترميز 531 & 532 فقرة 2.docx',
    category: 'محاضر رسمية',
    description:
      'النموذج الرسمي لمحضر اجتماع مجلس القسم: بيانات المنشأة والعام والفصل، قائمة الحضور بالاسم والصفة، محاور الاجتماع الخمسة، والتوصيات والملاحظات.',
    referenceNote: 'يُحفظ كوثيقة رسمية قابلة للطباعة بتنسيق الترويسة المعتمدة.',
    scoreSummaryMode: 'none',
    allowAddRows: true,
    primaryTableTitle: 'محاور الاجتماع والتوصيات الصادرة عن مجلس القسم',
    extraTableTitle: 'قائمة الحضور (الاسم والصفة)',
    hasSignOffNote: true,
    metaFields: [
      { key: 'facilityName', label: 'المنشأة التدريبية', placeholder: 'معهد أجا العالي للتدريب' },
      { key: 'departmentTitle', label: 'القسم التدريبي', placeholder: 'المساحة / الإنشاءات / البرمجيات / التجسيري' },
      { key: 'meetingTime', label: 'وقت الاجتماع', placeholder: '09:45 صباحاً' },
      { key: 'hijriDate', label: 'التاريخ الهجري', placeholder: '1448/06/10هـ' }
    ],
    columns: [
      { key: 'topic', label: 'محور الاجتماع', type: 'text' },
      { key: 'recommendation', label: 'التوصية والقرار', type: 'text' },
      { key: 'owner', label: 'المسؤول عن التنفيذ', type: 'text' },
      { key: 'notes', label: 'ملاحظات', type: 'text' }
    ],
    extraColumns: [
      { key: 'memberName', label: 'الاسم', type: 'text' },
      { key: 'memberTitle', label: 'الصفة / المسمى', type: 'text' },
      { key: 'attendance', label: 'الحضور', type: 'select', options: ['حاضر', 'معتذر'] }
    ],
    createDefaultDraft: () => ({
      metadata: {
        facilityName: 'معهد أجا العالي للتدريب',
        departmentTitle: 'مجلس الأقسام الهندسية والتقنية',
        meetingTime: '09:45 صباحاً',
        hijriDate: '1448/06/12هـ'
      },
      rows: [
        { topic: '1. مناقشة تحليل نتائج المتدربين للاختبارات الفصلية', recommendation: 'تقديم حصص دعم للمتدربين الحاصلين على أقل من 60%', owner: 'منسقو الأقسام', notes: 'متابعة أسبوعية' },
        { topic: '2. مراجعة مدى توافق الأسئلة مع نواتج التعلم', recommendation: 'اعتماد نموذج المراجعة قبل رفع أي اختبار جديد', owner: 'لجنة القياس والتقويم', notes: 'إلزامي' },
        { topic: '3. تحليل نتائج استطلاعات آراء المتدربين', recommendation: 'الاستفادة من الملاحظات في تحسين الأنشطة العملية', owner: 'مدربو المقررات', notes: 'يعرض في الاجتماع القادم' }
      ],
      extraRows: [
        { memberName: 'د. أيمن العساف', memberTitle: 'رئيس المجلس / مدير المعهد', attendance: 'حاضر' },
        { memberName: 'م. عبدالله العنزي', memberTitle: 'ممثل قسم المساحة', attendance: 'حاضر' },
        { memberName: 'م. محمد عادل', memberTitle: 'ممثل قسم الإنشاءات المدنية', attendance: 'حاضر' },
        { memberName: 'م. محمود كمال', memberTitle: 'ممثل قسم برمجيات الحاسب', attendance: 'حاضر' },
        { memberName: 'م. أحمد المراكبي', memberTitle: 'ممثل الأجهزة الطبية والتجسيري', attendance: 'حاضر' }
      ],
      notes: 'تم تلاوة التوصيات واعتمادها من أعضاء مجلس القسم.',
      strengths: '',
      improvements: '',
      signOffNote: 'توقيع رئيس مجلس القسم ومقرر الجلسة.'
    })
  },
  {
    id: 'assessment_committee_minutes',
    title: 'محضر اجتماع لجنة القياس والتقييم (الاختبارات) وفق التعليمات التنفيذية',
    shortTitle: 'محضر لجنة القياس والتقييم',
    indicatorCode: '5.3.1 & 5.3.2',
    sourceDocTitle: 'الترميز 531 & 532 فقرة 2.docx',
    category: 'محاضر رسمية',
    description:
      'محضر اجتماع لجنة القياس والتقييم والاختبارات حسب التعليمات التنفيذية المفسرة للائحة الأساسية للتدريب والتقييم مع قائمة الأعضاء والمحاور والتوصيات.',
    referenceNote: 'يُرفق به قرار تشكيل اللجنة وتوصيات ضبط سير الاختبارات الحضورية والإلكترونية.',
    scoreSummaryMode: 'none',
    allowAddRows: true,
    primaryTableTitle: 'محاور اجتماع لجنة القياس والتقييم والقرارات التنفيذية',
    extraTableTitle: 'قائمة أعضاء اللجنة الحاضرين',
    hasSignOffNote: true,
    metaFields: [
      { key: 'facilityName', label: 'المنشأة التدريبية', placeholder: 'معهد أجا العالي للتدريب' },
      { key: 'formationDecision', label: 'مرجع قرار تشكيل اللجنة', placeholder: 'قرار إداري رقم 1448/12' },
      { key: 'meetingTime', label: 'وقت الاجتماع', placeholder: '10:30 صباحاً' },
      { key: 'hijriDate', label: 'التاريخ الهجري', placeholder: '1448/06/15هـ' }
    ],
    columns: [
      { key: 'axis', label: 'المحور التنفيذي', type: 'text' },
      { key: 'decision', label: 'القرار / التوصية', type: 'text' },
      { key: 'regulationRef', label: 'المرجع النظامي', type: 'text' },
      { key: 'notes', label: 'ملاحظات المتابعة', type: 'text' }
    ],
    extraColumns: [
      { key: 'memberName', label: 'الاسم', type: 'text' },
      { key: 'memberRole', label: 'الصفة في اللجنة', type: 'text' },
      { key: 'signed', label: 'التوقيع', type: 'select', options: ['موقّع', 'بانتظار التوقيع'] }
    ],
    createDefaultDraft: () => ({
      metadata: {
        facilityName: 'معهد أجا العالي للتدريب',
        formationDecision: 'قرار تشكيل لجنة القياس والتقويم 1448هـ',
        meetingTime: '10:30 صباحاً',
        hijriDate: '1448/06/15هـ'
      },
      rows: [
        { axis: '1. سرية الأسئلة واعتماد النماذج الإلكترونية', decision: 'حصر استلام ومراجعة الأسئلة عبر المنصة الرقمية والتدقيق الخماسي قبل النشر', regulationRef: 'اللائحة الأساسية بند 5/3', notes: 'مفعل' },
        { axis: '2. ضوابط الاختبارات ومكافحة الغش', decision: 'تطبيق التعليمات التنفيذية ومراقبة القاعات ومنع الأجهزة الذكية', regulationRef: 'البند 5/2/3 والاختبار الشامل 5/1/8', notes: 'تعميم للمراقبين' },
        { axis: '3. حالات إعادة الاختبار والتكميلي والتظلمات', decision: 'دراسة طلبات المراجعة وفق نموذج تعديل الدرجة المعتمد (م.م.ع.ن - 06-03)', regulationRef: 'آلية القياس والتقويم', notes: 'عرض أسبوعي' }
      ],
      extraRows: [
        { memberName: 'د. أيمن العساف', memberRole: 'رئيس لجنة القياس والتقييم', signed: 'موقّع' },
        { memberName: 'م. عبدالله العنزي', memberRole: 'عضو · منسق الجودة', signed: 'موقّع' },
        { memberName: 'م. أحمد المراكبي', memberRole: 'عضو · مقرر اللجنة', signed: 'موقّع' }
      ],
      notes: 'تعمل اللجنة بصفة مستمرة لمتابعة الاختبارات الفصلية والنهائية والشاملة.',
      strengths: '',
      improvements: '',
      signOffNote: 'اعتماد رئيس وأعضاء لجنة القياس والتقييم.'
    })
  },
  {
    id: 'comprehensive_tools_alignment',
    title: 'استمارة تقييم الأداء الشامل (10/40/20/30%) ومصفوفة المواءمة وتوزيع الدرجات',
    shortTitle: 'مصفوفة المواءمة وتقييم الأداء الشامل',
    indicatorCode: '5.3.1',
    sourceDocTitle: 'الترميز 531 مقابلات.docx · الجداول 1 إلى 6',
    category: 'تخطيط ومواءمة',
    description:
      'الجدول التفصيلي لاستمارة تقييم الأداء الشامل (10% ذاتي، 40% مدرب، 20% زملاء، 30% مشرف) مرفقاً بمصفوفة مواءمة البرامج التدريبية (100%).',
    referenceNote: 'يُحسب المتوسط الموزون تلقائياً وفق الأوزان المعتمدة في الدليل (10% + 40% + 20% + 30%).',
    scoreSummaryMode: 'performance_weighted_100',
    allowAddRows: true,
    primaryTableTitle: 'جدول (5): استمارة تقييم الأداء والسلوك الشامل',
    extraTableTitle: 'جدول (4): المصفوفة التفصيلية لتوزيع درجات التقييم للبرامج (%)',
    metaFields: [
      { key: 'traineeOrBatch', label: 'المتدرب / الشعبة المستهدفة', placeholder: 'شعبة التطبيق الميداني' },
      { key: 'programName', label: 'البرنامج التدريبي', placeholder: 'المساحة / الإنشاءات / البرمجيات / الطبية' }
    ],
    columns: [
      { key: 'criterion', label: 'المعيار', type: 'text' },
      { key: 'self10', label: 'التقييم الذاتي (10%)', type: 'number', min: 0, max: 100, widthClass: 'w-24' },
      { key: 'trainer40', label: 'تقييم المدرب (40%)', type: 'number', min: 0, max: 100, widthClass: 'w-24' },
      { key: 'peers20', label: 'تقييم الزملاء (20%)', type: 'number', min: 0, max: 100, widthClass: 'w-24' },
      { key: 'supervisor30', label: 'تقييم المشرف (30%)', type: 'number', min: 0, max: 100, widthClass: 'w-24' },
      { key: 'notes', label: 'ملاحظات', type: 'text' }
    ],
    extraColumns: [
      { key: 'program', label: 'البرنامج', type: 'text' },
      { key: 'theoreticalPct', label: 'الاختبارات النظرية (%)', type: 'number', min: 0, max: 100, widthClass: 'w-20' },
      { key: 'practicalPct', label: 'التقييم العملي (%)', type: 'number', min: 0, max: 100, widthClass: 'w-20' },
      { key: 'projectsPct', label: 'المشاريع (%)', type: 'number', min: 0, max: 100, widthClass: 'w-20' },
      { key: 'fieldPct', label: 'الميداني / التطبيقي (%)', type: 'number', min: 0, max: 100, widthClass: 'w-20' },
      { key: 'behaviorPct', label: 'السلوك والمشاركة (%)', type: 'number', min: 0, max: 100, widthClass: 'w-20' }
    ],
    createDefaultDraft: () => ({
      metadata: {
        traineeOrBatch: 'تقييم الأداء الرباعي المعياري',
        programName: 'كافة برامج المعهد'
      },
      rows: [
        { criterion: 'المعرفة النظرية', self10: 90, trainer40: 88, peers20: 85, supervisor30: 89, notes: 'أداء متميز' },
        { criterion: 'المهارات العملية', self10: 92, trainer40: 90, peers20: 88, supervisor30: 91, notes: 'تطبيق دقيق للأجهزة' },
        { criterion: 'الجودة والدقة', self10: 88, trainer40: 87, peers20: 86, supervisor30: 90, notes: '' },
        { criterion: 'الالتزام بالوقت', self10: 95, trainer40: 94, peers20: 90, supervisor30: 95, notes: 'انضباط تام' },
        { criterion: 'العمل الجماعي', self10: 90, trainer40: 92, peers20: 94, supervisor30: 90, notes: '' },
        { criterion: 'الالتزام بأخلاقيات المهنة', self10: 96, trainer40: 95, peers20: 92, supervisor30: 96, notes: '' }
      ],
      extraRows: [
        { program: 'الإنشاءات المدنية', theoreticalPct: 40, practicalPct: 25, projectsPct: 15, fieldPct: 10, behaviorPct: 10 },
        { program: 'المساحة', theoreticalPct: 35, practicalPct: 30, projectsPct: 15, fieldPct: 10, behaviorPct: 10 },
        { program: 'الأجهزة الطبية والمستوى التكميلي', theoreticalPct: 40, practicalPct: 30, projectsPct: 10, fieldPct: 10, behaviorPct: 10 },
        { program: 'برمجيات الحاسب', theoreticalPct: 35, practicalPct: 30, projectsPct: 20, fieldPct: 5, behaviorPct: 10 }
      ],
      notes: 'توزيع الدرجات المعتمد في البرامج التخصصية يحقق الشمولية بين المعرفة والتطبيق والسلوك المهني.',
      strengths: '',
      improvements: '',
      signOffNote: ''
    })
  }
];

export const OFFICIAL_GUIDE_DOCUMENTS: OfficialGuideDocument[] = [
  {
    id: 'guide-quality-procedural',
    title: 'الدليل الإجرائي لقياس جودة عمليات تطوير البرامج وأدوات القياس والتقويم',
    issuer: 'المؤسسة العامة للتدريب التقني والمهني — الإدارة العامة لجودة التدريب',
    indicatorCode: '5.3.1 & 5.3.2',
    sourceDocTitle: 'الترميز 531 & 532 (الصفحات الرسمية المرفقة)',
    summary:
      'الدليل الإجرائي المرجعي لإطار عمل ضمان جودة تطوير البرامج التدريبية وأدوات القياس والتقويم ومواءمتها مع نواتج التدريب المحدثة والموارد المساعدة.',
    highlights: [
      'أولاً: نواتج تدريب محدثة ومقاسة وفق مستويات القياس.',
      'ثانياً: الموارد المساعدة والحقائب التدريبية وتجهيزات الورش والمعامل.',
      'ثالثاً: إدارة وتنظيمات عمليات القياس والتقييم ومواءمتها مع نواتج التدريب.'
    ],
    pageImages: [
      { url: '/assets/evaluation/forms/image1.png', caption: 'الصفحة 1 — الغلاف والإطار العام للدليل الإجرائي' },
      { url: '/assets/evaluation/forms/image2.png', caption: 'الصفحة 2 — المقدمة وإطار العمل والأهداف' },
      { url: '/assets/evaluation/forms/image3.png', caption: 'الصفحة 3 — الإجراءات التنفيذية والقياس والتقويم' }
    ]
  },
  {
    id: 'guide-exam-questions-mechanism',
    title: 'آلية وضع أسئلة الاختبارات للتدريب الحضوري وعن بُعد (النظرية والعملية)',
    issuer: 'المؤسسة العامة للتدريب التقني والمهني — الإدارة العامة للمناهج',
    indicatorCode: '5.3.1 & 5.3.2',
    sourceDocTitle: 'الترميز 531 & 532 (ورقة المعايير المعتمدة)',
    summary:
      'مصفوفة المعايير الـ 12 الإلزامية لبناء ومراجعة الاختبارات الأول والثاني والنهائي، مع قائمة الأساليب الثمانية المحظورة أو المؤثرة في جودة الاختبار.',
    highlights: [
      '12 معياراً: تجهيز الأسئلة، المراجعة، النوع، الشمولية، الوضوح، الدقة، التوازن، البلاغة، الترابط، قابلية القياس، وزمن الاختبار.',
      'تنبيه 8 أساليب تؤثر في الجودة: التلميح بالإجابة، خيار (كل ما ذكر صحيح/خطأ)، عدم التجانس، ضعف المشتتات، تدني وضوح الصور والأشكال، تكرار المهارة.'
    ],
    pageImages: [
      { url: '/assets/evaluation/forms/image4.png', caption: 'آلية وضع أسئلة الاختبارات والمعايير الـ 12' }
    ]
  },
  {
    id: 'guide-self-training-exams',
    title: 'آلية اختبار التدريب الذاتي بالمنشآت التدريبية التابعة للمؤسسة',
    issuer: 'المؤسسة العامة للتدريب التقني والمهني — الإدارة العامة للتدرب الإلكتروني',
    indicatorCode: '5.3.1 & 5.3.2',
    sourceDocTitle: 'الترميز 531 & 532 (7 صفحات كاملة)',
    summary:
      'الدليل الكامل لإجراءات عقد اختبارات مقررات التدريب الذاتي حضورياً في معامل المنشأة عبر بوابة التدرب الإلكتروني ورصد الدرجات على نظام رايات.',
    highlights: [
      'مواعيد وأسس تشكيل لجنة اختبارات التدريب الذاتي بالمنشأة.',
      'مسار تسجيل وتنفيذ الاختبار (6 خطوات) وشروط دخول المتدربين.',
      'سياسات الدرجات (النجاح 60/100)، الغياب بعذر (IC)، وإمكانية الإعادة حتى 3 محاولات.'
    ],
    pageImages: [
      { url: '/assets/evaluation/forms/image5.png', caption: 'صفحة 1 من 7 — الغلاف' },
      { url: '/assets/evaluation/forms/image6.png', caption: 'صفحة 2 من 7 — قائمة المحتويات' },
      { url: '/assets/evaluation/forms/image7.png', caption: 'صفحة 3 من 7 — المقدمة والأهداف' },
      { url: '/assets/evaluation/forms/image8.png', caption: 'صفحة 4 من 7 — مقررات ومواعيد التدريب الذاتي' },
      { url: '/assets/evaluation/forms/image9.png', caption: 'صفحة 5 من 7 — آلية تسجيل الاختبار وشروط المختبرين' },
      { url: '/assets/evaluation/forms/image10.png', caption: 'صفحة 6 من 7 — سياسات الاختبار والتجهيز للتنفيذ' },
      { url: '/assets/evaluation/forms/image11.png', caption: 'صفحة 7 من 7 — مهام لجنة اختبارات التدريب الذاتي' }
    ]
  },
  {
    id: 'guide-official-forms-templates',
    title: 'صور قوالب النماذج الرسمية المرفقة في الملفات (المراجعة، تحليل النتائج، التحسين، الترويسة)',
    issuer: 'المؤسسة العامة للتدريب التقني والمهني + معهد أجا العالي للتدريب',
    indicatorCode: '5.3.1 & 5.3.2',
    sourceDocTitle: 'الترميز 531 & 532 (قوالب الجداول الرسمية)',
    summary:
      'النسخ المرئية الأصلية لقوالب اللجان والتقارير المرفقة في مستندات Google Drive (تم تحويلها إلى نماذج تفاعلية قابلة للتعبئة والحفظ داخل هذا التبويب).',
    highlights: [
      'نموذج تقرير اللجان لمراجعة توافق أسئلة الاختبارات مع المهارات والمعارف.',
      'نموذج تقرير تحليل نتائج أداء المتدربين وتقدمهم التدريبي.',
      'نموذج التوصيات وخطط التحسين + الترويسة الرسمية لمعهد أجا العالي للتدريب.'
    ],
    pageImages: [
      { url: '/assets/evaluation/forms/image12.png', caption: 'قالب تقرير اللجان لمراجعة توافق أسئلة الاختبارات' },
      { url: '/assets/evaluation/forms/image13.png', caption: 'قالب تقرير تحليل نتائج أداء المتدربين وتقدمهم التدريبي' },
      { url: '/assets/evaluation/forms/image14.png', caption: 'قالب التوصيات وخطط التحسين' },
      { url: '/assets/evaluation/forms/image15.png', caption: 'الترويسة الورقية الرسمية المعتمدة — معهد أجا العالي للتدريب' }
    ]
  }
];

export const INITIAL_EVALUATION_FORM_RECORDS: EvaluationFormRecord[] = (() => {
  const mk = (
    id: string,
    templateId: OfficialFormTemplateId,
    departmentId: EvaluationFormRecord['departmentId'],
    recordDate: string,
    preparedBy: string,
    reviewedBy: string,
    status: EvaluationFormRecord['status'],
    overrides?: {
      metadata?: Record<string, string>;
      rows?: FormRowData[];
      extraRows?: FormRowData[];
      notes?: string;
    }
  ): EvaluationFormRecord => {
    const tpl = OFFICIAL_FORM_TEMPLATES.find(t => t.id === templateId)!;
    const draft = tpl.createDefaultDraft();
    const rows = overrides?.rows || draft.rows;
    const metrics = computeFormSummaryMetrics(templateId, rows);
    return {
      id,
      templateId,
      formTitle: tpl.title,
      indicatorCode: tpl.indicatorCode,
      sourceDocTitle: tpl.sourceDocTitle,
      departmentId,
      term: ACADEMIC_TERM,
      recordDate,
      preparedBy,
      reviewedBy,
      status,
      ...metrics,
      metadata: { ...draft.metadata, ...(overrides?.metadata || {}) },
      rows,
      ...(draft.extraRows || overrides?.extraRows
        ? { extraRows: overrides?.extraRows || draft.extraRows }
        : {}),
      notes: overrides?.notes || draft.notes,
      strengths: draft.strengths,
      improvements: draft.improvements,
      signOffNote: draft.signOffNote,
      updatedAt: recordDate,
      createdAt: recordDate
    };
  };

  return [
    mk(
      'form-obs-532-1',
      'trainer_observation_100',
      'surveying',
      '2026-11-12',
      'د. أيمن العساف (رئيس القسم / الإدارة)',
      'م. عبدالله العنزي',
      'معتمد',
      {
        metadata: {
          trainerName: 'م. عبدالله العنزي',
          computerNo: '448201',
          visitNo: 'الزيارة الدورية الأولى',
          courseName: 'المساحة الأرضية 1',
          topic: 'تطبيق عملي على أجهزة التوتال ستيشن والمناسيب',
          visitTime: '09:30 صباحاً',
          sectionNo: 'شعبة المساحة (1)'
        }
      }
    ),
    mk(
      'form-committee-align-1',
      'committee_exam_alignment_review',
      'all',
      '2026-11-16',
      'لجنة مراجعة توافق الأسئلة',
      'د. أيمن العساف',
      'معتمد'
    ),
    mk(
      'form-results-analysis-1',
      'results_analysis_report',
      'all',
      '2026-11-22',
      'وحدة القياس والتقويم',
      'مدير المعهد',
      'معتمد'
    ),
    mk(
      'form-recommendations-followup-1',
      'improvement_plans_follow_up',
      'all',
      '2026-11-25',
      'وحدة الجودة والقياس',
      'د. أيمن العساف',
      'معتمد'
    ),
    mk(
      'form-internal-audit-531',
      'internal_audit_report',
      'all',
      '2026-11-20',
      'لجنة المراجعة الداخلية',
      'إدارة المعهد',
      'معتمد'
    ),
    mk(
      'form-periodic-plan-532',
      'periodic_update_plan',
      'all',
      '2026-10-18',
      'لجنة التقويم والجودة',
      'د. أيمن العساف',
      'معتمد'
    ),
    mk(
      'form-arbitration-532',
      'honesty_justice_arbitration',
      'bridging',
      '2026-11-28',
      'م. أحمد المراكبي / لجنة التحكيم',
      'د. أيمن العساف',
      'معتمد',
      {
        metadata: {
          programName: 'الأجهزة الطبية والمستوى التكميلي (تجسيري)',
          courseName: 'معايرة وصيانة الأجهزة الطبية التخصصية',
          arbitratorName: 'م. أحمد المراكبي ولجنة التحكيم'
        }
      }
    ),
    mk(
      'form-alignment-matrix-531',
      'comprehensive_tools_alignment',
      'all',
      '2026-10-25',
      'لجنة القياس والتقويم',
      'د. أيمن العساف',
      'معتمد'
    ),
    mk(
      'form-obs-civil-1',
      'trainer_observation_100',
      'civil',
      '2026-11-14',
      'د. أيمن العساف',
      'م. يوسف عادل',
      'معتمد',
      {
        metadata: {
          trainerName: 'م. يوسف عادل',
          computerNo: '448210',
          visitNo: 'الزيارة الأولى',
          courseName: 'ميكانيكا التربة والأساسات',
          topic: 'اختبارات الدمك والتربة المعملية',
          visitTime: '10:30 صباحاً',
          sectionNo: 'شعبة الإنشاءات (1)'
        }
      }
    ),
    mk(
      'form-council-civil-1',
      'department_council_minutes',
      'civil',
      '2026-11-18',
      'م. يوسف عادل (منسق قسم الإنشاءات المدنية)',
      'د. أيمن العساف',
      'معتمد',
      {
        metadata: {
          facilityName: 'معهد أجا العالي للتدريب',
          departmentTitle: 'قسم الإنشاءات المدنية',
          meetingTime: '11:00 صباحاً',
          hijriDate: '1448/06/08هـ'
        }
      }
    ),
    mk(
      'form-council-surveying-1',
      'department_council_minutes',
      'surveying',
      '2026-11-19',
      'م. محمد عادل (منسق قسم المساحة)',
      'د. أيمن العساف',
      'معتمد',
      {
        metadata: {
          facilityName: 'معهد أجا العالي للتدريب',
          departmentTitle: 'قسم المساحة',
          meetingTime: '10:00 صباحاً',
          hijriDate: '1448/06/09هـ'
        }
      }
    ),
    mk(
      'form-obs-software-1',
      'trainer_observation_100',
      'software',
      '2026-11-15',
      'د. أيمن العساف',
      'م. محمد مرسي',
      'معتمد',
      {
        metadata: {
          trainerName: 'م. محمد مرسي',
          computerNo: '448215',
          visitNo: 'الزيارة الأولى',
          courseName: 'برمجة صفحات الإنترنت',
          topic: 'تصميم واجهات الويب التفاعلية وقواعد البيانات',
          visitTime: '09:00 صباحاً',
          sectionNo: 'شعبة البرمجيات (1)'
        }
      }
    ),
    mk(
      'form-committee-software-1',
      'committee_exam_alignment_review',
      'software',
      '2026-11-21',
      'م. محمد مرسي · لجنة البرمجيات',
      'د. أيمن العساف',
      'معتمد'
    ),
    mk(
      'form-obs-medical-1',
      'trainer_observation_100',
      'medical',
      '2026-11-17',
      'د. أيمن العساف',
      'م. أحمد الجندي',
      'معتمد',
      {
        metadata: {
          trainerName: 'م. أحمد الجندي',
          computerNo: '448220',
          visitNo: 'الزيارة الدورية الأولى',
          courseName: 'هندسة كهربائية 2',
          topic: 'تحليل دوائر التيار المتردد واستخدام راسم الذبذبات',
          visitTime: '10:15 صباحاً',
          sectionNo: 'شعبة الأجهزة الطبية (1)'
        }
      }
    ),
    mk(
      'form-council-medical-1',
      'assessment_committee_minutes',
      'medical',
      '2026-11-24',
      'م. أحمد المراكبي · قسم الأجهزة الطبية والتجسيري',
      'د. أيمن العساف',
      'معتمد',
      {
        metadata: {
          facilityName: 'معهد أجا العالي للتدريب',
          formationDecision: 'قرار لجنة قسم الأجهزة الطبية والتجسيري 1448هـ',
          meetingTime: '11:30 صباحاً',
          hijriDate: '1448/06/14هـ'
        }
      }
    )
  ];
})();
