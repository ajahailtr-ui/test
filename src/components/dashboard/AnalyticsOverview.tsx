import React, { useRef, useState } from 'react';
import {
  Award,
  BarChart3,
  BookOpen,
  Calendar,
  CheckCircle2,
  ChevronDown,
  ChevronLeft,
  CircleDot,
  Clock,
  Download,
  Edit3,
  FileSpreadsheet,
  FileText,
  Filter,
  Gauge,
  GraduationCap,
  Layers,
  LineChart as LineChartIcon,
  Loader2,
  PieChart as PieChartIcon,
  Printer,
  Save,
  Search,
  Sparkles,
  TrendingUp,
  UserCheck,
  Users,
  X
} from 'lucide-react';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis
} from 'recharts';
import { useApp } from '../../context/AppContext';
import { Course, DepartmentId, ExamSubmission } from '../../types';
import { isExamAssignedToLevel } from '../../utils/examAccess';
import {
  ALL_LEVELS,
  COMPLEMENTARY_LEVEL,
  formatFullLevelLabel,
  formatLevelLabel,
  formatShortLevelLabel
} from '../../utils/levels';
import { downloadElementAsPdf, triggerCourseReportPrint } from '../../utils/pdfExport';
import { SpecialtyResultsRecharts } from '../common/SpecialtyResultsRecharts';
import { EngineeringKpiComparisonPanel } from './EngineeringKpiComparisonPanel';

type MetricCategory =
  | 'courses_levels'
  | 'engineering_kpi'
  | 'exams'
  | 'responses'
  | 'scores'
  | 'trainees';
type ChartDisplayType = 'bar' | 'line' | 'pie' | 'all';

interface AnalyticsOverviewProps {
  onOpenDepartment?: (deptId: DepartmentId) => void;
}

