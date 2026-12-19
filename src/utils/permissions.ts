import {
  Course,
  DepartmentId,
  Exam,
  ExamSubmission,
  TraineeSurveyResult,
  TrainerPortfolioRecord,
  User
} from '../types';
import {
  isSeededCourseGeneral,
  matchesGeneralNonSpecializedText
} from '../data/activeSchedule';

export function isEnglishCourse(
  course: Pick<Course, 'code' | 'nameAr' | 'nameEn'>
): boolean {
  const ar = (course.nameAr || '').trim();
  const en = (course.nameEn || '').trim().toLowerCase();
  const code = (course.code || '').trim().toUpperCase();
  return (
    ar.includes('إنجليز') ||
    ar.includes('انجليز') ||
    en.includes('english') ||
    code.includes('ENG')
  );
}

export function isEnglishText(text?: string): boolean {
  if (!text) return false;
  const normalized = text.trim().toLowerCase();
  return (
    text.includes('إنجليز') ||
    text.includes('انجليز') ||
    normalized.includes('english') ||
    /\beng\b/i.test(text)
  );
}

export function isEnglishSpecializationTrainer(
  user: User | null | undefined
): boolean {
  if (!user || user.role !== 'trainer') return false;
  if (user.id === 'trainer-english') return true;
  const spec = (user.specialization || '').trim().toLowerCase();
  return (
    (user.specialization || '').includes('إنجليز') ||
    (user.specialization || '').includes('انجليز') ||
    spec.includes('english')
  );
}

export function isMohammedMorsyTrainer(
  user: User | null | undefined
): boolean {
  if (!user || user.role !== 'trainer') return false;
  const email = (user.email || '').trim().toLowerCase();
  return (
    user.id === 'trainer-software' ||
    email === 'trn.morsy@aja-inst.edu.sa' ||
    user.name.includes('محمد مرسي')
  );
}

export function isGeneralCourseText(text?: string): boolean {
  return matchesGeneralNonSpecializedText(text);
}

export function isGeneralNonSpecializedCourse(
  course: Pick<Course, 'code' | 'nameAr' | 'nameEn' | 'isGeneralCourse'>
): boolean {
  return isSeededCourseGeneral(course);
}

export function isCourseVisibleToUser(
  user: User | null | undefined,
  course: Course
): boolean {
  if (!user) return false;
  if (user.role === 'admin') return true;
  if (user.role === 'trainer') {
    if (isEnglishSpecializationTrainer(user)) {
      return isEnglishCourse(course);
    }
    if (isMohammedMorsyTrainer(user)) {
      if (course.departmentId === 'software') return true;
      return isGeneralNonSpecializedCourse(course);
    }
    return true;
  }
  return true;
}

export function canManageCourse(
  user: User | null | undefined,
  course: Course
): boolean {
  if (!user) return false;
  if (user.role === 'admin') return true;
  if (user.role !== 'trainer') return false;
  if (isEnglishSpecializationTrainer(user)) {
    return isEnglishCourse(course);
  }
  if (isMohammedMorsyTrainer(user)) {
    if (course.departmentId === 'software') return true;
    return isGeneralNonSpecializedCourse(course);
  }
  return canManageDepartment(user, course.departmentId);
}

export function filterCoursesForUser(
  user: User | null | undefined,
  courses: Course[]
): Course[] {
  if (!user || user.role === 'admin') return courses;
  if (isEnglishSpecializationTrainer(user)) {
    return courses.filter(isEnglishCourse);
  }
  if (isMohammedMorsyTrainer(user)) {
    return courses.filter(
      c => c.departmentId === 'software' || isGeneralNonSpecializedCourse(c)
    );
  }
  return courses;
}

