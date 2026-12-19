import {
  GraduateAlignmentIndicator,
  GraduateTrackKey,
  GraduateTrackRecord,
  StakeholderFeedbackRecord,
  TrainerPortfolioRecord
} from '../types';
import { ACADEMIC_TERM } from './initialData';

export const DRIVE_PACK_FOLDER_URL =
  'https://drive.google.com/drive/folders/1FAb_Bo7TALjMpdtl5-eo-xk6U9Y7hmLf?usp=sharing';

export const TRAINER_PORTFOLIO_SUBFOLDER_URL =
  'https://drive.google.com/drive/folders/1ohuAHXwNuj0Q11suiGL4xnWVZVmoGCon?usp=sharing';

export const TRAINEE_GUIDE_DRIVE_URL =
  'https://drive.google.com/file/d/1w4jTi_gAmAB2qFGNDMNIvuYDvONh25tF/view?usp=sharing';

export interface DrivePackDownloadItem {
  id: string;
  title: string;
  category: 'ملف مدرب كامل' | 'ملاحظات المتدربين' | 'مسارات الخريجين' | 'دليل المتدرب';
  description: string;
  localUrl: string;
  driveUrl: string;
  fileType: 'DOCX' | 'PDF';
}

export const DRIVE_PACK_FILES: DrivePackDownloadItem[] = [
  {
    id: 'dp-trainer-card',
    title: 'بطاقة مدرب - هندسة كهربية 2.docx',
    category: 'ملف مدرب كامل',
    description: 'بطاقة المدرب وتوصيف المقرر التدريبي وتوزيع الوحدات والدرجات (40 / 15 / 45)',
    localUrl: '/assets/evaluation/drive-pack/trainer_card.docx',
    driveUrl: 'https://drive.google.com/file/d/1aDgOVQQ0_cx8vCHm9tIaEWEQt6GgUw-K/view',
    fileType: 'DOCX'
  },
  {
    id: 'dp-lecture-prep',
    title: 'تحضير هندسة كهربية 2.docx',
    category: 'ملف مدرب كامل',
    description: 'نموذج تحضير مواضيع المحاضرات الأسبوعية وسجل الحضور والتقييم (8 أسابيع)',
    localUrl: '/assets/evaluation/drive-pack/lecture_prep.docx',
    driveUrl: 'https://drive.google.com/file/d/1VoYVrRyBKDYfbOdTaD_raW6jYVzJUief/view',
    fileType: 'DOCX'
  },
  {
    id: 'dp-training-strategies',
    title: 'نموذج تحديد استراتيجيات التدريب - هندسة كهربائية 1.docx',
    category: 'ملف مدرب كامل',
    description: 'مصفوفة ربط الأهداف التدريبية الـ 14 بالاستراتيجيات التدريبية الستة',
    localUrl: '/assets/evaluation/drive-pack/training_strategies.docx',
    driveUrl: 'https://drive.google.com/file/d/1ol_qMrW1tLAzgMk30ffI8BVDQY7PeSNg/view',
    fileType: 'DOCX'
  },
  {
    id: 'dp-elec2-syllabus',
    title: 'الوصف التفصيلي والمنهج التفصيلي - هندسة كهربائية 2.docx',
    category: 'ملف مدرب كامل',
    description: 'خطة المقرر التفصيلية (L/P/T/CTH) وسلامة المختبرات وأدوات التقييم',
    localUrl: '/assets/evaluation/drive-pack/course_syllabus_elec2.docx',
    driveUrl: 'https://drive.google.com/file/d/1b4AnE0xGEvKwD5Y6raSI3HVDuUJ6_ih5/view',
    fileType: 'DOCX'
  },
  {
    id: 'dp-trainee-notes',
    title: 'ملاحظات المتدربين وأصحاب العمل وقرارات التعديل.docx',
    category: 'ملاحظات المتدربين',
    description: 'جمع وتحليل ملاحظات المتدربين والخريجين وأصحاب العمل ونماذج قرار وسجل التعديلات',
    localUrl: '/assets/evaluation/drive-pack/trainee_notes.docx',
    driveUrl: 'https://drive.google.com/file/d/1pGk6Zy0bWdEO-PhBAD4LEzSVZP5SmDPC/view',
    fileType: 'DOCX'
  },
  {
    id: 'dp-graduate-tracks',
    title: 'تحديد مسارات وملاحظات الخريجين.docx',
    category: 'مسارات الخريجين',
    description: 'استمارات المسارات الأربعة (البكالوريوس، التوظيف، العمل الحر، التحسين الوظيفي)',
    localUrl: '/assets/evaluation/drive-pack/graduate_tracks.docx',
    driveUrl: 'https://drive.google.com/file/d/1PPJk_0J7ncnxmtwb5xDLFG67JHfVRQFO/view',
    fileType: 'DOCX'
  },
  {
    id: 'dp-trainee-guide',
    title: 'دليل المتدرب - معهد أجا العالي للتدريب.pdf',
    category: 'دليل المتدرب',
    description: 'الدليل الكامل لحقوق المتدرب وواجباته والانتظام والمعادلات والاختبارات (21 صفحة)',
    localUrl: '/assets/trainee-guide/trainee_guide.pdf',
    driveUrl: TRAINEE_GUIDE_DRIVE_URL,
    fileType: 'PDF'
  }
];

export const STRATEGY_COLUMNS_META = [
  { key: 'traditionalLecture', label: 'محاضرة تقليدية' },
  { key: 'liveDemos', label: 'عروض حية وتجارب مباشرة' },
  { key: 'interactiveExercises', label: 'تمارين تفاعلية' },
  { key: 'projectBased', label: 'التعلم القائم على المشاريع' },
  { key: 'interactiveWorkshops', label: 'ورش العمل التفاعلية' },
  { key: 'practicalSimulation', label: 'المحاكاة العملية' }
] as const;

