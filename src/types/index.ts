export type UserRole = 'trainee' | 'trainer' | 'admin';

export type DepartmentId = 'civil' | 'surveying' | 'software' | 'medical' | 'bridging';

export interface User {
  id: string;
  name: string;
  email: string;
  password?: string;
  role: UserRole;
  departmentId?: DepartmentId;
  levelNumber?: number; // 1 to 8 + 9 (المستوى التكميلي)
  nationalId?: string;
  phone?: string;
  traineeNumber?: number;
  extraNumber?: string;
  nationality?: string;
  term?: string;
  specialization?: string;
  canAccessAllDepartments?: boolean;
  avatar?: string;
  assignedCourseCodes?: string[];
  promotedFromLevel?: number;
  lastPromotedAt?: string;
  lastPromotionReason?: string;
  createdAt: string;
}

export interface Course {
  code: string;
  nameAr: string;
  nameEn: string;
  creditHours: number;
  contactHours: number;
  level: number; // 1 to 8 + 9 (المستوى التكميلي)
  activeLevels?: number[]; // Additional levels sharing this course (e.g., [1, 2] or [5, 6])
  departmentId: DepartmentId;
  term?: string;
  prerequisite?: string;
  description?: string;
  bannerUrl?: string;
  enrolledTraineeIds?: string[];
  isActiveInCurrentTerm?: boolean;
  isGeneralCourse?: boolean;
  duplicatedFromCode?: string;
}

export interface QuestionImage {
  id: string;
  url: string;
  caption?: string;
  sizeKB?: number;
}

export interface Question {
  id: string;
  text: string;
  type: 'mcq' | 'true_false' | 'essay';
  options?: string[]; // for MCQ and True/False
  optionImages?: string[]; // optional image URL/dataUrl per option index
  correctAnswer: string | number; // option index for mcq/true_false, or model answer text for essay
  essayGradingMode?: 'auto' | 'manual'; // auto = computer-graded against model answer, manual = trainer-graded
  modelAnswerImage?: string; // optional reference diagram/solution image for essay questions
  score: number;
  imageUrl?: string;
  imageCaption?: string;
  images?: QuestionImage[];
  explanation?: string;
  courseCode?: string;
  courseName?: string;
}

export type TraineeExamRoleKey =
  | 'primary_examinee'
  | 'retake_candidate'
  | 'practice_trainee'
  | 'group_coordinator'
  | 'observer_trainee';

export interface ExamTraineeRoleAssignment {
  traineeId: string;
  traineeName: string;
  traineeNationalId?: string;
  departmentId?: DepartmentId;
  role: TraineeExamRoleKey;
  roleLabel: string;
  notes?: string;
  assignedBy?: string;
  assignedAt: string;
}

export interface Exam {
  id: string;
  title: string;
  departmentId: DepartmentId;
  courseCode: string;
  courseName: string;
  levelNumber: number;
  targetLevelNumbers?: number[];
  durationMinutes: number;
  totalScore: number;
  passingScore: number;
  instructions: string;
  startDate: string;
  questions: Question[];
  createdAt: string;
  status: 'published' | 'draft' | 'archived';
  isComprehensive?: boolean;
  bannerUrl?: string;
  // Multi-reuse, retakes, and trainee exam roles:
  allowMultipleAttempts?: boolean;
  maxAttempts?: number; // 0 or undefined = unlimited attempts
  reuseCount?: number;
  reusedFromExamId?: string;
  traineeRoles?: ExamTraineeRoleAssignment[];
}

export interface ExamSubmission {
  id: string;
  examId: string;
  examTitle: string;
  departmentId: DepartmentId;
  courseCode: string;
  traineeId: string;
  traineeName: string;
  traineeNationalId?: string;
  score: number; // Raw earned score in exam
  totalScore: number; // Total max score in exam (typically 60)
  percentage: number;
  isPassed: boolean;
  submittedAt: string;
  answers: Record<string, string | number>;
  // Grade components requested by user:
  examScore?: number; // درجة الاختبار من 60
  courseworkScore?: number; // درجة أعمال السنة من 40
  finalTotalScore?: number; // المجموع الكلي من 100
  // Essay manual grading metadata:
  essayGrades?: Record<string, number>;
  pendingManualGrading?: boolean;
  trainerFeedback?: string;
  // Attempt & role tracking:
  attemptNumber?: number;
  traineeExamRole?: string;
}

export interface ComprehensiveExamConfig {
  id: string;
  title: string;
  departmentId: DepartmentId;
  selectedCourseCodes: string[];
  totalQuestions: number;
  questionsPerCourse: Record<string, number>;
  totalScore: number;
  durationMinutes: number;
}

