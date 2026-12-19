import { Course, DepartmentId } from '../types';

/**
 * Active courses highlighted in GREEN in the attached schedule PDF:
 * "مقررات الجزء الثاني من الفصل الأول 1448/1449هـ"
 */
export const ACTIVE_COURSE_CODES_PDF = new Set<string>([
  // 1. دبلوم المساحة (SSRV) - المستويات النشطة: الأول والثاني، الرابع، السادس، الثامن
  'SSRV-105-L1',
  'SSRV-106-L1',
  'SSRV-107-L1',
  'SSRV-201-L2',
  'SSRV-202-L2',
  'SSRV-203-L2',
  'SSRV-401',
  'SSRV-402',
  'SSRV-403',
  'SSRV-601',
  'SSRV-602',
  'SSRV-603',
  'SSRV-604',
  'SSRV-801',
  'SSRV-802',
  'SSRV-803',
  'SSRV-804',

  // 2. دبلوم الإنشاءات المدنية (CCIV) - المستويات النشطة: الأول والثاني، الرابع، الخامس والسادس
  'CCIV-101-L1',
  'CCIV-102-L1',
  'CCIV-103-L1',
  'CCIV-104-L1',
  'CCIV-201-L2',
  'CCIV-202-L2',
  'CCIV-203-L2',
  'CCIV-204-L2',
  'CCIV-402',
  'CCIV-403',
  'CCIV-504-L5',
  'CCIV-505-L5',
  'CCIV-506-L5',
  'CCIV-601-L6',
  'CCIV-602-L6',
  'CCIV-603-L6',

  // 3. دبلوم برمجيات الحاسب (IPRG) - المستويات النشطة: الثالث، الخامس، السابع
  'IPRG-301',
  'IPRG-302',
  'IPRG-303',
  'IPRG-501',
  'IPRG-502',
  'IPRG-503',
  'IPRG-701',
  'IPRG-702',
  'IPRG-703',
  'IPRG-704',

  // 4. دبلوم تقنية الأجهزة الطبية (EBMT) - المستويات النشطة: الأول والثاني، الرابع، الخامس، السابع
  'EBMT-105-L1',
  'EBMT-106-L1',
  'EBMT-107-L1',
  'EBMT-108-L1',
  'EBMT-201-L2',
  'EBMT-202-L2',
  'EBMT-203-L2',
  'EBMT-204-L2',
  'EBMT-401',
  'EBMT-402',
  'EBMT-403',
  'EBMT-501',
  'EBMT-502',
  'EBMT-503',
  'EBMT-504',
  'EBMT-701',
  'EBMT-702',
  'EBMT-703',
  'EBMT-704',

  // 5. القسم التجسيري (BRDG) - المستوى التكميلي (9)
  'BRDG-901',
  'BRDG-902',
  'BRDG-903',
  'BRDG-904'
]);

/**
 * Peach/non-active courses explicitly listed in the attached schedule PDF.
 */
export const INACTIVE_COURSE_CODES_PDF = new Set<string>([
  // المساحة
  'SSRV-101',
  'SSRV-102',
  'SSRV-103',
  'SSRV-104',
  'SSRV-301',
  'SSRV-302',
  'SSRV-303',
  'SSRV-304',
  'SSRV-501',
  'SSRV-502',
  'SSRV-503',
  'SSRV-504',
  'SSRV-701',
  'SSRV-702',
  'SSRV-703',
  'SSRV-704',

  // الإنشاءات المدنية
  'CCIV-205',
  'CCIV-206',
  'CCIV-207',
  'CCIV-208',
  'CCIV-301',
  'CCIV-302',
  'CCIV-303',
  'CCIV-304',
  'CCIV-401',
  'CCIV-501',
  'CCIV-502',
  'CCIV-503',
  'CCIV-701',
  'CCIV-702',
  'CCIV-703',
  'CCIV-704',
  'CCIV-801',
  'CCIV-802',
  'CCIV-803',

  // برمجيات الحاسب
  'IPRG-101',
  'IPRG-102',
  'IPRG-103',
  'IPRG-201',
  'IPRG-202',
  'IPRG-203',
  'IPRG-204',
  'IPRG-401',
  'IPRG-402',
  'IPRG-403',
  'IPRG-601',
  'IPRG-602',
  'IPRG-603',
  'IPRG-801',
  'IPRG-802',
  'IPRG-803',

  // الأجهزة الطبية
  'EBMT-101',
  'EBMT-102',
  'EBMT-103',
  'EBMT-104',
  'EBMT-301',
  'EBMT-302',
  'EBMT-303',
  'EBMT-304',
  'EBMT-601',
  'EBMT-602',
  'EBMT-603',
  'EBMT-604',
  'EBMT-801',
  'EBMT-802',
  'EBMT-803',
  'EBMT-804',
  'EBMT-805'
]);

