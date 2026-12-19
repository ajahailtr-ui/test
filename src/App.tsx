import React, { useEffect, useState } from 'react';
import {
  Activity,
  ArrowLeft,
  ArrowUpRight,
  Award,
  BookOpen,
  Building2,
  CheckCircle2,
  ChevronLeft,
  ClipboardCheck,
  Code2,
  Compass,
  FileCheck2,
  GraduationCap,
  KeyRound,
  Layers,
  Lock,
  ShieldCheck,
  Sparkles,
  Users,
  X
} from 'lucide-react';
import heroBannerImg from './assets/images/engineering_hero_banner_1790360528856.jpg';
import { AuthScreen } from './components/auth/AuthScreen';
import { ErrorBoundary } from './components/common/ErrorBoundary';
import { Header } from './components/common/Header';
import { Logo } from './components/common/Logo';
import { AnalyticsOverview } from './components/dashboard/AnalyticsOverview';
import { DepartmentCard } from './components/dashboard/DepartmentCard';
import { EngineeringKpiComparisonPanel } from './components/dashboard/EngineeringKpiComparisonPanel';
import { EvaluationOperationsTab } from './components/dashboard/EvaluationOperationsTab';
import { TraineePromotionPanel } from './components/dashboard/TraineePromotionPanel';
import { UserAccountsTab } from './components/dashboard/UserAccountsTab';
import { DepartmentDetail } from './components/department/DepartmentDetail';
import { SplashScreen } from './components/splash/SplashScreen';
import { TraineePortal } from './components/trainee/TraineePortal';
import { AppProvider, useApp } from './context/AppContext';
import { ACADEMIC_TERM } from './data/initialData';
import { formatLevelLabel } from './utils/levels';
import {
  canAccessAllDepartments,
  getTrainerAllowedDepartments,
  isMohammedMorsyTrainer
} from './utils/permissions';

type AdminMainTab = 'exams_results' | 'promotions' | 'evaluation_ops' | 'user_accounts';
const ADMIN_MAIN_TAB_STORAGE_KEY = 'aja_admin_main_tab_v8';