export const INITIAL_TRAINER_PORTFOLIOS: TrainerPortfolioRecord[] = [
  {
    id: 'tp-trainer-card-elec2',
    recordType: 'trainer_card',
    title: 'بطاقة مدرب وتوصيف مقرر — هندسة كهربائية 2 (112 أجدق)',
    departmentId: 'medical',
    specialization: 'تقنية الأجهزة الطبية / التقنية الإلكترونية',
    courseCode: '112 أجدق',
    courseName: 'هندسة كهربائية 2',
    levelLabel: 'المستوى الثالث',
    term: ACADEMIC_TERM,
    trainerName: 'م. أحمد شعبان الجندي',
    creditHours: 3,
    theoreticalHours: 4,
    practicalHours: 4,
    totalContactHours: 8,
    prerequisite: '111 أجدق (هندسة كهربائية 1)',
    courseDescription:
      'يتم التدريب على مبادئ وأسس ونظريات دوائر التيار المتردد وتحليلها، والتعرف على العناصر الكهربائية في دوائر التيار المتردد وتوصيلها وتطبيق قوانين أوم وكيرشوف والقدرة ومقسم الجهد والتيار وتحقيقها عملياً، مع نبذة عن المحولات ونظريات التحليل.',
    generalObjective:
      'إكساب المتدرب المعارف والمهارات بدوائر التيار المتردد وتحليل دوائرها باستخدام القوانين الكهربائية الأساسية ونظريات وطرق التحليل.',
    equipmentAndTools:
      'شاشة عرض · سبورة · جهاز راسم ذبذبات Oscilloscope · جهاز Power Supply · عناصر إلكترونية (مقاومات، مكثفات، ملفات) · أجهزة قياس متعددة.',
    safetyInstructions:
      '1. ارتداء الملابس والمعدات المهنية المناسبة.\n2. وضع الأجهزة بشكل ثابت وسليم على الطاولة.\n3. التأكد من توصيل الأجهزة والمصادر بشكل سليم وصحيح قبل التشغيل.',
    gradeDistribution: {
      coursework: 40,
      practical: 15,
      theoretical: 45,
      total: 100
    },
    unitPlans: [
      {
        unitTitle: 'مقدمة ومفاهيم أساسية في التيار والجهد المتردد',
        detailedObjectives:
          'تحديد الإشارة الجيبية وخصائصها، تمثيلها رياضياً، حساب الكميات الكهربائية، واستخدام أجهزة القياس والتوليد.',
        trainingWeek: 'الأول والثاني',
        trainingHours: 20,
        teachingStrategy: 'عملي ونظري',
        evaluationMethod: 'الاختبارات والأعمال الشفهية والتحريرية والأداء العملي'
      },
      {
        unitTitle: 'العناصر الكهربائية في دوائر التيار المتردد',
        detailedObjectives: 'التعرف على عناصر دوائر التيار المتردد (المكثفات والملفات) وطرق توصيلها.',
        trainingWeek: 'الثالث والرابع',
        trainingHours: 9,
        teachingStrategy: 'عملي ونظري',
        evaluationMethod: 'الاختبارات والأعمال الشفهية والتحريرية والأداء العملي'
      },
      {
        unitTitle: 'الارتباط المغناطيسي والحث المتبادل',
        detailedObjectives: 'شرح عمل المحولات بأنواعها المختلفة (الرفع والخفض والعزل).',
        trainingWeek: 'الخامس والسادس',
        trainingHours: 5,
        teachingStrategy: 'عملي ونظري',
        evaluationMethod: 'الاختبارات والأعمال الشفهية والتحريرية والأداء العملي'
      },
      {
        unitTitle: 'دوائر التيار المتردد (RC و RL و RLC)',
        detailedObjectives: 'تحليل وتنفيذ دوائر RLC و RL و RC عملياً وحساب المعاقة وزاوية الطور والقدرة.',
        trainingWeek: 'السادس والسابع',
        trainingHours: 15,
        teachingStrategy: 'عملي ونظري',
        evaluationMethod: 'الاختبارات والأعمال الشفهية والتحريرية والأداء العملي'
      },
      {
        unitTitle: 'نظريات وطرق تحليل دوائر التيار المتردد',
        detailedObjectives:
          'تحليل دوائر التيار المتردد باستخدام نظرية التركيب وثفنن وطريقة الحلقة والعقدة وتحقيقها عملياً.',
        trainingWeek: 'الثامن',
        trainingHours: 15,
        teachingStrategy: 'عملي ونظري',
        evaluationMethod: 'الاختبارات والأعمال الشفهية والتحريرية والأداء العملي'
      }
    ],
    supervisorSignOff: {
      trainerSign: 'م. أحمد شعبان الجندي',
      diplomaSupervisorSign: 'م. أحمد المراكبي',
      trainingSupervisorSign: 'د. أيمن العساف'
    },
    status: 'معتمد',
    sourceDocTitle: 'بطاقة مدرب - هندسة كهربية 2.docx',
    createdAt: '2026-10-12',
    updatedAt: '2026-11-20'
  },
  {
    id: 'tp-lecture-prep-elec2',
    recordType: 'lecture_prep',
    title: 'تحضير المحاضرات وسجل الحضور الأسبوعي — العناصر الكهربائية في دوائر AC',
    departmentId: 'medical',
    specialization: 'تقنية الأجهزة الطبية',
    courseCode: 'EIMM 112',
    courseName: 'هندسة كهربية 2',
    levelLabel: 'المستوى الثالث',
    term: ACADEMIC_TERM,
    trainerName: 'م. أحمد شعبان الجندي',
    creditHours: 3,
    theoreticalHours: 4,
    practicalHours: 4,
    totalContactHours: 8,
    lectureWeekLabel: 'الأسبوع الثالث والرابع',
    lectureTopic: 'العناصر الكهربائية في دوائر التيار المتردد (المكثفات والملفات)',
    generalObjective:
      'تعريف المتدرب بالعناصر الكهربائية الأساسية المستخدمة في دوائر التيار المتردد (المكثفات والملفات)، وفهم سلوك كل عنصر عند مرور التيار المتردد، وتحليل تأثيرهما على الجهد والتيار وزاوية الطور.',
    detailedObjectivesList: [
      'يعرّف المكثف والملف كعناصر أساسية في دوائر التيار المتردد.',
      'يشرح مبدأ عمل كلٍ من المكثفات والملفات عند مرور تيار متردد.',
      'يميّز بين سلوك المكثف وسلوك الملف في دوائر التيار المتردد.',
      'يوضح مفهوم المفاعلة السعوية والمفاعلة الحثية.',
      'يحسب قيمة الممانعة لكلٍ من المكثف والملف باستخدام القوانين المناسبة.',
      'يقيس السعة للمكثف والمحاثة للملفات عملياً.'
    ],
    skillsList: [
      'تنفيذ توصيلات المكثف والملف وقياس السعة والمحاثة.',
      'معرفة سلوك كل عنصر في دوائر التيار المتردد باستخدام جهاز راسم الذبذبات.'
    ],
    equipmentAndTools: 'جهاز متعدد القياسات · جهاز مصدر الطاقة · راسم الذبذبات · مكثفات وملفات ومقاومات',
    mainTasksAndTools: [
      {
        task: 'التعرف على المكثف والملف وطرق توصيلهما',
        evaluationTool: 'المناقشة والأداء العملي',
        strategy: 'شرح نظري بالسبورة + تطبيق عملي براسم الذبذبات',
        activity: 'تنفيذ توصيلات توالي وتوازي للمكثفات والملفات'
      },
      {
        task: 'التعرف على قياسات السعة والحث والمفاعلة',
        evaluationTool: 'الأداء العملي وورقة العمل',
        strategy: 'المناقشة – العصف الذهني – الأداء العملي',
        activity: 'قياس السعة والمحاثة وحساب زاوية الطور بالمعمل'
      }
    ],
    attendanceSheet: [
      'فواز بن ماجد بن رشيد الفوزان',
      'عبدالرحمن محمد سندان الشمري',
      'عبدالله بن نواف خلف فلاح',
      'مالك بن مبارك بن سندان الشمري',
      'عمر بن صلاح بن ثعيل الزبني',
      'عبدالله بن أحمد بن فهد الأزيمع',
      'ماجد بن محمد بن عبدالله الضمادي',
      'راكان بن إبراهيم بن سالم اللحيدان'
    ].map(name => ({
      traineeName: name,
      weeks: [
        { attended: true, evalScore: '5' },
        { attended: true, evalScore: '5' },
        { attended: true, evalScore: '4.5' },
        { attended: true, evalScore: '5' },
        { attended: true, evalScore: '5' },
        { attended: true, evalScore: '4.5' },
        { attended: true, evalScore: '5' },
        { attended: true, evalScore: '5' }
      ],
      totalNote: 'منتظم · 38.5 / 40'
    })),
    supervisorSignOff: {
      trainerSign: 'م. أحمد شعبان الجندي',
      diplomaSupervisorSign: 'م. أحمد المراكبي',
      trainingSupervisorSign: 'مشرف التدريب'
    },
    status: 'معتمد',
    sourceDocTitle: 'تحضير هندسة كهربية 2.docx',
    createdAt: '2026-10-18',
    updatedAt: '2026-11-22'
  },
  {
    id: 'tp-strategies-elec1',
    recordType: 'training_strategies',
    title: 'نموذج تحديد استراتيجيات التدريب (14 هدفاً × 6 استراتيجيات) — هندسة كهربائية 1',
    departmentId: 'medical',
    specialization: 'تقنية الأجهزة الطبية',
    courseCode: '111 أجدق',
    courseName: 'هندسة كهربائية (1)',
    levelLabel: 'المستوى الأول',
    term: ACADEMIC_TERM,
    trainerName: 'م. أحمد شعبان الجندي',
    creditHours: 3,
    theoreticalHours: 3,
    practicalHours: 4,
    totalContactHours: 7,
    strategyMatrix: [
      { objectiveText: '1. سرد أهم وحدات القياس الكهربائية المستخدمة', traditionalLecture: true, liveDemos: true, interactiveExercises: true, projectBased: false, interactiveWorkshops: true, practicalSimulation: false },
      { objectiveText: '2. التحويل بين وحدات القياس المترية', traditionalLecture: true, liveDemos: true, interactiveExercises: true, projectBased: false, interactiveWorkshops: false, practicalSimulation: true },
      { objectiveText: '3. التعرف على العناصر والأجهزة المختلفة في دوائر DC', traditionalLecture: true, liveDemos: true, interactiveExercises: false, projectBased: false, interactiveWorkshops: false, practicalSimulation: false },
      { objectiveText: '4. تعريف الكميات الكهربائية بدوائر التيار المستمر', traditionalLecture: true, liveDemos: true, interactiveExercises: true, projectBased: false, interactiveWorkshops: true, practicalSimulation: false },
      { objectiveText: '5. شرح العلاقة بين الجهد والتيار والمقاومة بقانون أوم', traditionalLecture: true, liveDemos: true, interactiveExercises: false, projectBased: false, interactiveWorkshops: false, practicalSimulation: false },
      { objectiveText: '6. حساب الكميات الكهربائية بدوائر DC بالقوانين الأساسية', traditionalLecture: true, liveDemos: true, interactiveExercises: false, projectBased: false, interactiveWorkshops: true, practicalSimulation: false },
      { objectiveText: '7. تحديد نوع توصيل المقاومات وحساب المقاومة الكلية', traditionalLecture: true, liveDemos: true, interactiveExercises: false, projectBased: false, interactiveWorkshops: false, practicalSimulation: true },
      { objectiveText: '8. تحليل الدوائر الكهربائية باستخدام طرق التحليل المناسبة', traditionalLecture: true, liveDemos: true, interactiveExercises: true, projectBased: false, interactiveWorkshops: false, practicalSimulation: false },
      { objectiveText: '9. ترتيب أجهزة القياس لسهولة الوصول للجهاز المطلوب', traditionalLecture: true, liveDemos: true, interactiveExercises: false, projectBased: true, interactiveWorkshops: true, practicalSimulation: true },
      { objectiveText: '10. تحديد الأجهزة المستخدمة في مكان العمل لإنجاز العمل', traditionalLecture: true, liveDemos: true, interactiveExercises: false, projectBased: false, interactiveWorkshops: false, practicalSimulation: false },
      { objectiveText: '11. تجهيز العدد والأدوات المناسبة بحيث يسهل الوصول إليها', traditionalLecture: true, liveDemos: true, interactiveExercises: true, projectBased: true, interactiveWorkshops: true, practicalSimulation: true },
      { objectiveText: '12. استخدام أجهزة قياس ومصادر الكميات الكهربائية بكفاءة', traditionalLecture: true, liveDemos: true, interactiveExercises: false, projectBased: true, interactiveWorkshops: true, practicalSimulation: false },
      { objectiveText: '13. تحقيق القوانين الأساسية ونظريات التحليل عملياً', traditionalLecture: true, liveDemos: true, interactiveExercises: true, projectBased: false, interactiveWorkshops: false, practicalSimulation: true }
    ],
    status: 'معتمد',
    sourceDocTitle: 'نموذج تحديد استراتيجيات التدريب-هندسة كهربائية 1.docx',
    createdAt: '2026-10-14',
    updatedAt: '2026-11-18'
  },
  {
    id: 'tp-syllabus-elec2',
    recordType: 'course_syllabus',
    title: 'الوصف والمنهج التفصيلي النظري والعملي — هندسة كهربائية (2)',
    departmentId: 'medical',
    specialization: 'دبلوم الأجهزة الطبية',
    courseCode: 'EIMM 112 / 112 أجدق',
    courseName: 'هندسة كهربائية (2)',
    levelLabel: 'الفصل التدريبي الثاني',
    term: ACADEMIC_TERM,
    trainerName: 'م. أحمد شعبان الجندي',
    creditHours: 3,
    theoreticalHours: 4,
    practicalHours: 4,
    totalContactHours: 8,
    prerequisite: 'EIMM 111 / 111 أجدق',
    courseDescription:
      'التدريب على مبادئ وأسس ونظريات دوائر التيار المتردد وتحليلها، والتعرف على العناصر الكهربائية وتطبيق قوانين أوم وكيرشوف والقدرة ومقسم الجهد والتيار والمحولات وتحقيقها عملياً في المعمل.',
    generalObjective:
      'تمكين المتدرب من الإلمام بـ 11 هدفاً سلوكياً تشمل خصائص الإشارة الجيبية، حسابات AC، المحولات، تشغيل راسم الذبذبات ومصادر التردد، وتحليل الدوائر عملياً.',
    safetyInstructions:
      'يرتدي الملابس المناسبة · يضع الأجهزة بشكل ثابت وسليم · يوصل الأجهزة بشكل سليم وصحيح.',
    syllabusDetailedRows: [
      { unit: 'مقدمة ومفاهيم أساسية في التيار والجهد المتردد', hours: 12, content: 'الإشارة الجيبية، التوليد، القيم الفعالة، القوانين الأساسية والموجات غير الجيبية + تطبيقات راسم الإشارة', theoretical: 6, practical: 6, evaluationTool: 'الاختبارات والأعمال الشفهية والتحريرية' },
      { unit: 'العناصر الكهربائية في دوائر التيار المتردد', hours: 12, content: 'المكثفات وتوصيلاتها، الملفات في DC و AC + قياسات السعة والمحاثة', theoretical: 6, practical: 6, evaluationTool: 'الاختبارات والأعمال الشفهية والتحريرية' },
      { unit: 'الارتباط المغناطيسي والحث المتبادل', hours: 12, content: 'الحث المتبادل، المحول البسيط والرفع والخفض والعزل + تطبيقات عملية على المحولات', theoretical: 6, practical: 6, evaluationTool: 'الاختبارات والأعمال الشفهية والتحريرية' },
      { unit: 'دوائر التيار المتردد RC و RL و RLC', hours: 12, content: 'توصيل توالي وتوازي ومركب، حسابات المعاقة وزاوية الطور والقدرة والمرشحات + قياسات عملية', theoretical: 6, practical: 6, evaluationTool: 'الاختبارات والأعمال الشفهية والتحريرية' },
      { unit: 'نظريات وطرق تحليل دوائر التيار المتردد', hours: 16, content: 'نظرية التركيب وثفنن، طريقة الحلقة المغلقة والعقدة + تنفيذ دوائر متنوعة بمصدر ومصدرين', theoretical: 8, practical: 8, evaluationTool: 'الاختبارات والأعمال الشفهية والتحريرية واختبار عملي' }
    ],
    status: 'معتمد',
    sourceDocTitle: 'هندسه كهربائيه 2.docx',
    createdAt: '2026-10-10',
    updatedAt: '2026-11-15'
  },
  {
    id: 'tp-trainer-card-civil-1',
    recordType: 'trainer_card',
    title: 'بطاقة مدرب وتوصيف مقرر — ستاتيكا وإنشاءات (مدن 101)',
    departmentId: 'civil',
    specialization: 'الإنشاءات المدنية',
    courseCode: 'مدن 101',
    courseName: 'ستاتيكا الإنشاءات',
    levelLabel: 'المستوى الأول',
    term: ACADEMIC_TERM,
    trainerName: 'م. يوسف عادل',
    creditHours: 3,
    theoreticalHours: 2,
    practicalHours: 2,
    totalContactHours: 4,
    prerequisite: 'لا يوجد',
    courseDescription: 'تحليل القوى والعزوم والاتزان الإنشائي للعناصر والأطر والجمالونات الهندسية.',
    generalObjective: 'إكساب المتدرب مهارات تحليل القوى وحساب ردود الأفعال في المنشآت المدنية.',
    equipmentAndTools: 'سبورة هندسية · نماذج جسور تعليمية · حاسبات علمية',
    safetyInstructions: 'الالتزام بتعليمات السلامة داخل القاعات ومختبرات المواد.',
    gradeDistribution: { coursework: 40, practical: 15, theoretical: 45, total: 100 },
    unitPlans: [
      {
        unitTitle: 'تحليل القوى المتلاقية والمستوية',
        detailedObjectives: 'تحليل المتجهات وإيجاد المحصلة والزاوية.',
        trainingWeek: 'الأول والثاني',
        trainingHours: 8,
        teachingStrategy: 'محاضرة وتمارين تطبيقية',
        evaluationMethod: 'اختبار قصير + واجبات'
      },
      {
        unitTitle: 'العزوم والاتزان وردود الأفعال',
        detailedObjectives: 'تطبيق معادلات الاتزان على الكمرات والمساند.',
        trainingWeek: 'الثالث والرابع',
        trainingHours: 10,
        teachingStrategy: 'عصف ذهني وتطبيقات',
        evaluationMethod: 'اختبار فصلي + أداء عملي'
      }
    ],
    supervisorSignOff: {
      trainerSign: 'م. يوسف عادل',
      diplomaSupervisorSign: 'مشرف الإنشاءات المدنية',
      trainingSupervisorSign: 'د. أيمن العساف'
    },
    status: 'معتمد',
    sourceDocTitle: 'بطاقة مدرب - الإنشاءات المدنية.docx',
    createdAt: '2026-10-15',
    updatedAt: '2026-11-20'
  },
  {
    id: 'tp-trainer-card-surveying-1',
    recordType: 'trainer_card',
    title: 'بطاقة مدرب وتوصيف مقرر — المساحة الأرضية 1 (مسح 101)',
    departmentId: 'surveying',
    specialization: 'المساحة والجيوديسيا',
    courseCode: 'مسح 101',
    courseName: 'المساحة الأرضية 1',
    levelLabel: 'المستوى الأول',
    term: ACADEMIC_TERM,
    trainerName: 'م. محمد عادل',
    creditHours: 4,
    theoreticalHours: 2,
    practicalHours: 4,
    totalContactHours: 6,
    prerequisite: 'لا يوجد',
    courseDescription: 'مبادئ الرفع المساحي الأرضي واستخدام الشريط والتيودوليت والميزان والتوتال ستيشن.',
    generalObjective: 'إتقان عمليات القياس والتوقيع المساحي وحساب المساحات والمناسيب.',
    equipmentAndTools: 'جهاز التوتال ستيشن · جهاز الميزان · حوامل ثلاثية · شواخص وعاكسات',
    safetyInstructions: 'ارتداء السترة العاكسة وخوذة السلامة أثناء التطبيق الميداني.',
    gradeDistribution: { coursework: 40, practical: 20, theoretical: 40, total: 100 },
    unitPlans: [
      {
        unitTitle: 'أساسيات القياس والميزانية الطولية',
        detailedObjectives: 'تصفير وضبط جهاز الميزان وحساب المناسيب.',
        trainingWeek: 'الأول حتى الرابع',
        trainingHours: 16,
        teachingStrategy: 'تطبيق ميداني ونظري',
        evaluationMethod: 'اختبار عملي ميداني'
      }
    ],
    supervisorSignOff: {
      trainerSign: 'م. محمد عادل',
      diplomaSupervisorSign: 'مشرف قسم المساحة',
      trainingSupervisorSign: 'د. أيمن العساف'
    },
    status: 'معتمد',
    sourceDocTitle: 'بطاقة مدرب - قسم المساحة.docx',
    createdAt: '2026-10-16',
    updatedAt: '2026-11-21'
  },
  {
    id: 'tp-trainer-card-software-1',
    recordType: 'trainer_card',
    title: 'بطاقة مدرب وتوصيف مقرر — برمجة صفحات الإنترنت (برمج 201)',
    departmentId: 'software',
    specialization: 'برمجيات الحاسب',
    courseCode: 'برمج 201',
    courseName: 'برمجة صفحات الإنترنت',
    levelLabel: 'المستوى الرابع',
    term: ACADEMIC_TERM,
    trainerName: 'م. محمد مرسي',
    creditHours: 3,
    theoreticalHours: 2,
    practicalHours: 4,
    totalContactHours: 6,
    prerequisite: 'مبادئ البرمجة',
    courseDescription: 'تصميم وتطوير تطبيقات الويب الحديثة وربط الواجهات بواجهات برمجة التطبيقات وقواعد البيانات.',
    generalObjective: 'تأهيل المتدرب لبناء تطبيقات ويب متجاوبة وآمنة وفق المعايير الحديثة.',
    equipmentAndTools: 'معمل الحاسب · بيئات التطوير المتكاملة · متصفحات حديثة',
    safetyInstructions: 'حفظ النسخ الاحتياطية للمشاريع والالتزام بسياسات أمن المعلومات.',
    gradeDistribution: { coursework: 40, practical: 20, theoretical: 40, total: 100 },
    unitPlans: [
      {
        unitTitle: 'بناء الواجهات التفاعلية وإدارة الحالة',
        detailedObjectives: 'برمجة مكونات تفاعلية والتحقق من المدخلات.',
        trainingWeek: 'الأول حتى الرابع',
        trainingHours: 18,
        teachingStrategy: 'التعلم القائم على المشاريع والورش التفاعلية',
        evaluationMethod: 'مشروع تطبيقي + اختبار فصلي'
      }
    ],
    supervisorSignOff: {
      trainerSign: 'م. محمد مرسي',
      diplomaSupervisorSign: 'مشرف برمجيات الحاسب',
      trainingSupervisorSign: 'د. أيمن العساف'
    },
    status: 'معتمد',
    sourceDocTitle: 'بطاقة مدرب - برمجيات الحاسب.docx',
    createdAt: '2026-10-17',
    updatedAt: '2026-11-22'
  }
];