export interface SurveyRatings {
  reading_sources: number;
  media_sources: number;
  activity_content: number;
  activity_time: number;
  teaching_strategy: number;
  teaching_methods: number;
  tasks_count: number;
  tasks_time: number;
  evaluation_ratios: number;
  evaluation_comprehensive: number;
}

export interface SurveyDomainAverages {
  learningSources: number;
  activities: number;
  teachingMethods: number;
  tasks: number;
  evaluation: number;
}

export interface TraineeSurveyResult {
  id: string;
  examId: string;
  examTitle: string;
  submissionId?: string;
  departmentId: DepartmentId;
  courseCode: string;
  courseName: string;
  courseSpecialization: string;
  courseLevel: string;
  courseDate: string;
  courseDateHijri?: string;
  courseType: 'عملي' | 'نظري' | 'نظري + عملي';
  trainerName: string;
  traineeId: string;
  traineeName: string;
  traineeNationalId?: string;
  ratings: SurveyRatings;
  domainAverages: SurveyDomainAverages;
  averageScore: number;
  ratingLevel: 'ممتاز' | 'جيد جداً' | 'جيد' | 'مقبول' | 'ضعيف';
  strengths?: string;
  improvements?: string;
  suggestions?: string;
  submittedAt: string;
}

export interface MeetingMember {
  id: string;
  userId?: string;
  name: string;
  email?: string;
  role: string;
  department?: string;
  attended: boolean;
}

export type SignatureMethod = 'drawn' | 'typed' | 'quick';

export interface MeetingSignature {
  id: string;
  userId?: string;
  name: string;
  title: string;
  signed: boolean;
  signedAt?: string;
  signedTimestamp?: string;
  signatureMethod?: SignatureMethod;
  signatureDataUrl?: string;
  typedSignatureText?: string;
  typedFontStyle?: 'classic' | 'modern' | 'formal';
  verificationCode?: string;
  signedByUserId?: string;
  signedByUserName?: string;
  acknowledgedDecisionsCount?: number;
  note?: string;
}

export type DecisionExecutionStatus = 'منفذ بالكامل' | 'قيد التنفيذ' | 'متعثر / يحتاج متابعة';

export interface DecisionComplianceItem {
  decisionIndex: number;
  decisionText: string;
  complianceScore: number; // 1 to 5
  executionStatus: DecisionExecutionStatus;
  notes?: string;
}

export interface DecisionComplianceEvaluation {
  overallScore: number; // 0 to 100 percentage
  averageStars: number; // 1.0 to 5.0
  evaluatorName: string;
  evaluatorRole: string;
  evaluatedAt: string;
  summaryNotes?: string;
  items: DecisionComplianceItem[];
}

export interface EvaluationMeeting {
  id: string;
  title: string;
  meetingType: 'دوري' | 'تحكيم ومراجعة' | 'طارئ';
  committeeName: string;
  departmentId?: DepartmentId | 'all';
  term: string;
  date: string;
  hijriDate?: string;
  time: string;
  location: string;
  status: 'مجدول' | 'منعقد' | 'معتمد';
  referenceCode?: string;
  teamMembers: MeetingMember[];
  objectives: string[];
  conditions: string[];
  minutesSummary: string;
  decisions: string[];
  mechanisms: string[];
  signatures: MeetingSignature[];
  decisionComplianceEval?: DecisionComplianceEvaluation;
  skipAutoArchive?: boolean;
  createdBy?: string;
  createdAt: string;
}

export interface ArchivedMeetingRecord extends EvaluationMeeting {
  archivedAt: string;
  archiveMode: 'auto' | 'manual';
  archiveReason: string;
  archivedBy?: string;
  originalCreatedAt: string;
}

export interface AutoArchiveConfig {
  enabled: boolean;
  archivePastApprovedAndHeld: boolean;
  archiveFullySignedCurrent: boolean;
  archivePastScheduledAfterDays: number;
}

export type MeetingNotificationEventType = 'created' | 'rescheduled' | 'updated' | 'reminder';

export interface MeetingNotification {
  id: string;
  meetingId: string;
  meetingTitle: string;
  committeeName: string;
  eventType: MeetingNotificationEventType;
  summary: string;
  changeDetails?: string;
  meetingDate: string;
  meetingHijriDate?: string;
  meetingTime: string;
  meetingLocation: string;
  recipientUserIds: string[];
  recipientNames: string[];
  recipientEmails: string[];
  readByUserIds: string[];
  channels: {
    inApp: boolean;
    emailPrepared: boolean;
  };
  emailSubject: string;
  emailBody: string;
  createdBy: string;
  createdAt: string;
}

export interface AcceptanceCriterionItem {
  id: string;
  domain: string;
  criterion: string;
  met: boolean;
  score: number; // 1 to 5
  notes?: string;
}

