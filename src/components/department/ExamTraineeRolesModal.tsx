import React, { useEffect, useState } from 'react';
import {
  CheckCircle2,
  Search,
  ShieldCheck,
  Trash2,
  UserCheck,
  UserPlus,
  Users,
  X
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import {
  Exam,
  ExamTraineeRoleAssignment,
  TraineeExamRoleKey
} from '../../types';
import {
  getTraineeExamRoleMeta,
  TRAINEE_EXAM_ROLE_OPTIONS
} from '../../utils/examAccess';
import { formatShortLevelLabel } from '../../utils/levels';

interface ExamTraineeRolesModalProps {
  exam: Exam;
  isOpen: boolean;
  onClose: () => void;
}

export const ExamTraineeRolesModal: React.FC<ExamTraineeRolesModalProps> = ({
  exam,
  isOpen,
  onClose
}) => {
  const { users, departments, currentUser, assignExamTraineeRoles } = useApp();

  const [assignments, setAssignments] = useState<ExamTraineeRoleAssignment[]>(
    () => exam.traineeRoles || []
  );
  const [searchTerm, setSearchTerm] = useState('');
  const [bulkRole, setBulkRole] = useState<TraineeExamRoleKey>('primary_examinee');
  const [savedNotice, setSavedNotice] = useState('');

  useEffect(() => {
    if (!isOpen) return;
    setAssignments(exam.traineeRoles || []);
    setSearchTerm('');
    setSavedNotice('');
  }, [isOpen, exam.id, exam.traineeRoles]);

  if (!isOpen) return null;

  const examDept = departments.find(d => d.id === exam.departmentId);
  const allTrainees = users.filter(
    u => u.role === 'trainee' && u.departmentId === exam.departmentId
  );
  const visibleTrainees = allTrainees.filter(t => {
    const term = searchTerm.trim().toLowerCase();
    const matchesSearch =
      !term ||
      t.name.toLowerCase().includes(term) ||
      (t.nationalId || '').toLowerCase().includes(term) ||
      String(t.traineeNumber || '').includes(term);
    return matchesSearch;
  });

  const assignmentMap = new Map<string, ExamTraineeRoleAssignment>();
  assignments.forEach(a => assignmentMap.set(a.traineeId, a));

  const handleSetTraineeRole = (
    traineeId: string,
    roleKey: TraineeExamRoleKey | 'none'
  ) => {
    if (roleKey === 'none') {
      setAssignments(prev => prev.filter(a => a.traineeId !== traineeId));
      return;
    }

    const trainee = allTrainees.find(t => t.id === traineeId);
    if (!trainee) return;
    const roleMeta = getTraineeExamRoleMeta(roleKey);
    const existing = assignmentMap.get(traineeId);

    const nextEntry: ExamTraineeRoleAssignment = {
      traineeId: trainee.id,
      traineeName: trainee.name,
      traineeNationalId: trainee.nationalId,
      departmentId: trainee.departmentId,
      role: roleKey,
      roleLabel: roleMeta.label,
      notes: existing?.notes || '',
      assignedBy: currentUser.name,
      assignedAt: new Date().toISOString()
    };

    setAssignments(prev => {
      const existsIdx = prev.findIndex(a => a.traineeId === traineeId);
      if (existsIdx >= 0) {
        return prev.map(a => (a.traineeId === traineeId ? nextEntry : a));
      }
      return [nextEntry, ...prev];
    });
  };

  const handleUpdateNote = (traineeId: string, notes: string) => {
    setAssignments(prev =>
      prev.map(a => (a.traineeId === traineeId ? { ...a, notes } : a))
    );
  };

  const handleBulkAssignVisible = () => {
    const roleMeta = getTraineeExamRoleMeta(bulkRole);
    const now = new Date().toISOString();

    setAssignments(prev => {
      const nextMap = new Map<string, ExamTraineeRoleAssignment>();
      prev.forEach(a => nextMap.set(a.traineeId, a));
      visibleTrainees.forEach(t => {
        const old = nextMap.get(t.id);
        nextMap.set(t.id, {
          traineeId: t.id,
          traineeName: t.name,
          traineeNationalId: t.nationalId,
          departmentId: t.departmentId,
          role: bulkRole,
          roleLabel: roleMeta.label,
          notes: old?.notes || '',
          assignedBy: currentUser.name,
          assignedAt: now
        });
      });
      return Array.from(nextMap.values());
    });
  };

  const handleClearAll = () => {
    setAssignments([]);
  };

  const handleSave = () => {
    assignExamTraineeRoles(exam.id, assignments);
    setSavedNotice('تم حفظ وتحديث أدوار المتدربين للاختبار بنجاح!');
    setTimeout(() => {
      onClose();
    }, 800);
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-[#2B180D]/75 backdrop-blur-sm flex items-center justify-center p-3 sm:p-5"
      dir="rtl"
    >
      <div className="bg-[#FAF7F2] border border-[#DDD0C0] rounded-3xl max-w-4xl w-full p-5 sm:p-6 shadow-2xl max-h-[92vh] flex flex-col justify-between text-[#2C1D11]">
        {/* Header */}
        <div className="flex items-start justify-between gap-3 pb-4 border-b border-[#E6DACD]">
          <div className="flex items-center gap-2.5">
            <div className="p-2.5 rounded-2xl bg-[#EFE4D6] text-[#8A5832]">
              <ShieldCheck className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-base font-black text-[#2B180D]">
                إسناد أدوار المتدربين داخل الاختبار
              </h3>
              <p className="text-xs text-[#7A6354] mt-0.5">
                {exam.title} · <span className="font-mono font-bold text-[#8A5832]">{exam.courseCode}</span>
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

        {/* Role Legend + Bulk Controls */}
        <div className="py-3 space-y-3 border-b border-[#E6DACD]">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
            {TRAINEE_EXAM_ROLE_OPTIONS.map(opt => {
              const count = assignments.filter(a => a.role === opt.key).length;
              return (
                <div
                  key={opt.key}
                  className="p-2.5 rounded-xl bg-white border border-[#E0D5C7] text-[11px]"
                >
                  <div className="flex items-center justify-between gap-1 mb-0.5">
                    <span className={`px-2 py-0.5 rounded-md border font-bold text-[10px] ${opt.badgeClass}`}>
                      {opt.label}
                    </span>
                    <span className="font-black text-[#2B180D] tabular-nums">{count}</span>
                  </div>
                  <p className="text-[10px] text-[#7A6354] leading-snug">{opt.description}</p>
                </div>
              );
            })}
          </div>

          {/* Search, Department Filter, and Bulk Assign */}
          <div className="flex flex-col md:flex-row items-stretch md:items-center gap-2 bg-white p-3 rounded-2xl border border-[#DDD0C0]">
            <div className="relative flex-1">
              <Search className="w-4 h-4 text-[#8A7363] absolute right-3 top-2.5" />
              <input
                type="text"
                placeholder="ابحث باسم المتدرب، رقم الهوية، أو الرقم التدريبي..."
                value={searchTerm}
                onChange={e => setSearchTerm(e.target.value)}
                className="w-full pl-3 pr-9 py-2 bg-[#FAF7F2] border border-[#D8C7B5] rounded-xl text-xs text-[#2B180D] focus:outline-none focus:border-[#8A5832]"
              />
            </div>

            <div className="py-2 px-3 bg-[#EFE4D6]/60 border border-[#D8C7B5] rounded-xl text-xs font-bold text-[#3E2718] shrink-0">
              متدربو قسم {examDept?.name || ''} فقط ({allTrainees.length})
            </div>

            <div className="flex items-center gap-1.5">
              <select
                value={bulkRole}
                onChange={e => setBulkRole(e.target.value as TraineeExamRoleKey)}
                className="py-2 px-2.5 bg-[#FAF7F2] border border-[#D8C7B5] rounded-xl text-xs text-[#2B180D] font-bold"
              >
                {TRAINEE_EXAM_ROLE_OPTIONS.map(opt => (
                  <option key={opt.key} value={opt.key}>
                    {opt.label}
                  </option>
                ))}
              </select>
              <button
                type="button"
                onClick={handleBulkAssignVisible}
                className="px-3 py-2 rounded-xl bg-[#3E2718] hover:bg-[#2B1B10] text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer shrink-0"
              >
                <UserPlus className="w-3.5 h-3.5 text-[#E2B77D]" />
                <span>إسناد للظاهرين ({visibleTrainees.length})</span>
              </button>
            </div>
          </div>
        </div>

        {/* Trainees List */}
        <div className="flex-1 overflow-y-auto py-3 space-y-2 min-h-[220px]">
          {visibleTrainees.length === 0 ? (
            <div className="py-12 text-center text-xs text-[#8A7363]">
              <Users className="w-8 h-8 mx-auto mb-2 text-[#C4B19F]" />
              لا يوجد متدربون يطابقون معايير البحث الحالية.
            </div>
          ) : (
            visibleTrainees.map(trainee => {
              const assigned = assignmentMap.get(trainee.id);
              const roleMeta = assigned
                ? getTraineeExamRoleMeta(assigned.role)
                : null;
              const deptName =
                departments.find(d => d.id === trainee.departmentId)?.name || '—';

              return (
                <div
                  key={trainee.id}
                  className={`p-3 rounded-2xl border transition-all flex flex-col md:flex-row md:items-center justify-between gap-3 ${
                    assigned
                      ? 'bg-white border-[#8A5832]/50 shadow-xs'
                      : 'bg-white/70 border-[#E0D5C7]'
                  }`}
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="w-9 h-9 rounded-xl bg-[#EFE4D6] text-[#8A5832] flex items-center justify-center font-black text-xs shrink-0">
                      {trainee.name.charAt(0)}
                    </div>
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-bold text-xs text-[#2B180D] truncate">
                          {trainee.name}
                        </span>
                        {roleMeta && (
                          <span
                            className={`text-[10px] font-bold px-2 py-0.5 rounded-full border ${roleMeta.badgeClass}`}
                          >
                            {roleMeta.label}
                          </span>
                        )}
                      </div>
                      <div className="text-[11px] text-[#7A6354] flex flex-wrap items-center gap-2 mt-0.5">
                        <span>قسم {deptName}</span>
                        <span>·</span>
                        <span>{formatShortLevelLabel(trainee.levelNumber || 1)}</span>
                        {trainee.nationalId && (
                          <>
                            <span>·</span>
                            <span className="font-mono">{trainee.nationalId}</span>
                          </>
                        )}
                      </div>
                    </div>
                  </div>

                  <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2 shrink-0">
                    <select
                      value={assigned?.role || 'none'}
                      onChange={e =>
                        handleSetTraineeRole(
                          trainee.id,
                          e.target.value as TraineeExamRoleKey | 'none'
                        )
                      }
                      className="py-1.5 px-2.5 bg-[#FAF7F2] border border-[#D8C7B5] rounded-xl text-xs font-bold text-[#2B180D] focus:outline-none focus:border-[#8A5832]"
                    >
                      <option value="none">— بدون دور محدد (افتراضي) —</option>
                      {TRAINEE_EXAM_ROLE_OPTIONS.map(opt => (
                        <option key={opt.key} value={opt.key}>
                          {opt.label}
                        </option>
                      ))}
                    </select>

                    {assigned && (
                      <>
                        <input
                          type="text"
                          placeholder="ملاحظة / صلاحية خاصة..."
                          value={assigned.notes || ''}
                          onChange={e => handleUpdateNote(trainee.id, e.target.value)}
                          className="py-1.5 px-2.5 bg-[#FAF7F2] border border-[#D8C7B5] rounded-xl text-[11px] text-[#2B180D] w-full sm:w-40 focus:outline-none focus:border-[#8A5832]"
                        />
                        <button
                          type="button"
                          onClick={() => handleSetTraineeRole(trainee.id, 'none')}
                          className="p-1.5 rounded-lg text-rose-700 hover:bg-rose-50 cursor-pointer self-end sm:self-auto"
                          title="إزالة إسناد الدور"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </>
                    )}
                  </div>
                </div>
              );
            })
          )}
        </div>

        {/* Footer */}
        <div className="pt-3 border-t border-[#E6DACD] space-y-2">
          {savedNotice && (
            <div className="p-2.5 rounded-xl bg-[#EBF3EC] border border-[#C5DEC9] text-[#2C4A32] text-xs font-bold flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 text-[#3A5A40]" />
              <span>{savedNotice}</span>
            </div>
          )}

          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-3 text-xs text-[#6B5344]">
              <span className="flex items-center gap-1 font-bold text-[#2B180D]">
                <UserCheck className="w-4 h-4 text-[#8A5832]" />
                <span>إجمالي المسندين: {assignments.length} متدرب</span>
              </span>
              {assignments.length > 0 && (
                <button
                  type="button"
                  onClick={handleClearAll}
                  className="text-[11px] text-rose-700 font-bold hover:underline cursor-pointer"
                >
                  إلغاء جميع الإسنادات
                </button>
              )}
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2 rounded-xl bg-[#EDE3D6] hover:bg-[#E2D5C7] text-[#3E2718] font-bold text-xs cursor-pointer"
              >
                إلغاء
              </button>
              <button
                type="button"
                onClick={handleSave}
                className="px-5 py-2 rounded-xl bg-[#3E2718] hover:bg-[#2B1B10] text-white font-bold text-xs flex items-center gap-1.5 cursor-pointer shadow-md"
              >
                <CheckCircle2 className="w-4 h-4 text-[#E2B77D]" />
                <span>حفظ واعتماد أدوار المتدربين</span>
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