export const INITIAL_STAKEHOLDER_FEEDBACKS: StakeholderFeedbackRecord[] = [
  {
    id: 'sf-trainee-surveying-78',
    recordType: 'trainee_notes_analysis',
    title: 'تقرير تلخيص وتحليل ملاحظات المتدربين — الجودة في البيانات والأعمال المساحية',
    departmentId: 'surveying',
    specialization: 'دبلوم المساحة',
    levelLabel: 'المستوى السابع والثامن',
    courseName: 'الجودة في البيانات والأعمال المساحية',
    reportDate: '2025-10-28',
    term: ACADEMIC_TERM,
    preparedBy: 'فريق التواصل وجمع البيانات',
    approvedBy: 'رئيس فريق التقويم والاختبارات',
    criteriaScores: [
      { domain: 'تعديلات على مصادر التدريب والتعلم', scores: [4, 4], average: 4.0, actionStatus: 'متابعة إيجابية', notes: 'تنوع المذكرات والحقائب والمصادر الرقمية' },
      { domain: 'تعديلات على الأنشطة التدريبية', scores: [5, 3], average: 4.0, actionStatus: 'متابعة إيجابية', notes: 'مراعاة وقت النشاط التطبيقي' },
      { domain: 'إستراتيجيات وطرائق التدريب', scores: [3, 4], average: 3.5, actionStatus: 'للمتابعة', notes: 'التأكيد على التركيز على الاستراتيجية التدريبية' },
      { domain: 'المهام التدريبية والواجبات', scores: [5, 5], average: 5.0, actionStatus: 'متابعة إيجابية', notes: 'توافق تام بين عدد المهام والوقت' },
      { domain: 'نسب تقييم أعمال المتدربين وطرقها', scores: [4, 4, 5], average: 4.3, actionStatus: 'متابعة إيجابية', notes: 'توازن الجانب العملي والنظري' }
    ],
    overallAverage: 4.16,
    urgentNotesCount: 0,
    recommendedAction: 'المتابعة في الأجزاء القادمة مع التأكيد على التركيز على الاستراتيجية التدريبية.',
    status: 'معتمد',
    sourceDocTitle: 'ملاحظات المتدربين.docx',
    createdAt: '2025-10-28',
    updatedAt: '2025-10-28'
  },
  {
    id: 'sf-trainee-civil-soil-56',
    recordType: 'trainee_notes_analysis',
    title: 'تقرير تلخيص وتحليل ملاحظات المتدربين — خواص واختبارات التربة (تدخل عاجل)',
    departmentId: 'civil',
    specialization: 'دبلوم الإنشاءات المدنية',
    levelLabel: 'المستوى الخامس والسادس',
    courseName: 'خواص واختبارات التربة',
    reportDate: '2025-10-28',
    term: ACADEMIC_TERM,
    preparedBy: 'فريق التواصل وجمع البيانات',
    approvedBy: 'م. عبدالله خالد القبلان (مدير المعهد)',
    criteriaScores: [
      { domain: 'تعديلات على مصادر التدريب والتعلم', scores: [5, 5], average: 5.0, actionStatus: 'متابعة إيجابية' },
      { domain: 'تعديلات على الأنشطة التدريبية', scores: [5, 4], average: 4.5, actionStatus: 'متابعة إيجابية' },
      { domain: 'إستراتيجيات وطرائق التدريب', scores: [4, 4], average: 4.0, actionStatus: 'متابعة إيجابية' },
      { domain: 'المهام التدريبية والواجبات', scores: [5, 5], average: 5.0, actionStatus: 'متابعة إيجابية' },
      { domain: 'نسب تقييم أعمال المتدربين وطرقها', scores: [1, 5, 1], average: 2.3, actionStatus: 'تدخل عاجل', notes: 'عدم ملاءمة نسب التقييم للمقرر (< 2.5) — يتطلب تعديل النسب' }
    ],
    overallAverage: 4.16,
    urgentNotesCount: 1,
    recommendedAction:
      'تعديل نسب التقييم للمقرر: تقليل نسبة أعمال الفترة لتكون 30% وزيادة النظري ليكون 30% والإبقاء على العملي 40% (تنفيذ: إشراف التدريب).',
    status: 'معتمد',
    sourceDocTitle: 'ملاحظات المتدربين.docx',
    createdAt: '2025-10-28',
    updatedAt: '2025-10-30'
  },
  {
    id: 'sf-trainee-civil-mgmt-78',
    recordType: 'trainee_notes_analysis',
    title: 'تقرير تلخيص وتحليل ملاحظات المتدربين — إدارة التشييد',
    departmentId: 'civil',
    specialization: 'دبلوم الإنشاءات المدنية',
    levelLabel: 'المستوى السابع والثامن',
    courseName: 'إدارة التشييد',
    reportDate: '2025-10-28',
    term: ACADEMIC_TERM,
    preparedBy: 'فريق التواصل وجمع البيانات',
    approvedBy: 'رئيس فريق التقويم والاختبارات',
    criteriaScores: [
      { domain: 'تعديلات على مصادر التدريب والتعلم', scores: [4, 4], average: 4.0, actionStatus: 'متابعة إيجابية' },
      { domain: 'تعديلات على الأنشطة التدريبية', scores: [5, 5], average: 5.0, actionStatus: 'متابعة إيجابية' },
      { domain: 'إستراتيجيات وطرائق التدريب', scores: [4, 5], average: 4.5, actionStatus: 'متابعة إيجابية' },
      { domain: 'المهام التدريبية والواجبات', scores: [5, 5], average: 5.0, actionStatus: 'متابعة إيجابية' },
      { domain: 'نسب تقييم أعمال المتدربين وطرقها', scores: [4, 5, 4], average: 4.3, actionStatus: 'متابعة إيجابية' }
    ],
    overallAverage: 4.56,
    urgentNotesCount: 0,
    recommendedAction: 'المتابعة في الأجزاء القادمة وفق الأداء الإيجابي الحالي.',
    status: 'معتمد',
    sourceDocTitle: 'ملاحظات المتدربين.docx',
    createdAt: '2025-10-28',
    updatedAt: '2025-10-28'
  },
  {
    id: 'sf-trainee-medical-elec-1',
    recordType: 'trainee_notes_analysis',
    title: 'تقرير تلخيص وتحليل ملاحظات المتدربين — هندسة كهربائية (المستوى الأول)',
    departmentId: 'medical',
    specialization: 'دبلوم الأجهزة الطبية',
    levelLabel: 'المستوى الأول',
    courseName: 'هندسة كهربائية',
    reportDate: '2025-10-28',
    term: ACADEMIC_TERM,
    preparedBy: 'فريق التواصل وجمع البيانات',
    approvedBy: 'رئيس فريق التقويم والاختبارات',
    criteriaScores: [
      { domain: 'تعديلات على مصادر التدريب والتعلم', scores: [5, 5], average: 5.0, actionStatus: 'متابعة إيجابية' },
      { domain: 'تعديلات على الأنشطة التدريبية', scores: [4, 4], average: 4.0, actionStatus: 'متابعة إيجابية' },
      { domain: 'إستراتيجيات وطرائق التدريب', scores: [4, 5], average: 4.5, actionStatus: 'متابعة إيجابية' },
      { domain: 'المهام التدريبية والواجبات', scores: [5, 5], average: 5.0, actionStatus: 'متابعة إيجابية' },
      { domain: 'نسب تقييم أعمال المتدربين وطرقها', scores: [5, 5, 5], average: 5.0, actionStatus: 'متابعة إيجابية' }
    ],
    overallAverage: 4.7,
    urgentNotesCount: 0,
    recommendedAction: 'المتابعة في الأجزاء القادمة مع التميز التام في جميع المعايير.',
    status: 'معتمد',
    sourceDocTitle: 'ملاحظات المتدربين.docx',
    createdAt: '2025-10-28',
    updatedAt: '2025-10-28'
  },
  {
    id: 'sf-trainee-software-34',
    recordType: 'trainee_notes_analysis',
    title: 'تقرير تلخيص وتحليل ملاحظات المتدربين — برمجة صفحات الإنترنت وتطوير الويب',
    departmentId: 'software',
    specialization: 'دبلوم برمجيات الحاسب',
    levelLabel: 'المستوى الثالث والرابع',
    courseName: 'برمجة صفحات الإنترنت',
    reportDate: '2025-10-29',
    term: ACADEMIC_TERM,
    preparedBy: 'فريق التواصل وجمع البيانات',
    approvedBy: 'رئيس فريق التقويم والاختبارات',
    criteriaScores: [
      { domain: 'تعديلات على مصادر التدريب والتعلم', scores: [5, 5], average: 5.0, actionStatus: 'متابعة إيجابية' },
      { domain: 'تعديلات على الأنشطة التدريبية', scores: [5, 4], average: 4.5, actionStatus: 'متابعة إيجابية' },
      { domain: 'إستراتيجيات وطرائق التدريب', scores: [4, 5], average: 4.5, actionStatus: 'متابعة إيجابية' },
      { domain: 'المهام التدريبية والواجبات', scores: [5, 4], average: 4.5, actionStatus: 'متابعة إيجابية' },
      { domain: 'نسب تقييم أعمال المتدربين وطرقها', scores: [4, 5, 5], average: 4.7, actionStatus: 'متابعة إيجابية' }
    ],
    overallAverage: 4.64,
    urgentNotesCount: 0,
    recommendedAction: 'تعزيز المشاريع البرمجية العملية وربطها ببيئة العمل الحقيقية.',
    status: 'معتمد',
    sourceDocTitle: 'ملاحظات المتدربين - برمجيات.docx',
    createdAt: '2025-10-29',
    updatedAt: '2025-10-29'
  },
  {
    id: 'sf-employers-market-summary',
    recordType: 'employer_notes_summary',
    title: 'تقرير تلخيص وتحليل ملاحظات أصحاب العمل وسوق العمل (7 جهات توظيف)',
    departmentId: 'all',
    specialization: 'جميع دبلومات المعهد',
    reportDate: '2025-11-02',
    term: ACADEMIC_TERM,
    preparedBy: 'فريق العمل والتواصل وجمع البيانات',
    approvedBy: 'إدارة المعهد',
    employerEntities: [
      { entityName: 'شركة الزومان للمقاولات', sector: 'مقاولات عامة', notes: 'طلب إدراج مقرر متخصص في السلامة والصحة المهنية', linkedToPlan: true, linkedToCourse: false },
      { entityName: 'شركة مطلق الغويري للمقاولات', sector: 'مقاولات عامة', notes: 'تأهيل المتدربين على استخدام جهاز GPS المساحي الميداني', linkedToPlan: true, linkedToCourse: false },
      { entityName: 'شركة المملكة الطبية', sector: 'طبي — تجهيزات طبية', notes: 'التوسع في معايرة الأجهزة التشخيصية والتدريب التعاوني', linkedToPlan: false, linkedToCourse: true },
      { entityName: 'شركة الفهد', sector: 'مقاولات عامة', notes: 'تعزيز الجانب العملي للسلامة المهنية بالمواقع', linkedToPlan: true, linkedToCourse: false },
      { entityName: 'أمانة منطقة حائل', sector: 'خدمات بلدية', notes: 'الربط مع نظم GIS والتصوير المساحي بالدرون', linkedToPlan: false, linkedToCourse: true },
      { entityName: 'صندوق التنمية العقارية', sector: 'خدمات وتمويل عقاري', notes: 'الرفع المساحي الرقمي وقراءة المخططات الهندسية', linkedToPlan: false, linkedToCourse: true },
      { entityName: 'فرع وزارة النقل', sector: 'الطرق والنقل', notes: 'استخدام أجهزة GPS المتقدمة وضبط الجودة المساحية', linkedToPlan: true, linkedToCourse: false }
    ],
    emergingMarketFields: ['تقنية الهندسة المعمارية', 'الأمن السيبراني', 'السلامة والصحة المهنية', 'تقنيات الدرون و GPS'],
    recommendedAction:
      'رفع المقترحات الاستراتيجية لتطوير المناهج (إدراج مقرر شامل للسلامة والصحة المهنية و GPS ودراسة استحداث الهندسة المعمارية والأمن السيبراني).',
    status: 'معتمد',
    sourceDocTitle: 'ملاحظات المتدربين.docx',
    createdAt: '2025-11-02',
    updatedAt: '2025-11-10'
  },
  {
    id: 'sf-modification-decisions-log',
    recordType: 'modification_decision_log',
    title: 'نموذج تحليل الملاحظات وقرار التعديل وسجل تنفيذ التعديلات المعتمدة',
    departmentId: 'all',
    specialization: 'المساحة والإنشاءات وتطوير المناهج',
    reportDate: '2025-11-05',
    term: ACADEMIC_TERM,
    preparedBy: 'رئيس فريق التواصل وجمع البيانات',
    approvedBy: 'م. عبدالله خالد القبلان (مدير المعهد) · مشرف التدريب',
    modificationsList: [
      {
        source: 'المتدربين',
        programName: 'دبلوم الإنشاءات المدنية',
        courseName: 'خواص واختبارات التربة',
        modificationType: 'غير رئيسي',
        observationCategory: 'نسب التقييم',
        proposedModification: 'تقليل نسبة أعمال الفترة لتكون 30% وزيادة النظري ليكون 30% والإبقاء على العملي 40%.',
        executorOwner: 'مشرف الدبلوم ومشرف التدريب',
        executionMechanism: 'داخلي / فوري',
        executionStatus: 'تم التنفيذ',
        executionDate: '2025-11-08'
      },
      {
        source: 'الخريجين',
        programName: 'دبلوم المساحة',
        courseName: 'المساحة التصويرية',
        modificationType: 'غير رئيسي',
        observationCategory: 'محتوى مقرر',
        proposedModification: 'شرح استخدام الدرون (الدرون المساحي) بإضافة محتوى تطبيقي خلال مقرر المساحة التصويرية.',
        executorOwner: 'مشرف دبلوم المساحة (م. عبدالله العنزي)',
        executionMechanism: 'داخلي / فوري',
        executionStatus: 'تم التنفيذ',
        executionDate: '2025-11-10'
      },
      {
        source: 'أصحاب العمل',
        programName: 'دبلوم المساحة والإنشاءات المدنية',
        courseName: 'الأمن والسلامة ← السلامة والصحة المهنية',
        modificationType: 'رئيسي',
        observationCategory: 'محتوى الخطة',
        proposedModification: 'استبدال مقرر الأمن والسلامة بمقرر شامل للسلامة والصحة المهنية واستحداث مقرر GPS.',
        executorOwner: 'لجنة تطوير المناهج',
        executionMechanism: 'للدراسة خلال اجتماعات اللجنة',
        executionStatus: 'للدراسة باللجنة'
      },
      {
        source: 'أصحاب العمل',
        programName: 'برامج المعهد المستقبلية',
        courseName: 'تخصص التقنية المعمارية والأمن السيبراني',
        modificationType: 'استحداث',
        observationCategory: 'استحداث تخصص',
        proposedModification: 'دراسة استحداث برنامج التقنية المعمارية وبرنامج الأمن السيبراني لتلبية احتياجات سوق العمل.',
        executorOwner: 'لجنة تطوير المناهج وإدارة المعهد',
        executionMechanism: 'للدراسة خلال اجتماعات اللجنة',
        executionStatus: 'قيد التنفيذ'
      }
    ],
    recommendedAction:
      'توجيه مشرفي الدبلوم والمدربين للعمل وفق التعديلات المعتمدة ومراجعة أثرها في الدورات القادمة لضمان التحسين المستمر.',
    status: 'معتمد',
    sourceDocTitle: 'ملاحظات المتدربين.docx',
    createdAt: '2025-11-05',
    updatedAt: '2025-11-12'
  }
];

