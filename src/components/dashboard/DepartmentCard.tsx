import React from 'react';
import {
  Activity,
  ArrowLeft,
  Building2,
  Code2,
  Compass,
  FileCheck2,
  GraduationCap,
  Layers,
  Sparkles,
  Users
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { DepartmentInfo } from '../../data/initialData';
import { filterCoursesForUser, isExamVisibleToUser } from '../../utils/permissions';

interface DepartmentCardProps {
  dept: DepartmentInfo;
  onSelect: () => void;
}

export const DepartmentCard: React.FC<DepartmentCardProps> = ({ dept, onSelect }) => {
  const { exams, courses, users, currentUser } = useApp();

  const deptExams = exams.filter(
    e => e.departmentId === dept.id && isExamVisibleToUser(currentUser, e, courses)
  );
  const deptCourses = filterCoursesForUser(
    currentUser,
    courses.filter(c => c.departmentId === dept.id)
  );
  const deptTrainees = users.filter(u => u.role === 'trainee' && u.departmentId === dept.id);

  const getDeptIcon = (iconName: string) => {
    switch (iconName) {
      case 'Building2':
        return <Building2 className="w-5 h-5 text-[#B87C40]" />;
      case 'Compass':
        return <Compass className="w-5 h-5 text-[#588157]" />;
      case 'Code2':
        return <Code2 className="w-5 h-5 text-[#3A5A40]" />;
      case 'Activity':
        return <Activity className="w-5 h-5 text-[#A24838]" />;
      case 'GraduationCap':
        return <GraduationCap className="w-5 h-5 text-[#8A5832]" />;
      default:
        return <Building2 className="w-5 h-5 text-[#B87C40]" />;
    }
  };

  return (
    <div
      onClick={onSelect}
      className="group relative bg-[#FAF7F2] hover:bg-[#FFFFFF] border border-[#DDD0C0] hover:border-[#8A5832] rounded-3xl p-6 sm:p-7 transition-all duration-300 shadow-md hover:shadow-xl cursor-pointer flex flex-col justify-between overflow-hidden"
      dir="rtl"
    >
      {/* Decorative top accent line */}
      <div className={`absolute top-0 right-0 left-0 h-1.5 z-10 bg-gradient-to-r ${dept.accentColor}`} />

      <div>
        {/* Department Tailored Visual Banner */}
        <div className="relative h-40 -mx-6 -mt-6 sm:-mx-7 sm:-mt-7 mb-4 overflow-hidden bg-[#2D1C12]">
          <img
            src={dept.bannerUrl}
            alt={dept.name}
            className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500 filter brightness-90 contrast-105"
            referrerPolicy="no-referrer"
          />
          {/* Warm nescafe gradient overlay */}
          <div className="absolute inset-0 bg-gradient-to-t from-[#FAF7F2] via-[#FAF7F2]/50 to-transparent group-hover:from-white group-hover:via-white/50" />

          {/* Top badges inside banner */}
          <div className="absolute top-4 right-4 left-4 flex items-center justify-between z-10">
            <div className="p-2.5 rounded-2xl bg-[#FAF7F2]/95 backdrop-blur-md border border-[#E0D5C7] shadow-sm">
              {getDeptIcon(dept.iconName)}
            </div>
            <span className="text-[11px] font-mono tracking-wider text-[#8A5832] font-black px-2.5 py-1 rounded-xl bg-[#FAF7F2]/95 backdrop-blur-md border border-[#DDCFC0] shadow-sm">
              {dept.code}
            </span>
          </div>

          {/* Department head info */}
          <div className="absolute bottom-2 right-4 z-10">
            <span className="text-[10px] text-[#5C4535] font-bold px-2.5 py-0.5 rounded-lg bg-[#EFE6DC]/90 backdrop-blur-xs border border-[#DDCFC0]">
              مدرب القسم: {dept.deptTrainer || dept.headOfDept}
            </span>
          </div>
        </div>

        {/* Title and English name */}
        <h3 className="text-xl font-black text-[#2B180D] group-hover:text-[#8A5832] transition-colors mb-0.5">
          {dept.name}
        </h3>
        <div className="text-xs text-[#8A7363] font-sans font-semibold mb-3">{dept.nameEn}</div>

        <p className="text-xs text-[#5C4535] leading-relaxed line-clamp-2 mb-5">
          {dept.description}
        </p>

        {/* Dynamic Key metrics */}
        <div className="grid grid-cols-3 gap-2 py-3 border-y border-[#E6DACD] mb-5 bg-[#F6F1EA] rounded-2xl px-3 text-center">
          <div>
            <div className="text-base font-black text-[#2B180D] tabular-nums">
              {deptTrainees.length}
            </div>
            <div className="text-[10px] text-[#7A6354] font-bold flex items-center justify-center gap-1 mt-0.5">
              <Users className="w-3 h-3 text-[#8A7363]" />
              <span>متدرب</span>
            </div>
          </div>

          <div className="border-x border-[#E0D5C7]">
            <div className="text-base font-black text-[#8A5832] tabular-nums">
              {dept.id === 'bridging' ? 'تكميلي' : '8 + تكميلي'}
            </div>
            <div className="text-[10px] text-[#7A6354] font-bold flex items-center justify-center gap-1 mt-0.5">
              <Layers className="w-3 h-3 text-[#8A7363]" />
              <span>{dept.id === 'bridging' ? 'المستوى التكميلي' : 'مستويات'}</span>
            </div>
          </div>

          <div>
            <div className="text-base font-black text-[#3A5A40] tabular-nums">
              {deptExams.length}
            </div>
            <div className="text-[10px] text-[#7A6354] font-bold flex items-center justify-center gap-1 mt-0.5">
              <FileCheck2 className="w-3 h-3 text-[#8A7363]" />
              <span>اختبارات</span>
            </div>
          </div>
        </div>

        {/* 5 internal sections tags */}
        <div className="space-y-1.5 mb-2">
          <div className="text-[10px] text-[#8A7363] font-bold">الأقسام الداخلية المتكاملة:</div>
          <div className="flex flex-wrap gap-1.5 text-[11px] font-semibold text-[#4B3425]">
            <span className="px-2 py-0.5 rounded-lg bg-[#EFE6DC] border border-[#DDD0C0]">المتدربين</span>
            <span className="px-2 py-0.5 rounded-lg bg-[#EFE6DC] border border-[#DDD0C0]">
              {dept.id === 'bridging' ? 'المستوى التكميلي' : 'المستويات (8 + التكميلي)'}
            </span>
            <span className="px-2 py-0.5 rounded-lg bg-[#EFE6DC] border border-[#DDD0C0]">الاختبارات</span>
            <span className="px-2 py-0.5 rounded-lg bg-[#EFE6DC] border border-[#DDD0C0]">النتائج</span>
            <span className="px-2 py-0.5 rounded-lg bg-[#EAE0D4] border border-[#CBBBA8] text-[#8A5832] font-bold">الاختبار الشامل</span>
          </div>
        </div>
      </div>

      {/* Enter Department Action */}
      <div className="mt-5 pt-3 border-t border-[#E6DACD] flex items-center justify-between text-xs font-bold text-[#8A5832] group-hover:text-[#4A2E1B] transition-colors">
        <span>فتح لوحة القسم والتحكم في عناصره</span>
        <ArrowLeft className="w-4 h-4 transform group-hover:-translate-x-1.5 transition-transform" />
      </div>
    </div>
  );
};
