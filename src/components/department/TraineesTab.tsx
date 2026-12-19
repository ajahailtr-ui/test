import React, { useMemo, useRef, useState } from 'react';
import {
  ArrowUpRight,
  BarChart3,
  BookOpen,
  Camera,
  CheckCircle2,
  Edit3,
  FileDown,
  Filter,
  GraduationCap,
  History,
  Plus,
  Save,
  Search,
  Trash2,
  User,
  UserCheck,
  UserPlus,
  Users,
  X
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
import { DepartmentId, User as UserType } from '../../types';
import {
  getAvailableCoursesForTrainee,
  getTraineeLevelEvaluationStatus,
  getTraineeLevelProgress
} from '../../utils/courseAccess';
import { canManageDepartment } from '../../utils/permissions';
import { downloadElementAsPdf } from '../../utils/pdfExport';
import {
  ALL_LEVELS,
  COMPLEMENTARY_LEVEL,
  formatFullLevelLabel,
  formatLevelLabel,
  formatShortLevelLabel,
  getDefaultLevelForDepartment
} from '../../utils/levels';
import { getDefaultSaudiAvatar, SAUDI_CARTOON_AVATARS } from '../../utils/saudiAvatars';

interface TraineesTabProps {
  departmentId: DepartmentId;
}

export const TraineesTab: React.FC<TraineesTabProps> = ({ departmentId }) => {
  const {
    users,
    addTrainee,
    deleteTrainee,
    updateTraineeProfile,
    courses,
    submissions,
    assignCoursesToTrainee,
    promoteTrainees,
    currentUser,
    departments
  } = useApp();
  const [promoteNotice, setPromoteNotice] = useState('');
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedLevel, setSelectedLevel] = useState<number | 'all'>('all');
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);

  // New Trainee form state
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [nationalId, setNationalId] = useState('');
  const [phone, setPhone] = useState('');
  const [levelNumber, setLevelNumber] = useState(() => getDefaultLevelForDepartment(departmentId));
  const [avatar, setAvatar] = useState('');

  // Edit Trainee State
  const [editingTrainee, setEditingTrainee] = useState<UserType | null>(null);
  const [editName, setEditName] = useState('');
  const [editEmail, setEditEmail] = useState('');
  const [editNationalId, setEditNationalId] = useState('');
  const [editPhone, setEditPhone] = useState('');
  const [editLevel, setEditLevel] = useState(1);
  const [editAvatar, setEditAvatar] = useState('');
  const [editDeptId, setEditDeptId] = useState<DepartmentId>(departmentId);
  const [editSuccessMsg, setEditSuccessMsg] = useState('');

  // Course & Next-Level Assignment Modal State
  const [assigningTrainee, setAssigningTrainee] = useState<UserType | null>(null);
  const [assignSelectedCodes, setAssignSelectedCodes] = useState<string[]>([]);
  const [assignTargetLevel, setAssignTargetLevel] = useState<number>(1);
  const [assignPromoteLevel, setAssignPromoteLevel] = useState<boolean>(false);
  const [assignSuccessMsg, setAssignSuccessMsg] = useState('');
  const [isExportingPdf, setIsExportingPdf] = useState(false);
  const traineesPdfRef = useRef<HTMLDivElement>(null);

  // Filter trainees by department
  const departmentTrainees = users.filter(
    u => u.role === 'trainee' && u.departmentId === departmentId
  );

  const filteredTrainees = departmentTrainees.filter(t => {
    const matchesSearch =
      t.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
      t.email.toLowerCase().includes(searchTerm.toLowerCase()) ||
      (t.nationalId && t.nationalId.includes(searchTerm));

    const matchesLevel = selectedLevel === 'all' || t.levelNumber === selectedLevel;

    return matchesSearch && matchesLevel;
  });

  const handleAddSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || !email.trim()) return;

    addTrainee({
      name: name.trim(),
      email: email.trim(),
      departmentId,
      levelNumber: Number(levelNumber),
      nationalId: nationalId || `${Math.floor(1000000000 + Math.random() * 9000000000)}`,
      phone: phone || '500000000',
      nationality: 'سعودي',
      term: 'الجزء الثاني من الفصل الأول 1448/1449هـ',
      avatar: avatar.trim() || undefined
    });

    setName('');
    setEmail('');
    setNationalId('');
    setPhone('');
    setLevelNumber(getDefaultLevelForDepartment(departmentId));
    setAvatar('');
    setIsAddModalOpen(false);
  };

  const handleOpenEdit = (t: UserType) => {
    setEditingTrainee(t);
    setEditName(t.name);
    setEditEmail(t.email);
    setEditNationalId(t.nationalId || '');
    setEditPhone(t.phone || '');
    setEditLevel(t.levelNumber || 1);
    setEditAvatar(t.avatar || '');
    setEditDeptId(t.departmentId || departmentId);
    setEditSuccessMsg('');
  };

  const handleSaveEdit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingTrainee) return;

    updateTraineeProfile(editingTrainee.id, {
      name: editName.trim(),
      email: editEmail.trim(),
      nationalId: editNationalId.trim(),
      phone: editPhone.trim(),
      levelNumber: Number(editLevel),
      departmentId: editDeptId,
      avatar: editAvatar.trim() || undefined
    });

    setEditSuccessMsg('تم حفظ وتحديث بيانات المتدرب بنجاح!');
    setTimeout(() => {
      setEditingTrainee(null);
      setEditSuccessMsg('');
    }, 1200);
  };

  const handleOpenAssignCourses = (t: UserType) => {
    const currentLvl = t.levelNumber || 1;
    const deptCourses = courses.filter(c => c.departmentId === (t.departmentId || departmentId));
    const currentAvailable = getAvailableCoursesForTrainee(deptCourses, t).map(c => c.code);
    const nextLvl =
      currentLvl < 8
        ? currentLvl + 1
        : currentLvl === 8 && deptCourses.some(c => c.level === COMPLEMENTARY_LEVEL)
        ? COMPLEMENTARY_LEVEL
        : currentLvl;

    setAssigningTrainee(t);
    setAssignSelectedCodes(currentAvailable);
    setAssignTargetLevel(nextLvl);
    setAssignPromoteLevel(false);
    setAssignSuccessMsg('');
  };

  const handleToggleAssignCode = (code: string) => {
    setAssignSelectedCodes(prev =>
      prev.includes(code) ? prev.filter(c => c !== code) : [...prev, code]
    );
  };

  const handleSelectAllLevelCourses = (lvl: number) => {
    if (!assigningTrainee) return;
    const lvlCodes = courses
      .filter(
        c =>
          c.departmentId === (assigningTrainee.departmentId || departmentId) &&
          c.level === lvl
      )
      .map(c => c.code);
    setAssignSelectedCodes(prev => Array.from(new Set([...prev, ...lvlCodes])));
  };

  const handleSaveCourseAssignments = (e: React.FormEvent) => {
    e.preventDefault();
    if (!assigningTrainee) return;
    assignCoursesToTrainee(
      assigningTrainee.id,
      assignSelectedCodes,
      assignPromoteLevel ? assignTargetLevel : undefined
    );
    setAssignSuccessMsg('تم إسناد المقررات للمتدرب وتحديث صلاحياته بنجاح!');
    setTimeout(() => {
      setAssigningTrainee(null);
      setAssignSuccessMsg('');
    }, 1100);
  };

  const canManage = canManageDepartment(currentUser, departmentId);
  const activeDepartment = departments.find(d => d.id === departmentId);

  const levelChartData = useMemo(() => {
    return ALL_LEVELS.map(lvl => {
      const inLevel = departmentTrainees.filter(t => (t.levelNumber || 1) === lvl);
      const completed = inLevel.filter(
        t => getTraineeLevelProgress(t, courses, submissions).allCurrentCompleted
      ).length;
      return {
        level: lvl,
        name: formatShortLevelLabel(lvl),
        count: inLevel.length,
        completed
      };
    });
  }, [departmentTrainees, courses, submissions]);

  const handleExportTraineesPdf = async () => {
    if (!traineesPdfRef.current || isExportingPdf) return;
    setIsExportingPdf(true);
    try {
      await downloadElementAsPdf({
        element: traineesPdfRef.current,
        fileName: `سجل_المتدربين_${activeDepartment?.name || departmentId}_${new Date()
          .toISOString()
          .slice(0, 10)}.pdf`,
        backgroundColor: '#ffffff'
      });
    } finally {
      setIsExportingPdf(false);
    }
  };

  return (
    <div className="space-y-6 text-[#2C1D11]" dir="rtl">
      {promoteNotice && (
        <div className="p-3.5 rounded-2xl bg-[#EBF3EC] border border-[#C5DEC9] text-[#2C4A32] text-xs font-bold flex items-center justify-between gap-2 shadow-xs">
          <div className="flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 text-[#3A5A40] shrink-0" />
            <span>{promoteNotice}</span>
          </div>
          <button
            type="button"
            onClick={() => setPromoteNotice('')}
            className="p-1 rounded-lg hover:bg-[#DCEBDD] cursor-pointer"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      <div ref={traineesPdfRef} className="space-y-5 bg-white/40 rounded-3xl">
        {/* Top action bar */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h3 className="text-base font-bold text-[#2B180D] flex items-center gap-2">
              <Users className="w-5 h-5 text-[#8A5832]" />
              <span>
                سجل المتدربين المقيدين بالقسم ({filteredTrainees.length})
                {activeDepartment ? ` — ${activeDepartment.name}` : ''}
              </span>
            </h3>
            <p className="text-xs text-[#6B5344] mt-0.5">
              الاطلاع على المتدربين، توزيعهم على المستويات الثمانية والمستوى التكميلي، وإمكانية تعديل بيانات كل متدرب وصورته ومستواه.
            </p>
          </div>

          <div className="no-print flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              disabled={isExportingPdf}
              onClick={handleExportTraineesPdf}
              className="px-3.5 py-2.5 rounded-xl bg-white hover:bg-[#FAF0E4] disabled:opacity-45 border border-[#D8C7B5] text-[#3E2718] font-bold text-xs flex items-center gap-1.5 shadow-xs cursor-pointer transition-all"
            >
              <FileDown className="w-4 h-4 text-[#8A5832]" />
              <span>{isExportingPdf ? 'جاري التصدير...' : 'تصدير PDF'}</span>
            </button>

            {canManage && (
              <button
                onClick={() => setIsAddModalOpen(true)}
                className="px-4 py-2.5 rounded-xl bg-[#3E2718] hover:bg-[#2B1B10] text-[#FAF7F2] font-bold text-xs flex items-center gap-2 transition-all shadow-md cursor-pointer"
              >
                <UserPlus className="w-4 h-4 text-[#E2B77D]" />
                <span>إضافة متدرب جديد</span>
              </button>
            )}
          </div>
        </div>

        {/* Recharts: Trainee Distribution & Level Completion */}
        <div className="p-4 rounded-3xl bg-[#FAF7F2] border border-[#DDD0C0] shadow-xs space-y-2.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="text-xs font-black text-[#2B180D] flex items-center gap-2">
              <BarChart3 className="w-4 h-4 text-[#8A5832]" />
              <span>توزيع المتدربين وإنجاز المقررات عبر المستويات التدريبية (1 - 8 + التكميلي)</span>
            </div>
            <span className="text-[11px] font-bold text-[#7A6354] tabular-nums">
              إجمالي المقيدين: {departmentTrainees.length} متدرب
            </span>
          </div>

          <div style={{ width: '100%', height: 210 }} dir="ltr">
            <ResponsiveContainer width="100%" height="100%" minWidth={0}>
              <BarChart
                data={levelChartData}
                margin={{ top: 8, right: 12, left: 0, bottom: 6 }}
              >
                <CartesianGrid strokeDasharray="3 3" stroke="#EFE6DC" />
                <XAxis
                  dataKey="name"
                  tick={{ fill: '#4B3425', fontSize: 10, fontWeight: 700 }}
                />
                <YAxis allowDecimals={false} tick={{ fill: '#6B5344', fontSize: 10 }} />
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
                <Legend wrapperStyle={{ fontSize: 11, fontWeight: 700, direction: 'rtl' }} />
                <Bar
                  dataKey="count"
                  name="إجمالي المتدربين"
                  fill="#8A5832"
                  radius={[6, 6, 0, 0]}
                  maxBarSize={28}
                  isAnimationActive={!isExportingPdf}
                />
                <Bar
                  dataKey="completed"
                  name="أنهى مقررات مستواه"
                  fill="#3A5A40"
                  radius={[6, 6, 0, 0]}
                  maxBarSize={28}
                  isAnimationActive={!isExportingPdf}
                />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Filter and Search controls */}
        <div className="no-print flex flex-col sm:flex-row items-center gap-3 bg-[#FAF7F2] p-3 rounded-2xl border border-[#DDD0C0]">
          <div className="relative flex-1 w-full">
            <Search className="w-4 h-4 text-[#8A7363] absolute right-3 top-2.5" />
            <input
              type="text"
              placeholder="البحث بالاسم، البريد الإلكتروني، أو رقم الهوية..."
              value={searchTerm}
              onChange={e => setSearchTerm(e.target.value)}
              className="w-full pl-3 pr-9 py-2 bg-white border border-[#D8C7B5] rounded-xl text-xs text-[#2B180D] placeholder-[#9C8A7C] focus:outline-none focus:border-[#8A5832]"
            />
          </div>

          <div className="flex items-center gap-2 w-full sm:w-auto">
            <Filter className="w-4 h-4 text-[#8A7363] shrink-0" />
            <select
              value={selectedLevel}
              onChange={e => setSelectedLevel(e.target.value === 'all' ? 'all' : Number(e.target.value))}
              className="py-2 px-3 bg-white border border-[#D8C7B5] rounded-xl text-xs text-[#2B180D] focus:outline-none focus:border-[#8A5832]"
            >
              <option value="all">كافة المستويات (1 - 8 + التكميلي)</option>
              {ALL_LEVELS.map(lvl => (
                <option key={lvl} value={lvl}>
                  {formatFullLevelLabel(lvl)}
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* Trainees Table */}
        <div className="bg-[#FAF7F2] border border-[#DDD0C0] rounded-3xl overflow-hidden shadow-md">
        <div className="overflow-x-auto">
          <table className="w-full text-right border-collapse">
            <thead>
              <tr className="border-b border-[#E6DACD] bg-[#F2ECE3] text-[11px] font-bold text-[#5A4333]">
                <th className="py-3 px-4">اسم المتدرب</th>
                <th className="py-3 px-4">رقم الهوية الوطنية</th>
                <th className="py-3 px-4">المستوى التدريبي</th>
                <th className="py-3 px-4">المقررات المسجلة</th>
                <th className="py-3 px-4">رقم التواصل</th>
                <th className="py-3 px-4">تاريخ القيد</th>
                {canManage && <th className="py-3 px-4 text-center">الإجراءات</th>}
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E6DACD] text-xs">
              {filteredTrainees.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-12 text-center text-[#7A6354]">
                    <GraduationCap className="w-8 h-8 mx-auto mb-2 text-[#C4B19F]" />
                    <p className="font-bold text-[#3E2718]">لا يوجد متدربين مسجلين مطابقين للبحث</p>
                    <p className="text-[11px] text-[#8A7363] mt-1">يمكنك إضافة متدربين جدد أو تغيير خيارات التصفية.</p>
                  </td>
                </tr>
              ) : (
                filteredTrainees.map(trainee => {
                  const enrolledCount = getAvailableCoursesForTrainee(
                    courses.filter(c => c.departmentId === departmentId),
                    trainee
                  ).length;
                  const evalStatus = getTraineeLevelEvaluationStatus(trainee, courses, submissions);
                  const avatarSrc =
                    trainee.avatar ||
                    getDefaultSaudiAvatar(trainee.traineeNumber ?? trainee.id);

                  return (
                    <tr key={trainee.id} className="hover:bg-white/80 transition-colors">
                      <td className="py-3 px-4">
                        <div className="flex items-center gap-2.5">
                          <div className="w-9 h-9 rounded-full overflow-hidden border border-[#D8C7B5] bg-white shrink-0">
                            <img src={avatarSrc} alt={trainee.name} className="w-full h-full object-cover" />
                          </div>
                          <div>
                            <div className="font-bold text-[#2B180D] flex items-center gap-1.5">
                              {trainee.traineeNumber && (
                                <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-[#EFE4D6] text-[#8A5832]">
                                  #{trainee.traineeNumber}
                                </span>
                              )}
                              <span>{trainee.name}</span>
                            </div>
                            <div className="text-[11px] text-[#8A7363] font-mono">
                              {trainee.email}
                              {trainee.nationality ? ` • ${trainee.nationality}` : ''}
                            </div>
                          </div>
                        </div>
                      </td>

                      <td className="py-3 px-4 tabular-nums font-mono text-[#5C4535]">
                        <div>{trainee.nationalId || '10XXXXXXXX'}</div>
                        {trainee.extraNumber && (
                          <div className="text-[10px] text-[#8A7363]">إضافي: {trainee.extraNumber}</div>
                        )}
                      </td>

                      <td className="py-3 px-4">
                        <div className="flex flex-col gap-1">
                          <span className="text-[11px] font-bold text-[#8A5832] bg-[#EFE6DC] border border-[#DDCFC0] px-2.5 py-1 rounded-lg w-fit">
                            {formatLevelLabel(trainee.levelNumber || 1)}
                          </span>
                          {typeof trainee.promotedFromLevel === 'number' && (
                            <span className="text-[10px] font-bold text-[#3A5A40] flex items-center gap-1">
                              <History className="w-3 h-3" />
                              <span>مرحل من {formatLevelLabel(trainee.promotedFromLevel)}</span>
                            </span>
                          )}
                          <span className={`text-[10px] font-bold tabular-nums ${evalStatus.isEligibleForPromotion ? 'text-[#3A5A40]' : 'text-[#7A6354]'}`}>
                            {evalStatus.isEligibleForPromotion
                              ? `✓ مجتاز (${evalStatus.passedCount}/${evalStatus.totalCount}) · جاهز للترحيل`
                              : `اجتاز ${evalStatus.passedCount}/${evalStatus.totalCount} من مقررات مستواه`}
                          </span>
                        </div>
                      </td>

                      <td className="py-3 px-4">
                        <div className="flex items-center gap-1.5 text-[#3A5A40]">
                          <BookOpen className="w-3.5 h-3.5" />
                          <span className="tabular-nums font-bold">{enrolledCount} مقررات متاحة</span>
                        </div>
                      </td>

                      <td className="py-3 px-4 text-[#6B5344] font-mono tabular-nums" dir="ltr">
                        {trainee.phone || '5XXXXXXXX'}
                      </td>

                      <td className="py-3 px-4 text-[#8A7363] tabular-nums">
                        {trainee.createdAt}
                      </td>

                      {canManage && (
                        <td className="py-3 px-4 text-center">
                          <div className="flex items-center justify-center gap-1.5 flex-wrap">
                            {evalStatus.nextLevel !== null && (
                              <button
                                type="button"
                                onClick={() => {
                                  const nextLvl = evalStatus.nextLevel!;
                                  promoteTrainees(
                                    [trainee.id],
                                    nextLvl,
                                    evalStatus.isEligibleForPromotion
                                      ? 'ترحيل بعد اجتياز مقررات المستوى'
                                      : 'ترحيل مباشر من سجل متدربي القسم'
                                  );
                                  setPromoteNotice(
                                    `تم ترحيل المتدرب «${trainee.name}» إلى ${formatLevelLabel(nextLvl)} وتفعيل مواده النشطة.`
                                  );
                                }}
                                className={`px-2.5 py-1 text-xs font-bold rounded-lg border transition-colors cursor-pointer flex items-center gap-1 ${
                                  evalStatus.isEligibleForPromotion
                                    ? 'bg-[#3A5A40] hover:bg-[#2C4A32] text-white border-[#3A5A40]'
                                    : 'text-[#3E2718] hover:bg-[#EFE4D6] border-[#D8C7B5] bg-white'
                                }`}
                                title={`ترحيل إلى ${formatLevelLabel(evalStatus.nextLevel)}`}
                              >
                                <ArrowUpRight className="w-3.5 h-3.5" />
                                <span>ترحيل لـ {formatLevelLabel(evalStatus.nextLevel)}</span>
                              </button>
                            )}

                            {/* Assign Courses & Next Level Button */}
                            <button
                              type="button"
                              onClick={() => handleOpenAssignCourses(trainee)}
                              className="px-2.5 py-1 text-xs font-bold text-[#3A5A40] hover:bg-[#EBF3EC] border border-[#C5DEC9] rounded-lg transition-colors cursor-pointer flex items-center gap-1"
                              title="إسناد مقررات المستوى الحالي أو التالي للمتدرب"
                            >
                              <BookOpen className="w-3.5 h-3.5" />
                              <span>إسناد مقررات</span>
                            </button>

                            {/* Edit Trainee Button */}
                            <button
                              type="button"
                              onClick={() => handleOpenEdit(trainee)}
                              className="px-2.5 py-1 text-xs font-bold text-[#8A5832] hover:bg-[#FAF0E4] border border-[#E0CEBA] rounded-lg transition-colors cursor-pointer flex items-center gap-1"
                              title="تعديل بيانات المتدرب"
                            >
                              <Edit3 className="w-3.5 h-3.5" />
                              <span>تعديل</span>
                            </button>

                            {/* Delete Trainee Button */}
                            <button
                              type="button"
                              onClick={() => {
                                if (confirm(`هل أنت متأكد من حذف المتدرب "${trainee.name}"؟`)) {
                                  deleteTrainee(trainee.id);
                                }
                              }}
                              className="p-1.5 text-red-600 hover:text-red-800 hover:bg-red-50 rounded-lg transition-colors cursor-pointer"
                              title="حذف المتدرب"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </div>
                        </td>
                      )}
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>
      </div>

      {/* ================= EDIT TRAINEE MODAL ================= */}
      {editingTrainee && (
        <div className="fixed inset-0 z-50 bg-[#2B180D]/75 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-[#FAF7F2] border border-[#DDD0C0] rounded-3xl max-w-md w-full p-6 shadow-2xl text-xs space-y-4 max-h-[90vh] overflow-y-auto" dir="rtl">
            <div className="flex items-center justify-between pb-3 border-b border-[#E6DACD]">
              <div className="flex items-center gap-2">
                <div className="p-2 rounded-xl bg-[#FAF0E4] text-[#8A5832]">
                  <Edit3 className="w-4 h-4" />
                </div>
                <div>
                  <h4 className="font-bold text-sm text-[#2B180D]">تعديل بيانات المتدرب</h4>
                  <p className="text-[11px] text-[#7A6354]">
                    تعديل صورة المتدرب، المستوى، الهاتف، والرقم القومي
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setEditingTrainee(null)}
                className="text-[#8A7363] hover:text-[#2B180D] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {editSuccessMsg && (
              <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                <span>{editSuccessMsg}</span>
              </div>
            )}

            <form onSubmit={handleSaveEdit} className="space-y-3.5">
              {/* Avatar Image URL & Saudi Cartoon Presets */}
              <div className="space-y-2">
                <label className="block text-[#4B3425] font-bold">صورة المتدرب (شخصية سعودية كرتونية/3D أو رابط):</label>
                <div className="flex items-center gap-3">
                  <div className="w-12 h-12 rounded-xl overflow-hidden border border-[#D8C7B5] bg-white shrink-0">
                    <img
                      src={
                        editAvatar ||
                        getDefaultSaudiAvatar(
                          editingTrainee.traineeNumber ?? editingTrainee.id
                        )
                      }
                      alt="معاينة"
                      className="w-full h-full object-cover"
                    />
                  </div>
                  <input
                    type="text"
                    placeholder="ضع رابط صورة أو اختر من الشخصيات أدناه..."
                    value={editAvatar}
                    onChange={e => setEditAvatar(e.target.value)}
                    className="w-full px-3 py-2 bg-white border border-[#D8C7B5] rounded-xl text-xs text-[#2B180D] focus:outline-none focus:border-[#8A5832]"
                  />
                </div>
                <div className="flex flex-wrap items-center gap-1.5 pt-1">
                  {SAUDI_CARTOON_AVATARS.map(preset => (
                    <button
                      key={preset.id}
                      type="button"
                      onClick={() => setEditAvatar(preset.url)}
                      title={preset.label}
                      className={`w-8 h-8 rounded-lg overflow-hidden border cursor-pointer transition-all bg-white ${
                        editAvatar === preset.url
                          ? 'ring-2 ring-[#8A5832] border-[#8A5832]'
                          : 'border-[#D8C7B5]'
                      }`}
                    >
                      <img src={preset.url} alt={preset.label} className="w-full h-full object-cover" />
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="block text-[#4B3425] font-bold mb-1">اسم المتدرب *</label>
                <input
                  type="text"
                  required
                  value={editName}
                  onChange={e => setEditName(e.target.value)}
                  className="w-full px-3 py-2 bg-white border border-[#D8C7B5] rounded-xl text-[#2B180D] focus:outline-none focus:border-[#8A5832]"
                />
              </div>

              <div>
                <label className="block text-[#4B3425] font-bold mb-1">البريد الإلكتروني *</label>
                <input
                  type="email"
                  required
                  value={editEmail}
                  onChange={e => setEditEmail(e.target.value)}
                  className="w-full px-3 py-2 bg-white border border-[#D8C7B5] rounded-xl text-[#2B180D] focus:outline-none focus:border-[#8A5832]"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-[#4B3425] font-bold mb-1">رقم الهوية الوطنية</label>
                  <input
                    type="text"
                    value={editNationalId}
                    onChange={e => setEditNationalId(e.target.value)}
                    className="w-full px-3 py-2 bg-white border border-[#D8C7B5] rounded-xl text-[#2B180D] focus:outline-none focus:border-[#8A5832]"
                  />
                </div>
                <div>
                  <label className="block text-[#4B3425] font-bold mb-1">رقم الجوال</label>
                  <input
                    type="text"
                    value={editPhone}
                    onChange={e => setEditPhone(e.target.value)}
                    className="w-full px-3 py-2 bg-white border border-[#D8C7B5] rounded-xl text-[#2B180D] focus:outline-none focus:border-[#8A5832]"
                  />
                </div>
              </div>

              {/* Training Level */}
              <div>
                <label className="block text-[#4B3425] font-bold mb-1">المستوى التدريبي المقيد عليه *</label>
                <select
                  value={editLevel}
                  onChange={e => setEditLevel(Number(e.target.value))}
                  className="w-full px-3 py-2 bg-white border border-[#8A5832] rounded-xl text-[#2B180D] font-bold focus:outline-none focus:ring-1 focus:ring-[#8A5832]"
                >
                  {ALL_LEVELS.map(lvl => (
                    <option key={lvl} value={lvl}>
                      {formatFullLevelLabel(lvl)}
                    </option>
                  ))}
                </select>
              </div>

              {/* Department */}
              <div>
                <label className="block text-[#4B3425] font-bold mb-1">القسم والتخصص</label>
                <select
                  value={editDeptId}
                  onChange={e => setEditDeptId(e.target.value as DepartmentId)}
                  className="w-full px-3 py-2 bg-white border border-[#D8C7B5] rounded-xl text-[#2B180D] focus:outline-none focus:border-[#8A5832]"
                >
                  {departments.map(d => (
                    <option key={d.id} value={d.id}>
                      {d.name} ({d.nameEn})
                    </option>
                  ))}
                </select>
              </div>

              <div className="pt-3 flex items-center justify-end gap-2 border-t border-[#E6DACD]">
                <button
                  type="button"
                  onClick={() => setEditingTrainee(null)}
                  className="px-4 py-2 rounded-xl bg-[#EDE3D6] hover:bg-[#E0D4C5] text-[#3E2718] font-bold cursor-pointer"
                >
                  إلغاء
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 rounded-xl bg-[#3E2718] hover:bg-[#2B180D] text-[#FAF7F2] font-bold cursor-pointer shadow-sm flex items-center gap-1.5"
                >
                  <Save className="w-4 h-4 text-[#E2B77D]" />
                  <span>تأكيد وحفظ التعديلات</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ================= ADD TRAINEE MODAL ================= */}
      {isAddModalOpen && (
        <div className="fixed inset-0 z-50 bg-[#2B180D]/70 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-[#FAF7F2] border border-[#DDD0C0] rounded-3xl max-w-md w-full p-6 shadow-2xl text-[#2C1D11]">
            <div className="flex items-center justify-between mb-4 pb-3 border-b border-[#E6DACD]">
              <h4 className="text-base font-bold text-[#2B180D] flex items-center gap-2">
                <UserPlus className="w-5 h-5 text-[#8A5832]" />
                <span>إضافة متدرب جديد للقسم</span>
              </h4>
              <button
                onClick={() => setIsAddModalOpen(false)}
                className="text-[#8A7363] hover:text-[#2B180D] text-sm cursor-pointer"
              >
                ✕
              </button>
            </div>

            <form onSubmit={handleAddSubmit} className="space-y-3.5 text-xs">
              <div>
                <label className="block text-[#4B3425] font-bold mb-1">اسم المتدرب الثلاثي / الرباعي *</label>
                <input
                  type="text"
                  required
                  placeholder="مثال: سلمان خالد الحربي"
                  value={name}
                  onChange={e => setName(e.target.value)}
                  className="w-full px-3 py-2 bg-white border border-[#D8C7B5] rounded-xl text-[#2B180D] focus:outline-none focus:border-[#8A5832]"
                />
              </div>

              <div>
                <label className="block text-[#4B3425] font-bold mb-1">البريد الإلكتروني *</label>
                <input
                  type="email"
                  required
                  placeholder="salman@aja.edu.sa"
                  value={email}
                  onChange={e => setEmail(e.target.value)}
                  className="w-full px-3 py-2 bg-white border border-[#D8C7B5] rounded-xl text-[#2B180D] focus:outline-none focus:border-[#8A5832]"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-[#4B3425] font-bold mb-1">رقم الهوية الوطنية</label>
                  <input
                    type="text"
                    placeholder="10XXXXXXXX"
                    value={nationalId}
                    onChange={e => setNationalId(e.target.value)}
                    className="w-full px-3 py-2 bg-white border border-[#D8C7B5] rounded-xl text-[#2B180D] focus:outline-none focus:border-[#8A5832]"
                  />
                </div>

                <div>
                  <label className="block text-[#4B3425] font-bold mb-1">رقم الجوال</label>
                  <input
                    type="text"
                    placeholder="05XXXXXXXX"
                    value={phone}
                    onChange={e => setPhone(e.target.value)}
                    className="w-full px-3 py-2 bg-white border border-[#D8C7B5] rounded-xl text-[#2B180D] focus:outline-none focus:border-[#8A5832]"
                  />
                </div>
              </div>

              <div>
                <label className="block text-[#4B3425] font-bold mb-1">المستوى التدريبي المقيد عليه *</label>
                <select
                  value={levelNumber}
                  onChange={e => setLevelNumber(Number(e.target.value))}
                  className="w-full px-3 py-2 bg-white border border-[#D8C7B5] rounded-xl text-[#2B180D] focus:outline-none focus:border-[#8A5832]"
                >
                  {ALL_LEVELS.map(lvl => (
                    <option key={lvl} value={lvl}>
                      {formatFullLevelLabel(lvl)}
                    </option>
                  ))}
                </select>
              </div>

              <div className="pt-4 flex items-center justify-end gap-2 border-t border-[#E6DACD] mt-4">
                <button
                  type="button"
                  onClick={() => setIsAddModalOpen(false)}
                  className="px-4 py-2 rounded-xl bg-[#EDE3D6] hover:bg-[#E0D4C5] text-[#3E2718] font-bold cursor-pointer"
                >
                  إلغاء
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 rounded-xl bg-[#3E2718] hover:bg-[#2B180D] text-[#FAF7F2] font-bold cursor-pointer shadow-sm"
                >
                  حفظ وقيد المتدرب
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ================= ASSIGN COURSES BY LEVEL MODAL ================= */}
      {assigningTrainee && (() => {
        const traineeDept = assigningTrainee.departmentId || departmentId;
        const traineeDeptCourses = courses.filter(c => c.departmentId === traineeDept);
        const progress = getTraineeLevelProgress(assigningTrainee, courses, submissions);
        const targetLevelCourses = traineeDeptCourses.filter(c => c.level === assignTargetLevel);
        const availableLevelTabs = ALL_LEVELS.filter(
          lvl => lvl !== COMPLEMENTARY_LEVEL || traineeDeptCourses.some(c => c.level === COMPLEMENTARY_LEVEL)
        );

        return (
          <div className="fixed inset-0 z-50 bg-[#2B180D]/75 backdrop-blur-sm flex items-center justify-center p-4">
            <div
              className="bg-[#FAF7F2] border border-[#DDD0C0] rounded-3xl max-w-2xl w-full p-6 shadow-2xl text-xs space-y-4 max-h-[90vh] overflow-y-auto"
              dir="rtl"
            >
              <div className="flex items-center justify-between pb-3 border-b border-[#E6DACD]">
                <div className="flex items-center gap-3">
                  <img
                    src={
                      assigningTrainee.avatar ||
                      getDefaultSaudiAvatar(assigningTrainee.traineeNumber ?? assigningTrainee.id)
                    }
                    alt={assigningTrainee.name}
                    className="w-10 h-10 rounded-full object-cover border border-[#D8C7B5]"
                  />
                  <div>
                    <h4 className="font-bold text-sm text-[#2B180D]">
                      إسناد المقررات حسب المستويات: {assigningTrainee.name}
                    </h4>
                    <p className="text-[11px] text-[#7A6354]">
                      المستوى المقيد حالياً: <strong>{formatLevelLabel(assigningTrainee.levelNumber)}</strong> ·{' '}
                      إنجاز المستوى الحالي: <strong>{progress.completedCount} من {progress.totalCount}</strong> مقررات
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setAssigningTrainee(null)}
                  className="text-[#8A7363] hover:text-[#2B180D] cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              {assignSuccessMsg && (
                <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 flex items-center gap-2 font-bold">
                  <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                  <span>{assignSuccessMsg}</span>
                </div>
              )}

              <form onSubmit={handleSaveCourseAssignments} className="space-y-4">
                {/* Level Tabs */}
                <div className="space-y-1.5">
                  <label className="block font-bold text-[#4B3425]">
                    اختر المستوى لعرض وإسناد مقرراته للمتدرب:
                  </label>
                  <div className="grid grid-cols-4 sm:grid-cols-9 gap-1.5">
                    {availableLevelTabs.map(lvl => {
                      const active = assignTargetLevel === lvl;
                      const lvlCount = traineeDeptCourses.filter(c => c.level === lvl).length;
                      const selectedInLvl = traineeDeptCourses.filter(
                        c => c.level === lvl && assignSelectedCodes.includes(c.code)
                      ).length;

                      return (
                        <button
                          key={lvl}
                          type="button"
                          onClick={() => setAssignTargetLevel(lvl)}
                          className={`p-2 rounded-xl border text-center cursor-pointer transition-all ${
                            active
                              ? 'bg-[#3E2718] text-[#FAF7F2] border-[#8A5832]'
                              : 'bg-white border-[#DDD0C0] text-[#4B3425] hover:border-[#8A5832]'
                          }`}
                        >
                          <div className="font-black text-xs">
                            {lvl === COMPLEMENTARY_LEVEL ? 'التكميلي' : `م ${lvl}`}
                          </div>
                          <div className={`text-[10px] ${active ? 'text-[#E2B77D]' : 'text-[#8A7363]'}`}>
                            {selectedInLvl}/{lvlCount}
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Quick Assign Whole Level & Optional Level Promotion */}
                <div className="p-3 rounded-2xl bg-white border border-[#DDD0C0] flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <span className="font-bold text-[#2B180D] block">
                      مقررات {formatFullLevelLabel(assignTargetLevel)} ({targetLevelCourses.length})
                    </span>
                    <span className="text-[10px] text-[#7A6354]">
                      سيتم فتح المقررات المحددة فوراً في بوابة المتدرب مع بقاء باقي المستويات مغلقة.
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleSelectAllLevelCourses(assignTargetLevel)}
                    className="px-3 py-1.5 rounded-xl bg-[#EBF3EC] hover:bg-[#DCEBDD] text-[#2C4A32] border border-[#C5DEC9] font-bold text-[11px] flex items-center gap-1 cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>تحديد كافة مقررات {formatLevelLabel(assignTargetLevel)}</span>
                  </button>
                </div>

                {/* Courses checkboxes */}
                <div className="space-y-2 max-h-56 overflow-y-auto pr-1">
                  {targetLevelCourses.length === 0 ? (
                    <div className="p-6 text-center text-[#8A7363] bg-white rounded-xl border border-[#E6DACD]">
                      لا توجد مقررات في هذا المستوى لهذا التخصص.
                    </div>
                  ) : (
                    targetLevelCourses.map(course => {
                      const isChecked = assignSelectedCodes.includes(course.code);
                      return (
                        <label
                          key={course.code}
                          className={`p-3 rounded-xl border flex items-center justify-between gap-3 cursor-pointer transition-all ${
                            isChecked
                              ? 'bg-[#EBF3EC]/65 border-[#588157]'
                              : 'bg-white border-[#DDD0C0] hover:border-[#8A5832]'
                          }`}
                        >
                          <div className="flex items-center gap-2.5">
                            <input
                              type="checkbox"
                              checked={isChecked}
                              onChange={() => handleToggleAssignCode(course.code)}
                              className="accent-[#3A5A40] w-4 h-4 cursor-pointer"
                            />
                            <div>
                              <div className="font-bold text-[#2B180D]">{course.nameAr}</div>
                              <div className="text-[10px] text-[#7A6354] font-mono">
                                {course.code} · {course.creditHours} س.م
                              </div>
                            </div>
                          </div>
                          <span
                            className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                              isChecked
                                ? 'bg-[#3A5A40] text-white'
                                : 'bg-[#EDE3D6] text-[#6B5344]'
                            }`}
                          >
                            {isChecked ? 'مفتوح للمتدرب' : 'مغلق'}
                          </span>
                        </label>
                      );
                    })
                  )}
                </div>

                {assignTargetLevel !== assigningTrainee.levelNumber && (
                  <label className="p-3 rounded-xl bg-[#FAF0E4] border border-[#E0CEBA] flex items-center gap-2.5 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={assignPromoteLevel}
                      onChange={e => setAssignPromoteLevel(e.target.checked)}
                      className="accent-[#8A5832] w-4 h-4 cursor-pointer"
                    />
                    <span className="text-[11px] font-bold text-[#3E2718]">
                      ترقية وتحديث المستوى الرئيسي للمتدرب إلى {formatLevelLabel(assignTargetLevel)} عند الحفظ
                    </span>
                  </label>
                )}

                <div className="pt-3 flex items-center justify-end gap-2 border-t border-[#E6DACD]">
                  <button
                    type="button"
                    onClick={() => setAssigningTrainee(null)}
                    className="px-4 py-2 rounded-xl bg-[#EDE3D6] hover:bg-[#E0D4C5] text-[#3E2718] font-bold cursor-pointer"
                  >
                    إلغاء
                  </button>
                  <button
                    type="submit"
                    className="px-5 py-2 rounded-xl bg-[#3E2718] hover:bg-[#2B180D] text-[#FAF7F2] font-bold cursor-pointer shadow-sm flex items-center gap-1.5"
                  >
                    <Save className="w-4 h-4 text-[#E2B77D]" />
                    <span>حفظ وإسناد المقررات ({assignSelectedCodes.length})</span>
                  </button>
                </div>
              </form>
            </div>
          </div>
        );
      })()}
    </div>
  );
};
