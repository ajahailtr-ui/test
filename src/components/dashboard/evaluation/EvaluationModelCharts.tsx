import React, { useMemo } from 'react';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ComposedChart,
  Legend,
  Line,
  Pie,
  PieChart,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis
} from 'recharts';
import { BarChart3 } from 'lucide-react';
import {
  EvaluationCriteriaReview,
  EvaluationFormRecord,
  EvaluationMeeting,
  EvaluationWorkflowRecord,
  Exam,
  FormRowData,
  GraduateTrackKey,
  GraduateTrackRecord,
  OfficialFormTemplateId,
  StakeholderFeedbackRecord,
  TrainerPortfolioRecord
} from '../../../types';
import { TRACK_METADATA } from '../../../data/evaluationDrivePackData';

const TOOLTIP_STYLE = {
  backgroundColor: '#FAF7F2',
  borderColor: '#DDD0C0',
  borderRadius: 12,
  direction: 'rtl' as const,
  textAlign: 'right' as const,
  fontSize: 11,
  color: '#2B180D'
};

const PALETTE = {
  espresso: '#3E2718',
  bronze: '#8A5832',
  sand: '#C89D66',
  forest: '#3A5A40',
  sage: '#588157',
  crimson: '#A24838',
  slate: '#2C4F6B',
  plum: '#5B3A70',
  stone: '#9C8A7C'
};

const SHORT = (text: string, max = 16) => {
  const s = String(text || '').trim();
  return s.length > max ? `${s.slice(0, max - 1)}…` : s;
};

/* ============================================================================
   1. ALL 10 OFFICIAL EVALUATION FORMS CHARTS
   ============================================================================ */
interface OfficialFormRecordChartProps {
  templateId: OfficialFormTemplateId;
  rows: FormRowData[];
  extraRows?: FormRowData[];
  disableAnimation?: boolean;
}

