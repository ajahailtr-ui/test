import {
  DepartmentId,
  GraduateTrackKey,
  OfficialFormTemplateId,
  StakeholderFeedbackRecordType,
  TrainerPortfolioRecordType
} from '../types';

export type EvaluationModelBannerKey =
  | OfficialFormTemplateId
  | TrainerPortfolioRecordType
  | StakeholderFeedbackRecordType
  | GraduateTrackKey
  | 'guide-quality-procedural'
  | 'guide-exam-questions-mechanism'
  | 'guide-self-training-exams'
  | 'guide-official-forms-templates'
  | 'graduate_tracks_default';

interface BannerVisualTheme {
  modelLabel: string;
  bg1: string;
  bg2: string;
  bg3: string;
  accent: string;
  accentSoft: string;
  motif: string;
}

const DEPT_ACCENTS: Record<
  DepartmentId | 'all',
  { name: string; pillBg: string; dotColor: string }
> = {
  civil: { name: 'الإنشاءات المدنية', pillBg: '#C89D66', dotColor: '#F3D7B0' },
  surveying: { name: 'المساحة', pillBg: '#588157', dotColor: '#A3C9A8' },
  software: { name: 'برمجيات الحاسب', pillBg: '#2A6F97', dotColor: '#8ECAE6' },
  medical: { name: 'الأجهزة الطبية', pillBg: '#A63446', dotColor: '#F4A29E' },
  bridging: { name: 'الأجهزة الطبية · التجسيري', pillBg: '#B87C40', dotColor: '#E2B77D' },
  all: { name: 'معايير المعهد الشاملة', pillBg: '#8A5832', dotColor: '#E2B77D' }
};

