import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  Award,
  CheckCircle2,
  ClipboardCheck,
  Clock,
  Lock,
  ShieldCheck,
  Sparkles,
  Star,
  X
} from 'lucide-react';
import { useApp } from '../../../context/AppContext';
import {
  ArchivedMeetingRecord,
  DecisionComplianceEvaluation,
  DecisionComplianceItem,
  DecisionExecutionStatus,
  EvaluationMeeting,
  User
} from '../../../types';

interface DecisionComplianceModalProps {
  meeting: EvaluationMeeting | ArchivedMeetingRecord;
  onClose: () => void;
  onSaved?: (evaluation: DecisionComplianceEvaluation) => void;
}

const COMPLIANCE_SCORE_LABELS: Record<number, string> = {
  1: 'التزام ضعيف (20%)',
  2: 'التزام مقبول (40%)',
  3: 'التزام جيد (60%)',
  4: 'التزام جيد جداً (80%)',
  5: 'التزام ممتاز وكامل (100%)'
};

const EXECUTION_STATUS_OPTIONS: Array<{
  value: DecisionExecutionStatus;
  label: string;
  activeClass: string;
}> = [
  {
    value: 'منفذ بالكامل',
    label: 'منفذ بالكامل',
    activeClass: 'bg-[#EBF3EC] text-[#3A5A40] border-[#3A5A40]'
  },
  {
    value: 'قيد التنفيذ',
    label: 'قيد التنفيذ',
    activeClass: 'bg-[#FAF0E4] text-[#8A5832] border-[#8A5832]'
  },
  {
    value: 'متعثر / يحتاج متابعة',
    label: 'متعثر / يحتاج متابعة',
    activeClass: 'bg-[#FDF0EE] text-[#A24838] border-[#A24838]'
  }
];

function normalizePersonName(name: string): string {
  return (name || '')
    .trim()
    .replace(/[\u064B-\u065F\u0670]/g, '')
    .replace(/[أإآ]/g, 'ا')
    .replace(/ى/g, 'ي')
    .replace(/ة/g, 'ه')
    .replace(/\s+/g, ' ')
    .toLowerCase();
}

export function canUserEvaluateDecisionCompliance(
  user: User,
  meeting: EvaluationMeeting
): boolean {
  if (user.role === 'admin') return true;

  const normalizedUserName = normalizePersonName(user.name);
  const isChairMember = (meeting.teamMembers || []).some(member => {
    const isChairRole =
      member.role.includes('رئيس') ||
      member.role.includes('المشرف') ||
      member.role.includes('مشرف');
    if (!isChairRole) return false;
    if (member.userId && member.userId === user.id) return true;
    return normalizePersonName(member.name) === normalizedUserName;
  });

  if (isChairMember) return true;

  const isChairSigner = (meeting.signatures || []).some(sig => {
    const isChairTitle =
      sig.title.includes('رئيس') ||
      sig.title.includes('المشرف') ||
      sig.title.includes('مشرف');
    if (!isChairTitle) return false;
    return normalizePersonName(sig.name) === normalizedUserName;
  });

  return isChairSigner;
}

function buildInitialComplianceItems(
  meeting: EvaluationMeeting
): DecisionComplianceItem[] {
  const existingItems = meeting.decisionComplianceEval?.items || [];
  return (meeting.decisions || []).map((decisionText, idx) => {
    const existing = existingItems.find(item => item.decisionIndex === idx);
    if (existing) {
      return {
        decisionIndex: idx,
        decisionText,
        complianceScore: Math.min(5, Math.max(1, Math.round(existing.complianceScore || 4))),
        executionStatus: existing.executionStatus || 'قيد التنفيذ',
        notes: existing.notes || ''
      };
    }
    return {
      decisionIndex: idx,
      decisionText,
      complianceScore: 4,
      executionStatus: meeting.status === 'معتمد' ? 'منفذ بالكامل' : 'قيد التنفيذ',
      notes: ''
    };
  });
}

