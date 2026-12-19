import React, { createContext, useContext, useEffect, useRef, useState } from 'react';
import {
  DEPARTMENTS,
  DepartmentInfo,
  INITIAL_COURSES,
  INITIAL_EXAMS,
  INITIAL_SUBMISSIONS,
  INITIAL_USERS
} from '../data/initialData';
import {
  INITIAL_CRITERIA_REVIEWS,
  INITIAL_EVALUATION_MEETINGS,
  buildDefaultWorkflowSteps
} from '../data/evaluationSeedData';
import { INITIAL_EVALUATION_FORM_RECORDS } from '../data/evaluationFormsData';
import {
  INITIAL_GRADUATE_TRACKS,
  INITIAL_STAKEHOLDER_FEEDBACKS,
  INITIAL_TRAINER_PORTFOLIOS
} from '../data/evaluationDrivePackData';
import {
  archiveMeetingsBatchToFirestore,
  deleteCourseFromFirestore,
  deleteCriteriaReviewFromFirestore,
  deleteEvaluationFormFromFirestore,
  deleteEvaluationMeetingFromFirestore,
  deleteEvaluationWorkflowFromFirestore,
  deleteExamFromFirestore,
  deleteGraduateTrackFromFirestore,
  deleteMeetingNotificationFromFirestore,
  deleteArchivedMeetingFromFirestore,
  deleteStakeholderFeedbackFromFirestore,
  deleteSubmissionFromFirestore,
  deleteSubmissionsBatchFromFirestore,
  deleteTrainerPortfolioFromFirestore,
  deleteUserFromFirestore,
  restoreArchivedMeetingBatchToFirestore,
  saveCourseToFirestore,
  saveCriteriaReviewToFirestore,
  saveEvaluationFormToFirestore,
  saveEvaluationMeetingToFirestore,
  saveEvaluationWorkflowToFirestore,
  saveExamToFirestore,
  saveGraduateTrackToFirestore,
  saveMeetingNotificationToFirestore,
  saveArchivedMeetingToFirestore,
  saveStakeholderFeedbackToFirestore,
  saveSubmissionToFirestore,
  saveSubmissionsBatchToFirestore,
  saveSurveyToFirestore,
  saveTrainerPortfolioToFirestore,
  saveUserToFirestore,
  seedInitialDataIfEmpty,
  subscribeArchivedMeetings,
  subscribeCourses,
  subscribeCriteriaReviews,
  subscribeEvaluationForms,
  subscribeEvaluationMeetings,
  subscribeEvaluationWorkflows,
  subscribeExams,
  subscribeGraduateTracks,
  subscribeMeetingNotifications,
  subscribeStakeholderFeedbacks,
  subscribeSubmissions,
  subscribeSurveys,
  subscribeTrainerPortfolios,
  subscribeUsers,
  updateSubmissionGradeInFirestore
} from '../firebase/dbService';
import {
  ArchivedMeetingRecord,
  AutoArchiveConfig,
  Course,
  DecisionComplianceEvaluation,
  DepartmentId,
  EvaluationCriteriaReview,
  EvaluationFormRecord,
  EvaluationMeeting,
  EvaluationWorkflowRecord,
  Exam,
  ExamSubmission,
  ExamTraineeRoleAssignment,
  GraduateTrackRecord,
  MeetingNotification,
  MeetingSignature,
  Question,
  StakeholderFeedbackRecord,
  TraineeSurveyResult,
  TrainerPortfolioRecord,
  User,
  UserRole
} from '../types';
import { applyPdfScheduleDefaults } from '../data/activeSchedule';
import { generateCourseBanner } from '../utils/bannerGenerator';
import { getTraineeLevelEvaluationStatus } from '../utils/courseAccess';
import { formatLevelLabel } from '../utils/levels';
import {
  ADMIN_ONLY_COURSES_NOTICE,
  ADMIN_ONLY_EXAMS_DELETE_NOTICE,
  canSwitchDepartments
} from '../utils/permissions';
import {
  buildActiveMeetingFromArchive,
  buildArchivedMeetingRecord,
  evaluateMeetingAutoArchiveEligibility,
  loadAutoArchiveConfig,
  saveAutoArchiveConfig
} from '../utils/meetingArchiving';
import {
  normalizeTargetLevels,
  toLocalDateTimeInputValue
} from '../utils/examAccess';
import { getDefaultSaudiAvatar } from '../utils/saudiAvatars';
import { recalculateSubmissionForExamChange } from '../utils/submissionGrading';

interface AppContextType {
  currentUser: User;
  setCurrentUser: (user: User) => void;
  impersonatorAdmin: User | null;
  impersonateUser: (targetUser: User) => void;
  returnToAdminAccount: () => void;
  switchToAdminAccount: (adminUser: User) => void;
  users: User[];
  departments: DepartmentInfo[];
  courses: Course[];
  exams: Exam[];
  submissions: ExamSubmission[];
  surveys: TraineeSurveyResult[];
  evaluationMeetings: EvaluationMeeting[];
  archivedMeetings: ArchivedMeetingRecord[];
  autoArchiveConfig: AutoArchiveConfig;
  lastAutoArchiveInfo: { count: number; timestamp: string; titles: string[] } | null;
  meetingNotifications: MeetingNotification[];
  criteriaReviews: EvaluationCriteriaReview[];
  evaluationWorkflows: EvaluationWorkflowRecord[];
  evaluationFormRecords: EvaluationFormRecord[];
  trainerPortfolios: TrainerPortfolioRecord[];
  stakeholderFeedbacks: StakeholderFeedbackRecord[];
  graduateTracks: GraduateTrackRecord[];
  activeDepartmentId: DepartmentId | null;
  setActiveDepartmentId: (id: DepartmentId | null) => void;
  currentScreen: 'splash' | 'auth' | 'app';
  setCurrentScreen: (screen: 'splash' | 'auth' | 'app') => void;
  authMode: 'login' | 'register';
  setAuthMode: (mode: 'login' | 'register') => void;
  selectedRoleForAuth: UserRole;
  setSelectedRoleForAuth: (role: UserRole) => void;

  // Actions
  addTrainee: (trainee: Omit<User, 'id' | 'role' | 'createdAt'>) => User;
  registerUser: (user: User) => User;
  deleteTrainee: (id: string) => void;
  updateTrainee: (id: string, updates: Partial<User>) => void;
  updateTraineeProfile: (traineeId: string, updates: Partial<User>) => void;
  addCourse: (course: Course) => Course | null;
  updateCourse: (code: string, updates: Partial<Course>) => void;
  deleteCourse: (code: string, authorizationPassword: string) => { ok: boolean; error?: string };
  duplicateCourse: (
    sourceCode: string,
    options: {
      newCode: string;
      newNameAr?: string;
      newNameEn?: string;
      targetLevel: number;
      targetLevels?: number[];
      targetDepartmentId?: DepartmentId;
      isActiveInCurrentTerm?: boolean;
      isGeneralCourse?: boolean;
      copyEnrollments?: boolean;
    }
  ) => Course | null;
  autoPromoteEnabled: boolean;
  setAutoPromoteEnabled: (enabled: boolean) => void;
  lastAutoPromotionNotice: {
    id: string;
    traineeId: string;
    traineeName: string;
    fromLevel: number;
    toLevel: number;
    timestamp: string;
  } | null;
  clearAutoPromotionNotice: () => void;
  promoteTrainees: (
    traineeIds: string[],
    targetLevel?: number,
    reason?: string
  ) => { promotedCount: number; updatedUsers: User[] };
  runAutoPromotionForEligibleTrainees: () => {
    promotedCount: number;
    promotedNames: string[];
  };
  assignTraineeToCourse: (traineeId: string, courseCode: string) => void;
  removeTraineeFromCourse: (traineeId: string, courseCode: string) => void;
  assignCoursesToTrainee: (
    traineeId: string,
    courseCodes: string[],
    nextLevelNumber?: number
  ) => void;
  addExam: (exam: Omit<Exam, 'id' | 'createdAt'>) => Exam | null;
  updateExam: (id: string, updates: Partial<Exam>) => Exam | null;
  deleteExam: (id: string, authorizationPassword: string) => { ok: boolean; error?: string };
  assignExamTraineeRoles: (
    examId: string,
    assignments: ExamTraineeRoleAssignment[]
  ) => Exam | null;
  reuseExam: (
    sourceExamId: string,
    options?: {
      title?: string;
      startDate?: string;
      status?: 'published' | 'draft';
      departmentId?: DepartmentId;
      targetLevelNumbers?: number[];
      allowMultipleAttempts?: boolean;
      maxAttempts?: number;
      copyTraineeRoles?: boolean;
    }
  ) => Exam | null;
  submitExam: (submission: Omit<ExamSubmission, 'id' | 'submittedAt'>) => ExamSubmission;
  deleteSubmission: (submissionId: string) => void;
  deleteSubmissions: (submissionIds: string[]) => void;
  submitSurveyResult: (
    survey: Omit<TraineeSurveyResult, 'id' | 'submittedAt'>
  ) => TraineeSurveyResult;
  updateSubmissionGrade: (
    submissionId: string,
    examScore: number,
    courseworkScore: number,
    extra?: {
      essayGrades?: Record<string, number>;
      pendingManualGrading?: boolean;
      trainerFeedback?: string;
    }
  ) => void;
  addEvaluationMeeting: (
    meeting: Omit<EvaluationMeeting, 'id' | 'createdAt'>
  ) => EvaluationMeeting;
  updateEvaluationMeeting: (id: string, updates: Partial<EvaluationMeeting>) => void;
  deleteEvaluationMeeting: (id: string) => void;
  archiveMeetings: (
    items: Array<{ meeting: EvaluationMeeting; reason: string }>,
    mode: 'auto' | 'manual',
    actorName?: string
  ) => ArchivedMeetingRecord[];
  restoreArchivedMeeting: (archiveId: string) => EvaluationMeeting | null;
  deleteArchivedMeeting: (archiveId: string) => void;
  updateAutoArchiveConfig: (updates: Partial<AutoArchiveConfig>) => void;
  runAutoArchiveNow: () => ArchivedMeetingRecord[];
  evaluateMeetingDecisionCompliance: (
    meetingId: string,
    evaluation: DecisionComplianceEvaluation
  ) => void;
  saveMeetingSignatures: (meetingId: string, signatures: MeetingSignature[]) => void;
  addMeetingNotification: (
    notification: Omit<MeetingNotification, 'id' | 'createdAt'>
  ) => MeetingNotification;
  markMeetingNotificationRead: (notificationId: string, userId: string) => void;
  markAllMeetingNotificationsRead: (userId: string) => void;
  deleteMeetingNotification: (notificationId: string) => void;
  addCriteriaReview: (
    review: Omit<EvaluationCriteriaReview, 'id' | 'createdAt'>
  ) => EvaluationCriteriaReview;
  updateCriteriaReview: (id: string, updates: Partial<EvaluationCriteriaReview>) => void;
  deleteCriteriaReview: (id: string) => void;
  saveEvaluationWorkflow: (workflow: EvaluationWorkflowRecord) => void;
  addEvaluationFormRecord: (
    record: Omit<EvaluationFormRecord, 'id' | 'createdAt' | 'updatedAt'>
  ) => EvaluationFormRecord;
  updateEvaluationFormRecord: (id: string, updates: Partial<EvaluationFormRecord>) => void;
  deleteEvaluationFormRecord: (id: string) => void;
  addTrainerPortfolio: (
    record: Omit<TrainerPortfolioRecord, 'id' | 'createdAt' | 'updatedAt'>
  ) => TrainerPortfolioRecord;
  updateTrainerPortfolio: (id: string, updates: Partial<TrainerPortfolioRecord>) => void;
  deleteTrainerPortfolio: (id: string) => void;
  addStakeholderFeedback: (
    record: Omit<StakeholderFeedbackRecord, 'id' | 'createdAt' | 'updatedAt'>
  ) => StakeholderFeedbackRecord;
  updateStakeholderFeedback: (id: string, updates: Partial<StakeholderFeedbackRecord>) => void;
  deleteStakeholderFeedback: (id: string) => void;
  addGraduateTrack: (
    record: Omit<GraduateTrackRecord, 'id' | 'recordedAt' | 'updatedAt'>
  ) => GraduateTrackRecord;
  updateGraduateTrack: (id: string, updates: Partial<GraduateTrackRecord>) => void;
  deleteGraduateTrack: (id: string) => void;
  switchRoleQuickly: (role: UserRole, deptId?: DepartmentId) => void;
  generateComprehensiveExam: (
    title: string,
    departmentId: DepartmentId,
    selectedCourseCodes: string[],
    questionCountPerCourse: number,
    durationMinutes: number
  ) => Exam | null;
}

