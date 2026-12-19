import React, { useEffect, useMemo, useState } from 'react';
import {
  Activity,
  ArrowRight,
  Award,
  BookOpen,
  Building2,
  Code2,
  Compass,
  GraduationCap,
  Layers,
  Sparkles,
  TrendingUp,
  Users
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { DepartmentId } from '../../types';
import { formatLevelLabel } from '../../utils/levels';
import {
  canAccessAllDepartments,
  canSwitchDepartments,
  filterCoursesForUser,
  isPortfolioVisibleToUser
} from '../../utils/permissions';
import { EvaluationTrainerPortfolioTab } from '../dashboard/evaluation/EvaluationTrainerPortfolioTab';
import { ComprehensiveExamTab } from './ComprehensiveExamTab';
import { DepartmentAdvancedKpisTab } from './DepartmentAdvancedKpisTab';
import { LevelsTab } from './LevelsTab';
import { ResultsTab } from './ResultsTab';
import { TraineesTab } from './TraineesTab';

interface DepartmentDetailProps {
  departmentId: DepartmentId;
  onBack: () => void;
}

export type InternalTab =
  | 'trainees'
  | 'levels'
  | 'trainer_portfolio'
  | 'results'
  | 'kpis'
  | 'comprehensive';
const DEPT_TAB_STORAGE_KEY = 'aja_dept_active_tab_v8';

export const DepartmentDetail: React.FC<DepartmentDetailProps> = ({
  departmentId,
  onBack
}) => {
  const { departments, courses, trainerPortfolios, currentUser } = useApp();
  const canViewTrainerPortfolio =
    currentUser.role === 'trainer' || currentUser.role === 'admin';

  const [activeTab, setActiveTab] = useState<InternalTab>(() => {
    try {
      const saved = localStorage.getItem(DEPT_TAB_STORAGE_KEY);
      if (saved === 'exams') {
        return 'levels';
      }
      if (
        saved === 'trainees' ||
        saved === 'levels' ||
        saved === 'results' ||
        saved === 'comprehensive'
      ) {
        return saved;
      }
      if (
        (saved === 'trainer_portfolio' || saved === 'kpis') &&
        canViewTrainerPortfolio
      ) {
        return saved;
      }
    } catch {
      // ignore storage errors
    }
    return 'levels';
  });

  useEffect(() => {
    if (
      (activeTab === 'trainer_portfolio' || activeTab === 'kpis') &&
      !canViewTrainerPortfolio
    ) {
      setActiveTab('levels');
    }
  }, [activeTab, canViewTrainerPortfolio]);

  useEffect(() => {
    try {
      localStorage.setItem(DEPT_TAB_STORAGE_KEY, activeTab);
    } catch {
      // ignore storage errors
    }
  }, [activeTab]);

  const deptCourses = useMemo(
    () =>
      filterCoursesForUser(
        currentUser,
        courses.filter(c => c.departmentId === departmentId)
      ).sort((a, b) => a.level - b.level || a.code.localeCompare(b.code)),
    [courses, departmentId, currentUser]
  );

  const [selectedPortfolioCourseCode, setSelectedPortfolioCourseCode] = useState<string>(
    () => deptCourses[0]?.code || ''
  );

  useEffect(() => {
    if (!deptCourses.some(c => c.code === selectedPortfolioCourseCode)) {
      setSelectedPortfolioCourseCode(deptCourses[0]?.code || '');
    }
  }, [deptCourses, selectedPortfolioCourseCode]);

  const selectedPortfolioCourse = useMemo(
    () => deptCourses.find(c => c.code === selectedPortfolioCourseCode) || deptCourses[0],
    [deptCourses, selectedPortfolioCourseCode]
  );

  const dept = departments.find(d => d.id === departmentId);
  if (!dept) return null;

  const getDeptIcon = (iconName: string) => {
    switch (iconName) {
      case 'Building2':
        return <Building2 className="w-6 h-6 text-[#E2B77D]" />;
      case 'Compass':
        return <Compass className="w-6 h-6 text-[#A3C9A8]" />;
      case 'Code2':
        return <Code2 className="w-6 h-6 text-[#84B59F]" />;
      case 'Activity':
        return <Activity className="w-6 h-6 text-[#E29578]" />;
      case 'GraduationCap':
        return <GraduationCap className="w-6 h-6 text-[#E2B77D]" />;
      default:
        return <Building2 className="w-6 h-6 text-[#E2B77D]" />;
    }
  };

  const tabs: { id: InternalTab; label: string; icon: React.ReactNode; badge?: string }[] = [
    {
      id: 'trainees',
      label: 'المتدربين',
      icon: <Users className="w-4 h-4" />
    },
    {
      id: 'levels',
      label:
        departmentId === 'bridging'
          ? 'المستوى التكميلي والمقررات والاختبارات'
          : 'المستويات والمقررات وبناء الاختبارات',
      icon: <Layers className="w-4 h-4" />
    },
    ...(canViewTrainerPortfolio
      ? [
          {
            id: 'trainer_portfolio' as InternalTab,
            label: 'ملف المدرب للمقررات',
            icon: <BookOpen className="w-4 h-4" />
          }
        ]
      : []),
    {
      id: 'results',
      label: 'النتائج والرسوم البيانية',
      icon: <Award className="w-4 h-4" />
    },
    ...(canViewTrainerPortfolio
      ? [
          {
            id: 'kpis' as InternalTab,
            label: 'مؤشرات الأداء المتقدمة',
            icon: <TrendingUp className="w-4 h-4" />
          }
        ]
      : []),
    {
      id: 'comprehensive',
      label: 'الاختبار الشامل المجمع',
      icon: <Sparkles className="w-4 h-4" />,
      badge: 'دمج ذكي'
    }
  ];

  return (
    <div className="space-y-6 max-w-7xl mx-auto" dir="rtl">
      {/* Department Custom Content Banner */}
      <section className="relative rounded-3xl overflow-hidden border border-[#D8C7B5] shadow-xl bg-[#2D1C12]">
        <div className="relative h-60 sm:h-72 md:h-80 w-full">
          <img
            src={dept.bannerUrl}
            alt={dept.name}
            className="w-full h-full object-cover object-center filter brightness-90 contrast-105"
            referrerPolicy="no-referrer"
          />
          {/* Deep warm nescafe gradient scrim */}
          <div className="absolute inset-0 bg-gradient-to-t from-[#23150B] via-[#23150B]/70 to-[#23150B]/20" />
          <div className={`absolute top-0 right-0 left-0 h-2 bg-gradient-to-r ${dept.accentColor}`} />

          {/* Banner Content overlay */}
          <div className="absolute inset-0 p-6 md:p-8 flex flex-col justify-between">
            {/* Top row: back button and institute tag */}
            <div className="flex items-center justify-between gap-4">
              {canSwitchDepartments(currentUser) ? (
                <button
                  onClick={onBack}
                  className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-xl bg-[#FAF7F2]/90 hover:bg-[#FFFFFF] border border-[#DDD0C0] text-xs text-[#3E2718] font-bold transition-all cursor-pointer backdrop-blur-md shadow-xs"
                >
                  <ArrowRight className="w-4 h-4 text-[#8A5832]" />
                  <span>
                    {currentUser.role === 'admin'
                      ? 'العودة لكافة الأقسام والرسوم المجمعة'
                      : canAccessAllDepartments(currentUser)
                      ? 'العودة لكافة الأقسام والتخصصات'
                      : 'التبديل بين الأقسام المسندة'}
                  </span>
                </button>
              ) : (
                <div />
              )}

              <span className="text-xs font-bold px-3.5 py-1.5 rounded-xl bg-[#EFE6DC]/90 backdrop-blur-md border border-[#DDCFC0] text-[#0F2A4A] shadow-xs">
                معهد أجا العالي للتدريب
              </span>
            </div>

            {/* Bottom details */}
            <div className="space-y-2">
              <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[#3E2718]/80 border border-[#8A5832]/40 text-[#FAF7F2] text-xs font-bold backdrop-blur-xs">
                {getDeptIcon(dept.iconName)}
                <span>كود القسم: <strong className="font-mono text-[#E2B77D]">{dept.code}</strong></span>
                <span>•</span>
                <span>مدرب القسم: <strong className="text-[#FDFBF7]">{dept.deptTrainer || dept.headOfDept}</strong></span>
              </div>

              <h1 className="text-2xl sm:text-3xl md:text-4xl font-black text-[#FDFBF7] tracking-tight leading-tight drop-shadow-sm">
                {dept.name}
              </h1>
              <div className="text-xs sm:text-sm text-[#E2B77D] font-medium font-sans">
                {dept.nameEn}
              </div>

              <p className="text-xs sm:text-sm text-[#EBE3D7] max-w-3xl leading-relaxed line-clamp-2">
                {dept.description}
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* 5 Internal Sections Tabs Bar */}
      <div className="flex p-1.5 bg-[#EDE3D6] border border-[#DDD0C0] rounded-2xl overflow-x-auto gap-1 shadow-xs">
        {tabs.map(tab => {
          const isActive = activeTab === tab.id;

          return (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id)}
              className={`flex-1 min-w-[130px] py-3 px-3 rounded-xl text-xs font-bold transition-all flex items-center justify-center gap-2 cursor-pointer whitespace-nowrap ${
                isActive
                  ? 'bg-[#3E2718] text-[#FAF7F2] shadow-md'
                  : 'text-[#6D5545] hover:text-[#2B180D] hover:bg-[#F2ECE3]'
              }`}
            >
              {tab.icon}
              <span>{tab.label}</span>
              {tab.badge && (
                <span
                  className={`text-[9px] px-1.5 py-0.5 rounded-full font-bold ${
                    isActive ? 'bg-[#5A3822] text-[#F3D7B0]' : 'bg-[#DDCFC0] text-[#5A3822]'
                  }`}
                >
                  {tab.badge}
                </span>
              )}
            </button>
          );
        })}
      </div>

      {/* Active Tab View */}
      <div className="min-h-[500px]">
        {activeTab === 'trainees' && <TraineesTab departmentId={departmentId} />}
        {activeTab === 'levels' && <LevelsTab departmentId={departmentId} />}
        {activeTab === 'trainer_portfolio' && canViewTrainerPortfolio && (
          <div className="space-y-5">
            {/* Course Selector Strip for Every Course in This Department */}
            <div className="bg-white border border-[#DDD0C0] rounded-3xl p-5 shadow-xs space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <div>
                  <h3 className="text-base font-black text-[#2B180D] flex items-center gap-2">
                    <BookOpen className="w-4 h-4 text-[#8A5832]" />
                    <span>ملف المدرب الكامل لكل مقرر دراسي في {dept.name}</span>
                  </h3>
                  <p className="text-xs text-[#6B5344] mt-0.5">
                    اختر أي مادة أو مقرر أدناه لاستعراض وتعديل وحفظ وطباعة النماذج الأربعة لملف المدرب الكامل (بطاقة المدرب، تحضير المحاضرات، استراتيجيات التدريب، المنهج التفصيلي).
                  </p>
                </div>
                <span className="text-xs font-bold text-[#8A5832] tabular-nums shrink-0">
                  إجمالي مقررات القسم: {deptCourses.length}
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-2.5 max-h-64 overflow-y-auto pl-1">
                {deptCourses.map(c => {
                  const isSelected = selectedPortfolioCourse?.code === c.code;
                  const countForCourse = trainerPortfolios.filter(
                    p =>
                      p.departmentId === departmentId &&
                      (p.courseCode || '').trim().toUpperCase() === c.code.trim().toUpperCase() &&
                      isPortfolioVisibleToUser(currentUser, p, courses)
                  ).length;

                  return (
                    <button
                      key={c.code}
                      type="button"
                      onClick={() => setSelectedPortfolioCourseCode(c.code)}
                      className={`text-right p-3 rounded-2xl border transition-all cursor-pointer flex flex-col justify-between gap-1.5 ${
                        isSelected
                          ? 'bg-[#3E2718] text-[#FAF7F2] border-[#3E2718] shadow-sm'
                          : 'bg-[#FAF7F2] text-[#2B180D] border-[#DDD0C0] hover:border-[#8A5832] hover:bg-white'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2 text-[11px]">
                        <span
                          className={`font-mono font-bold ${
                            isSelected ? 'text-[#E2B77D]' : 'text-[#8A5832]'
                          }`}
                        >
                          {c.code}
                        </span>
                        <span className={isSelected ? 'text-[#D8C7B5]' : 'text-[#7A6354]'}>
                          {formatLevelLabel(c.level)}
                        </span>
                      </div>
                      <div className="font-black text-xs leading-snug line-clamp-2">{c.nameAr}</div>
                      <div
                        className={`text-[11px] font-bold tabular-nums pt-1 border-t ${
                          isSelected
                            ? 'border-white/15 text-[#A3C9A8]'
                            : 'border-[#E6DACD] text-[#3A5A40]'
                        }`}
                      >
                        {countForCourse > 0
                          ? `${countForCourse} / 4 نماذج معبأة`
                          : '4 نماذج مصممة بانتظار التعبئة'}
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            {selectedPortfolioCourse ? (
              <EvaluationTrainerPortfolioTab
                scopedDepartmentId={departmentId}
                scopedCourse={selectedPortfolioCourse}
              />
            ) : (
              <div className="bg-white border border-[#DDD0C0] rounded-3xl p-8 text-center text-xs text-[#6B5344]">
                لا توجد مقررات مسجلة في هذا القسم حالياً.
              </div>
            )}
          </div>
        )}
        {activeTab === 'results' && <ResultsTab departmentId={departmentId} />}
        {activeTab === 'kpis' && canViewTrainerPortfolio && (
          <DepartmentAdvancedKpisTab departmentId={departmentId} />
        )}
        {activeTab === 'comprehensive' && <ComprehensiveExamTab departmentId={departmentId} />}
      </div>
    </div>
  );
};