export const ACTIVE_LEVELS_BY_DEPT: Record<DepartmentId, number[]> = {
  surveying: [1, 2, 4, 6, 8],
  civil: [1, 2, 4, 5, 6],
  software: [3, 5, 7],
  medical: [1, 2, 4, 5, 7],
  bridging: [9]
};

export interface GeneralCoursePreset {
  codeSuffix: string;
  nameAr: string;
  nameEn: string;
  creditHours: number;
  contactHours: number;
  description: string;
}

export const GENERAL_NON_SPECIALIZED_COURSE_PRESETS: GeneralCoursePreset[] = [
  {
    codeSuffix: 'GEN-ISL',
    nameAr: 'الدراسات الإسلامية',
    nameEn: 'Islamic Studies',
    creditHours: 2,
    contactHours: 2,
    description: 'مقرر عام غير تخصصي يعزز القيم المهنية والأخلاقية الإسلامية في بيئة العمل.'
  },
  {
    codeSuffix: 'GEN-MTH',
    nameAr: 'الرياضيات',
    nameEn: 'Mathematics',
    creditHours: 3,
    contactHours: 4,
    description: 'مقرر عام غير تخصصي في الأساسيات الرياضية والحسابية اللازمة للتخصصات الهندسية والتقنية.'
  },
  {
    codeSuffix: 'GEN-PHY',
    nameAr: 'الفيزياء',
    nameEn: 'Physics',
    creditHours: 3,
    contactHours: 4,
    description: 'مقرر عام غير تخصصي يغطي المبادئ الفيزيائية والميكانيكية والكهربائية الأساسية.'
  },
  {
    codeSuffix: 'GEN-CMP',
    nameAr: 'مقدمة تطبيقات الحاسب',
    nameEn: 'Intro to Computer Applications',
    creditHours: 2,
    contactHours: 3,
    description: 'مقرر عام غير تخصصي في مهارات الحاسب المكتبية والتطبيقات الرقمية الأساسية.'
  },
  {
    codeSuffix: 'GEN-ACP',
    nameAr: 'تطبيقات الحاسب المتقدمة',
    nameEn: 'Advanced Computer Applications',
    creditHours: 3,
    contactHours: 4,
    description: 'مقرر عام غير تخصصي في تطبيقات الحاسب المتقدمة ومعالجة البيانات.'
  },
  {
    codeSuffix: 'GEN-CAR',
    nameAr: 'التوجيه المهني والتميز',
    nameEn: 'Career Guidance & Excellence',
    creditHours: 2,
    contactHours: 2,
    description: 'مقرر عام غير تخصصي لإعداد المتدرب لسوق العمل وتنمية مهارات التميز المهني.'
  },
  {
    codeSuffix: 'GEN-LRN',
    nameAr: 'مهارات التعلم',
    nameEn: 'Learning Skills',
    creditHours: 2,
    contactHours: 2,
    description: 'مقرر عام غير تخصصي لتطوير مهارات البحث والتفكير والتعلم الذاتي.'
  },
  {
    codeSuffix: 'GEN-WRK',
    nameAr: 'السلوك الوظيفي ومهارات الاتصال',
    nameEn: 'Work Ethics & Communication Skills',
    creditHours: 2,
    contactHours: 2,
    description: 'مقرر عام غير تخصصي في أخلاقيات العمل والتواصل الفعال والعمل الجماعي.'
  },
  {
    codeSuffix: 'GEN-TWR',
    nameAr: 'الكتابة الفنية',
    nameEn: 'Technical Writing',
    creditHours: 2,
    contactHours: 2,
    description: 'مقرر عام غير تخصصي لإعداد التقارير الفنية والمراسلات المهنية بدقة.'
  },
  {
    codeSuffix: 'GEN-SAF',
    nameAr: 'الأمن والسلامة المهنية',
    nameEn: 'Occupational Health & Safety',
    creditHours: 2,
    contactHours: 2,
    description: 'مقرر عام غير تخصصي لقواعد الوقاية وإجراءات السلامة المهنية في الورش والمختبرات.'
  }
];

