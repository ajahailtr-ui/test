import React, { useMemo, useRef, useState } from 'react';
import {
  Award,
  BarChart3,
  ChevronDown,
  ChevronUp,
  ClipboardList,
  Download,
  FileDown,
  Filter,
  MessageSquare,
  Search,
  Star
} from 'lucide-react';
import {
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
import * as XLSX from 'xlsx';
import { useApp } from '../../context/AppContext';
import { DepartmentId, TraineeSurveyResult } from '../../types';
import { downloadElementAsPdf } from '../../utils/pdfExport';
import { isSurveyVisibleToUser } from '../../utils/permissions';

interface SurveyResultsSectionProps {
  departmentId?: DepartmentId;
}

const RATING_BADGE_MAP: Record<TraineeSurveyResult['ratingLevel'], string> = {
  ممتاز: 'bg-[#EBF3EC] text-[#2C4A32] border-[#C5DEC9]',
  'جيد جداً': 'bg-[#F0F7F1] text-[#3A5A40] border-[#C5DEC9]',
  جيد: 'bg-[#FAF0E4] text-[#8A5832] border-[#E0CEBA]',
  مقبول: 'bg-amber-50 text-amber-800 border-amber-200',
  ضعيف: 'bg-rose-50 text-rose-800 border-rose-200'
};

export const SurveyResultsSection: React.FC<SurveyResultsSectionProps> = ({ departmentId }) => {
  const { currentUser, courses, surveys, departments } = useApp();

  const [searchTerm, setSearchTerm] = useState('');
  const [selectedDeptFilter, setSelectedDeptFilter] = useState<DepartmentId | 'all'>(
    departmentId || 'all'
  );
  const [selectedCourseFilter, setSelectedCourseFilter] = useState<string>('all');
  const [expandedSurveyId, setExpandedSurveyId] = useState<string | null>(null);
  const [isExportingPdf, setIsExportingPdf] = useState(false);
  const surveyReportRef = useRef<HTMLDivElement>(null);

  const scopedByDept = useMemo(() => {
    const byDept =
      selectedDeptFilter === 'all'
        ? surveys
        : surveys.filter(s => s.departmentId === selectedDeptFilter);

    return byDept.filter(s => isSurveyVisibleToUser(currentUser, s, courses));
  }, [surveys, selectedDeptFilter, currentUser, courses]);

  const uniqueCourseNames = useMemo(() => {
    const names = new Set<string>();
    scopedByDept.forEach(s => {
      if (s.courseName) names.add(s.courseName);
    });
    return Array.from(names);
  }, [scopedByDept]);

  const filteredSurveys = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    return scopedByDept.filter(s => {
      const matchesCourse =
        selectedCourseFilter === 'all' || s.courseName === selectedCourseFilter;
      const matchesSearch =
        !q ||
        s.traineeName.toLowerCase().includes(q) ||
        s.courseName.toLowerCase().includes(q) ||
        s.trainerName.toLowerCase().includes(q) ||
        s.examTitle.toLowerCase().includes(q) ||
        (s.traineeNationalId || '').toLowerCase().includes(q);
      return matchesCourse && matchesSearch;
    });
  }, [scopedByDept, selectedCourseFilter, searchTerm]);

  const stats = useMemo(() => {
    const total = filteredSurveys.length;
    if (total === 0) {
      return {
        total: 0,
        overallAvg: 0,
        satisfactionPct: 0,
        domains: [
          { label: 'مصادر التعلم', avg: 0 },
          { label: 'معايير الأنشطة', avg: 0 },
          { label: 'إستراتيجيات وطرائق التدريس', avg: 0 },
          { label: 'المهام التعليمية', avg: 0 },
          { label: 'نسب تقييم أعمال المتدربين', avg: 0 }
        ]
      };
    }

    const round2 = (n: number) => Math.round(n * 100) / 100;
    const sumOverall = filteredSurveys.reduce((acc, s) => acc + (s.averageScore || 0), 0);
    const satisfiedCount = filteredSurveys.filter(s => (s.averageScore || 0) >= 3.5).length;

    const avgDomain = (key: keyof TraineeSurveyResult['domainAverages']) =>
      round2(
        filteredSurveys.reduce((acc, s) => acc + (s.domainAverages?.[key] || 0), 0) / total
      );

    return {
      total,
      overallAvg: round2(sumOverall / total),
      satisfactionPct: Math.round((satisfiedCount / total) * 100),
      domains: [
        { label: '1. مصادر التعلم', avg: avgDomain('learningSources') },
        { label: '2. معايير الأنشطة', avg: avgDomain('activities') },
        { label: '3. إستراتيجيات وطرائق التدريس', avg: avgDomain('teachingMethods') },
        { label: '4. المهام التعليمية', avg: avgDomain('tasks') },
        { label: '5. نسب تقييم أعمال المتدربين', avg: avgDomain('evaluation') }
      ]
    };
  }, [filteredSurveys]);

  const ratingDistribution = useMemo(() => {
    const order: Array<{ level: TraineeSurveyResult['ratingLevel']; color: string }> = [
      { level: 'ممتاز', color: '#3A5A40' },
      { level: 'جيد جداً', color: '#588157' },
      { level: 'جيد', color: '#C89D66' },
      { level: 'مقبول', color: '#D4A373' },
      { level: 'ضعيف', color: '#A24838' }
    ];
    return order
      .map(item => ({
        name: item.level,
        count: filteredSurveys.filter(s => s.ratingLevel === item.level).length,
        color: item.color
      }))
      .filter(d => d.count > 0);
  }, [filteredSurveys]);

  const handleExportPdf = async () => {
    if (!surveyReportRef.current || isExportingPdf) return;
    setIsExportingPdf(true);
    try {
      await downloadElementAsPdf({
        element: surveyReportRef.current,
        fileName: `استطلاع_آراء_المتدربين_${new Date().toISOString().slice(0, 10)}.pdf`,
        backgroundColor: '#FAF7F2'
      });
    } finally {
      setIsExportingPdf(false);
    }
  };

  const handleExportExcel = () => {
    if (filteredSurveys.length === 0) return;
    const rows = filteredSurveys.map((s, idx) => ({
      م: idx + 1,
      اسم_المتدرب: s.traineeName,
      الهوية: s.traineeNationalId || '—',
      المقرر: s.courseName,
      الرمز: s.courseCode,
      التخصص: s.courseSpecialization,
      المستوى: s.courseLevel,
      المدرب: s.trainerName,
      نوع_المقرر: s.courseType,
      التاريخ: s.courseDate,
      التاريخ_الهجري: s.courseDateHijri || '',
      مصادر_التعلم: s.domainAverages.learningSources,
      معايير_الأنشطة: s.domainAverages.activities,
      طرائق_التدريس: s.domainAverages.teachingMethods,
      المهام_التعليمية: s.domainAverages.tasks,
      نسب_التقييم: s.domainAverages.evaluation,
      المتوسط_العام_من_5: s.averageScore,
      التقدير: s.ratingLevel,
      نقاط_القوة: s.strengths || '',
      التحسينات_المطلوبة: s.improvements || '',
      الاقتراحات: s.suggestions || ''
    }));
    const ws = XLSX.utils.json_to_sheet(rows);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, 'استطلاع_آراء_المتدربين');
    XLSX.writeFile(wb, `نتيجة_استطلاع_آراء_المتدربين_${new Date().toISOString().slice(0, 10)}.xlsx`);
  };

  return (
    <div
      ref={surveyReportRef}
      className="p-5 rounded-3xl bg-[#FAF7F2] border border-[#DDD0C0] shadow-xs space-y-5 text-[#2C1D11]"
    >
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-[#E6DACD]">
        <div>
          <h4 className="text-sm font-black text-[#2B180D] flex items-center gap-2">
            <ClipboardList className="w-4 h-4 text-[#8A5832]" />
            <span>نتائج جدول «نتيجة استطلاع آراء المتدربين» ({stats.total} استجابة)</span>
          </h4>
          <p className="text-[11px] text-[#7A6354] mt-0.5">
            مؤشرات قياس رضا المتدربين عن المقررات وأداء التدريب المسجلة تلقائياً عند تسليم كل اختبار.
          </p>
        </div>

        <div className="no-print flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            disabled={isExportingPdf}
            onClick={handleExportPdf}
            className="px-3.5 py-2 rounded-xl bg-[#3E2718] hover:bg-[#2B1B10] disabled:opacity-45 text-[#FAF7F2] font-bold text-xs flex items-center gap-1.5 cursor-pointer shadow-xs"
          >
            <FileDown className="w-3.5 h-3.5 text-[#E2B77D]" />
            <span>{isExportingPdf ? 'جاري التصدير...' : 'تصدير PDF'}</span>
          </button>

          <button
            type="button"
            disabled={filteredSurveys.length === 0}
            onClick={handleExportExcel}
            className="px-3.5 py-2 rounded-xl bg-white hover:bg-[#F2ECE3] disabled:opacity-45 border border-[#D8C7B5] text-[#3E2718] font-bold text-xs flex items-center gap-1.5 cursor-pointer shadow-xs"
          >
            <Download className="w-3.5 h-3.5 text-[#8A5832]" />
            <span>تصدير نتائج الاستطلاع (Excel)</span>
          </button>
        </div>
      </div>

      {/* KPIs */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <div className="p-4 rounded-2xl bg-white border border-[#E0D5C7] text-center shadow-xs">
          <div className="text-[11px] text-[#7A6354] font-bold">إجمالي الاستجابات المحفوظة</div>
          <div className="text-2xl font-black text-[#2B180D] tabular-nums mt-1">{stats.total}</div>
          <div className="text-[10px] text-[#8A7363] mt-0.5">مرتبطة بتسليمات الاختبارات</div>
        </div>

        <div className="p-4 rounded-2xl bg-white border border-[#E0D5C7] text-center shadow-xs">
          <div className="text-[11px] text-[#7A6354] font-bold">المتوسط العام لتقييم المقررات</div>
          <div className="text-2xl font-black text-[#8A5832] tabular-nums mt-1">
            {stats.overallAvg} <span className="text-xs font-bold text-[#7A6354]">/ 5</span>
          </div>
          <div className="text-[10px] text-[#8A7363] mt-0.5">على مقياس الجودة الخماسي</div>
        </div>

        <div className="p-4 rounded-2xl bg-white border border-[#E0D5C7] text-center shadow-xs">
          <div className="text-[11px] text-[#7A6354] font-bold">مؤشر الرضا العام (جيد جداً فأعلى)</div>
          <div className="text-2xl font-black text-[#3A5A40] tabular-nums mt-1">
            {stats.satisfactionPct}%
          </div>
          <div className="text-[10px] text-[#3A5A40] mt-0.5 font-semibold">تقييم ≥ 3.5 من 5</div>
        </div>
      </div>

      {/* Recharts Analytics: 5 Domains BarChart & Rating Distribution PieChart */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        <div className="lg:col-span-7 p-4 rounded-2xl bg-white border border-[#E0D5C7] space-y-2.5">
          <div className="flex items-center justify-between">
            <div className="text-xs font-black text-[#2B180D] flex items-center gap-2">
              <BarChart3 className="w-4 h-4 text-[#8A5832]" />
              <span>متوسطات المحاور الخمسة لجمع ملاحظات المتدربين (/ 5)</span>
            </div>
            <span className="text-[10px] text-[#7A6354] font-bold">Recharts</span>
          </div>

          <div style={{ width: '100%', height: 220 }} dir="ltr">
            <ResponsiveContainer width="100%" height="100%" minWidth={0}>
              <BarChart
                data={stats.domains}
                margin={{ top: 8, right: 12, left: 0, bottom: 16 }}
              >
                <CartesianGrid strokeDasharray="3 3" stroke="#EFE6DC" />
                <XAxis
                  dataKey="label"
                  tick={{ fill: '#4B3425', fontSize: 10, fontWeight: 700 }}
                  interval={0}
                  angle={-10}
                  textAnchor="end"
                />
                <YAxis domain={[0, 5]} tick={{ fill: '#6B5344', fontSize: 10 }} />
                <Tooltip
                  contentStyle={{
                    backgroundColor: '#FAF7F2',
                    borderColor: '#DDD0C0',
                    borderRadius: 12,
                    direction: 'rtl',
                    textAlign: 'right',
                    fontSize: 12
                  }}
                />
                <Bar
                  dataKey="avg"
                  name="المتوسط من 5"
                  fill="#8A5832"
                  radius={[6, 6, 0, 0]}
                  maxBarSize={36}
                  isAnimationActive={!isExportingPdf}
                />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="lg:col-span-5 p-4 rounded-2xl bg-white border border-[#E0D5C7] space-y-2.5">
          <div className="text-xs font-black text-[#2B180D]">
            توزيع مستويات التقدير لآراء المتدربين
          </div>
          {ratingDistribution.length === 0 ? (
            <div className="h-[220px] flex items-center justify-center text-[11px] text-[#7A6354] bg-[#FAF7F2] rounded-xl border border-dashed border-[#DDD0C0]">
              لا توجد بيانات استطلاع مصنفة حتى الآن.
            </div>
          ) : (
            <div style={{ width: '100%', height: 220 }} dir="ltr">
              <ResponsiveContainer width="100%" height="100%" minWidth={0}>
                <PieChart>
                  <Pie
                    data={ratingDistribution}
                    dataKey="count"
                    nameKey="name"
                    cx="50%"
                    cy="48%"
                    innerRadius={42}
                    outerRadius={74}
                    paddingAngle={3}
                    isAnimationActive={!isExportingPdf}
                  >
                    {ratingDistribution.map((entry, idx) => (
                      <Cell key={entry.name || idx} fill={entry.color} />
                    ))}
                  </Pie>
                  <Tooltip
                    contentStyle={{
                      backgroundColor: '#FAF7F2',
                      borderColor: '#DDD0C0',
                      borderRadius: 12,
                      direction: 'rtl',
                      textAlign: 'right',
                      fontSize: 12
                    }}
                  />
                  <Legend wrapperStyle={{ fontSize: 10, fontWeight: 700, direction: 'rtl' }} />
                </PieChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>
      </div>

      {/* Search & Filters */}
      <div className="no-print flex flex-col sm:flex-row items-center gap-2.5 bg-white p-3 rounded-2xl border border-[#DDD0C0]">
        <div className="relative flex-1 w-full">
          <Search className="w-4 h-4 text-[#8A7363] absolute right-3 top-2.5" />
          <input
            type="text"
            placeholder="ابحث باسم المتدرب، المقرر، المدرب، أو رقم الهوية..."
            value={searchTerm}
            onChange={e => setSearchTerm(e.target.value)}
            className="w-full pl-3 pr-9 py-2 bg-[#FAF7F2] border border-[#D8C7B5] rounded-xl text-xs text-[#2B180D] focus:outline-none focus:border-[#8A5832]"
          />
        </div>

        <div className="flex flex-wrap items-center gap-2 w-full sm:w-auto">
          <Filter className="w-4 h-4 text-[#8A7363] shrink-0" />
          {!departmentId && (
            <select
              value={selectedDeptFilter}
              onChange={e => {
                setSelectedDeptFilter(e.target.value as DepartmentId | 'all');
                setSelectedCourseFilter('all');
              }}
              className="py-2 px-3 bg-[#FAF7F2] border border-[#D8C7B5] rounded-xl text-xs font-bold text-[#2B180D]"
            >
              <option value="all">كل الأقسام</option>
              {departments.map(d => (
                <option key={d.id} value={d.id}>
                  {d.name}
                </option>
              ))}
            </select>
          )}
          <select
            value={selectedCourseFilter}
            onChange={e => setSelectedCourseFilter(e.target.value)}
            className="py-2 px-3 bg-[#FAF7F2] border border-[#D8C7B5] rounded-xl text-xs font-bold text-[#2B180D]"
          >
            <option value="all">كافة المقررات</option>
            {uniqueCourseNames.map(c => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Responses List */}
      {filteredSurveys.length === 0 ? (
        <div className="py-10 px-4 text-center bg-white rounded-2xl border border-[#DDD0C0] text-[#7A6354]">
          <Award className="w-8 h-8 mx-auto mb-2 text-[#C4B19F]" />
          <div className="font-bold text-xs text-[#2B180D]">
            لا توجد استجابات مسجلة في «نتيجة استطلاع آراء المتدربين» حتى الآن
          </div>
          <p className="text-[11px] mt-1">
            تُضاف النتائج تلقائياً هنا فور إكمال أي متدرب لنموذج جمع الملاحظات عند تسليم اختباره.
          </p>
        </div>
      ) : (
        <div className="space-y-2.5 max-h-[420px] overflow-y-auto pl-1">
          {filteredSurveys.map(s => {
            const isExpanded = expandedSurveyId === s.id;
            const badgeClass = RATING_BADGE_MAP[s.ratingLevel] || RATING_BADGE_MAP['جيد'];
            return (
              <div
                key={s.id}
                className="bg-white border border-[#DDD0C0] rounded-2xl overflow-hidden shadow-xs"
              >
                <button
                  type="button"
                  onClick={() => setExpandedSurveyId(isExpanded ? null : s.id)}
                  className="w-full p-3.5 flex flex-wrap items-center justify-between gap-3 text-right hover:bg-[#FAF7F2]/60 transition-colors cursor-pointer"
                >
                  <div className="space-y-0.5">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-black text-xs text-[#2B180D]">{s.traineeName}</span>
                      <span className="text-[10px] px-2 py-0.5 rounded bg-[#FAF7F2] border border-[#E0D5C7] text-[#8A5832] font-bold">
                        {s.courseName} ({s.courseCode})
                      </span>
                      <span className="text-[10px] text-[#7A6354]">
                        {s.courseSpecialization} • {s.courseLevel}
                      </span>
                    </div>
                    <div className="text-[11px] text-[#7A6354]">
                      المدرب: <strong className="text-[#3E2718]">{s.trainerName}</strong> • نوع المقرر:{' '}
                      <strong>{s.courseType}</strong> • التاريخ:{' '}
                      <span className="font-mono">{s.courseDate}</span>
                      {s.courseDateHijri && ` (${s.courseDateHijri})`}
                    </div>
                  </div>

                  <div className="flex items-center gap-2.5 shrink-0">
                    <div className="flex items-center gap-1 px-2.5 py-1 rounded-xl bg-[#FAF0E4] border border-[#E0CEBA] text-xs font-black text-[#8A5832] tabular-nums">
                      <Star className="w-3.5 h-3.5 fill-[#E2B77D] text-[#8A5832]" />
                      <span>{s.averageScore} / 5</span>
                    </div>
                    <span className={`text-[10px] font-bold px-2.5 py-1 rounded-xl border ${badgeClass}`}>
                      {s.ratingLevel}
                    </span>
                    {isExpanded ? (
                      <ChevronUp className="w-4 h-4 text-[#7A6354]" />
                    ) : (
                      <ChevronDown className="w-4 h-4 text-[#7A6354]" />
                    )}
                  </div>
                </button>

                {isExpanded && (
                  <div className="p-4 border-t border-[#EFE6DC] bg-[#FAF7F2] space-y-3 text-xs">
                    <div className="grid grid-cols-2 sm:grid-cols-5 gap-2 text-center">
                      <div className="p-2 rounded-xl bg-white border border-[#E0D5C7]">
                        <div className="text-[10px] text-[#7A6354]">مصادر التعلم</div>
                        <div className="font-black text-[#8A5832] mt-0.5 tabular-nums">
                          {s.domainAverages.learningSources} / 5
                        </div>
                      </div>
                      <div className="p-2 rounded-xl bg-white border border-[#E0D5C7]">
                        <div className="text-[10px] text-[#7A6354]">معايير الأنشطة</div>
                        <div className="font-black text-[#8A5832] mt-0.5 tabular-nums">
                          {s.domainAverages.activities} / 5
                        </div>
                      </div>
                      <div className="p-2 rounded-xl bg-white border border-[#E0D5C7]">
                        <div className="text-[10px] text-[#7A6354]">طرائق التدريس</div>
                        <div className="font-black text-[#8A5832] mt-0.5 tabular-nums">
                          {s.domainAverages.teachingMethods} / 5
                        </div>
                      </div>
                      <div className="p-2 rounded-xl bg-white border border-[#E0D5C7]">
                        <div className="text-[10px] text-[#7A6354]">المهام التعليمية</div>
                        <div className="font-black text-[#8A5832] mt-0.5 tabular-nums">
                          {s.domainAverages.tasks} / 5
                        </div>
                      </div>
                      <div className="p-2 rounded-xl bg-white border border-[#E0D5C7]">
                        <div className="text-[10px] text-[#7A6354]">نسب التقييم</div>
                        <div className="font-black text-[#8A5832] mt-0.5 tabular-nums">
                          {s.domainAverages.evaluation} / 5
                        </div>
                      </div>
                    </div>

                    {(s.strengths || s.improvements || s.suggestions) && (
                      <div className="grid grid-cols-1 md:grid-cols-3 gap-2.5 pt-1">
                        {s.strengths && (
                          <div className="p-2.5 rounded-xl bg-white border border-[#E0D5C7]">
                            <div className="text-[10px] font-bold text-[#3A5A40] flex items-center gap-1 mb-1">
                              <MessageSquare className="w-3 h-3" />
                              <span>نقاط القوة:</span>
                            </div>
                            <p className="text-[11px] text-[#2B180D] leading-relaxed">
                              {s.strengths}
                            </p>
                          </div>
                        )}
                        {s.improvements && (
                          <div className="p-2.5 rounded-xl bg-white border border-[#E0D5C7]">
                            <div className="text-[10px] font-bold text-[#8A5832] flex items-center gap-1 mb-1">
                              <MessageSquare className="w-3 h-3" />
                              <span>التحسينات المطلوبة:</span>
                            </div>
                            <p className="text-[11px] text-[#2B180D] leading-relaxed">
                              {s.improvements}
                            </p>
                          </div>
                        )}
                        {s.suggestions && (
                          <div className="p-2.5 rounded-xl bg-white border border-[#E0D5C7]">
                            <div className="text-[10px] font-bold text-[#4B3425] flex items-center gap-1 mb-1">
                              <MessageSquare className="w-3 h-3" />
                              <span>الاقتراحات العامة:</span>
                            </div>
                            <p className="text-[11px] text-[#2B180D] leading-relaxed">
                              {s.suggestions}
                            </p>
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