const MODEL_THEMES: Record<EvaluationModelBannerKey, BannerVisualTheme> = {
  // 10 Official Forms
  trainer_observation_100: {
    modelLabel: 'بطاقة الملاحظة الحضورية (100 درجة)',
    bg1: '#2A160B',
    bg2: '#552E17',
    bg3: '#8A4F29',
    accent: '#E2B77D',
    accentSoft: 'rgba(226,183,125,0.22)',
    motif: `
      <circle cx="135" cy="105" r="58" fill="none" stroke="rgba(226,183,125,0.32)" stroke-width="3" stroke-dasharray="10 6" />
      <circle cx="135" cy="105" r="42" fill="none" stroke="rgba(226,183,125,0.5)" stroke-width="2" />
      <path d="M 118 106 L 130 118 L 154 90" fill="none" stroke="#E2B77D" stroke-width="4" stroke-linecap="round" stroke-linejoin="round" />
      <rect x="115" y="34" width="40" height="8" rx="4" fill="rgba(226,183,125,0.45)" />
    `
  },
  committee_exam_alignment_review: {
    modelLabel: 'تقرير اللجان لمراجعة توافق الأسئلة',
    bg1: '#0E1A32',
    bg2: '#1A3461',
    bg3: '#274E8E',
    accent: '#93C5FD',
    accentSoft: 'rgba(147,197,253,0.22)',
    motif: `
      <rect x="75" y="45" width="46" height="46" rx="8" fill="none" stroke="rgba(147,197,253,0.38)" stroke-width="2" />
      <rect x="133" y="45" width="46" height="46" rx="8" fill="none" stroke="rgba(147,197,253,0.28)" stroke-width="2" />
      <rect x="75" y="103" width="46" height="46" rx="8" fill="none" stroke="rgba(147,197,253,0.28)" stroke-width="2" />
      <rect x="133" y="103" width="46" height="46" rx="8" fill="rgba(147,197,253,0.16)" stroke="#93C5FD" stroke-width="2" />
      <path d="M 88 68 L 96 76 L 110 60" fill="none" stroke="#93C5FD" stroke-width="2.5" stroke-linecap="round" />
      <path d="M 146 126 L 154 134 L 168 118" fill="none" stroke="#93C5FD" stroke-width="2.5" stroke-linecap="round" />
    `
  },
  results_analysis_report: {
    modelLabel: 'تقرير تحليل نتائج المتدربين',
    bg1: '#0C2418',
    bg2: '#17442E',
    bg3: '#266947',
    accent: '#86EFAC',
    accentSoft: 'rgba(134,239,172,0.22)',
    motif: `
      <rect x="72" y="115" width="18" height="44" rx="4" fill="rgba(134,239,172,0.3)" />
      <rect x="98" y="88" width="18" height="71" rx="4" fill="rgba(134,239,172,0.48)" />
      <rect x="124" y="62" width="18" height="97" rx="4" fill="rgba(134,239,172,0.68)" />
      <rect x="150" y="96" width="18" height="63" rx="4" fill="rgba(134,239,172,0.4)" />
      <path d="M 68 104 Q 108 42 175 74" fill="none" stroke="#86EFAC" stroke-width="2.5" stroke-dasharray="4 4" />
    `
  },
  improvement_plans_follow_up: {
    modelLabel: 'التوصيات وخطط التحسين والمتابعة',
    bg1: '#2C1B07',
    bg2: '#5B390F',
    bg3: '#8F5B17',
    accent: '#FCD34D',
    accentSoft: 'rgba(252,211,77,0.24)',
    motif: `
      <path d="M 66 150 L 96 150 L 96 125 L 126 125 L 126 100 L 156 100 L 156 75 L 184 75" fill="none" stroke="rgba(252,211,77,0.55)" stroke-width="3" stroke-linejoin="round" />
      <path d="M 85 110 L 165 55" fill="none" stroke="#FCD34D" stroke-width="2.5" stroke-linecap="round" />
      <polygon points="170,51 156,53 163,64" fill="#FCD34D" />
    `
  },
  internal_audit_report: {
    modelLabel: 'تقرير لجنة المراجعة الداخلية والتدقيق',
    bg1: '#18181B',
    bg2: '#33312E',
    bg3: '#57534E',
    accent: '#FDBA74',
    accentSoft: 'rgba(253,186,116,0.22)',
    motif: `
      <circle cx="122" cy="95" r="40" fill="rgba(253,186,116,0.1)" stroke="#FDBA74" stroke-width="3" />
      <line x1="150" y1="124" x2="180" y2="154" stroke="#FDBA74" stroke-width="6" stroke-linecap="round" />
      <path d="M 107 95 L 117 105 L 138 83" fill="none" stroke="#FDBA74" stroke-width="3" stroke-linecap="round" />
    `
  },
  periodic_update_plan: {
    modelLabel: 'خطة التحديث المنتظم (Q1-Q4)',
    bg1: '#0A2326',
    bg2: '#114247',
    bg3: '#18636A',
    accent: '#5EEAD4',
    accentSoft: 'rgba(94,234,212,0.22)',
    motif: `
      <path d="M 125 46 A 54 54 0 0 1 179 100" fill="none" stroke="#5EEAD4" stroke-width="4" stroke-linecap="round" />
      <path d="M 179 100 A 54 54 0 0 1 125 154" fill="none" stroke="rgba(94,234,212,0.55)" stroke-width="4" stroke-linecap="round" />
      <path d="M 125 154 A 54 54 0 0 1 71 100" fill="none" stroke="rgba(94,234,212,0.35)" stroke-width="4" stroke-linecap="round" />
      <path d="M 71 100 A 54 54 0 0 1 125 46" fill="none" stroke="rgba(94,234,212,0.75)" stroke-width="4" stroke-linecap="round" />
      <text x="125" y="105" font-family="monospace" font-size="14" font-weight="900" fill="#5EEAD4" text-anchor="middle">Q1-Q4</text>
    `
  },
  honesty_justice_arbitration: {
    modelLabel: 'الصدق والعدالة وتحكيم الأسئلة',
    bg1: '#290B13',
    bg2: '#541526',
    bg3: '#881D3A',
    accent: '#FDA4AF',
    accentSoft: 'rgba(253,164,175,0.22)',
    motif: `
      <line x1="125" y1="45" x2="125" y2="152" stroke="#FDA4AF" stroke-width="3" stroke-linecap="round" />
      <line x1="78" y1="70" x2="172" y2="70" stroke="#FDA4AF" stroke-width="3" stroke-linecap="round" />
      <path d="M 78 70 L 62 110 L 94 110 Z" fill="rgba(253,164,175,0.22)" stroke="#FDA4AF" stroke-width="2" />
      <path d="M 172 70 L 156 110 L 188 110 Z" fill="rgba(253,164,175,0.22)" stroke="#FDA4AF" stroke-width="2" />
      <line x1="95" y1="152" x2="155" y2="152" stroke="#FDA4AF" stroke-width="4" stroke-linecap="round" />
    `
  },
  department_council_minutes: {
    modelLabel: 'محضر اجتماع مجلس القسم',
    bg1: '#23150B',
    bg2: '#462A16',
    bg3: '#6E4223',
    accent: '#FDE68A',
    accentSoft: 'rgba(253,230,138,0.22)',
    motif: `
      <ellipse cx="125" cy="100" rx="54" ry="30" fill="rgba(253,230,138,0.1)" stroke="rgba(253,230,138,0.48)" stroke-width="2" />
      <circle cx="125" cy="54" r="9" fill="#FDE68A" />
      <circle cx="72" cy="80" r="7" fill="rgba(253,230,138,0.75)" />
      <circle cx="178" cy="80" r="7" fill="rgba(253,230,138,0.75)" />
      <circle cx="72" cy="120" r="7" fill="rgba(253,230,138,0.75)" />
      <circle cx="178" cy="120" r="7" fill="rgba(253,230,138,0.75)" />
      <circle cx="125" cy="146" r="7" fill="rgba(253,230,138,0.75)" />
    `
  },
  assessment_committee_minutes: {
    modelLabel: 'محضر لجنة القياس والتقييم',
    bg1: '#0A1633',
    bg2: '#172E66',
    bg3: '#1E40AF',
    accent: '#BFDBFE',
    accentSoft: 'rgba(191,219,254,0.22)',
    motif: `
      <rect x="85" y="42" width="80" height="106" rx="10" fill="rgba(191,219,254,0.1)" stroke="rgba(191,219,254,0.45)" stroke-width="2" />
      <line x1="100" y1="68" x2="150" y2="68" stroke="#BFDBFE" stroke-width="2.5" stroke-linecap="round" />
      <line x1="100" y1="88" x2="150" y2="88" stroke="rgba(191,219,254,0.65)" stroke-width="2" stroke-linecap="round" />
      <circle cx="148" cy="128" r="18" fill="rgba(191,219,254,0.25)" stroke="#BFDBFE" stroke-width="2" />
      <path d="M 140 128 L 146 134 L 157 122" fill="none" stroke="#BFDBFE" stroke-width="2.5" stroke-linecap="round" />
    `
  },
  comprehensive_tools_alignment: {
    modelLabel: 'مصفوفة المواءمة وتقييم الأداء الشامل',
    bg1: '#231029',
    bg2: '#461F54',
    bg3: '#6B2E82',
    accent: '#E9D5FF',
    accentSoft: 'rgba(233,213,255,0.22)',
    motif: `
      <polygon points="125,44 178,100 125,156 72,100" fill="rgba(233,213,255,0.12)" stroke="rgba(233,213,255,0.5)" stroke-width="2" />
      <polygon points="125,66 156,100 125,134 94,100" fill="rgba(233,213,255,0.18)" stroke="#E9D5FF" stroke-width="2" />
      <line x1="125" y1="44" x2="125" y2="156" stroke="rgba(233,213,255,0.35)" stroke-width="1.5" />
      <line x1="72" y1="100" x2="178" y2="100" stroke="rgba(233,213,255,0.35)" stroke-width="1.5" />
    `
  },

  // 4 Official Guides
  'guide-quality-procedural': {
    modelLabel: 'الدليل الإجرائي لضمان جودة القياس والتقويم',
    bg1: '#1E2419',
    bg2: '#37422D',
    bg3: '#4F6041',
    accent: '#D9F99D',
    accentSoft: 'rgba(217,249,157,0.22)',
    motif: `
      <path d="M 78 55 L 125 68 L 172 55 L 172 138 L 125 151 L 78 138 Z" fill="rgba(217,249,157,0.12)" stroke="#D9F99D" stroke-width="2" />
      <line x1="125" y1="68" x2="125" y2="151" stroke="#D9F99D" stroke-width="2" />
    `
  },
  'guide-exam-questions-mechanism': {
    modelLabel: 'آلية وضع أسئلة الاختبارات (12 معياراً)',
    bg1: '#0D2136',
    bg2: '#173A5E',
    bg3: '#215487',
    accent: '#7DD3FC',
    accentSoft: 'rgba(125,211,252,0.22)',
    motif: `
      <circle cx="95" cy="70" r="14" fill="rgba(125,211,252,0.2)" stroke="#7DD3FC" stroke-width="2" />
      <circle cx="155" cy="70" r="14" fill="rgba(125,211,252,0.2)" stroke="#7DD3FC" stroke-width="2" />
      <circle cx="125" cy="128" r="18" fill="rgba(125,211,252,0.28)" stroke="#7DD3FC" stroke-width="2.5" />
      <line x1="106" y1="81" x2="118" y2="112" stroke="#7DD3FC" stroke-width="2" />
      <line x1="144" y1="81" x2="132" y2="112" stroke="#7DD3FC" stroke-width="2" />
    `
  },
  'guide-self-training-exams': {
    modelLabel: 'دليل اختبارات التدريب الذاتي الإلكتروني',
    bg1: '#0C252C',
    bg2: '#14424E',
    bg3: '#1D6071',
    accent: '#67E8F9',
    accentSoft: 'rgba(103,232,249,0.22)',
    motif: `
      <rect x="74" y="54" width="102" height="68" rx="8" fill="rgba(103,232,249,0.12)" stroke="#67E8F9" stroke-width="2.5" />
      <line x1="105" y1="140" x2="145" y2="140" stroke="#67E8F9" stroke-width="3" stroke-linecap="round" />
      <line x1="125" y1="122" x2="125" y2="140" stroke="#67E8F9" stroke-width="3" />
      <path d="M 105 88 L 118 100 L 144 74" fill="none" stroke="#67E8F9" stroke-width="3" stroke-linecap="round" />
    `
  },
  'guide-official-forms-templates': {
    modelLabel: 'قوالب وترويسات النماذج الرسمية المعتمدة',
    bg1: '#24180F',
    bg2: '#462F1E',
    bg3: '#6E4A2F',
    accent: '#F5D0A9',
    accentSoft: 'rgba(245,208,169,0.22)',
    motif: `
      <rect x="78" y="48" width="66" height="86" rx="8" fill="rgba(245,208,169,0.12)" stroke="rgba(245,208,169,0.5)" stroke-width="2" />
      <rect x="104" y="64" width="66" height="86" rx="8" fill="rgba(245,208,169,0.2)" stroke="#F5D0A9" stroke-width="2" />
    `
  },

  // 4 Trainer Portfolio Models
  trainer_card: {
    modelLabel: 'بطاقة المدرب وتوصيف المقرر وتوزيع الدرجات',
    bg1: '#26150B',
    bg2: '#4D2B16',
    bg3: '#7C4825',
    accent: '#E2B77D',
    accentSoft: 'rgba(226,183,125,0.22)',
    motif: `
      <rect x="68" y="54" width="116" height="86" rx="12" fill="rgba(226,183,125,0.12)" stroke="#E2B77D" stroke-width="2" />
      <circle cx="154" cy="84" r="14" fill="rgba(226,183,125,0.3)" stroke="#E2B77D" stroke-width="2" />
      <line x1="82" y1="80" x2="128" y2="80" stroke="#E2B77D" stroke-width="3" stroke-linecap="round" />
      <line x1="82" y1="100" x2="122" y2="100" stroke="rgba(226,183,125,0.65)" stroke-width="2" stroke-linecap="round" />
      <line x1="82" y1="118" x2="168" y2="118" stroke="rgba(226,183,125,0.45)" stroke-width="2" stroke-linecap="round" />
    `
  },
  lecture_prep: {
    modelLabel: 'تحضير المحاضرات وسجل الحضور (8 أسابيع)',
    bg1: '#0F261A',
    bg2: '#1C4730',
    bg3: '#2B6B49',
    accent: '#A7F3D0',
    accentSoft: 'rgba(167,243,208,0.22)',
    motif: `
      <rect x="68" y="52" width="114" height="90" rx="10" fill="rgba(167,243,208,0.1)" stroke="#A7F3D0" stroke-width="2" />
      <line x1="68" y1="74" x2="182" y2="74" stroke="#A7F3D0" stroke-width="2" />
      <circle cx="90" cy="94" r="5" fill="#A7F3D0" />
      <circle cx="114" cy="94" r="5" fill="#A7F3D0" />
      <circle cx="138" cy="94" r="5" fill="#A7F3D0" />
      <circle cx="162" cy="94" r="5" fill="rgba(167,243,208,0.4)" />
      <circle cx="90" cy="118" r="5" fill="#A7F3D0" />
      <circle cx="114" cy="118" r="5" fill="#A7F3D0" />
      <circle cx="138" cy="118" r="5" fill="rgba(167,243,208,0.4)" />
      <circle cx="162" cy="118" r="5" fill="#A7F3D0" />
    `
  },
  training_strategies: {
    modelLabel: 'نموذج تحديد استراتيجيات التدريب (14×6)',
    bg1: '#0C1E3A',
    bg2: '#15366B',
    bg3: '#1E4EA0',
    accent: '#93C5FD',
    accentSoft: 'rgba(147,197,253,0.22)',
    motif: `
      <circle cx="125" cy="98" r="14" fill="#93C5FD" />
      <circle cx="76" cy="64" r="8" fill="rgba(147,197,253,0.75)" />
      <circle cx="174" cy="64" r="8" fill="rgba(147,197,253,0.75)" />
      <circle cx="76" cy="132" r="8" fill="rgba(147,197,253,0.75)" />
      <circle cx="174" cy="132" r="8" fill="rgba(147,197,253,0.75)" />
      <line x1="84" y1="68" x2="114" y2="90" stroke="#93C5FD" stroke-width="2" />
      <line x1="166" y1="68" x2="136" y2="90" stroke="#93C5FD" stroke-width="2" />
      <line x1="84" y1="128" x2="114" y2="106" stroke="#93C5FD" stroke-width="2" />
      <line x1="166" y1="128" x2="136" y2="106" stroke="#93C5FD" stroke-width="2" />
    `
  },
  course_syllabus: {
    modelLabel: 'الوصف والمنهج التفصيلي النظري والعملي',
    bg1: '#2B0D16',
    bg2: '#52182A',
    bg3: '#7F2541',
    accent: '#FBCFE8',
    accentSoft: 'rgba(251,207,232,0.22)',
    motif: `
      <path d="M 65 98 L 95 98 L 110 60 L 125 135 L 140 76 L 152 104 L 165 98 L 195 98" fill="none" stroke="#FBCFE8" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" />
      <rect x="65" y="48" width="130" height="100" rx="10" fill="none" stroke="rgba(251,207,232,0.35)" stroke-width="1.5" />
    `
  },

  // 3 Stakeholder Feedback Models
  trainee_notes_analysis: {
    modelLabel: 'تحليل ملاحظات المتدربين الدورية',
    bg1: '#2D1A0B',
    bg2: '#5D3616',
    bg3: '#945622',
    accent: '#FDBA74',
    accentSoft: 'rgba(253,186,116,0.22)',
    motif: `
      <path d="M 70 54 H 150 A 10 10 0 0 1 160 64 V 104 A 10 10 0 0 1 150 114 H 106 L 84 134 V 114 H 70 A 10 10 0 0 1 60 104 V 64 A 10 10 0 0 1 70 54 Z" fill="rgba(253,186,116,0.16)" stroke="#FDBA74" stroke-width="2" />
      <circle cx="92" cy="84" r="4" fill="#FDBA74" />
      <circle cx="110" cy="84" r="4" fill="#FDBA74" />
      <circle cx="128" cy="84" r="4" fill="#FDBA74" />
    `
  },
  employer_notes_summary: {
    modelLabel: 'ملاحظات أصحاب العمل وسوق العمل',
    bg1: '#12202E',
    bg2: '#223B54',
    bg3: '#34587D',
    accent: '#BAE6FD',
    accentSoft: 'rgba(186,230,253,0.22)',
    motif: `
      <rect x="72" y="76" width="32" height="72" rx="4" fill="rgba(186,230,253,0.16)" stroke="#BAE6FD" stroke-width="2" />
      <rect x="112" y="52" width="40" height="96" rx="4" fill="rgba(186,230,253,0.25)" stroke="#BAE6FD" stroke-width="2" />
      <rect x="160" y="92" width="24" height="56" rx="4" fill="rgba(186,230,253,0.16)" stroke="#BAE6FD" stroke-width="2" />
    `
  },
  modification_decision_log: {
    modelLabel: 'قرارات التعديل وسجل التنفيذ المعتمد',
    bg1: '#172515',
    bg2: '#2B4727',
    bg3: '#416B3B',
    accent: '#BEF264',
    accentSoft: 'rgba(190,242,100,0.22)',
    motif: `
      <circle cx="88" cy="64" r="10" fill="#BEF264" />
      <circle cx="88" cy="134" r="10" fill="rgba(190,242,100,0.65)" />
      <circle cx="158" cy="99" r="12" fill="none" stroke="#BEF264" stroke-width="3" />
      <path d="M 88 74 V 124 M 88 99 H 146" fill="none" stroke="#BEF264" stroke-width="3" />
    `
  },

  // Graduate Tracks
  bachelor_continuation: {
    modelLabel: 'مسار استكمال البكالوريوس والتجسير',
    bg1: '#161438',
    bg2: '#2B286E',
    bg3: '#433EA8',
    accent: '#C7D2FE',
    accentSoft: 'rgba(199,210,254,0.22)',
    motif: `
      <polygon points="125,52 178,80 125,108 72,80" fill="rgba(199,210,254,0.22)" stroke="#C7D2FE" stroke-width="2" />
      <path d="M 90 92 V 124 Q 125 144 160 124 V 92" fill="none" stroke="#C7D2FE" stroke-width="2.5" />
    `
  },
  employment_job: {
    modelLabel: 'مسار الحصول على وظيفة وسوق العمل',
    bg1: '#0D261D',
    bg2: '#174837',
    bg3: '#246D53',
    accent: '#6EE7B7',
    accentSoft: 'rgba(110,231,183,0.22)',
    motif: `
      <rect x="74" y="68" width="102" height="72" rx="10" fill="rgba(110,231,183,0.16)" stroke="#6EE7B7" stroke-width="2" />
      <path d="M 105 68 V 56 A 6 6 0 0 1 111 50 H 139 A 6 6 0 0 1 145 56 V 68" fill="none" stroke="#6EE7B7" stroke-width="2.5" />
      <line x1="74" y1="98" x2="176" y2="98" stroke="#6EE7B7" stroke-width="2" />
    `
  },
  self_employment: {
    modelLabel: 'مسار العمل الحر والمشاريع الخاصة',
    bg1: '#2B170B',
    bg2: '#593017',
    bg3: '#8A4A23',
    accent: '#FED7AA',
    accentSoft: 'rgba(254,215,170,0.22)',
    motif: `
      <circle cx="125" cy="98" r="46" fill="none" stroke="rgba(254,215,170,0.38)" stroke-width="2" stroke-dasharray="6 4" />
      <polygon points="125,62 142,102 125,134 108,102" fill="rgba(254,215,170,0.25)" stroke="#FED7AA" stroke-width="2" />
    `
  },
  career_improvement: {
    modelLabel: 'مسار التحسين الوظيفي والترقيات',
    bg1: '#2A0E1B',
    bg2: '#541B36',
    bg3: '#832954',
    accent: '#F9A8D4',
    accentSoft: 'rgba(249,168,212,0.22)',
    motif: `
      <path d="M 85 128 L 125 90 L 165 128" fill="none" stroke="rgba(249,168,212,0.55)" stroke-width="4" stroke-linecap="round" stroke-linejoin="round" />
      <path d="M 85 96 L 125 58 L 165 96" fill="none" stroke="#F9A8D4" stroke-width="4" stroke-linecap="round" stroke-linejoin="round" />
    `
  },
  graduate_tracks_default: {
    modelLabel: 'تحديد مسارات وملاحظات الخريجين',
    bg1: '#1C1917',
    bg2: '#3B3028',
    bg3: '#5E493A',
    accent: '#E2B77D',
    accentSoft: 'rgba(226,183,125,0.22)',
    motif: `
      <circle cx="125" cy="98" r="46" fill="none" stroke="#E2B77D" stroke-width="2" />
      <path d="M 98 112 L 125 66 L 152 112 Z" fill="rgba(226,183,125,0.22)" stroke="#E2B77D" stroke-width="2" />
    `
  }
};