export const TRACK_METADATA: Record<
  GraduateTrackKey,
  {
    label: string;
    shortLabel: string;
    description: string;
    defaultIndicators: GraduateAlignmentIndicator[];
  }
> = {
  bachelor_continuation: {
    label: 'مسار استكمال مرحلة البكالوريوس',
    shortLabel: 'استكمال البكالوريوس',
    description: 'تقييم استيفاء البرنامج التدريبي لمتطلبات التجسير الجامعي واستكمال البكالوريوس.',
    defaultIndicators: [
      { criterion: 'توافق المقررات التخصصية مع شروط التجسير الجامعي', matched: true },
      { criterion: 'استيفاء الساعات المعتمدة واللغة الإنجليزية والمعدل المطلوب', matched: true }
    ]
  },
  employment_job: {
    label: 'مسار الحصول على وظيفة (دوام كامل / جزئي)',
    shortLabel: 'الحصول على وظيفة',
    description: 'مقارنة مخرجات الدبلوم مع الإعلانات الوظيفية ومتطلبات التوظيف في سوق العمل.',
    defaultIndicators: [
      { criterion: 'تطابق المهارات التخصصية مع أوصاف الوظائف المعلنة', matched: true },
      { criterion: 'توافق المسمى الوظيفي المعلن مع مسمى البرنامج التدريبي', matched: true },
      { criterion: 'استيفاء الاعتمادات المهنية المطلوبة (هيئة المهندسين / التخصصات الصحية)', matched: true },
      { criterion: 'الخبرة العملية الميدانية المطلوبة في الإعلانات', matched: false, note: 'يتطلب تعزيز ساعات التدريب التعاوني' },
      { criterion: 'تنوع المهارات العامة (الكتابة الفنية، السلوك الوظيفي، مهارات التعلم)', matched: true }
    ]
  },
  self_employment: {
    label: 'مسار العمل الحر والخاص',
    shortLabel: 'العمل الحر',
    description: 'قياس ملاءمة المهارات التخصصية والعامة والاعتمادات لمشاريع العمل الحر.',
    defaultIndicators: [
      { criterion: 'توافق المهارات التخصصية في الدبلوم مع مهام العمل الخاص', matched: true },
      { criterion: 'توافق مسمى البرنامج التدريبي مع طبيعة الأعمال الحرة', matched: true },
      { criterion: 'دعم الاعتمادات المهنية (هيئة المهندسين / التخصصات الصحية) للعمل الخاص', matched: true },
      { criterion: 'انعكاس المهارات العامة (التقنية والسلوك الوظيفي) على إدارة العمل الخاص', matched: true }
    ]
  },
  career_improvement: {
    label: 'مسار التحسين الوظيفي والترقيات',
    shortLabel: 'التحسين الوظيفي',
    description: 'تقييم مدى مواءمة المؤهل لاشتراطات الترقيات والتصنيف الوظيفي أثناء العمل.',
    defaultIndicators: [
      { criterion: 'تحقيق المهارات التخصصية لاشتراطات الترقية المهنية', matched: true },
      { criterion: 'مواءمة مسمى وتصنيف المؤهل لاشتراطات الترقيات', matched: true },
      { criterion: 'إسهام الاعتمادات المهنية في التحسين والتصنيف الوظيفي', matched: true },
      { criterion: 'الاستفادة من المهارات العامة في التطوير والترقي الوظيفي', matched: true }
    ]
  }
};