const MainDashboard: React.FC = () => {
  const {
    currentUser,
    departments,
    activeDepartmentId,
    setActiveDepartmentId,
    courses,
    users,
    lastAutoPromotionNotice,
    clearAutoPromotionNotice
  } = useApp();

  const [adminMainTab, setAdminMainTab] = useState<AdminMainTab>(() => {
    try {
      const saved = localStorage.getItem(ADMIN_MAIN_TAB_STORAGE_KEY);
      if (
        saved === 'exams_results' ||
        saved === 'promotions' ||
        saved === 'evaluation_ops' ||
        saved === 'user_accounts'
      ) {
        return saved;
      }
    } catch {
      // ignore storage errors
    }
    return 'exams_results';
  });
  const [trainerOverviewMode, setTrainerOverviewMode] = useState<'departments' | 'kpi'>('departments');

  useEffect(() => {
    try {
      localStorage.setItem(ADMIN_MAIN_TAB_STORAGE_KEY, adminMainTab);
    } catch {
      // ignore storage errors
    }
  }, [adminMainTab]);

  const traineesCount = users.filter(u => u.role === 'trainee').length;

  // 1. Role: Trainee -> strictly sees ONLY their enrolled level
  if (currentUser.role === 'trainee') {
    return <TraineePortal />;
  }

  // 2. Role: Trainer -> multi-department trainers (like عبدالله العنزي or أحمد المراكبي) can pick from their allowed diplomas
  if (currentUser.role === 'trainer') {
    const allowedDeptIds = getTrainerAllowedDepartments(currentUser);
    const hasAllAccess = canAccessAllDepartments(currentUser);

    if (hasAllAccess || allowedDeptIds.length > 1) {
      if (activeDepartmentId !== null && allowedDeptIds.includes(activeDepartmentId)) {
        return (
          <DepartmentDetail
            departmentId={activeDepartmentId}
            onBack={() => setActiveDepartmentId(null)}
          />
        );
      }

      const visibleDepartments = hasAllAccess
        ? departments
        : departments.filter(d => allowedDeptIds.includes(d.id));

      return (
        <div className="space-y-8 max-w-7xl mx-auto" dir="rtl">
          <section className="rounded-3xl bg-[#FAF7F2] border border-[#DDD0C0] p-6 sm:p-8 shadow-md flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div className="space-y-2">
              <div className="inline-flex items-center gap-2 px-3 py-1 rounded-xl bg-[#EBF3EC] border border-[#C5DEC9] text-[#3A5A40] text-xs font-bold">
                <ShieldCheck className="w-4 h-4" />
                <span>
                  {isMohammedMorsyTrainer(currentUser)
                    ? `برمجيات الحاسب + المواد العامة غير التخصصية لكافة الأقسام • ${ACADEMIC_TERM}`
                    : hasAllAccess
                    ? `صلاحيات مدرب كاملة لجميع الدبلومات • ${ACADEMIC_TERM}`
                    : `الأقسام والتخصصات المسندة للمدرب • ${ACADEMIC_TERM}`}
                </span>
              </div>
              <h1 className="text-2xl sm:text-3xl font-black text-[#2B180D]">
                مرحباً أ. {currentUser.name}
              </h1>
              <p className="text-xs sm:text-sm text-[#6B5344] max-w-2xl leading-relaxed">
                {isMohammedMorsyTrainer(currentUser)
                  ? 'يمكنك الدخول إلى قسم برمجيات الحاسب لإدارة جميع مقرراته، أو الدخول إلى أي قسم آخر لإضافة وإدارة المواد العامة غير التخصصية واختباراتها.'
                  : `${currentUser.specialization || 'مدرب معتمد'} — يمكنك الدخول إلى أي قسم مسند لك أدناه لإدارة المقررات، إعداد الاختبارات، تصحيح الأسئلة المقالية، ومراجعة النتائج.`}
              </p>
            </div>
            <div className="flex items-center gap-3 shrink-0">
              <div className="px-4 py-3 rounded-2xl bg-white border border-[#E0D5C7] text-center">
                <div className="text-xl font-black text-[#8A5832] tabular-nums">{visibleDepartments.length}</div>
                <div className="text-[11px] font-bold text-[#6B5344]">أقسام متاحة</div>
              </div>
              <div className="px-4 py-3 rounded-2xl bg-white border border-[#E0D5C7] text-center">
                <div className="text-xl font-black text-[#3A5A40] tabular-nums">{traineesCount}</div>
                <div className="text-[11px] font-bold text-[#6B5344]">متدرب مقيد</div>
              </div>
            </div>
          </section>

          <section className="space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <h2 className="text-xl font-bold text-[#2B180D] flex items-center gap-2">
                <Building2 className="w-5 h-5 text-[#8A5832]" />
                <span>الأقسام والدبلومات المتاحة لصلاحياتك</span>
              </h2>
              {hasAllAccess ? (
                <div className="flex items-center gap-1 p-1 bg-[#EDE3D6] border border-[#D8C7B5] rounded-xl self-start sm:self-auto">
                  <button
                    type="button"
                    onClick={() => setTrainerOverviewMode('departments')}
                    className={`px-3 py-1.5 rounded-lg text-xs font-bold cursor-pointer transition-colors whitespace-nowrap shrink-0 ${
                      trainerOverviewMode === 'departments'
                        ? 'bg-[#3E2718] text-[#FAF7F2]'
                        : 'text-[#5A4234] hover:text-[#2B180D]'
                    }`}
                  >
                    الأقسام المتاحة
                  </button>
                  <button
                    type="button"
                    onClick={() => setTrainerOverviewMode('kpi')}
                    className={`px-3 py-1.5 rounded-lg text-xs font-bold cursor-pointer transition-colors whitespace-nowrap shrink-0 ${
                      trainerOverviewMode === 'kpi'
                        ? 'bg-[#3E2718] text-[#FAF7F2]'
                        : 'text-[#5A4234] hover:text-[#2B180D]'
                    }`}
                  >
                    مؤشرات KPI ومقارنة الأقسام
                  </button>
                </div>
              ) : (
                <span className="text-xs font-semibold px-3 py-1 rounded-xl bg-[#FAF7F2] border border-[#DDD0C0] text-[#7A6354]">
                  اضغط على أي قسم لإدارة اختباراته ونتائجه
                </span>
              )}
            </div>

            {hasAllAccess && trainerOverviewMode === 'kpi' ? (
              <EngineeringKpiComparisonPanel
                onOpenDepartment={deptId => setActiveDepartmentId(deptId)}
              />
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                {visibleDepartments.map(dept => (
                  <DepartmentCard
                    key={dept.id}
                    dept={dept}
                    onSelect={() => setActiveDepartmentId(dept.id)}
                  />
                ))}
              </div>
            )}
          </section>
        </div>
      );
    }

    const trainerDeptId = currentUser.departmentId || 'civil';
    return (
      <DepartmentDetail
        departmentId={trainerDeptId}
        onBack={() => {}}
      />
    );
  }

  // 3. Role: Admin -> if an active department is clicked, drill into it
  if (activeDepartmentId !== null) {
    return (
      <DepartmentDetail
        departmentId={activeDepartmentId}
        onBack={() => setActiveDepartmentId(null)}
      />
    );
  }

  // Admin Home View: Hero Banner -> Main Tabs (الاختبارات والنتائج | عمليات التقويم | حسابات المستخدمين)
  return (
    <div className="space-y-8 max-w-7xl mx-auto" dir="rtl">
      {/* Engineering Institute Hero Banner in Warm Nescafe Palette */}
      <section className="relative rounded-3xl overflow-hidden border border-[#D8C7B5] shadow-xl bg-[#2D1C12]">
        <div className="relative h-60 sm:h-72 md:h-80 w-full">
          <img
            src={heroBannerImg}
            alt="معهد أجا العالي للتدريب - التخصصات الهندسية"
            className="w-full h-full object-cover object-center filter brightness-85 contrast-105"
            referrerPolicy="no-referrer"
          />
          {/* Measured warm nescafe gradient scrim */}
          <div className="absolute inset-0 bg-gradient-to-t from-[#23150B] via-[#23150B]/60 to-transparent" />
          <div className="absolute inset-0 bg-radial-at-c from-transparent via-[#23150B]/30 to-[#23150B]" />

          {/* Banner Content */}
          <div className="absolute bottom-0 right-0 left-0 p-6 sm:p-8 flex flex-col justify-end">
            <div className="inline-flex items-center gap-2 px-3.5 py-1 rounded-lg bg-[#EFE6DC]/90 border border-[#D5C2AE] text-[#5C3A21] text-xs font-bold mb-3 w-fit shadow-xs backdrop-blur-sm">
              <Sparkles className="w-3.5 h-3.5 text-[#B87C40]" />
              <span>معهد أجا العالي للتدريب • {ACADEMIC_TERM}</span>
            </div>

            <h1 className="text-2xl sm:text-4xl font-black text-[#FDFBF7] tracking-tight leading-tight drop-shadow-sm">
              بيئة الاختبارات الرقمية الذكية
            </h1>

            <p className="text-xs sm:text-sm md:text-base text-[#EBE3D7] max-w-3xl mt-2 leading-relaxed">
              منظومة متقدمة لتصميم وتقييم الاختبارات في تخصصات
              <strong className="text-[#E2B77D] font-bold mx-1">الإنشاءات المدنية</strong>،
              <strong className="text-[#A3C9A8] font-bold mx-1">المساحة</strong>،
              <strong className="text-[#84B59F] font-bold mx-1">برمجيات الحاسب</strong>،
              <strong className="text-[#E29578] font-bold mx-1">الأجهزة الطبية</strong>، وقسم
              <strong className="text-[#F3D7B0] font-bold mx-1">التجسيري (المستوى التكميلي)</strong>
              وفق خطة {ACADEMIC_TERM}.
            </p>

            {/* Quick stats in hero */}
            <div className="flex flex-wrap items-center gap-4 mt-4 pt-3 border-t border-[#FFFFFF]/15 text-xs text-[#E5D7C7]">
              <div className="flex items-center gap-1.5">
                <Building2 className="w-4 h-4 text-[#E2B77D]" />
                <span>{departments.length} أقسام وتخصصات معتمدة</span>
              </div>
              <span className="text-[#BCAAA4]">·</span>
              <div className="flex items-center gap-1.5">
                <BookOpen className="w-4 h-4 text-[#A3C9A8]" />
                <span>{courses.length} مقرر تدريبي مسجل</span>
              </div>
              <span className="text-[#BCAAA4]">·</span>
              <div className="flex items-center gap-1.5">
                <Users className="w-4 h-4 text-[#E29578]" />
                <span>{traineesCount} متدرب مقيد</span>
              </div>
            </div>
          </div>
        </div>
      </section>

      {lastAutoPromotionNotice && (
        <div className="p-3.5 rounded-2xl bg-[#EBF3EC] border border-[#C5DEC9] text-[#2C4A32] text-xs font-bold flex items-center justify-between gap-3 shadow-xs">
          <div className="flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 text-[#3A5A40] shrink-0" />
            <span>
              ترقية تلقائية: تم ترحيل المتدرب «{lastAutoPromotionNotice.traineeName}» تلقائياً من{' '}
              {formatLevelLabel(lastAutoPromotionNotice.fromLevel)} إلى{' '}
              {formatLevelLabel(lastAutoPromotionNotice.toLevel)} بعد اجتياز مقررات مستواه.
            </span>
          </div>
          <button
            type="button"
            onClick={clearAutoPromotionNotice}
            className="p-1 rounded-lg hover:bg-[#DCEBDD] cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Main Admin Workspace Switcher: Exams | Trainee Promotions | Evaluation Ops | User Accounts */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-2 bg-[#EDE3D6] border border-[#DDD0C0] rounded-2xl shadow-xs">
        <div className="flex flex-wrap items-center gap-2 flex-1">
          <button
            type="button"
            onClick={() => setAdminMainTab('exams_results')}
            className={`flex-1 sm:flex-none px-4 py-3 rounded-xl text-sm font-black transition-all flex items-center justify-center gap-2 cursor-pointer ${
              adminMainTab === 'exams_results'
                ? 'bg-[#3E2718] text-[#FAF7F2] shadow-md'
                : 'bg-white/60 text-[#4B3425] hover:bg-white'
            }`}
          >
            <Award className={`w-4 h-4 ${adminMainTab === 'exams_results' ? 'text-[#E2B77D]' : 'text-[#8A5832]'}`} />
            <span>الاختبارات والنتائج</span>
          </button>

          <button
            type="button"
            onClick={() => setAdminMainTab('promotions')}
            className={`flex-1 sm:flex-none px-4 py-3 rounded-xl text-sm font-black transition-all flex items-center justify-center gap-2 cursor-pointer ${
              adminMainTab === 'promotions'
                ? 'bg-[#3E2718] text-[#FAF7F2] shadow-md'
                : 'bg-white/60 text-[#4B3425] hover:bg-white'
            }`}
          >
            <ArrowUpRight className={`w-4 h-4 ${adminMainTab === 'promotions' ? 'text-[#E2B77D]' : 'text-[#3A5A40]'}`} />
            <span>ترحيل ونقل المتدربين</span>
          </button>

          <button
            type="button"
            onClick={() => setAdminMainTab('evaluation_ops')}
            className={`flex-1 sm:flex-none px-4 py-3 rounded-xl text-sm font-black transition-all flex items-center justify-center gap-2 cursor-pointer ${
              adminMainTab === 'evaluation_ops'
                ? 'bg-[#3E2718] text-[#FAF7F2] shadow-md'
                : 'bg-white/60 text-[#4B3425] hover:bg-white'
            }`}
          >
            <ClipboardCheck className={`w-4 h-4 ${adminMainTab === 'evaluation_ops' ? 'text-[#E2B77D]' : 'text-[#3A5A40]'}`} />
            <span>عمليات التقويم</span>
          </button>
        </div>

        {/* Internal Password-Protected Tab: حسابات المستخدمين */}
        <button
          type="button"
          onClick={() => setAdminMainTab('user_accounts')}
          className={`px-4 py-3 rounded-xl text-xs font-bold transition-all flex items-center justify-center gap-2 cursor-pointer border ${
            adminMainTab === 'user_accounts'
              ? 'bg-[#8A5832] text-white border-[#6E4425] shadow-md'
              : 'bg-[#FAF7F2] text-[#4B3425] border-[#D8C7B5] hover:border-[#8A5832]'
          }`}
        >
          <Lock className={`w-3.5 h-3.5 ${adminMainTab === 'user_accounts' ? 'text-[#F3D7B0]' : 'text-[#8A5832]'}`} />
          <span>حسابات المستخدمين</span>
        </button>
      </div>

      {/* Main Tab 1: الاختبارات والنتائج (Sub-Tabs + Departments Grid) */}
      {adminMainTab === 'exams_results' && (
        <div className="space-y-10">
          <AnalyticsOverview onOpenDepartment={id => setActiveDepartmentId(id)} />

          {/* Main Engineering & Bridging Departments Section */}
          <section className="space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div>
                <h2 className="text-xl font-bold text-[#2B180D] flex items-center gap-2">
                  <Building2 className="w-5 h-5 text-[#8A5832]" />
                  <span>الأقسام التخصصية الرئيسية والقسم التجسيري التكميلي</span>
                </h2>
                <p className="text-xs text-[#6B5344] mt-0.5">
                  اضغط على أي قسم للدخول إلى أجزائه الداخلية (المتدربين، المستويات والمقررات وبناء الاختبارات، ملف المدرب، النتائج، والاختبار الشامل).
                </p>
              </div>

              <span className="text-xs font-semibold px-3 py-1 rounded-xl bg-[#FAF7F2] border border-[#DDD0C0] text-[#7A6354] w-fit shadow-xs">
                جميع الأقسام مهيأة بخطة {ACADEMIC_TERM}
              </span>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              {departments.map(dept => (
                <DepartmentCard
                  key={dept.id}
                  dept={dept}
                  onSelect={() => setActiveDepartmentId(dept.id)}
                />
              ))}
            </div>
          </section>
        </div>
      )}

      {/* Main Tab 2: ترحيل ونقل المتدربين */}
      {adminMainTab === 'promotions' && <TraineePromotionPanel />}

      {/* Main Tab 3: عمليات التقويم */}
      {adminMainTab === 'evaluation_ops' && (
        <EvaluationOperationsTab onOpenDepartment={id => setActiveDepartmentId(id)} />
      )}

      {/* Internal Tab: حسابات المستخدمين (Password-Protected) */}
      {adminMainTab === 'user_accounts' && <UserAccountsTab />}
    </div>
  );
};

const AppContent: React.FC = () => {
  const { currentScreen } = useApp();

  if (currentScreen === 'splash') {
    return <SplashScreen />;
  }

  if (currentScreen === 'auth') {
    return <AuthScreen />;
  }

  return (
    <div className="min-h-screen bg-[#F6F1EA] text-[#2C1D11] flex flex-col justify-between selection:bg-[#B87C40] selection:text-white">
      <Header />
      <main className="flex-1 px-4 sm:px-6 lg:px-8 py-6 md:py-8">
        <MainDashboard />
      </main>
      <footer className="px-6 py-5 border-t border-[#E5DACD] text-center text-xs text-[#7B6353] bg-[#FAF7F2]">
        <div className="max-w-7xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <Logo size="sm" showText={false} />
            <span className="text-[#3E2718] font-bold">معهد أجا العالي للتدريب • الإدارة العامة للمناهج والاختبارات</span>
          </div>
          <p>بيئة الاختبارات الرقمية الذكية © {new Date().getFullYear()} - جميع الحقوق محفوظة</p>
        </div>
      </footer>
    </div>
  );
};

export default function App() {
  return (
    <ErrorBoundary>
      <AppProvider>
        <AppContent />
      </AppProvider>
    </ErrorBoundary>
  );
}
