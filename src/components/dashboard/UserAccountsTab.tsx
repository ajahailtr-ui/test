import React, { useMemo, useState } from 'react';
import * as XLSX from 'xlsx';
import {
  Check,
  Copy,
  Download,
  Eye,
  EyeOff,
  Filter,
  KeyRound,
  Lock,
  LogIn,
  Printer,
  Search,
  ShieldAlert,
  ShieldCheck,
  Unlock,
  UserCheck,
  Users
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { ACADEMIC_TERM } from '../../data/initialData';
import { DepartmentId, UserRole } from '../../types';
import { formatLevelLabel } from '../../utils/levels';

const USER_ACCOUNTS_ACCESS_KEY = 'Mmb123';

export const UserAccountsTab: React.FC = () => {
  const { users, departments, currentUser, impersonatorAdmin, impersonateUser } = useApp();
  const isAdminSession = currentUser.role === 'admin' || Boolean(impersonatorAdmin);

  const [isUnlocked, setIsUnlocked] = useState(false);
  const [accessPassword, setAccessPassword] = useState('');
  const [showAccessPassword, setShowAccessPassword] = useState(false);
  const [accessError, setAccessError] = useState('');

  // Directory filters
  const [searchQuery, setSearchQuery] = useState('');
  const [roleFilter, setRoleFilter] = useState<UserRole | 'all'>('all');
  const [deptFilter, setDeptFilter] = useState<DepartmentId | 'all'>('all');
  const [showAllPasswords, setShowAllPasswords] = useState(true);
  const [copiedUserId, setCopiedUserId] = useState<string | null>(null);

  const handleUnlock = (e: React.FormEvent) => {
    e.preventDefault();
    if (accessPassword.trim() === USER_ACCOUNTS_ACCESS_KEY) {
      setIsUnlocked(true);
      setAccessError('');
      setAccessPassword('');
    } else {
      setAccessError('كلمة المرور غير صحيحة. هذا القسم مخصص للإدارة المصرح لها فقط.');
    }
  };

  const handleLock = () => {
    setIsUnlocked(false);
    setAccessPassword('');
    setAccessError('');
  };

  const handleCopyPassword = (userId: string, pass: string) => {
    if (navigator.clipboard) {
      navigator.clipboard.writeText(pass).catch(() => {});
    }
    setCopiedUserId(userId);
    setTimeout(() => {
      setCopiedUserId(prev => (prev === userId ? null : prev));
    }, 1500);
  };

  const filteredUsers = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return users.filter(u => {
      const matchesRole = roleFilter === 'all' || u.role === roleFilter;
      const matchesDept =
        deptFilter === 'all' ||
        u.departmentId === deptFilter ||
        Boolean(u.canAccessAllDepartments);
      const matchesQuery =
        !q ||
        u.name.toLowerCase().includes(q) ||
        u.email.toLowerCase().includes(q) ||
        (u.nationalId || '').toLowerCase().includes(q) ||
        (u.phone || '').toLowerCase().includes(q) ||
        (u.extraNumber || '').toLowerCase().includes(q) ||
        String(u.traineeNumber || '').includes(q);
      return matchesRole && matchesDept && matchesQuery;
    });
  }, [users, roleFilter, deptFilter, searchQuery]);

  const adminCount = users.filter(u => u.role === 'admin').length;
  const trainerCount = users.filter(u => u.role === 'trainer').length;
  const traineeCount = users.filter(u => u.role === 'trainee').length;

  const getRoleBadge = (role: UserRole, canAll?: boolean) => {
    if (role === 'admin') {
      return {
        label: 'إدارة عامة',
        cls: 'bg-[#FAF0E4] text-[#8A5832] border-[#E0CEBA]'
      };
    }
    if (role === 'trainer') {
      return {
        label: canAll ? 'مدرب (جميع الدبلومات)' : 'مدرب تخصص',
        cls: 'bg-[#EBF3EC] text-[#3A5A40] border-[#C5DEC9]'
      };
    }
    return {
      label: 'متدرب',
      cls: 'bg-[#F3EEE7] text-[#4B3425] border-[#DDD0C0]'
    };
  };

  const getDepartmentLabel = (deptId?: DepartmentId, canAll?: boolean) => {
    if (canAll) return 'جميع الدبلومات الخمسة';
    if (!deptId) return 'الإدارة العامة';
    return departments.find(d => d.id === deptId)?.name || deptId;
  };

  const handleExportExcel = () => {
    const rows = filteredUsers.map(u => ({
      'الرقم التدريبي': u.traineeNumber || '-',
      'الاسم الكامل': u.name,
      'الدور': u.role === 'admin' ? 'إدارة' : u.role === 'trainer' ? (u.canAccessAllDepartments ? 'مدرب - جميع الدبلومات' : 'مدرب') : 'متدرب',
      'القسم / التخصص': getDepartmentLabel(u.departmentId, u.canAccessAllDepartments),
      'المستوى': u.levelNumber ? formatLevelLabel(u.levelNumber) : '-',
      'رقم الهوية': u.nationalId || '-',
      'الرقم الإضافي': u.extraNumber || '-',
      'الجنسية': u.nationality || '-',
      'الجوال': u.phone || '-',
      'اسم المستخدم / البريد': u.email,
      'كلمة المرور': u.password || ''
    }));
    const ws = XLSX.utils.json_to_sheet(rows);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, 'حسابات المستخدمين');
    XLSX.writeFile(wb, `user_accounts_1448_1449.xlsx`);
  };

  if (!isUnlocked) {
    return (
      <section className="max-w-lg mx-auto my-8" dir="rtl">
        <div className="bg-[#FAF7F2] border border-[#DDD0C0] rounded-3xl p-7 sm:p-8 shadow-lg space-y-6">
          <div className="flex flex-col items-center text-center space-y-3">
            <div className="w-16 h-16 rounded-2xl bg-[#3E2718] text-[#E2B77D] flex items-center justify-center shadow-md border border-[#5A3A24]">
              <Lock className="w-8 h-8" />
            </div>
            <div>
              <span className="inline-flex items-center gap-1.5 px-3 py-0.5 rounded-lg bg-[#EFE6DC] border border-[#D5C2AE] text-[#7A4E2B] text-[11px] font-bold mb-2">
                <ShieldCheck className="w-3.5 h-3.5" />
                <span>قسم داخلي محمي بكلمة مرور</span>
              </span>
              <h2 className="text-xl font-black text-[#2B180D]">دليل حسابات المستخدمين وكلمات المرور</h2>
              <p className="text-xs text-[#6B5344] mt-1 leading-relaxed">
                للاطلاع على بيانات الدخول وكلمات المرور الخاصة بالإدارة والمدربين والمتدربين ({ACADEMIC_TERM})، يرجى إدخال كلمة مرور التحقق الخاصة بهذا التبويب.
              </p>
            </div>
          </div>

          {accessError && (
            <div className="p-3 rounded-2xl bg-red-50 border border-red-200 text-red-800 text-xs font-bold flex items-center gap-2">
              <ShieldAlert className="w-4 h-4 text-red-600 shrink-0" />
              <span>{accessError}</span>
            </div>
          )}

          <form onSubmit={handleUnlock} className="space-y-4">
            <div>
              <label className="block text-xs font-bold text-[#4B3425] mb-1.5">
                كلمة مرور فتح حسابات المستخدمين
              </label>
              <div className="relative">
                <KeyRound className="w-4 h-4 text-[#8A7363] absolute right-3.5 top-3" />
                <input
                  type={showAccessPassword ? 'text' : 'password'}
                  required
                  value={accessPassword}
                  onChange={e => {
                    setAccessPassword(e.target.value);
                    if (accessError) setAccessError('');
                  }}
                  placeholder="أدخل كلمة المرور لفتح الدليل..."
                  dir="ltr"
                  className="w-full pr-10 pl-10 py-2.5 bg-white border border-[#D8C7B5] rounded-xl text-sm text-[#2B180D] focus:outline-none focus:border-[#8A5832]"
                />
                <button
                  type="button"
                  onClick={() => setShowAccessPassword(prev => !prev)}
                  className="absolute left-3 top-2.5 text-[#8A7363] hover:text-[#2B180D] cursor-pointer"
                  aria-label="إظهار أو إخفاء كلمة المرور"
                >
                  {showAccessPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            <button
              type="submit"
              className="w-full py-3 rounded-xl bg-[#3E2718] hover:bg-[#2B1B10] text-[#FAF7F2] font-bold text-xs flex items-center justify-center gap-2 cursor-pointer shadow-md transition-colors"
            >
              <Unlock className="w-4 h-4 text-[#E2B77D]" />
              <span>تحقق وفتح جدول الحسابات</span>
            </button>
          </form>
        </div>
      </section>
    );
  }

  return (
    <section className="space-y-6 text-[#2C1D11]" dir="rtl">
      {/* Header & Controls */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 bg-[#FAF7F2] border border-[#DDD0C0] rounded-3xl p-5 shadow-xs">
        <div>
          <div className="inline-flex items-center gap-1.5 px-3 py-0.5 rounded-lg bg-[#EBF3EC] border border-[#C5DEC9] text-[#3A5A40] text-[11px] font-bold mb-1.5">
            <Unlock className="w-3.5 h-3.5" />
            <span>تم التحقق من صلاحية الدخول • {ACADEMIC_TERM}</span>
          </div>
          <h2 className="text-xl font-black text-[#2B180D]">
            سجل حسابات المستخدمين وكلمات المرور المعتمدة
          </h2>
          <p className="text-xs text-[#6B5344] mt-0.5">
            يحتوي هذا السجل على جميع حسابات الإدارة ({adminCount}) والمدربين ({trainerCount}) والمتدربين السعوديين ({traineeCount}) بكلمات مرور مستقلة لكل مستخدم.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => setShowAllPasswords(prev => !prev)}
            className="px-3.5 py-2 rounded-xl bg-white hover:bg-[#F3EEE7] border border-[#D8C7B5] text-[#3E2718] font-bold text-xs flex items-center gap-1.5 cursor-pointer transition-colors"
          >
            {showAllPasswords ? <EyeOff className="w-4 h-4 text-[#8A5832]" /> : <Eye className="w-4 h-4 text-[#8A5832]" />}
            <span>{showAllPasswords ? 'إخفاء كلمات المرور' : 'إظهار كلمات المرور'}</span>
          </button>

          <button
            type="button"
            onClick={handleExportExcel}
            className="px-3.5 py-2 rounded-xl bg-[#3A5A40] hover:bg-[#2C4A32] text-white font-bold text-xs flex items-center gap-1.5 cursor-pointer shadow-xs transition-colors"
          >
            <Download className="w-4 h-4" />
            <span>تصدير Excel</span>
          </button>

          <button
            type="button"
            onClick={() => window.print()}
            className="px-3.5 py-2 rounded-xl bg-white hover:bg-[#F3EEE7] border border-[#D8C7B5] text-[#3E2718] font-bold text-xs flex items-center gap-1.5 cursor-pointer transition-colors"
          >
            <Printer className="w-4 h-4 text-[#8A5832]" />
            <span>طباعة</span>
          </button>

          <button
            type="button"
            onClick={handleLock}
            className="px-3.5 py-2 rounded-xl bg-[#3E2718] hover:bg-[#2B1B10] text-[#FAF7F2] font-bold text-xs flex items-center gap-1.5 cursor-pointer shadow-xs transition-colors"
          >
            <Lock className="w-4 h-4 text-[#E2B77D]" />
            <span>قفل الدليل</span>
          </button>
        </div>
      </div>

      {/* Summary KPIs */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="p-4 rounded-2xl bg-[#FAF7F2] border border-[#E0D5C7] shadow-xs">
          <div className="flex items-center justify-between text-[#7A6354] text-xs mb-1">
            <span>إجمالي الحسابات النشطة</span>
            <Users className="w-4 h-4 text-[#8A5832]" />
          </div>
          <div className="text-2xl font-black text-[#2B180D] tabular-nums">{users.length}</div>
        </div>

        <div className="p-4 rounded-2xl bg-[#FAF7F2] border border-[#E0D5C7] shadow-xs">
          <div className="flex items-center justify-between text-[#7A6354] text-xs mb-1">
            <span>حسابات الإدارة</span>
            <ShieldCheck className="w-4 h-4 text-[#8A5832]" />
          </div>
          <div className="text-2xl font-black text-[#8A5832] tabular-nums">{adminCount}</div>
        </div>

        <div className="p-4 rounded-2xl bg-[#FAF7F2] border border-[#E0D5C7] shadow-xs">
          <div className="flex items-center justify-between text-[#7A6354] text-xs mb-1">
            <span>حسابات المدربين</span>
            <UserCheck className="w-4 h-4 text-[#3A5A40]" />
          </div>
          <div className="text-2xl font-black text-[#3A5A40] tabular-nums">{trainerCount}</div>
        </div>

        <div className="p-4 rounded-2xl bg-[#FAF7F2] border border-[#E0D5C7] shadow-xs">
          <div className="flex items-center justify-between text-[#7A6354] text-xs mb-1">
            <span>حسابات المتدربين</span>
            <Users className="w-4 h-4 text-[#6A4A3A]" />
          </div>
          <div className="text-2xl font-black text-[#2B180D] tabular-nums">{traineeCount}</div>
        </div>
      </div>

      {/* Search & Filters */}
      <div className="flex flex-col md:flex-row items-center gap-3 bg-[#FAF7F2] p-3.5 rounded-2xl border border-[#DDD0C0]">
        <div className="relative flex-1 w-full">
          <Search className="w-4 h-4 text-[#8A7363] absolute right-3 top-2.5" />
          <input
            type="text"
            placeholder="بحث بالاسم، الرقم التدريبي، الهوية الوطنية، الجوال، أو البريد..."
            value={searchQuery}
            onChange={e => setSearchQuery(e.target.value)}
            className="w-full pl-3 pr-9 py-2 bg-white border border-[#D8C7B5] rounded-xl text-xs text-[#2B180D] placeholder-[#9C8A7C] focus:outline-none focus:border-[#8A5832]"
          />
        </div>

        <div className="flex flex-wrap items-center gap-2 w-full md:w-auto">
          <Filter className="w-4 h-4 text-[#8A7363] shrink-0" />
          <select
            value={roleFilter}
            onChange={e => setRoleFilter(e.target.value as UserRole | 'all')}
            className="py-2 px-3 bg-white border border-[#D8C7B5] rounded-xl text-xs text-[#2B180D] focus:outline-none focus:border-[#8A5832]"
          >
            <option value="all">جميع الأدوار ({users.length})</option>
            <option value="admin">الإدارة ({adminCount})</option>
            <option value="trainer">المدربون ({trainerCount})</option>
            <option value="trainee">المتدربون ({traineeCount})</option>
          </select>

          <select
            value={deptFilter}
            onChange={e => setDeptFilter(e.target.value as DepartmentId | 'all')}
            className="py-2 px-3 bg-white border border-[#D8C7B5] rounded-xl text-xs text-[#2B180D] focus:outline-none focus:border-[#8A5832]"
          >
            <option value="all">جميع الأقسام والدبلومات</option>
            {departments.map(d => (
              <option key={d.id} value={d.id}>
                {d.name}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Accounts Table */}
      <div className="bg-white border border-[#DDD0C0] rounded-3xl overflow-hidden shadow-sm">
        <div className="overflow-x-auto">
          <table className="w-full text-right border-collapse">
            <thead>
              <tr className="border-b border-[#E6DACD] bg-[#FAF7F2] text-[11px] font-bold text-[#6D5545]">
                <th className="py-3 px-3 text-center">الرقم</th>
                <th className="py-3 px-4">الاسم الكامل</th>
                <th className="py-3 px-3">الدور</th>
                <th className="py-3 px-3">القسم / التخصص</th>
                <th className="py-3 px-3 text-center">المستوى</th>
                <th className="py-3 px-3">الهوية والرقم الإضافي</th>
                <th className="py-3 px-3">الجوال</th>
                <th className="py-3 px-4">اسم الدخول / البريد</th>
                <th className="py-3 px-4">كلمة المرور</th>
                {isAdminSession && <th className="py-3 px-3 text-center">دخول سريع</th>}
              </tr>
            </thead>
            <tbody className="divide-y divide-[#EFE6DC] text-xs">
              {filteredUsers.length === 0 ? (
                <tr>
                  <td colSpan={isAdminSession ? 10 : 9} className="py-12 text-center text-[#8A7363]">
                    لا توجد حسابات مطابقة لمعايير البحث الحالية.
                  </td>
                </tr>
              ) : (
                filteredUsers.map(u => {
                  const badge = getRoleBadge(u.role, u.canAccessAllDepartments);
                  const isCopied = copiedUserId === u.id;
                  const pass = u.password || '—';
                  return (
                    <tr key={u.id} className="hover:bg-[#FAF7F2]/70 transition-colors">
                      <td className="py-3 px-3 text-center font-mono font-bold text-[#8A5832] tabular-nums">
                        {u.traineeNumber ? `#${u.traineeNumber}` : '—'}
                      </td>
                      <td className="py-3 px-4">
                        <div className="font-bold text-[#2B180D]">{u.name}</div>
                        {u.specialization && (
                          <div className="text-[10px] text-[#7A6354]">{u.specialization}</div>
                        )}
                      </td>
                      <td className="py-3 px-3">
                        <span className={`inline-block text-[10px] font-bold px-2.5 py-0.5 rounded-lg border ${badge.cls}`}>
                          {badge.label}
                        </span>
                      </td>
                      <td className="py-3 px-3 text-[#4B3425] font-semibold">
                        {getDepartmentLabel(u.departmentId, u.canAccessAllDepartments)}
                      </td>
                      <td className="py-3 px-3 text-center text-[#5C4535] font-semibold">
                        {u.levelNumber ? formatLevelLabel(u.levelNumber) : '—'}
                      </td>
                      <td className="py-3 px-3 font-mono text-[11px] text-[#3E2718]">
                        <div>{u.nationalId || '—'}</div>
                        {u.extraNumber && (
                          <div className="text-[10px] text-[#8A7363]">إضافي: {u.extraNumber}</div>
                        )}
                      </td>
                      <td className="py-3 px-3 font-mono text-[11px] text-[#3E2718]" dir="ltr">
                        {u.phone || '—'}
                      </td>
                      <td className="py-3 px-4 font-mono text-[11px] text-[#2B180D]" dir="ltr">
                        {u.email}
                      </td>
                      <td className="py-3 px-4">
                        <div className="flex items-center gap-1.5 justify-end" dir="ltr">
                          <code className="px-2 py-1 rounded-lg bg-[#FAF7F2] border border-[#E0D5C7] font-mono text-[11px] font-bold text-[#8A5832]">
                            {showAllPasswords ? pass : '••••••••'}
                          </code>
                          <button
                            type="button"
                            onClick={() => handleCopyPassword(u.id, pass)}
                            className="p-1.5 rounded-lg bg-[#EDE3D6] hover:bg-[#E0D1BF] text-[#4A3222] cursor-pointer transition-colors"
                            title="نسخ كلمة المرور"
                          >
                            {isCopied ? <Check className="w-3.5 h-3.5 text-[#3A5A40]" /> : <Copy className="w-3.5 h-3.5" />}
                          </button>
                        </div>
                      </td>
                      {isAdminSession && (
                        <td className="py-3 px-3 text-center">
                          {u.role === 'admin' ? (
                            <span className="text-[10px] text-[#8A7363] font-semibold">حساب إداري</span>
                          ) : currentUser.id === u.id ? (
                            <span className="text-[10px] font-bold text-[#3A5A40]">نشط الآن</span>
                          ) : (
                            <button
                              type="button"
                              onClick={() => impersonateUser(u)}
                              className="px-2.5 py-1.5 rounded-xl bg-[#3E2718] hover:bg-[#2B1B10] text-[#FAF7F2] text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer whitespace-nowrap shadow-xs transition-colors"
                            >
                              <LogIn className="w-3 h-3 text-[#E2B77D]" />
                              <span>دخول للحساب</span>
                            </button>
                          )}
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
    </section>
  );
};