export const OfficialFormRecordChart: React.FC<OfficialFormRecordChartProps> = ({
  templateId,
  rows,
  extraRows = [],
  disableAnimation = false
}) => {
  const chartPayload = useMemo(() => {
    switch (templateId) {
      case 'trainer_observation_100': {
        const grouped = new Map<string, { earned: number; maxScore: number }>();
        rows.forEach(r => {
          const el = String(r.element || 'عنصر');
          const cur = grouped.get(el) || { earned: 0, maxScore: 0 };
          cur.earned += Number(r.earned) || 0;
          cur.maxScore += Number(r.maxScore) || 0;
          grouped.set(el, cur);
        });
        const data = Array.from(grouped.entries()).map(([el, val], idx) => ({
          name: `${idx + 1}. ${SHORT(el, 14)}`,
          fullName: el,
          المستحقة: Math.round(val.earned * 10) / 10,
          المعيارية: Math.round(val.maxScore * 10) / 10,
          نسبة_التحقق: val.maxScore > 0 ? Math.round((val.earned / val.maxScore) * 100) : 0
        }));
        return {
          title: 'التحليل البياني لعناصر تقييم أداء المدرب (المستحقة مقابل المعيارية)',
          subtitle: 'مقارنة الدرجة المكتسبة لكل عنصر من العناصر الثمانية (إجمالي 100 درجة)',
          kind: 'observation' as const,
          data
        };
      }

      case 'committee_exam_alignment_review': {
        const criteriaKeys = [
          { key: 'prepAndReview', label: 'التجهيز والمراجعة' },
          { key: 'typeAndScope', label: 'النوع والشمولية' },
          { key: 'clarityAccuracy', label: 'الوضوح والدقة' },
          { key: 'balanceRhetoric', label: 'التوازن والبلاغة' },
          { key: 'cohesionMeasureTime', label: 'الترابط والزمن' }
        ];
        const data = criteriaKeys.map(ck => {
          let met = 0;
          let partial = 0;
          let needsEdit = 0;
          rows.forEach(r => {
            const v = String(r[ck.key] || '');
            if (v === 'متحقق') met += 1;
            else if (v === 'متحقق جزئياً') partial += 1;
            else if (v) needsEdit += 1;
          });
          return {
            name: SHORT(ck.label, 14),
            متحقق: met,
            متحقق_جزئياً: partial,
            يتطلب_تعديل: needsEdit
          };
        });
        return {
          title: 'مؤشر توافق أسئلة الاختبارات عبر محاور المراجعة المعتمدة',
          subtitle: `عدد المقررات المستوفية لكل معيار جودة (${rows.length} مقرر مراجع)`,
          kind: 'alignment_review' as const,
          data
        };
      }

      case 'results_analysis_report': {
        const data = rows.map((r, i) => ({
          name: SHORT(String(r.courseName || `مقرر ${i + 1}`), 14),
          أعلى_درجة: Number(r.highestScore) || 0,
          أقل_درجة: Number(r.lowestScore) || 0,
          أقل_من_60: Number(r.below60Count) || 0,
          المسجلون: Number(r.enrolledCount) || 0
        }));
        return {
          title: 'تحليل التشتت الدرجي وأعداد المتدربين دون 60% لكل مقرر',
          subtitle: 'مقارنة أعلى درجة وأقل درجة مع عدد حالات المتابعة الأكاديمية',
          kind: 'results_analysis' as const,
          data
        };
      }

      case 'improvement_plans_follow_up': {
        const data = rows.map((r, i) => ({
          name: SHORT(String(r.recommendation || `توصية ${i + 1}`), 18),
          الإنجاز: Math.min(100, Math.max(0, Number(r.progressPct) || 0)),
          status: String(r.status || '')
        }));
        return {
          title: 'نسب إنجاز توصيات خطط التحسين والمتابعة (%)',
          subtitle: 'نسبة التقدم الفعلي في تنفيذ كل إجراء تصحيحي',
          kind: 'improvement' as const,
          data
        };
      }

      case 'internal_audit_report': {
        const counts = {
          مكتمل: 0,
          'جاري التنفيذ': 0,
          مجدول: 0
        };
        extraRows.forEach(r => {
          const st = String(r.followUp || 'مجدول') as keyof typeof counts;
          if (st in counts) counts[st] += 1;
          else counts.مجدول += 1;
        });
        const data = [
          { name: 'تحديثات منهجية موثقة', العدد: rows.length, color: PALETTE.espresso },
          { name: 'إجراءات مكتملة', العدد: counts['مكتمل'], color: PALETTE.forest },
          { name: 'جاري التنفيذ', العدد: counts['جاري التنفيذ'], color: PALETTE.sand },
          { name: 'إجراءات مجدولة', العدد: counts['مجدول'], color: PALETTE.bronze }
        ];
        return {
          title: 'ملخص المراجعة الداخلية: التحديثات الموثقة وحالة الإجراءات التصحيحية',
          subtitle: 'ربط مخرجات التدقيق الداخلي بحالات التنفيذ التصحيحي',
          kind: 'simple_bar' as const,
          data
        };
      }

      case 'periodic_update_plan': {
        const quarterData = rows.map((r, i) => {
          const st = String(r.status || '');
          const pct = st === 'مكتمل' ? 100 : st === 'جاري التنفيذ' ? 55 : 15;
          return {
            name: SHORT(String(r.quarter || `ربع ${i + 1}`), 12),
            نسبة_التنفيذ: pct,
            status: st
          };
        });
        const kpiData = extraRows.map((r, i) => {
          const w = parseFloat(String(r.weight || '0').replace('%', '')) || 25;
          return {
            name: SHORT(String(r.kpiName || `مؤشر ${i + 1}`), 16),
            الوزن: w
          };
        });
        return {
          title: 'تقدم الخطة الربعية (Q1–Q4) وتوزيع أوزان مؤشرات الأداء KPIs',
          subtitle: 'مقارنة الإنجاز المرحلي لتحديث أساليب التقويم وأوزان المؤشرات المعتمدة',
          kind: 'periodic_plan' as const,
          data: quarterData,
          secondaryData: kpiData
        };
      }

      case 'honesty_justice_arbitration': {
        const data = rows.map((r, i) => ({
          name: SHORT(String(r.criterion || `معيار ${i + 1}`), 14),
          التقييم: Math.min(5, Math.max(0, Number(r.score) || 0)),
          المتوسط_المطلوب: 4
        }));
        return {
          title: 'نتائج تحكيم الأسئلة الامتحانية وفق معايير الصدق والعدالة (من 5)',
          subtitle: 'مقارنة تقييم كل معيار مع حد الاعتماد المعياري (4 / 5 = 80%)',
          kind: 'arbitration' as const,
          data
        };
      }

      case 'department_council_minutes': {
        let present = 0;
        let excused = 0;
        extraRows.forEach(r => {
          if (String(r.attendance) === 'معتذر') excused += 1;
          else present += 1;
        });
        const data = [
          { name: 'محاور وقرارات المجلس', العدد: rows.length, color: PALETTE.espresso },
          { name: 'الأعضاء الحاضرون', العدد: present, color: PALETTE.forest },
          { name: 'الأعضاء المعتذرون', العدد: excused, color: PALETTE.crimson }
        ];
        return {
          title: 'إحصاءات محاور الاجتماع وحضور أعضاء مجلس القسم',
          subtitle: `إجمالي الحضور: ${present} · إجمالي المحاور والتوصيات: ${rows.length}`,
          kind: 'simple_bar' as const,
          data
        };
      }

      case 'assessment_committee_minutes': {
        let signed = 0;
        let pending = 0;
        extraRows.forEach(r => {
          if (String(r.signed) === 'موقّع') signed += 1;
          else pending += 1;
        });
        const data = [
          { name: 'المحاور والقرارات التنفيذية', العدد: rows.length, color: PALETTE.espresso },
          { name: 'أعضاء موقّعون', العدد: signed, color: PALETTE.forest },
          { name: 'بانتظار التوقيع', العدد: pending, color: PALETTE.sand }
        ];
        return {
          title: 'مؤشر توقيعات أعضاء لجنة القياس والتقييم والقرارات الصادرة',
          subtitle: `نسبة التوقيع: ${signed + pending > 0 ? Math.round((signed / (signed + pending)) * 100) : 0}%`,
          kind: 'simple_bar' as const,
          data
        };
      }

      case 'comprehensive_tools_alignment': {
        const data360 = rows.map((r, i) => {
          const s = Number(r.self10) || 0;
          const t = Number(r.trainer40) || 0;
          const p = Number(r.peers20) || 0;
          const sup = Number(r.supervisor30) || 0;
          const weighted = Math.round((s * 0.1 + t * 0.4 + p * 0.2 + sup * 0.3) * 10) / 10;
          return {
            name: SHORT(String(r.criterion || `معيار ${i + 1}`), 14),
            ذاتي_10: s,
            مدرب_40: t,
            زملاء_20: p,
            مشرف_30: sup,
            المتوسط_الموزون: weighted
          };
        });
        const programWeights = extraRows.map((r, i) => ({
          name: SHORT(String(r.program || `برنامج ${i + 1}`), 14),
          نظري: Number(r.theoreticalPct) || 0,
          عملي: Number(r.practicalPct) || 0,
          مشاريع: Number(r.projectsPct) || 0,
          ميداني: Number(r.fieldPct) || 0,
          سلوك: Number(r.behaviorPct) || 0
        }));
        return {
          title: 'تحليل التقييم الرباعي الشامل (10/40/20/30%) ومواءمة أوزان البرامج',
          subtitle: 'المتوسط الموزون لكل معيار وتوزيع أوزان التقويم عبر الدبلومات',
          kind: 'comprehensive' as const,
          data: data360,
          secondaryData: programWeights
        };
      }
    }
  }, [templateId, rows, extraRows]);

  if (!chartPayload || chartPayload.data.length === 0) return null;

  return (
    <div className="bg-[#FAF7F2] border border-[#DDD0C0] rounded-2xl p-4 space-y-3 print-avoid-break">
      <div className="flex items-center justify-between gap-2 border-b border-[#E6DACD] pb-2">
        <div>
          <h5 className="font-black text-xs text-[#2B180D] flex items-center gap-1.5">
            <BarChart3 className="w-3.5 h-3.5 text-[#8A5832]" />
            <span>{chartPayload.title}</span>
          </h5>
          <p className="text-[10px] text-[#6B5344]">{chartPayload.subtitle}</p>
        </div>
        <span className="text-[10px] font-bold text-[#8A5832]">Recharts</span>
      </div>

      {chartPayload.kind === 'observation' && (
        <div style={{ width: '100%', height: 220 }} dir="ltr">
          <ResponsiveContainer width="100%" height="100%" minWidth={0}>
            <ComposedChart data={chartPayload.data} margin={{ top: 8, right: 12, left: 0, bottom: 8 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="#E6DACD" />
              <XAxis dataKey="name" tick={{ fill: '#4B3425', fontSize: 10, fontWeight: 700 }} />
              <YAxis tick={{ fill: '#6B5344', fontSize: 10 }} />
              <Tooltip contentStyle={TOOLTIP_STYLE} />
              <Legend wrapperStyle={{ fontSize: 10, fontWeight: 700, direction: 'rtl' }} />
              <Bar dataKey="المعيارية" name="الدرجة المعيارية" fill={PALETTE.sand} radius={[4, 4, 0, 0]} maxBarSize={22} isAnimationActive={!disableAnimation} />
              <Bar dataKey="المستحقة" name="الدرجة المستحقة" fill={PALETTE.forest} radius={[4, 4, 0, 0]} maxBarSize={22} isAnimationActive={!disableAnimation} />
            </ComposedChart>
          </ResponsiveContainer>
        </div>
      )}

      {chartPayload.kind === 'alignment_review' && (
        <div style={{ width: '100%', height: 210 }} dir="ltr">
          <ResponsiveContainer width="100%" height="100%" minWidth={0}>
            <BarChart data={chartPayload.data} margin={{ top: 8, right: 12, left: 0, bottom: 8 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="#E6DACD" />
              <XAxis dataKey="name" tick={{ fill: '#4B3425', fontSize: 10, fontWeight: 700 }} />
              <YAxis allowDecimals={false} tick={{ fill: '#6B5344', fontSize: 10 }} />
              <Tooltip contentStyle={TOOLTIP_STYLE} />
              <Legend wrapperStyle={{ fontSize: 10, fontWeight: 700, direction: 'rtl' }} />
              <Bar dataKey="متحقق" stackId="a" name="متحقق" fill={PALETTE.forest} maxBarSize={32} isAnimationActive={!disableAnimation} />
              <Bar dataKey="متحقق_جزئياً" stackId="a" name="متحقق جزئياً" fill={PALETTE.sand} maxBarSize={32} isAnimationActive={!disableAnimation} />
              <Bar dataKey="يتطلب_تعديل" stackId="a" name="يتطلب تعديل" fill={PALETTE.crimson} radius={[4, 4, 0, 0]} maxBarSize={32} isAnimationActive={!disableAnimation} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      )}

      {chartPayload.kind === 'results_analysis' && (
        <div style={{ width: '100%', height: 210 }} dir="ltr">
          <ResponsiveContainer width="100%" height="100%" minWidth={0}>
            <ComposedChart data={chartPayload.data} margin={{ top: 8, right: 12, left: 0, bottom: 8 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="#E6DACD" />
              <XAxis dataKey="name" tick={{ fill: '#4B3425', fontSize: 10, fontWeight: 700 }} />
              <YAxis tick={{ fill: '#6B5344', fontSize: 10 }} />
              <Tooltip contentStyle={TOOLTIP_STYLE} />
              <Legend wrapperStyle={{ fontSize: 10, fontWeight: 700, direction: 'rtl' }} />
              <Bar dataKey="أعلى_درجة" name="أعلى درجة" fill={PALETTE.forest} radius={[4, 4, 0, 0]} maxBarSize={24} isAnimationActive={!disableAnimation} />
              <Bar dataKey="أقل_درجة" name="أقل درجة" fill={PALETTE.sand} radius={[4, 4, 0, 0]} maxBarSize={24} isAnimationActive={!disableAnimation} />
              <Line type="monotone" dataKey="أقل_من_60" name="أقل من 60%" stroke={PALETTE.crimson} strokeWidth={2.5} dot={{ r: 4 }} isAnimationActive={!disableAnimation} />
            </ComposedChart>
          </ResponsiveContainer>
        </div>
      )}

      {chartPayload.kind === 'improvement' && (
        <div style={{ width: '100%', height: 205 }} dir="ltr">
          <ResponsiveContainer width="100%" height="100%" minWidth={0}>
            <BarChart data={chartPayload.data} margin={{ top: 8, right: 12, left: 0, bottom: 8 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="#E6DACD" />
              <XAxis dataKey="name" tick={{ fill: '#4B3425', fontSize: 10, fontWeight: 700 }} />
              <YAxis domain={[0, 100]} tickFormatter={v => `${v}%`} tick={{ fill: '#6B5344', fontSize: 10 }} />
              <Tooltip contentStyle={TOOLTIP_STYLE} />
              <ReferenceLine y={80} stroke={PALETTE.bronze} strokeDasharray="4 4" />
              <Bar dataKey="الإنجاز" name="نسبة الإنجاز (%)" radius={[6, 6, 0, 0]} maxBarSize={36} isAnimationActive={!disableAnimation}>
                {chartPayload.data.map((entry, idx) => (
                  <Cell
                    key={idx}
                    fill={
                      entry.الإنجاز >= 90
                        ? PALETTE.forest
                        : entry.الإنجاز >= 60
                        ? PALETTE.sand
                        : PALETTE.crimson
                    }
                  />
                ))}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </div>
      )}

      {chartPayload.kind === 'simple_bar' && (
        <div style={{ width: '100%', height: 190 }} dir="ltr">
          <ResponsiveContainer width="100%" height="100%" minWidth={0}>
            <BarChart data={chartPayload.data} margin={{ top: 8, right: 12, left: 0, bottom: 6 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="#E6DACD" />
              <XAxis dataKey="name" tick={{ fill: '#4B3425', fontSize: 10, fontWeight: 700 }} />
              <YAxis allowDecimals={false} tick={{ fill: '#6B5344', fontSize: 10 }} />
              <Tooltip contentStyle={TOOLTIP_STYLE} />
              <Bar dataKey="العدد" name="العدد" radius={[6, 6, 0, 0]} maxBarSize={42} isAnimationActive={!disableAnimation}>
                {chartPayload.data.map((entry, idx) => (
                  <Cell key={idx} fill={entry.color || PALETTE.bronze} />
                ))}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </div>
      )}

      {chartPayload.kind === 'periodic_plan' && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          <div className="bg-white border border-[#E6DACD] rounded-xl p-3">
            <div className="text-[11px] font-black text-[#2B180D] mb-2">حالة الإنجاز الربعي (%)</div>
            <div style={{ width: '100%', height: 175 }} dir="ltr">
              <ResponsiveContainer width="100%" height="100%" minWidth={0}>
                <BarChart data={chartPayload.data}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#EFE6DC" />
                  <XAxis dataKey="name" tick={{ fill: '#4B3425', fontSize: 10, fontWeight: 700 }} />
                  <YAxis domain={[0, 100]} tick={{ fill: '#6B5344', fontSize: 10 }} />
                  <Tooltip contentStyle={TOOLTIP_STYLE} />
                  <Bar dataKey="نسبة_التنفيذ" name="التقدم (%)" fill={PALETTE.forest} radius={[5, 5, 0, 0]} maxBarSize={32} isAnimationActive={!disableAnimation} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>
          {chartPayload.secondaryData && chartPayload.secondaryData.length > 0 && (
            <div className="bg-white border border-[#E6DACD] rounded-xl p-3">
              <div className="text-[11px] font-black text-[#2B180D] mb-2">توزيع أوزان مؤشرات الأداء (%)</div>
              <div style={{ width: '100%', height: 175 }} dir="ltr">
                <ResponsiveContainer width="100%" height="100%" minWidth={0}>
                  <PieChart>
                    <Pie
                      data={chartPayload.secondaryData}
                      dataKey="الوزن"
                      nameKey="name"
                      cx="50%"
                      cy="50%"
                      innerRadius={36}
                      outerRadius={62}
                      paddingAngle={3}
                      isAnimationActive={!disableAnimation}
                    >
                      {chartPayload.secondaryData.map((_, idx) => (
                        <Cell
                          key={idx}
                          fill={[PALETTE.espresso, PALETTE.forest, PALETTE.bronze, PALETTE.sand][idx % 4]}
                        />
                      ))}
                    </Pie>
                    <Tooltip contentStyle={TOOLTIP_STYLE} />
                    <Legend wrapperStyle={{ fontSize: 9, direction: 'rtl' }} />
                  </PieChart>
                </ResponsiveContainer>
              </div>
            </div>
          )}
        </div>
      )}

      {chartPayload.kind === 'arbitration' && (
        <div style={{ width: '100%', height: 205 }} dir="ltr">
          <ResponsiveContainer width="100%" height="100%" minWidth={0}>
            <BarChart data={chartPayload.data} margin={{ top: 8, right: 12, left: 0, bottom: 8 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="#E6DACD" />
              <XAxis dataKey="name" tick={{ fill: '#4B3425', fontSize: 10, fontWeight: 700 }} />
              <YAxis domain={[0, 5]} ticks={[1, 2, 3, 4, 5]} tick={{ fill: '#6B5344', fontSize: 10 }} />
              <Tooltip contentStyle={TOOLTIP_STYLE} />
              <ReferenceLine y={4} stroke={PALETTE.forest} strokeDasharray="4 4" />
              <Bar dataKey="التقييم" name="درجة التحكيم (/5)" fill={PALETTE.bronze} radius={[6, 6, 0, 0]} maxBarSize={36} isAnimationActive={!disableAnimation} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      )}

      {chartPayload.kind === 'comprehensive' && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          <div className="bg-white border border-[#E6DACD] rounded-xl p-3">
            <div className="text-[11px] font-black text-[#2B180D] mb-2">التقييم الرباعي الشامل (الموزون %)</div>
            <div style={{ width: '100%', height: 185 }} dir="ltr">
              <ResponsiveContainer width="100%" height="100%" minWidth={0}>
                <ComposedChart data={chartPayload.data}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#EFE6DC" />
                  <XAxis dataKey="name" tick={{ fill: '#4B3425', fontSize: 9, fontWeight: 700 }} />
                  <YAxis domain={[0, 100]} tick={{ fill: '#6B5344', fontSize: 10 }} />
                  <Tooltip contentStyle={TOOLTIP_STYLE} />
                  <Legend wrapperStyle={{ fontSize: 9, direction: 'rtl' }} />
                  <Bar dataKey="مدرب_40" name="المدرب 40%" fill={PALETTE.espresso} maxBarSize={18} isAnimationActive={!disableAnimation} />
                  <Bar dataKey="مشرف_30" name="المشرف 30%" fill={PALETTE.sand} maxBarSize={18} isAnimationActive={!disableAnimation} />
                  <Line type="monotone" dataKey="المتوسط_الموزون" name="الموزون" stroke={PALETTE.forest} strokeWidth={2.5} dot={{ r: 3 }} isAnimationActive={!disableAnimation} />
                </ComposedChart>
              </ResponsiveContainer>
            </div>
          </div>
          {chartPayload.secondaryData && chartPayload.secondaryData.length > 0 && (
            <div className="bg-white border border-[#E6DACD] rounded-xl p-3">
              <div className="text-[11px] font-black text-[#2B180D] mb-2">توزيع أوزان التقويم لكل برنامج (%)</div>
              <div style={{ width: '100%', height: 185 }} dir="ltr">
                <ResponsiveContainer width="100%" height="100%" minWidth={0}>
                  <BarChart data={chartPayload.secondaryData}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#EFE6DC" />
                    <XAxis dataKey="name" tick={{ fill: '#4B3425', fontSize: 9, fontWeight: 700 }} />
                    <YAxis domain={[0, 100]} tick={{ fill: '#6B5344', fontSize: 10 }} />
                    <Tooltip contentStyle={TOOLTIP_STYLE} />
                    <Legend wrapperStyle={{ fontSize: 9, direction: 'rtl' }} />
                    <Bar dataKey="نظري" stackId="w" name="نظري" fill={PALETTE.espresso} isAnimationActive={!disableAnimation} />
                    <Bar dataKey="عملي" stackId="w" name="عملي" fill={PALETTE.forest} isAnimationActive={!disableAnimation} />
                    <Bar dataKey="مشاريع" stackId="w" name="مشاريع" fill={PALETTE.sand} isAnimationActive={!disableAnimation} />
                    <Bar dataKey="ميداني" stackId="w" name="ميداني" fill={PALETTE.slate} isAnimationActive={!disableAnimation} />
                    <Bar dataKey="سلوك" stackId="w" name="سلوك" fill={PALETTE.bronze} isAnimationActive={!disableAnimation} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
};

/* ============================================================================
   2. SPECIALTY FORMS OVERVIEW CHART (For Active Specialty Tab)
   ============================================================================ */
export const SpecialtyFormsOverviewChart: React.FC<{
  records: EvaluationFormRecord[];
  specialtyLabel: string;
  disableAnimation?: boolean;
}> = ({ records, specialtyLabel, disableAnimation = false }) => {
  const { statusPie, ratesBar } = useMemo(() => {
    const approved = records.filter(r => r.status === 'معتمد').length;
    const review = records.filter(r => r.status === 'قيد المراجعة').length;
    const draft = records.filter(r => r.status === 'مسودة').length;

    const statusPie = [
      { name: 'معتمد', value: approved, color: PALETTE.forest },
      { name: 'قيد المراجعة', value: review, color: PALETTE.sand },
      { name: 'مسودة', value: draft, color: PALETTE.stone }
    ].filter(s => s.value > 0);

    const ratesBar = records
      .filter(r => typeof r.achievementRate === 'number')
      .slice(0, 8)
      .map(r => ({
        name: SHORT(r.formTitle, 16),
        التحقق: r.achievementRate || 0
      }));

    return { statusPie, ratesBar };
  }, [records]);

  if (records.length === 0) return null;

  return (
    <div className="bg-white border border-[#DDD0C0] rounded-3xl p-4 sm:p-5 space-y-3" dir="rtl">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#EFE6DC] pb-2.5">
        <div>
          <h4 className="font-black text-sm text-[#2B180D] flex items-center gap-2">
            <BarChart3 className="w-4 h-4 text-[#8A5832]" />
            <span>المؤشرات التحليلية للنماذج الرسمية — {specialtyLabel}</span>
          </h4>
          <p className="text-[11px] text-[#6B5344]">
            توزيع حالات الاعتماد ومعدلات التحقق في السجلات المرصودة ({records.length} سجل)
          </p>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        <div className="lg:col-span-5 bg-[#FAF7F2] border border-[#E6DACD] rounded-2xl p-3">
          <div className="text-xs font-black text-[#2B180D] mb-1">حالات اعتماد النماذج</div>
          <div style={{ width: '100%', height: 185 }} dir="ltr">
            <ResponsiveContainer width="100%" height="100%" minWidth={0}>
              <PieChart>
                <Pie
                  data={statusPie}
                  dataKey="value"
                  nameKey="name"
                  cx="50%"
                  cy="50%"
                  innerRadius={42}
                  outerRadius={68}
                  paddingAngle={3}
                  isAnimationActive={!disableAnimation}
                >
                  {statusPie.map((e, i) => (
                    <Cell key={i} fill={e.color} />
                  ))}
                </Pie>
                <Tooltip contentStyle={TOOLTIP_STYLE} />
                <Legend wrapperStyle={{ fontSize: 10, fontWeight: 700, direction: 'rtl' }} />
              </PieChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="lg:col-span-7 bg-[#FAF7F2] border border-[#E6DACD] rounded-2xl p-3">
          <div className="text-xs font-black text-[#2B180D] mb-1">نسب التحقق والجودة في النماذج الموزونة (%)</div>
          {ratesBar.length === 0 ? (
            <div className="h-[185px] flex items-center justify-center text-xs text-[#7A6354]">
              النماذج الحالية مصنفة كسجلات مراجعة ومحاضر رسمية دون أوزان مئوية.
            </div>
          ) : (
            <div style={{ width: '100%', height: 185 }} dir="ltr">
              <ResponsiveContainer width="100%" height="100%" minWidth={0}>
                <BarChart data={ratesBar}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#E6DACD" />
                  <XAxis dataKey="name" tick={{ fill: '#4B3425', fontSize: 10, fontWeight: 700 }} />
                  <YAxis domain={[0, 100]} tick={{ fill: '#6B5344', fontSize: 10 }} />
                  <Tooltip contentStyle={TOOLTIP_STYLE} />
                  <ReferenceLine y={80} stroke={PALETTE.forest} strokeDasharray="4 4" />
                  <Bar dataKey="التحقق" name="نسبة التحقق (%)" fill={PALETTE.bronze} radius={[6, 6, 0, 0]} maxBarSize={34} isAnimationActive={!disableAnimation} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

/* ============================================================================
   3. TRAINER PORTFOLIO OVERVIEW & SINGLE RECORD CHARTS
   ============================================================================ */
export const TrainerPortfolioOverviewChart: React.FC<{
  portfolios: TrainerPortfolioRecord[];
  disableAnimation?: boolean;
}> = ({ portfolios, disableAnimation = false }) => {
  const { typeData, hoursData } = useMemo(() => {
    const typeCounts = [
      { name: 'بطاقة مدرب', العدد: portfolios.filter(p => p.recordType === 'trainer_card').length, color: PALETTE.bronze },
      { name: 'تحضير محاضرات', العدد: portfolios.filter(p => p.recordType === 'lecture_prep').length, color: PALETTE.forest },
      { name: 'استراتيجيات تدريب', العدد: portfolios.filter(p => p.recordType === 'training_strategies').length, color: PALETTE.slate },
      { name: 'المنهج التفصيلي', العدد: portfolios.filter(p => p.recordType === 'course_syllabus').length, color: PALETTE.plum }
    ];

    const byCourse = new Map<string, { نظري: number; عملي: number }>();
    portfolios.forEach(p => {
      const key = p.courseCode || p.courseName;
      if (!byCourse.has(key)) {
        byCourse.set(key, {
          نظري: Number(p.theoreticalHours) || 0,
          عملي: Number(p.practicalHours) || 0
        });
      }
    });
    const hoursData = Array.from(byCourse.entries())
      .slice(0, 8)
      .map(([name, val]) => ({ name: SHORT(name, 12), ...val }));

    return { typeData: typeCounts, hoursData };
  }, [portfolios]);

  if (portfolios.length === 0) return null;

  return (
    <div className="bg-white border border-[#DDD0C0] rounded-3xl p-4 sm:p-5 space-y-3" dir="rtl">
      <div className="flex items-center justify-between border-b border-[#EFE6DC] pb-2">
        <h4 className="font-black text-sm text-[#2B180D] flex items-center gap-2">
          <BarChart3 className="w-4 h-4 text-[#8A5832]" />
          <span>التحليل البياني لسجلات ملف المدرب الكامل</span>
        </h4>
        <span className="text-[11px] font-bold text-[#6B5344] tabular-nums">{portfolios.length} سجل</span>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div className="bg-[#FAF7F2] border border-[#E6DACD] rounded-2xl p-3">
          <div className="text-xs font-black text-[#2B180D] mb-1">توزيع النماذج الأربعة المعتمدة</div>
          <div style={{ width: '100%', height: 185 }} dir="ltr">
            <ResponsiveContainer width="100%" height="100%" minWidth={0}>
              <BarChart data={typeData}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E6DACD" />
                <XAxis dataKey="name" tick={{ fill: '#4B3425', fontSize: 10, fontWeight: 700 }} />
                <YAxis allowDecimals={false} tick={{ fill: '#6B5344', fontSize: 10 }} />
                <Tooltip contentStyle={TOOLTIP_STYLE} />
                <Bar dataKey="العدد" name="عدد السجلات" radius={[6, 6, 0, 0]} maxBarSize={36} isAnimationActive={!disableAnimation}>
                  {typeData.map((d, idx) => (
                    <Cell key={idx} fill={d.color} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="bg-[#FAF7F2] border border-[#E6DACD] rounded-2xl p-3">
          <div className="text-xs font-black text-[#2B180D] mb-1">توازن الساعات النظرية والعملية للمقررات</div>
          <div style={{ width: '100%', height: 185 }} dir="ltr">
            <ResponsiveContainer width="100%" height="100%" minWidth={0}>
              <BarChart data={hoursData}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E6DACD" />
                <XAxis dataKey="name" tick={{ fill: '#4B3425', fontSize: 10, fontWeight: 700 }} />
                <YAxis allowDecimals={false} tick={{ fill: '#6B5344', fontSize: 10 }} />
                <Tooltip contentStyle={TOOLTIP_STYLE} />
                <Legend wrapperStyle={{ fontSize: 10, fontWeight: 700, direction: 'rtl' }} />
                <Bar dataKey="نظري" name="ساعات نظرية" stackId="h" fill={PALETTE.espresso} maxBarSize={30} isAnimationActive={!disableAnimation} />
                <Bar dataKey="عملي" name="ساعات عملية" stackId="h" fill={PALETTE.forest} radius={[5, 5, 0, 0]} maxBarSize={30} isAnimationActive={!disableAnimation} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>
    </div>
  );
};

export const TrainerPortfolioRecordChart: React.FC<{
  record: TrainerPortfolioRecord;
  disableAnimation?: boolean;
}> = ({ record, disableAnimation = false }) => {
  const { primaryTitle, kind, primaryData, gradePie } = useMemo(() => {
    const g = record.gradeDistribution || { coursework: 40, practical: 15, theoretical: 45, total: 100 };
    const gradePie = [
      { name: 'أعمال السنة', value: g.coursework, color: PALETTE.sand },
      { name: 'التقييم العملي', value: g.practical, color: PALETTE.forest },
      { name: 'النهائي النظري', value: g.theoretical, color: PALETTE.espresso }
    ].filter(x => x.value > 0);

    if (record.recordType === 'lecture_prep' && record.attendanceSheet?.length) {
      const sheet = record.attendanceSheet;
      const data = Array.from({ length: 8 }, (_, wIdx) => {
        const present = sheet.filter(r => r.weeks?.[wIdx]?.attended).length;
        const rate = sheet.length > 0 ? Math.round((present / sheet.length) * 100) : 0;
        return {
          name: `أ${wIdx + 1}`,
          نسبة_الحضور: rate,
          الحاضرون: present
        };
      });
      return { primaryTitle: 'مؤشر حضور المتدربين عبر 8 أسابيع (%)', kind: 'attendance' as const, primaryData: data, gradePie };
    }

    if (record.recordType === 'training_strategies' && record.strategyMatrix?.length) {
      const m = record.strategyMatrix;
      const data = [
        { name: 'محاضرة تقليدية', العدد: m.filter(r => r.traditionalLecture).length },
        { name: 'عروض حية', العدد: m.filter(r => r.liveDemos).length },
        { name: 'تمارين تفاعلية', العدد: m.filter(r => r.interactiveExercises).length },
        { name: 'قائم على مشاريع', العدد: m.filter(r => r.projectBased).length },
        { name: 'ورش تفاعلية', العدد: m.filter(r => r.interactiveWorkshops).length },
        { name: 'محاكاة عملية', العدد: m.filter(r => r.practicalSimulation).length }
      ];
      return { primaryTitle: 'تغطية استراتيجيات التدريب الست عبر الأهداف', kind: 'bars' as const, primaryData: data, gradePie };
    }

    if (record.recordType === 'course_syllabus' && record.syllabusDetailedRows?.length) {
      const data = record.syllabusDetailedRows.map((u, idx) => ({
        name: SHORT(u.unit || `وحدة ${idx + 1}`, 14),
        نظري: u.theoretical,
        عملي: u.practical
      }));
      return { primaryTitle: 'توزيع الساعات النظرية والعملية لوحدات المنهج', kind: 'stacked' as const, primaryData: data, gradePie };
    }

    const units = record.unitPlans || [];
    const data = units.length > 0
      ? units.map((u, idx) => ({
          name: SHORT(u.unitTitle || `وحدة ${idx + 1}`, 15),
          العدد: Number(u.trainingHours) || 0
        }))
      : [
          { name: 'الساعات النظرية', العدد: record.theoreticalHours || 0 },
          { name: 'الساعات العملية', العدد: record.practicalHours || 0 }
        ];
    return { primaryTitle: 'توزيع ساعات التدريب للوحدات التدريبية', kind: 'bars' as const, primaryData: data, gradePie };
  }, [record]);

  return (
    <div className="bg-[#FAF7F2] border border-[#E0D5C7] rounded-2xl p-4 space-y-3 print-avoid-break">
      <div className="text-xs font-black text-[#2B180D] flex items-center gap-1.5">
        <BarChart3 className="w-4 h-4 text-[#8A5832]" />
        <span>الرسوم البيانية التحليلية للنموذج</span>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-12 gap-3">
        <div className="md:col-span-7 bg-white border border-[#E6DACD] rounded-xl p-3">
          <div className="text-[11px] font-black text-[#2B180D] mb-2">{primaryTitle}</div>
          <div style={{ width: '100%', height: 185 }} dir="ltr">
            <ResponsiveContainer width="100%" height="100%" minWidth={0}>
              {kind === 'attendance' ? (
                <AreaChart data={primaryData}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#EFE6DC" />
                  <XAxis dataKey="name" tick={{ fill: '#4B3425', fontSize: 10, fontWeight: 700 }} />
                  <YAxis domain={[0, 100]} tick={{ fill: '#6B5344', fontSize: 10 }} />
                  <Tooltip contentStyle={TOOLTIP_STYLE} />
                  <Area type="monotone" dataKey="نسبة_الحضور" name="الحضور (%)" stroke={PALETTE.forest} fill="#DCEBDD" strokeWidth={2.5} isAnimationActive={!disableAnimation} />
                </AreaChart>
              ) : kind === 'stacked' ? (
                <BarChart data={primaryData}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#EFE6DC" />
                  <XAxis dataKey="name" tick={{ fill: '#4B3425', fontSize: 10, fontWeight: 700 }} />
                  <YAxis allowDecimals={false} tick={{ fill: '#6B5344', fontSize: 10 }} />
                  <Tooltip contentStyle={TOOLTIP_STYLE} />
                  <Legend wrapperStyle={{ fontSize: 10, direction: 'rtl' }} />
                  <Bar dataKey="نظري" stackId="u" name="نظري" fill={PALETTE.espresso} maxBarSize={28} isAnimationActive={!disableAnimation} />
                  <Bar dataKey="عملي" stackId="u" name="عملي" fill={PALETTE.forest} radius={[5, 5, 0, 0]} maxBarSize={28} isAnimationActive={!disableAnimation} />
                </BarChart>
              ) : (
                <BarChart data={primaryData}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#EFE6DC" />
                  <XAxis dataKey="name" tick={{ fill: '#4B3425', fontSize: 9, fontWeight: 700 }} />
                  <YAxis allowDecimals={false} tick={{ fill: '#6B5344', fontSize: 10 }} />
                  <Tooltip contentStyle={TOOLTIP_STYLE} />
                  <Bar dataKey="العدد" name="القيمة" fill={PALETTE.bronze} radius={[6, 6, 0, 0]} maxBarSize={32} isAnimationActive={!disableAnimation} />
                </BarChart>
              )}
            </ResponsiveContainer>
          </div>
        </div>

        <div className="md:col-span-5 bg-white border border-[#E6DACD] rounded-xl p-3">
          <div className="text-[11px] font-black text-[#2B180D] mb-2">توزيع درجات المقرر (100 درجة)</div>
          <div style={{ width: '100%', height: 185 }} dir="ltr">
            <ResponsiveContainer width="100%" height="100%" minWidth={0}>
              <PieChart>
                <Pie data={gradePie} dataKey="value" nameKey="name" cx="50%" cy="50%" innerRadius={38} outerRadius={64} paddingAngle={3} isAnimationActive={!disableAnimation}>
                  {gradePie.map((e, i) => (
                    <Cell key={i} fill={e.color} />
                  ))}
                </Pie>
                <Tooltip contentStyle={TOOLTIP_STYLE} />
                <Legend wrapperStyle={{ fontSize: 10, fontWeight: 700, direction: 'rtl' }} />
              </PieChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>
    </div>
  );
};

/* ============================================================================
   4. STAKEHOLDER FEEDBACK & MODIFICATION LOG CHARTS
   ============================================================================ */
export const StakeholderFeedbackOverviewChart: React.FC<{
  records: StakeholderFeedbackRecord[];
  disableAnimation?: boolean;
}> = ({ records, disableAnimation = false }) => {
  const { domainAvgData, modsStatusData } = useMemo(() => {
    const domainSums = new Map<string, { sum: number; count: number }>();
    records.forEach(rec => {
      (rec.criteriaScores || []).forEach(c => {
        const cur = domainSums.get(c.domain) || { sum: 0, count: 0 };
        cur.sum += Number(c.average) || 0;
        cur.count += 1;
        domainSums.set(c.domain, cur);
      });
    });

    const domainAvgData = Array.from(domainSums.entries()).map(([domain, val]) => {
      const avg = Math.round((val.sum / val.count) * 100) / 100;
      return {
        name: SHORT(domain, 16),
        المتوسط: avg,
        urgent: avg <= 2.5
      };
    });

    const mods = records.flatMap(r => r.modificationsList || []);
    const modsStatusData = [
      { name: 'تم التنفيذ', value: mods.filter(m => m.executionStatus === 'تم التنفيذ').length, color: PALETTE.forest },
      { name: 'قيد التنفيذ', value: mods.filter(m => m.executionStatus === 'قيد التنفيذ').length, color: PALETTE.sand },
      { name: 'للدراسة باللجنة', value: mods.filter(m => m.executionStatus === 'للدراسة باللجنة').length, color: PALETTE.crimson }
    ].filter(x => x.value > 0);

    return { domainAvgData, modsStatusData };
  }, [records]);

  if (domainAvgData.length === 0 && modsStatusData.length === 0) return null;

  return (
    <div className="bg-white border border-[#DDD0C0] rounded-3xl p-4 sm:p-5 space-y-3" dir="rtl">
      <div className="flex items-center justify-between border-b border-[#EFE6DC] pb-2">
        <h4 className="font-black text-sm text-[#2B180D] flex items-center gap-2">
          <BarChart3 className="w-4 h-4 text-[#8A5832]" />
          <span>تحليل ملاحظات المتدربين وأصحاب العمل وحالة قرارات التعديل</span>
        </h4>
        <span className="text-[11px] font-bold text-[#A24838]">عتبة التدخل العاجل: ≤ 2.5 / 5</span>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        <div className="lg:col-span-7 bg-[#FAF7F2] border border-[#E6DACD] rounded-2xl p-3">
          <div className="text-xs font-black text-[#2B180D] mb-1">متوسط الرضا عبر محاور التقييم الخمسة (/5)</div>
          {domainAvgData.length === 0 ? (
            <div className="h-[195px] flex items-center justify-center text-xs text-[#7A6354]">لا توجد بيانات استبانات مرصودة.</div>
          ) : (
            <div style={{ width: '100%', height: 195 }} dir="ltr">
              <ResponsiveContainer width="100%" height="100%" minWidth={0}>
                <BarChart data={domainAvgData}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#E6DACD" />
                  <XAxis dataKey="name" tick={{ fill: '#4B3425', fontSize: 10, fontWeight: 700 }} />
                  <YAxis domain={[0, 5]} ticks={[1, 2, 2.5, 3, 4, 5]} tick={{ fill: '#6B5344', fontSize: 10 }} />
                  <Tooltip contentStyle={TOOLTIP_STYLE} />
                  <ReferenceLine y={2.5} stroke={PALETTE.crimson} strokeDasharray="4 4" />
                  <Bar dataKey="المتوسط" name="المتوسط العام" radius={[6, 6, 0, 0]} maxBarSize={36} isAnimationActive={!disableAnimation}>
                    {domainAvgData.map((entry, idx) => (
                      <Cell
                        key={idx}
                        fill={
                          entry.المتوسط <= 2.5
                            ? PALETTE.crimson
                            : entry.المتوسط <= 3.5
                            ? PALETTE.sand
                            : PALETTE.forest
                        }
                      />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>

        <div className="lg:col-span-5 bg-[#FAF7F2] border border-[#E6DACD] rounded-2xl p-3">
          <div className="text-xs font-black text-[#2B180D] mb-1">حالة تنفيذ قرارات التعديل المعتمدة</div>
          {modsStatusData.length === 0 ? (
            <div className="h-[195px] flex items-center justify-center text-xs text-[#7A6354]">لا توجد قرارات تعديل مسجلة.</div>
          ) : (
            <div style={{ width: '100%', height: 195 }} dir="ltr">
              <ResponsiveContainer width="100%" height="100%" minWidth={0}>
                <PieChart>
                  <Pie data={modsStatusData} dataKey="value" nameKey="name" cx="50%" cy="50%" innerRadius={40} outerRadius={68} paddingAngle={3} isAnimationActive={!disableAnimation}>
                    {modsStatusData.map((e, i) => (
                      <Cell key={i} fill={e.color} />
                    ))}
                  </Pie>
                  <Tooltip contentStyle={TOOLTIP_STYLE} />
                  <Legend wrapperStyle={{ fontSize: 10, fontWeight: 700, direction: 'rtl' }} />
                </PieChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export const StakeholderRecordChart: React.FC<{
  record: StakeholderFeedbackRecord;
  disableAnimation?: boolean;
}> = ({ record, disableAnimation = false }) => {
  const data = useMemo(() => {
    if (record.recordType === 'trainee_notes_analysis' && record.criteriaScores?.length) {
      return record.criteriaScores.map(c => ({
        name: SHORT(c.domain, 16),
        القيمة: c.average,
        color: c.average <= 2.5 ? PALETTE.crimson : c.average <= 3.5 ? PALETTE.sand : PALETTE.forest
      }));
    }
    if (record.recordType === 'employer_notes_summary' && record.employerEntities?.length) {
      const ents = record.employerEntities;
      return [
        { name: 'إجمالي جهات العمل', القيمة: ents.length, color: PALETTE.espresso },
        { name: 'مرتبطة بالخطة', القيمة: ents.filter(e => e.linkedToPlan).length, color: PALETTE.forest },
        { name: 'مرتبطة بالمقررات', القيمة: ents.filter(e => e.linkedToCourse).length, color: PALETTE.bronze }
      ];
    }
    if (record.recordType === 'modification_decision_log' && record.modificationsList?.length) {
      const list = record.modificationsList;
      return [
        { name: 'تم التنفيذ', القيمة: list.filter(m => m.executionStatus === 'تم التنفيذ').length, color: PALETTE.forest },
        { name: 'قيد التنفيذ', القيمة: list.filter(m => m.executionStatus === 'قيد التنفيذ').length, color: PALETTE.sand },
        { name: 'للدراسة باللجنة', القيمة: list.filter(m => m.executionStatus === 'للدراسة باللجنة').length, color: PALETTE.crimson }
      ];
    }
    return [];
  }, [record]);

  if (data.length === 0) return null;

  return (
    <div className="bg-[#FAF7F2] border border-[#E6DACD] rounded-2xl p-3 space-y-2 print-avoid-break">
      <div className="text-[11px] font-black text-[#2B180D] flex items-center gap-1.5">
        <BarChart3 className="w-3.5 h-3.5 text-[#8A5832]" />
        <span>التحليل البياني للتقرير</span>
      </div>
      <div style={{ width: '100%', height: 175 }} dir="ltr">
        <ResponsiveContainer width="100%" height="100%" minWidth={0}>
          <BarChart data={data}>
            <CartesianGrid strokeDasharray="3 3" stroke="#E6DACD" />
            <XAxis dataKey="name" tick={{ fill: '#4B3425', fontSize: 10, fontWeight: 700 }} />
            <YAxis domain={record.recordType === 'trainee_notes_analysis' ? [0, 5] : undefined} allowDecimals={record.recordType === 'trainee_notes_analysis'} tick={{ fill: '#6B5344', fontSize: 10 }} />
            <Tooltip contentStyle={TOOLTIP_STYLE} />
            {record.recordType === 'trainee_notes_analysis' && (
              <ReferenceLine y={2.5} stroke={PALETTE.crimson} strokeDasharray="4 4" />
            )}
            <Bar dataKey="القيمة" name="القيمة" radius={[5, 5, 0, 0]} maxBarSize={36} isAnimationActive={!disableAnimation}>
              {data.map((e, i) => (
                <Cell key={i} fill={e.color} />
              ))}
            </Bar>
          </BarChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
};

/* ============================================================================
   5. GRADUATE TRACKS CHARTS
   ============================================================================ */
export const GraduateTracksOverviewChart: React.FC<{
  tracks: GraduateTrackRecord[];
  disableAnimation?: boolean;
}> = ({ tracks, disableAnimation = false }) => {
  const { trackDist, compatBar } = useMemo(() => {
    const keys: GraduateTrackKey[] = [
      'bachelor_continuation',
      'employment_job',
      'self_employment',
      'career_improvement'
    ];
    const colors = [PALETTE.espresso, PALETTE.forest, PALETTE.bronze, PALETTE.slate];
    const trackDist = keys
      .map((k, idx) => ({
        name: SHORT(TRACK_METADATA[k].label, 18),
        value: tracks.filter(t => t.selectedTrack === k).length,
        color: colors[idx]
      }))
      .filter(x => x.value > 0);

    const compatBar = keys.map(k => {
      const list = tracks.filter(t => t.selectedTrack === k);
      return {
        name: SHORT(TRACK_METADATA[k].shortLabel, 14),
        متوافق: list.filter(t => t.trackCompatible).length,
        غير_متوافق: list.filter(t => !t.trackCompatible).length
      };
    });

    return { trackDist, compatBar };
  }, [tracks]);

  if (tracks.length === 0) return null;

  return (
    <div className="bg-white border border-[#DDD0C0] rounded-3xl p-4 sm:p-5 space-y-3" dir="rtl">
      <div className="flex items-center justify-between border-b border-[#EFE6DC] pb-2">
        <h4 className="font-black text-sm text-[#2B180D] flex items-center gap-2">
          <BarChart3 className="w-4 h-4 text-[#3A5A40]" />
          <span>تحليل مسارات الخريجين ونسب المواءمة مع الخطط التدريبية</span>
        </h4>
        <span className="text-[11px] font-bold text-[#6B5344] tabular-nums">{tracks.length} خريج</span>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        <div className="lg:col-span-5 bg-[#FAF7F2] border border-[#E6DACD] rounded-2xl p-3">
          <div className="text-xs font-black text-[#2B180D] mb-1">توزيع الخريجين على المسارات الأربعة</div>
          <div style={{ width: '100%', height: 190 }} dir="ltr">
            <ResponsiveContainer width="100%" height="100%" minWidth={0}>
              <PieChart>
                <Pie data={trackDist} dataKey="value" nameKey="name" cx="50%" cy="50%" innerRadius={40} outerRadius={68} paddingAngle={3} isAnimationActive={!disableAnimation}>
                  {trackDist.map((e, i) => (
                    <Cell key={i} fill={e.color} />
                  ))}
                </Pie>
                <Tooltip contentStyle={TOOLTIP_STYLE} />
                <Legend wrapperStyle={{ fontSize: 10, fontWeight: 700, direction: 'rtl' }} />
              </PieChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="lg:col-span-7 bg-[#FAF7F2] border border-[#E6DACD] rounded-2xl p-3">
          <div className="text-xs font-black text-[#2B180D] mb-1">حالة التوافق والمواءمة حسب المسار</div>
          <div style={{ width: '100%', height: 190 }} dir="ltr">
            <ResponsiveContainer width="100%" height="100%" minWidth={0}>
              <BarChart data={compatBar}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E6DACD" />
                <XAxis dataKey="name" tick={{ fill: '#4B3425', fontSize: 10, fontWeight: 700 }} />
                <YAxis allowDecimals={false} tick={{ fill: '#6B5344', fontSize: 10 }} />
                <Tooltip contentStyle={TOOLTIP_STYLE} />
                <Legend wrapperStyle={{ fontSize: 10, fontWeight: 700, direction: 'rtl' }} />
                <Bar dataKey="متوافق" stackId="c" name="مسار متوافق" fill={PALETTE.forest} maxBarSize={36} isAnimationActive={!disableAnimation} />
                <Bar dataKey="غير_متوافق" stackId="c" name="يحتاج معالجة" fill={PALETTE.crimson} radius={[5, 5, 0, 0]} maxBarSize={36} isAnimationActive={!disableAnimation} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>
    </div>
  );
};

export const GraduateRecordChart: React.FC<{
  record: GraduateTrackRecord;
  disableAnimation?: boolean;
}> = ({ record, disableAnimation = false }) => {
  const data = useMemo(() => {
    const matched = record.alignmentIndicators.filter(i => i.matched).length;
    const unmatched = record.alignmentIndicators.length - matched;
    return [
      { name: 'مؤشرات متحققة', العدد: matched, color: PALETTE.forest },
      { name: 'تحتاج استيفاء', العدد: unmatched, color: PALETTE.crimson },
      { name: 'متطلبات مفتقدة', العدد: (record.missingRequirementsTop3 || []).length, color: PALETTE.sand }
    ];
  }, [record]);

  return (
    <div className="bg-[#FAF7F2] border border-[#E6DACD] rounded-2xl p-3 space-y-2 print-avoid-break">
      <div className="text-[11px] font-black text-[#2B180D] flex items-center gap-1.5">
        <BarChart3 className="w-3.5 h-3.5 text-[#3A5A40]" />
        <span>مؤشرات المواءمة واستيفاء متطلبات المسار</span>
      </div>
      <div style={{ width: '100%', height: 160 }} dir="ltr">
        <ResponsiveContainer width="100%" height="100%" minWidth={0}>
          <BarChart data={data}>
            <CartesianGrid strokeDasharray="3 3" stroke="#E6DACD" />
            <XAxis dataKey="name" tick={{ fill: '#4B3425', fontSize: 10, fontWeight: 700 }} />
            <YAxis allowDecimals={false} tick={{ fill: '#6B5344', fontSize: 10 }} />
            <Tooltip contentStyle={TOOLTIP_STYLE} />
            <Bar dataKey="العدد" name="العدد" radius={[5, 5, 0, 0]} maxBarSize={42} isAnimationActive={!disableAnimation}>
              {data.map((e, i) => (
                <Cell key={i} fill={e.color} />
              ))}
            </Bar>
          </BarChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
};

/* ============================================================================
   6. MEETINGS, ACCEPTANCE CRITERIA, & WORKFLOW TAB CHARTS
   ============================================================================ */
export const MeetingsSummaryRecharts: React.FC<{
  meetings: EvaluationMeeting[];
  disableAnimation?: boolean;
}> = ({ meetings, disableAnimation = false }) => {
  const data = useMemo(() => {
    return meetings.slice(0, 10).map((m, idx) => {
      const attended = (m.teamMembers || []).filter(t => t.attended).length;
      const signed = (m.signatures || []).filter(s => s.signed).length;
      const compliance = m.decisionComplianceEval?.overallScore ?? 0;
      return {
        name: m.date ? m.date.slice(5) : `اجتماع ${idx + 1}`,
        الحاضرون: attended,
        التوقيعات: signed,
        الالتزام: compliance
      };
    });
  }, [meetings]);

  if (data.length === 0) return null;

  return (
    <div className="bg-white border border-[#DDD0C0] rounded-3xl p-4 space-y-2.5" dir="rtl">
      <div className="flex items-center justify-between border-b border-[#EFE6DC] pb-2">
        <h4 className="font-black text-sm text-[#2B180D] flex items-center gap-2">
          <BarChart3 className="w-4 h-4 text-[#8A5832]" />
          <span>التحليل البياني للاجتماعات (الحضور، التوقيعات، ومؤشر الالتزام بالقرارات)</span>
        </h4>
      </div>
      <div style={{ width: '100%', height: 210 }} dir="ltr">
        <ResponsiveContainer width="100%" height="100%" minWidth={0}>
          <ComposedChart data={data}>
            <CartesianGrid strokeDasharray="3 3" stroke="#EFE6DC" />
            <XAxis dataKey="name" tick={{ fill: '#4B3425', fontSize: 10, fontWeight: 700 }} />
            <YAxis allowDecimals={false} tick={{ fill: '#6B5344', fontSize: 10 }} />
            <Tooltip contentStyle={TOOLTIP_STYLE} />
            <Legend wrapperStyle={{ fontSize: 10, fontWeight: 700, direction: 'rtl' }} />
            <Bar dataKey="الحاضرون" name="الحاضرون" fill={PALETTE.espresso} maxBarSize={24} isAnimationActive={!disableAnimation} />
            <Bar dataKey="التوقيعات" name="التوقيعات المنجزة" fill={PALETTE.forest} maxBarSize={24} isAnimationActive={!disableAnimation} />
            <Line type="monotone" dataKey="الالتزام" name="نسبة الالتزام (%)" stroke={PALETTE.bronze} strokeWidth={2.5} dot={{ r: 3 }} isAnimationActive={!disableAnimation} />
          </ComposedChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
};

export const SingleMeetingChart: React.FC<{
  meeting: EvaluationMeeting;
  disableAnimation?: boolean;
}> = ({ meeting, disableAnimation = false }) => {
  const attended = (meeting.teamMembers || []).filter(m => m.attended).length;
  const totalMembers = (meeting.teamMembers || []).length;
  const signed = (meeting.signatures || []).filter(s => s.signed).length;
  const totalSigs = (meeting.signatures || []).length;

  const data = [
    { name: 'الأعضاء الحاضرون', المنجز: attended, المتبقي: Math.max(0, totalMembers - attended) },
    { name: 'التوقيعات الإلكترونية', المنجز: signed, المتبقي: Math.max(0, totalSigs - signed) },
    { name: 'القرارات الموثقة', المنجز: (meeting.decisions || []).length, المتبقي: 0 }
  ];

  return (
    <div className="bg-[#FAF7F2] border border-[#E6DACD] rounded-2xl p-3 space-y-2 print-avoid-break">
      <div className="text-[11px] font-black text-[#2B180D] flex items-center gap-1.5">
        <BarChart3 className="w-3.5 h-3.5 text-[#8A5832]" />
        <span>مؤشرات حضور وتوقيع واعتماد المحضر</span>
      </div>
      <div style={{ width: '100%', height: 165 }} dir="ltr">
        <ResponsiveContainer width="100%" height="100%" minWidth={0}>
          <BarChart data={data}>
            <CartesianGrid strokeDasharray="3 3" stroke="#E6DACD" />
            <XAxis dataKey="name" tick={{ fill: '#4B3425', fontSize: 10, fontWeight: 700 }} />
            <YAxis allowDecimals={false} tick={{ fill: '#6B5344', fontSize: 10 }} />
            <Tooltip contentStyle={TOOLTIP_STYLE} />
            <Legend wrapperStyle={{ fontSize: 10, direction: 'rtl' }} />
            <Bar dataKey="المنجز" stackId="m" name="مكتمل / حاضر" fill={PALETTE.forest} maxBarSize={36} isAnimationActive={!disableAnimation} />
            <Bar dataKey="المتبقي" stackId="m" name="متبقٍ / معتذر" fill={PALETTE.sand} radius={[5, 5, 0, 0]} maxBarSize={36} isAnimationActive={!disableAnimation} />
          </BarChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
};

export const AcceptanceSummaryRecharts: React.FC<{
  reviews: EvaluationCriteriaReview[];
  disableAnimation?: boolean;
}> = ({ reviews, disableAnimation = false }) => {
  const data = useMemo(() => {
    return reviews.slice(0, 10).map((r, idx) => ({
      name: SHORT(r.toolName || `أداة ${idx + 1}`, 15),
      الفاعلية: r.effectivenessScore
    }));
  }, [reviews]);

  if (data.length === 0) return null;

  return (
    <div className="bg-white border border-[#DDD0C0] rounded-3xl p-4 space-y-2.5" dir="rtl">
      <div className="flex items-center justify-between border-b border-[#EFE6DC] pb-2">
        <h4 className="font-black text-sm text-[#2B180D] flex items-center gap-2">
          <BarChart3 className="w-4 h-4 text-[#3A5A40]" />
          <span>مقارنة فاعلية أدوات التقويم (%) مقابل حد الجاهزية (80%)</span>
        </h4>
      </div>
      <div style={{ width: '100%', height: 205 }} dir="ltr">
        <ResponsiveContainer width="100%" height="100%" minWidth={0}>
          <BarChart data={data}>
            <CartesianGrid strokeDasharray="3 3" stroke="#EFE6DC" />
            <XAxis dataKey="name" tick={{ fill: '#4B3425', fontSize: 10, fontWeight: 700 }} />
            <YAxis domain={[0, 100]} tickFormatter={v => `${v}%`} tick={{ fill: '#6B5344', fontSize: 10 }} />
            <Tooltip contentStyle={TOOLTIP_STYLE} />
            <ReferenceLine y={80} stroke={PALETTE.bronze} strokeDasharray="4 4" />
            <Bar dataKey="الفاعلية" name="نسبة الفاعلية (%)" radius={[6, 6, 0, 0]} maxBarSize={38} isAnimationActive={!disableAnimation}>
              {data.map((entry, idx) => (
                <Cell
                  key={idx}
                  fill={entry.الفاعلية >= 85 ? PALETTE.forest : entry.الفاعلية >= 70 ? PALETTE.sand : PALETTE.crimson}
                />
              ))}
            </Bar>
          </BarChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
};

export const SingleAcceptanceReviewChart: React.FC<{
  review: EvaluationCriteriaReview;
  disableAnimation?: boolean;
}> = ({ review, disableAnimation = false }) => {
  const data = useMemo(() => {
    const byDomain = new Map<string, { sum: number; count: number }>();
    review.checklist.forEach(item => {
      const cur = byDomain.get(item.domain) || { sum: 0, count: 0 };
      cur.sum += item.score;
      cur.count += 1;
      byDomain.set(item.domain, cur);
    });
    return Array.from(byDomain.entries()).map(([domain, val]) => ({
      name: SHORT(domain, 15),
      الدرجة: Math.round((val.sum / val.count) * 10) / 10
    }));
  }, [review]);

  if (data.length === 0) return null;

  return (
    <div className="bg-[#FAF7F2] border border-[#E6DACD] rounded-2xl p-3 space-y-2 print-avoid-break">
      <div className="text-[11px] font-black text-[#2B180D] flex items-center gap-1.5">
        <BarChart3 className="w-3.5 h-3.5 text-[#3A5A40]" />
        <span>درجات التحقق عبر مجالات معايير القبول (من 5)</span>
      </div>
      <div style={{ width: '100%', height: 170 }} dir="ltr">
        <ResponsiveContainer width="100%" height="100%" minWidth={0}>
          <BarChart data={data}>
            <CartesianGrid strokeDasharray="3 3" stroke="#E6DACD" />
            <XAxis dataKey="name" tick={{ fill: '#4B3425', fontSize: 10, fontWeight: 700 }} />
            <YAxis domain={[0, 5]} ticks={[1, 2, 3, 4, 5]} tick={{ fill: '#6B5344', fontSize: 10 }} />
            <Tooltip contentStyle={TOOLTIP_STYLE} />
            <ReferenceLine y={4} stroke={PALETTE.forest} strokeDasharray="4 4" />
            <Bar dataKey="الدرجة" name="متوسط المجال (/5)" fill={PALETTE.forest} radius={[5, 5, 0, 0]} maxBarSize={36} isAnimationActive={!disableAnimation} />
          </BarChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
};

export const WorkflowSummaryRecharts: React.FC<{
  activeWorkflow: EvaluationWorkflowRecord;
  activeExam: Exam | null;
  disableAnimation?: boolean;
}> = ({ activeWorkflow, activeExam, disableAnimation = false }) => {
  const { stepsData, questionsData } = useMemo(() => {
    const stepsData = activeWorkflow.steps.map(s => ({
      name: `خطوة ${s.stepNumber}`,
      الإنجاز: s.status === 'completed' ? 100 : s.status === 'in_progress' ? 50 : s.status === 'needs_revision' ? 25 : 0
    }));

    const questions = activeExam?.questions || [];
    const approved = questions.filter(q => activeWorkflow.questionReviews[q.id]?.status === 'approved').length;
    const needsRev = questions.filter(q => activeWorkflow.questionReviews[q.id]?.status === 'needs_revision').length;
    const pending = Math.max(0, questions.length - approved - needsRev);

    const questionsData = [
      { name: 'معتمد', value: approved, color: PALETTE.forest },
      { name: 'بانتظار المراجعة', value: pending, color: PALETTE.sand },
      { name: 'يحتاج تعديل', value: needsRev, color: PALETTE.crimson }
    ].filter(x => x.value > 0);

    return { stepsData, questionsData };
  }, [activeWorkflow, activeExam]);

  return (
    <div className="bg-white border border-[#DDD0C0] rounded-3xl p-4 space-y-3" dir="rtl">
      <div className="flex items-center justify-between border-b border-[#EFE6DC] pb-2">
        <h4 className="font-black text-sm text-[#2B180D] flex items-center gap-2">
          <BarChart3 className="w-4 h-4 text-[#8A5832]" />
          <span>تحليل تقدم خطوات التقويم وحالة مراجعة الأسئلة</span>
        </h4>
      </div>
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        <div className="lg:col-span-7 bg-[#FAF7F2] border border-[#E6DACD] rounded-2xl p-3">
          <div className="text-xs font-black text-[#2B180D] mb-1">نسبة استكمال المراحل الخمس للمسار المحدد (%)</div>
          <div style={{ width: '100%', height: 185 }} dir="ltr">
            <ResponsiveContainer width="100%" height="100%" minWidth={0}>
              <BarChart data={stepsData}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E6DACD" />
                <XAxis dataKey="name" tick={{ fill: '#4B3425', fontSize: 10, fontWeight: 700 }} />
                <YAxis domain={[0, 100]} tick={{ fill: '#6B5344', fontSize: 10 }} />
                <Tooltip contentStyle={TOOLTIP_STYLE} />
                <Bar dataKey="الإنجاز" name="الإنجاز (%)" fill={PALETTE.forest} radius={[6, 6, 0, 0]} maxBarSize={36} isAnimationActive={!disableAnimation} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="lg:col-span-5 bg-[#FAF7F2] border border-[#E6DACD] rounded-2xl p-3">
          <div className="text-xs font-black text-[#2B180D] mb-1">حالة تحكيم الأسئلة ({activeExam?.questions.length || 0} سؤال)</div>
          {questionsData.length === 0 ? (
            <div className="h-[185px] flex items-center justify-center text-xs text-[#7A6354]">
              اختر اختباراً يحتوي على أسئلة لعرض توزيع حالة التحكيم.
            </div>
          ) : (
            <div style={{ width: '100%', height: 185 }} dir="ltr">
              <ResponsiveContainer width="100%" height="100%" minWidth={0}>
                <PieChart>
                  <Pie data={questionsData} dataKey="value" nameKey="name" cx="50%" cy="50%" innerRadius={40} outerRadius={66} paddingAngle={3} isAnimationActive={!disableAnimation}>
                    {questionsData.map((e, i) => (
                      <Cell key={i} fill={e.color} />
                    ))}
                  </Pie>
                  <Tooltip contentStyle={TOOLTIP_STYLE} />
                  <Legend wrapperStyle={{ fontSize: 10, fontWeight: 700, direction: 'rtl' }} />
                </PieChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