export const INITIAL_GRADUATE_TRACKS: GraduateTrackRecord[] = [
  {
    id: 'gt-surveying-1',
    graduateName: 'عمر بن عبدالرحمن الشمري',
    departmentId: 'surveying',
    specialization: 'دبلوم المساحة (خلاصة 24 خريج — 12 موظف)',
    enrollmentDate: '2024-09-01',
    graduationDate: '2026-06-15',
    gpaOrGrade: '4.65 / 5.00 (ممتاز)',
    employmentStatus: 'موظف',
    employerOrEntity: 'مكتب هندسي واستشارات مساحية',
    jobTitle: 'فني مساحة أول',
    selectedTrack: 'employment_job',
    trackCompatible: true,
    alignmentIndicators: [
      { criterion: 'تطابق المهارات التخصصية مع أوصاف الوظائف المعلنة', matched: true },
      { criterion: 'توافق المسمى الوظيفي المعلن مع مسمى البرنامج التدريبي', matched: true },
      { criterion: 'استيفاء الاعتمادات المهنية المطلوبة (الهيئة السعودية للمهندسين)', matched: true },
      { criterion: 'الخبرة العملية الميدانية واستخدام الدرون في التصوير المساحي', matched: false, note: 'تم إدراجه في التطوير' },
      { criterion: 'تنوع المهارات العامة (الكتابة الفنية، السلوك الوظيفي، مهارات التعلم)', matched: true }
    ],
    missingRequirementsTop3: [
      'التطبيق المتقدم للدرون (الدرون المساحي) في المساحة التصويرية',
      'زيادة ممارسة أجهزة GPS المساحية الحديثة',
      'الخبرة الميدانية المبكرة في مشاريع الطرق'
    ],
    suggestions: 'إضافة وحدات تطبيقية للدرون المساحي ضمن مقرر المساحة التصويرية (تم التنفيذ في سجل التعديلات).',
    recordedAt: '2026-10-20',
    updatedAt: '2026-11-10'
  },
  {
    id: 'gt-medical-2',
    graduateName: 'سلطان بن فهد الحربي',
    departmentId: 'medical',
    specialization: 'تقنية الأجهزة الطبية',
    enrollmentDate: '2024-09-01',
    graduationDate: '2026-06-20',
    gpaOrGrade: '4.40 / 5.00 (جيد جداً)',
    employmentStatus: 'مستمر بالدراسة',
    employerOrEntity: 'البرنامج التكميلي (تجسيري البكالوريوس)',
    jobTitle: 'متقدم لمرحلة البكالوريوس',
    selectedTrack: 'bachelor_continuation',
    trackCompatible: true,
    bachelorRequirementsStatus: 'مستوفية للاشتراطات',
    bachelorMissingDetails: 'مستوفٍ لجميع متطلبات التجسير الأكاديمي والمعادلة.',
    alignmentIndicators: TRACK_METADATA.bachelor_continuation.defaultIndicators,
    suggestions: 'تخصيص ورش تهيئة لاختبارات القبول الجامعي والتجسير الهندسي.',
    recordedAt: '2026-10-25',
    updatedAt: '2026-10-25'
  },
  {
    id: 'gt-software-3',
    graduateName: 'تركي بن خالد العنزي',
    departmentId: 'software',
    specialization: 'برمجيات الحاسب',
    enrollmentDate: '2024-02-01',
    graduationDate: '2026-05-30',
    gpaOrGrade: '4.80 / 5.00 (ممتاز)',
    employmentStatus: 'عمل حر',
    employerOrEntity: 'منصات تطوير الويب والتطبيقات المستقلة',
    jobTitle: 'مطور واجهات وتطبيقات مستقل',
    selectedTrack: 'self_employment',
    trackCompatible: true,
    alignmentIndicators: TRACK_METADATA.self_employment.defaultIndicators,
    missingRequirementsTop3: ['مهارات التسويق الرقمي للخدمات البرمجية', 'إدارة عقود العمل الحر'],
    suggestions: 'إضافة مشروع تخرج فعلي يحاكي متطلبات السوق ومنصات العمل الحر.',
    recordedAt: '2026-11-01',
    updatedAt: '2026-11-01'
  },
  {
    id: 'gt-civil-4',
    graduateName: 'ماجد بن عبدالله القحطاني',
    departmentId: 'civil',
    specialization: 'الإنشاءات المدنية',
    enrollmentDate: '2023-09-01',
    graduationDate: '2026-01-20',
    gpaOrGrade: '4.15 / 5.00 (جيد جداً)',
    employmentStatus: 'موظف',
    employerOrEntity: 'شركة مقاولات بنية تحتية',
    jobTitle: 'مشرف موقع ومراقب فني',
    selectedTrack: 'career_improvement',
    trackCompatible: true,
    alignmentIndicators: TRACK_METADATA.career_improvement.defaultIndicators,
    missingRequirementsTop3: ['مقرر متخصص في السلامة والصحة المهنية (OSHA)'],
    suggestions: 'تعزيز برامج السلامة المهنية المعتمدة لرفع فرص الترقية السريعة.',
    recordedAt: '2026-11-05',
    updatedAt: '2026-11-05'
  }
];