export const AnalyticsOverview: React.FC<AnalyticsOverviewProps> = ({
  onOpenDepartment
}) => {
  const { exams, submissions, users, departments, courses, updateSubmissionGrade } = useApp();
  const reportSheetRef = useRef<HTMLDivElement>(null);
  const courseDrilldownRef = useRef<HTMLDivElement>(null);
  const [isExportingPdf, setIsExportingPdf] = useState(false);
  const [pdfFeedback, setPdfFeedback] = useState('');
  const [activeCategory, setActiveCategory] = useState<MetricCategory>('courses_levels');
  const [chartType, setChartType] = useState<ChartDisplayType>('all');

  // Level & Course Drilldown States
  const [selectedDeptFilter, setSelectedDeptFilter] = useState<DepartmentId | 'all'>('all');
  const [selectedLevelFilter, setSelectedLevelFilter] = useState<number | 'all'>('all');
  const [selectedCourseForDrilldown, setSelectedCourseForDrilldown] = useState<Course | null>(null);
  const [drilldownSearch, setDrilldownSearch] = useState('');

  // Grade Edit State
  const [editingSubmission, setEditingSubmission] = useState<ExamSubmission | null>(null);
  const [editExamScore, setEditExamScore] = useState<number>(0);
  const [editCourseworkScore, setEditCourseworkScore] = useState<number>(0);
  const [editSaveNotification, setEditSaveNotification] = useState('');

  const trainees = users.filter(u => u.role === 'trainee');
  const totalExamsCount = exams.length;
  const totalSubmissionsCount = submissions.length;
  const totalTraineesCount = trainees.length;

  const averageScore =
    submissions.length > 0
      ? Math.round(
          submissions.reduce((acc, sub) => acc + (sub.finalTotalScore || sub.percentage), 0) / submissions.length
        )
      : 0;

  const passRate =
    submissions.length > 0
      ? Math.round(
          (submissions.filter(s => s.isPassed).length / submissions.length) * 100
        )
      : 0;

  // Filtered courses based on filters
  const filteredCourses = courses.filter(c => {
    const matchesDept = selectedDeptFilter === 'all' || c.departmentId === selectedDeptFilter;
    const matchesLevel = selectedLevelFilter === 'all' || c.level === selectedLevelFilter;
    return matchesDept && matchesLevel;
  });

  // Group courses by levels (1 to 8 + Complementary)
  const coursesByLevel = ALL_LEVELS.map(level => ({
    level,
    courses: courses.filter(
      c => c.level === level && (selectedDeptFilter === 'all' || c.departmentId === selectedDeptFilter)
    )
  }));

  // Department statistics (real database figures)
  const deptStats = departments.map((d, index) => {
    const deptExams = exams.filter(e => e.departmentId === d.id);
    const deptSubs = submissions.filter(s => s.departmentId === d.id);
    const deptTrainees = trainees.filter(t => t.departmentId === d.id);
    const avgGrade =
      deptSubs.length > 0
        ? Math.round(deptSubs.reduce((acc, s) => acc + (s.finalTotalScore || s.percentage), 0) / deptSubs.length)
        : 0;

    const expectedAttempts = Math.max(1, deptExams.length * Math.max(1, deptTrainees.length));
    const responseRate =
      deptExams.length > 0 && deptSubs.length > 0
        ? Math.min(100, Math.round((deptSubs.length / expectedAttempts) * 100))
        : 0;

    return {
      id: d.id,
      name: d.name,
      code: d.code,
      examsCount: deptExams.length,
      traineesCount: deptTrainees.length,
      submissionsCount: deptSubs.length,
      responseRate,
      avgGrade,
      color: index === 0 ? '#B87C40' : index === 1 ? '#588157' : index === 2 ? '#3A5A40' : index === 3 ? '#8A5832' : '#4A6FA5'
    };
  });

  // Grade distributions (real submissions)
  const totalSubsForPct = submissions.length;
  const count90 = submissions.filter(s => (s.finalTotalScore || s.percentage) >= 90).length;
  const count80 = submissions.filter(s => {
    const tot = s.finalTotalScore || s.percentage;
    return tot >= 80 && tot < 90;
  }).length;
  const count70 = submissions.filter(s => {
    const tot = s.finalTotalScore || s.percentage;
    return tot >= 70 && tot < 80;
  }).length;
  const count60 = submissions.filter(s => {
    const tot = s.finalTotalScore || s.percentage;
    return tot >= 60 && tot < 70;
  }).length;
  const countFail = submissions.filter(s => (s.finalTotalScore || s.percentage) < 60).length;

  const scoreBrackets = [
    { label: 'ممتاز (90% - 100%)', count: count90, percentage: totalSubsForPct > 0 ? Math.round((count90 / totalSubsForPct) * 100) : 0, color: '#3A5A40' },
    { label: 'جيد جداً (80% - 89%)', count: count80, percentage: totalSubsForPct > 0 ? Math.round((count80 / totalSubsForPct) * 100) : 0, color: '#588157' },
    { label: 'جيد (70% - 79%)', count: count70, percentage: totalSubsForPct > 0 ? Math.round((count70 / totalSubsForPct) * 100) : 0, color: '#B87C40' },
    { label: 'مقبول (60% - 69%)', count: count60, percentage: totalSubsForPct > 0 ? Math.round((count60 / totalSubsForPct) * 100) : 0, color: '#D4A373' },
    { label: 'راسب (< 60%)', count: countFail, percentage: totalSubsForPct > 0 ? Math.round((countFail / totalSubsForPct) * 100) : 0, color: '#A24838' }
  ];

  // Levels 1 to 8 + Complementary distribution (real trainees & exams)
  const levelData = ALL_LEVELS.map(lvl => {
    const lvlExamIds = new Set(
      exams.filter(e => isExamAssignedToLevel(e, lvl)).map(e => e.id)
    );
    const lvlSubs = submissions.filter(s => lvlExamIds.has(s.examId));
    const lvlAvg =
      lvlSubs.length > 0
        ? Math.round(lvlSubs.reduce((acc, s) => acc + (s.finalTotalScore || s.percentage), 0) / lvlSubs.length)
        : 0;

    return {
      level: formatLevelLabel(lvl),
      short: formatShortLevelLabel(lvl),
      trainees: trainees.filter(t => t.levelNumber === lvl).length,
      exams: lvlExamIds.size,
      avgScore: lvlAvg
    };
  });

  // Handle opening edit grade modal
  const handleOpenEditGrade = (sub: ExamSubmission) => {
    setEditingSubmission(sub);
    const currExam = sub.examScore !== undefined ? sub.examScore : (sub.score / (sub.totalScore || 60)) * 60;
    const currCoursework = sub.courseworkScore !== undefined ? sub.courseworkScore : 35;
    setEditExamScore(Math.round(currExam));
    setEditCourseworkScore(Math.round(currCoursework));
    setEditSaveNotification('');
  };

  const handleSaveGrade = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingSubmission) return;

    updateSubmissionGrade(editingSubmission.id, editExamScore, editCourseworkScore);
    setEditSaveNotification('تم حفظ وتعديل درجات الاختبار وأعمال السنة بنجاح!');
    setTimeout(() => {
      setEditingSubmission(null);
      setEditSaveNotification('');
    }, 1200);
  };

  const getGradeTitle = (score: number) => {
    if (score >= 90) return { title: 'ممتاز', color: 'text-[#3A5A40] bg-[#EBF3EC] border-[#C5DEC9]' };
    if (score >= 80) return { title: 'جيد جداً', color: 'text-[#588157] bg-[#EBF3EC] border-[#C5DEC9]' };
    if (score >= 70) return { title: 'جيد', color: 'text-[#8A5832] bg-[#FAF0E4] border-[#E0CEBA]' };
    if (score >= 60) return { title: 'مقبول', color: 'text-[#A67543] bg-[#FAF7F2] border-[#DDD0C0]' };
    return { title: 'راسب', color: 'text-[#A24838] bg-[#FDF0EE] border-[#F2C4BE]' };
  };

  const chartTooltipStyle = {
    backgroundColor: '#FAF7F2',
    borderColor: '#DDD0C0',
    borderRadius: 12,
    direction: 'rtl' as const,
    textAlign: 'right' as const,
    fontSize: 12
  };

  // Recharts Bar Chart
  const renderBarChart = () => {
    let data: Array<{ name: string; value: number; color: string }> = [];
    let seriesName = 'القيمة';

    if (activeCategory === 'exams') {
      data = deptStats.map(d => ({ name: d.name.replace('قسم ', ''), value: d.examsCount, color: d.color }));
      seriesName = 'عدد الاختبارات';
    } else if (activeCategory === 'responses') {
      data = deptStats.map(d => ({ name: d.name.replace('قسم ', ''), value: d.responseRate, color: d.color }));
      seriesName = 'نسبة الاستجابة (%)';
    } else if (activeCategory === 'scores') {
      data = scoreBrackets.map(b => ({ name: b.label, value: b.count, color: b.color }));
      seriesName = 'عدد المتدربين';
    } else {
      data = levelData.map(l => ({ name: l.short, value: l.trainees, color: '#8A5832' }));
      seriesName = 'عدد المتدربين';
    }

    return (
      <div style={{ width: '100%', height: 240 }} dir="ltr">
        <ResponsiveContainer width="100%" height="100%" minWidth={0}>
          <BarChart data={data} margin={{ top: 10, right: 14, left: 0, bottom: 8 }}>
            <CartesianGrid strokeDasharray="3 3" stroke="#E6DACD" />
            <XAxis dataKey="name" tick={{ fill: '#4B3425', fontSize: 10, fontWeight: 700 }} />
            <YAxis allowDecimals={false} tick={{ fill: '#6B5344', fontSize: 10 }} />
            <Tooltip contentStyle={chartTooltipStyle} />
            <Bar dataKey="value" name={seriesName} radius={[6, 6, 0, 0]} maxBarSize={42}>
              {data.map((entry, idx) => (
                <Cell key={idx} fill={entry.color} />
              ))}
            </Bar>
          </BarChart>
        </ResponsiveContainer>
      </div>
    );
  };

  // Recharts Area/Line Chart
  const renderLineChart = () => {
    let points: { label: string; value: number }[] = [];
    let seriesName = '';
    let strokeColor = '#8A5832';

    if (activeCategory === 'exams') {
      points = deptStats.map(d => ({ label: d.code, value: d.examsCount }));
      seriesName = 'الاختبارات';
      strokeColor = '#8A5832';
    } else if (activeCategory === 'responses') {
      points = deptStats.map(d => ({ label: d.name.replace('قسم ', ''), value: d.responseRate }));
      seriesName = 'نسبة الاستجابة (%)';
      strokeColor = '#3A5A40';
    } else if (activeCategory === 'scores') {
      points = levelData.map(l => ({ label: l.short, value: l.avgScore }));
      seriesName = 'متوسط الدرجة (%)';
      strokeColor = '#B87C40';
    } else {
      points = levelData.map(l => ({ label: l.short, value: l.trainees }));
      seriesName = 'عدد المتدربين';
      strokeColor = '#6A4A3A';
    }

    return (
      <div style={{ width: '100%', height: 240 }} dir="ltr">
        <ResponsiveContainer width="100%" height="100%" minWidth={0}>
          <AreaChart data={points} margin={{ top: 10, right: 16, left: 0, bottom: 8 }}>
            <CartesianGrid strokeDasharray="3 3" stroke="#E6DACD" />
            <XAxis dataKey="label" tick={{ fill: '#4B3425', fontSize: 10, fontWeight: 700 }} />
            <YAxis allowDecimals={false} tick={{ fill: '#6B5344', fontSize: 10 }} />
            <Tooltip contentStyle={chartTooltipStyle} />
            <Area
              type="monotone"
              dataKey="value"
              name={seriesName}
              stroke={strokeColor}
              fill={strokeColor}
              fillOpacity={0.18}
              strokeWidth={2.5}
              dot={{ r: 4, fill: strokeColor, strokeWidth: 2, stroke: '#fff' }}
            />
          </AreaChart>
        </ResponsiveContainer>
      </div>
    );
  };

  // Recharts Pie / Donut Chart
  const renderPieChart = () => {
    let segments: { name: string; value: number; color: string }[] = [];

    if (activeCategory === 'exams') {
      segments = deptStats.map(d => ({ name: d.name, value: d.examsCount, color: d.color }));
    } else if (activeCategory === 'responses') {
      segments = deptStats.map(d => ({ name: d.name, value: d.responseRate, color: d.color }));
    } else if (activeCategory === 'scores') {
      segments = scoreBrackets.map(b => ({ name: b.label, value: b.count, color: b.color }));
    } else {
      segments = [
        { name: 'المستويات 1-2', value: levelData[0].trainees + levelData[1].trainees, color: '#3A5A40' },
        { name: 'المستويات 3-4', value: levelData[2].trainees + levelData[3].trainees, color: '#588157' },
        { name: 'المستويات 5-6', value: levelData[4].trainees + levelData[5].trainees, color: '#8A5832' },
        { name: 'المستويات 7-8', value: levelData[6].trainees + levelData[7].trainees, color: '#B87C40' },
        { name: 'المستوى التكميلي', value: levelData[8]?.trainees || 0, color: '#4A6FA5' }
      ];
    }

    const nonZero = segments.filter(s => s.value > 0);
    const dataToDraw = nonZero.length > 0 ? nonZero : [{ name: 'لا توجد بيانات', value: 1, color: '#E6DACD' }];

    return (
      <div style={{ width: '100%', height: 245 }} dir="ltr">
        <ResponsiveContainer width="100%" height="100%" minWidth={0}>
          <PieChart>
            <Pie
              data={dataToDraw}
              dataKey="value"
              nameKey="name"
              cx="50%"
              cy="50%"
              innerRadius={52}
              outerRadius={84}
              paddingAngle={3}
            >
              {dataToDraw.map((seg, i) => (
                <Cell key={i} fill={seg.color} />
              ))}
            </Pie>
            <Tooltip contentStyle={chartTooltipStyle} />
            <Legend wrapperStyle={{ fontSize: 11, fontWeight: 700, direction: 'rtl' }} />
          </PieChart>
        </ResponsiveContainer>
      </div>
    );
  };

  const handleExportAnalyticsPdf = async () => {
    const targetEl = selectedCourseForDrilldown
      ? courseDrilldownRef.current
      : reportSheetRef.current;
    if (!targetEl || isExportingPdf) return;
    setIsExportingPdf(true);
    setPdfFeedback('');
    const dateStamp = new Date().toISOString().slice(0, 10);
    const fileLabel = selectedCourseForDrilldown
      ? `تقرير_نتائج_${selectedCourseForDrilldown.code}_${dateStamp}.pdf`
      : `تقرير_التحليلات_والنتائج_${dateStamp}.pdf`;
    const res = await downloadElementAsPdf({ element: targetEl, fileName: fileLabel });
    setIsExportingPdf(false);
    if (res.ok) {
      setPdfFeedback(`تم تصدير وحفظ تقرير PDF بنجاح (${res.fileName}).`);
      setTimeout(() => setPdfFeedback(''), 5000);
    } else if (res.error) {
      setPdfFeedback(res.error);
    }
  };

  return (
    <section ref={reportSheetRef} className="space-y-6 text-[#2C1D11]" dir="rtl">
      {/* Section Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[#EFE6DC] border border-[#D5C2AE] text-[#7A4E2B] text-xs font-bold mb-1 shadow-xs">
            <Sparkles className="w-3.5 h-3.5 text-[#8A5832]" />
            <span>لوحة تحليلات الإدارة العامة المجمعة • معهد أجا العالي للتدريب</span>
          </div>
          <h2 className="text-xl md:text-2xl font-black text-[#2B180D]">
            النتائج والرسوم البيانية للمقررات (توزيع 60 اختبار / 40 أعمال سنة)
          </h2>
          <p className="text-xs text-[#6B5344] mt-0.5">
            استعراض المقررات مرتبة حسب المستويات الثمانية والمستوى التكميلي، تحليلات التقديرات، وتعديل درجات الاختبار وأعمال السنة.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0 self-start sm:self-auto no-print">
          <button
            type="button"
            onClick={handleExportAnalyticsPdf}
            disabled={isExportingPdf}
            className="px-4 py-2 rounded-xl bg-[#3E2718] hover:bg-[#2B1B10] disabled:opacity-60 text-[#FAF7F2] font-bold text-xs flex items-center gap-2 cursor-pointer shadow-xs transition-colors"
          >
            {isExportingPdf ? (
              <Loader2 className="w-4 h-4 animate-spin text-[#E2B77D]" />
            ) : (
              <Download className="w-4 h-4 text-[#E2B77D]" />
            )}
            <span>{isExportingPdf ? 'جاري حفظ PDF...' : 'تحميل تقرير PDF'}</span>
          </button>

          <button
            type="button"
            onClick={() => triggerCourseReportPrint()}
            className="px-3.5 py-2 rounded-xl bg-white hover:bg-[#FAF7F2] text-[#3E2718] font-bold text-xs flex items-center gap-2 border border-[#D8C7B5] cursor-pointer shadow-xs transition-colors"
          >
            <Printer className="w-4 h-4 text-[#8A5832]" />
            <span>طباعة</span>
          </button>
        </div>
      </div>

      {pdfFeedback && (
        <div className="p-3 rounded-2xl bg-[#EBF3EC] border border-[#C5DEC9] text-[#3A5A40] text-xs font-bold flex items-center justify-between gap-2 no-print">
          <span className="inline-flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 shrink-0" />
            <span>{pdfFeedback}</span>
          </span>
          <button type="button" onClick={() => setPdfFeedback('')} className="cursor-pointer">
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Top Main Navigation Tabs */}
      <div className="flex flex-wrap p-1.5 bg-[#EDE3D6] border border-[#DDD0C0] rounded-2xl gap-1">
        <button
          onClick={() => setActiveCategory('courses_levels')}
          className={`flex-1 min-w-[160px] py-2.5 px-3 rounded-xl text-xs font-bold transition-all flex items-center justify-center gap-2 cursor-pointer whitespace-nowrap shrink-0 ${
            activeCategory === 'courses_levels'
              ? 'bg-[#3E2718] text-[#FAF7F2] shadow-sm'
              : 'text-[#6D5545] hover:text-[#2B180D]'
          }`}
        >
          <Layers className="w-4 h-4 text-[#E2B77D]" />
          <span>المقررات والنتائج بالمستويات (1 - 8 + التكميلي)</span>
        </button>

        <button
          onClick={() => setActiveCategory('engineering_kpi')}
          className={`py-2.5 px-3 rounded-xl text-xs font-bold transition-all flex items-center justify-center gap-2 cursor-pointer whitespace-nowrap shrink-0 ${
            activeCategory === 'engineering_kpi'
              ? 'bg-[#3E2718] text-[#FAF7F2] shadow-sm'
              : 'text-[#6D5545] hover:text-[#2B180D]'
          }`}
        >
          <Gauge className="w-4 h-4 text-[#A3C9A8]" />
          <span>مؤشرات KPI ومقارنة الأقسام الهندسية</span>
        </button>

        <button
          onClick={() => setActiveCategory('exams')}
          className={`py-2.5 px-3 rounded-xl text-xs font-bold transition-all flex items-center justify-center gap-2 cursor-pointer ${
            activeCategory === 'exams'
              ? 'bg-[#3E2718] text-[#FAF7F2] shadow-sm'
              : 'text-[#6D5545] hover:text-[#2B180D]'
          }`}
        >
          <BookOpen className="w-4 h-4" />
          <span>توزيع الاختبارات ({totalExamsCount})</span>
        </button>

        <button
          onClick={() => setActiveCategory('responses')}
          className={`py-2.5 px-3 rounded-xl text-xs font-bold transition-all flex items-center justify-center gap-2 cursor-pointer ${
            activeCategory === 'responses'
              ? 'bg-[#3E2718] text-[#FAF7F2] shadow-sm'
              : 'text-[#6D5545] hover:text-[#2B180D]'
          }`}
        >
          <TrendingUp className="w-4 h-4" />
          <span>نسب الاستجابة ({totalSubmissionsCount})</span>
        </button>

        <button
          onClick={() => setActiveCategory('scores')}
          className={`py-2.5 px-3 rounded-xl text-xs font-bold transition-all flex items-center justify-center gap-2 cursor-pointer ${
            activeCategory === 'scores'
              ? 'bg-[#3E2718] text-[#FAF7F2] shadow-sm'
              : 'text-[#6D5545] hover:text-[#2B180D]'
          }`}
        >
          <Award className="w-4 h-4" />
          <span>منحنى الدرجات والتقديرات</span>
        </button>

        <button
          onClick={() => setActiveCategory('trainees')}
          className={`py-2.5 px-3 rounded-xl text-xs font-bold transition-all flex items-center justify-center gap-2 cursor-pointer ${
            activeCategory === 'trainees'
              ? 'bg-[#3E2718] text-[#FAF7F2] shadow-sm'
              : 'text-[#6D5545] hover:text-[#2B180D]'
          }`}
        >
          <Users className="w-4 h-4" />
          <span>توزيع المتدربين بالمستويات</span>
        </button>
      </div>

      {/* ================= PRIMARY REQUIREMENT: Courses Organized by Levels & Grade Editing ================= */}
      {activeCategory === 'courses_levels' && (
        <div className="space-y-6">
          {/* Controls: Department filter & Level filter */}
          <div className="p-5 rounded-3xl bg-[#FAF7F2] border border-[#DDD0C0] shadow-sm space-y-4">
            <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 pb-3 border-b border-[#E6DACD]">
              <div>
                <h3 className="text-sm font-bold text-[#2B180D] flex items-center gap-2">
                  <Layers className="w-4 h-4 text-[#8A5832]" />
                  <span>استعراض المقررات مرتبة بالمستويات (1 - 8 + التكميلي)</span>
                </h3>
                <p className="text-[11px] text-[#7A6354]">
                  اضغط على أي مقرر لاستعراض نتائجه ورسومه البيانية وتعديل درجات الاختبار وأعمال السنة لمتدربيه.
                </p>
              </div>

              {/* Department Selector */}
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="text-xs font-bold text-[#4A3222] ml-1">القسم:</span>
                <button
                  onClick={() => setSelectedDeptFilter('all')}
                  className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                    selectedDeptFilter === 'all'
                      ? 'bg-[#3E2718] text-[#FAF7F2] shadow-xs'
                      : 'bg-white border border-[#D8C7B5] text-[#6D5545] hover:text-[#2B180D]'
                  }`}
                >
                  كافة التخصصات
                </button>
                {departments.map(dept => (
                  <button
                    key={dept.id}
                    onClick={() => setSelectedDeptFilter(dept.id)}
                    className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                      selectedDeptFilter === dept.id
                        ? 'bg-[#8A5832] text-white shadow-xs'
                        : 'bg-white border border-[#D8C7B5] text-[#6D5545] hover:text-[#2B180D]'
                    }`}
                  >
                    {dept.name}
                  </button>
                ))}
              </div>
            </div>

            {/* Level Quick Filter Buttons */}
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="text-xs font-bold text-[#4A3222] ml-1">تصفية المستوى:</span>
              <button
                onClick={() => setSelectedLevelFilter('all')}
                className={`px-2.5 py-1 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                  selectedLevelFilter === 'all'
                    ? 'bg-[#3E2718] text-[#FAF7F2] shadow-xs'
                    : 'bg-[#EDE3D6] text-[#6D5545] hover:text-[#2B180D]'
                }`}
              >
                كافة المستويات (1-8 + التكميلي)
              </button>
              {ALL_LEVELS.map(lvl => (
                <button
                  key={lvl}
                  onClick={() => setSelectedLevelFilter(lvl)}
                  className={`px-2 py-1 rounded-lg text-[11px] font-bold transition-all cursor-pointer ${
                    selectedLevelFilter === lvl
                      ? 'bg-[#3E2718] text-[#FAF7F2] shadow-xs'
                      : 'bg-[#EDE3D6] text-[#6D5545] hover:text-[#2B180D]'
                  }`}
                >
                  {formatLevelLabel(lvl)}
                </button>
              ))}
            </div>

            {/* Courses Hierarchical Grid */}
            <div className="space-y-4 max-h-[500px] overflow-y-auto pr-1">
              {coursesByLevel
                .filter(lvlObj => selectedLevelFilter === 'all' || lvlObj.level === selectedLevelFilter)
                .filter(lvlObj => lvlObj.courses.length > 0 || selectedLevelFilter === lvlObj.level)
                .map(lvlObj => (
                  <div key={lvlObj.level} className="space-y-2">
                    <div className="flex items-center justify-between text-xs font-black text-[#5C4535] bg-[#F2ECE3] px-3 py-1.5 rounded-xl border border-[#E6DACD]">
                      <div className="flex items-center gap-2">
                        <span className="w-2.5 h-2.5 rounded-full bg-[#8A5832]" />
                        <span>{formatFullLevelLabel(lvlObj.level)}</span>
                      </div>
                      <span className="text-[10px] text-[#7A6354] font-bold">
                        {lvlObj.courses.length} مقرر تدريبي معتمد
                      </span>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                      {lvlObj.courses.map(course => {
                        const isSelected = selectedCourseForDrilldown?.code === course.code;
                        const courseSubs = submissions.filter(s => s.courseCode === course.code);
                        const courseDept = departments.find(d => d.id === course.departmentId);

                        const avgEx = courseSubs.length > 0
                          ? Math.round(courseSubs.reduce((sum, s) => sum + (s.examScore !== undefined ? s.examScore : 0), 0) / courseSubs.length)
                          : 0;
                        const avgCw = courseSubs.length > 0
                          ? Math.round(courseSubs.reduce((sum, s) => sum + (s.courseworkScore !== undefined ? s.courseworkScore : 0), 0) / courseSubs.length)
                          : 0;
                        const avgTot = Math.min(100, avgEx + avgCw);

                        return (
                          <div
                            key={course.code}
                            onClick={() => setSelectedCourseForDrilldown(isSelected ? null : course)}
                            className={`p-3.5 rounded-2xl border text-right transition-all cursor-pointer flex flex-col justify-between ${
                              isSelected
                                ? 'bg-white border-[#8A5832] ring-2 ring-[#8A5832]/30 shadow-md'
                                : 'bg-white/80 hover:bg-white border-[#DDD0C0] hover:border-[#8A5832] shadow-xs'
                            }`}
                          >
                            <div>
                              <div className="flex items-start justify-between gap-1.5 mb-1.5">
                                <span className="text-[10px] font-mono font-bold px-2 py-0.5 rounded bg-[#FAF7F2] text-[#8A5832] border border-[#DDD0C0]">
                                  {course.code}
                                </span>
                                <span className="text-[10px] font-bold text-[#3A5A40] bg-[#EBF3EC] px-2 py-0.5 rounded-full border border-[#C5DEC9]">
                                  {courseDept?.name || 'هندسي'}
                                </span>
                              </div>

                              <h4 className="font-bold text-xs text-[#2B180D] line-clamp-1 mb-1">
                                {course.nameAr}
                              </h4>
                              <p className="text-[10px] text-[#7A6354] line-clamp-1 mb-2">
                                {course.nameEn}
                              </p>
                            </div>

                            <div className="pt-2 border-t border-[#F0E6DC] space-y-1.5">
                              {/* 60 / 40 Breakdown Badges */}
                              <div className="grid grid-cols-2 gap-1 text-center text-[10px]">
                                <div className="p-1 rounded bg-[#FAF7F2] border border-[#E0D5C7]">
                                  <span className="text-[#7A6354] block">الاختبار:</span>
                                  <strong className="text-[#8A5832]">{avgEx} / 60</strong>
                                </div>
                                <div className="p-1 rounded bg-[#EBF3EC] border border-[#C5DEC9]">
                                  <span className="text-[#588157] block">أعمال السنة:</span>
                                  <strong className="text-[#3A5A40]">{avgCw} / 40</strong>
                                </div>
                              </div>

                              <div className="flex items-center justify-between text-[11px] pt-1 font-bold">
                                <span className="text-[#2B180D]">المجموع: {avgTot} / 100</span>
                                <span className="text-[#8A5832] flex items-center gap-0.5">
                                  {isSelected ? 'إغلاق التفاصيل' : 'استعراض النتائج'}
                                  <ChevronLeft className="w-3 h-3" />
                                </span>
                              </div>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                ))}
            </div>
          </div>

          {/* Recharts Specialty & Grade Analytics Panel */}
          <div className="p-5 rounded-3xl bg-[#FAF7F2] border border-[#DDD0C0] shadow-sm">
            <SpecialtyResultsRecharts departmentId={selectedDeptFilter} />
          </div>

          {/* ================= DEDICATED COURSE DRILLDOWN: Results, Charts & Grade Editing ================= */}
          {selectedCourseForDrilldown && (
            <div
              ref={courseDrilldownRef}
              className="p-6 rounded-3xl bg-white border border-[#8A5832]/40 shadow-xl space-y-6"
            >
              {/* Header of Selected Course */}
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-[#E6DACD]">
                <div>
                  <div className="flex items-center gap-2 mb-1">
                    <span className="px-2.5 py-0.5 rounded-full bg-[#FAF0E4] text-[#8A5832] border border-[#E0CEBA] text-xs font-bold">
                      {formatLevelLabel(selectedCourseForDrilldown.level)}
                    </span>
                    <span className="px-2.5 py-0.5 rounded-full bg-[#EBF3EC] text-[#3A5A40] border border-[#C5DEC9] text-xs font-bold">
                      {departments.find(d => d.id === selectedCourseForDrilldown.departmentId)?.name}
                    </span>
                    <span className="text-xs font-mono font-bold text-[#7A6354]">
                      كود: {selectedCourseForDrilldown.code}
                    </span>
                  </div>
                  <h3 className="text-lg font-black text-[#2B180D]">
                    كشف نتائج وتحليلات مقرر: {selectedCourseForDrilldown.nameAr}
                  </h3>
                  <p className="text-xs text-[#6B5344]">
                    نظام تقييم معتمد: 60 درجة للاختبار النهائي + 40 درجة لأعمال السنة (المجموع الكلي من 100)
                  </p>
                </div>

                <button
                  type="button"
                  onClick={() => setSelectedCourseForDrilldown(null)}
                  className="px-3 py-1.5 rounded-xl bg-[#EDE3D6] hover:bg-[#E2D5C7] text-[#4A3222] font-bold text-xs cursor-pointer self-start sm:self-auto"
                >
                  إغلاق استعراض المقرر
                </button>
              </div>

              {/* 4 Dedicated KPIs for this course */}
              {(() => {
                const cSubs = submissions.filter(s => s.courseCode === selectedCourseForDrilldown.code);
                const count = cSubs.length;
                const cExamAvg = count > 0
                  ? Math.round(cSubs.reduce((sum, s) => sum + (s.examScore !== undefined ? s.examScore : 0), 0) / count)
                  : 0;
                const cCwAvg = count > 0
                  ? Math.round(cSubs.reduce((sum, s) => sum + (s.courseworkScore !== undefined ? s.courseworkScore : 0), 0) / count)
                  : 0;
                const cTotAvg = Math.min(100, cExamAvg + cCwAvg);
                const cPassCount = cSubs.filter(s => s.isPassed).length;
                const cPassRate = count > 0 ? Math.round((cPassCount / count) * 100) : 0;

                return (
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                    <div className="p-4 rounded-2xl bg-[#FAF7F2] border border-[#DDD0C0] text-center">
                      <div className="text-[11px] text-[#7A6354] font-semibold mb-0.5">متوسط درجة الاختبار</div>
                      <div className="text-2xl font-black text-[#8A5832] tabular-nums">
                        {cExamAvg} <span className="text-xs font-bold text-[#7A6354]">/ 60</span>
                      </div>
                      <div className="text-[10px] text-[#8A7363] mt-0.5 font-medium">الحد الأقصى: 60 درجة</div>
                    </div>

                    <div className="p-4 rounded-2xl bg-[#FAF7F2] border border-[#DDD0C0] text-center">
                      <div className="text-[11px] text-[#7A6354] font-semibold mb-0.5">متوسط أعمال السنة</div>
                      <div className="text-2xl font-black text-[#3A5A40] tabular-nums">
                        {cCwAvg} <span className="text-xs font-bold text-[#7A6354]">/ 40</span>
                      </div>
                      <div className="text-[10px] text-[#8A7363] mt-0.5 font-medium">الحد الأقصى: 40 درجة</div>
                    </div>

                    <div className="p-4 rounded-2xl bg-[#FAF7F2] border border-[#DDD0C0] text-center">
                      <div className="text-[11px] text-[#7A6354] font-semibold mb-0.5">المجموع الكلي المتوسط</div>
                      <div className="text-2xl font-black text-[#2B180D] tabular-nums">
                        {cTotAvg} <span className="text-xs font-bold text-[#7A6354]">/ 100</span>
                      </div>
                      <div className="text-[10px] text-[#8A7363] mt-0.5 font-medium">التقدير: {getGradeTitle(cTotAvg).title}</div>
                    </div>

                    <div className="p-4 rounded-2xl bg-[#FAF7F2] border border-[#DDD0C0] text-center">
                      <div className="text-[11px] text-[#7A6354] font-semibold mb-0.5">نسبة النجاح والاجتياز</div>
                      <div className="text-2xl font-black text-[#2B180D] tabular-nums">
                        {cPassRate}%
                      </div>
                      <div className="text-[10px] text-[#8A7363] mt-0.5 font-medium">اجتياز حد 60 درجة</div>
                    </div>
                  </div>
                );
              })()}

              {/* Recharts Breakdown for Selected Course */}
              {(() => {
                const cSubs = submissions.filter(s => s.courseCode === selectedCourseForDrilldown.code);
                if (cSubs.length === 0) return null;
                const chartRows = cSubs.map(s => ({
                  name: s.traineeName.split(' ').slice(0, 2).join(' '),
                  الاختبار: s.examScore !== undefined ? s.examScore : Math.round((s.percentage / 100) * 60),
                  أعمال_السنة: s.courseworkScore !== undefined ? s.courseworkScore : 32
                }));
                return (
                  <div className="bg-[#FAF7F2] border border-[#E6DACD] rounded-2xl p-4 space-y-2">
                    <div className="text-xs font-black text-[#2B180D]">
                      التوزيع البياني لدرجات الاختبار (60) وأعمال السنة (40) لمتدربي المقرر
                    </div>
                    <div style={{ width: '100%', height: 205 }} dir="ltr">
                      <ResponsiveContainer width="100%" height="100%" minWidth={0}>
                        <BarChart data={chartRows}>
                          <CartesianGrid strokeDasharray="3 3" stroke="#E6DACD" />
                          <XAxis dataKey="name" tick={{ fill: '#4B3425', fontSize: 10, fontWeight: 700 }} />
                          <YAxis domain={[0, 100]} tick={{ fill: '#6B5344', fontSize: 10 }} />
                          <Tooltip contentStyle={chartTooltipStyle} />
                          <Legend wrapperStyle={{ fontSize: 10, fontWeight: 700, direction: 'rtl' }} />
                          <Bar dataKey="الاختبار" stackId="g" name="الاختبار (/60)" fill="#3E2718" maxBarSize={30} />
                          <Bar dataKey="أعمال_السنة" stackId="g" name="أعمال السنة (/40)" fill="#3A5A40" radius={[5, 5, 0, 0]} maxBarSize={30} />
                        </BarChart>
                      </ResponsiveContainer>
                    </div>
                  </div>
                );
              })()}

              {/* Trainees Roster with 60/40 Grade Management Table */}
              <div className="space-y-3">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <h4 className="text-xs font-bold text-[#2B180D] flex items-center gap-2">
                    <UserCheck className="w-4 h-4 text-[#8A5832]" />
                    <span>كشف درجات المتدربين المسجلين في هذا المقرر (إمكانية التعديل المباشر)</span>
                  </h4>

                  <div className="relative w-full sm:w-64">
                    <Search className="w-3.5 h-3.5 text-[#8A7363] absolute right-3 top-2.5" />
                    <input
                      type="text"
                      placeholder="بحث باسم المتدرب أو رقم الهوية..."
                      value={drilldownSearch}
                      onChange={e => setDrilldownSearch(e.target.value)}
                      className="w-full pl-3 pr-8 py-1.5 bg-[#FAF7F2] border border-[#D8C7B5] rounded-xl text-xs text-[#2B180D] focus:outline-none focus:border-[#8A5832]"
                    />
                  </div>
                </div>

                <div className="border border-[#DDD0C0] rounded-2xl overflow-hidden shadow-xs">
                  <div className="overflow-x-auto">
                    <table className="w-full text-right border-collapse">
                      <thead>
                        <tr className="border-b border-[#E6DACD] bg-[#FAF7F2] text-[11px] font-bold text-[#6D5545]">
                          <th className="py-2.5 px-4">اسم المتدرب</th>
                          <th className="py-2.5 px-4">رقم الهوية الوطنية</th>
                          <th className="py-2.5 px-3 text-center">الاختبار (من 60)</th>
                          <th className="py-2.5 px-3 text-center">أعمال السنة (من 40)</th>
                          <th className="py-2.5 px-3 text-center">المجموع (من 100)</th>
                          <th className="py-2.5 px-3 text-center">التقدير</th>
                          <th className="py-2.5 px-3 text-center">الحالة</th>
                          <th className="py-2.5 px-4 text-center">الإجراءات</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#EFE6DC] text-xs">
                        {(() => {
                          const relevantSubs = submissions.filter(
                            s => s.courseCode === selectedCourseForDrilldown.code
                          );
                          const enrolledTrainees = trainees.filter(
                            t => t.departmentId === selectedCourseForDrilldown.departmentId && t.levelNumber === selectedCourseForDrilldown.level
                          );

                          // Combine real submissions with enrolled trainees not yet examined (0 / 0)
                          const submittedTraineeIds = new Set(relevantSubs.map(s => s.traineeId));
                          const unexaminedRows = enrolledTrainees
                            .filter(t => !submittedTraineeIds.has(t.id))
                            .map(t => ({
                              id: `enrolled-${t.id}-${selectedCourseForDrilldown.code}`,
                              examId: '',
                              examTitle: selectedCourseForDrilldown.nameAr,
                              departmentId: selectedCourseForDrilldown.departmentId,
                              courseCode: selectedCourseForDrilldown.code,
                              traineeId: t.id,
                              traineeName: t.name,
                              traineeNationalId: t.nationalId,
                              score: 0,
                              totalScore: 60,
                              percentage: 0,
                              isPassed: false,
                              submittedAt: '',
                              answers: {},
                              examScore: 0,
                              courseworkScore: 0,
                              finalTotalScore: 0,
                              isRealSubmission: false
                            }));

                          const displayRows = [
                            ...relevantSubs.map(s => ({ ...s, isRealSubmission: true })),
                            ...unexaminedRows
                          ];

                          const filteredRows = displayRows.filter(r =>
                            r.traineeName.toLowerCase().includes(drilldownSearch.toLowerCase()) ||
                            (r.traineeNationalId && r.traineeNationalId.includes(drilldownSearch))
                          );

                          if (filteredRows.length === 0) {
                            return (
                              <tr>
                                <td colSpan={8} className="py-8 text-center text-[#8A7363]">
                                  لا توجد سجلات متدربين مطابقة للبحث
                                </td>
                              </tr>
                            );
                          }

                          return filteredRows.map(row => {
                            const ex = row.examScore !== undefined ? row.examScore : 0;
                            const cw = row.courseworkScore !== undefined ? row.courseworkScore : 0;
                            const tot = Math.min(100, ex + cw);
                            const gr = getGradeTitle(tot);

                            return (
                              <tr key={row.id} className="hover:bg-[#FAF7F2]/60 transition-colors">
                                <td className="py-2.5 px-4 font-bold text-[#2B180D]">
                                  {row.traineeName}
                                </td>
                                <td className="py-2.5 px-4 font-mono text-[11px] text-[#7A6354]">
                                  {row.traineeNationalId || '—'}
                                </td>
                                <td className="py-2.5 px-3 text-center tabular-nums font-bold text-[#2B180D]">
                                  <span className="px-2 py-0.5 rounded bg-[#FAF7F2] border border-[#DDD0C0]">
                                    {ex} <span className="text-[10px] text-[#8A7363]">/ 60</span>
                                  </span>
                                </td>
                                <td className="py-2.5 px-3 text-center tabular-nums font-bold text-[#3A5A40]">
                                  <span className="px-2 py-0.5 rounded bg-[#EBF3EC] border border-[#C5DEC9]">
                                    {cw} <span className="text-[10px] text-[#588157]">/ 40</span>
                                  </span>
                                </td>
                                <td className="py-2.5 px-3 text-center tabular-nums font-black text-[#8A5832] text-sm">
                                  {tot} <span className="text-[10px] text-[#8A7363]">/ 100</span>
                                </td>
                                <td className="py-2.5 px-3 text-center">
                                  {row.isRealSubmission ? (
                                    <span className={`text-[10px] font-bold px-2 py-0.5 rounded-md border ${gr.color}`}>
                                      {gr.title}
                                    </span>
                                  ) : (
                                    <span className="text-[10px] font-bold px-2 py-0.5 rounded-md border bg-[#F3EEE7] text-[#7A6354] border-[#DDD0C0]">
                                      لم يختبر بعد
                                    </span>
                                  )}
                                </td>
                                <td className="py-2.5 px-3 text-center">
                                  {row.isRealSubmission ? (
                                    <span
                                      className={`text-[10px] font-bold px-2.5 py-0.5 rounded-full border ${
                                        tot >= 60
                                          ? 'bg-[#EBF3EC] text-[#3A5A40] border-[#C5DEC9]'
                                          : 'bg-[#FDF0EE] text-[#A24838] border-[#F2C4BE]'
                                      }`}
                                    >
                                      {tot >= 60 ? 'ناجح' : 'راسب'}
                                    </span>
                                  ) : (
                                    <span className="text-[10px] font-bold px-2.5 py-0.5 rounded-full border bg-[#FAF7F2] text-[#8A7363] border-[#DDD0C0]">
                                      مسجل بالمقرر
                                    </span>
                                  )}
                                </td>
                                <td className="py-2.5 px-4 text-center">
                                  {row.isRealSubmission ? (
                                    <button
                                      type="button"
                                      onClick={() => handleOpenEditGrade(row as ExamSubmission)}
                                      className="px-2.5 py-1 rounded-lg bg-[#FAF0E4] hover:bg-[#F2E0CE] text-[#8A5832] border border-[#E0CEBA] font-bold text-[11px] flex items-center gap-1 mx-auto transition-colors cursor-pointer"
                                    >
                                      <Edit3 className="w-3 h-3" />
                                      <span>تعديل الدرجة</span>
                                    </button>
                                  ) : (
                                    <span className="text-[10px] text-[#8A7363]">بانتظار الاختبار</span>
                                  )}
                                </td>
                              </tr>
                            );
                          });
                        })()}
                      </tbody>
                    </table>
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>
      )}

      {activeCategory === 'engineering_kpi' && (
        <EngineeringKpiComparisonPanel onOpenDepartment={onOpenDepartment} />
      )}

      {/* ================= SECONDARY VIEWS: Charts by category ================= */}
      {activeCategory !== 'courses_levels' && activeCategory !== 'engineering_kpi' && (
        <div className="space-y-6">
          {/* 4 Summary Stat Cards */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
            <div className="p-4 rounded-2xl bg-[#FAF7F2] border border-[#E0D5C7] shadow-xs">
              <div className="flex items-center justify-between text-[#7A6354] text-xs mb-2">
                <span>إجمالي بنك الاختبارات</span>
                <BookOpen className="w-4 h-4 text-[#8A5832]" />
              </div>
              <div className="text-2xl font-black text-[#2B180D] tabular-nums">
                {totalExamsCount} <span className="text-xs font-semibold text-[#8A7363]">اختباراً</span>
              </div>
              <div className="text-[11px] text-[#8A5832] mt-1 font-bold">
                موزعة على الأقسام الخمسة ({departments.length} أقسام)
              </div>
            </div>

            <div className="p-4 rounded-2xl bg-[#FAF7F2] border border-[#E0D5C7] shadow-xs">
              <div className="flex items-center justify-between text-[#7A6354] text-xs mb-2">
                <span>متوسط نسبة الاستجابة</span>
                <TrendingUp className="w-4 h-4 text-[#3A5A40]" />
              </div>
              <div className="text-2xl font-black text-[#2B180D] tabular-nums">
                {deptStats.length > 0
                  ? `${Math.round(deptStats.reduce((s, d) => s + d.responseRate, 0) / deptStats.length)}%`
                  : '0%'}
              </div>
              <div className="text-[11px] text-[#3A5A40] mt-1 font-bold">
                معدل إتمام جلسات الاختبار ({totalSubmissionsCount} استجابة)
              </div>
            </div>

            <div className="p-4 rounded-2xl bg-[#FAF7F2] border border-[#E0D5C7] shadow-xs">
              <div className="flex items-center justify-between text-[#7A6354] text-xs mb-2">
                <span>متوسط الدرجات العام</span>
                <Award className="w-4 h-4 text-[#B87C40]" />
              </div>
              <div className="text-2xl font-black text-[#2B180D] tabular-nums">
                {averageScore}%
              </div>
              <div className="text-[11px] text-[#B87C40] mt-1 font-bold">
                نسبة النجاح الإجمالية: {passRate}%
              </div>
            </div>

            <div className="p-4 rounded-2xl bg-[#FAF7F2] border border-[#E0D5C7] shadow-xs">
              <div className="flex items-center justify-between text-[#7A6354] text-xs mb-2">
                <span>المتدربين المقيدين</span>
                <Users className="w-4 h-4 text-[#6A4A3A]" />
              </div>
              <div className="text-2xl font-black text-[#2B180D] tabular-nums">
                {totalTraineesCount} <span className="text-xs font-semibold text-[#8A7363]">متدرباً</span>
              </div>
              <div className="text-[11px] text-[#6A4A3A] mt-1 font-bold">
                عبر المستويات الثمانية + التكميلي
              </div>
            </div>
          </div>

          {/* Main Chart Card with Chart Type Selector */}
          <div className="p-6 rounded-3xl bg-[#FAF7F2] border border-[#DDD0C0] shadow-md space-y-6">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-[#E6DACD]">
              <div>
                <h3 className="text-base font-bold text-[#2B180D] flex items-center gap-2">
                  <span className="w-2.5 h-2.5 rounded-full bg-[#8A5832]" />
                  <span>
                    {activeCategory === 'exams' && 'تحليل وتوزيع الاختبارات'}
                    {activeCategory === 'responses' && 'تحليل ومؤشرات نسب الاستجابة'}
                    {activeCategory === 'scores' && 'تحليل ومنحنى الدرجات والتقديرات'}
                    {activeCategory === 'trainees' && 'تحليل توزيع المتدربين على المستويات'}
                  </span>
                </h3>
                <span className="text-[11px] text-[#7A6354] mt-0.5 block">
                  اختر نوع الرسم البياني المطلوب لعرض هذا العنصر
                </span>
              </div>

              {/* Chart Type Tabs */}
              <div className="flex items-center gap-1 p-1 bg-[#ECE1D4] border border-[#D8C7B5] rounded-xl self-start sm:self-auto">
                <button
                  onClick={() => setChartType('all')}
                  className={`px-3 py-1.5 text-xs font-bold rounded-lg transition-all cursor-pointer ${
                    chartType === 'all'
                      ? 'bg-[#3E2718] text-[#FAF7F2] shadow-xs'
                      : 'text-[#6D5545] hover:text-[#2B180D]'
                  }`}
                >
                  عرض الأنواع معاً
                </button>
                <button
                  onClick={() => setChartType('bar')}
                  className={`px-2.5 py-1.5 text-xs font-bold rounded-lg transition-all flex items-center gap-1 cursor-pointer ${
                    chartType === 'bar'
                      ? 'bg-[#3E2718] text-[#FAF7F2] shadow-xs'
                      : 'text-[#6D5545] hover:text-[#2B180D]'
                  }`}
                >
                  <BarChart3 className="w-3.5 h-3.5" />
                  <span>أعمدة</span>
                </button>
                <button
                  onClick={() => setChartType('line')}
                  className={`px-2.5 py-1.5 text-xs font-bold rounded-lg transition-all flex items-center gap-1 cursor-pointer ${
                    chartType === 'line'
                      ? 'bg-[#3E2718] text-[#FAF7F2] shadow-xs'
                      : 'text-[#6D5545] hover:text-[#2B180D]'
                  }`}
                >
                  <LineChartIcon className="w-3.5 h-3.5" />
                  <span>خطوط</span>
                </button>
                <button
                  onClick={() => setChartType('pie')}
                  className={`px-2.5 py-1.5 text-xs font-bold rounded-lg transition-all flex items-center gap-1 cursor-pointer ${
                    chartType === 'pie'
                      ? 'bg-[#3E2718] text-[#FAF7F2] shadow-xs'
                      : 'text-[#6D5545] hover:text-[#2B180D]'
                  }`}
                >
                  <PieChartIcon className="w-3.5 h-3.5" />
                  <span>دوائر</span>
                </button>
              </div>
            </div>

            {/* Chart Area */}
            {chartType === 'all' ? (
              <div className="space-y-6">
                <div className="p-4 rounded-2xl bg-[#F6F1EA] border border-[#E5DACD]">
                  <h4 className="text-xs font-bold text-[#3E2718] flex items-center gap-1.5 mb-3">
                    <BarChart3 className="w-4 h-4 text-[#8A5832]" />
                    <span>أولاً: الأعمدة البيانية (Bar Chart)</span>
                  </h4>
                  {renderBarChart()}
                </div>

                <div className="p-4 rounded-2xl bg-[#F6F1EA] border border-[#E5DACD]">
                  <h4 className="text-xs font-bold text-[#3E2718] flex items-center gap-1.5 mb-3">
                    <LineChartIcon className="w-4 h-4 text-[#8A5832]" />
                    <span>ثانياً: الخطوط البيانية والمنحنى الاتجاهي (Line Chart)</span>
                  </h4>
                  {renderLineChart()}
                </div>

                <div className="p-4 rounded-2xl bg-[#F6F1EA] border border-[#E5DACD]">
                  <h4 className="text-xs font-bold text-[#3E2718] flex items-center gap-1.5 mb-3">
                    <PieChartIcon className="w-4 h-4 text-[#8A5832]" />
                    <span>ثالثاً: الدوائر والقطاعات البيانية (Pie / Donut Chart)</span>
                  </h4>
                  {renderPieChart()}
                </div>
              </div>
            ) : (
              <div className="p-4 rounded-2xl bg-[#F6F1EA] border border-[#E5DACD]">
                {chartType === 'bar' && renderBarChart()}
                {chartType === 'line' && renderLineChart()}
                {chartType === 'pie' && renderPieChart()}
              </div>
            )}
          </div>
        </div>
      )}

      {/* Edit Grade Modal for Administration */}
      {editingSubmission && (
        <div className="fixed inset-0 z-50 bg-[#2B180D]/75 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-[#FAF7F2] border border-[#DDD0C0] rounded-3xl max-w-md w-full p-6 shadow-2xl space-y-4 text-xs">
            <div className="flex items-center justify-between pb-3 border-b border-[#E6DACD]">
              <div className="flex items-center gap-2">
                <div className="p-2 rounded-xl bg-[#FAF0E4] text-[#8A5832]">
                  <Edit3 className="w-4 h-4" />
                </div>
                <div>
                  <h4 className="font-bold text-sm text-[#2B180D]">تعديل درجات المتدرب (صلاحيات الإدارة)</h4>
                  <p className="text-[11px] text-[#7A6354]">
                    {editingSubmission.traineeName} • {editingSubmission.courseCode}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setEditingSubmission(null)}
                className="text-[#8A7363] hover:text-[#2B180D] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {editSaveNotification && (
              <div className="p-2.5 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                <span>{editSaveNotification}</span>
              </div>
            )}

            <form onSubmit={handleSaveGrade} className="space-y-4">
              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="font-bold text-[#4B3425]">درجة الاختبار النهائي (من 60 درجة) *</label>
                  <span className="text-[10px] text-[#8A5832] font-semibold">الحد الأقصى 60</span>
                </div>
                <input
                  type="number"
                  min="0"
                  max="60"
                  required
                  value={editExamScore}
                  onChange={e => setEditExamScore(Math.min(60, Math.max(0, Number(e.target.value))))}
                  className="w-full px-3 py-2 bg-white border border-[#D8C7B5] rounded-xl text-sm font-bold text-[#2B180D] focus:outline-none focus:border-[#8A5832]"
                />
              </div>

              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="font-bold text-[#4B3425]">درجة أعمال السنة والأنشطة (من 40 درجة) *</label>
                  <span className="text-[10px] text-[#3A5A40] font-semibold">الحد الأقصى 40</span>
                </div>
                <input
                  type="number"
                  min="0"
                  max="40"
                  required
                  value={editCourseworkScore}
                  onChange={e => setEditCourseworkScore(Math.min(40, Math.max(0, Number(e.target.value))))}
                  className="w-full px-3 py-2 bg-white border border-[#D8C7B5] rounded-xl text-sm font-bold text-[#3A5A40] focus:outline-none focus:border-[#3A5A40]"
                />
              </div>

              {/* Live Calculated Total */}
              <div className="p-3.5 rounded-2xl bg-[#EDE3D6] border border-[#D8C7B5] flex items-center justify-between">
                <div>
                  <div className="text-[10px] text-[#6D5545] font-semibold">المجموع النهائي الكلي</div>
                  <div className="text-xl font-black text-[#8A5832]">
                    {Math.min(100, editExamScore + editCourseworkScore)} / 100
                  </div>
                </div>
                <div className="text-left">
                  <div className="text-[10px] text-[#6D5545] font-semibold">التقدير والنتيجة</div>
                  <div className="text-xs font-bold text-[#2B180D] mt-0.5">
                    {getGradeTitle(editExamScore + editCourseworkScore).title} •{' '}
                    <span className={editExamScore + editCourseworkScore >= 60 ? 'text-[#3A5A40]' : 'text-red-700'}>
                      {editExamScore + editCourseworkScore >= 60 ? 'ناجح' : 'راسب'}
                    </span>
                  </div>
                </div>
              </div>

              <div className="flex items-center gap-2 pt-2">
                <button
                  type="submit"
                  className="flex-1 py-2.5 rounded-xl bg-[#3E2718] hover:bg-[#2B180D] text-[#FAF7F2] font-bold text-xs flex items-center justify-center gap-1.5 cursor-pointer shadow-sm transition-all"
                >
                  <Save className="w-4 h-4 text-[#E2B77D]" />
                  <span>تأكيد وحفظ التعديلات</span>
                </button>
                <button
                  type="button"
                  onClick={() => setEditingSubmission(null)}
                  className="px-4 py-2.5 rounded-xl bg-[#E2D5C7] text-[#4A3222] font-bold text-xs cursor-pointer"
                >
                  إلغاء
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </section>
  );
};
