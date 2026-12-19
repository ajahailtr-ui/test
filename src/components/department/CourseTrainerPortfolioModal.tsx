import React from 'react';
import { BookOpen, Clock, X } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { Course } from '../../types';
import { generateCourseBanner } from '../../utils/bannerGenerator';
import { formatLevelLabel } from '../../utils/levels';
import { EvaluationTrainerPortfolioTab } from '../dashboard/evaluation/EvaluationTrainerPortfolioTab';

interface CourseTrainerPortfolioModalProps {
  course: Course;
  onClose: () => void;
}

export const CourseTrainerPortfolioModal: React.FC<CourseTrainerPortfolioModalProps> = ({
  course,
  onClose
}) => {
  const { departments } = useApp();
  const deptName = departments.find(d => d.id === course.departmentId)?.name || course.departmentId;
  const bannerSrc =
    course.bannerUrl ||
    generateCourseBanner({
      code: course.code,
      nameAr: course.nameAr,
      nameEn: course.nameEn,
      departmentId: course.departmentId,
      level: course.level
    });

  return (
    <div
      className="fixed inset-0 z-50 bg-[#2B180D]/80 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto print:static print:bg-white print:p-0"
      dir="rtl"
    >
      <div className="bg-[#FAF7F2] border border-[#DDD0C0] rounded-3xl max-w-6xl w-full p-5 sm:p-6 shadow-2xl space-y-5 my-4 max-h-[94vh] overflow-y-auto print:max-h-none print:shadow-none print:border-0 print:bg-white print:p-0">
        {/* Course Portfolio Header with Course Banner */}
        <div className="rounded-2xl overflow-hidden border border-[#DDD0C0] bg-white no-print">
          <div className="relative h-28 sm:h-32 w-full bg-[#23150B]">
            <img
              src={bannerSrc}
              alt={course.nameAr}
              className="w-full h-full object-cover opacity-85"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-[#23150B] via-[#23150B]/55 to-transparent" />
            <button
              type="button"
              onClick={onClose}
              aria-label="إغلاق ملف المدرب"
              className="absolute top-3 left-3 p-2 rounded-xl bg-white/90 hover:bg-white text-[#2B180D] cursor-pointer shadow-xs"
            >
              <X className="w-4 h-4" />
            </button>
            <div className="absolute bottom-3 right-4 left-14 text-white space-y-0.5">
              <div className="flex flex-wrap items-center gap-2 text-[11px] text-[#E2B77D] font-bold">
                <BookOpen className="w-3.5 h-3.5" />
                <span>ملف المدرب الكامل للمقرر</span>
                <span aria-hidden="true">·</span>
                <span>{deptName}</span>
                <span aria-hidden="true">·</span>
                <span>{formatLevelLabel(course.level)}</span>
              </div>
              <h3 className="text-base sm:text-lg font-black text-white truncate">
                {course.nameAr}{' '}
                <span className="font-mono text-xs text-[#E2B77D]">({course.code})</span>
              </h3>
            </div>
          </div>

          <div className="px-4 py-2.5 bg-[#FAF7F2] border-t border-[#E6DACD] flex flex-wrap items-center justify-between gap-2 text-xs text-[#4B3425]">
            <div className="flex flex-wrap items-center gap-3 tabular-nums">
              <span className="inline-flex items-center gap-1 font-bold">
                <Clock className="w-3.5 h-3.5 text-[#8A5832]" />
                <span>{course.creditHours} ساعات معتمدة</span>
              </span>
              <span aria-hidden="true">·</span>
              <span>{course.contactHours} ساعات اتصال أسبوعية</span>
            </div>
            <span className="text-[11px] font-bold text-[#3A5A40]">
              بطاقة المدرب · تحضير 8 أسابيع · استراتيجيات التدريب · المنهج التفصيلي
            </span>
          </div>
        </div>

        {/* Scoped Full Trainer Portfolio */}
        <EvaluationTrainerPortfolioTab
          scopedDepartmentId={course.departmentId}
          scopedCourse={course}
        />

        <div className="flex justify-end pt-2 border-t border-[#E6DACD] no-print">
          <button
            type="button"
            onClick={onClose}
            className="px-5 py-2.5 rounded-xl bg-[#3E2718] hover:bg-[#2B1B10] text-[#FAF7F2] font-bold text-xs cursor-pointer"
          >
            إغلاق والعودة للمقررات
          </button>
        </div>
      </div>
    </div>
  );
};