function enrichCourseWithBanner(course: Course): Course {
  const normalized = applyPdfScheduleDefaults(course);
  if (normalized.bannerUrl) return normalized;
  return {
    ...normalized,
    bannerUrl: generateCourseBanner({
      code: normalized.code,
      nameAr: normalized.nameAr,
      nameEn: normalized.nameEn,
      departmentId: normalized.departmentId,
      level: normalized.level
    })
  };
}

function enrichUserWithAvatar(user: User): User {
  let normalized =
    user.id === 'trainer-bridging' && user.name.includes('مرسي')
      ? {
          ...user,
          name: 'أحمد المراكبي',
          specialization: 'مواد التجسير والمستوى التكميلي',
          departmentId: 'bridging' as DepartmentId
        }
      : user;

  if (
    normalized.id === 'trainer-software' &&
    (!normalized.specialization || normalized.specialization.trim() === 'دبلوم برمجيات الحاسب')
  ) {
    normalized = {
      ...normalized,
      specialization: 'دبلوم برمجيات الحاسب + المواد العامة غير التخصصية لجميع الأقسام'
    };
  }

  if (normalized.avatar) return normalized;
  return {
    ...normalized,
    avatar: getDefaultSaudiAvatar(normalized.traineeNumber ?? normalized.id)
  };
}

function safeLoadStorage<T>(key: string, fallback: T): T {
  try {
    const saved = localStorage.getItem(key);
    return saved ? (JSON.parse(saved) as T) : fallback;
  } catch {
    return fallback;
  }
}

const SCREEN_STORAGE_KEY = 'aja_current_screen_v8';
const ACTIVE_DEPT_STORAGE_KEY = 'aja_active_dept_v8';
const AUTH_MODE_STORAGE_KEY = 'aja_auth_mode_v8';
const AUTH_ROLE_STORAGE_KEY = 'aja_auth_role_v8';
const IMPERSONATOR_ADMIN_STORAGE_KEY = 'aja_impersonator_admin_v1';
const AUTO_PROMOTE_STORAGE_KEY = 'aja_auto_promote_v1';

const LEGACY_TRAINER_EMAILS = new Set([
  'abdullah.alanazi@aja.edu.sa',
  'youssef.adel@aja.edu.sa',
  'mohammed.adel@aja.edu.sa',
  'software.mohammed.morsy@aja.edu.sa',
  'ahmed.elgendy@aja.edu.sa',
  'ahmed.elmarakby@aja.edu.sa',
  'bridging.trainer@aja.edu.sa'
]);

const LEGACY_TRAINER_PASSWORDS = new Set([
  'Trn#Anazi90',
  'Trn#Youssef91',
  'Trn#Adel92',
  'Trn#Soft93',
  'Trn#Gendy94',
  'Trn#Marakby95',
  'Trn#Bridge96',
  'Anazi@2026!',
  'Youssef@2026!',
  'Adel@2026!',
  'Morsy@2026!',
  'Gendy@2026!',
  'Marakby@2026!',
  'Bridge@2026!'
]);

function syncTrainerSeedCredentials(user: User): User {
  if (user.role !== 'trainer') return user;
  const matchedSeed = INITIAL_USERS.find(u => u.id === user.id && u.role === 'trainer');
  const hasLegacyEmail = LEGACY_TRAINER_EMAILS.has(user.email.toLowerCase());
  const hasLegacyPass = LEGACY_TRAINER_PASSWORDS.has(user.password || '');

  if (matchedSeed && (hasLegacyEmail || hasLegacyPass)) {
    return {
      ...user,
      email: hasLegacyEmail ? matchedSeed.email : user.email,
      password: hasLegacyPass ? matchedSeed.password : user.password
    };
  }

  return user;
}

const VALID_DEPT_IDS = new Set<DepartmentId>(DEPARTMENTS.map(d => d.id));

const AppContext = createContext<AppContextType | undefined>(undefined);

