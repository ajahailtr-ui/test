import { Course, DepartmentId, Exam, ExamSubmission, User } from '../types';
import { applyPdfScheduleDefaults } from './activeSchedule';
import { getDefaultSaudiAvatar } from '../utils/saudiAvatars';
import civilBanner from '../assets/images/civil_dept_banner_1790369107036.jpg';
import surveyBanner from '../assets/images/survey_dept_banner_1790369118859.jpg';
import softBanner from '../assets/images/soft_dept_banner_1790369129207.jpg';
import medBanner from '../assets/images/med_dept_banner_1790371958272.jpg';
import bridgingBanner from '../assets/images/bridging_dept_banner_1795534782926.jpg';

export const ACADEMIC_TERM = 'الجزء الثاني من الفصل الأول 1448/1449هـ';

export interface DepartmentInfo {
  id: DepartmentId;
  name: string;
  nameEn: string;
  code: string;
  description: string;
  accentColor: string;
  iconName: string;
  headOfDept: string;
  deptTrainer: string;
  bannerUrl: string;
}

export const DEPARTMENTS: DepartmentInfo[] = [
  {
    id: 'civil',
    name: 'الإنشاءات المدنية',
    nameEn: 'Civil Construction',
    code: 'CCIV',
    description:
      'تخصص دبلوم الإنشاءات المدنية، إعداد وتدريب الكفاءات في مجالات الخرسانة المسلحة، المنشآت المعدنية، إدارة التشييد، وتقنيات الطرق والمباني.',
    accentColor: 'from-amber-600 to-amber-700',
    iconName: 'Building2',
    headOfDept: 'م. يوسف عادل',
    deptTrainer: 'م. يوسف عادل / أ. عبدالله العنزي (إنجليزي)',
    bannerUrl: civilBanner
  },
  {
    id: 'surveying',
    name: 'المساحة',
    nameEn: 'Surveying Technology',
    code: 'SSRV',
    description:
      'تخصص دبلوم المساحة، تطبيقات المساحة الأرضية والإنشائية والعقارية، ونظم الملاحة العالمية بالأقمار الصناعية (GNSS) ونظم المعلومات الجغرافية (GIS).',
    accentColor: 'from-emerald-600 to-emerald-700',
    iconName: 'Compass',
    headOfDept: 'م. محمد عادل',
    deptTrainer: 'م. محمد عادل / أ. عبدالله العنزي (إنجليزي)',
    bannerUrl: surveyBanner
  },
  {
    id: 'software',
    name: 'برمجيات الحاسب',
    nameEn: 'Computer Software & Web',
    code: 'IPRG',
    description:
      'تخصص دبلوم برمجيات الحاسب، الخوارزميات والمنطق، هندسة البرمجيات، برمجة الإنترنت وقواعد البيانات، وبرمجة الأجهزة الذكية.',
    accentColor: 'from-blue-600 to-blue-700',
    iconName: 'Code2',
    headOfDept: 'د. محمد مرسي',
    deptTrainer: 'د. محمد مرسي / أ. عبدالله العنزي (إنجليزي)',
    bannerUrl: softBanner
  },
  {
    id: 'medical',
    name: 'الأجهزة الطبية',
    nameEn: 'Medical Equipment Technology',
    code: 'EBMT',
    description:
      'تخصص دبلوم تقنية الأجهزة الطبية، الدوائر الإلكترونية، المعالجات الدقيقة، أجهزة المعايرة الطبية، وصيانة وإدارة التجهيزات الطبية.',
    accentColor: 'from-rose-600 to-rose-700',
    iconName: 'Activity',
    headOfDept: 'م. أحمد الجندي / م. أحمد المراكبي',
    deptTrainer: 'م. أحمد الجندي / م. أحمد المراكبي / أ. عبدالله العنزي',
    bannerUrl: medBanner
  },
  {
    id: 'bridging',
    name: 'تجسيري',
    nameEn: 'Bridging Program (Complementary Level)',
    code: 'BRDG',
    description:
      'القسم التجسيري (المستوى التكميلي) المرتبط بخطة دبلوم تقنية الأجهزة الطبية لتأهيل المتدربين في المقررات العلمية الأساسية (الرياضيات، الفيزياء، الكيمياء، الأحياء).',
    accentColor: 'from-amber-700 to-stone-700',
    iconName: 'GraduationCap',
    headOfDept: 'م. أحمد المراكبي',
    deptTrainer: 'م. أحمد المراكبي',
    bannerUrl: bridgingBanner
  }
];

