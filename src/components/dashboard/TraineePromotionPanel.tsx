import React, { useMemo, useState } from 'react';
import {
  ArrowUpRight,
  Award,
  BookOpen,
  CheckCircle2,
  Filter,
  GraduationCap,
  History,
  Layers,
  Search,
  Sparkles,
  TrendingUp,
  Users,
  X
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { DepartmentId, User } from '../../types';
import {
  getTraineeLevelEvaluationStatus,
  isCourseActiveInCurrentTerm,
  TraineeLevelEvaluationStatus
} from '../../utils/courseAccess';
import { ALL_LEVELS, formatFullLevelLabel, formatLevelLabel } from '../../utils/levels';
import { getDefaultSaudiAvatar } from '../../utils/saudiAvatars';

interface TraineeRowData {
  trainee: User;
  evalStatus: TraineeLevelEvaluationStatus;
  deptName: string;
}

export const TraineePromotionPanel: React.FC = () => {
  const {
    users,
    departments,
    courses,
    submissions,
    autoPromoteEnabled,
    setAutoPromoteEnabled,
    promoteTrainees,
    runAutoPromotionForEligibleTrainees
  } = useApp();

  const [searchQuery, setSearchQuery] = useState('');
  const [deptFilter, setDeptFilter] = useState<DepartmentId | 'all'>('all');
  const [levelFilter, setLevelFilter] = useState<number | 'all'>('all');
  const [readinessFilter, setReadinessFilter] = useState<'all' | 'ready' | 'in_progress' | 'promoted'>('all');
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [bulkTargetLevel, setBulkTargetLevel] = useState<number>(2);
  const [bannerFeedback, setBannerFeedback] = useState<{ type: 'success' | 'info'; message: string } | null>(null);

  const traineeRows: TraineeRowData[] = useMemo(() => {
    return users
      .filter(u => u.role === 'trainee')
      .map(trainee => {
        const evalStatus = getTraineeLevelEvaluationStatus(trainee, courses, submissions);
        const deptName = departments.find(d => d.id === trainee.departmentId)?.name || 'غير محدد';
        return { trainee, evalStatus, deptName };
      });
  }, [users, courses, submissions, departments]);

  const eligibleCount = useMemo(
    () => traineeRows.filter(r => r.evalStatus.isEligibleForPromotion).length,
    [traineeRows]
  );

  const promotedPreviouslyCount = useMemo(
    () => traineeRows.filter(r => typeof r.trainee.promotedFromLevel === 'number').length,
    [traineeRows]
  );

  const activeCoursesCount = useMemo(
    () => courses.filter(isCourseActiveInCurrentTerm).length,
    [courses]
  );

  const filteredRows = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return traineeRows.filter(({ trainee, evalStatus, deptName }) => {
      if (deptFilter !== 'all' && trainee.departmentId !== deptFilter) return false;
      if (levelFilter !== 'all' && (trainee.levelNumber || 1) !== levelFilter) return false;
      if (readinessFilter === 'ready' && !evalStatus.isEligibleForPromotion) return false;
      if (readinessFilter === 'in_progress' && evalStatus.isEligibleForPromotion) return false;
      if (readinessFilter === 'promoted' && typeof trainee.promotedFromLevel !== 'number') return false;
      if (!q) return true;
      return (
        trainee.name.toLowerCase().includes(q) ||
        trainee.email.toLowerCase().includes(q) ||
        (trainee.nationalId || '').toLowerCase().includes(q) ||
        String(trainee.traineeNumber || '').includes(q) ||
        deptName.toLowerCase().includes(q)
      );
    });
  }, [traineeRows, searchQuery, deptFilter, levelFilter, readinessFilter]);

  const toggleSelect = (id: string) => {
    setSelectedIds(prev => (prev.includes(id) ? prev.filter(x => x !== id) : [...prev, id]));
  };

  const toggleSelectAllVisible = () => {
    const visibleIds = filteredRows.map(r => r.trainee.id);
    const allSelected = visibleIds.length > 0 && visibleIds.every(id => selectedIds.includes(id));
    if (allSelected) {
      setSelectedIds(prev => prev.filter(id => !visibleIds.includes(id)));
    } else {
      setSelectedIds(prev => Array.from(new Set([...prev, ...visibleIds])));
    }
  };

  const selectOnlyEligibleVisible = () => {
    const eligibleVisibleIds = filteredRows
      .filter(r => r.evalStatus.isEligibleForPromotion)
      .map(r => r.trainee.id);
    setSelectedIds(eligibleVisibleIds);
    if (eligibleVisibleIds.length === 0) {
      setBannerFeedback({
        type: 'info',
        message: 'لا يوجد متدربون ضمن التصفية الحالية مكتملو شروط الاجتياز للترحيل التلقائي بعد.'
      });
    }
  };

  const handleRunAutoPromotionBatch = () => {
    const res = runAutoPromotionForEligibleTrainees();
    if (res.promotedCount > 0) {
      setBannerFeedback({
        type: 'success',
        message: `تم ترحيل ${res.promotedCount} متدرباً تلقائياً للمستوى الأعلى بعد اجتياز مقررات مستواهم الحالي: ${res.promotedNames.join('، ')}.`
      });
    } else {
      setBannerFeedback({
        type: 'info',
        message: 'تم فحص جميع المتدربين؛ لا يوجد متدربون جدد أتمّوا اجتياز كافة مقررات مستواهم الحالي للترحيل الآن.'
      });
    }
    setSelectedIds([]);
  };

  const handleBulkPromoteUp = () => {
    if (selectedIds.length === 0) return;
    const res = promoteTrainees(selectedIds, undefined, 'ترحيل جماعي يدوي من لوحة الإدارة');
    setBannerFeedback({
      type: res.promotedCount > 0 ? 'success' : 'info',
      message:
        res.promotedCount > 0
          ? `تم ترحيل ${res.promotedCount} متدرباً إلى المستوى الأعلى وتفعيل مقرراتهم النشطة تلقائياً.`
          : 'المتدربون المحددون في أعلى مستوى بالفعل.'
    });
    setSelectedIds([]);
  };

  const handleBulkMoveToSpecificLevel = () => {
    if (selectedIds.length === 0) return;
    const res = promoteTrainees(
      selectedIds,
      bulkTargetLevel,
      `نقل إداري محدد إلى ${formatLevelLabel(bulkTargetLevel)}`
    );
    setBannerFeedback({
      type: res.promotedCount > 0 ? 'success' : 'info',
      message:
        res.promotedCount > 0
          ? `تم نقل ${res.promotedCount} متدرباً إلى ${formatFullLevelLabel(bulkTargetLevel)} بنجاح.`
          : 'المتدربون المحددون مقيدون في نفس المستوى المختار بالفعل.'
    });
    setSelectedIds([]);
  };

  const handleSinglePromote = (row: TraineeRowData) => {
    const nextLvl = row.evalStatus.nextLevel;
    if (!nextLvl) return;
    const res = promoteTrainees(
      [row.trainee.id],
      nextLvl,
      row.evalStatus.isEligibleForPromotion
        ? 'ترحيل بعد اجتياز مقررات المستوى الحالي'
        : 'ترحيل ونقل إداري من لوحة الإدارة'
    );
    if (res.promotedCount > 0) {
      setBannerFeedback({
        type: 'success',
        message: `تم ترحيل المتدرب «${row.trainee.name}» إلى ${formatFullLevelLabel(nextLvl)} بنجاح.`
      });
    }
  };

  return (
    <div className="space-y-6 text-[#2C1D11]" dir="rtl">
      {/* Feedback Alert */}
      {bannerFeedback && (
        <div
          className={`p-3.5 rounded-2xl border text-xs font-bold flex items-center justify-between gap-2 shadow-xs ${
            bannerFeedback.type === 'success'
              ? 'bg-[#EBF3EC] border-[#C5DEC9] text-[#2C4A32]'
              : 'bg-[#FAF0E4] border-[#E0CEBA] text-[#4B3425]'
          }`}
        >
          <div className="flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 shrink-0" />
            <span>{bannerFeedback.message}</span>
          </div>
          <button
            type="button"
            onClick={() => setBannerFeedback(null)}
            className="p-1 rounded-lg hover:bg-black/5 cursor-pointer"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* Header & Auto-Promotion Control Card */}
      <div className="p-5 sm:p-6 rounded-3xl bg-[#FAF7F2] border border-[#DDD0C0] shadow-xs flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="space-y-1.5">
          <div className="inline-flex items-center gap-1.5 text-xs font-bold text-[#3A5A40]">
            <Sparkles className="w-4 h-4" />
            <span>أداة الإدارة العامة لترحيل ونقل المتدربين</span>
          </div>
          <h2 className="text-xl font-black text-[#2B180D]">
            ترحيل المتدربين بين المستويات التدريبية (تلقائياً ويدوياً)
          </h2>
          <p className="text-xs text-[#6B5344] max-w-2xl leading-relaxed">
            عند اجتياز المتدرب لمقررات مستواه الحالي النشطة بنسبة نجاح 60% فأكثر يتم ترحيله تلقائياً للمستوى الأعلى، كما يمكنك تنفيذ الترحيل الجماعي أو نقل أي متدرب لمستوى محدد وتفتح له مواده النشطة فوراً.
          </p>
        </div>

        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5 shrink-0">
          <label className="px-3.5 py-2.5 rounded-xl bg-white border border-[#D8C7B5] flex items-center gap-2 text-xs font-bold text-[#2B180D] cursor-pointer">
            <input
              type="checkbox"
              checked={autoPromoteEnabled}
              onChange={e => setAutoPromoteEnabled(e.target.checked)}
              className="accent-[#3A5A40] w-4 h-4 cursor-pointer"
            />
            <span>الترحيل التلقائي الفوري عند الاجتياز</span>
          </label>

          <button
            type="button"
            onClick={handleRunAutoPromotionBatch}
            className="px-4 py-2.5 rounded-xl bg-[#3A5A40] hover:bg-[#2C4A32] text-white font-bold text-xs flex items-center justify-center gap-2 shadow-sm cursor-pointer transition-colors"
          >
            <TrendingUp className="w-4 h-4" />
            <span className="tabular-nums">ترحيل كافة المجتازين الآن ({eligibleCount})</span>
          </button>
        </div>
      </div>

      {/* 4 Clean KPI Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="p-4 rounded-2xl bg-[#FAF7F2] border border-[#DDD0C0] flex items-center gap-3 shadow-xs">
          <div className="p-3 rounded-xl bg-[#EFE4D6] text-[#8A5832]">
            <Users className="w-5 h-5" />
          </div>
          <div>
            <div className="text-xs text-[#7A6354] font-semibold">إجمالي المتدربين</div>
            <div className="text-xl font-black text-[#2B180D] tabular-nums">{traineeRows.length}</div>
          </div>
        </div>

        <div className="p-4 rounded-2xl bg-[#FAF7F2] border border-[#DDD0C0] flex items-center gap-3 shadow-xs">
          <div className="p-3 rounded-xl bg-[#EBF3EC] text-[#3A5A40]">
            <Award className="w-5 h-5" />
          </div>
          <div>
            <div className="text-xs text-[#7A6354] font-semibold">جاهزون للترحيل (مجتازون)</div>
            <div className="text-xl font-black text-[#3A5A40] tabular-nums">{eligibleCount}</div>
          </div>
        </div>

        <div className="p-4 rounded-2xl bg-[#FAF7F2] border border-[#DDD0C0] flex items-center gap-3 shadow-xs">
          <div className="p-3 rounded-xl bg-[#EFE4D6] text-[#8A5832]">
            <History className="w-5 h-5" />
          </div>
          <div>
            <div className="text-xs text-[#7A6354] font-semibold">تم ترحيلهم مسبقاً</div>
            <div className="text-xl font-black text-[#8A5832] tabular-nums">{promotedPreviouslyCount}</div>
          </div>
        </div>

        <div className="p-4 rounded-2xl bg-[#FAF7F2] border border-[#DDD0C0] flex items-center gap-3 shadow-xs">
          <div className="p-3 rounded-xl bg-[#EBF3EC] text-[#3A5A40]">
            <BookOpen className="w-5 h-5" />
          </div>
          <div>
            <div className="text-xs text-[#7A6354] font-semibold">المقررات النشطة المعتمدة</div>
            <div className="text-xl font-black text-[#2B180D] tabular-nums">{activeCoursesCount}</div>
          </div>
        </div>
      </div>

      {/* Filters & Bulk Migration Toolbar */}
      <div className="p-4 rounded-2xl bg-[#FAF7F2] border border-[#DDD0C0] space-y-3 shadow-xs">
        <div className="grid grid-cols-1 md:grid-cols-4 gap-3">
          <div className="relative md:col-span-1">
            <Search className="w-4 h-4 text-[#8A7363] absolute right-3 top-2.5" />
            <input
              type="text"
              placeholder="ابحث بالاسم، الهوية، أو الرقم التدريبي..."
              value={searchQuery}
              onChange={e => setSearchQuery(e.target.value)}
              className="w-full pr-9 pl-3 py-2 bg-white border border-[#D8C7B5] rounded-xl text-xs text-[#2B180D] focus:outline-none focus:border-[#8A5832]"
            />
          </div>

          <select
            value={deptFilter}
            onChange={e => setDeptFilter(e.target.value as DepartmentId | 'all')}
            className="py-2 px-3 bg-white border border-[#D8C7B5] rounded-xl text-xs text-[#2B180D] font-bold focus:outline-none focus:border-[#8A5832]"
          >
            <option value="all">جميع الأقسام والتخصصات</option>
            {departments.map(d => (
              <option key={d.id} value={d.id}>
                {d.name}
              </option>
            ))}
          </select>

          <select
            value={levelFilter}
            onChange={e => setLevelFilter(e.target.value === 'all' ? 'all' : Number(e.target.value))}
            className="py-2 px-3 bg-white border border-[#D8C7B5] rounded-xl text-xs text-[#2B180D] font-bold focus:outline-none focus:border-[#8A5832]"
          >
            <option value="all">كافة المستويات (1 - 8 + التكميلي)</option>
            {ALL_LEVELS.map(lvl => (
              <option key={lvl} value={lvl}>
                {formatFullLevelLabel(lvl)}
              </option>
            ))}
          </select>

          <div className="flex items-center gap-2">
            <Filter className="w-4 h-4 text-[#8A7363] shrink-0" />
            <select
              value={readinessFilter}
              onChange={e =>
                setReadinessFilter(e.target.value as 'all' | 'ready' | 'in_progress' | 'promoted')
              }
              className="w-full py-2 px-3 bg-white border border-[#D8C7B5] rounded-xl text-xs text-[#2B180D] font-bold focus:outline-none focus:border-[#8A5832]"
            >
              <option value="all">كل حالات الترحيل ({traineeRows.length})</option>
              <option value="ready">جاهزون للترحيل — مجتازون ({eligibleCount})</option>
              <option value="in_progress">قيد استكمال المقررات</option>
              <option value="promoted">تم ترحيلهم مسبقاً ({promotedPreviouslyCount})</option>
            </select>
          </div>
        </div>

        {/* Bulk Action Bar */}
        <div className="pt-3 border-t border-[#E6DACD] flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2 text-xs">
            <button
              type="button"
              onClick={toggleSelectAllVisible}
              className="px-3 py-1.5 rounded-xl bg-white hover:bg-[#EFE4D6] border border-[#D8C7B5] font-bold text-[#3E2718] cursor-pointer"
            >
              {filteredRows.length > 0 && filteredRows.every(r => selectedIds.includes(r.trainee.id))
                ? 'إلغاء تحديد الظاهرين'
                : `تحديد الظاهرين (${filteredRows.length})`}
            </button>
            <button
              type="button"
              onClick={selectOnlyEligibleVisible}
              className="px-3 py-1.5 rounded-xl bg-[#EBF3EC] hover:bg-[#DCEBDD] border border-[#C5DEC9] font-bold text-[#2C4A32] cursor-pointer"
            >
              تحديد الجاهزين للترحيل فقط
            </button>
            <span className="text-[#7A6354] font-bold tabular-nums">
              المحدد: {selectedIds.length} متدرب
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-2 text-xs">
            <button
              type="button"
              disabled={selectedIds.length === 0}
              onClick={handleBulkPromoteUp}
              className="px-4 py-2 rounded-xl bg-[#3E2718] hover:bg-[#2B1B10] disabled:opacity-40 text-[#FAF7F2] font-bold flex items-center gap-1.5 cursor-pointer"
            >
              <ArrowUpRight className="w-4 h-4 text-[#E2B77D]" />
              <span>ترحيل المحددين للمستوى الأعلى (+1)</span>
            </button>

            <div className="flex items-center gap-1.5 bg-white border border-[#D8C7B5] rounded-xl p-1">
              <Layers className="w-3.5 h-3.5 text-[#8A5832] mr-1.5" />
              <select
                value={bulkTargetLevel}
                onChange={e => setBulkTargetLevel(Number(e.target.value))}
                className="bg-transparent text-xs font-bold text-[#2B180D] focus:outline-none py-1 px-1"
              >
                {ALL_LEVELS.map(lvl => (
                  <option key={lvl} value={lvl}>
                    {formatFullLevelLabel(lvl)}
                  </option>
                ))}
              </select>
              <button
                type="button"
                disabled={selectedIds.length === 0}
                onClick={handleBulkMoveToSpecificLevel}
                className="px-3 py-1.5 rounded-lg bg-[#8A5832] hover:bg-[#6E4425] disabled:opacity-40 text-white font-bold cursor-pointer"
              >
                نقل للمستوى
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Trainees Table */}
      <div className="bg-[#FAF7F2] border border-[#DDD0C0] rounded-3xl overflow-hidden shadow-sm">
        <div className="overflow-x-auto">
          <table className="w-full text-right border-collapse">
            <thead>
              <tr className="border-b border-[#E6DACD] bg-[#F2ECE3] text-[11px] font-bold text-[#5A4333]">
                <th className="py-3 px-4 w-10 text-center">تحديد</th>
                <th className="py-3 px-4">المتدرب والتخصص</th>
                <th className="py-3 px-4">المستوى الحالي</th>
                <th className="py-3 px-4">اجتياز مقررات المستوى النشطة</th>
                <th className="py-3 px-4">أهلية الترحيل</th>
                <th className="py-3 px-4 text-center">ترحيل سريع</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E6DACD] text-xs">
              {filteredRows.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-12 text-center text-[#7A6354]">
                    <GraduationCap className="w-8 h-8 mx-auto mb-2 text-[#C4B19F]" />
                    <p className="font-bold text-[#3E2718]">لا يوجد متدربون مطابقون لخيارات البحث والتصفية</p>
                  </td>
                </tr>
              ) : (
                filteredRows.map(row => {
                  const { trainee, evalStatus, deptName } = row;
                  const isChecked = selectedIds.includes(trainee.id);
                  const avatarSrc =
                    trainee.avatar || getDefaultSaudiAvatar(trainee.traineeNumber ?? trainee.id);

                  return (
                    <tr
                      key={trainee.id}
                      className={`transition-colors ${
                        isChecked ? 'bg-[#EBF3EC]/50' : 'hover:bg-white/80'
                      }`}
                    >
                      <td className="py-3 px-4 text-center">
                        <input
                          type="checkbox"
                          checked={isChecked}
                          onChange={() => toggleSelect(trainee.id)}
                          className="accent-[#3A5A40] w-4 h-4 cursor-pointer"
                        />
                      </td>

                      <td className="py-3 px-4">
                        <div className="flex items-center gap-2.5">
                          <img
                            src={avatarSrc}
                            alt={trainee.name}
                            className="w-9 h-9 rounded-full object-cover border border-[#D8C7B5] bg-white shrink-0"
                          />
                          <div>
                            <div className="font-bold text-[#2B180D]">
                              {trainee.traineeNumber ? `#${trainee.traineeNumber} · ` : ''}
                              {trainee.name}
                            </div>
                            <div className="text-[11px] text-[#7A6354]">
                              {deptName} · {trainee.nationalId || trainee.email}
                            </div>
                          </div>
                        </div>
                      </td>

                      <td className="py-3 px-4">
                        <div className="font-bold text-[#3E2718]">
                          {formatLevelLabel(evalStatus.currentLevel)}
                        </div>
                        {typeof trainee.promotedFromLevel === 'number' && (
                          <div className="text-[10px] text-[#3A5A40] font-semibold mt-0.5 flex items-center gap-1">
                            <History className="w-3 h-3" />
                            <span>ترحيل من {formatLevelLabel(trainee.promotedFromLevel)}</span>
                          </div>
                        )}
                      </td>

                      <td className="py-3 px-4 min-w-[180px]">
                        <div className="flex items-center justify-between text-[11px] font-bold mb-1 tabular-nums">
                          <span className="text-[#2B180D]">
                            اجتاز {evalStatus.passedCount} من {evalStatus.totalCount} مقررات
                          </span>
                          <span className="text-[#3A5A40]">{evalStatus.passProgressPercent}%</span>
                        </div>
                        <div className="w-full h-2 rounded-full bg-[#EAE0D4] overflow-hidden">
                          <div
                            className={`h-full rounded-full transition-all ${
                              evalStatus.isEligibleForPromotion ? 'bg-[#3A5A40]' : 'bg-[#8A5832]'
                            }`}
                            style={{ width: `${evalStatus.passProgressPercent}%` }}
                          />
                        </div>
                      </td>

                      <td className="py-3 px-4">
                        {evalStatus.nextLevel === null ? (
                          <span className="inline-flex items-center gap-1 text-[11px] font-bold text-[#8A5832]">
                            <Award className="w-3.5 h-3.5" />
                            <span>أعلى مستوى بالتخصص</span>
                          </span>
                        ) : evalStatus.isEligibleForPromotion ? (
                          <span className="inline-flex items-center gap-1 text-[11px] font-bold text-[#3A5A40]">
                            <CheckCircle2 className="w-3.5 h-3.5" />
                            <span>مجتاز — جاهز لـ {formatLevelLabel(evalStatus.nextLevel)}</span>
                          </span>
                        ) : (
                          <span className="text-[11px] text-[#7A6354] font-semibold">
                            يستكمل مقررات مستواه ({evalStatus.completedCount}/{evalStatus.totalCount} مختبر)
                          </span>
                        )}
                      </td>

                      <td className="py-3 px-4 text-center">
                        {evalStatus.nextLevel !== null ? (
                          <button
                            type="button"
                            onClick={() => handleSinglePromote(row)}
                            className={`px-3 py-1.5 rounded-xl font-bold text-[11px] inline-flex items-center gap-1 cursor-pointer transition-colors ${
                              evalStatus.isEligibleForPromotion
                                ? 'bg-[#3A5A40] hover:bg-[#2C4A32] text-white shadow-xs'
                                : 'bg-white hover:bg-[#EFE4D6] text-[#3E2718] border border-[#D8C7B5]'
                            }`}
                          >
                            <ArrowUpRight className="w-3.5 h-3.5" />
                            <span>ترحيل إلى {formatLevelLabel(evalStatus.nextLevel)}</span>
                          </button>
                        ) : (
                          <span className="text-[11px] text-[#8A7363] font-bold">—</span>
                        )}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
