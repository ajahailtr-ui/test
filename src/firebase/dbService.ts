import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  onSnapshot,
  setDoc,
  updateDoc,
  writeBatch
} from 'firebase/firestore';
import {
  ArchivedMeetingRecord,
  Course,
  EvaluationCriteriaReview,
  EvaluationFormRecord,
  EvaluationMeeting,
  EvaluationWorkflowRecord,
  Exam,
  ExamSubmission,
  GraduateTrackRecord,
  MeetingNotification,
  StakeholderFeedbackRecord,
  TraineeSurveyResult,
  TrainerPortfolioRecord,
  User
} from '../types';
import {
  buildDefaultWorkflowSteps,
  INITIAL_CRITERIA_REVIEWS,
  INITIAL_EVALUATION_MEETINGS
} from '../data/evaluationSeedData';
import { INITIAL_EVALUATION_FORM_RECORDS } from '../data/evaluationFormsData';
import {
  INITIAL_GRADUATE_TRACKS,
  INITIAL_STAKEHOLDER_FEEDBACKS,
  INITIAL_TRAINER_PORTFOLIOS
} from '../data/evaluationDrivePackData';
import { generateCourseBanner } from '../utils/bannerGenerator';
import { getDefaultSaudiAvatar } from '../utils/saudiAvatars';
import { db } from './config';
import { handleFirestoreError, OperationType } from './error';

export const USERS_COLLECTION = 'users';
export const COURSES_COLLECTION = 'courses';
export const EXAMS_COLLECTION = 'exams';
export const SUBMISSIONS_COLLECTION = 'submissions';
export const SURVEYS_COLLECTION = 'نتيجة استطلاع آراء المتدربين';
export const EVALUATION_MEETINGS_COLLECTION = 'evaluation_meetings';
export const EVALUATION_MEETINGS_ARCHIVE_COLLECTION = 'evaluation_meetings_archive';
export const EVALUATION_CRITERIA_COLLECTION = 'evaluation_criteria_reviews';
export const EVALUATION_WORKFLOWS_COLLECTION = 'evaluation_workflows';
export const EVALUATION_FORMS_COLLECTION = 'evaluation_form_records';
export const MEETING_NOTIFICATIONS_COLLECTION = 'meeting_notifications';
export const TRAINER_PORTFOLIOS_COLLECTION = 'trainer_portfolios';
export const STAKEHOLDER_FEEDBACKS_COLLECTION = 'stakeholder_feedbacks';
export const GRADUATE_TRACKS_COLLECTION = 'graduate_tracks';
export const SYSTEM_META_COLLECTION = 'system_meta';
export const MIGRATION_1448_DOC_ID = 'migration_1448_1449_v1';
export const MIGRATION_TRAINER_CREDS_DOC_ID = 'migration_trainer_creds_no_hash_v1';
export const MIGRATION_TRAINER_UNIFIED_PASS_DOC_ID = 'migration_trainer_pass_mmb123456_v1';
export const MIGRATION_4DEPTS_EVAL_FORMS_DOC_ID = 'migration_4depts_eval_forms_v1';

/**
 * Recursively removes `undefined` fields from objects/arrays because Firestore
 * rejects `undefined` values during `setDoc` / `updateDoc`.
 */
export function sanitizeForFirestore<T>(value: T): T {
  if (Array.isArray(value)) {
    return value
      .filter(item => item !== undefined)
      .map(item => sanitizeForFirestore(item)) as unknown as T;
  }

  if (value !== null && typeof value === 'object') {
    const clean: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
      if (v !== undefined) {
        clean[k] = sanitizeForFirestore(v);
      }
    }
    return clean as T;
  }

  return value;
}

type BatchWriteOp = {
  collectionName: string;
  docId: string;
  data: Record<string, unknown> | object;
  merge?: boolean;
};

async function commitInChunks(operations: BatchWriteOp[]): Promise<void> {
  const CHUNK_SIZE = 350;
  for (let i = 0; i < operations.length; i += CHUNK_SIZE) {
    const chunk = operations.slice(i, i + CHUNK_SIZE);
    const batch = writeBatch(db);
    chunk.forEach(op => {
      const ref = doc(db, op.collectionName, op.docId);
      const cleanData = sanitizeForFirestore(op.data) as Record<string, unknown>;
      if (op.merge) {
        batch.set(ref, cleanData, { merge: true });
      } else {
        batch.set(ref, cleanData);
      }
    });
    await batch.commit();
  }
}

// ================= USERS =================
export function subscribeUsers(
  onData: (users: User[]) => void,
  onError?: (err: unknown) => void
) {
  return onSnapshot(
    collection(db, USERS_COLLECTION),
    snapshot => {
      const data: User[] = [];
      snapshot.forEach(docSnap => {
        data.push(docSnap.data() as User);
      });
      onData(data);
    },
    err => {
      if (onError) {
        console.error('Firestore subscribeUsers error:', err);
        onError(err);
      } else {
        handleFirestoreError(err, OperationType.GET, USERS_COLLECTION);
      }
    }
  );
}