const RAW_INITIAL_USERS: User[] = [
  // ================= Admins (3 Accounts - Unique Passwords) =================
  {
    id: 'admin-1',
    name: 'عبدالله القبلان',
    email: 'abdullah.alqublan@aja.edu.sa',
    password: 'Adm#Qublan81',
    role: 'admin',
    nationalId: '1098765431',
    phone: '0501112233',
    nationality: 'سعودي',
    term: ACADEMIC_TERM,
    specialization: 'الإدارة العامة',
    createdAt: '2026-01-10'
  },
  {
    id: 'admin-2',
    name: 'عبدالرؤوف السيد',
    email: 'abdelraouf.elsayed@aja.edu.sa',
    password: 'Adm#Elsayed82',
    role: 'admin',
    nationalId: '1098765432',
    phone: '0502223344',
    term: ACADEMIC_TERM,
    specialization: 'الإدارة الأكاديمية والتقويم',
    createdAt: '2026-01-10'
  },
  {
    id: 'admin-3',
    name: 'محمد مرسي',
    email: 'admin.mohammed.morsy@aja.edu.sa',
    password: 'Adm#Morsy83',
    role: 'admin',
    nationalId: '1098765433',
    phone: '0503334455',
    term: ACADEMIC_TERM,
    specialization: 'إدارة الاختبارات والمناهج',
    createdAt: '2026-01-10'
  },

  // ================= Trainers (7 Accounts - Unified Password Mmb123456#) =================
  {
    id: 'trainer-english',
    name: 'عبدالله العنزي',
    email: 'trn.alanazi@aja-inst.edu.sa',
    password: 'Mmb123456#',
    role: 'trainer',
    departmentId: 'civil',
    canAccessAllDepartments: true,
    specialization: 'اللغة الإنجليزية (صلاحيات مدرب كاملة لجميع الدبلومات)',
    nationalId: '1067890120',
    phone: '0556789012',
    nationality: 'سعودي',
    term: ACADEMIC_TERM,
    createdAt: '2026-02-01'
  },
  {
    id: 'trainer-civil',
    name: 'يوسف عادل',
    email: 'trn.youssef@aja-inst.edu.sa',
    password: 'Mmb123456#',
    role: 'trainer',
    departmentId: 'civil',
    specialization: 'دبلوم الإنشاءات المدنية',
    nationalId: '1023456781',
    phone: '0552345678',
    term: ACADEMIC_TERM,
    createdAt: '2026-02-01'
  },
  {
    id: 'trainer-surveying',
    name: 'محمد عادل',
    email: 'trn.m.adel@aja-inst.edu.sa',
    password: 'Mmb123456#',
    role: 'trainer',
    departmentId: 'surveying',
    specialization: 'دبلوم المساحة',
    nationalId: '1034567892',
    phone: '0553456789',
    term: ACADEMIC_TERM,
    createdAt: '2026-02-01'
  },
  {
    id: 'trainer-software',
    name: 'محمد مرسي',
    email: 'trn.morsy@aja-inst.edu.sa',
    password: 'Mmb123456#',
    role: 'trainer',
    departmentId: 'software',
    specialization: 'دبلوم برمجيات الحاسب + المواد العامة غير التخصصية لجميع الأقسام',
    nationalId: '1045678903',
    phone: '0554567890',
    term: ACADEMIC_TERM,
    createdAt: '2026-02-01'
  },
  {
    id: 'trainer-medical-1',
    name: 'أحمد الجندي',
    email: 'trn.elgendy@aja-inst.edu.sa',
    password: 'Mmb123456#',
    role: 'trainer',
    departmentId: 'medical',
    specialization: 'دبلوم تقنية الأجهزة الطبية',
    nationalId: '1056789014',
    phone: '0555678901',
    term: ACADEMIC_TERM,
    createdAt: '2026-02-01'
  },
  {
    id: 'trainer-medical-2',
    name: 'أحمد المراكبي',
    email: 'trn.marakby@aja-inst.edu.sa',
    password: 'Mmb123456#',
    role: 'trainer',
    departmentId: 'medical',
    specialization: 'دبلوم تقنية الأجهزة الطبية',
    nationalId: '1056789015',
    phone: '0555678902',
    term: ACADEMIC_TERM,
    createdAt: '2026-02-01'
  },
  {
    id: 'trainer-bridging',
    name: 'أحمد المراكبي',
    email: 'trn.bridging@aja-inst.edu.sa',
    password: 'Mmb123456#',
    role: 'trainer',
    departmentId: 'bridging',
    specialization: 'مواد التجسير والمستوى التكميلي',
    nationalId: '1056789099',
    phone: '0555678999',
    term: ACADEMIC_TERM,
    createdAt: '2026-02-01'
  },

  // ================= Trainees #54 - #88 (35 Saudi Trainees - Unique Passwords & Exact Phones Without Leading 0) =================
  // --- دبلوم المساحة (54 - 61) ---
  {
    id: 'trainee-54',
    traineeNumber: 54,
    name: 'عبدالقادر بن مقبول بن هطبول الشراري',
    email: 't54@aja.edu.sa',
    password: 'Aj54@3508',
    role: 'trainee',
    departmentId: 'surveying',
    levelNumber: 1,
    nationalId: '1082263508',
    phone: '557836687',
    nationality: 'سعودي',
    term: ACADEMIC_TERM,
    createdAt: '2026-03-01'
  },
  {
    id: 'trainee-55',
    traineeNumber: 55,
    name: 'محمد بن سلطان بن فلاح الزميلي الشمري',
    email: 't55@aja.edu.sa',
    password: 'Aj55@6327',
    role: 'trainee',
    departmentId: 'surveying',
    levelNumber: 1,
    nationalId: '1144326327',
    phone: '558689733',
    nationality: 'سعودي',
    term: ACADEMIC_TERM,
    createdAt: '2026-03-01'
  },
  {
    id: 'trainee-56',
    traineeNumber: 56,
    name: 'عامر بن بدر بن ناصر البراك الرشيدي',
    email: 't56@aja.edu.sa',
    password: 'Aj56@0263',
    role: 'trainee',
    departmentId: 'surveying',
    levelNumber: 2,
    nationalId: '1143570263',
    phone: '503016372',
    nationality: 'سعودي',
    term: ACADEMIC_TERM,
    createdAt: '2026-03-01'
  },
  {
    id: 'trainee-57',
    traineeNumber: 57,
    name: 'عبدالله بن ثقيل بن راضي الربع الشمري',
    email: 't57@aja.edu.sa',
    password: 'Aj57@3725',
    role: 'trainee',
    departmentId: 'surveying',
    levelNumber: 2,
    nationalId: '1104193725',
    phone: '557045767',
    nationality: 'سعودي',
    term: ACADEMIC_TERM,
    createdAt: '2026-03-01'
  },
  {
    id: 'trainee-58',
    traineeNumber: 58,
    name: 'سلمان عقيل هليل الجرذاني الشمري',
    email: 't58@aja.edu.sa',
    password: 'Aj58@9576',
    role: 'trainee',
    departmentId: 'surveying',
    levelNumber: 4,
    nationalId: '1087259576',
    phone: '544563736',
    extraNumber: '6853812',
    nationality: 'سعودي',
    term: ACADEMIC_TERM,
    createdAt: '2026-03-01'
  },
  {
    id: 'trainee-59',
    traineeNumber: 59,
    name: 'خلف عايد لافي الجنيدي الشمري',
    email: 't59@aja.edu.sa',
    password: 'Aj59@3558',
    role: 'trainee',
    departmentId: 'surveying',
    levelNumber: 4,
    nationalId: '1050233558',
    phone: '508879447',
    extraNumber: '2097246',
    nationality: 'سعودي',
    term: ACADEMIC_TERM,
    createdAt: '2026-03-01'
  },
  {
    id: 'trainee-60',
    traineeNumber: 60,
    name: 'عبدالكريم صالح صياح البحيح الشمري',
    email: 't60@aja.edu.sa',
    password: 'Aj60@3356',
    role: 'trainee',
    departmentId: 'surveying',
    levelNumber: 4,
    nationalId: '1074943356',
    phone: '546766010',
    extraNumber: '6853757',
    nationality: 'سعودي',
    term: ACADEMIC_TERM,
    createdAt: '2026-03-01'
  },
  {
    id: 'trainee-61',
    traineeNumber: 61,
    name: 'عواد بن سالم بن فلاح المسعودي الشمري',
    email: 't61@aja.edu.sa',
    password: 'Aj61@9368',
    role: 'trainee',
    departmentId: 'surveying',
    levelNumber: 8,
    nationalId: '1056579368',
    phone: '560808884',
    extraNumber: '46362288',
    nationality: 'سعودي',
    term: ACADEMIC_TERM,
    createdAt: '2026-03-01'
  },

  // --- دبلوم الإنشاءات المدنية (62 - 72) ---
  {
    id: 'trainee-62',
    traineeNumber: 62,
    name: 'مشاري بن محمد بن مناحي الجعفري العنزي',
    email: 't62@aja.edu.sa',
    password: 'Aj62@9243',
    role: 'trainee',
    departmentId: 'civil',
    levelNumber: 2,
    nationalId: '1007259243',
    phone: '555163308',
    nationality: 'سعودي',
    term: ACADEMIC_TERM,
    createdAt: '2026-03-01'
  },
  {
    id: 'trainee-63',
    traineeNumber: 63,
    name: 'راكان بن سالم بن رجاء الغازي الشمري',
    email: 't63@aja.edu.sa',
    password: 'Aj63@9472',
    role: 'trainee',
    departmentId: 'civil',
    levelNumber: 2,
    nationalId: '1028229472',
    phone: '540442444',
    nationality: 'سعودي',
    term: ACADEMIC_TERM,
    createdAt: '2026-03-01'
  },
  {
    id: 'trainee-64',
    traineeNumber: 64,
    name: 'نادر بن بندر بن سندان الرمالي الشمري',
    email: 't64@aja.edu.sa',
    password: 'Aj64@9064',
    role: 'trainee',
    departmentId: 'civil',
    levelNumber: 2,
    nationalId: '1144179064',
    phone: '542148913',
    nationality: 'سعودي',
    term: ACADEMIC_TERM,
    createdAt: '2026-03-01'
  },
  {
    id: 'trainee-65',
    traineeNumber: 65,
    name: 'عابد بن فواز بن عابد القلادي الرشيدي',
    email: 't65@aja.edu.sa',
    password: 'Aj65@5199',
    role: 'trainee',
    departmentId: 'civil',
    levelNumber: 2,
    nationalId: '1142155199',
    phone: '505268823',
    nationality: 'سعودي',
    term: ACADEMIC_TERM,
    createdAt: '2026-03-01'
  },
  {
    id: 'trainee-66',
    traineeNumber: 66,
    name: 'عويد بن فايز بن عويد التومي الشمري',
    email: 't66@aja.edu.sa',
    password: 'Aj66@1807',
    role: 'trainee',
    departmentId: 'civil',
    levelNumber: 2,
    nationalId: '1143741807',
    phone: '503560975',
    nationality: 'سعودي',
    term: ACADEMIC_TERM,
    createdAt: '2026-03-01'
  },
  {
    id: 'trainee-67',
    traineeNumber: 67,
    name: 'بدر بن عايد بن نازل التومي الشمري',
    email: 't67@aja.edu.sa',
    password: 'Aj67@5922',
    role: 'trainee',
    departmentId: 'civil',
    levelNumber: 2,
    nationalId: '1042365922',
    phone: '504992604',
    nationality: 'سعودي',
    term: ACADEMIC_TERM,
    createdAt: '2026-03-01'
  },
  {
    id: 'trainee-68',
    traineeNumber: 68,
    name: 'هادي عياش ذياب اليحيا الشمري',
    email: 't68@aja.edu.sa',
    password: 'Aj68@3724',
    role: 'trainee',
    departmentId: 'civil',
    levelNumber: 4,
    nationalId: '1123333724',
    phone: '567694009',
    extraNumber: '6853580',
    nationality: 'سعودي',
    term: ACADEMIC_TERM,
    createdAt: '2026-03-01'
  },
  {
    id: 'trainee-69',
    traineeNumber: 69,
    name: 'محسن بن محمد عبيد الرشيدي',
    email: 't69@aja.edu.sa',
    password: 'Aj69@3981',
    role: 'trainee',
    departmentId: 'civil',
    levelNumber: 5,
    nationalId: '1096423981',
    phone: '502016012',
    extraNumber: '3538039',
    nationality: 'سعودي',
    term: ACADEMIC_TERM,
    createdAt: '2026-03-01'
  },
  {
    id: 'trainee-70',
    traineeNumber: 70,
    name: 'عبدالله بن شطى بن فرحان الشمري',
    email: 't70@aja.edu.sa',
    password: 'Aj70@5381',
    role: 'trainee',
    departmentId: 'civil',
    levelNumber: 6,
    nationalId: '1073085381',
    phone: '531583000',
    extraNumber: '1861106',
    nationality: 'سعودي',
    term: ACADEMIC_TERM,
    createdAt: '2026-03-01'
  },
  {
    id: 'trainee-71',
    traineeNumber: 71,
    name: 'نايف بن محمد بن فايد الشملاني العنزي',
    email: 't71@aja.edu.sa',
    password: 'Aj71@9057',
    role: 'trainee',
    departmentId: 'civil',
    levelNumber: 6,
    nationalId: '1068269057',
    phone: '544400903',
    extraNumber: '3239435',
    nationality: 'سعودي',
    term: ACADEMIC_TERM,
    createdAt: '2026-03-01'
  },
  {
    id: 'trainee-72',
    traineeNumber: 72,
    name: 'مشعل بن سمير بن نخيلان العلي الشمري',
    email: 't72@aja.edu.sa',
    password: 'Aj72@9327',
    role: 'trainee',
    departmentId: 'civil',
    levelNumber: 6,
    nationalId: '1121339327',
    phone: '534040304',
    extraNumber: '2561184',
    nationality: 'سعودي',
    term: ACADEMIC_TERM,
    createdAt: '2026-03-01'
  },

  // --- دبلوم برمجيات الحاسب (73) ---
  {
    id: 'trainee-73',
    traineeNumber: 73,
    name: 'سعود بن فالح بن جارالله الأسلمي',
    email: 't73@aja.edu.sa',
    password: 'Aj73@9512',
    role: 'trainee',
    departmentId: 'software',
    levelNumber: 7,
    nationalId: '1103069512',
    phone: '564765244',
    extraNumber: '3239457',
    nationality: 'سعودي',
    term: ACADEMIC_TERM,
    createdAt: '2026-03-01'
  },

  // --- دبلوم تقنية الأجهزة الطبية (74 - 88) ---
  {
    id: 'trainee-74',
    traineeNumber: 74,
    name: 'وليد بن خالد بن خلف الغيثي الشمري',
    email: 't74@aja.edu.sa',
    password: 'Aj74@3547',
    role: 'trainee',
    departmentId: 'medical',
    levelNumber: 1,
    nationalId: '1111243547',
    phone: '573779279',
    nationality: 'سعودي',
    term: ACADEMIC_TERM,
    createdAt: '2026-03-01'
  },
  {
    id: 'trainee-75',
    traineeNumber: 75,
    name: 'عمار بن خالد بن خلف الغيثي الشمري',
    email: 't75@aja.edu.sa',
    password: 'Aj75@5879',
    role: 'trainee',
    departmentId: 'medical',
    levelNumber: 2,
    nationalId: '1119375879',
    phone: '583771032',
    nationality: 'سعودي',
    term: ACADEMIC_TERM,
    createdAt: '2026-03-01'
  },
  {
    id: 'trainee-76',
    traineeNumber: 76,
    name: 'مهند بن نواف بن مناطح التمام العنزي',
    email: 't76@aja.edu.sa',
    password: 'Aj76@3158',
    role: 'trainee',
    departmentId: 'medical',
    levelNumber: 2,
    nationalId: '1140603158',
    phone: '502048797',
    extraNumber: '3244209',
    nationality: 'سعودي',
    term: ACADEMIC_TERM,
    createdAt: '2026-03-01'
  },
  {
    id: 'trainee-77',
    traineeNumber: 77,
    name: 'عبداللطيف بن أحمد عايد الخمساني الشمري',
    email: 't77@aja.edu.sa',
    password: 'Aj77@7373',
    role: 'trainee',
    departmentId: 'medical',
    levelNumber: 2,
    nationalId: '1142437373',
    phone: '504269353',
    nationality: 'سعودي',
    term: ACADEMIC_TERM,
    createdAt: '2026-03-01'
  },
  {
    id: 'trainee-78',
    traineeNumber: 78,
    name: 'فهد محمد مطر الرويثي العمري',
    email: 't78@aja.edu.sa',
    password: 'Aj78@2184',
    role: 'trainee',
    departmentId: 'medical',
    levelNumber: 4,
    nationalId: '1101672184',
    phone: '582353427',
    extraNumber: '2738219',
    nationality: 'سعودي',
    term: ACADEMIC_TERM,
    createdAt: '2026-03-01'
  },
  {
    id: 'trainee-79',
    traineeNumber: 79,
    name: 'سلطان بن ماجد بن مطر السعدي',
    email: 't79@aja.edu.sa',
    password: 'Aj79@8664',
    role: 'trainee',
    departmentId: 'medical',
    levelNumber: 4,
    nationalId: '1142238664',
    phone: '555948549',
    nationality: 'سعودي',
    term: ACADEMIC_TERM,
    createdAt: '2026-03-01'
  },
  {
    id: 'trainee-80',
    traineeNumber: 80,
    name: 'مالك بن فهد بن هديبان الكريباني العازمي',
    email: 't80@aja.edu.sa',
    password: 'Aj80@9234',
    role: 'trainee',
    departmentId: 'medical',
    levelNumber: 5,
    nationalId: '1141239234',
    phone: '508627454',
    extraNumber: '3274236',
    nationality: 'سعودي',
    term: ACADEMIC_TERM,
    createdAt: '2026-03-01'
  },
  {
    id: 'trainee-81',
    traineeNumber: 81,
    name: 'فواز بن ماجد بن رشيد الفوزان',
    email: 't81@aja.edu.sa',
    password: 'Aj81@6958',
    role: 'trainee',
    departmentId: 'medical',
    levelNumber: 7,
    nationalId: '1140576958',
    phone: '535558834',
    extraNumber: '3244207',
    nationality: 'سعودي',
    term: ACADEMIC_TERM,
    createdAt: '2026-03-01'
  },
  {
    id: 'trainee-82',
    traineeNumber: 82,
    name: 'عبدالرحمن محمد سندان الشمري',
    email: 't82@aja.edu.sa',
    password: 'Aj82@6937',
    role: 'trainee',
    departmentId: 'medical',
    levelNumber: 7,
    nationalId: '1091786937',
    phone: '599196707',
    extraNumber: '19303',
    nationality: 'سعودي',
    term: ACADEMIC_TERM,
    createdAt: '2026-03-01'
  },
  {
    id: 'trainee-83',
    traineeNumber: 83,
    name: 'عبدالله نواف خلف فلاح',
    email: 't83@aja.edu.sa',
    password: 'Aj83@0974',
    role: 'trainee',
    departmentId: 'medical',
    levelNumber: 7,
    nationalId: '2497990974',
    phone: '507049218',
    extraNumber: '3267890',
    nationality: 'سعودي',
    term: ACADEMIC_TERM,
    createdAt: '2026-03-01'
  },
  {
    id: 'trainee-84',
    traineeNumber: 84,
    name: 'مالك بن مبارك بن سندان الرمالي الشمري',
    email: 't84@aja.edu.sa',
    password: 'Aj84@9770',
    role: 'trainee',
    departmentId: 'medical',
    levelNumber: 7,
    nationalId: '1141319770',
    phone: '582834262',
    extraNumber: '3274222',
    nationality: 'سعودي',
    term: ACADEMIC_TERM,
    createdAt: '2026-03-01'
  },
  {
    id: 'trainee-85',
    traineeNumber: 85,
    name: 'عمر بن صلاح بن ثعيل الزبني',
    email: 't85@aja.edu.sa',
    password: 'Aj85@6950',
    role: 'trainee',
    departmentId: 'medical',
    levelNumber: 7,
    nationalId: '1093456950',
    phone: '532095823',
    extraNumber: '500244',
    nationality: 'سعودي',
    term: ACADEMIC_TERM,
    createdAt: '2026-03-01'
  },
  {
    id: 'trainee-86',
    traineeNumber: 86,
    name: 'عبدالله بن أحمد بن فهد الأزيمع',
    email: 't86@aja.edu.sa',
    password: 'Aj86@7787',
    role: 'trainee',
    departmentId: 'medical',
    levelNumber: 7,
    nationalId: '1137817787',
    phone: '553223769',
    extraNumber: '3289251',
    nationality: 'سعودي',
    term: ACADEMIC_TERM,
    createdAt: '2026-03-01'
  },
  {
    id: 'trainee-87',
    traineeNumber: 87,
    name: 'ماجد بن محمد بن عبدالله الضمادي',
    email: 't87@aja.edu.sa',
    password: 'Aj87@5825',
    role: 'trainee',
    departmentId: 'medical',
    levelNumber: 7,
    nationalId: '1121535825',
    phone: '507184637',
    extraNumber: '1758597',
    nationality: 'سعودي',
    term: ACADEMIC_TERM,
    createdAt: '2026-03-01'
  },
  {
    id: 'trainee-88',
    traineeNumber: 88,
    name: 'راكان بن براهيم بن سالم اللحيدان',
    email: 't88@aja.edu.sa',
    password: 'Aj88@7779',
    role: 'trainee',
    departmentId: 'medical',
    levelNumber: 7,
    nationalId: '1139147779',
    phone: '539190936',
    extraNumber: '3327753',
    nationality: 'سعودي',
    term: ACADEMIC_TERM,
    createdAt: '2026-03-01'
  }
];