export const DecisionComplianceModal: React.FC<DecisionComplianceModalProps> = ({
  meeting,
  onClose,
  onSaved
}) => {
  const { currentUser, evaluateMeetingDecisionCompliance } = useApp();

  const canEvaluate = useMemo(
    () => canUserEvaluateDecisionCompliance(currentUser, meeting),
    [currentUser, meeting]
  );

  const [items, setItems] = useState<DecisionComplianceItem[]>(() =>
    buildInitialComplianceItems(meeting)
  );
  const [fallbackStars, setFallbackStars] = useState<number>(
    meeting.decisionComplianceEval?.averageStars
      ? Math.min(5, Math.max(1, Math.round(meeting.decisionComplianceEval.averageStars)))
      : 4
  );
  const [summaryNotes, setSummaryNotes] = useState<string>(
    meeting.decisionComplianceEval?.summaryNotes || ''
  );

  const metrics = useMemo(() => {
    if (items.length === 0) {
      const clampedStars = Math.min(5, Math.max(1, fallbackStars));
      return {
        averageStars: Number(clampedStars.toFixed(1)),
        overallScore: Math.round((clampedStars / 5) * 100),
        fullyExecutedCount: 0,
        inProgressCount: 0,
        needsFollowupCount: 0
      };
    }

    const totalStars = items.reduce((sum, item) => sum + item.complianceScore, 0);
    const averageStars = Math.min(
      5,
      Math.max(1, Number((totalStars / items.length).toFixed(1)))
    );
    const overallScore = Math.min(
      100,
      Math.max(0, Math.round((totalStars / (items.length * 5)) * 100))
    );

    return {
      averageStars,
      overallScore,
      fullyExecutedCount: items.filter(i => i.executionStatus === 'منفذ بالكامل').length,
      inProgressCount: items.filter(i => i.executionStatus === 'قيد التنفيذ').length,
      needsFollowupCount: items.filter(
        i => i.executionStatus === 'متعثر / يحتاج متابعة'
      ).length
    };
  }, [items, fallbackStars]);

  const updateItem = (
    idx: number,
    patch: Partial<DecisionComplianceItem>
  ) => {
    if (!canEvaluate) return;
    setItems(prev =>
      prev.map((item, i) => (i === idx ? { ...item, ...patch } : item))
    );
  };

  const handleSetAllFullCompliance = () => {
    if (!canEvaluate || items.length === 0) return;
    setItems(prev =>
      prev.map(item => ({
        ...item,
        complianceScore: 5,
        executionStatus: 'منفذ بالكامل'
      }))
    );
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!canEvaluate) return;

    const chairMember = (meeting.teamMembers || []).find(
      m =>
        m.role.includes('رئيس') &&
        normalizePersonName(m.name) === normalizePersonName(currentUser.name)
    );
    const evaluatorRole =
      chairMember?.role ||
      (currentUser.role === 'admin' ? 'رئيس فريق التقويم وإدارة المعهد' : 'رئيس فريق التقويم');

    const cleanedItems: DecisionComplianceItem[] = items.map(item => ({
      decisionIndex: item.decisionIndex,
      decisionText: item.decisionText.slice(0, 1000),
      complianceScore: Math.min(5, Math.max(1, Math.round(item.complianceScore))),
      executionStatus: item.executionStatus,
      ...(item.notes && item.notes.trim() ? { notes: item.notes.trim().slice(0, 500) } : {})
    }));

    const evaluation: DecisionComplianceEvaluation = {
      overallScore: metrics.overallScore,
      averageStars: metrics.averageStars,
      evaluatorName: currentUser.name.slice(0, 200),
      evaluatorRole: evaluatorRole.slice(0, 200),
      evaluatedAt: new Date().toISOString().slice(0, 10),
      ...(summaryNotes.trim() ? { summaryNotes: summaryNotes.trim().slice(0, 3000) } : {}),
      items: cleanedItems
    };

    evaluateMeetingDecisionCompliance(meeting.id, evaluation);
    onSaved?.(evaluation);
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-[#2B180D]/80 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto"
      dir="rtl"
    >
      <div className="bg-[#FAF7F2] border border-[#DDD0C0] rounded-3xl max-w-4xl w-full p-6 shadow-2xl space-y-5 my-6 max-h-[92vh] overflow-y-auto text-xs">
        {/* Header */}
        <div className="flex items-start justify-between gap-4 pb-3 border-b border-[#E6DACD]">
          <div className="space-y-1">
            <div className="flex items-center gap-2 text-[#8A5832] font-black text-xs">
              <Award className="w-4 h-4 shrink-0" />
              <span>تقييم جودة الالتزام بالقرارات المتخذة في الاجتماع</span>
              {'archivedAt' in meeting && (
                <span className="px-2 py-0.5 rounded bg-[#FAF0E4] border border-[#E0CEBA] text-[10px] text-[#3E2718]">
                  سجل مؤرشف
                </span>
              )}
            </div>
            <h4 className="font-black text-base text-[#2B180D] leading-snug">
              {meeting.title}
            </h4>
            <p className="text-[11px] text-[#6B5344] tabular-nums">
              {meeting.committeeName} · تاريخ الانعقاد: {meeting.date} · عدد القرارات:{' '}
              {meeting.decisions.length}
            </p>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="p-1.5 text-[#7A6354] hover:text-[#2B180D] cursor-pointer"
            title="إغلاق"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Authorization Notice */}
        {canEvaluate ? (
          <div className="p-3 rounded-2xl bg-[#EBF3EC] border border-[#C5DEC9] text-[#3A5A40] flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div className="flex items-center gap-2 font-bold">
              <ShieldCheck className="w-4 h-4 shrink-0" />
              <span>
                صلاحية الاعتماد مفعّلة: يتم التقييم بصفتك{' '}
                <strong className="font-black">رئيس فريق التقويم ({currentUser.name})</strong>{' '}
                وتُحدث النتائج فوراً في لوحة بيانات التقويم.
              </span>
            </div>
            {items.length > 0 && (
              <button
                type="button"
                onClick={handleSetAllFullCompliance}
                className="px-3 py-1.5 rounded-xl bg-white hover:bg-[#FAF7F2] border border-[#C5DEC9] text-[#3A5A40] font-black text-[11px] inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0"
              >
                <Sparkles className="w-3.5 h-3.5" />
                <span>اعتماد تنفيذ كامل للكل (5/5)</span>
              </button>
            )}
          </div>
        ) : (
          <div className="p-3 rounded-2xl bg-[#FAF0E4] border border-[#D4B596] text-[#8A5832] flex items-center gap-2 font-bold">
            <Lock className="w-4 h-4 shrink-0" />
            <span>
              وضع العرض فقط: اعتماد وتعديل تقييم الالتزام بالقرارات مخصص لرئيس فريق التقويم أو إدارة المعهد.
            </span>
          </div>
        )}

        {/* Live Compliance KPI Preview */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          <div className="p-3.5 rounded-2xl bg-white border border-[#DDD0C0] space-y-1">
            <div className="text-[11px] text-[#6B5344] font-bold">نسبة الالتزام الكلية</div>
            <div
              className={`text-2xl font-black tabular-nums ${
                metrics.overallScore >= 85
                  ? 'text-[#3A5A40]'
                  : metrics.overallScore >= 70
                  ? 'text-[#8A5832]'
                  : 'text-[#A24838]'
              }`}
            >
              {metrics.overallScore}%
            </div>
            <div className="h-1.5 rounded-full bg-[#EFE6DC] overflow-hidden">
              <div
                className={`h-full transition-all ${
                  metrics.overallScore >= 85
                    ? 'bg-[#3A5A40]'
                    : metrics.overallScore >= 70
                    ? 'bg-[#C89D66]'
                    : 'bg-[#A24838]'
                }`}
                style={{ width: `${metrics.overallScore}%` }}
              />
            </div>
          </div>

          <div className="p-3.5 rounded-2xl bg-white border border-[#DDD0C0] space-y-1">
            <div className="text-[11px] text-[#6B5344] font-bold">متوسط النجوم</div>
            <div className="flex items-center gap-1.5">
              <span className="text-2xl font-black text-[#2B180D] tabular-nums">
                {metrics.averageStars}
              </span>
              <span className="text-xs font-bold text-[#7A6354]">/ 5</span>
              <Star className="w-4 h-4 fill-[#C89D66] text-[#8A5832]" />
            </div>
            <div className="text-[10px] text-[#7A6354]">مؤشر جودة التنفيذ</div>
          </div>

          <div className="p-3.5 rounded-2xl bg-white border border-[#DDD0C0] space-y-1">
            <div className="text-[11px] text-[#6B5344] font-bold flex items-center gap-1">
              <CheckCircle2 className="w-3.5 h-3.5 text-[#3A5A40]" />
              <span>منفذ بالكامل</span>
            </div>
            <div className="text-2xl font-black text-[#3A5A40] tabular-nums">
              {metrics.fullyExecutedCount}
            </div>
            <div className="text-[10px] text-[#6B5344]">من أصل {items.length} قرار</div>
          </div>

          <div className="p-3.5 rounded-2xl bg-white border border-[#DDD0C0] space-y-1">
            <div className="text-[11px] text-[#6B5344] font-bold flex items-center gap-1">
              <Clock className="w-3.5 h-3.5 text-[#8A5832]" />
              <span>قيد التنفيذ / متابعة</span>
            </div>
            <div className="text-2xl font-black text-[#8A5832] tabular-nums">
              {metrics.inProgressCount + metrics.needsFollowupCount}
            </div>
            <div className="text-[10px] text-[#A24838] tabular-nums">
              متعثر: {metrics.needsFollowupCount} قرار
            </div>
          </div>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          {/* Decisions List */}
          {items.length === 0 ? (
            <div className="p-5 rounded-2xl bg-white border border-[#DDD0C0] space-y-3">
              <div className="flex items-start gap-2.5 text-[#4B3425]">
                <AlertTriangle className="w-5 h-5 text-[#8A5832] shrink-0 mt-0.5" />
                <div>
                  <div className="font-black text-sm text-[#2B180D]">
                    لا توجد قرارات مفردة مسجلة في محضر هذا الاجتماع بعد
                  </div>
                  <p className="text-[11px] text-[#6B5344] mt-0.5">
                    يمكنك تقييم الالتزام العام للاجتماع وأعمال اللجنة هنا، أو إضافة القرارات في نموذج تحرير الاجتماع لتقييم كل قرار على حدة.
                  </p>
                </div>
              </div>
              <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-[#EFE6DC]">
                <span className="font-bold text-[#3E2718]">التقييم العام للاجتماع:</span>
                {[1, 2, 3, 4, 5].map(star => (
                  <button
                    key={star}
                    type="button"
                    disabled={!canEvaluate}
                    onClick={() => setFallbackStars(star)}
                    className={`px-2.5 py-1.5 rounded-xl border inline-flex items-center gap-1 font-bold transition-colors ${
                      fallbackStars >= star
                        ? 'bg-[#FAF0E4] border-[#C89D66] text-[#8A5832]'
                        : 'bg-[#FAF7F2] border-[#E0D5C7] text-[#9C8A7C]'
                    } ${canEvaluate ? 'cursor-pointer' : 'cursor-not-allowed'}`}
                  >
                    <Star
                      className={`w-3.5 h-3.5 ${
                        fallbackStars >= star ? 'fill-[#C89D66] text-[#8A5832]' : ''
                      }`}
                    />
                    <span className="tabular-nums">{star}</span>
                  </button>
                ))}
                <span className="text-[11px] font-bold text-[#8A5832]">
                  {COMPLIANCE_SCORE_LABELS[fallbackStars]}
                </span>
              </div>
            </div>
          ) : (
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <h5 className="font-black text-sm text-[#2B180D] flex items-center gap-2">
                  <ClipboardCheck className="w-4 h-4 text-[#8A5832]" />
                  <span>تقييم الالتزام لكل قرار ({items.length})</span>
                </h5>
                <span className="text-[11px] text-[#6B5344]">
                  اختر مستوى الجودة (1–5 نجوم) وحالة التنفيذ الفعلي
                </span>
              </div>

              {items.map((item, idx) => (
                <div
                  key={`${item.decisionIndex}-${idx}`}
                  className="bg-white border border-[#DDD0C0] rounded-2xl p-4 space-y-3"
                >
                  <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                    <div className="space-y-1 flex-1">
                      <div className="text-[11px] font-black text-[#8A5832] tabular-nums">
                        القرار رقم {idx + 1}
                      </div>
                      <p className="text-xs font-bold text-[#2B180D] leading-relaxed">
                        {item.decisionText}
                      </p>
                    </div>

                    <div className="shrink-0 text-left">
                      <span className="inline-block px-2.5 py-1 rounded-lg bg-[#FAF7F2] border border-[#E0D5C7] font-black text-[11px] text-[#3E2718] tabular-nums">
                        {Math.round((item.complianceScore / 5) * 100)}% ({item.complianceScore}/5)
                      </span>
                    </div>
                  </div>

                  {/* Star Rating + Status Controls */}
                  <div className="grid grid-cols-1 lg:grid-cols-2 gap-3 pt-2 border-t border-[#EFE6DC]">
                    {/* 5-star quality rating */}
                    <div className="space-y-1.5">
                      <div className="text-[11px] font-bold text-[#6B5344]">
                        تقييم جودة الالتزام:
                      </div>
                      <div className="flex flex-wrap items-center gap-1.5">
                        {[1, 2, 3, 4, 5].map(starVal => {
                          const isFilled = item.complianceScore >= starVal;
                          const isSelected = item.complianceScore === starVal;
                          return (
                            <button
                              key={starVal}
                              type="button"
                              disabled={!canEvaluate}
                              onClick={() => updateItem(idx, { complianceScore: starVal })}
                              className={`px-2.5 py-1.5 rounded-xl border inline-flex items-center gap-1 font-bold transition-colors ${
                                isSelected
                                  ? 'bg-[#3E2718] border-[#3E2718] text-[#FAF7F2]'
                                  : isFilled
                                  ? 'bg-[#FAF0E4] border-[#D4B596] text-[#8A5832]'
                                  : 'bg-[#FAF7F2] border-[#E0D5C7] text-[#9C8A7C]'
                              } ${canEvaluate ? 'cursor-pointer hover:border-[#8A5832]' : 'cursor-not-allowed'}`}
                              title={COMPLIANCE_SCORE_LABELS[starVal]}
                            >
                              <Star
                                className={`w-3.5 h-3.5 ${
                                  isSelected
                                    ? 'fill-[#E2B77D] text-[#E2B77D]'
                                    : isFilled
                                    ? 'fill-[#C89D66] text-[#8A5832]'
                                    : ''
                                }`}
                              />
                              <span className="tabular-nums">{starVal}</span>
                            </button>
                          );
                        })}
                        <span className="text-[11px] font-bold text-[#6B5344] mr-1">
                          {COMPLIANCE_SCORE_LABELS[item.complianceScore]}
                        </span>
                      </div>
                    </div>

                    {/* Execution Status */}
                    <div className="space-y-1.5">
                      <div className="text-[11px] font-bold text-[#6B5344]">
                        حالة التنفيذ الميداني:
                      </div>
                      <div className="grid grid-cols-3 gap-1.5">
                        {EXECUTION_STATUS_OPTIONS.map(opt => {
                          const active = item.executionStatus === opt.value;
                          return (
                            <button
                              key={opt.value}
                              type="button"
                              disabled={!canEvaluate}
                              onClick={() => updateItem(idx, { executionStatus: opt.value })}
                              className={`px-2 py-1.5 rounded-xl border text-[11px] font-bold transition-colors text-center ${
                                active
                                  ? opt.activeClass
                                  : 'bg-[#FAF7F2] border-[#E0D5C7] text-[#6B5344] hover:border-[#8A5832]'
                              } ${canEvaluate ? 'cursor-pointer' : 'cursor-not-allowed'}`}
                            >
                              {opt.label}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  </div>

                  {/* Per-decision Evidence / Notes */}
                  <div>
                    <input
                      type="text"
                      disabled={!canEvaluate}
                      maxLength={500}
                      value={item.notes || ''}
                      onChange={e => updateItem(idx, { notes: e.target.value })}
                      placeholder="ملاحظات المتابعة أو شواهد التنفيذ لهذا القرار (اختياري)..."
                      className="w-full px-3 py-2 rounded-xl bg-[#FAF7F2] border border-[#E0D5C7] text-xs text-[#2B180D] placeholder-[#9C8A7C] focus:outline-none focus:border-[#8A5832] disabled:opacity-75"
                    />
                  </div>
                </div>
              ))}
            </div>
          )}

          {/* Overall Chair Notes */}
          <div className="bg-white border border-[#DDD0C0] rounded-2xl p-4 space-y-2">
            <label className="block font-black text-[#2B180D]">
              التوصية الختامية وملاحظات رئيس فريق التقويم
            </label>
            <textarea
              rows={3}
              disabled={!canEvaluate}
              maxLength={3000}
              value={summaryNotes}
              onChange={e => setSummaryNotes(e.target.value)}
              placeholder="خلاصة تقييم جودة التزام الفريق بالقرارات المعتمدة وأي متطلبات تصحيحية أو متابعة لاحقة..."
              className="w-full px-3 py-2.5 rounded-xl bg-[#FAF7F2] border border-[#D8C7B5] text-xs text-[#2B180D] placeholder-[#9C8A7C] focus:outline-none focus:border-[#8A5832] disabled:opacity-75"
            />
            {meeting.decisionComplianceEval && (
              <div className="text-[11px] text-[#6B5344] pt-1 flex flex-wrap items-center gap-2 tabular-nums">
                <span>
                  آخر اعتماد مسجّل بواسطة:{' '}
                  <strong className="text-[#2B180D]">
                    {meeting.decisionComplianceEval.evaluatorName}
                  </strong>{' '}
                  ({meeting.decisionComplianceEval.evaluatorRole})
                </span>
                <span aria-hidden="true">·</span>
                <span>بتاريخ {meeting.decisionComplianceEval.evaluatedAt}</span>
              </div>
            )}
          </div>

          {/* Actions Footer */}
          <div className="flex flex-wrap items-center justify-end gap-2.5 pt-2 border-t border-[#E6DACD]">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2.5 rounded-xl bg-[#EDE3D6] hover:bg-[#E2D4C3] text-[#4B3425] font-bold text-xs cursor-pointer"
            >
              {canEvaluate ? 'إلغاء' : 'إغلاق'}
            </button>
            {canEvaluate && (
              <button
                type="submit"
                className="px-5 py-2.5 rounded-xl bg-[#3E2718] hover:bg-[#2B1B10] text-[#FAF7F2] font-black text-xs inline-flex items-center gap-2 cursor-pointer"
              >
                <Award className="w-4 h-4 text-[#E2B77D]" />
                <span>اعتماد وحفظ تقييم الالتزام بالقرارات ({metrics.overallScore}%)</span>
              </button>
            )}
          </div>
        </form>
      </div>
    </div>
  );
};