export function isExamVisibleToUser(
  user: User | null | undefined,
  exam: Exam,
  allCourses: Course[]
): boolean {
  if (!user) return false;
  if (user.role === 'admin') return true;
  if (isEnglishSpecializationTrainer(user)) {
    const matchedCourse = allCourses.find(
      c =>
        c.departmentId === exam.departmentId &&
        c.code.trim().toUpperCase() === (exam.courseCode || '').trim().toUpperCase()
    );
    if (matchedCourse) return isEnglishCourse(matchedCourse);
    return (
      isEnglishText(exam.courseName) ||
      isEnglishText(exam.title) ||
      isEnglishText(exam.courseCode)
    );
  }
  if (isMohammedMorsyTrainer(user)) {
    if (exam.departmentId === 'software') return true;
    const matchedCourse = allCourses.find(
      c =>
        c.departmentId === exam.departmentId &&
        c.code.trim().toUpperCase() === (exam.courseCode || '').trim().toUpperCase()
    );
    if (matchedCourse) return isGeneralNonSpecializedCourse(matchedCourse);
    return (
      isGeneralCourseText(exam.courseName) ||
      isGeneralCourseText(exam.title) ||
      (exam.courseCode || '').toUpperCase().includes('-GEN-')
    );
  }
  return true;
}

export function isSubmissionVisibleToUser(
  user: User | null | undefined,
  submission: ExamSubmission,
  allCourses: Course[],
  allExams: Exam[]
): boolean {
  if (!user) return false;
  if (user.role === 'admin') return true;
  if (isEnglishSpecializationTrainer(user)) {
    const matchedCourse = allCourses.find(
      c =>
        c.departmentId === submission.departmentId &&
        c.code.trim().toUpperCase() === (submission.courseCode || '').trim().toUpperCase()
    );
    if (matchedCourse) return isEnglishCourse(matchedCourse);
    const matchedExam = allExams.find(e => e.id === submission.examId);
    if (matchedExam) return isExamVisibleToUser(user, matchedExam, allCourses);
    return isEnglishText(submission.examTitle) || isEnglishText(submission.courseCode);
  }
  if (isMohammedMorsyTrainer(user)) {
    if (submission.departmentId === 'software') return true;
    const matchedCourse = allCourses.find(
      c =>
        c.departmentId === submission.departmentId &&
        c.code.trim().toUpperCase() === (submission.courseCode || '').trim().toUpperCase()
    );
    if (matchedCourse) return isGeneralNonSpecializedCourse(matchedCourse);
    const matchedExam = allExams.find(e => e.id === submission.examId);
    if (matchedExam) return isExamVisibleToUser(user, matchedExam, allCourses);
    return (
      isGeneralCourseText(submission.examTitle) ||
      (submission.courseCode || '').toUpperCase().includes('-GEN-')
    );
  }
  return true;
}

export function isPortfolioVisibleToUser(
  user: User | null | undefined,
  record: TrainerPortfolioRecord,
  allCourses: Course[]
): boolean {
  if (!user) return false;
  if (user.role === 'admin') return true;
  if (isEnglishSpecializationTrainer(user)) {
    const matchedCourse = allCourses.find(
      c =>
        (record.departmentId === 'all' || c.departmentId === record.departmentId) &&
        c.code.trim().toUpperCase() === (record.courseCode || '').trim().toUpperCase()
    );
    if (matchedCourse) return isEnglishCourse(matchedCourse);
    return (
      isEnglishText(record.courseName) ||
      isEnglishText(record.title) ||
      isEnglishText(record.courseCode)
    );
  }
  if (isMohammedMorsyTrainer(user)) {
    if (record.departmentId === 'software') return true;
    const matchedCourse = allCourses.find(
      c =>
        (record.departmentId === 'all' || c.departmentId === record.departmentId) &&
        c.code.trim().toUpperCase() === (record.courseCode || '').trim().toUpperCase()
    );
    if (matchedCourse) return isGeneralNonSpecializedCourse(matchedCourse);
    return (
      isGeneralCourseText(record.courseName) ||
      isGeneralCourseText(record.title) ||
      (record.courseCode || '').toUpperCase().includes('-GEN-')
    );
  }
  return true;
}