export interface EvaluationBannerParams {
  modelKey: EvaluationModelBannerKey;
  title: string;
  subtitle?: string;
  indicatorCode?: string;
  departmentId?: DepartmentId | 'all';
}

function escapeXml(str: string): string {
  return (str || '').replace(/[<>&"']/g, ch => {
    if (ch === '<') return '&lt;';
    if (ch === '>') return '&gt;';
    if (ch === '&') return '&amp;';
    if (ch === '"') return '&quot;';
    return '&#39;';
  });
}

function truncateText(text: string, maxLen: number): string {
  if (!text) return '';
  return text.length > maxLen ? `${text.slice(0, maxLen - 1)}…` : text;
}

export function generateEvaluationModelBanner({
  modelKey,
  title,
  subtitle = '',
  indicatorCode = '5.3.1 & 5.3.2',
  departmentId = 'all'
}: EvaluationBannerParams): string {
  const theme = MODEL_THEMES[modelKey] || MODEL_THEMES.trainer_observation_100;
  const deptInfo = DEPT_ACCENTS[departmentId] || DEPT_ACCENTS.all;

  const safeTitle = escapeXml(truncateText(title || theme.modelLabel, 68));
  const safeSub = escapeXml(truncateText(subtitle || theme.modelLabel, 78));
  const safeDept = escapeXml(deptInfo.name);
  const safeCode = escapeXml(indicatorCode);
  const safeModelLabel = escapeXml(theme.modelLabel);

  const gradId = `evGrad_${modelKey}`;
  const patId = `evGrid_${modelKey}`;

  const svg = `
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 920 190" width="100%" height="100%">
  <defs>
    <linearGradient id="${gradId}" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="${theme.bg1}" />
      <stop offset="55%" stop-color="${theme.bg2}" />
      <stop offset="100%" stop-color="${theme.bg3}" />
    </linearGradient>
    <pattern id="${patId}" width="32" height="32" patternUnits="userSpaceOnUse">
      <path d="M 32 0 L 0 0 0 32" fill="none" stroke="rgba(255,255,255,0.05)" stroke-width="1"/>
    </pattern>
  </defs>

  <rect width="920" height="190" rx="18" fill="url(#${gradId})" />
  <rect width="920" height="190" rx="18" fill="url(#${patId})" />
  <rect width="920" height="5" fill="${theme.accent}" />

  <!-- Decorative Visual Identity Emblem (Left Side in RTL) -->
  <g transform="translate(15, 0)">
    <circle cx="125" cy="96" r="76" fill="${theme.accentSoft}" opacity="0.35" />
    ${theme.motif}
  </g>

  <!-- Right Side Typographic Hierarchy (RTL) -->
  <g transform="translate(0, 0)">
    <!-- Model Category & Department Accent Header -->
    <rect x="650" y="24" width="236" height="26" rx="13" fill="rgba(255,255,255,0.12)" stroke="rgba(255,255,255,0.22)" stroke-width="1" />
    <circle cx="870" cy="37" r="4.5" fill="${deptInfo.dotColor}" />
    <text x="858" y="41" font-family="'Cairo', 'IBM Plex Sans Arabic', sans-serif" font-size="11" font-weight="800" fill="#FAF7F2" text-anchor="end">
      ${safeDept}
    </text>

    <rect x="440" y="24" width="198" height="26" rx="13" fill="rgba(0,0,0,0.32)" stroke="rgba(255,255,255,0.15)" stroke-width="1" />
    <text x="539" y="41" font-family="'Cairo', 'IBM Plex Sans Arabic', sans-serif" font-size="10.5" font-weight="700" fill="${theme.accent}" text-anchor="middle">
      مؤشر ${safeCode}
    </text>

    <!-- Primary Form Title -->
    <text x="886" y="88" font-family="'Cairo', 'IBM Plex Sans Arabic', sans-serif" font-size="22" font-weight="900" fill="#FFFFFF" text-anchor="end">
      ${safeTitle}
    </text>

    <!-- Visual Identity Subtitle -->
    <text x="886" y="118" font-family="'Cairo', 'IBM Plex Sans Arabic', sans-serif" font-size="12.5" font-weight="600" fill="${theme.accent}" text-anchor="end">
      ${safeSub}
    </text>

    <!-- Footer Stamp -->
    <line x1="280" y1="142" x2="886" y2="142" stroke="rgba(255,255,255,0.16)" stroke-width="1" />
    <text x="886" y="164" font-family="'Cairo', 'IBM Plex Sans Arabic', sans-serif" font-size="10.5" font-weight="700" fill="rgba(255,255,255,0.78)" text-anchor="end">
      معهد أجا العالي للتدريب · ${safeModelLabel}
    </text>
  </g>
</svg>
`.trim();

  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
}