export interface EvaluationCriteriaReview {
  id: string;
  toolName: string;
  toolCategory: 'اختبار نظري' | 'اختبار عملي' | 'اختبار شامل' | 'نموذج تقييم أداء' | 'مصفوفة مواءمة';
  departmentId: DepartmentId | 'all';
  courseCode?: string;
  examId?: string;
  reviewerName: string;
  reviewDate: string;
  indicatorCode: string;
  checklist: AcceptanceCriterionItem[];
  effectivenessScore: number; // 0 to 100
  readinessStatus: 'جاهز ومعتمد' | 'جاهز بملاحظات' | 'يتطلب تحسين وتعديل' | 'غير مقبول';
  strengths?: string;
  requiredAdjustments?: string;
  decisionNotes?: string;
  createdAt: string;
}

export interface WorkflowStepState {
  stepNumber: number;
  key: 'prepare' | 'criteria_check' | 'question_review' | 'quality_audit' | 'publish_decision';
  title: string;
  description: string;
  status: 'pending' | 'in_progress' | 'completed' | 'needs_revision';
  completedBy?: string;
  completedAt?: string;
  notes?: string;
}

export interface QuestionReviewNote {
  questionId: string;
  status: 'pending' | 'approved' | 'needs_revision';
  note?: string;
  reviewerName?: string;
}

export interface EvaluationWorkflowRecord {
  id: string; // matches exam.id
  examId: string;
  examTitle: string;
  departmentId: DepartmentId;
  courseCode: string;
  currentStep: number; // 1..5
  steps: WorkflowStepState[];
  questionReviews: Record<string, QuestionReviewNote>;
  finalDecision: 'pending_review' | 'approved_published' | 'returned_for_revision';
  decisionBy?: string;
  decisionAt?: string;
  revisionComments?: string;
  updatedAt: string;
}

export interface EvaluationAttachmentDoc {
  id: string;
  code: string;
  title: string;
  subtitle: string;
  localFileUrl: string;
  driveFileUrl: string;
  fileSizeLabel: string;
  indicatorSummary: string;
  keyEvidence: { number: number; title: string; proof: string }[];
  externalReviewerQA: { question: string; answer: string }[];
  featuredModels: string[];
}

export type OfficialFormTemplateId =
  | 'trainer_observation_100'
  | 'committee_exam_alignment_review'
  | 'results_analysis_report'
  | 'improvement_plans_follow_up'
  | 'internal_audit_report'
  | 'periodic_update_plan'
  | 'honesty_justice_arbitration'
  | 'department_council_minutes'
  | 'assessment_committee_minutes'
  | 'comprehensive_tools_alignment';

export type EvaluationFormStatus = 'مسودة' | 'قيد المراجعة' | 'معتمد';

export type FormCellValue = string | number | boolean;
export type FormRowData = Record<string, FormCellValue>;

export interface EvaluationFormRecord {
  id: string;
  templateId: OfficialFormTemplateId;
  formTitle: string;
  indicatorCode: string;
  sourceDocTitle: string;
  departmentId: DepartmentId | 'all';
  term: string;
  recordDate: string;
  preparedBy: string;
  reviewedBy?: string;
  status: EvaluationFormStatus;
  totalScore?: number;
  maxScore?: number;
  achievementRate?: number;
  metadata: Record<string, string>;
  rows: FormRowData[];
  extraRows?: FormRowData[];
  notes?: string;
  strengths?: string;
  improvements?: string;
  signOffNote?: string;
  updatedAt: string;
  createdAt: string;
}

export interface OfficialGuideDocument {
  id: string;
  title: string;
  issuer: string;
  indicatorCode: string;
  sourceDocTitle: string;
  summary: string;
  highlights: string[];
  pageImages: { url: string; caption: string }[];
}

// ================= Drive Pack 2: ملف المدرب الكامل (البطاقة، التحضير، الاستراتيجيات، التوصيف) =================
export type TrainerPortfolioRecordType =
  | 'trainer_card'
  | 'lecture_prep'
  | 'training_strategies'
  | 'course_syllabus';

export interface TrainerUnitPlanItem {
  unitTitle: string;
  detailedObjectives: string;
  trainingWeek: string;
  trainingHours: number;
  teachingStrategy: string;
  evaluationMethod: string;
}

export interface LecturePrepAttendanceRow {
  traineeName: string;
  weeks: Array<{ attended: boolean; evalScore: string }>;
  totalNote?: string;
}

export interface LectureMainTaskRow {
  task: string;
  evaluationTool: string;
  strategy: string;
  activity: string;
}

export interface StrategyObjectiveMatrixRow {
  objectiveText: string;
  traditionalLecture: boolean;
  liveDemos: boolean;
  interactiveExercises: boolean;
  projectBased: boolean;
  interactiveWorkshops: boolean;
  practicalSimulation: boolean;
}