export function isSurveyVisibleToUser(
  user: User | null | undefined,
  survey: TraineeSurveyResult,
  allCourses: Course[]
): boolean {
  if (!user) return false;
  if (user.role === 'admin') return true;
  if (isEnglishSpecializationTrainer(user)) {
    const matchedCourse = allCourses.find(
      c =>
        c.departmentId === survey.departmentId &&
        c.code.trim().toUpperCase() === (survey.courseCode || '').trim().toUpperCase()
    );
    if (matchedCourse) return isEnglishCourse(matchedCourse);
    return isEnglishText(survey.courseName) || isEnglishText(survey.courseCode);
  }
  if (isMohammedMorsyTrainer(user)) {
    if (survey.departmentId === 'software') return true;
    const matchedCourse = allCourses.find(
      c =>
        c.departmentId === survey.departmentId &&
        c.code.trim().toUpperCase() === (survey.courseCode || '').trim().toUpperCase()
    );
    if (matchedCourse) return isGeneralNonSpecializedCourse(matchedCourse);
    return (
      isGeneralCourseText(survey.courseName) ||
      (survey.courseCode || '').toUpperCase().includes('-GEN-')
    );
  }
  return true;
}

export function getTrainerAllowedDepartments(user: User | null | undefined): DepartmentId[] {
  if (!user || user.role !== 'trainer') return [];
  if (isEnglishSpecializationTrainer(user)) {
    // أقسام الدبلومات الهندسية الأربعة التي تتضمن مقررات اللغة الإنجليزية
    return ['civil', 'surveying', 'software', 'medical'];
  }
  if (isMohammedMorsyTrainer(user)) {
    // د. محمد مرسي: قسم البرمجيات بالكامل + إضافة وإدارة المواد العامة غير التخصصية في كافة الأقسام
    return ['civil', 'surveying', 'software', 'medical', 'bridging'];
  }
  if (user.canAccessAllDepartments) {
    return ['civil', 'surveying', 'software', 'medical', 'bridging'];
  }
  const allowed = new Set<DepartmentId>();
  if (user.departmentId) {
    allowed.add(user.departmentId);
  }
  // م. أحمد المراكبي مدرب قسم الأجهزة الطبية ومواد التجسيري (المستوى التكميلي)
  if (
    user.id === 'trainer-medical-2' ||
    user.id === 'trainer-bridging' ||
    user.name.includes('المراكبي')
  ) {
    allowed.add('medical');
    allowed.add('bridging');
  }
  return Array.from(allowed);
}

export function canManageDepartment(user: User | null | undefined, departmentId: DepartmentId): boolean {
  if (!user) return false;
  if (user.role === 'admin') return true;
  if (user.role === 'trainer') {
    return getTrainerAllowedDepartments(user).includes(departmentId);
  }
  return false;
}

export function canAccessAllDepartments(user: User | null | undefined): boolean {
  if (!user) return false;
  if (isEnglishSpecializationTrainer(user) || isMohammedMorsyTrainer(user)) return false;
  return user.role === 'admin' || (user.role === 'trainer' && Boolean(user.canAccessAllDepartments));
}

export function canSwitchDepartments(user: User | null | undefined): boolean {
  if (!user) return false;
  if (canAccessAllDepartments(user)) return true;
  return user.role === 'trainer' && getTrainerAllowedDepartments(user).length > 1;
}

export const ADMIN_ONLY_COURSES_NOTICE =
  'إضافة أو تكرار أو حذف المقررات متاح للإدارة فقط.';

export const ADMIN_ONLY_EXAMS_DELETE_NOTICE =
  'حذف الاختبارات الموجودة في سجل الاختبارات متاح للإدارة فقط.';

export const ADMIN_ONLY_COURSES_EXAMS_NOTICE =
  'إضافة وحذف المقررات وحذف الاختبارات متاح للإدارة فقط، بينما يتاح بناء الاختبارات للإدارة والمدربين.';

export function isAdminUser(user: User | null | undefined): boolean {
  return Boolean(user && user.role === 'admin');
}

export function canBuildExams(user: User | null | undefined): boolean {
  return Boolean(user && (user.role === 'admin' || user.role === 'trainer'));
}

export function canModifyCoursesAndExamsCatalog(user: User | null | undefined): boolean {
  return isAdminUser(user);
}


