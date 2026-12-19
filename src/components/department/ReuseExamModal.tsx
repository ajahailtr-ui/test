import React, { useEffect, useState } from 'react';
import {
  Calendar,
  Check,
  CheckCircle2,
  CopyPlus,
  Lock,
  RefreshCw,
  Repeat,
  X
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { DepartmentId, Exam } from '../../types';
import {
  normalizeTargetLevels,
  toLocalDateTimeInputValue
} from '../../utils/examAccess';
import {
  ALL_LEVELS,
  formatFullLevelLabel,
  formatLevelLabel,
  formatShortLevelLabel
} from '../../utils/levels';
import { canBuildExams } from '../../utils/permissions';

interface ReuseExamModalProps {
  exam: Exam;
  activeDepartmentId: DepartmentId;
  isOpen: boolean;
  onClose: () => void;
}

export const ReuseExamModal: React.FC<ReuseExamModalProps> = ({
  exam,
  activeDepartmentId,
  isOpen,
  onClose
}) => {
  const { reuseExam, updateExam, departments, currentUser } = useApp();
  const canBuild = canBuildExams(currentUser);

  const [reuseMode, setReuseMode] = useState<'clone_round' | 'reopen_current'>(
    canBuild ? 'clone_round' : 'reopen_current'
  );
  const [newTitle, setNewTitle] = useState('');
  const [newStartDate, setNewStartDate] = useState(() =>
    toLocalDateTimeInputValue(new Date())
  );
  const [targetDeptId, setTargetDeptId] = useState<DepartmentId>(activeDepartmentId);
  const [targetLevels, setTargetLevels] = useState<number[]>(() =>
    normalizeTargetLevels(exam.levelNumber, exam.targetLevelNumbers)
  );
  const [targetStatus, setTargetStatus] = useState<'published' | 'draft'>('published');
  const [allowMultipleAttempts, setAllowMultipleAttempts] = useState(true);
  const [maxAttempts, setMaxAttempts] = useState<number>(0); // 0 = unlimited
  const [copyTraineeRoles, setCopyTraineeRoles] = useState(true);
  const [feedbackMsg, setFeedbackMsg] = useState('');
  const [errorMsg, setErrorMsg] = useState('');

  useEffect(() => {
    if (!isOpen) return;
    const nextRound = (exam.reuseCount || 0) + 1;
    setReuseMode(canBuild ? 'clone_round' : 'reopen_current');
    setNewTitle(`${exam.title} (إعادة استخدام #${nextRound})`);
    setNewStartDate(toLocalDateTimeInputValue(new Date()));
    setTargetDeptId(exam.departmentId || activeDepartmentId);
    setTargetLevels(normalizeTargetLevels(exam.levelNumber, exam.targetLevelNumbers));
    setTargetStatus('published');
    setAllowMultipleAttempts(exam.allowMultipleAttempts !== false);
    setMaxAttempts(exam.maxAttempts ?? 0);
    setCopyTraineeRoles(true);
    setFeedbackMsg('');
    setErrorMsg('');
  }, [isOpen, exam, activeDepartmentId, canBuild]);

  if (!isOpen) return null;

  const toggleTargetLevel = (lvl: number) => {
    setTargetLevels(prev => {
      if (prev.includes(lvl)) {
        if (prev.length === 1) return prev;
        return prev.filter(item => item !== lvl);
      }
      return [...prev, lvl].sort((a, b) => a - b);
    });
  };

  const handleConfirm = (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    const normalizedLevels = normalizeTargetLevels(exam.levelNumber, targetLevels);

    if (reuseMode === 'clone_round') {
      if (!canBuild) {
        setErrorMsg('إنشاء جولة اختبار متاح للإدارة والمدربين فقط.');
        return;
      }
      const cloned = reuseExam(exam.id, {
        title: newTitle.trim() || `${exam.title} (نسخة معادة)`,
        startDate: newStartDate,
        departmentId: targetDeptId,
        targetLevelNumbers: normalizedLevels,
        status: targetStatus,
        allowMultipleAttempts,
        maxAttempts: allowMultipleAttempts ? Math.max(0, Number(maxAttempts) || 0) : 1,
        copyTraineeRoles
      });
      if (!cloned) {
        setErrorMsg('تعذر إنشاء النسخة المعادة، يرجى التحقق من الصلاحية.');
        return;
      }
      setFeedbackMsg('تم إنشاء النسخة المعادة ونشرها مباشرة للمستويات المحددة بنجاح!');
    } else {
      updateExam(exam.id, {
        startDate: newStartDate,
        levelNumber: normalizedLevels[0],
        targetLevelNumbers: normalizedLevels,
        status: targetStatus,
        allowMultipleAttempts,
        maxAttempts: allowMultipleAttempts ? Math.max(0, Number(maxAttempts) || 0) : 1,
        reuseCount: (exam.reuseCount || 0) + 1
      });
      setFeedbackMsg('تم تحديث المستويات المستهدفة وصلاحية إعادة المحاولات بنجاح!');
    }

    setTimeout(() => {
      onClose();
    }, 850);
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-[#2B180D]/75 backdrop-blur-sm flex items-center justify-center p-3 sm:p-5"
      dir="rtl"
    >
      <div className="bg-[#FAF7F2] border border-[#DDD0C0] rounded-3xl max-w-xl w-full p-5 sm:p-6 shadow-2xl space-y-4 text-xs text-[#2C1D11] max-h-[92vh] overflow-y-auto">
        {/* Header */}
        <div className="flex items-start justify-between gap-3 pb-3 border-b border-[#E6DACD]">
          <div className="flex items-center gap-2.5">
            <div className="p-2.5 rounded-2xl bg-[#EFE4D6] text-[#8A5832]">
              <Repeat className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-base font-black text-[#2B180D]">
                إعادة استخدام الاختبار لمرات متعددة
              </h3>
              <p className="text-[11px] text-[#7A6354] mt-0.5">
                {exam.title} · (أُعيد استخدامه سابقاً: {exam.reuseCount || 0} مرات)
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-xl text-[#7A6354] hover:text-[#2B180D] hover:bg-[#ECE1D4] cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {feedbackMsg && (
          <div className="p-3 rounded-xl bg-[#EBF3EC] border border-[#C5DEC9] text-[#2C4A32] font-bold flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 text-[#3A5A40]" />
            <span>{feedbackMsg}</span>
          </div>
        )}

        {errorMsg && (
          <div className="p-3 rounded-xl bg-[#FDF0EE] border border-[#F2C4BE] text-[#A24838] font-bold flex items-center gap-2">
            <Lock className="w-4 h-4 shrink-0" />
            <span>{errorMsg}</span>
          </div>
        )}

        <form onSubmit={handleConfirm} className="space-y-4">
          {/* Mode selector */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            <button
              type="button"
              onClick={() => {
                if (!canBuild) {
                  setErrorMsg('إنشاء جولة اختبار متاح للإدارة والمدربين فقط.');
                  return;
                }
                setErrorMsg('');
                setReuseMode('clone_round');
              }}
              className={`p-3 rounded-2xl border text-right transition-all cursor-pointer ${
                !canBuild
                  ? 'bg-[#F4EDE4] border-[#DDD0C0] opacity-75'
                  : reuseMode === 'clone_round'
                  ? 'bg-[#EFE4D6] border-[#8A5832] ring-2 ring-[#8A5832]/20'
                  : 'bg-white border-[#DDD0C0] hover:border-[#8A5832]'
              }`}
            >
              <div className="font-black text-[#2B180D] flex items-center gap-1.5">
                {!canBuild ? (
                  <Lock className="w-4 h-4 text-[#8A5832]" />
                ) : (
                  <CopyPlus className="w-4 h-4 text-[#8A5832]" />
                )}
                <span>إنشاء نسخة لجولة / موعد جديد</span>
              </div>
              <p className="text-[10px] text-[#6B5344] mt-1 leading-snug">
                {!canBuild
                  ? 'إنشاء جولة اختبار متاح للإدارة والمدربين فقط.'
                  : 'ينسخ جميع الأسئلة والصور والبنر في اختبار مستقل بتاريخ جديد دون المساس بالنتائج السابقة.'}
              </p>
            </button>

            <button
              type="button"
              onClick={() => setReuseMode('reopen_current')}
              className={`p-3 rounded-2xl border text-right transition-all cursor-pointer ${
                reuseMode === 'reopen_current'
                  ? 'bg-[#EBF3EC] border-[#3A5A40] ring-2 ring-[#3A5A40]/20'
                  : 'bg-white border-[#DDD0C0] hover:border-[#8A5832]'
              }`}
            >
              <div className="font-black text-[#2C4A32] flex items-center gap-1.5">
                <RefreshCw className="w-4 h-4 text-[#3A5A40]" />
                <span>إتاحة محاولات متكررة على نفس الاختبار</span>
              </div>
              <p className="text-[10px] text-[#5C4535] mt-1 leading-snug">
                يتيح للمتدربين إعادة تقديم هذا الاختبار نفسه لعدة مرات مع حفظ كل محاولة برقم مستقل.
              </p>
            </button>
          </div>

          {reuseMode === 'clone_round' && (
            <div className="space-y-3 bg-white p-4 rounded-2xl border border-[#DDD0C0]">
              <div>
                <label className="block font-bold text-[#4B3425] mb-1">
                  عنوان النسخة المعادة *
                </label>
                <input
                  type="text"
                  required
                  value={newTitle}
                  onChange={e => setNewTitle(e.target.value)}
                  className="w-full px-3.5 py-2 bg-[#FAF7F2] border border-[#D8C7B5] rounded-xl text-xs text-[#2B180D] focus:outline-none focus:border-[#8A5832]"
                />
              </div>

              <div>
                <label className="block font-bold text-[#4B3425] mb-1">
                  القسم المستهدف (مقيد بالقسم المخصص للاختبار)
                </label>
                {currentUser.role === 'admin' ? (
                  <select
                    value={targetDeptId}
                    onChange={e => setTargetDeptId(e.target.value as DepartmentId)}
                    className="w-full px-3.5 py-2 bg-[#FAF7F2] border border-[#D8C7B5] rounded-xl text-xs text-[#2B180D] focus:outline-none focus:border-[#8A5832]"
                  >
                    {departments.map(d => (
                      <option key={d.id} value={d.id}>
                        قسم {d.name}
                      </option>
                    ))}
                  </select>
                ) : (
                  <div className="w-full px-3.5 py-2 bg-[#EFE4D6]/60 border border-[#D8C7B5] rounded-xl text-xs font-bold text-[#3E2718]">
                    قسم {departments.find(d => d.id === targetDeptId)?.name || targetDeptId}
                  </div>
                )}
              </div>

              <label className="flex items-center gap-2 cursor-pointer pt-1">
                <input
                  type="checkbox"
                  checked={copyTraineeRoles}
                  onChange={e => setCopyTraineeRoles(e.target.checked)}
                  className="rounded border-[#D8C7B5] text-[#8A5832]"
                />
                <span className="font-bold text-[#3E2718]">
                  نسخ إسناد أدوار المتدربين ({exam.traineeRoles?.length || 0} مسندين) إلى النسخة الجديدة
                </span>
              </label>
            </div>
          )}

          {/* Multi-Level Target Selection within Specialization */}
          <div className="space-y-2 bg-white p-4 rounded-2xl border border-[#DDD0C0]">
            <div className="flex items-center justify-between gap-2">
              <label className="block font-bold text-[#4B3425]">
                المستويات المستهدفة في التخصص ({targetLevels.length} محدد)
              </label>
              <span className="text-[10px] text-[#7A6354]">
                {targetLevels.map(formatLevelLabel).join('، ')}
              </span>
            </div>
            <div className="flex flex-wrap gap-1.5">
              {ALL_LEVELS.map(lvl => {
                const isPicked = targetLevels.includes(lvl);
                return (
                  <button
                    key={lvl}
                    type="button"
                    onClick={() => toggleTargetLevel(lvl)}
                    className={`px-2.5 py-1 rounded-lg text-[11px] font-bold border transition-all cursor-pointer flex items-center gap-1 ${
                      isPicked
                        ? 'bg-[#3E2718] text-[#FAF7F2] border-[#3E2718]'
                        : 'bg-[#FAF7F2] text-[#5C4535] border-[#DDD0C0] hover:border-[#8A5832]'
                    }`}
                    title={formatFullLevelLabel(lvl)}
                  >
                    {isPicked && <Check className="w-3 h-3 text-[#E2B77D]" />}
                    <span>{lvl === 9 ? 'التكميلي' : formatShortLevelLabel(lvl)}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Schedule & Attempt Rules */}
          <div className="space-y-3 bg-white p-4 rounded-2xl border border-[#DDD0C0]">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block font-bold text-[#4B3425] mb-1">
                  تاريخ ووقت الإتاحة (بداية من)
                </label>
                <div className="relative">
                  <Calendar className="w-4 h-4 text-[#8A7363] absolute right-3 top-2.5" />
                  <input
                    type="datetime-local"
                    value={newStartDate}
                    onChange={e => setNewStartDate(e.target.value)}
                    className="w-full pl-3 pr-9 py-2 bg-[#FAF7F2] border border-[#D8C7B5] rounded-xl text-xs text-[#2B180D] focus:outline-none focus:border-[#8A5832]"
                  />
                </div>
                <span className="text-[10px] text-[#7A6354] block mt-1">
                  يظهر الاختبار فوراً للجميع، وإذا كان التاريخ مستقبلاً يبدأ التقديم عند حلوله.
                </span>
              </div>

              <div>
                <label className="block font-bold text-[#4B3425] mb-1">حالة النشر</label>
                <select
                  value={targetStatus}
                  onChange={e => setTargetStatus(e.target.value as 'published' | 'draft')}
                  className="w-full px-3.5 py-2 bg-[#FAF7F2] border border-[#D8C7B5] rounded-xl text-xs font-bold text-[#2B180D] focus:outline-none focus:border-[#8A5832]"
                >
                  <option value="published">منشور ومُظهر للجميع</option>
                  <option value="draft">مسودة للمراجعة</option>
                </select>
              </div>
            </div>

            <div className="pt-2 border-t border-[#EFE6DC] space-y-2">
              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={allowMultipleAttempts}
                  onChange={e => setAllowMultipleAttempts(e.target.checked)}
                  className="rounded border-[#D8C7B5] text-[#8A5832]"
                />
                <span className="font-bold text-[#2B180D]">
                  السماح للمتدربين بإعادة تقديم هذا الاختبار لمرات متعددة
                </span>
              </label>

              {allowMultipleAttempts && (
                <div className="flex flex-wrap items-center gap-2 pr-6">
                  <span className="text-[11px] font-bold text-[#5C4535]">
                    الحد الأقصى للمحاولات لكل متدرب:
                  </span>
                  <input
                    type="number"
                    min="0"
                    max="100"
                    value={maxAttempts}
                    onChange={e => setMaxAttempts(Number(e.target.value))}
                    className="w-20 px-2.5 py-1 bg-[#FAF7F2] border border-[#D8C7B5] rounded-lg text-center font-bold text-[#2B180D]"
                  />
                  <span className="text-[10px] text-[#8A5832] font-bold">
                    {maxAttempts === 0 ? '(0 = محاولات مفتوحة بلا حد)' : `(${maxAttempts} محاولات)`}
                  </span>
                </div>
              )}
            </div>
          </div>

          {/* Actions */}
          <div className="flex items-center justify-end gap-2 pt-1">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2.5 rounded-xl bg-[#EDE3D6] hover:bg-[#E2D5C7] text-[#3E2718] font-bold text-xs cursor-pointer"
            >
              إلغاء
            </button>
            <button
              type="submit"
              className="px-5 py-2.5 rounded-xl bg-[#3E2718] hover:bg-[#2B1B10] text-white font-bold text-xs flex items-center gap-1.5 cursor-pointer shadow-md"
            >
              <Repeat className="w-4 h-4 text-[#E2B77D]" />
              <span>
                {reuseMode === 'clone_round'
                  ? 'اعتماد وإنشاء النسخة المعادة'
                  : 'تفعيل إعادة الاستخدام وحفظ الإعدادات'}
              </span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