export const INITIAL_USERS: User[] = RAW_INITIAL_USERS.map(u => ({
  ...u,
  avatar: u.avatar || getDefaultSaudiAvatar(u.traineeNumber ?? u.id)
}));

function makeCourse(
  code: string,
  nameAr: string,
  nameEn: string,
  departmentId: DepartmentId,
  level: number,
  creditHours = 3,
  contactHours = 4,
  description?: string
): Course {
  return {
    code,
    nameAr,
    nameEn,
    departmentId,
    level,
    creditHours,
    contactHours,
    term: ACADEMIC_TERM,
    description:
      description || `مقرر تدريبي معتمد ضمن خطة ${ACADEMIC_TERM}.`
  };
}

export const RAW_INITIAL_COURSES: Course[] = [
  // ================= 1. دبلوم المساحة (SSRV) =================
  // المستوى 1 + مشترك (1 و 2)
  makeCourse('SSRV-101', 'الرياضيات', 'Mathematics', 'surveying', 1, 3, 4),
  makeCourse('SSRV-102', 'التوجيه المهني والتميز', 'Career Guidance & Excellence', 'surveying', 1, 2, 2),
  makeCourse('SSRV-103', 'الرسم المساحي', 'Surveying Drawing', 'surveying', 1, 3, 4),
  makeCourse('SSRV-104', 'الفيزياء', 'Physics', 'surveying', 1, 3, 4),
  makeCourse('SSRV-105-L1', 'المساحة الأرضية 1', 'Plane Surveying 1', 'surveying', 1, 3, 5, `مقرر مشترك للمستويين الأول والثاني معاً — ${ACADEMIC_TERM}.`),
  makeCourse('SSRV-106-L1', 'لغة إنجليزية 1', 'English Language 1', 'surveying', 1, 3, 4, `مقرر مشترك للمستويين الأول والثاني معاً — ${ACADEMIC_TERM}.`),
  makeCourse('SSRV-107-L1', 'الحساب المساحي 1', 'Surveying Computations 1', 'surveying', 1, 3, 4, `مقرر مشترك للمستويين الأول والثاني معاً — ${ACADEMIC_TERM}.`),

  // المستوى 2 (المشتركة بين الأول والثاني)
  makeCourse('SSRV-201-L2', 'المساحة الأرضية 1', 'Plane Surveying 1', 'surveying', 2, 3, 5, `مقرر مشترك للمستويين الأول والثاني معاً — ${ACADEMIC_TERM}.`),
  makeCourse('SSRV-202-L2', 'لغة إنجليزية 1', 'English Language 1', 'surveying', 2, 3, 4, `مقرر مشترك للمستويين الأول والثاني معاً — ${ACADEMIC_TERM}.`),
  makeCourse('SSRV-203-L2', 'الحساب المساحي 1', 'Surveying Computations 1', 'surveying', 2, 3, 4, `مقرر مشترك للمستويين الأول والثاني معاً — ${ACADEMIC_TERM}.`),

  // المستوى 3
  makeCourse('SSRV-301', 'الحساب المساحي 2', 'Surveying Computations 2', 'surveying', 3, 3, 4),
  makeCourse('SSRV-302', 'مقدمة تطبيقات الحاسب', 'Intro to Computer Applications', 'surveying', 3, 2, 3),
  makeCourse('SSRV-303', 'الأمن والسلامة', 'Safety & Security', 'surveying', 3, 2, 2),
  makeCourse('SSRV-304', 'الرسم المساحي بالحاسب 1', 'CAD Surveying Drawing 1', 'surveying', 3, 3, 4),

  // المستوى 4
  makeCourse('SSRV-401', 'لغة إنجليزية 2', 'English Language 2', 'surveying', 4, 3, 4),
  makeCourse('SSRV-402', 'نظم الملاحة العالمية بالأقمار الصناعية', 'Global Navigation Satellite Systems (GNSS)', 'surveying', 4, 3, 4),
  makeCourse('SSRV-403', 'المساحة الأرضية 2', 'Plane Surveying 2', 'surveying', 4, 3, 5),

  // المستوى 5
  makeCourse('SSRV-501', 'لغة إنجليزية 3', 'English Language 3', 'surveying', 5, 3, 4),
  makeCourse('SSRV-502', 'نظم المعلومات الجغرافية', 'Geographic Information Systems (GIS)', 'surveying', 5, 3, 4),
  makeCourse('SSRV-503', 'معايرة الأجهزة المساحية', 'Calibration of Surveying Instruments', 'surveying', 5, 3, 4),
  makeCourse('SSRV-504', 'الرسم المساحي بالحاسب 2', 'CAD Surveying Drawing 2', 'surveying', 5, 3, 4),

  // المستوى 6
  makeCourse('SSRV-601', 'المساحة الأرضية 3', 'Plane Surveying 3', 'surveying', 6, 3, 5),
  makeCourse('SSRV-602', 'المساحة التصويرية', 'Photogrammetry', 'surveying', 6, 3, 4),
  makeCourse('SSRV-603', 'الدراسات الإسلامية', 'Islamic Studies', 'surveying', 6, 2, 2),
  makeCourse('SSRV-604', 'الكتابة الفنية', 'Technical Writing', 'surveying', 6, 2, 2),

  // المستوى 7
  makeCourse('SSRV-701', 'المساحة الأرضية 4', 'Plane Surveying 4', 'surveying', 7, 3, 5),
  makeCourse('SSRV-702', 'المساحة الإنشائية', 'Construction Surveying', 'surveying', 7, 3, 4),
  makeCourse('SSRV-703', 'المساحة العقارية', 'Cadastral Surveying', 'surveying', 7, 3, 4),
  makeCourse('SSRV-704', 'مهارات التعلم', 'Learning Skills', 'surveying', 7, 2, 2),

  // المستوى 8
  makeCourse('SSRV-801', 'السلوك الوظيفي ومهارات الاتصال', 'Work Ethics & Communication Skills', 'surveying', 8, 2, 2),
  makeCourse('SSRV-802', 'الإدارة للمساحين', 'Management for Surveyors', 'surveying', 8, 3, 3),
  makeCourse('SSRV-803', 'الجودة في البيانات والأعمال المساحية', 'Quality in Surveying Data & Works', 'surveying', 8, 3, 4),
  makeCourse('SSRV-804', 'المشروع', 'Graduation Project', 'surveying', 8, 4, 6),

  // ================= 2. دبلوم الإنشاءات المدنية (CCIV) =================
  // المستوى 1 (مشترك 1 و 2)
  makeCourse('CCIV-101-L1', 'مقدمة تطبيقات الحاسب', 'Intro to Computer Applications', 'civil', 1, 2, 3, `مقرر مشترك للمستويين الأول والثاني معاً — ${ACADEMIC_TERM}.`),
  makeCourse('CCIV-102-L1', 'لغة إنجليزية 1', 'English Language 1', 'civil', 1, 3, 4, `مقرر مشترك للمستويين الأول والثاني معاً — ${ACADEMIC_TERM}.`),
  makeCourse('CCIV-103-L1', 'ورش شدات وحديد تسليح', 'Formwork & Rebar Workshops', 'civil', 1, 3, 6, `مقرر مشترك للمستويين الأول والثاني معاً — ${ACADEMIC_TERM}.`),
  makeCourse('CCIV-104-L1', 'الدراسات الإسلامية', 'Islamic Studies', 'civil', 1, 2, 2, `مقرر مشترك للمستويين الأول والثاني معاً — ${ACADEMIC_TERM}.`),

  // المستوى 2 (مشترك 1 و 2 + مقررات المستوى 2)
  makeCourse('CCIV-201-L2', 'مقدمة تطبيقات الحاسب', 'Intro to Computer Applications', 'civil', 2, 2, 3, `مقرر مشترك للمستويين الأول والثاني معاً — ${ACADEMIC_TERM}.`),
  makeCourse('CCIV-202-L2', 'لغة إنجليزية 1', 'English Language 1', 'civil', 2, 3, 4, `مقرر مشترك للمستويين الأول والثاني معاً — ${ACADEMIC_TERM}.`),
  makeCourse('CCIV-203-L2', 'ورش شدات وحديد تسليح', 'Formwork & Rebar Workshops', 'civil', 2, 3, 6, `مقرر مشترك للمستويين الأول والثاني معاً — ${ACADEMIC_TERM}.`),
  makeCourse('CCIV-204-L2', 'الدراسات الإسلامية', 'Islamic Studies', 'civil', 2, 2, 2, `مقرر مشترك للمستويين الأول والثاني معاً — ${ACADEMIC_TERM}.`),
  makeCourse('CCIV-205', 'السلامة المهنية', 'Occupational Safety', 'civil', 2, 2, 2),
  makeCourse('CCIV-206', 'الرياضيات', 'Mathematics', 'civil', 2, 3, 4),
  makeCourse('CCIV-207', 'الفيزياء', 'Physics', 'civil', 2, 3, 4),
  makeCourse('CCIV-208', 'التوجيه المهني والتميز', 'Career Guidance & Excellence', 'civil', 2, 2, 2),

  // المستوى 3
  makeCourse('CCIV-301', 'لغة إنجليزية 2', 'English Language 2', 'civil', 3, 3, 4),
  makeCourse('CCIV-302', 'ستاتيكا', 'Statics', 'civil', 3, 3, 4),
  makeCourse('CCIV-303', 'مقدمة في تقنيات البناء', 'Intro to Construction Technologies', 'civil', 3, 3, 4),
  makeCourse('CCIV-304', 'كتابة فنية', 'Technical Writing', 'civil', 3, 2, 2),

  // المستوى 4
  makeCourse(
    'CCIV-401',
    'خواص واختبارات المواد',
    'Properties & Testing of Materials',
    'civil',
    4,
    3,
    4,
    `مقرر ضمن خطة المستوى الرابع لدبلوم الإنشاءات المدنية (مع ملاحظة أن مستوى المقرر ورد في النص المصدري كـ«الأول») — ${ACADEMIC_TERM}.`
  ),
  makeCourse('CCIV-402', 'رسم إنشائي بالحاسب', 'CAD Structural Drawing', 'civil', 4, 3, 4),
  makeCourse('CCIV-403', 'الرسم الإنشائي', 'Structural Drawing', 'civil', 4, 3, 4),

  // المستوى 5 + مشترك (5 و 6)
  makeCourse('CCIV-501', 'كميات ومواصفات', 'Quantities & Specifications', 'civil', 5, 3, 4),
  makeCourse('CCIV-502', 'تقنيات وأعمال الخرسانة', 'Concrete Technology & Works', 'civil', 5, 3, 4),
  makeCourse('CCIV-503', 'إنشاءات خرسانية', 'Reinforced Concrete Structures', 'civil', 5, 3, 4),
  makeCourse('CCIV-504-L5', 'لغة إنجليزية 3', 'English Language 3', 'civil', 5, 3, 4, `مقرر مشترك للمستويين الخامس والسادس معاً — ${ACADEMIC_TERM}.`),
  makeCourse('CCIV-505-L5', 'مساحة', 'Surveying', 'civil', 5, 3, 4, `مقرر مشترك للمستويين الخامس والسادس معاً — ${ACADEMIC_TERM}.`),
  makeCourse('CCIV-506-L5', 'خواص واختبارات التربة', 'Soil Mechanics & Testing', 'civil', 5, 3, 4, `مقرر مشترك للمستويين الخامس والسادس معاً — ${ACADEMIC_TERM}.`),

  // المستوى 6 (المشتركة بين الخامس والسادس)
  makeCourse('CCIV-601-L6', 'لغة إنجليزية 3', 'English Language 3', 'civil', 6, 3, 4, `مقرر مشترك للمستويين الخامس والسادس معاً — ${ACADEMIC_TERM}.`),
  makeCourse('CCIV-602-L6', 'مساحة', 'Surveying', 'civil', 6, 3, 4, `مقرر مشترك للمستويين الخامس والسادس معاً — ${ACADEMIC_TERM}.`),
  makeCourse('CCIV-603-L6', 'خواص واختبارات التربة', 'Soil Mechanics & Testing', 'civil', 6, 3, 4, `مقرر مشترك للمستويين الخامس والسادس معاً — ${ACADEMIC_TERM}.`),

  // المستوى 7
  makeCourse('CCIV-701', 'السلوك الوظيفي ومهارات الاتصال', 'Work Ethics & Communication Skills', 'civil', 7, 2, 2),
  makeCourse('CCIV-702', 'مهارات التعلم', 'Learning Skills', 'civil', 7, 2, 2),
  makeCourse('CCIV-703', 'إدارة التشييد', 'Construction Management', 'civil', 7, 3, 4),
  makeCourse('CCIV-704', 'شبكات المياه والصرف الصحي', 'Water Supply & Sewerage Networks', 'civil', 7, 3, 4),

  // المستوى 8
  makeCourse('CCIV-801', 'تقنيات الطرق', 'Highway & Road Engineering', 'civil', 8, 3, 4),
  makeCourse('CCIV-802', 'إنشاءات معدنية', 'Steel Structures', 'civil', 8, 3, 4),
  makeCourse('CCIV-803', 'المشروع', 'Graduation Project', 'civil', 8, 4, 6),

  // ================= 3. دبلوم برمجيات الحاسب (IPRG) =================
  // المستوى 1
  makeCourse('IPRG-101', 'الدراسات الإسلامية', 'Islamic Studies', 'software', 1, 2, 2),
  makeCourse('IPRG-102', 'الرياضيات', 'Mathematics', 'software', 1, 3, 4),
  makeCourse('IPRG-103', 'تجميع الحاسب وتشغيله', 'Computer Assembly & Operation', 'software', 1, 3, 4),

  // المستوى 2
  makeCourse('IPRG-201', 'التوجيه المهني والتميز', 'Career Guidance & Excellence', 'software', 2, 2, 2),
  makeCourse('IPRG-202', 'الفيزياء', 'Physics', 'software', 2, 3, 4),
  makeCourse('IPRG-203', 'لغة إنجليزية 1', 'English Language 1', 'software', 2, 3, 4),
  makeCourse('IPRG-204', 'الخوارزميات والمنطق', 'Algorithms & Logic', 'software', 2, 3, 4),

  // المستوى 3
  makeCourse('IPRG-301', 'لغة إنجليزية 2', 'English Language 2', 'software', 3, 3, 4),
  makeCourse('IPRG-302', 'مقدمة تطبيقات الحاسب', 'Intro to Computer Applications', 'software', 3, 2, 3),
  makeCourse('IPRG-303', 'أساسيات برمجة الحاسب', 'Computer Programming Fundamentals', 'software', 3, 3, 5),

  // المستوى 4
  makeCourse('IPRG-401', 'كتابة فنية', 'Technical Writing', 'software', 4, 2, 2),
  makeCourse('IPRG-402', 'مبادئ برمجة صفحات الإنترنت', 'Web Page Programming Principles', 'software', 4, 3, 4),
  makeCourse('IPRG-403', 'مبادئ قواعد البيانات', 'Database Principles', 'software', 4, 3, 4),

  // المستوى 5
  makeCourse('IPRG-501', 'لغة إنجليزية 3', 'English Language 3', 'software', 5, 3, 4),
  makeCourse('IPRG-502', 'تطبيقات الحاسب المتقدمة', 'Advanced Computer Applications', 'software', 5, 3, 4),
  makeCourse('IPRG-503', 'برمجة الحاسب', 'Computer Programming', 'software', 5, 3, 5),

  // المستوى 6
  makeCourse('IPRG-601', 'برمجة الإنترنت', 'Internet Programming', 'software', 6, 3, 4),
  makeCourse('IPRG-602', 'برمجة قواعد البيانات', 'Database Programming', 'software', 6, 3, 4),
  makeCourse('IPRG-603', 'هندسة البرمجيات', 'Software Engineering', 'software', 6, 3, 4),

  // المستوى 7
  makeCourse('IPRG-701', 'مهارات التعلم', 'Learning Skills', 'software', 7, 2, 2),
  makeCourse('IPRG-702', 'السلوك الوظيفي ومهارات الاتصال', 'Work Ethics & Communication Skills', 'software', 7, 2, 2),
  makeCourse('IPRG-703', 'لغة إنجليزية 4', 'English Language 4', 'software', 7, 3, 4),
  makeCourse('IPRG-704', 'تقنيات الإنترنت المتقدمة', 'Advanced Internet Technologies', 'software', 7, 3, 4),

  // المستوى 8
  makeCourse('IPRG-801', 'التأهيل للشهادة الاحترافية', 'Professional Certification Prep', 'software', 8, 3, 3),
  makeCourse('IPRG-802', 'برمجة الأجهزة الذكية', 'Mobile & Smart Devices Programming', 'software', 8, 3, 4),
  makeCourse('IPRG-803', 'المشروع', 'Graduation Project', 'software', 8, 4, 6),

  // ================= 4. دبلوم تقنية الأجهزة الطبية (EBMT) =================
  // المستوى 1 + مشترك (1 و 2)
  makeCourse('EBMT-101', 'الدراسات الإسلامية', 'Islamic Studies', 'medical', 1, 2, 2),
  makeCourse('EBMT-102', 'هندسة كهربائية 1', 'Electrical Engineering 1', 'medical', 1, 3, 4),
  makeCourse('EBMT-103', 'الرياضيات', 'Mathematics', 'medical', 1, 3, 4),
  makeCourse('EBMT-104', 'لغة إنجليزية 1', 'English Language 1', 'medical', 1, 3, 4),
  makeCourse('EBMT-105-L1', 'الفيزياء', 'Physics', 'medical', 1, 3, 4, `مقرر مشترك للمستويين الأول والثاني معاً — ${ACADEMIC_TERM}.`),
  makeCourse('EBMT-106-L1', 'ورشة تأهيلية', 'Preparatory Workshop', 'medical', 1, 2, 4, `مقرر مشترك للمستويين الأول والثاني معاً — ${ACADEMIC_TERM}.`),
  makeCourse('EBMT-107-L1', 'التوجيه المهني والتميز', 'Career Guidance & Excellence', 'medical', 1, 2, 2, `مقرر مشترك للمستويين الأول والثاني معاً — ${ACADEMIC_TERM}.`),
  makeCourse('EBMT-108-L1', 'مقدمة تطبيقات الحاسب', 'Intro to Computer Applications', 'medical', 1, 2, 3, `مقرر مشترك للمستويين الأول والثاني معاً — ${ACADEMIC_TERM}.`),

  // المستوى 2 (المشتركة بين الأول والثاني)
  makeCourse('EBMT-201-L2', 'الفيزياء', 'Physics', 'medical', 2, 3, 4, `مقرر مشترك للمستويين الأول والثاني معاً — ${ACADEMIC_TERM}.`),
  makeCourse('EBMT-202-L2', 'ورشة تأهيلية', 'Preparatory Workshop', 'medical', 2, 2, 4, `مقرر مشترك للمستويين الأول والثاني معاً — ${ACADEMIC_TERM}.`),
  makeCourse('EBMT-203-L2', 'التوجيه المهني والتميز', 'Career Guidance & Excellence', 'medical', 2, 2, 2, `مقرر مشترك للمستويين الأول والثاني معاً — ${ACADEMIC_TERM}.`),
  makeCourse('EBMT-204-L2', 'مقدمة تطبيقات الحاسب', 'Intro to Computer Applications', 'medical', 2, 2, 3, `مقرر مشترك للمستويين الأول والثاني معاً — ${ACADEMIC_TERM}.`),

  // المستوى 3
  makeCourse('EBMT-301', 'لغة إنجليزية 2', 'English Language 2', 'medical', 3, 3, 4),
  makeCourse('EBMT-302', 'حساسات ومبدلات', 'Sensors & Transducers', 'medical', 3, 3, 4),
  makeCourse('EBMT-303', 'المصطلحات الطبية', 'Medical Terminology', 'medical', 3, 2, 2),
  makeCourse('EBMT-304', 'عناصر إلكترونية', 'Electronic Components', 'medical', 3, 3, 4),

  // المستوى 4
  makeCourse('EBMT-401', 'ورشة إلكترونيات أساسية', 'Basic Electronics Workshop', 'medical', 4, 2, 4),
  makeCourse('EBMT-402', 'دوائر رقمية', 'Digital Circuits', 'medical', 4, 3, 4),
  makeCourse('EBMT-403', 'هندسة كهربائية 2', 'Electrical Engineering 2', 'medical', 4, 3, 4),

  // المستوى 5
  makeCourse('EBMT-501', 'لغة إنجليزية 3', 'English Language 3', 'medical', 5, 3, 4),
  makeCourse('EBMT-502', 'كتابة فنية', 'Technical Writing', 'medical', 5, 2, 2),
  makeCourse('EBMT-503', 'القياسات الطبية', 'Biomedical Measurements', 'medical', 5, 3, 4),
  makeCourse('EBMT-504', 'ورشة الصيانة الطبية 1', 'Medical Maintenance Workshop 1', 'medical', 5, 3, 5),

  // المستوى 6
  makeCourse('EBMT-601', 'علم الأحياء', 'Biology', 'medical', 6, 3, 3),
  makeCourse('EBMT-602', 'معالجات ومتحكمات دقيقة', 'Microprocessors & Microcontrollers', 'medical', 6, 3, 4),
  makeCourse('EBMT-603', 'أجهزة طبية 1', 'Medical Equipment 1', 'medical', 6, 3, 4),
  makeCourse('EBMT-604', 'دوائر إلكترونية', 'Electronic Circuits', 'medical', 6, 3, 4),

  // المستوى 7
  makeCourse('EBMT-701', 'السلوك الوظيفي ومهارات الاتصال', 'Work Ethics & Communication Skills', 'medical', 7, 2, 2),
  makeCourse('EBMT-702', 'آلات كهربائية', 'Electrical Machines', 'medical', 7, 3, 4),
  makeCourse('EBMT-703', 'أجهزة طبية 2', 'Medical Equipment 2', 'medical', 7, 3, 4),
  makeCourse('EBMT-704', 'تطبيقات الحاسب بالطب', 'Computer Applications in Medicine', 'medical', 7, 3, 4),

  // المستوى 8
  makeCourse('EBMT-801', 'ورشة الصيانة الطبية 2', 'Medical Maintenance Workshop 2', 'medical', 8, 3, 5),
  makeCourse('EBMT-802', 'السلامة وإدارة الصيانة الطبية', 'Safety & Medical Maintenance Management', 'medical', 8, 3, 4),
  makeCourse('EBMT-803', 'أجهزة المعايرة الطبية', 'Medical Calibration Equipment', 'medical', 8, 3, 4),
  makeCourse('EBMT-804', 'مهارات التعلم', 'Learning Skills', 'medical', 8, 2, 2),
  makeCourse('EBMT-805', 'إلكترونيات طبية', 'Medical Electronics', 'medical', 8, 3, 4),

  // ================= 5. مقررات التجسير - المستوى التكميلي (9) =================
  makeCourse(
    'BRDG-901',
    'الرياضيات تجسيري 1',
    'Bridging Mathematics 1',
    'bridging',
    9,
    3,
    4,
    `مقرر تجسيري تكميلي مرتبط بخطة دبلوم تقنية الأجهزة الطبية — ${ACADEMIC_TERM}.`
  ),
  makeCourse(
    'BRDG-902',
    'الفيزياء تجسيري 2',
    'Bridging Physics 2',
    'bridging',
    9,
    3,
    4,
    `مقرر تجسيري تكميلي مرتبط بخطة دبلوم تقنية الأجهزة الطبية — ${ACADEMIC_TERM}.`
  ),
  makeCourse(
    'BRDG-903',
    'الكيمياء تجسيري 3',
    'Bridging Chemistry 3',
    'bridging',
    9,
    3,
    4,
    `مقرر تجسيري تكميلي مرتبط بخطة دبلوم تقنية الأجهزة الطبية — ${ACADEMIC_TERM}.`
  ),
  makeCourse(
    'BRDG-904',
    'الأحياء تجسيري 4',
    'Bridging Biology 4',
    'bridging',
    9,
    3,
    4,
    `مقرر تجسيري تكميلي مرتبط بخطة دبلوم تقنية الأجهزة الطبية — ${ACADEMIC_TERM}.`
  )
];

export const INITIAL_COURSES: Course[] = RAW_INITIAL_COURSES.map(applyPdfScheduleDefaults);

// جميع الاختبارات السابقة محذوفة بناءً على المتطلب التنظيمي
export const INITIAL_EXAMS: Exam[] = [];

export const INITIAL_SUBMISSIONS: ExamSubmission[] = [];