export const AppProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  // Navigation / screen state (persisted across page reloads until explicit logout)
  const [currentScreen, setCurrentScreen] = useState<'splash' | 'auth' | 'app'>(() => {
    const saved = safeLoadStorage<string>(SCREEN_STORAGE_KEY, 'splash');
    if (saved === 'app') {
      const savedUser = safeLoadStorage<User | null>('aja_current_user_v8', null);
      return savedUser && savedUser.id ? 'app' : 'splash';
    }
    return saved === 'auth' || saved === 'splash' ? saved : 'splash';
  });
  const [authMode, setAuthMode] = useState<'login' | 'register'>(() => {
    const saved = safeLoadStorage<string>(AUTH_MODE_STORAGE_KEY, 'login');
    return saved === 'register' ? 'register' : 'login';
  });
  const [selectedRoleForAuth, setSelectedRoleForAuth] = useState<UserRole>(() => {
    const saved = safeLoadStorage<string>(AUTH_ROLE_STORAGE_KEY, 'trainee');
    return saved === 'admin' || saved === 'trainer' || saved === 'trainee' ? saved : 'trainee';
  });
  const [activeDepartmentId, setActiveDepartmentId] = useState<DepartmentId | null>(() => {
    const saved = safeLoadStorage<DepartmentId | null>(ACTIVE_DEPT_STORAGE_KEY, null);
    return saved && VALID_DEPT_IDS.has(saved) ? saved : null;
  });

  // Data states backed by Firebase Firestore with LocalStorage fast cache (v8 reset for 1448/1449)
  const [users, setUsers] = useState<User[]>(() =>
    safeLoadStorage<User[]>('aja_users_v8', INITIAL_USERS)
      .map(syncTrainerSeedCredentials)
      .map(enrichUserWithAvatar)
  );

  const [currentUser, setCurrentUser] = useState<User>(() => {
    const loaded = safeLoadStorage<User | null>('aja_current_user_v8', null);
    if (loaded && loaded.id) {
      const cachedUsers = safeLoadStorage<User[]>('aja_users_v8', INITIAL_USERS);
      const cachedMatch = cachedUsers.find(u => u.id === loaded.id);
      const seedMatch = INITIAL_USERS.find(u => u.id === loaded.id);
      const resolved = { ...(seedMatch || {}), ...(cachedMatch || {}), ...loaded } as User;
      return enrichUserWithAvatar(syncTrainerSeedCredentials(resolved));
    }
    return enrichUserWithAvatar(INITIAL_USERS[0]);
  });

  const [impersonatorAdmin, setImpersonatorAdmin] = useState<User | null>(() => {
    const saved = safeLoadStorage<User | null>(IMPERSONATOR_ADMIN_STORAGE_KEY, null);
    if (saved && saved.id && saved.role === 'admin') {
      return enrichUserWithAvatar(saved);
    }
    return null;
  });

  const [courses, setCourses] = useState<Course[]>(() =>
    safeLoadStorage<Course[]>('aja_courses_v8', INITIAL_COURSES).map(enrichCourseWithBanner)
  );

  const [exams, setExams] = useState<Exam[]>(() =>
    safeLoadStorage<Exam[]>('aja_exams_v8', INITIAL_EXAMS)
  );

  const [submissions, setSubmissions] = useState<ExamSubmission[]>(() =>
    safeLoadStorage<ExamSubmission[]>('aja_submissions_v8', INITIAL_SUBMISSIONS)
  );

  const [surveys, setSurveys] = useState<TraineeSurveyResult[]>(() =>
    safeLoadStorage<TraineeSurveyResult[]>('aja_surveys_v8', [])
  );

  const [evaluationMeetings, setEvaluationMeetings] = useState<EvaluationMeeting[]>(() =>
    safeLoadStorage<EvaluationMeeting[]>('aja_eval_meetings_v1', INITIAL_EVALUATION_MEETINGS)
  );

  const [archivedMeetings, setArchivedMeetings] = useState<ArchivedMeetingRecord[]>(() =>
    safeLoadStorage<ArchivedMeetingRecord[]>('aja_eval_meetings_archive_v1', [])
  );

  const [autoArchiveConfig, setAutoArchiveConfig] = useState<AutoArchiveConfig>(() =>
    loadAutoArchiveConfig()
  );

  const [lastAutoArchiveInfo, setLastAutoArchiveInfo] = useState<{
    count: number;
    timestamp: string;
    titles: string[];
  } | null>(null);

  const [criteriaReviews, setCriteriaReviews] = useState<EvaluationCriteriaReview[]>(() =>
    safeLoadStorage<EvaluationCriteriaReview[]>('aja_eval_criteria_v1', INITIAL_CRITERIA_REVIEWS)
  );

  const [evaluationWorkflows, setEvaluationWorkflows] = useState<EvaluationWorkflowRecord[]>(() =>
    safeLoadStorage<EvaluationWorkflowRecord[]>('aja_eval_workflows_v1', [])
  );

  const [evaluationFormRecords, setEvaluationFormRecords] = useState<EvaluationFormRecord[]>(() =>
    safeLoadStorage<EvaluationFormRecord[]>('aja_eval_forms_v1', INITIAL_EVALUATION_FORM_RECORDS)
  );

  const [meetingNotifications, setMeetingNotifications] = useState<MeetingNotification[]>(() =>
    safeLoadStorage<MeetingNotification[]>('aja_meeting_notifications_v1', [])
  );

  const [trainerPortfolios, setTrainerPortfolios] = useState<TrainerPortfolioRecord[]>(() =>
    safeLoadStorage<TrainerPortfolioRecord[]>('aja_trainer_portfolios_v1', INITIAL_TRAINER_PORTFOLIOS)
  );

  const [stakeholderFeedbacks, setStakeholderFeedbacks] = useState<StakeholderFeedbackRecord[]>(() =>
    safeLoadStorage<StakeholderFeedbackRecord[]>('aja_stakeholder_feedbacks_v1', INITIAL_STAKEHOLDER_FEEDBACKS)
  );

  const [graduateTracks, setGraduateTracks] = useState<GraduateTrackRecord[]>(() =>
    safeLoadStorage<GraduateTrackRecord[]>('aja_graduate_tracks_v1', INITIAL_GRADUATE_TRACKS)
  );

  const [autoPromoteEnabled, setAutoPromoteEnabled] = useState<boolean>(() =>
    safeLoadStorage<boolean>(AUTO_PROMOTE_STORAGE_KEY, true)
  );
  const [lastAutoPromotionNotice, setLastAutoPromotionNotice] = useState<{
    id: string;
    traineeId: string;
    traineeName: string;
    fromLevel: number;
    toLevel: number;
    timestamp: string;
  } | null>(null);

  // Latest state refs so async Firestore calls outside setState updaters read consistent state
  const autoPromoteEnabledRef = useRef(autoPromoteEnabled);
  autoPromoteEnabledRef.current = autoPromoteEnabled;
  const usersRef = useRef(users);
  usersRef.current = users;
  const coursesRef = useRef(courses);
  coursesRef.current = courses;
  const examsRef = useRef(exams);
  examsRef.current = exams;
  const submissionsRef = useRef(submissions);
  submissionsRef.current = submissions;
  const currentUserRef = useRef(currentUser);
  currentUserRef.current = currentUser;
  const impersonatorAdminRef = useRef(impersonatorAdmin);
  impersonatorAdminRef.current = impersonatorAdmin;
  const meetingsRef = useRef(evaluationMeetings);
  meetingsRef.current = evaluationMeetings;
  const archivedMeetingsRef = useRef(archivedMeetings);
  archivedMeetingsRef.current = archivedMeetings;
  const autoArchiveConfigRef = useRef(autoArchiveConfig);
  autoArchiveConfigRef.current = autoArchiveConfig;
  const criteriaReviewsRef = useRef(criteriaReviews);
  criteriaReviewsRef.current = criteriaReviews;
  const formRecordsRef = useRef(evaluationFormRecords);
  formRecordsRef.current = evaluationFormRecords;
  const meetingNotificationsRef = useRef(meetingNotifications);
  meetingNotificationsRef.current = meetingNotifications;
  const evaluationWorkflowsRef = useRef(evaluationWorkflows);
  evaluationWorkflowsRef.current = evaluationWorkflows;
  const trainerPortfoliosRef = useRef(trainerPortfolios);
  trainerPortfoliosRef.current = trainerPortfolios;
  const stakeholderFeedbacksRef = useRef(stakeholderFeedbacks);
  stakeholderFeedbacksRef.current = stakeholderFeedbacks;
  const graduateTracksRef = useRef(graduateTracks);
  graduateTracksRef.current = graduateTracks;

  // Bootstrap Firestore seed/migration and subscribe to real-time updates
  useEffect(() => {
    let isMounted = true;
    const unsubscribes: Array<() => void> = [];

    const initFirestoreSync = async () => {
      try {
        const seededCourses = INITIAL_COURSES.map(enrichCourseWithBanner);
        await seedInitialDataIfEmpty(
          INITIAL_USERS,
          seededCourses,
          INITIAL_EXAMS,
          INITIAL_SUBMISSIONS
        );
      } catch (err) {
        console.error('Firestore seeding/migration failed:', err);
      }

      if (!isMounted) return;

      unsubscribes.push(
        subscribeUsers(
          remoteUsers => {
            if (!isMounted || remoteUsers.length === 0) return;
            const enrichedUsers = remoteUsers
              .map(syncTrainerSeedCredentials)
              .map(enrichUserWithAvatar);
            setUsers(enrichedUsers);
            const active = currentUserRef.current;
            const refreshedCurrent = enrichedUsers.find(u => u.id === active.id);
            if (refreshedCurrent) {
              setCurrentUser(refreshedCurrent);
            }
            const activeImpersonator = impersonatorAdminRef.current;
            if (activeImpersonator) {
              const refreshedImpersonator = enrichedUsers.find(u => u.id === activeImpersonator.id);
              if (refreshedImpersonator && refreshedImpersonator.role === 'admin') {
                setImpersonatorAdmin(refreshedImpersonator);
              }
            }
          },
          err => console.warn('Users realtime listener fallback to cache:', err)
        )
      );

      unsubscribes.push(
        subscribeCourses(
          remoteCourses => {
            if (!isMounted || remoteCourses.length === 0) return;
            setCourses(remoteCourses.map(enrichCourseWithBanner));
          },
          err => console.warn('Courses realtime listener fallback to cache:', err)
        )
      );

      unsubscribes.push(
        subscribeExams(
          remoteExams => {
            if (!isMounted) return;
            setExams(remoteExams);
          },
          err => console.warn('Exams realtime listener fallback to cache:', err)
        )
      );

      unsubscribes.push(
        subscribeSubmissions(
          remoteSubs => {
            if (!isMounted) return;
            setSubmissions(remoteSubs);
          },
          err => console.warn('Submissions realtime listener fallback to cache:', err)
        )
      );

      unsubscribes.push(
        subscribeSurveys(
          remoteSurveys => {
            if (!isMounted) return;
            setSurveys(remoteSurveys);
          },
          err => console.warn('Surveys realtime listener fallback to cache:', err)
        )
      );

      unsubscribes.push(
        subscribeEvaluationMeetings(
          remoteMeetings => {
            if (!isMounted) return;
            if (remoteMeetings.length === 0 && archivedMeetingsRef.current.length === 0) return;
            setEvaluationMeetings(remoteMeetings);
          },
          err => console.warn('Evaluation meetings realtime listener fallback to cache:', err)
        )
      );

      unsubscribes.push(
        subscribeArchivedMeetings(
          remoteArchived => {
            if (!isMounted) return;
            setArchivedMeetings(remoteArchived);
          },
          err => console.warn('Archived meetings realtime listener fallback to cache:', err)
        )
      );

      unsubscribes.push(
        subscribeCriteriaReviews(
          remoteReviews => {
            if (!isMounted || remoteReviews.length === 0) return;
            setCriteriaReviews(remoteReviews);
          },
          err => console.warn('Criteria reviews realtime listener fallback to cache:', err)
        )
      );

      unsubscribes.push(
        subscribeEvaluationWorkflows(
          remoteWorkflows => {
            if (!isMounted) return;
            setEvaluationWorkflows(remoteWorkflows);
          },
          err => console.warn('Evaluation workflows realtime listener fallback to cache:', err)
        )
      );

      unsubscribes.push(
        subscribeEvaluationForms(
          remoteForms => {
            if (!isMounted || remoteForms.length === 0) return;
            setEvaluationFormRecords(remoteForms);
          },
          err => console.warn('Evaluation forms realtime listener fallback to cache:', err)
        )
      );

      unsubscribes.push(
        subscribeMeetingNotifications(
          remoteNotifs => {
            if (!isMounted) return;
            setMeetingNotifications(remoteNotifs);
          },
          err => console.warn('Meeting notifications realtime listener fallback to cache:', err)
        )
      );

      unsubscribes.push(
        subscribeTrainerPortfolios(
          remotePortfolios => {
            if (!isMounted || remotePortfolios.length === 0) return;
            setTrainerPortfolios(remotePortfolios);
          },
          err => console.warn('Trainer portfolios realtime listener fallback to cache:', err)
        )
      );

      unsubscribes.push(
        subscribeStakeholderFeedbacks(
          remoteFeedbacks => {
            if (!isMounted || remoteFeedbacks.length === 0) return;
            setStakeholderFeedbacks(remoteFeedbacks);
          },
          err => console.warn('Stakeholder feedbacks realtime listener fallback to cache:', err)
        )
      );

      unsubscribes.push(
        subscribeGraduateTracks(
          remoteTracks => {
            if (!isMounted || remoteTracks.length === 0) return;
            setGraduateTracks(remoteTracks);
          },
          err => console.warn('Graduate tracks realtime listener fallback to cache:', err)
        )
      );
    };

    initFirestoreSync();

    return () => {
      isMounted = false;
      unsubscribes.forEach(unsub => unsub());
    };
  }, []);

  // Sync navigation state to LocalStorage so page reload keeps the active page & department
  useEffect(() => {
    try {
      localStorage.setItem(SCREEN_STORAGE_KEY, JSON.stringify(currentScreen));
    } catch (err) {
      console.warn('Could not persist currentScreen to localStorage:', err);
    }
  }, [currentScreen]);

  useEffect(() => {
    try {
      localStorage.setItem(ACTIVE_DEPT_STORAGE_KEY, JSON.stringify(activeDepartmentId));
    } catch (err) {
      console.warn('Could not persist activeDepartmentId to localStorage:', err);
    }
  }, [activeDepartmentId]);

  useEffect(() => {
    try {
      localStorage.setItem(AUTH_MODE_STORAGE_KEY, JSON.stringify(authMode));
    } catch (err) {
      console.warn('Could not persist authMode to localStorage:', err);
    }
  }, [authMode]);

  useEffect(() => {
    try {
      localStorage.setItem(AUTH_ROLE_STORAGE_KEY, JSON.stringify(selectedRoleForAuth));
    } catch (err) {
      console.warn('Could not persist selectedRoleForAuth to localStorage:', err);
    }
  }, [selectedRoleForAuth]);

  // Sync with LocalStorage safely as offline cache
  useEffect(() => {
    try {
      localStorage.setItem('aja_users_v8', JSON.stringify(users));
    } catch (err) {
      console.warn('Could not persist users to localStorage:', err);
    }
  }, [users]);

  useEffect(() => {
    try {
      localStorage.setItem('aja_current_user_v8', JSON.stringify(currentUser));
    } catch (err) {
      console.warn('Could not persist currentUser to localStorage:', err);
    }
  }, [currentUser]);

  useEffect(() => {
    try {
      if (impersonatorAdmin) {
        localStorage.setItem(IMPERSONATOR_ADMIN_STORAGE_KEY, JSON.stringify(impersonatorAdmin));
      } else {
        localStorage.removeItem(IMPERSONATOR_ADMIN_STORAGE_KEY);
      }
    } catch (err) {
      console.warn('Could not persist impersonatorAdmin to localStorage:', err);
    }
  }, [impersonatorAdmin]);

  useEffect(() => {
    if (currentScreen !== 'app' && impersonatorAdminRef.current) {
      setImpersonatorAdmin(null);
    }
  }, [currentScreen]);

  useEffect(() => {
    try {
      localStorage.setItem('aja_courses_v8', JSON.stringify(courses));
    } catch (err) {
      console.warn('Could not persist courses to localStorage:', err);
    }
  }, [courses]);

  useEffect(() => {
    try {
      localStorage.setItem('aja_exams_v8', JSON.stringify(exams));
    } catch (err) {
      console.warn('Could not persist exams to localStorage:', err);
    }
  }, [exams]);

  useEffect(() => {
    try {
      localStorage.setItem('aja_submissions_v8', JSON.stringify(submissions));
    } catch (err) {
      console.warn('Could not persist submissions to localStorage:', err);
    }
  }, [submissions]);

  useEffect(() => {
    try {
      localStorage.setItem('aja_surveys_v8', JSON.stringify(surveys));
    } catch (err) {
      console.warn('Could not persist surveys to localStorage:', err);
    }
  }, [surveys]);

  useEffect(() => {
    try {
      localStorage.setItem('aja_eval_meetings_v1', JSON.stringify(evaluationMeetings));
    } catch (err) {
      console.warn('Could not persist evaluationMeetings to localStorage:', err);
    }
  }, [evaluationMeetings]);

  useEffect(() => {
    try {
      localStorage.setItem('aja_eval_meetings_archive_v1', JSON.stringify(archivedMeetings));
    } catch (err) {
      console.warn('Could not persist archivedMeetings to localStorage:', err);
    }
  }, [archivedMeetings]);

  useEffect(() => {
    try {
      localStorage.setItem('aja_eval_criteria_v1', JSON.stringify(criteriaReviews));
    } catch (err) {
      console.warn('Could not persist criteriaReviews to localStorage:', err);
    }
  }, [criteriaReviews]);

  useEffect(() => {
    try {
      localStorage.setItem('aja_eval_workflows_v1', JSON.stringify(evaluationWorkflows));
    } catch (err) {
      console.warn('Could not persist evaluationWorkflows to localStorage:', err);
    }
  }, [evaluationWorkflows]);

  useEffect(() => {
    try {
      localStorage.setItem('aja_eval_forms_v1', JSON.stringify(evaluationFormRecords));
    } catch (err) {
      console.warn('Could not persist evaluationFormRecords to localStorage:', err);
    }
  }, [evaluationFormRecords]);

  useEffect(() => {
    try {
      localStorage.setItem('aja_meeting_notifications_v1', JSON.stringify(meetingNotifications));
    } catch (err) {
      console.warn('Could not persist meetingNotifications to localStorage:', err);
    }
  }, [meetingNotifications]);

  useEffect(() => {
    try {
      localStorage.setItem('aja_trainer_portfolios_v1', JSON.stringify(trainerPortfolios));
    } catch (err) {
      console.warn('Could not persist trainerPortfolios to localStorage:', err);
    }
  }, [trainerPortfolios]);

  useEffect(() => {
    try {
      localStorage.setItem('aja_stakeholder_feedbacks_v1', JSON.stringify(stakeholderFeedbacks));
    } catch (err) {
      console.warn('Could not persist stakeholderFeedbacks to localStorage:', err);
    }
  }, [stakeholderFeedbacks]);

  useEffect(() => {
    try {
      localStorage.setItem('aja_graduate_tracks_v1', JSON.stringify(graduateTracks));
    } catch (err) {
      console.warn('Could not persist graduateTracks to localStorage:', err);
    }
  }, [graduateTracks]);

  useEffect(() => {
    try {
      localStorage.setItem(AUTO_PROMOTE_STORAGE_KEY, JSON.stringify(autoPromoteEnabled));
    } catch (err) {
      console.warn('Could not persist autoPromoteEnabled to localStorage:', err);
    }
  }, [autoPromoteEnabled]);

  // Actions
  const addTrainee = (traineeData: Omit<User, 'id' | 'role' | 'createdAt'>): User => {
    const uniqueSuffix = String(Date.now()).slice(-6);
    const id = `trainee-${Date.now()}`;
    const newTrainee: User = enrichUserWithAvatar({
      ...traineeData,
      password: traineeData.password?.trim() || `Aj@${uniqueSuffix}`,
      nationality: traineeData.nationality || 'سعودي',
      term: traineeData.term || 'الجزء الثاني من الفصل الأول 1448/1449هـ',
      id,
      role: 'trainee',
      createdAt: new Date().toISOString().split('T')[0]
    });
    setUsers(prev => [newTrainee, ...prev]);
    saveUserToFirestore(newTrainee).catch(err =>
      console.error('Failed to save trainee to Firestore:', err)
    );
    return newTrainee;
  };

  const registerUser = (user: User): User => {
    const enrichedUser = enrichUserWithAvatar(user);
    setUsers(prev => {
      const exists = prev.some(u => u.id === enrichedUser.id);
      return exists ? prev.map(u => (u.id === enrichedUser.id ? enrichedUser : u)) : [enrichedUser, ...prev];
    });
    saveUserToFirestore(enrichedUser).catch(err =>
      console.error('Failed to save registered user to Firestore:', err)
    );
    return enrichedUser;
  };

  const deleteTrainee = (id: string) => {
    const affectedCourses = coursesRef.current
      .filter(c => c.enrolledTraineeIds?.includes(id))
      .map(c => ({
        ...c,
        enrolledTraineeIds: c.enrolledTraineeIds?.filter(tId => tId !== id)
      }));

    setUsers(prev => prev.filter(u => u.id !== id));
    setCourses(prev =>
      prev.map(c => ({
        ...c,
        enrolledTraineeIds: c.enrolledTraineeIds?.filter(tId => tId !== id)
      }))
    );

    deleteUserFromFirestore(id).catch(err =>
      console.error('Failed to delete trainee from Firestore:', err)
    );
    affectedCourses.forEach(updatedCourse => {
      saveCourseToFirestore(updatedCourse).catch(err =>
        console.error('Failed to update course enrollment in Firestore:', err)
      );
    });
  };

  const updateTrainee = (id: string, updates: Partial<User>) => {
    const existing = usersRef.current.find(u => u.id === id);
    const updatedUser = existing ? { ...existing, ...updates } : null;

    setUsers(prev => prev.map(u => (u.id === id ? { ...u, ...updates } : u)));
    if (currentUserRef.current.id === id) {
      setCurrentUser(prev => ({ ...prev, ...updates }));
    }

    if (updatedUser) {
      saveUserToFirestore(updatedUser).catch(err =>
        console.error('Failed to update user in Firestore:', err)
      );
    }
  };

  const updateTraineeProfile = (traineeId: string, updates: Partial<User>) => {
    updateTrainee(traineeId, updates);
  };

  const ADMIN_CATALOG_DELETE_PASSWORD = 'Mmb412993#';

  const isCurrentUserAdmin = (): boolean => currentUserRef.current?.role === 'admin';
  const isCurrentUserAdminOrTrainer = (): boolean =>
    currentUserRef.current?.role === 'admin' || currentUserRef.current?.role === 'trainer';

  const addCourse = (course: Course): Course | null => {
    if (!isCurrentUserAdmin()) {
      return null;
    }
    const enrichedCourse = enrichCourseWithBanner(course);
    setCourses(prev => {
      const exists = prev.some(c => c.code === enrichedCourse.code);
      return exists
        ? prev.map(c => (c.code === enrichedCourse.code ? enrichedCourse : c))
        : [...prev, enrichedCourse];
    });
    saveCourseToFirestore(enrichedCourse).catch(err =>
      console.error('Failed to save course to Firestore:', err)
    );
    return enrichedCourse;
  };

  const updateCourse = (code: string, updates: Partial<Course>) => {
    const existing = coursesRef.current.find(c => c.code === code);
    const updatedCourse = existing ? enrichCourseWithBanner({ ...existing, ...updates }) : null;

    setCourses(prev =>
      prev.map(c => (c.code === code ? enrichCourseWithBanner({ ...c, ...updates }) : c))
    );

    if (updatedCourse) {
      saveCourseToFirestore(updatedCourse).catch(err =>
        console.error('Failed to update course in Firestore:', err)
      );
    }
  };

  const deleteCourse = (
    code: string,
    authorizationPassword: string
  ): { ok: boolean; error?: string } => {
    if (!isCurrentUserAdmin()) {
      return {
        ok: false,
        error: ADMIN_ONLY_COURSES_NOTICE
      };
    }
    if (authorizationPassword !== ADMIN_CATALOG_DELETE_PASSWORD) {
      return {
        ok: false,
        error: 'كلمة المرور غير صحيحة. لا يمكن حذف المقرر إلا بإدخال كلمة المرور المعتمدة من الإدارة.'
      };
    }
    setCourses(prev => prev.filter(c => c.code !== code));
    deleteCourseFromFirestore(code).catch(err =>
      console.error('Failed to delete course from Firestore:', err)
    );
    return { ok: true };
  };

  const duplicateCourse = (
    sourceCode: string,
    options: {
      newCode: string;
      newNameAr?: string;
      newNameEn?: string;
      targetLevel: number;
      targetLevels?: number[];
      targetDepartmentId?: DepartmentId;
      isActiveInCurrentTerm?: boolean;
      isGeneralCourse?: boolean;
      copyEnrollments?: boolean;
    }
  ): Course | null => {
    if (!isCurrentUserAdmin()) return null;
    const source = coursesRef.current.find(c => c.code === sourceCode);
    if (!source) return null;

    const cleanCode = options.newCode.trim().toUpperCase();
    if (!cleanCode || coursesRef.current.some(c => c.code.toUpperCase() === cleanCode)) {
      return null;
    }

    const targetDept = options.targetDepartmentId || source.departmentId;
    const targetLevel = options.targetLevel || source.level;
    const normalizedLevels =
      options.targetLevels && options.targetLevels.length > 0
        ? Array.from(new Set([targetLevel, ...options.targetLevels])).sort((a, b) => a - b)
        : [targetLevel];

    const nameAr = options.newNameAr?.trim() || source.nameAr;
    const nameEn = options.newNameEn?.trim() || source.nameEn;

    const duplicatedCourse: Course = enrichCourseWithBanner({
      ...source,
      code: cleanCode,
      nameAr,
      nameEn,
      departmentId: targetDept,
      level: targetLevel,
      activeLevels: normalizedLevels,
      isActiveInCurrentTerm:
        options.isActiveInCurrentTerm !== undefined ? options.isActiveInCurrentTerm : true,
      isGeneralCourse:
        options.isGeneralCourse !== undefined ? options.isGeneralCourse : source.isGeneralCourse,
      duplicatedFromCode: source.code,
      enrolledTraineeIds: options.copyEnrollments ? [...(source.enrolledTraineeIds || [])] : [],
      bannerUrl: generateCourseBanner({
        code: cleanCode,
        nameAr,
        nameEn,
        departmentId: targetDept,
        level: targetLevel
      })
    });

    setCourses(prev => [duplicatedCourse, ...prev]);
    saveCourseToFirestore(duplicatedCourse).catch(err =>
      console.error('Failed to save duplicated course to Firestore:', err)
    );
    return duplicatedCourse;
  };

  const clearAutoPromotionNotice = () => setLastAutoPromotionNotice(null);

  const promoteTrainees = (
    traineeIds: string[],
    targetLevel?: number,
    reason?: string
  ): { promotedCount: number; updatedUsers: User[] } => {
    if (traineeIds.length === 0) return { promotedCount: 0, updatedUsers: [] };
    const idSet = new Set(traineeIds);
    const nowIso = new Date().toISOString();
    const updatedUsers: User[] = [];

    usersRef.current.forEach(u => {
      if (!idSet.has(u.id) || u.role !== 'trainee') return;
      const fromLevel = u.levelNumber || (u.departmentId === 'bridging' ? 9 : 1);
      const nextLvl =
        targetLevel !== undefined ? targetLevel : fromLevel < 8 ? fromLevel + 1 : fromLevel;
      if (nextLvl === fromLevel) return;

      const updated: User = {
        ...u,
        levelNumber: nextLvl,
        promotedFromLevel: fromLevel,
        lastPromotedAt: nowIso,
        lastPromotionReason:
          reason || `ترحيل من ${formatLevelLabel(fromLevel)} إلى ${formatLevelLabel(nextLvl)}`
      };
      updatedUsers.push(updated);
    });

    if (updatedUsers.length === 0) {
      return { promotedCount: 0, updatedUsers: [] };
    }

    const updatedMap = new Map(updatedUsers.map(u => [u.id, u]));
    setUsers(prev => prev.map(u => updatedMap.get(u.id) || u));

    const activeUpdated = updatedMap.get(currentUserRef.current.id);
    if (activeUpdated) {
      setCurrentUser(activeUpdated);
    }

    updatedUsers.forEach(u => {
      saveUserToFirestore(u).catch(err =>
        console.error('Failed to save promoted trainee to Firestore:', err)
      );
    });

    return { promotedCount: updatedUsers.length, updatedUsers };
  };

  const evaluateAndAutoPromoteTrainee = (
    traineeId: string,
    nextSubmissions: ExamSubmission[]
  ): number | null => {
    if (!autoPromoteEnabledRef.current) return null;
    const trainee = usersRef.current.find(u => u.id === traineeId && u.role === 'trainee');
    if (!trainee) return null;

    const evalStatus = getTraineeLevelEvaluationStatus(
      trainee,
      coursesRef.current,
      nextSubmissions
    );
    if (!evalStatus.isEligibleForPromotion || evalStatus.nextLevel === null) {
      return null;
    }

    const res = promoteTrainees(
      [traineeId],
      evalStatus.nextLevel,
      `ترحيل تلقائي لاجتياز مقررات ${formatLevelLabel(evalStatus.currentLevel)}`
    );

    if (res.promotedCount > 0) {
      setLastAutoPromotionNotice({
        id: `promo-${Date.now()}`,
        traineeId: trainee.id,
        traineeName: trainee.name,
        fromLevel: evalStatus.currentLevel,
        toLevel: evalStatus.nextLevel,
        timestamp: new Date().toISOString()
      });
      return evalStatus.nextLevel;
    }
    return null;
  };

  const runAutoPromotionForEligibleTrainees = (): {
    promotedCount: number;
    promotedNames: string[];
  } => {
    const promotedNames: string[] = [];
    let promotedCount = 0;

    usersRef.current.forEach(u => {
      if (u.role !== 'trainee') return;
      const evalStatus = getTraineeLevelEvaluationStatus(
        u,
        coursesRef.current,
        submissionsRef.current
      );
      if (evalStatus.isEligibleForPromotion && evalStatus.nextLevel !== null) {
        const res = promoteTrainees(
          [u.id],
          evalStatus.nextLevel,
          `ترحيل تلقائي جماعي لاجتياز مقررات ${formatLevelLabel(evalStatus.currentLevel)}`
        );
        if (res.promotedCount > 0) {
          promotedCount += res.promotedCount;
          promotedNames.push(`${u.name} (${formatLevelLabel(evalStatus.currentLevel)} ← ${formatLevelLabel(evalStatus.nextLevel)})`);
        }
      }
    });

    return { promotedCount, promotedNames };
  };

  const assignTraineeToCourse = (traineeId: string, courseCode: string) => {
    const target = coursesRef.current.find(c => c.code === courseCode);
    if (!target) return;
    const enrolled = target.enrolledTraineeIds || [];
    if (!enrolled.includes(traineeId)) {
      const updatedCourse: Course = enrichCourseWithBanner({
        ...target,
        enrolledTraineeIds: [...enrolled, traineeId]
      });
      setCourses(prev => prev.map(c => (c.code === courseCode ? updatedCourse : c)));
      saveCourseToFirestore(updatedCourse).catch(err =>
        console.error('Failed to assign trainee to course in Firestore:', err)
      );
    }

    const trainee = usersRef.current.find(u => u.id === traineeId);
    if (trainee) {
      const existingCodes = trainee.assignedCourseCodes || [];
      if (!existingCodes.includes(courseCode)) {
        const updatedUser: User = {
          ...trainee,
          assignedCourseCodes: [...existingCodes, courseCode]
        };
        setUsers(prev => prev.map(u => (u.id === traineeId ? updatedUser : u)));
        if (currentUserRef.current.id === traineeId) {
          setCurrentUser(updatedUser);
        }
        saveUserToFirestore(updatedUser).catch(err =>
          console.error('Failed to sync assignedCourseCodes in Firestore:', err)
        );
      }
    }
  };

  const removeTraineeFromCourse = (traineeId: string, courseCode: string) => {
    const target = coursesRef.current.find(c => c.code === courseCode);
    if (target) {
      const updatedCourse: Course = enrichCourseWithBanner({
        ...target,
        enrolledTraineeIds: (target.enrolledTraineeIds || []).filter(id => id !== traineeId)
      });
      setCourses(prev => prev.map(c => (c.code === courseCode ? updatedCourse : c)));
      saveCourseToFirestore(updatedCourse).catch(err =>
        console.error('Failed to remove trainee from course in Firestore:', err)
      );
    }

    const trainee = usersRef.current.find(u => u.id === traineeId);
    if (trainee && trainee.assignedCourseCodes?.includes(courseCode)) {
      const updatedUser: User = {
        ...trainee,
        assignedCourseCodes: trainee.assignedCourseCodes.filter(c => c !== courseCode)
      };
      setUsers(prev => prev.map(u => (u.id === traineeId ? updatedUser : u)));
      if (currentUserRef.current.id === traineeId) {
        setCurrentUser(updatedUser);
      }
      saveUserToFirestore(updatedUser).catch(err =>
        console.error('Failed to remove assignedCourseCodes in Firestore:', err)
      );
    }
  };

  const assignCoursesToTrainee = (
    traineeId: string,
    courseCodes: string[],
    nextLevelNumber?: number
  ) => {
    const uniqueCodes = Array.from(new Set(courseCodes));
    const trainee = usersRef.current.find(u => u.id === traineeId);
    if (!trainee) return;

    const updatedUser: User = {
      ...trainee,
      assignedCourseCodes: uniqueCodes,
      ...(nextLevelNumber !== undefined ? { levelNumber: nextLevelNumber } : {})
    };

    setUsers(prev => prev.map(u => (u.id === traineeId ? updatedUser : u)));
    if (currentUserRef.current.id === traineeId) {
      setCurrentUser(updatedUser);
    }
    saveUserToFirestore(updatedUser).catch(err =>
      console.error('Failed to save trainee course assignments in Firestore:', err)
    );

    const assignedSet = new Set(uniqueCodes);
    const changedCourses: Course[] = [];
    setCourses(prev =>
      prev.map(course => {
        if (course.departmentId !== trainee.departmentId) return course;
        const currentlyHas = Boolean(course.enrolledTraineeIds?.includes(traineeId));
        const shouldHave = assignedSet.has(course.code);
        if (currentlyHas === shouldHave) return course;

        const nextEnrolled = shouldHave
          ? [...(course.enrolledTraineeIds || []), traineeId]
          : (course.enrolledTraineeIds || []).filter(id => id !== traineeId);
        const updatedCourse = enrichCourseWithBanner({
          ...course,
          enrolledTraineeIds: nextEnrolled
        });
        changedCourses.push(updatedCourse);
        return updatedCourse;
      })
    );

    changedCourses.forEach(c => {
      saveCourseToFirestore(c).catch(err =>
        console.error('Failed to sync course enrolledTraineeIds in Firestore:', err)
      );
    });
  };

  const syncDirectPublishedWorkflowForExam = (exam: Exam) => {
    if (exam.status !== 'published') return;
    const today = new Date().toISOString().slice(0, 10);
    const existingWf = evaluationWorkflowsRef.current.find(
      w => w.examId === exam.id || w.id === exam.id
    );
    const directPublishedWf: EvaluationWorkflowRecord = {
      id: exam.id,
      examId: exam.id,
      examTitle: exam.title,
      departmentId: exam.departmentId,
      courseCode: exam.courseCode,
      currentStep: 5,
      steps: buildDefaultWorkflowSteps(exam.title, true).map(step => ({
        ...step,
        status: 'completed' as const,
        completedBy:
          step.stepNumber === 1
            ? currentUserRef.current?.name || 'مدرب المقرر'
            : step.completedBy || 'اعتماد ونشر مباشر من المدرب',
        completedAt: today,
        notes:
          step.stepNumber === 5
            ? 'تم اعتماد الاختبار ونشره مباشرة للمتدربين دون الرجوع إلى اللجان الفرعية للتقويم.'
            : step.notes
      })),
      questionReviews: existingWf?.questionReviews || {},
      finalDecision: 'approved_published',
      decisionBy: currentUserRef.current?.name || 'مدرب المقرر',
      decisionAt: today,
      revisionComments:
        existingWf?.revisionComments ||
        'منشور مباشرة فور الإضافة والاعتماد دون الحاجة للرجوع للجان الفرعية للتقويم.',
      updatedAt: today
    };

    setEvaluationWorkflows(prev => {
      const exists = prev.some(w => w.id === directPublishedWf.id);
      return exists
        ? prev.map(w => (w.id === directPublishedWf.id ? directPublishedWf : w))
        : [directPublishedWf, ...prev];
    });
    saveEvaluationWorkflowToFirestore(directPublishedWf).catch(err =>
      console.error('Failed to sync direct published workflow in Firestore:', err)
    );
  };

  const addExam = (examData: Omit<Exam, 'id' | 'createdAt'>): Exam | null => {
    if (!isCurrentUserAdminOrTrainer()) {
      return null;
    }
    const normalizedLevels = normalizeTargetLevels(
      examData.levelNumber,
      examData.targetLevelNumbers
    );
    const newExam: Exam = {
      ...examData,
      levelNumber: normalizedLevels[0],
      targetLevelNumbers: normalizedLevels,
      allowMultipleAttempts:
        examData.allowMultipleAttempts !== undefined ? examData.allowMultipleAttempts : true,
      maxAttempts: examData.maxAttempts ?? 0,
      reuseCount: examData.reuseCount ?? 0,
      id: `exam-${Date.now()}`,
      createdAt: new Date().toISOString().split('T')[0]
    };
    setExams(prev => [newExam, ...prev]);
    saveExamToFirestore(newExam).catch(err =>
      console.error('Failed to save exam to Firestore:', err)
    );
    if (newExam.status === 'published') {
      syncDirectPublishedWorkflowForExam(newExam);
    }
    return newExam;
  };

  const updateExam = (id: string, updates: Partial<Exam>): Exam | null => {
    const existing = examsRef.current.find(e => e.id === id);
    if (!existing) return null;

    const mergedRaw: Exam = { ...existing, ...updates };
    const normalizedLevels = normalizeTargetLevels(
      updates.targetLevelNumbers ? updates.targetLevelNumbers[0] : mergedRaw.levelNumber,
      mergedRaw.targetLevelNumbers
    );
    const updatedExam: Exam = {
      ...mergedRaw,
      levelNumber: normalizedLevels[0],
      targetLevelNumbers: normalizedLevels
    };

    setExams(prev => prev.map(exam => (exam.id === id ? updatedExam : exam)));
    saveExamToFirestore(updatedExam).catch(err =>
      console.error('Failed to update exam in Firestore:', err)
    );
    if (updatedExam.status === 'published') {
      syncDirectPublishedWorkflowForExam(updatedExam);
    }

    // Automatically recalculate trainee submissions proportionally whenever exam scores/questions/metadata change
    const examAffectingChange =
      updates.totalScore !== undefined ||
      updates.passingScore !== undefined ||
      updates.questions !== undefined ||
      updates.title !== undefined ||
      updates.courseCode !== undefined ||
      updates.departmentId !== undefined;

    if (examAffectingChange) {
      const affectedIds = new Set<string>();
      const changedSubmissions: ExamSubmission[] = [];
      const nextSubmissionsList = submissionsRef.current.map(sub => {
        if (sub.examId !== id) return sub;
        const recalculated = recalculateSubmissionForExamChange(sub, existing, updatedExam);
        if (JSON.stringify(recalculated) !== JSON.stringify(sub)) {
          changedSubmissions.push(recalculated);
          affectedIds.add(recalculated.traineeId);
          return recalculated;
        }
        return sub;
      });

      if (changedSubmissions.length > 0) {
        setSubmissions(nextSubmissionsList);
        saveSubmissionsBatchToFirestore(changedSubmissions).catch(err =>
          console.error('Failed to persist recalculated submissions to Firestore:', err)
        );
        changedSubmissions.forEach(sub => {
          if (!sub.pendingManualGrading && sub.isPassed && affectedIds.has(sub.traineeId)) {
            affectedIds.delete(sub.traineeId);
            evaluateAndAutoPromoteTrainee(sub.traineeId, nextSubmissionsList);
          }
        });
      }
    }

    return updatedExam;
  };

  const deleteExam = (
    id: string,
    authorizationPassword: string
  ): { ok: boolean; error?: string } => {
    if (!isCurrentUserAdmin()) {
      return {
        ok: false,
        error: ADMIN_ONLY_EXAMS_DELETE_NOTICE
      };
    }
    if (authorizationPassword !== ADMIN_CATALOG_DELETE_PASSWORD) {
      return {
        ok: false,
        error: 'كلمة المرور غير صحيحة. لا يمكن حذف الاختبار إلا بإدخال كلمة المرور المعتمدة من الإدارة.'
      };
    }
    setExams(prev => prev.filter(e => e.id !== id));
    setEvaluationWorkflows(prev => prev.filter(w => w.examId !== id));
    deleteExamFromFirestore(id).catch(err =>
      console.error('Failed to delete exam from Firestore:', err)
    );
    deleteEvaluationWorkflowFromFirestore(id).catch(err =>
      console.error('Failed to delete workflow from Firestore:', err)
    );
    return { ok: true };
  };

  const assignExamTraineeRoles = (
    examId: string,
    assignments: ExamTraineeRoleAssignment[]
  ): Exam | null => {
    const existing = examsRef.current.find(e => e.id === examId);
    if (!existing) return null;

    const updatedExam: Exam = {
      ...existing,
      traineeRoles: assignments
    };
    setExams(prev => prev.map(exam => (exam.id === examId ? updatedExam : exam)));
    saveExamToFirestore(updatedExam).catch(err =>
      console.error('Failed to save exam trainee roles to Firestore:', err)
    );
    return updatedExam;
  };

  const reuseExam = (
    sourceExamId: string,
    options?: {
      title?: string;
      startDate?: string;
      status?: 'published' | 'draft';
      departmentId?: DepartmentId;
      targetLevelNumbers?: number[];
      allowMultipleAttempts?: boolean;
      maxAttempts?: number;
      copyTraineeRoles?: boolean;
    }
  ): Exam | null => {
    if (!isCurrentUserAdminOrTrainer()) return null;
    const source = examsRef.current.find(e => e.id === sourceExamId);
    if (!source) return null;

    const nextReuseCount = (source.reuseCount || 0) + 1;
    const nowStamp = Date.now();
    const clonedQuestions: Question[] = source.questions.map((q, idx) => ({
      ...q,
      id: `q-reuse-${nowStamp}-${idx}-${Math.random().toString(36).slice(2, 6)}`
    }));

    const normalizedLevels = normalizeTargetLevels(
      source.levelNumber,
      options?.targetLevelNumbers ?? source.targetLevelNumbers
    );

    const clonedExam: Exam = {
      ...source,
      id: `exam-${nowStamp}-${Math.random().toString(36).slice(2, 6)}`,
      title:
        options?.title?.trim() ||
        `${source.title} (إعادة استخدام #${nextReuseCount})`,
      departmentId: options?.departmentId || source.departmentId,
      levelNumber: normalizedLevels[0],
      targetLevelNumbers: normalizedLevels,
      startDate: options?.startDate || toLocalDateTimeInputValue(new Date()),
      status: options?.status ?? 'published',
      allowMultipleAttempts:
        options?.allowMultipleAttempts !== undefined
          ? options.allowMultipleAttempts
          : true,
      maxAttempts: options?.maxAttempts ?? 0,
      reuseCount: 0,
      reusedFromExamId: source.id,
      traineeRoles:
        options?.copyTraineeRoles !== false && source.traineeRoles
          ? source.traineeRoles.map(r => ({ ...r }))
          : [],
      questions: clonedQuestions,
      createdAt: new Date().toISOString().split('T')[0]
    };

    const updatedSource: Exam = {
      ...source,
      reuseCount: nextReuseCount
    };

    setExams(prev => [
      clonedExam,
      ...prev.map(exam => (exam.id === source.id ? updatedSource : exam))
    ]);

    saveExamToFirestore(clonedExam).catch(err =>
      console.error('Failed to save reused exam to Firestore:', err)
    );
    saveExamToFirestore(updatedSource).catch(err =>
      console.error('Failed to update source exam reuseCount in Firestore:', err)
    );
    if (clonedExam.status === 'published') {
      syncDirectPublishedWorkflowForExam(clonedExam);
    }

    return clonedExam;
  };

  const submitExam = (submissionData: Omit<ExamSubmission, 'id' | 'submittedAt'>): ExamSubmission => {
    const rawExamScore =
      submissionData.examScore !== undefined
        ? submissionData.examScore
        : submissionData.totalScore > 0
        ? Math.round((submissionData.score / submissionData.totalScore) * 60)
        : Math.round(submissionData.score);

    const rawCoursework =
      submissionData.courseworkScore !== undefined ? submissionData.courseworkScore : 35;

    const finalTotal = Math.min(100, Math.max(0, rawExamScore + rawCoursework));
    const isPendingManual = Boolean(submissionData.pendingManualGrading);

    const priorCount = submissionsRef.current.filter(
      s => s.examId === submissionData.examId && s.traineeId === submissionData.traineeId
    ).length;

    const newSubmission: ExamSubmission = {
      ...submissionData,
      id: `sub-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      examScore: rawExamScore,
      courseworkScore: rawCoursework,
      finalTotalScore: finalTotal,
      percentage: isPendingManual ? submissionData.percentage : finalTotal,
      isPassed: isPendingManual ? false : finalTotal >= 60,
      attemptNumber: submissionData.attemptNumber ?? priorCount + 1,
      submittedAt: new Date().toISOString()
    };
    const nextSubmissionsList = [newSubmission, ...submissionsRef.current];
    setSubmissions(nextSubmissionsList);
    saveSubmissionToFirestore(newSubmission).catch(err =>
      console.error('Failed to save exam submission to Firestore:', err)
    );
    if (!isPendingManual && newSubmission.isPassed) {
      evaluateAndAutoPromoteTrainee(newSubmission.traineeId, nextSubmissionsList);
    }
    return newSubmission;
  };

  const submitSurveyResult = (
    surveyData: Omit<TraineeSurveyResult, 'id' | 'submittedAt'>
  ): TraineeSurveyResult => {
    const newSurvey: TraineeSurveyResult = {
      ...surveyData,
      id: `survey-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      submittedAt: new Date().toISOString()
    };
    setSurveys(prev => [newSurvey, ...prev]);
    saveSurveyToFirestore(newSurvey).catch(err =>
      console.error('Failed to save survey result to Firestore:', err)
    );
    return newSurvey;
  };

  const deleteSubmission = (submissionId: string) => {
    if (!submissionId) return;
    setSubmissions(prev => prev.filter(s => s.id !== submissionId));
    deleteSubmissionFromFirestore(submissionId).catch(err =>
      console.error('Failed to delete submission from Firestore:', err)
    );
  };

  const deleteSubmissions = (submissionIds: string[]) => {
    const uniqueIds = Array.from(new Set(submissionIds.filter(Boolean)));
    if (uniqueIds.length === 0) return;
    const deleteSet = new Set(uniqueIds);
    setSubmissions(prev => prev.filter(s => !deleteSet.has(s.id)));
    deleteSubmissionsBatchFromFirestore(uniqueIds).catch(err =>
      console.error('Failed to batch-delete submissions from Firestore:', err)
    );
  };

  const updateSubmissionGrade = (
    submissionId: string,
    examScore: number,
    courseworkScore: number,
    extra?: {
      essayGrades?: Record<string, number>;
      pendingManualGrading?: boolean;
      trainerFeedback?: string;
    }
  ) => {
    const validExam = Math.min(60, Math.max(0, Number(examScore) || 0));
    const validCoursework = Math.min(40, Math.max(0, Number(courseworkScore) || 0));
    const total = validExam + validCoursework;
    const isPassed = total >= 60;

    const targetSubmission = submissionsRef.current.find(s => s.id === submissionId);
    const parentExam = targetSubmission
      ? examsRef.current.find(e => e.id === targetSubmission.examId)
      : undefined;
    const rawTotalScore =
      parentExam && parentExam.questions.length > 0
        ? parentExam.questions.reduce((sum, q) => sum + (Number(q.score) || 0), 0) ||
          parentExam.totalScore ||
          60
        : parentExam?.totalScore || targetSubmission?.totalScore || 60;
    const rawScore = Math.round(((validExam / 60) * rawTotalScore) * 2) / 2;

    const nextSubmissionsList = submissionsRef.current.map(s => {
      if (s.id === submissionId) {
        return {
          ...s,
          examScore: validExam,
          courseworkScore: validCoursework,
          finalTotalScore: total,
          score: rawScore,
          totalScore: rawTotalScore,
          percentage: total,
          isPassed,
          ...(extra?.essayGrades !== undefined ? { essayGrades: extra.essayGrades } : {}),
          ...(extra?.pendingManualGrading !== undefined
            ? { pendingManualGrading: extra.pendingManualGrading }
            : {}),
          ...(extra?.trainerFeedback !== undefined
            ? { trainerFeedback: extra.trainerFeedback }
            : {})
        };
      }
      return s;
    });

    setSubmissions(nextSubmissionsList);

    updateSubmissionGradeInFirestore(submissionId, validExam, validCoursework, {
      ...extra,
      rawScore,
      rawTotalScore
    }).catch(err => console.error('Failed to update submission grade in Firestore:', err));

    if (targetSubmission && !extra?.pendingManualGrading && isPassed) {
      evaluateAndAutoPromoteTrainee(targetSubmission.traineeId, nextSubmissionsList);
    }
  };

  // ================= EVALUATION OPERATIONS CRUD =================
  const addEvaluationMeeting = (
    meetingData: Omit<EvaluationMeeting, 'id' | 'createdAt'>
  ): EvaluationMeeting => {
    const newMeeting: EvaluationMeeting = {
      ...meetingData,
      id: `meet-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      createdAt: new Date().toISOString().split('T')[0]
    };
    setEvaluationMeetings(prev => [newMeeting, ...prev]);
    saveEvaluationMeetingToFirestore(newMeeting).catch(err =>
      console.error('Failed to save evaluation meeting to Firestore:', err)
    );
    return newMeeting;
  };

  const updateEvaluationMeeting = (id: string, updates: Partial<EvaluationMeeting>) => {
    const existing = meetingsRef.current.find(m => m.id === id);
    if (!existing) return;
    const updated: EvaluationMeeting = { ...existing, ...updates };
    setEvaluationMeetings(prev => prev.map(m => (m.id === id ? updated : m)));
    saveEvaluationMeetingToFirestore(updated).catch(err =>
      console.error('Failed to update evaluation meeting in Firestore:', err)
    );
  };

  const deleteEvaluationMeeting = (id: string) => {
    setEvaluationMeetings(prev => prev.filter(m => m.id !== id));
    deleteEvaluationMeetingFromFirestore(id).catch(err =>
      console.error('Failed to delete evaluation meeting from Firestore:', err)
    );
  };

  const archiveMeetings = (
    items: Array<{ meeting: EvaluationMeeting; reason: string }>,
    mode: 'auto' | 'manual',
    actorName?: string
  ): ArchivedMeetingRecord[] => {
    if (items.length === 0) return [];
    const targetIds = new Set(items.map(item => item.meeting.id));
    const records = items.map(({ meeting, reason }) =>
      buildArchivedMeetingRecord(meeting, mode, reason, actorName)
    );

    setEvaluationMeetings(prev => prev.filter(m => !targetIds.has(m.id)));
    setArchivedMeetings(prev => {
      const filteredExisting = prev.filter(a => !targetIds.has(a.id));
      return [...records, ...filteredExisting].sort((a, b) =>
        (b.date || '').localeCompare(a.date || '')
      );
    });

    if (mode === 'auto') {
      setLastAutoArchiveInfo({
        count: records.length,
        timestamp: new Date().toISOString(),
        titles: records.map(r => r.title)
      });
    }

    archiveMeetingsBatchToFirestore(records).catch(err =>
      console.error('Failed to archive meetings batch to Firestore:', err)
    );
    return records;
  };

  const restoreArchivedMeeting = (archiveId: string): EvaluationMeeting | null => {
    const target = archivedMeetingsRef.current.find(a => a.id === archiveId);
    if (!target) return null;

    const restored = buildActiveMeetingFromArchive(target, true);
    setArchivedMeetings(prev => prev.filter(a => a.id !== archiveId));
    setEvaluationMeetings(prev => {
      const filtered = prev.filter(m => m.id !== restored.id);
      return [restored, ...filtered].sort((a, b) => (b.date || '').localeCompare(a.date || ''));
    });

    restoreArchivedMeetingBatchToFirestore(restored).catch(err =>
      console.error('Failed to restore archived meeting in Firestore:', err)
    );
    return restored;
  };

  const deleteArchivedMeeting = (archiveId: string) => {
    setArchivedMeetings(prev => prev.filter(a => a.id !== archiveId));
    deleteArchivedMeetingFromFirestore(archiveId).catch(err =>
      console.error('Failed to delete archived meeting from Firestore:', err)
    );
  };

  const evaluateMeetingDecisionCompliance = (
    meetingId: string,
    evaluation: DecisionComplianceEvaluation
  ) => {
    const activeMeeting = meetingsRef.current.find(m => m.id === meetingId);
    if (activeMeeting) {
      const updatedActive: EvaluationMeeting = {
        ...activeMeeting,
        decisionComplianceEval: evaluation
      };
      setEvaluationMeetings(prev => prev.map(m => (m.id === meetingId ? updatedActive : m)));
      saveEvaluationMeetingToFirestore(updatedActive).catch(err =>
        console.error('Failed to save active meeting compliance evaluation to Firestore:', err)
      );
      return;
    }

    const archivedMeeting = archivedMeetingsRef.current.find(a => a.id === meetingId);
    if (archivedMeeting) {
      const updatedArchived: ArchivedMeetingRecord = {
        ...archivedMeeting,
        decisionComplianceEval: evaluation
      };
      setArchivedMeetings(prev => prev.map(a => (a.id === meetingId ? updatedArchived : a)));
      saveArchivedMeetingToFirestore(updatedArchived).catch(err =>
        console.error('Failed to save archived meeting compliance evaluation to Firestore:', err)
      );
    }
  };

  const saveMeetingSignatures = (meetingId: string, signatures: MeetingSignature[]) => {
    const activeMeeting = meetingsRef.current.find(m => m.id === meetingId);
    if (activeMeeting) {
      const updatedActive: EvaluationMeeting = {
        ...activeMeeting,
        signatures
      };
      setEvaluationMeetings(prev => prev.map(m => (m.id === meetingId ? updatedActive : m)));
      saveEvaluationMeetingToFirestore(updatedActive).catch(err =>
        console.error('Failed to save active meeting E-Signatures to Firestore:', err)
      );
      return;
    }

    const archivedMeeting = archivedMeetingsRef.current.find(a => a.id === meetingId);
    if (archivedMeeting) {
      const updatedArchived: ArchivedMeetingRecord = {
        ...archivedMeeting,
        signatures
      };
      setArchivedMeetings(prev => prev.map(a => (a.id === meetingId ? updatedArchived : a)));
      saveArchivedMeetingToFirestore(updatedArchived).catch(err =>
        console.error('Failed to save archived meeting E-Signatures to Firestore:', err)
      );
    }
  };

  const updateAutoArchiveConfig = (updates: Partial<AutoArchiveConfig>) => {
    setAutoArchiveConfig(prev => {
      const next = { ...prev, ...updates };
      saveAutoArchiveConfig(next);
      return next;
    });
  };

  const runAutoArchiveNow = (): ArchivedMeetingRecord[] => {
    const cfg = autoArchiveConfigRef.current;
    const candidates: Array<{ meeting: EvaluationMeeting; reason: string }> = [];
    meetingsRef.current.forEach(meeting => {
      const check = evaluateMeetingAutoArchiveEligibility(meeting, cfg);
      if (check.eligible) {
        candidates.push({ meeting, reason: check.reason });
      }
    });
    if (candidates.length === 0) return [];
    return archiveMeetings(candidates, 'auto', 'نظام الأرشفة التلقائي');
  };

  // Automatic archiving watcher for finished meetings & decisions
  useEffect(() => {
    if (!autoArchiveConfig.enabled || evaluationMeetings.length === 0) return;

    const candidates: Array<{ meeting: EvaluationMeeting; reason: string }> = [];
    evaluationMeetings.forEach(meeting => {
      const check = evaluateMeetingAutoArchiveEligibility(meeting, autoArchiveConfig);
      if (check.eligible) {
        candidates.push({ meeting, reason: check.reason });
      }
    });

    if (candidates.length > 0) {
      archiveMeetings(candidates, 'auto', 'نظام الأرشفة التلقائي');
    }
  }, [evaluationMeetings, autoArchiveConfig]);

  const addMeetingNotification = (
    notifData: Omit<MeetingNotification, 'id' | 'createdAt'>
  ): MeetingNotification => {
    const newNotif: MeetingNotification = {
      ...notifData,
      id: `notif-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      createdAt: new Date().toISOString()
    };
    setMeetingNotifications(prev => [newNotif, ...prev]);
    saveMeetingNotificationToFirestore(newNotif).catch(err =>
      console.error('Failed to save meeting notification to Firestore:', err)
    );
    return newNotif;
  };

  const markMeetingNotificationRead = (notificationId: string, userId: string) => {
    const target = meetingNotificationsRef.current.find(n => n.id === notificationId);
    if (!target || target.readByUserIds.includes(userId)) return;
    const updated: MeetingNotification = {
      ...target,
      readByUserIds: [...target.readByUserIds, userId].slice(0, 100)
    };
    setMeetingNotifications(prev => prev.map(n => (n.id === notificationId ? updated : n)));
    saveMeetingNotificationToFirestore(updated).catch(err =>
      console.error('Failed to mark notification read in Firestore:', err)
    );
  };

  const markAllMeetingNotificationsRead = (userId: string) => {
    const toUpdate = meetingNotificationsRef.current.filter(
      n => !n.readByUserIds.includes(userId)
    );
    if (toUpdate.length === 0) return;

    const updatedList = meetingNotificationsRef.current.map(n =>
      n.readByUserIds.includes(userId)
        ? n
        : { ...n, readByUserIds: [...n.readByUserIds, userId].slice(0, 100) }
    );
    setMeetingNotifications(updatedList);
    toUpdate.forEach(item => {
      const updatedItem: MeetingNotification = {
        ...item,
        readByUserIds: [...item.readByUserIds, userId].slice(0, 100)
      };
      saveMeetingNotificationToFirestore(updatedItem).catch(err =>
        console.error('Failed to mark all notifications read in Firestore:', err)
      );
    });
  };

  const deleteMeetingNotification = (notificationId: string) => {
    setMeetingNotifications(prev => prev.filter(n => n.id !== notificationId));
    deleteMeetingNotificationFromFirestore(notificationId).catch(err =>
      console.error('Failed to delete meeting notification from Firestore:', err)
    );
  };

  const addCriteriaReview = (
    reviewData: Omit<EvaluationCriteriaReview, 'id' | 'createdAt'>
  ): EvaluationCriteriaReview => {
    const newReview: EvaluationCriteriaReview = {
      ...reviewData,
      id: `crit-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      createdAt: new Date().toISOString().split('T')[0]
    };
    setCriteriaReviews(prev => [newReview, ...prev]);
    saveCriteriaReviewToFirestore(newReview).catch(err =>
      console.error('Failed to save criteria review to Firestore:', err)
    );
    return newReview;
  };

  const updateCriteriaReview = (id: string, updates: Partial<EvaluationCriteriaReview>) => {
    const existing = criteriaReviewsRef.current.find(r => r.id === id);
    if (!existing) return;
    const updated: EvaluationCriteriaReview = { ...existing, ...updates };
    setCriteriaReviews(prev => prev.map(r => (r.id === id ? updated : r)));
    saveCriteriaReviewToFirestore(updated).catch(err =>
      console.error('Failed to update criteria review in Firestore:', err)
    );
  };

  const deleteCriteriaReview = (id: string) => {
    setCriteriaReviews(prev => prev.filter(r => r.id !== id));
    deleteCriteriaReviewFromFirestore(id).catch(err =>
      console.error('Failed to delete criteria review from Firestore:', err)
    );
  };

  const saveEvaluationWorkflow = (workflow: EvaluationWorkflowRecord) => {
    setEvaluationWorkflows(prev => {
      const exists = prev.some(w => w.id === workflow.id);
      return exists ? prev.map(w => (w.id === workflow.id ? workflow : w)) : [workflow, ...prev];
    });
    saveEvaluationWorkflowToFirestore(workflow).catch(err =>
      console.error('Failed to save evaluation workflow to Firestore:', err)
    );
  };

  const addEvaluationFormRecord = (
    recordData: Omit<EvaluationFormRecord, 'id' | 'createdAt' | 'updatedAt'>
  ): EvaluationFormRecord => {
    const today = new Date().toISOString().split('T')[0];
    const newRecord: EvaluationFormRecord = {
      ...recordData,
      id: `form-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      createdAt: today,
      updatedAt: today
    };
    setEvaluationFormRecords(prev => [newRecord, ...prev]);
    saveEvaluationFormToFirestore(newRecord).catch(err =>
      console.error('Failed to save evaluation form record to Firestore:', err)
    );
    return newRecord;
  };

  const updateEvaluationFormRecord = (id: string, updates: Partial<EvaluationFormRecord>) => {
    const existing = formRecordsRef.current.find(f => f.id === id);
    if (!existing) return;
    const updated: EvaluationFormRecord = {
      ...existing,
      ...updates,
      updatedAt: new Date().toISOString().split('T')[0]
    };
    setEvaluationFormRecords(prev => prev.map(f => (f.id === id ? updated : f)));
    saveEvaluationFormToFirestore(updated).catch(err =>
      console.error('Failed to update evaluation form record in Firestore:', err)
    );
  };

  const deleteEvaluationFormRecord = (id: string) => {
    setEvaluationFormRecords(prev => prev.filter(f => f.id !== id));
    deleteEvaluationFormFromFirestore(id).catch(err =>
      console.error('Failed to delete evaluation form record from Firestore:', err)
    );
  };

  // ================= DRIVE PACK CRUD ACTIONS =================
  const addTrainerPortfolio = (
    recordData: Omit<TrainerPortfolioRecord, 'id' | 'createdAt' | 'updatedAt'>
  ): TrainerPortfolioRecord => {
    const today = new Date().toISOString().split('T')[0];
    const newRecord: TrainerPortfolioRecord = {
      ...recordData,
      id: `tp-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      createdAt: today,
      updatedAt: today
    };
    setTrainerPortfolios(prev => [newRecord, ...prev]);
    saveTrainerPortfolioToFirestore(newRecord).catch(err =>
      console.error('Failed to save trainer portfolio to Firestore:', err)
    );
    return newRecord;
  };

  const updateTrainerPortfolio = (id: string, updates: Partial<TrainerPortfolioRecord>) => {
    const existing = trainerPortfoliosRef.current.find(p => p.id === id);
    if (!existing) return;
    const updated: TrainerPortfolioRecord = {
      ...existing,
      ...updates,
      updatedAt: new Date().toISOString().split('T')[0]
    };
    setTrainerPortfolios(prev => prev.map(p => (p.id === id ? updated : p)));
    saveTrainerPortfolioToFirestore(updated).catch(err =>
      console.error('Failed to update trainer portfolio in Firestore:', err)
    );
  };

  const deleteTrainerPortfolio = (id: string) => {
    setTrainerPortfolios(prev => prev.filter(p => p.id !== id));
    deleteTrainerPortfolioFromFirestore(id).catch(err =>
      console.error('Failed to delete trainer portfolio from Firestore:', err)
    );
  };

  const addStakeholderFeedback = (
    recordData: Omit<StakeholderFeedbackRecord, 'id' | 'createdAt' | 'updatedAt'>
  ): StakeholderFeedbackRecord => {
    const today = new Date().toISOString().split('T')[0];
    const newRecord: StakeholderFeedbackRecord = {
      ...recordData,
      id: `sf-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      createdAt: today,
      updatedAt: today
    };
    setStakeholderFeedbacks(prev => [newRecord, ...prev]);
    saveStakeholderFeedbackToFirestore(newRecord).catch(err =>
      console.error('Failed to save stakeholder feedback to Firestore:', err)
    );
    return newRecord;
  };

  const updateStakeholderFeedback = (id: string, updates: Partial<StakeholderFeedbackRecord>) => {
    const existing = stakeholderFeedbacksRef.current.find(s => s.id === id);
    if (!existing) return;
    const updated: StakeholderFeedbackRecord = {
      ...existing,
      ...updates,
      updatedAt: new Date().toISOString().split('T')[0]
    };
    setStakeholderFeedbacks(prev => prev.map(s => (s.id === id ? updated : s)));
    saveStakeholderFeedbackToFirestore(updated).catch(err =>
      console.error('Failed to update stakeholder feedback in Firestore:', err)
    );
  };

  const deleteStakeholderFeedback = (id: string) => {
    setStakeholderFeedbacks(prev => prev.filter(s => s.id !== id));
    deleteStakeholderFeedbackFromFirestore(id).catch(err =>
      console.error('Failed to delete stakeholder feedback from Firestore:', err)
    );
  };

  const addGraduateTrack = (
    recordData: Omit<GraduateTrackRecord, 'id' | 'recordedAt' | 'updatedAt'>
  ): GraduateTrackRecord => {
    const today = new Date().toISOString().split('T')[0];
    const newRecord: GraduateTrackRecord = {
      ...recordData,
      id: `gt-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      recordedAt: today,
      updatedAt: today
    };
    setGraduateTracks(prev => [newRecord, ...prev]);
    saveGraduateTrackToFirestore(newRecord).catch(err =>
      console.error('Failed to save graduate track to Firestore:', err)
    );
    return newRecord;
  };

  const updateGraduateTrack = (id: string, updates: Partial<GraduateTrackRecord>) => {
    const existing = graduateTracksRef.current.find(g => g.id === id);
    if (!existing) return;
    const updated: GraduateTrackRecord = {
      ...existing,
      ...updates,
      updatedAt: new Date().toISOString().split('T')[0]
    };
    setGraduateTracks(prev => prev.map(g => (g.id === id ? updated : g)));
    saveGraduateTrackToFirestore(updated).catch(err =>
      console.error('Failed to update graduate track in Firestore:', err)
    );
  };

  const deleteGraduateTrack = (id: string) => {
    setGraduateTracks(prev => prev.filter(g => g.id !== id));
    deleteGraduateTrackFromFirestore(id).catch(err =>
      console.error('Failed to delete graduate track from Firestore:', err)
    );
  };

  const impersonateUser = (targetUser: User) => {
    const originAdmin =
      impersonatorAdminRef.current ||
      (currentUserRef.current.role === 'admin' ? currentUserRef.current : null);
    if (!originAdmin) return;

    const latestTarget =
      usersRef.current.find(u => u.id === targetUser.id) || targetUser;
    const preparedTarget = enrichUserWithAvatar(syncTrainerSeedCredentials(latestTarget));

    if (preparedTarget.id === originAdmin.id) {
      setImpersonatorAdmin(null);
      setCurrentUser(enrichUserWithAvatar(originAdmin));
      setActiveDepartmentId(null);
      return;
    }

    setImpersonatorAdmin(originAdmin);
    setCurrentUser(preparedTarget);

    if (preparedTarget.role === 'admin' || canSwitchDepartments(preparedTarget)) {
      setActiveDepartmentId(null);
    } else if (preparedTarget.departmentId) {
      setActiveDepartmentId(preparedTarget.departmentId);
    } else {
      setActiveDepartmentId(null);
    }
  };

  const returnToAdminAccount = () => {
    const originAdmin = impersonatorAdminRef.current;
    if (!originAdmin) return;
    const latestAdmin =
      usersRef.current.find(u => u.id === originAdmin.id && u.role === 'admin') || originAdmin;
    setImpersonatorAdmin(null);
    setCurrentUser(enrichUserWithAvatar(latestAdmin));
    setActiveDepartmentId(null);
  };

  const switchToAdminAccount = (adminUser: User) => {
    const latestAdmin =
      usersRef.current.find(u => u.id === adminUser.id) || adminUser;
    setImpersonatorAdmin(null);
    setCurrentUser(enrichUserWithAvatar(latestAdmin));
    setActiveDepartmentId(null);
  };

  const switchRoleQuickly = (role: UserRole, deptId?: DepartmentId) => {
    const found = usersRef.current.find(u => {
      if (role === 'admin') return u.role === 'admin';
      if (role === 'trainer') return u.role === 'trainer' && (!deptId || u.departmentId === deptId);
      if (role === 'trainee') return u.role === 'trainee' && (!deptId || u.departmentId === deptId);
      return false;
    });

    if (found) {
      setCurrentUser(found);
      if (found.role === 'trainer' && found.departmentId) {
        setActiveDepartmentId(found.departmentId);
      } else if (found.role === 'trainee' && found.departmentId) {
        setActiveDepartmentId(found.departmentId);
      }
    }
  };

  const generateComprehensiveExam = (
    title: string,
    departmentId: DepartmentId,
    selectedCourseCodes: string[],
    questionCountPerCourse: number,
    durationMinutes: number
  ): Exam | null => {
    if (!isCurrentUserAdminOrTrainer()) return null;
    const candidateQuestions = examsRef.current
      .filter(e => e.departmentId === departmentId && selectedCourseCodes.includes(e.courseCode))
      .flatMap(e => e.questions);

    const collectedQuestions: Question[] = [];
    const questionsByCourse: Record<string, typeof candidateQuestions> = {};

    selectedCourseCodes.forEach(code => {
      questionsByCourse[code] = candidateQuestions.filter(q => q.courseCode === code);
    });

    selectedCourseCodes.forEach(code => {
      const course = coursesRef.current.find(c => c.code === code);
      const available = questionsByCourse[code] || [];
      const count = Math.min(questionCountPerCourse, available.length);

      for (let i = 0; i < count; i++) {
        collectedQuestions.push({
          ...available[i],
          id: `comp-q-${Date.now()}-${collectedQuestions.length}`,
          score: 5
        });
      }

      const remaining = questionCountPerCourse - count;
      for (let j = 0; j < remaining; j++) {
        collectedQuestions.push({
          id: `comp-q-gen-${Date.now()}-${collectedQuestions.length}`,
          text: `سؤال شامل في مقرر ${course?.nameAr || code}: اختر الإجابة الأكثر دقة وتوافقاً مع المعايير المهنية:`,
          type: 'mcq' as const,
          options: [
            `التطبيق المباشر لمواصفات الكود السعودي والمعايير القياسية في ${course?.nameAr}`,
            `الاعتماد على التقديرات العشوائية دون حسابات دقيقة`,
            `تجاهل متطلبات السلامة والأمن في بيئة العمل`,
            `تجاوز الفحوصات المعملية واختبارات الجودة`
          ],
          correctAnswer: 0,
          score: 5,
          courseCode: code,
          courseName: course?.nameAr || code,
          explanation: `تم استيراد وتوليد هذا السؤال ضمن الاختبار الشامل لتغطية أهداف مقرر ${course?.nameAr}.`
        });
      }
    });

    const totalScore = collectedQuestions.reduce((sum, q) => sum + q.score, 0);

    const defaultCompLevel = departmentId === 'bridging' ? 9 : 8;
    const comprehensiveExam: Exam = {
      id: `comp-exam-${Date.now()}`,
      title:
        title ||
        `الاختبار الشامل المجمع - قسم ${DEPARTMENTS.find(d => d.id === departmentId)?.name}`,
      departmentId,
      courseCode: 'COMP-EXAM',
      courseName: `الاختبار الشامل (${selectedCourseCodes.length} مقررات)`,
      levelNumber: defaultCompLevel,
      targetLevelNumbers: [defaultCompLevel],
      durationMinutes: durationMinutes || 90,
      totalScore,
      passingScore: Math.round(totalScore * 0.6),
      instructions: `هذا الاختبار الشامل يدمج أسئلة المقررات التخصصية للقسم ويقيس الكفاءة المعرفية والتطبيقية العامة. يرجى التركيز وإتمام الحل في الوقت المحدد (${durationMinutes || 90} دقيقة).`,
      startDate: toLocalDateTimeInputValue(new Date()),
      createdAt: new Date().toISOString().split('T')[0],
      status: 'published',
      isComprehensive: true,
      questions: collectedQuestions
    };

    setExams(prev => [comprehensiveExam, ...prev]);
    saveExamToFirestore(comprehensiveExam).catch(err =>
      console.error('Failed to save comprehensive exam to Firestore:', err)
    );
    syncDirectPublishedWorkflowForExam(comprehensiveExam);
    return comprehensiveExam;
  };

  return (
    <AppContext.Provider
      value={{
        currentUser,
        setCurrentUser,
        impersonatorAdmin,
        impersonateUser,
        returnToAdminAccount,
        switchToAdminAccount,
        users,
        departments: DEPARTMENTS,
        courses,
        exams,
        submissions,
        surveys,
        evaluationMeetings,
        archivedMeetings,
        autoArchiveConfig,
        lastAutoArchiveInfo,
        meetingNotifications,
        criteriaReviews,
        evaluationWorkflows,
        evaluationFormRecords,
        trainerPortfolios,
        stakeholderFeedbacks,
        graduateTracks,
        activeDepartmentId,
        setActiveDepartmentId,
        currentScreen,
        setCurrentScreen,
        authMode,
        setAuthMode,
        selectedRoleForAuth,
        setSelectedRoleForAuth,
        addTrainee,
        registerUser,
        deleteTrainee,
        updateTrainee,
        updateTraineeProfile,
        addCourse,
        updateCourse,
        deleteCourse,
        duplicateCourse,
        autoPromoteEnabled,
        setAutoPromoteEnabled,
        lastAutoPromotionNotice,
        clearAutoPromotionNotice,
        promoteTrainees,
        runAutoPromotionForEligibleTrainees,
        assignTraineeToCourse,
        removeTraineeFromCourse,
        assignCoursesToTrainee,
        addExam,
        updateExam,
        deleteExam,
        assignExamTraineeRoles,
        reuseExam,
        submitExam,
        deleteSubmission,
        deleteSubmissions,
        submitSurveyResult,
        updateSubmissionGrade,
        addEvaluationMeeting,
        updateEvaluationMeeting,
        deleteEvaluationMeeting,
        archiveMeetings,
        restoreArchivedMeeting,
        deleteArchivedMeeting,
        updateAutoArchiveConfig,
        runAutoArchiveNow,
        evaluateMeetingDecisionCompliance,
        saveMeetingSignatures,
        addMeetingNotification,
        markMeetingNotificationRead,
        markAllMeetingNotificationsRead,
        deleteMeetingNotification,
        addCriteriaReview,
        updateCriteriaReview,
        deleteCriteriaReview,
        saveEvaluationWorkflow,
        addEvaluationFormRecord,
        updateEvaluationFormRecord,
        deleteEvaluationFormRecord,
        addTrainerPortfolio,
        updateTrainerPortfolio,
        deleteTrainerPortfolio,
        addStakeholderFeedback,
        updateStakeholderFeedback,
        deleteStakeholderFeedback,
        addGraduateTrack,
        updateGraduateTrack,
        deleteGraduateTrack,
        switchRoleQuickly,
        generateComprehensiveExam
      }}
    >
      {children}
    </AppContext.Provider>
  );
};

export const useApp = () => {
  const context = useContext(AppContext);
  if (!context) {
    throw new Error('useApp must be used within an AppProvider');
  }
  return context;
};