const GENERAL_COURSE_AR_KEYWORDS = [
  'الرياضيات',
  'الفيزياء',
  'الكيمياء',
  'الأحياء',
  'علم الأحياء',
  'الدراسات الإسلامية',
  'التوجيه المهني',
  'مهارات التعلم',
  'السلوك الوظيفي',
  'مهارات الاتصال',
  'الكتابة الفنية',
  'كتابة فنية',
  'مقدمة تطبيقات الحاسب',
  'تطبيقات الحاسب المتقدمة',
  'الأمن والسلامة',
  'السلامة المهنية',
  'مادة عامة',
  'غير تخصص'
];

export function matchesGeneralNonSpecializedText(text?: string): boolean {
  if (!text) return false;
  const trimmed = text.trim();
  if (!trimmed) return false;
  // تطبيقات الحاسب بالطب is specialized medical IT
  if (trimmed.includes('بالطب')) return false;
  return GENERAL_COURSE_AR_KEYWORDS.some(keyword => trimmed.includes(keyword));
}

export function isSeededCourseGeneral(
  course: Pick<Course, 'code' | 'nameAr' | 'nameEn' | 'isGeneralCourse'>
): boolean {
  if (typeof course.isGeneralCourse === 'boolean') {
    return course.isGeneralCourse;
  }
  const codeUpper = (course.code || '').trim().toUpperCase();
  if (codeUpper.includes('-GEN-') || codeUpper.startsWith('GEN-')) {
    return true;
  }
  return matchesGeneralNonSpecializedText(course.nameAr);
}

export function getCoursePdfActiveStatus(code: string): boolean | undefined {
  const normalized = (code || '').trim().toUpperCase();
  if (ACTIVE_COURSE_CODES_PDF.has(normalized)) return true;
  if (INACTIVE_COURSE_CODES_PDF.has(normalized)) return false;
  return undefined;
}

export function applyPdfScheduleDefaults(course: Course): Course {
  const pdfStatus = getCoursePdfActiveStatus(course.code);
  const resolvedIsActive =
    typeof course.isActiveInCurrentTerm === 'boolean'
      ? course.isActiveInCurrentTerm
      : pdfStatus !== undefined
      ? pdfStatus
      : true;

  const resolvedIsGeneral =
    typeof course.isGeneralCourse === 'boolean'
      ? course.isGeneralCourse
      : isSeededCourseGeneral(course);

  const resolvedActiveLevels =
    Array.isArray(course.activeLevels) && course.activeLevels.length > 0
      ? Array.from(new Set([course.level, ...course.activeLevels])).sort((a, b) => a - b)
      : [course.level];

  return {
    ...course,
    isActiveInCurrentTerm: resolvedIsActive,
    isGeneralCourse: resolvedIsGeneral,
    activeLevels: resolvedActiveLevels
  };
}
