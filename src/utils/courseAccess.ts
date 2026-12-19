import { Course, ExamSubmission, User } from '../types';
import { getCoursePdfActiveStatus } from '../data/activeSchedule';

/**
 * Checks whether a course belongs to or spans a specific training level.
 */
export function doesCourseMatchLevel(course: Course, levelNumber: number): boolean {
  if (course.level === levelNumber) return true;
  if (Array.isArray(course.activeLevels) && course.activeLevels.includes(levelNumber)) {
    return true;
  }
  return false;
}

/**
 * Determines whether a course is active in the current term schedule (green cells in PDF).
 */
export function isCourseActiveInCurrentTerm(course: Course): boolean {
  if (typeof course.isActiveInCurrentTerm === 'boolean') {
    return course.isActiveInCurrentTerm;
  }
  const pdfStatus = getCoursePdfActiveStatus(course.code);
  if (typeof pdfStatus === 'boolean') return pdfStatus;
  return true;
}

/**
 * Determines whether a course is currently unlocked/available to a given trainee.
 * A course is available if:
 * - The course code is explicitly in `trainee.assignedCourseCodes`, OR
 * - The trainee's ID is explicitly in `course.enrolledTraineeIds`, OR
 * - It matches the trainee's current level (`doesCourseMatchLevel`) AND is active in the current term (`isCourseActiveInCurrentTerm`).
 */
export function isCourseAvailableToTrainee(course: Course, trainee: User): boolean {
  if (course.departmentId !== trainee.departmentId) return false;
  if (trainee.assignedCourseCodes?.includes(course.code)) return true;
  if (course.enrolledTraineeIds?.includes(trainee.id)) return true;
  const traineeLevel = trainee.levelNumber ?? (trainee.departmentId === 'bridging' ? 9 : 1);
  if (doesCourseMatchLevel(course, traineeLevel) && isCourseActiveInCurrentTerm(course)) {
    return true;
  }
  return false;
}

/**
 * Checks whether a trainee is explicitly or automatically enrolled in a course.
 */
export function isTraineeAssignedToCourse(course: Course, trainee: User): boolean {
  return isCourseAvailableToTrainee(course, trainee);
}

/**
 * Returns all courses currently unlocked/available for a trainee in their department.
 */
export function getAvailableCoursesForTrainee(courses: Course[], trainee: User): Course[] {
  return courses.filter(c => isCourseAvailableToTrainee(c, trainee));
}

/**
 * Checks if a trainee has submitted at least one attempt for a specific course.
 */
export function hasTraineeCompletedCourse(
  courseCode: string,
  traineeId: string,
  submissions: ExamSubmission[]
): boolean {
  const normalizedCode = (courseCode || '').trim().toUpperCase();
  return submissions.some(
    s => s.traineeId === traineeId && (s.courseCode || '').trim().toUpperCase() === normalizedCode
  );
}

/**
 * Returns the numeric score out of 100 for a submission.
 */
export function getSubmissionScore100(s: ExamSubmission): number {
  if (s.finalTotalScore !== undefined) return s.finalTotalScore;
  const ex =
    s.examScore !== undefined
      ? s.examScore
      : s.totalScore > 0
      ? Math.round((s.score / s.totalScore) * 60)
      : Math.round(s.score);
  const cw = s.courseworkScore !== undefined ? s.courseworkScore : 35;
  return Math.min(100, Math.max(0, ex + cw));
}

/**
 * Checks whether a trainee has PASSED a specific course (graded & total >= 60 or isPassed).
 */
export function hasTraineePassedCourse(
  courseCode: string,
  traineeId: string,
  submissions: ExamSubmission[]
): boolean {
  const normalizedCode = (courseCode || '').trim().toUpperCase();
  return submissions.some(
    s =>
      s.traineeId === traineeId &&
      (s.courseCode || '').trim().toUpperCase() === normalizedCode &&
      !s.pendingManualGrading &&
      (s.isPassed || getSubmissionScore100(s) >= 60)
  );
}

export interface TraineeLevelEvaluationStatus {
  currentLevel: number;
  nextLevel: number | null;
  requiredCourses: Course[];
  passedCourses: Course[];
  completedCourses: Course[];
  passedCount: number;
  completedCount: number;
  totalCount: number;
  passProgressPercent: number;
  isEligibleForPromotion: boolean;
}

/**
 * Evaluates a trainee's readiness for automatic or manual promotion to the next level.
 * Prioritizes active courses in the trainee's current level; falls back to all courses in that level if none are flagged active.
 */
export function getTraineeLevelEvaluationStatus(
  trainee: User,
  courses: Course[],
  submissions: ExamSubmission[]
): TraineeLevelEvaluationStatus {
  const currentLevel = trainee.levelNumber ?? (trainee.departmentId === 'bridging' ? 9 : 1);
  const nextLevel = currentLevel >= 1 && currentLevel < 8 ? currentLevel + 1 : null;

  const allInLevel = courses.filter(
    c => c.departmentId === trainee.departmentId && doesCourseMatchLevel(c, currentLevel)
  );
  const activeInLevel = allInLevel.filter(isCourseActiveInCurrentTerm);
  const requiredCourses = activeInLevel.length > 0 ? activeInLevel : allInLevel;

  const passedCourses = requiredCourses.filter(c =>
    hasTraineePassedCourse(c.code, trainee.id, submissions)
  );
  const completedCourses = requiredCourses.filter(c =>
    hasTraineeCompletedCourse(c.code, trainee.id, submissions)
  );

  const totalCount = requiredCourses.length;
  const passedCount = passedCourses.length;
  const completedCount = completedCourses.length;
  const passProgressPercent = totalCount > 0 ? Math.round((passedCount / totalCount) * 100) : 0;

  return {
    currentLevel,
    nextLevel,
    requiredCourses,
    passedCourses,
    completedCourses,
    passedCount,
    completedCount,
    totalCount,
    passProgressPercent,
    isEligibleForPromotion: totalCount > 0 && passedCount >= totalCount && nextLevel !== null
  };
}

/**
 * Returns level completion progress for a trainee's current level courses.
 */
export function getTraineeLevelProgress(
  trainee: User,
  courses: Course[],
  submissions: ExamSubmission[]
): {
  currentCourses: Course[];
  completedCount: number;
  passedCount: number;
  totalCount: number;
  allCurrentCompleted: boolean;
  allCurrentPassed: boolean;
} {
  const evalStatus = getTraineeLevelEvaluationStatus(trainee, courses, submissions);
  return {
    currentCourses: evalStatus.requiredCourses,
    completedCount: evalStatus.completedCount,
    passedCount: evalStatus.passedCount,
    totalCount: evalStatus.totalCount,
    allCurrentCompleted:
      evalStatus.totalCount > 0 && evalStatus.completedCount >= evalStatus.totalCount,
    allCurrentPassed:
      evalStatus.totalCount > 0 && evalStatus.passedCount >= evalStatus.totalCount
  };
}