export interface SyllabusDetailedRow {
  unit: string;
  hours: number;
  content: string;
  theoretical: number;
  practical: number;
  evaluationTool: string;
}

export interface TrainerPortfolioRecord {
  id: string;
  recordType: TrainerPortfolioRecordType;
  title: string;
  departmentId: DepartmentId | 'all';
  specialization: string;
  courseCode: string;
  courseName: string;
  levelLabel: string;
  term: string;
  trainerName: string;
  creditHours: number;
  theoreticalHours: number;
  practicalHours: number;
  totalContactHours: number;
  prerequisite?: string;
  courseDescription?: string;
  generalObjective?: string;
  equipmentAndTools?: string;
  safetyInstructions?: string;
  gradeDistribution?: {
    coursework: number;
    practical: number;
    theoretical: number;
    total: number;
  };
  unitPlans?: TrainerUnitPlanItem[];
  lectureWeekLabel?: string;
  lectureTopic?: string;
  detailedObjectivesList?: string[];
  skillsList?: string[];
  mainTasksAndTools?: LectureMainTaskRow[];
  attendanceSheet?: LecturePrepAttendanceRow[];
  strategyMatrix?: StrategyObjectiveMatrixRow[];
  syllabusDetailedRows?: SyllabusDetailedRow[];
  supervisorSignOff?: {
    trainerSign: string;
    diplomaSupervisorSign: string;
    trainingSupervisorSign: string;
  };
  status: 'معتمد' | 'قيد المراجعة' | 'مسودة';
  sourceDocTitle?: string;
  createdAt: string;
  updatedAt: string;
}

// ================= Drive Pack 2: ملاحظات المتدربين وأصحاب العمل وسجل التعديلات =================
export type StakeholderFeedbackRecordType =
  | 'trainee_notes_analysis'
  | 'employer_notes_summary'
  | 'modification_decision_log';

export interface StakeholderCriterionScore {
  domain: string;
  scores: number[];
  average: number;
  actionStatus: 'متابعة إيجابية' | 'للمتابعة' | 'تدخل عاجل';
  notes?: string;
}

export interface EmployerObservationRow {
  entityName: string;
  sector: string;
  notes: string;
  linkedToPlan: boolean;
  linkedToCourse: boolean;
}

export interface ModificationDecisionItem {
  source: 'المتدربين' | 'الخريجين' | 'أصحاب العمل';
  programName: string;
  courseName: string;
  modificationType: 'غير رئيسي' | 'رئيسي' | 'استحداث';
  observationCategory: string;
  proposedModification: string;
  executorOwner: string;
  executionMechanism: string;
  executionStatus: 'تم التنفيذ' | 'قيد التنفيذ' | 'للدراسة باللجنة';
  executionDate?: string;
}

export interface StakeholderFeedbackRecord {
  id: string;
  recordType: StakeholderFeedbackRecordType;
  title: string;
  departmentId: DepartmentId | 'all';
  specialization: string;
  levelLabel?: string;
  courseName?: string;
  reportDate: string;
  term: string;
  preparedBy: string;
  approvedBy?: string;
  criteriaScores?: StakeholderCriterionScore[];
  overallAverage?: number;
  urgentNotesCount?: number;
  recommendedAction?: string;
  employerEntities?: EmployerObservationRow[];
  emergingMarketFields?: string[];
  modificationsList?: ModificationDecisionItem[];
  status: 'معتمد' | 'قيد المراجعة' | 'قيد التنفيذ';
  sourceDocTitle?: string;
  createdAt: string;
  updatedAt: string;
}

// ================= Drive Pack 2: مسارات وملاحظات الخريجين =================
export type GraduateTrackKey =
  | 'bachelor_continuation'
  | 'employment_job'
  | 'self_employment'
  | 'career_improvement';

export interface GraduateAlignmentIndicator {
  criterion: string;
  matched: boolean;
  note?: string;
}

export interface GraduateTrackRecord {
  id: string;
  graduateName: string;
  departmentId: DepartmentId;
  specialization: string;
  enrollmentDate: string;
  graduationDate: string;
  gpaOrGrade: string;
  employmentStatus: 'موظف' | 'غير موظف' | 'عمل حر' | 'مستمر بالدراسة';
  employerOrEntity?: string;
  jobTitle?: string;
  selectedTrack: GraduateTrackKey;
  trackCompatible: boolean;
  incompatibilityReason?: string;
  bachelorRequirementsStatus?: 'مستوفية للاشتراطات' | 'غير مستوفية' | 'يوجد بعض النواقص';
  bachelorMissingDetails?: string;
  alignmentIndicators: GraduateAlignmentIndicator[];
  missingRequirementsTop3?: string[];
  suggestions?: string;
  recordedAt: string;
  updatedAt: string;
}
