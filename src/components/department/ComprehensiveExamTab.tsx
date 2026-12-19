import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  Award,
  BarChart3,
  BookOpen,
  Check,
  CheckCircle2,
  Clock,
  Download,
  FileCheck,
  FileDown,
  Layers,
  Lock,
  Play,
  Printer,
  Sparkles,
  Zap
} from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis
} from 'recharts';
import { useApp } from '../../context/AppContext';
import { DepartmentId, Exam } from '../../types';
import { ALL_LEVELS, formatLevelLabel, formatShortLevelLabel } from '../../utils/levels';
import { downloadElementAsPdf } from '../../utils/pdfExport';
import {
  canBuildExams,
  filterCoursesForUser,
  isExamVisibleToUser
} from '../../utils/permissions';
import { ExamSimulatorModal } from './ExamSimulatorModal';

interface ComprehensiveExamTabProps {
  departmentId: DepartmentId;
}

export const ComprehensiveExamTab: React.FC<ComprehensiveExamTabProps> = ({ departmentId }) => {
  const { currentUser, courses, exams, generateComprehensiveExam, departments } = useApp();
  const canBuild = canBuildExams(currentUser);
  const [permissionError, setPermissionError] = useState('');

  const deptCourses = useMemo(
    () => filterCoursesForUser(currentUser, courses.filter(c => c.departmentId === departmentId)),
    [courses, departmentId, currentUser]
  );
  const deptInfo = departments.find(d => d.id === departmentId);

  // Comprehensive exams already generated
  const comprehensiveExams = exams.filter(
    e =>
      e.departmentId === departmentId &&
      e.isComprehensive &&
      isExamVisibleToUser(currentUser, e, courses)
  );

  // Generator form states
  const [examTitle, setExamTitle] = useState(
    `الاختبار الشامل المعياري - دبلوم تقنية ${deptInfo?.name || ''}`
  );
  const [selectedCourses, setSelectedCourses] = useState<string[]>(
    deptCourses.slice(0, 4).map(c => c.code)
  );

  useEffect(() => {
    setSelectedCourses(prev => {
      const allowedCodes = new Set(deptCourses.map(c => c.code));
      const kept = prev.filter(code => allowedCodes.has(code));
      return kept.length > 0 ? kept : deptCourses.slice(0, 4).map(c => c.code);
    });
  }, [deptCourses]);
  const [questionsPerCourse, setQuestionsPerCourse] = useState<number>(3);
  const [durationMinutes, setDurationMinutes] = useState<number>(90);
  const [isGenerating, setIsGenerating] = useState(false);
  const [generatedSuccessExam, setGeneratedSuccessExam] = useState<Exam | null>(null);
  const [simulatorExam, setSimulatorExam] = useState<Exam | null>(null);
  const [isExportingPdf, setIsExportingPdf] = useState(false);
  const compExamPdfRef = useRef<HTMLDivElement>(null);

  const coverageChartData = useMemo(() => {
    return ALL_LEVELS.map(lvl => {
      const inLevel = deptCourses.filter(c => c.level === lvl);
      const selectedCount = inLevel.filter(c => selectedCourses.includes(c.code)).length;
      return {
        name: formatShortLevelLabel(lvl),
        availableCourses: inLevel.length,
        selectedCourses: selectedCount,
        plannedQuestions: selectedCount * questionsPerCourse
      };
    }).filter(row => row.availableCourses > 0);
  }, [deptCourses, selectedCourses, questionsPerCourse]);

  const handleExportPdf = async () => {
    if (!compExamPdfRef.current || isExportingPdf) return;
    setIsExportingPdf(true);
    try {
      await downloadElementAsPdf({
        element: compExamPdfRef.current,
        fileName: `الاختبار_الشامل_${deptInfo?.name || departmentId}_${new Date()
          .toISOString()
          .slice(0, 10)}.pdf`,
        backgroundColor: '#0f172a'
      });
    } finally {
      setIsExportingPdf(false);
    }
  };

  const toggleCourseSelection = (code: string) => {
    if (selectedCourses.includes(code)) {
      if (selectedCourses.length > 1) {
        setSelectedCourses(prev => prev.filter(c => c !== code));
      }
    } else {
      setSelectedCourses(prev => [...prev, code]);
    }
  };

  const selectAllCourses = () => {
    setSelectedCourses(deptCourses.map(c => c.code));
  };

  const handleGenerate = () => {
    if (!canBuild) {
      setPermissionError('بناء وتوليد الاختبارات متاح للإدارة والمدربين فقط.');
      return;
    }
    setPermissionError('');
    setIsGenerating(true);

    setTimeout(() => {
      const newCompExam = generateComprehensiveExam(
        examTitle,
        departmentId,
        selectedCourses,
        questionsPerCourse,
        durationMinutes
      );

      setIsGenerating(false);
      if (!newCompExam) {
        setPermissionError('تعذر توليد الاختبار الشامل، يرجى التحقق من الصلاحية.');
        return;
      }
      setGeneratedSuccessExam(newCompExam);
    }, 600);
  };

  return (
    <div className="space-y-6" dir="rtl">
      <div ref={compExamPdfRef} className="space-y-6">
        {/* Top Header */}
        <div className="p-5 rounded-2xl bg-gradient-to-r from-amber-500/10 via-slate-900 to-slate-900 border border-amber-500/30">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-amber-500/20 text-amber-300 text-[11px] font-bold mb-2">
                <Zap className="w-3.5 h-3.5" />
                <span>نظام التوليد الذكي للاختبارات الشاملة</span>
              </div>
              <h3 className="text-lg font-bold text-white">
                توليد الاختبار الشامل المجمع لمقررات قسم {deptInfo?.name}
              </h3>
              <p className="text-xs text-slate-300 mt-1 max-w-2xl leading-relaxed">
                تقوم هذه الأداة باستيراد الأسئلة من بنوك الاختبارات المصممة على القسم في المواد المختلفة، ودمجها معاً وفق معايير قياسية لتوليد اختبار شامل متكامل يقيس الكفاءة التخصصية العامة.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2 shrink-0">
              <button
                type="button"
                disabled={isExportingPdf}
                onClick={handleExportPdf}
                className="no-print px-3.5 py-1.5 rounded-xl bg-amber-500 hover:bg-amber-400 disabled:opacity-45 text-slate-950 font-black text-xs flex items-center gap-1.5 cursor-pointer shadow-sm"
              >
                <FileDown className="w-3.5 h-3.5" />
                <span>{isExportingPdf ? 'جاري التصدير...' : 'تصدير PDF'}</span>
              </button>
              <span className="text-xs font-mono font-bold px-3 py-1.5 rounded-xl bg-slate-950 text-amber-400 border border-slate-800">
                {deptCourses.length} مقررات متاحة للدمج
              </span>
            </div>
          </div>
        </div>

        {/* Recharts Comprehensive Coverage Analytics */}
        <div className="p-5 rounded-2xl bg-slate-900/90 border border-slate-800 space-y-2.5">
          <div className="flex items-center justify-between">
            <h4 className="text-xs sm:text-sm font-bold text-white flex items-center gap-2">
              <BarChart3 className="w-4 h-4 text-amber-400" />
              <span>تغطية الاختبار الشامل للمستويات والمقررات المعتمدة (Recharts)</span>
            </h4>
            <span className="text-[11px] text-amber-300 font-bold tabular-nums">
              {selectedCourses.length} مقررات مختارة · {selectedCourses.length * questionsPerCourse} فقرة
            </span>
          </div>

          <div style={{ width: '100%', height: 205 }} dir="ltr">
            <ResponsiveContainer width="100%" height="100%" minWidth={0}>
              <BarChart
                data={coverageChartData}
                margin={{ top: 8, right: 12, left: 0, bottom: 4 }}
              >
                <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
                <XAxis dataKey="name" tick={{ fill: '#cbd5e1', fontSize: 10, fontWeight: 700 }} />
                <YAxis allowDecimals={false} tick={{ fill: '#94a3b8', fontSize: 10 }} />
                <Tooltip
                  contentStyle={{
                    backgroundColor: '#0f172a',
                    borderColor: '#334155',
                    borderRadius: 12,
                    color: '#f8fafc',
                    direction: 'rtl',
                    textAlign: 'right',
                    fontSize: 12
                  }}
                />
                <Legend wrapperStyle={{ fontSize: 11, fontWeight: 700, direction: 'rtl' }} />
                <Bar
                  dataKey="availableCourses"
                  name="مقررات المستوى"
                  fill="#475569"
                  radius={[5, 5, 0, 0]}
                  maxBarSize={24}
                  isAnimationActive={!isExportingPdf}
                />
                <Bar
                  dataKey="selectedCourses"
                  name="مقررات مدمجة"
                  fill="#f59e0b"
                  radius={[5, 5, 0, 0]}
                  maxBarSize={24}
                  isAnimationActive={!isExportingPdf}
                />
                <Bar
                  dataKey="plannedQuestions"
                  name="الأسئلة المولدة"
                  fill="#10b981"
                  radius={[5, 5, 0, 0]}
                  maxBarSize={24}
                  isAnimationActive={!isExportingPdf}
                />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

      {permissionError && (
        <div className="no-print p-3.5 rounded-2xl bg-rose-500/15 border border-rose-500/40 text-rose-200 text-xs font-bold flex items-center gap-2.5">
          <Lock className="w-4 h-4 text-rose-400 shrink-0" />
          <span>{permissionError}</span>
        </div>
      )}

      {/* Generator Configuration Card */}
      <div className="p-6 rounded-2xl bg-slate-900/90 border border-slate-800 space-y-5">
        <h4 className="text-sm font-bold text-white flex items-center gap-2">
          <Sparkles className="w-4 h-4 text-amber-400" />
          <span>إعدادات استيراد الأسئلة وتوليد الاختبار الشامل</span>
        </h4>

        {/* Exam Title */}
        <div>
          <label className="block text-xs font-semibold text-slate-300 mb-1.5">
            عنوان الاختبار الشامل *
          </label>
          <input
            type="text"
            value={examTitle}
            onChange={e => setExamTitle(e.target.value)}
            className="w-full px-3.5 py-2.5 bg-slate-950 border border-slate-800 rounded-xl text-xs text-white focus:outline-none focus:border-amber-500"
          />
        </div>

        {/* Course selection checkboxes */}
        <div>
          <div className="flex items-center justify-between mb-2">
            <label className="block text-xs font-semibold text-slate-300">
              المواد والمقررات المراد استيراد الأسئلة منها ({selectedCourses.length} محددة):
            </label>
            <button
              type="button"
              onClick={selectAllCourses}
              className="text-[11px] text-amber-400 hover:underline cursor-pointer"
            >
              تحديد كافة مقررات القسم
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5 max-h-56 overflow-y-auto pr-1">
            {deptCourses.map(course => {
              const isSelected = selectedCourses.includes(course.code);

              return (
                <div
                  key={course.code}
                  onClick={() => toggleCourseSelection(course.code)}
                  className={`p-3 rounded-xl border text-xs cursor-pointer transition-all flex items-start gap-2.5 ${
                    isSelected
                      ? 'bg-amber-500/10 border-amber-500/50 text-white'
                      : 'bg-slate-950 border-slate-800 text-slate-400 hover:border-slate-700'
                  }`}
                >
                  <div
                    className={`w-4 h-4 mt-0.5 rounded border flex items-center justify-center shrink-0 ${
                      isSelected
                        ? 'bg-amber-500 border-amber-400 text-slate-950'
                        : 'border-slate-700'
                    }`}
                  >
                    {isSelected && <Check className="w-3 h-3 stroke-[3]" />}
                  </div>
                  <div>
                    <div className="font-bold line-clamp-1">{course.nameAr}</div>
                    <div className="text-[10px] text-slate-400 font-mono mt-0.5">
                      {course.code} · {formatLevelLabel(course.level)}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Parameters: Questions count & Duration */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2">
          <div>
            <label className="block text-xs font-semibold text-slate-300 mb-1.5">
              عدد الأسئلة المستوردة من كل مقرر:
            </label>
            <select
              value={questionsPerCourse}
              onChange={e => setQuestionsPerCourse(Number(e.target.value))}
              className="w-full px-3 py-2 bg-slate-950 border border-slate-800 rounded-xl text-xs text-white focus:outline-none focus:border-amber-500"
            >
              <option value={2}>سؤالان من كل مقرر</option>
              <option value={3}>3 أسئلة من كل مقرر</option>
              <option value={4}>4 أسئلة من كل مقرر</option>
              <option value={5}>5 أسئلة من كل مقرر</option>
            </select>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-300 mb-1.5">
              مدة الاختبار الشامل (بالدقائق):
            </label>
            <div className="relative">
              <Clock className="w-4 h-4 text-slate-400 absolute right-3 top-2.5" />
              <input
                type="number"
                min="30"
                max="240"
                value={durationMinutes}
                onChange={e => setDurationMinutes(Number(e.target.value))}
                className="w-full pl-3 pr-9 py-2 bg-slate-950 border border-slate-800 rounded-xl text-xs text-white focus:outline-none focus:border-amber-500"
              />
            </div>
          </div>
        </div>

        {/* Calculation Summary Bar */}
        <div className="p-3.5 rounded-xl bg-slate-950 border border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs">
          <div className="flex items-center gap-4 text-slate-300">
            <span>
              إجمالي الأسئلة المدمجة:{' '}
              <strong className="text-amber-400 font-bold tabular-nums">
                {selectedCourses.length * questionsPerCourse} فقرة
              </strong>
            </span>
            <span>·</span>
            <span>
              الدرجة الكلية المحتسبة:{' '}
              <strong className="text-white font-bold tabular-nums">
                {selectedCourses.length * questionsPerCourse * 5} درجة
              </strong>
            </span>
          </div>

          {canBuild ? (
            <button
              type="button"
              disabled={isGenerating || selectedCourses.length === 0}
              onClick={handleGenerate}
              className="px-6 py-2.5 rounded-xl bg-gradient-to-r from-amber-500 to-amber-600 hover:from-amber-400 hover:to-amber-500 disabled:opacity-50 text-slate-950 font-black text-xs flex items-center justify-center gap-2 shadow-lg shadow-amber-500/20 cursor-pointer transition-all"
            >
              <Sparkles className="w-4 h-4" />
              <span>{isGenerating ? 'جاري الدمج والتوليد...' : 'دمج وتوليد الاختبار الشامل الآن'}</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={() => setPermissionError('بناء وتوليد الاختبارات متاح للإدارة والمدربين فقط.')}
              className="px-5 py-2.5 rounded-xl bg-slate-800 border border-slate-700 text-amber-300 font-bold text-xs flex items-center justify-center gap-2 cursor-pointer"
            >
              <Lock className="w-4 h-4" />
              <span>توليد الاختبار الشامل (للإدارة والمدربين)</span>
            </button>
          )}
        </div>

        {/* Success Alert */}
        {generatedSuccessExam && (
          <div className="p-4 rounded-xl bg-emerald-950/40 border border-emerald-800 text-xs text-emerald-200 flex items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              <CheckCircle2 className="w-5 h-5 text-emerald-400 shrink-0" />
              <div>
                <div className="font-bold">تم توليد الاختبار الشامل واعتماده بنجاح!</div>
                <div className="text-[11px] text-emerald-300/80 mt-0.5">
                  تم دمج {generatedSuccessExam.questions.length} سؤالاً من {selectedCourses.length} مقررات مختلفة.
                </div>
              </div>
            </div>

            <button
              onClick={() => setSimulatorExam(generatedSuccessExam)}
              className="px-4 py-2 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold text-xs flex items-center gap-1.5 shrink-0 cursor-pointer shadow"
            >
              <Play className="w-3.5 h-3.5" />
              <span>بدء حل الاختبار الشامل</span>
            </button>
          </div>
        )}
      </div>

      {/* Previously Generated Comprehensive Exams List */}
      <div className="space-y-3">
        <h4 className="text-sm font-bold text-white flex items-center gap-2">
          <Layers className="w-4 h-4 text-amber-400" />
          <span>الاختبارات الشاملة المعتمدة في هذا القسم ({comprehensiveExams.length})</span>
        </h4>

        {comprehensiveExams.length === 0 ? (
          <div className="p-8 text-center text-slate-400 bg-slate-900/40 rounded-2xl border border-slate-800">
            <p className="text-xs">لم يتم توليد أي اختبار شامل لهذا القسم بعد.</p>
            <p className="text-[11px] text-slate-500 mt-1">
              استخدم نموذج التوليد أعلاه لتحديد المقررات ودمج بنوك الأسئلة فورياً.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {comprehensiveExams.map(cExam => (
              <div
                key={cExam.id}
                className="p-5 rounded-2xl bg-slate-900 border border-slate-800 flex flex-col justify-between"
              >
                <div>
                  <div className="flex items-center justify-between mb-2">
                    <span className="text-[10px] font-bold px-2.5 py-0.5 rounded-full bg-amber-500/10 text-amber-400 border border-amber-500/30">
                      اختبار شامل مجمع
                    </span>
                    <span className="text-[11px] text-slate-400 font-mono">
                      {cExam.createdAt}
                    </span>
                  </div>

                  <h5 className="text-base font-bold text-white mb-1.5">{cExam.title}</h5>
                  <p className="text-xs text-slate-300 line-clamp-2 mb-4 leading-relaxed">
                    {cExam.instructions}
                  </p>

                  <div className="grid grid-cols-3 gap-2 py-2 px-3 bg-slate-950 rounded-xl border border-slate-800 mb-4 text-center text-xs">
                    <div>
                      <div className="text-[10px] text-slate-400">الأسئلة</div>
                      <div className="font-bold text-white tabular-nums">
                        {cExam.questions.length} فقرة
                      </div>
                    </div>
                    <div className="border-x border-slate-800">
                      <div className="text-[10px] text-slate-400">الدرجة الكلية</div>
                      <div className="font-bold text-amber-400 tabular-nums">
                        {cExam.totalScore} درجة
                      </div>
                    </div>
                    <div>
                      <div className="text-[10px] text-slate-400">المدة</div>
                      <div className="font-bold text-white tabular-nums">
                        {cExam.durationMinutes} دقيقة
                      </div>
                    </div>
                  </div>
                </div>

                <div className="pt-3 border-t border-slate-800 flex items-center justify-between">
                  <span className="text-xs text-emerald-400 font-semibold flex items-center gap-1">
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    <span>جاهز للتقديم والمحاكاة</span>
                  </span>

                  <button
                    onClick={() => setSimulatorExam(cExam)}
                    className="px-4 py-1.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-xs flex items-center gap-1.5 cursor-pointer shadow-md"
                  >
                    <Play className="w-3.5 h-3.5" />
                    <span>خوض الاختبار الشامل</span>
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
      </div>

      {/* Simulator Modal if launched */}
      {simulatorExam && (
        <ExamSimulatorModal
          exam={simulatorExam}
          isOpen={Boolean(simulatorExam)}
          onClose={() => setSimulatorExam(null)}
        />
      )}
    </div>
  );
};