export async function saveUserToFirestore(user: User): Promise<void> {
  const path = `${USERS_COLLECTION}/${user.id}`;
  try {
    await setDoc(doc(db, USERS_COLLECTION, user.id), sanitizeForFirestore(user), {
      merge: true
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function deleteUserFromFirestore(userId: string): Promise<void> {
  const path = `${USERS_COLLECTION}/${userId}`;
  try {
    await deleteDoc(doc(db, USERS_COLLECTION, userId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

// ================= COURSES =================
export function subscribeCourses(
  onData: (courses: Course[]) => void,
  onError?: (err: unknown) => void
) {
  return onSnapshot(
    collection(db, COURSES_COLLECTION),
    snapshot => {
      const data: Course[] = [];
      snapshot.forEach(docSnap => {
        const course = docSnap.data() as Course;
        data.push({
          ...course,
          bannerUrl:
            course.bannerUrl ||
            generateCourseBanner({
              code: course.code,
              nameAr: course.nameAr,
              nameEn: course.nameEn,
              departmentId: course.departmentId,
              level: course.level
            })
        });
      });
      onData(data);
    },
    err => {
      if (onError) {
        console.error('Firestore subscribeCourses error:', err);
        onError(err);
      } else {
        handleFirestoreError(err, OperationType.GET, COURSES_COLLECTION);
      }
    }
  );
}

export async function saveCourseToFirestore(course: Course): Promise<void> {
  const path = `${COURSES_COLLECTION}/${course.code}`;
  const enrichedCourse: Course = {
    ...course,
    bannerUrl:
      course.bannerUrl ||
      generateCourseBanner({
        code: course.code,
        nameAr: course.nameAr,
        nameEn: course.nameEn,
        departmentId: course.departmentId,
        level: course.level
      })
  };
  try {
    await setDoc(
      doc(db, COURSES_COLLECTION, course.code),
      sanitizeForFirestore(enrichedCourse),
      { merge: true }
    );
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function deleteCourseFromFirestore(courseCode: string): Promise<void> {
  const path = `${COURSES_COLLECTION}/${courseCode}`;
  try {
    await deleteDoc(doc(db, COURSES_COLLECTION, courseCode));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

// ================= EXAMS =================
export function subscribeExams(
  onData: (exams: Exam[]) => void,
  onError?: (err: unknown) => void
) {
  return onSnapshot(
    collection(db, EXAMS_COLLECTION),
    snapshot => {
      const data: Exam[] = [];
      snapshot.forEach(docSnap => {
        data.push(docSnap.data() as Exam);
      });
      onData(data);
    },
    err => {
      if (onError) {
        console.error('Firestore subscribeExams error:', err);
        onError(err);
      } else {
        handleFirestoreError(err, OperationType.GET, EXAMS_COLLECTION);
      }
    }
  );
}

export async function saveExamToFirestore(exam: Exam): Promise<void> {
  const path = `${EXAMS_COLLECTION}/${exam.id}`;
  try {
    await setDoc(doc(db, EXAMS_COLLECTION, exam.id), sanitizeForFirestore(exam), {
      merge: true
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function deleteExamFromFirestore(examId: string): Promise<void> {
  const path = `${EXAMS_COLLECTION}/${examId}`;
  try {
    await deleteDoc(doc(db, EXAMS_COLLECTION, examId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

// ================= SUBMISSIONS =================
export function subscribeSubmissions(
  onData: (subs: ExamSubmission[]) => void,
  onError?: (err: unknown) => void
) {
  return onSnapshot(
    collection(db, SUBMISSIONS_COLLECTION),
    snapshot => {
      const data: ExamSubmission[] = [];
      snapshot.forEach(docSnap => {
        data.push(docSnap.data() as ExamSubmission);
      });
      onData(data);
    },
    err => {
      if (onError) {
        console.error('Firestore subscribeSubmissions error:', err);
        onError(err);
      } else {
        handleFirestoreError(err, OperationType.GET, SUBMISSIONS_COLLECTION);
      }
    }
  );
}

export async function saveSubmissionToFirestore(submission: ExamSubmission): Promise<void> {
  const path = `${SUBMISSIONS_COLLECTION}/${submission.id}`;
  try {
    await setDoc(
      doc(db, SUBMISSIONS_COLLECTION, submission.id),
      sanitizeForFirestore(submission),
      { merge: true }
    );
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function saveSubmissionsBatchToFirestore(
  submissions: ExamSubmission[]
): Promise<void> {
  if (submissions.length === 0) return;
  try {
    await commitInChunks(
      submissions.map(sub => ({
        collectionName: SUBMISSIONS_COLLECTION,
        docId: sub.id,
        data: sub,
        merge: true
      }))
    );
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, SUBMISSIONS_COLLECTION);
  }
}

export async function deleteSubmissionFromFirestore(submissionId: string): Promise<void> {
  const path = `${SUBMISSIONS_COLLECTION}/${submissionId}`;
  try {
    await deleteDoc(doc(db, SUBMISSIONS_COLLECTION, submissionId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function deleteSubmissionsBatchFromFirestore(
  submissionIds: string[]
): Promise<void> {
  if (submissionIds.length === 0) return;
  const CHUNK_SIZE = 350;
  try {
    for (let i = 0; i < submissionIds.length; i += CHUNK_SIZE) {
      const chunk = submissionIds.slice(i, i + CHUNK_SIZE);
      const batch = writeBatch(db);
      chunk.forEach(subId => {
        batch.delete(doc(db, SUBMISSIONS_COLLECTION, subId));
      });
      await batch.commit();
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, SUBMISSIONS_COLLECTION);
  }
}

export async function updateSubmissionGradeInFirestore(
  submissionId: string,
  examScore: number,
  courseworkScore: number,
  extra?: {
    essayGrades?: Record<string, number>;
    pendingManualGrading?: boolean;
    trainerFeedback?: string;
    rawScore?: number;
    rawTotalScore?: number;
  }
): Promise<void> {
  const validExam = Math.min(60, Math.max(0, Number(examScore) || 0));
  const validCoursework = Math.min(40, Math.max(0, Number(courseworkScore) || 0));
  const finalTotal = Math.min(100, Math.max(0, validExam + validCoursework));
  const isPassed = finalTotal >= 60;
  const path = `${SUBMISSIONS_COLLECTION}/${submissionId}`;

  const payload: Record<string, unknown> = {
    examScore: validExam,
    courseworkScore: validCoursework,
    score: extra?.rawScore !== undefined ? extra.rawScore : validExam,
    totalScore: extra?.rawTotalScore !== undefined ? extra.rawTotalScore : 60,
    finalTotalScore: finalTotal,
    percentage: finalTotal,
    isPassed
  };

  if (extra?.essayGrades !== undefined) {
    payload.essayGrades = extra.essayGrades;
  }
  if (extra?.pendingManualGrading !== undefined) {
    payload.pendingManualGrading = extra.pendingManualGrading;
  }
  if (extra?.trainerFeedback !== undefined) {
    payload.trainerFeedback = extra.trainerFeedback.slice(0, 2000);
  }

  try {
    await updateDoc(doc(db, SUBMISSIONS_COLLECTION, submissionId), sanitizeForFirestore(payload));
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

// ================= TRAINEE FEEDBACK SURVEYS (نتيجة استطلاع آراء المتدربين) =================
export function subscribeSurveys(
  onData: (surveys: TraineeSurveyResult[]) => void,
  onError?: (err: unknown) => void
) {
  return onSnapshot(
    collection(db, SURVEYS_COLLECTION),
    snapshot => {
      const data: TraineeSurveyResult[] = [];
      snapshot.forEach(docSnap => {
        data.push(docSnap.data() as TraineeSurveyResult);
      });
      onData(data);
    },
    err => {
      if (onError) {
        console.error('Firestore subscribeSurveys error:', err);
        onError(err);
      } else {
        handleFirestoreError(err, OperationType.GET, SURVEYS_COLLECTION);
      }
    }
  );
}

export async function saveSurveyToFirestore(survey: TraineeSurveyResult): Promise<void> {
  const path = `${SURVEYS_COLLECTION}/${survey.id}`;
  try {
    await setDoc(
      doc(db, SURVEYS_COLLECTION, survey.id),
      sanitizeForFirestore(survey),
      { merge: true }
    );
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

// ================= EVALUATION MEETINGS =================
export function subscribeEvaluationMeetings(
  onData: (meetings: EvaluationMeeting[]) => void,
  onError?: (err: unknown) => void
) {
  return onSnapshot(
    collection(db, EVALUATION_MEETINGS_COLLECTION),
    snapshot => {
      const data: EvaluationMeeting[] = [];
      snapshot.forEach(docSnap => {
        data.push(docSnap.data() as EvaluationMeeting);
      });
      onData(data.sort((a, b) => (b.date || '').localeCompare(a.date || '')));
    },
    err => {
      if (onError) {
        console.error('Firestore subscribeEvaluationMeetings error:', err);
        onError(err);
      } else {
        handleFirestoreError(err, OperationType.GET, EVALUATION_MEETINGS_COLLECTION);
      }
    }
  );
}

export async function saveEvaluationMeetingToFirestore(meeting: EvaluationMeeting): Promise<void> {
  const path = `${EVALUATION_MEETINGS_COLLECTION}/${meeting.id}`;
  try {
    await setDoc(
      doc(db, EVALUATION_MEETINGS_COLLECTION, meeting.id),
      sanitizeForFirestore(meeting),
      { merge: true }
    );
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function deleteEvaluationMeetingFromFirestore(meetingId: string): Promise<void> {
  const path = `${EVALUATION_MEETINGS_COLLECTION}/${meetingId}`;
  try {
    await deleteDoc(doc(db, EVALUATION_MEETINGS_COLLECTION, meetingId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

// ================= ARCHIVED EVALUATION MEETINGS =================
export function subscribeArchivedMeetings(
  onData: (archived: ArchivedMeetingRecord[]) => void,
  onError?: (err: unknown) => void
) {
  return onSnapshot(
    collection(db, EVALUATION_MEETINGS_ARCHIVE_COLLECTION),
    snapshot => {
      const data: ArchivedMeetingRecord[] = [];
      snapshot.forEach(docSnap => {
        data.push(docSnap.data() as ArchivedMeetingRecord);
      });
      onData(data.sort((a, b) => (b.date || '').localeCompare(a.date || '')));
    },
    err => {
      if (onError) {
        console.error('Firestore subscribeArchivedMeetings error:', err);
        onError(err);
      } else {
        handleFirestoreError(err, OperationType.GET, EVALUATION_MEETINGS_ARCHIVE_COLLECTION);
      }
    }
  );
}

export async function archiveMeetingsBatchToFirestore(
  records: ArchivedMeetingRecord[]
): Promise<void> {
  if (records.length === 0) return;
  try {
    const CHUNK_SIZE = 150; // 2 ops per record => max 300 batch ops (< 500 limit)
    for (let i = 0; i < records.length; i += CHUNK_SIZE) {
      const chunk = records.slice(i, i + CHUNK_SIZE);
      const batch = writeBatch(db);
      chunk.forEach(record => {
        const archiveRef = doc(db, EVALUATION_MEETINGS_ARCHIVE_COLLECTION, record.id);
        const activeRef = doc(db, EVALUATION_MEETINGS_COLLECTION, record.id);
        batch.set(archiveRef, sanitizeForFirestore(record as object) as Record<string, unknown>, {
          merge: true
        });
        batch.delete(activeRef);
      });
      await batch.commit();
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, EVALUATION_MEETINGS_ARCHIVE_COLLECTION);
  }
}

export async function restoreArchivedMeetingBatchToFirestore(
  meeting: EvaluationMeeting
): Promise<void> {
  const path = `${EVALUATION_MEETINGS_COLLECTION}/${meeting.id}`;
  try {
    const batch = writeBatch(db);
    const activeRef = doc(db, EVALUATION_MEETINGS_COLLECTION, meeting.id);
    const archiveRef = doc(db, EVALUATION_MEETINGS_ARCHIVE_COLLECTION, meeting.id);
    batch.set(activeRef, sanitizeForFirestore(meeting as object) as Record<string, unknown>);
    batch.delete(archiveRef);
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function saveArchivedMeetingToFirestore(
  record: ArchivedMeetingRecord
): Promise<void> {
  const path = `${EVALUATION_MEETINGS_ARCHIVE_COLLECTION}/${record.id}`;
  try {
    await setDoc(
      doc(db, EVALUATION_MEETINGS_ARCHIVE_COLLECTION, record.id),
      sanitizeForFirestore(record as object) as Record<string, unknown>,
      { merge: true }
    );
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function deleteArchivedMeetingFromFirestore(archiveId: string): Promise<void> {
  const path = `${EVALUATION_MEETINGS_ARCHIVE_COLLECTION}/${archiveId}`;
  try {
    await deleteDoc(doc(db, EVALUATION_MEETINGS_ARCHIVE_COLLECTION, archiveId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

// ================= MEETING NOTIFICATIONS =================
export function subscribeMeetingNotifications(
  onData: (notifications: MeetingNotification[]) => void,
  onError?: (err: unknown) => void
) {
  return onSnapshot(
    collection(db, MEETING_NOTIFICATIONS_COLLECTION),
    snapshot => {
      const data: MeetingNotification[] = [];
      snapshot.forEach(docSnap => {
        data.push(docSnap.data() as MeetingNotification);
      });
      onData(data.sort((a, b) => (b.createdAt || '').localeCompare(a.createdAt || '')));
    },
    err => {
      if (onError) {
        console.error('Firestore subscribeMeetingNotifications error:', err);
        onError(err);
      } else {
        handleFirestoreError(err, OperationType.GET, MEETING_NOTIFICATIONS_COLLECTION);
      }
    }
  );
}

export async function saveMeetingNotificationToFirestore(
  notification: MeetingNotification
): Promise<void> {
  const path = `${MEETING_NOTIFICATIONS_COLLECTION}/${notification.id}`;
  try {
    await setDoc(
      doc(db, MEETING_NOTIFICATIONS_COLLECTION, notification.id),
      sanitizeForFirestore(notification),
      { merge: true }
    );
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function deleteMeetingNotificationFromFirestore(notificationId: string): Promise<void> {
  const path = `${MEETING_NOTIFICATIONS_COLLECTION}/${notificationId}`;
  try {
    await deleteDoc(doc(db, MEETING_NOTIFICATIONS_COLLECTION, notificationId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

// ================= EVALUATION CRITERIA REVIEWS =================
export function subscribeCriteriaReviews(
  onData: (reviews: EvaluationCriteriaReview[]) => void,
  onError?: (err: unknown) => void
) {
  return onSnapshot(
    collection(db, EVALUATION_CRITERIA_COLLECTION),
    snapshot => {
      const data: EvaluationCriteriaReview[] = [];
      snapshot.forEach(docSnap => {
        data.push(docSnap.data() as EvaluationCriteriaReview);
      });
      onData(data.sort((a, b) => (b.reviewDate || '').localeCompare(a.reviewDate || '')));
    },
    err => {
      if (onError) {
        console.error('Firestore subscribeCriteriaReviews error:', err);
        onError(err);
      } else {
        handleFirestoreError(err, OperationType.GET, EVALUATION_CRITERIA_COLLECTION);
      }
    }
  );
}

export async function saveCriteriaReviewToFirestore(
  review: EvaluationCriteriaReview
): Promise<void> {
  const path = `${EVALUATION_CRITERIA_COLLECTION}/${review.id}`;
  try {
    await setDoc(
      doc(db, EVALUATION_CRITERIA_COLLECTION, review.id),
      sanitizeForFirestore(review),
      { merge: true }
    );
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function deleteCriteriaReviewFromFirestore(reviewId: string): Promise<void> {
  const path = `${EVALUATION_CRITERIA_COLLECTION}/${reviewId}`;
  try {
    await deleteDoc(doc(db, EVALUATION_CRITERIA_COLLECTION, reviewId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

// ================= EVALUATION WORKFLOWS =================
export function subscribeEvaluationWorkflows(
  onData: (workflows: EvaluationWorkflowRecord[]) => void,
  onError?: (err: unknown) => void
) {
  return onSnapshot(
    collection(db, EVALUATION_WORKFLOWS_COLLECTION),
    snapshot => {
      const data: EvaluationWorkflowRecord[] = [];
      snapshot.forEach(docSnap => {
        data.push(docSnap.data() as EvaluationWorkflowRecord);
      });
      onData(data);
    },
    err => {
      if (onError) {
        console.error('Firestore subscribeEvaluationWorkflows error:', err);
        onError(err);
      } else {
        handleFirestoreError(err, OperationType.GET, EVALUATION_WORKFLOWS_COLLECTION);
      }
    }
  );
}

export async function saveEvaluationWorkflowToFirestore(
  workflow: EvaluationWorkflowRecord
): Promise<void> {
  const path = `${EVALUATION_WORKFLOWS_COLLECTION}/${workflow.id}`;
  try {
    await setDoc(
      doc(db, EVALUATION_WORKFLOWS_COLLECTION, workflow.id),
      sanitizeForFirestore(workflow),
      { merge: true }
    );
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function deleteEvaluationWorkflowFromFirestore(workflowId: string): Promise<void> {
  const path = `${EVALUATION_WORKFLOWS_COLLECTION}/${workflowId}`;
  try {
    await deleteDoc(doc(db, EVALUATION_WORKFLOWS_COLLECTION, workflowId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

// ================= EVALUATION OFFICIAL FORM RECORDS =================
export function subscribeEvaluationForms(
  onData: (forms: EvaluationFormRecord[]) => void,
  onError?: (err: unknown) => void
) {
  return onSnapshot(
    collection(db, EVALUATION_FORMS_COLLECTION),
    snapshot => {
      const data: EvaluationFormRecord[] = [];
      snapshot.forEach(docSnap => {
        data.push(docSnap.data() as EvaluationFormRecord);
      });
      onData(data.sort((a, b) => (b.recordDate || '').localeCompare(a.recordDate || '')));
    },
    err => {
      if (onError) {
        console.error('Firestore subscribeEvaluationForms error:', err);
        onError(err);
      } else {
        handleFirestoreError(err, OperationType.GET, EVALUATION_FORMS_COLLECTION);
      }
    }
  );
}

export async function saveEvaluationFormToFirestore(form: EvaluationFormRecord): Promise<void> {
  const path = `${EVALUATION_FORMS_COLLECTION}/${form.id}`;
  try {
    await setDoc(
      doc(db, EVALUATION_FORMS_COLLECTION, form.id),
      sanitizeForFirestore(form),
      { merge: true }
    );
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function deleteEvaluationFormFromFirestore(recordId: string): Promise<void> {
  const path = `${EVALUATION_FORMS_COLLECTION}/${recordId}`;
  try {
    await deleteDoc(doc(db, EVALUATION_FORMS_COLLECTION, recordId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

// ================= DRIVE PACK: TRAINER PORTFOLIOS =================
export function subscribeTrainerPortfolios(
  onData: (records: TrainerPortfolioRecord[]) => void,
  onError?: (err: unknown) => void
) {
  return onSnapshot(
    collection(db, TRAINER_PORTFOLIOS_COLLECTION),
    snapshot => {
      const data: TrainerPortfolioRecord[] = [];
      snapshot.forEach(docSnap => {
        data.push(docSnap.data() as TrainerPortfolioRecord);
      });
      onData(data.sort((a, b) => (b.updatedAt || '').localeCompare(a.updatedAt || '')));
    },
    err => {
      if (onError) {
        console.error('Firestore subscribeTrainerPortfolios error:', err);
        onError(err);
      } else {
        handleFirestoreError(err, OperationType.GET, TRAINER_PORTFOLIOS_COLLECTION);
      }
    }
  );
}

export async function saveTrainerPortfolioToFirestore(
  record: TrainerPortfolioRecord
): Promise<void> {
  const path = `${TRAINER_PORTFOLIOS_COLLECTION}/${record.id}`;
  try {
    await setDoc(
      doc(db, TRAINER_PORTFOLIOS_COLLECTION, record.id),
      sanitizeForFirestore(record),
      { merge: true }
    );
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function deleteTrainerPortfolioFromFirestore(recordId: string): Promise<void> {
  const path = `${TRAINER_PORTFOLIOS_COLLECTION}/${recordId}`;
  try {
    await deleteDoc(doc(db, TRAINER_PORTFOLIOS_COLLECTION, recordId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

// ================= DRIVE PACK: STAKEHOLDER FEEDBACKS =================
export function subscribeStakeholderFeedbacks(
  onData: (records: StakeholderFeedbackRecord[]) => void,
  onError?: (err: unknown) => void
) {
  return onSnapshot(
    collection(db, STAKEHOLDER_FEEDBACKS_COLLECTION),
    snapshot => {
      const data: StakeholderFeedbackRecord[] = [];
      snapshot.forEach(docSnap => {
        data.push(docSnap.data() as StakeholderFeedbackRecord);
      });
      onData(data.sort((a, b) => (b.reportDate || '').localeCompare(a.reportDate || '')));
    },
    err => {
      if (onError) {
        console.error('Firestore subscribeStakeholderFeedbacks error:', err);
        onError(err);
      } else {
        handleFirestoreError(err, OperationType.GET, STAKEHOLDER_FEEDBACKS_COLLECTION);
      }
    }
  );
}

export async function saveStakeholderFeedbackToFirestore(
  record: StakeholderFeedbackRecord
): Promise<void> {
  const path = `${STAKEHOLDER_FEEDBACKS_COLLECTION}/${record.id}`;
  try {
    await setDoc(
      doc(db, STAKEHOLDER_FEEDBACKS_COLLECTION, record.id),
      sanitizeForFirestore(record),
      { merge: true }
    );
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function deleteStakeholderFeedbackFromFirestore(recordId: string): Promise<void> {
  const path = `${STAKEHOLDER_FEEDBACKS_COLLECTION}/${recordId}`;
  try {
    await deleteDoc(doc(db, STAKEHOLDER_FEEDBACKS_COLLECTION, recordId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

// ================= DRIVE PACK: GRADUATE TRACKS =================
export function subscribeGraduateTracks(
  onData: (records: GraduateTrackRecord[]) => void,
  onError?: (err: unknown) => void
) {
  return onSnapshot(
    collection(db, GRADUATE_TRACKS_COLLECTION),
    snapshot => {
      const data: GraduateTrackRecord[] = [];
      snapshot.forEach(docSnap => {
        data.push(docSnap.data() as GraduateTrackRecord);
      });
      onData(data.sort((a, b) => (b.recordedAt || '').localeCompare(a.recordedAt || '')));
    },
    err => {
      if (onError) {
        console.error('Firestore subscribeGraduateTracks error:', err);
        onError(err);
      } else {
        handleFirestoreError(err, OperationType.GET, GRADUATE_TRACKS_COLLECTION);
      }
    }
  );
}

export async function saveGraduateTrackToFirestore(record: GraduateTrackRecord): Promise<void> {
  const path = `${GRADUATE_TRACKS_COLLECTION}/${record.id}`;
  try {
    await setDoc(
      doc(db, GRADUATE_TRACKS_COLLECTION, record.id),
      sanitizeForFirestore(record),
      { merge: true }
    );
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function deleteGraduateTrackFromFirestore(recordId: string): Promise<void> {
  const path = `${GRADUATE_TRACKS_COLLECTION}/${recordId}`;
  try {
    await deleteDoc(doc(db, GRADUATE_TRACKS_COLLECTION, recordId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

async function ensureDrivePackCollectionsSeeded(): Promise<void> {
  try {
    const portfoliosSnap = await getDocs(collection(db, TRAINER_PORTFOLIOS_COLLECTION));
    if (portfoliosSnap.empty) {
      await commitInChunks(
        INITIAL_TRAINER_PORTFOLIOS.map(item => ({
          collectionName: TRAINER_PORTFOLIOS_COLLECTION,
          docId: item.id,
          data: item
        }))
      );
    }
  } catch (error) {
    console.warn('Trainer portfolios seed check skipped:', error);
  }

  try {
    const feedbacksSnap = await getDocs(collection(db, STAKEHOLDER_FEEDBACKS_COLLECTION));
    if (feedbacksSnap.empty) {
      await commitInChunks(
        INITIAL_STAKEHOLDER_FEEDBACKS.map(item => ({
          collectionName: STAKEHOLDER_FEEDBACKS_COLLECTION,
          docId: item.id,
          data: item
        }))
      );
    }
  } catch (error) {
    console.warn('Stakeholder feedbacks seed check skipped:', error);
  }

  try {
    const tracksSnap = await getDocs(collection(db, GRADUATE_TRACKS_COLLECTION));
    if (tracksSnap.empty) {
      await commitInChunks(
        INITIAL_GRADUATE_TRACKS.map(item => ({
          collectionName: GRADUATE_TRACKS_COLLECTION,
          docId: item.id,
          data: item
        }))
      );
    }
  } catch (error) {
    console.warn('Graduate tracks seed check skipped:', error);
  }
}

async function deleteCollectionInChunks(collectionName: string): Promise<void> {
  const snap = await getDocs(collection(db, collectionName));
  if (snap.empty) return;

  const docs = snap.docs;
  const CHUNK_SIZE = 350;
  for (let i = 0; i < docs.length; i += CHUNK_SIZE) {
    const chunk = docs.slice(i, i + CHUNK_SIZE);
    const batch = writeBatch(db);
    chunk.forEach(d => batch.delete(d.ref));
    await batch.commit();
  }
}

// ================= SEEDING & ONE-TIME 1448/1449 MIGRATION =================
export async function seedInitialDataIfEmpty(
  initialUsers: User[],
  initialCourses: Course[],
  initialExams: Exam[],
  initialSubmissions: ExamSubmission[]
): Promise<void> {
  let migrationAlreadyApplied = false;

  try {
    const metaSnap = await getDoc(doc(db, SYSTEM_META_COLLECTION, MIGRATION_1448_DOC_ID));
    migrationAlreadyApplied = metaSnap.exists();
  } catch (error) {
    console.warn('Could not read migration marker, checking collections directly:', error);
  }

  if (!migrationAlreadyApplied) {
    try {
      // 1. Delete ALL currently added exams and old submissions
      await deleteCollectionInChunks(EXAMS_COLLECTION);
      await deleteCollectionInChunks(SUBMISSIONS_COLLECTION);

      // 2. Replace ALL courses with the new 1448/1449 curriculum
      await deleteCollectionInChunks(COURSES_COLLECTION);
      await commitInChunks(
        initialCourses.map(c => ({
          collectionName: COURSES_COLLECTION,
          docId: c.code,
          data: {
            ...c,
            bannerUrl:
              c.bannerUrl ||
              generateCourseBanner({
                code: c.code,
                nameAr: c.nameAr,
                nameEn: c.nameEn,
                departmentId: c.departmentId,
                level: c.level
              })
          }
        }))
      );

      // 3. Replace ALL users with the updated admins, trainers (incl. عبدالله العنزي), and 35 trainees with unique passwords
      await deleteCollectionInChunks(USERS_COLLECTION);
      await commitInChunks(
        initialUsers.map(u => ({
          collectionName: USERS_COLLECTION,
          docId: u.id,
          data: u
        }))
      );

      // 4. Write any initial exams/submissions if provided (currently empty [])
      if (initialExams.length > 0) {
        await commitInChunks(
          initialExams.map(e => ({
            collectionName: EXAMS_COLLECTION,
            docId: e.id,
            data: e
          }))
        );
      }
      if (initialSubmissions.length > 0) {
        await commitInChunks(
          initialSubmissions.map(s => ({
            collectionName: SUBMISSIONS_COLLECTION,
            docId: s.id,
            data: s
          }))
        );
      }

      // 5. Mark migrations as executed so future sessions preserve newly created exams and edits
      await setDoc(doc(db, SYSTEM_META_COLLECTION, MIGRATION_1448_DOC_ID), {
        migrationVersion: MIGRATION_1448_DOC_ID,
        executedAt: new Date().toISOString()
      });
      await setDoc(doc(db, SYSTEM_META_COLLECTION, MIGRATION_TRAINER_CREDS_DOC_ID), {
        migrationVersion: MIGRATION_TRAINER_CREDS_DOC_ID,
        executedAt: new Date().toISOString()
      });
      await setDoc(doc(db, SYSTEM_META_COLLECTION, MIGRATION_TRAINER_UNIFIED_PASS_DOC_ID), {
        migrationVersion: MIGRATION_TRAINER_UNIFIED_PASS_DOC_ID,
        executedAt: new Date().toISOString()
      });

      await ensureDrivePackCollectionsSeeded();
      return;
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, SYSTEM_META_COLLECTION);
    }
  }

  // Post-migration incremental safety checks (preserve user additions & new exams)
  try {
    const usersSnap = await getDocs(collection(db, USERS_COLLECTION));
    if (usersSnap.empty) {
      await commitInChunks(
        initialUsers.map(u => ({
          collectionName: USERS_COLLECTION,
          docId: u.id,
          data: u
        }))
      );
    } else {
      const existingIds = new Set<string>();
      const avatarBackfills: BatchWriteOp[] = [];
      usersSnap.forEach(d => {
        existingIds.add(d.id);
        const u = d.data() as User;
        if (d.id === 'trainer-bridging' && u.name.includes('مرسي')) {
          avatarBackfills.push({
            collectionName: USERS_COLLECTION,
            docId: u.id,
            data: {
              name: 'أحمد المراكبي',
              specialization: 'مواد التجسير والمستوى التكميلي',
              departmentId: 'bridging',
              avatar: u.avatar || getDefaultSaudiAvatar(u.traineeNumber ?? u.id)
            },
            merge: true
          });
        } else if (!u.avatar) {
          avatarBackfills.push({
            collectionName: USERS_COLLECTION,
            docId: u.id,
            data: {
              avatar: getDefaultSaudiAvatar(u.traineeNumber ?? u.id)
            },
            merge: true
          });
        }
      });
      const missingUsers = initialUsers.filter(u => !existingIds.has(u.id));
      if (missingUsers.length > 0) {
        await commitInChunks(
          missingUsers.map(u => ({
            collectionName: USERS_COLLECTION,
            docId: u.id,
            data: u
          }))
        );
      }
      if (avatarBackfills.length > 0) {
        await commitInChunks(avatarBackfills);
      }

      // One-time safe migration: Update all trainer usernames & passwords without '#'
      // Strictly preserves ALL exams (including all published exams in Surveying) & submissions
      let trainerCredsMigrated = false;
      try {
        const trainerCredsMetaSnap = await getDoc(
          doc(db, SYSTEM_META_COLLECTION, MIGRATION_TRAINER_CREDS_DOC_ID)
        );
        trainerCredsMigrated = trainerCredsMetaSnap.exists();
      } catch (err) {
        console.warn('Could not read trainer credentials migration marker:', err);
      }

      if (!trainerCredsMigrated) {
        const seedTrainers = initialUsers.filter(u => u.role === 'trainer');
        const seedTrainerIds = new Set(seedTrainers.map(t => t.id));
        const trainerUpdates: BatchWriteOp[] = seedTrainers.map(trainer => ({
          collectionName: USERS_COLLECTION,
          docId: trainer.id,
          data: trainer,
          merge: true
        }));

        usersSnap.forEach(d => {
          const u = d.data() as User;
          if (
            u.role === 'trainer' &&
            !seedTrainerIds.has(u.id) &&
            (Boolean(u.password?.includes('#')) || Boolean(u.email?.includes('#')))
          ) {
            trainerUpdates.push({
              collectionName: USERS_COLLECTION,
              docId: u.id,
              data: {
                ...u,
                email: u.email.replace(/#/g, ''),
                password: u.password ? u.password.replace(/#/g, '@') : u.password
              },
              merge: true
            });
          }
        });

        if (trainerUpdates.length > 0) {
          await commitInChunks(trainerUpdates);
        }

        await setDoc(doc(db, SYSTEM_META_COLLECTION, MIGRATION_TRAINER_CREDS_DOC_ID), {
          migrationVersion: MIGRATION_TRAINER_CREDS_DOC_ID,
          executedAt: new Date().toISOString()
        });
      }

      // One-time safe migration: Set unified password Mmb123456# for all trainers
      // Strictly preserves ALL exams (including published exams in Surveying) & submissions
      let trainerUnifiedPassMigrated = false;
      try {
        const unifiedMetaSnap = await getDoc(
          doc(db, SYSTEM_META_COLLECTION, MIGRATION_TRAINER_UNIFIED_PASS_DOC_ID)
        );
        trainerUnifiedPassMigrated = unifiedMetaSnap.exists();
      } catch (err) {
        console.warn('Could not read unified trainer password migration marker:', err);
      }

      if (!trainerUnifiedPassMigrated) {
        const seedTrainers = initialUsers.filter(u => u.role === 'trainer');
        const seedTrainerIds = new Set(seedTrainers.map(t => t.id));
        const unifiedUpdates: BatchWriteOp[] = seedTrainers.map(trainer => ({
          collectionName: USERS_COLLECTION,
          docId: trainer.id,
          data: {
            ...trainer,
            password: 'Mmb123456#'
          },
          merge: true
        }));

        usersSnap.forEach(d => {
          const u = d.data() as User;
          if (u.role === 'trainer' && !seedTrainerIds.has(u.id)) {
            unifiedUpdates.push({
              collectionName: USERS_COLLECTION,
              docId: u.id,
              data: {
                ...u,
                password: 'Mmb123456#'
              },
              merge: true
            });
          }
        });

        if (unifiedUpdates.length > 0) {
          await commitInChunks(unifiedUpdates);
        }

        await setDoc(doc(db, SYSTEM_META_COLLECTION, MIGRATION_TRAINER_UNIFIED_PASS_DOC_ID), {
          migrationVersion: MIGRATION_TRAINER_UNIFIED_PASS_DOC_ID,
          executedAt: new Date().toISOString()
        });
      }
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, USERS_COLLECTION);
  }

  try {
    const coursesSnap = await getDocs(collection(db, COURSES_COLLECTION));
    if (coursesSnap.empty) {
      await commitInChunks(
        initialCourses.map(c => ({
          collectionName: COURSES_COLLECTION,
          docId: c.code,
          data: {
            ...c,
            bannerUrl:
              c.bannerUrl ||
              generateCourseBanner({
                code: c.code,
                nameAr: c.nameAr,
                nameEn: c.nameEn,
                departmentId: c.departmentId,
                level: c.level
              })
          }
        }))
      );
    } else {
      const courseBannerBackfills: BatchWriteOp[] = [];
      coursesSnap.forEach(d => {
        const c = d.data() as Course;
        if (!c.bannerUrl) {
          courseBannerBackfills.push({
            collectionName: COURSES_COLLECTION,
            docId: c.code,
            data: {
              bannerUrl: generateCourseBanner({
                code: c.code,
                nameAr: c.nameAr,
                nameEn: c.nameEn,
                departmentId: c.departmentId,
                level: c.level
              })
            },
            merge: true
          });
        }
      });
      if (courseBannerBackfills.length > 0) {
        await commitInChunks(courseBannerBackfills);
      }
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, COURSES_COLLECTION);
  }

  // Ensure initial Evaluation Meetings & Acceptance Criteria Reviews exist if both active and archive are empty
  try {
    const [meetingsSnap, archiveSnap] = await Promise.all([
      getDocs(collection(db, EVALUATION_MEETINGS_COLLECTION)),
      getDocs(collection(db, EVALUATION_MEETINGS_ARCHIVE_COLLECTION))
    ]);
    if (meetingsSnap.empty && archiveSnap.empty) {
      await commitInChunks(
        INITIAL_EVALUATION_MEETINGS.map(m => ({
          collectionName: EVALUATION_MEETINGS_COLLECTION,
          docId: m.id,
          data: m
        }))
      );
    }
  } catch (error) {
    console.warn('Evaluation meetings seed check skipped:', error);
  }

  try {
    const criteriaSnap = await getDocs(collection(db, EVALUATION_CRITERIA_COLLECTION));
    if (criteriaSnap.empty) {
      await commitInChunks(
        INITIAL_CRITERIA_REVIEWS.map(r => ({
          collectionName: EVALUATION_CRITERIA_COLLECTION,
          docId: r.id,
          data: r
        }))
      );
    }
  } catch (error) {
    console.warn('Evaluation criteria reviews seed check skipped:', error);
  }

  try {
    const formsSnap = await getDocs(collection(db, EVALUATION_FORMS_COLLECTION));
    if (formsSnap.empty) {
      await commitInChunks(
        INITIAL_EVALUATION_FORM_RECORDS.map(f => ({
          collectionName: EVALUATION_FORMS_COLLECTION,
          docId: f.id,
          data: f
        }))
      );
    }
  } catch (error) {
    console.warn('Evaluation form records seed check skipped:', error);
  }

  try {
    const workflowsSnap = await getDocs(collection(db, EVALUATION_WORKFLOWS_COLLECTION));
    if (workflowsSnap.empty) {
      const today = new Date().toISOString().slice(0, 10);
      const defaultWorkflow: EvaluationWorkflowRecord = {
        id: 'general-evaluation-pipeline',
        examId: 'general-evaluation-pipeline',
        examTitle: 'المسار التنفيذي العام لعمليات التقويم بالمعهد',
        departmentId: 'civil',
        courseCode: 'GENERAL-EVAL',
        currentStep: 2,
        steps: buildDefaultWorkflowSteps('المسار العام للتقويم والاختبارات', false),
        questionReviews: {},
        finalDecision: 'pending_review',
        updatedAt: today
      };
      await saveEvaluationWorkflowToFirestore(defaultWorkflow);
    }
  } catch (error) {
    console.warn('Evaluation workflows seed check skipped:', error);
  }

  await ensureDrivePackCollectionsSeeded();

  // One-time safe top-up: ensure all 4 departments have starter forms, portfolios, and feedback records
  // Strictly inserts ONLY missing starter IDs; never overwrites user edits or exams.
  try {
    const fourDeptMetaSnap = await getDoc(
      doc(db, SYSTEM_META_COLLECTION, MIGRATION_4DEPTS_EVAL_FORMS_DOC_ID)
    );
    if (!fourDeptMetaSnap.exists()) {
      const [formsSnap, portfoliosSnap, feedbacksSnap, tracksSnap] = await Promise.all([
        getDocs(collection(db, EVALUATION_FORMS_COLLECTION)),
        getDocs(collection(db, TRAINER_PORTFOLIOS_COLLECTION)),
        getDocs(collection(db, STAKEHOLDER_FEEDBACKS_COLLECTION)),
        getDocs(collection(db, GRADUATE_TRACKS_COLLECTION))
      ]);

      const existingFormIds = new Set(formsSnap.docs.map(d => d.id));
      const existingPortfolioIds = new Set(portfoliosSnap.docs.map(d => d.id));
      const existingFeedbackIds = new Set(feedbacksSnap.docs.map(d => d.id));
      const existingTrackIds = new Set(tracksSnap.docs.map(d => d.id));

      const topUpOps: BatchWriteOp[] = [
        ...INITIAL_EVALUATION_FORM_RECORDS.filter(f => !existingFormIds.has(f.id)).map(f => ({
          collectionName: EVALUATION_FORMS_COLLECTION,
          docId: f.id,
          data: f
        })),
        ...INITIAL_TRAINER_PORTFOLIOS.filter(p => !existingPortfolioIds.has(p.id)).map(p => ({
          collectionName: TRAINER_PORTFOLIOS_COLLECTION,
          docId: p.id,
          data: p
        })),
        ...INITIAL_STAKEHOLDER_FEEDBACKS.filter(s => !existingFeedbackIds.has(s.id)).map(s => ({
          collectionName: STAKEHOLDER_FEEDBACKS_COLLECTION,
          docId: s.id,
          data: s
        })),
        ...INITIAL_GRADUATE_TRACKS.filter(t => !existingTrackIds.has(t.id)).map(t => ({
          collectionName: GRADUATE_TRACKS_COLLECTION,
          docId: t.id,
          data: t
        }))
      ];

      if (topUpOps.length > 0) {
        await commitInChunks(topUpOps);
      }

      await setDoc(doc(db, SYSTEM_META_COLLECTION, MIGRATION_4DEPTS_EVAL_FORMS_DOC_ID), {
        migrationVersion: MIGRATION_4DEPTS_EVAL_FORMS_DOC_ID,
        executedAt: new Date().toISOString()
      });
    }
  } catch (error) {
    console.warn('4-department evaluation top-up check skipped:', error);
  }
}
