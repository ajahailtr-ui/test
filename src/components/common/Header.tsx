import React, { useMemo, useState } from 'react';
import {
  ArrowLeftRight,
  Bell,
  Camera,
  CheckCheck,
  CheckCircle2,
  ChevronDown,
  Edit2,
  Eye,
  EyeOff,
  GraduationCap,
  Home,
  IdCard,
  Lock,
  LogIn,
  LogOut,
  Mail,
  Phone,
  Save,
  Search,
  ShieldAlert,
  ShieldCheck,
  Undo2,
  User as UserIcon,
  UserCheck,
  X
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { DepartmentId, User as UserType } from '../../types';
import {
  buildMailtoHref,
  isUserTargetedByNotification
} from '../../utils/meetingNotifications';
import {
  canAccessAllDepartments,
  canSwitchDepartments,
  getTrainerAllowedDepartments,
  isMohammedMorsyTrainer
} from '../../utils/permissions';
import { getDefaultSaudiAvatar, SAUDI_CARTOON_AVATARS } from '../../utils/saudiAvatars';
import { Logo } from './Logo';

export const Header: React.FC = () => {
  const {
    currentUser,
    impersonatorAdmin,
    impersonateUser,
    returnToAdminAccount,
    switchToAdminAccount,
    users,
    updateTrainee,
    setCurrentScreen,
    activeDepartmentId,
    setActiveDepartmentId,
    departments,
    meetingNotifications,
    markMeetingNotificationRead,
    markAllMeetingNotificationsRead
  } = useApp();

  const [roleDropdownOpen, setRoleDropdownOpen] = useState(false);
  const [notifDropdownOpen, setNotifDropdownOpen] = useState(false);
  const [switchSearchQuery, setSwitchSearchQuery] = useState('');
  const [switchRoleFilter, setSwitchRoleFilter] = useState<'all' | 'admin' | 'trainer' | 'trainee'>('all');
  const [targetSwitchUser, setTargetSwitchUser] = useState<UserType | null>(null);
  const [switchPassword, setSwitchPassword] = useState('');
  const [switchError, setSwitchError] = useState('');

  // Trainer Profile Card & Edit Modal States
  const [isTrainerProfileOpen, setIsTrainerProfileOpen] = useState(false);
  const [trainerName, setTrainerName] = useState('');
  const [trainerEmail, setTrainerEmail] = useState('');
  const [trainerPassword, setTrainerPassword] = useState('');
  const [showTrainerPassword, setShowTrainerPassword] = useState(false);
  const [trainerPhone, setTrainerPhone] = useState('');
  const [trainerNationalId, setTrainerNationalId] = useState('');
  const [trainerNationality, setTrainerNationality] = useState('');
  const [trainerSpecialization, setTrainerSpecialization] = useState('');
  const [trainerTerm, setTrainerTerm] = useState('');
  const [trainerAvatar, setTrainerAvatar] = useState('');
  const [trainerSaveMsg, setTrainerSaveMsg] = useState('');
  const [trainerSaveErr, setTrainerSaveErr] = useState('');

  const isStaff = currentUser.role === 'admin' || currentUser.role === 'trainer';

  const openTrainerProfileModal = () => {
    if (currentUser.role !== 'trainer') return;
    setRoleDropdownOpen(false);
    setNotifDropdownOpen(false);
    setTrainerName(currentUser.name || '');
    setTrainerEmail(currentUser.email || '');
    setTrainerPassword(currentUser.password || '');
    setShowTrainerPassword(false);
    setTrainerPhone(currentUser.phone || '');
    setTrainerNationalId(currentUser.nationalId || '');
    setTrainerNationality(currentUser.nationality || 'سعودي');
    setTrainerSpecialization(currentUser.specialization || '');
    setTrainerTerm(currentUser.term || 'الجزء الثاني من الفصل الأول 1448/1449هـ');
    setTrainerAvatar(
      currentUser.avatar || getDefaultSaudiAvatar(currentUser.traineeNumber ?? currentUser.id)
    );
    setTrainerSaveMsg('');
    setTrainerSaveErr('');
    setIsTrainerProfileOpen(true);
  };

  const handleTrainerAvatarUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = event => {
      const result = event.target?.result as string | undefined;
      if (!result) return;
      const img = new Image();
      img.onload = () => {
        const maxSize = 240;
        const scale = Math.min(1, maxSize / Math.max(img.width, img.height));
        const width = Math.max(1, Math.round(img.width * scale));
        const height = Math.max(1, Math.round(img.height * scale));
        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        if (ctx) {
          ctx.drawImage(img, 0, 0, width, height);
          setTrainerAvatar(canvas.toDataURL('image/jpeg', 0.85));
        } else {
          setTrainerAvatar(result);
        }
      };
      img.onerror = () => setTrainerAvatar(result);
      img.src = result;
    };
    reader.readAsDataURL(file);
  };

  const handleSaveTrainerProfile = (e: React.FormEvent) => {
    e.preventDefault();
    setTrainerSaveErr('');
    const trimmedName = trainerName.trim();
    const trimmedEmail = trainerEmail.trim();
    const trimmedPassword = trainerPassword.trim();

    if (!trimmedName || !trimmedEmail) {
      setTrainerSaveErr('يرجى إدخال الاسم الكامل واسم المستخدم / البريد الإلكتروني.');
      return;
    }

    updateTrainee(currentUser.id, {
      name: trimmedName,
      email: trimmedEmail,
      password: trimmedPassword || currentUser.password,
      phone: trainerPhone.trim(),
      nationalId: trainerNationalId.trim(),
      nationality: trainerNationality.trim() || 'سعودي',
      specialization: trainerSpecialization.trim(),
      term: trainerTerm.trim(),
      avatar: trainerAvatar.trim() || getDefaultSaudiAvatar(currentUser.id)
    });

    setTrainerSaveMsg('تم حفظ وتحديث جميع بيانات المدرب بنجاح!');
    setTimeout(() => {
      setTrainerSaveMsg('');
      setIsTrainerProfileOpen(false);
    }, 1000);
  };

  const myMeetingNotifications = useMemo(
    () =>
      isStaff
        ? meetingNotifications.filter(n => isUserTargetedByNotification(n, currentUser))
        : [],
    [isStaff, meetingNotifications, currentUser]
  );

  const unreadCount = useMemo(
    () => myMeetingNotifications.filter(n => !n.readByUserIds.includes(currentUser.id)).length,
    [myMeetingNotifications, currentUser.id]
  );

  const getRoleBadge = (user: UserType) => {
    switch (user.role) {
      case 'admin':
        return { text: 'الإدارة العامة', color: 'text-[#8A5832] bg-[#EFE4D6] border-[#D3C1AD]' };
      case 'trainer':
        return {
          text: isMohammedMorsyTrainer(user)
            ? 'برمجيات + مواد عامة'
            : user.canAccessAllDepartments
            ? 'مدرب كافة الأقسام'
            : canSwitchDepartments(user)
            ? 'مدرب متعدد الأقسام'
            : 'مدرب تخصصي',
          color: 'text-[#3A5A40] bg-[#EBF3EC] border-[#C5DEC9]'
        };
      case 'trainee':
        return { text: 'متدرب هندسي', color: 'text-[#3E5C76] bg-[#E5EDF0] border-[#C5D5DC]' };
    }
  };

  const badge = getRoleBadge(currentUser);
  const currentDept = departments.find(d => d.id === currentUser.departmentId);
  const allowAllDepts = canAccessAllDepartments(currentUser);
  const trainerAllowedDepts = getTrainerAllowedDepartments(currentUser);

  const isAdminSession = currentUser.role === 'admin' || Boolean(impersonatorAdmin);
  const isImpersonating = Boolean(impersonatorAdmin && impersonatorAdmin.id !== currentUser.id);

  // Grouped & searchable users for Admin quick switcher
  const normalizedSwitchQuery = switchSearchQuery.trim().toLowerCase();
  const filterSwitcherUser = (u: UserType) => {
    if (!normalizedSwitchQuery) return true;
    const deptName = departments.find(d => d.id === u.departmentId)?.name || '';
    return (
      u.name.toLowerCase().includes(normalizedSwitchQuery) ||
      u.email.toLowerCase().includes(normalizedSwitchQuery) ||
      String(u.traineeNumber || '').includes(normalizedSwitchQuery) ||
      (u.nationalId || '').toLowerCase().includes(normalizedSwitchQuery) ||
      deptName.toLowerCase().includes(normalizedSwitchQuery)
    );
  };

  const adminUsers = users.filter(u => u.role === 'admin' && filterSwitcherUser(u));
  const trainerUsers = users.filter(u => u.role === 'trainer' && filterSwitcherUser(u));
  const traineeUsers = users.filter(u => u.role === 'trainee' && filterSwitcherUser(u));

  const handleSelectUserToSwitch = (user: UserType) => {
    setRoleDropdownOpen(false);
    if (user.id === currentUser.id) return;

    // Returning to the original signed-in admin account is instant
    if (impersonatorAdmin && user.id === impersonatorAdmin.id) {
      returnToAdminAccount();
      return;
    }

    // Authenticated Admin can seamlessly enter ANY trainer or trainee account without password
    if (isAdminSession && user.role !== 'admin') {
      impersonateUser(user);
      return;
    }

    // Switching to another admin account requires its password
    setTargetSwitchUser(user);
    setSwitchPassword('');
    setSwitchError('');
  };

  const handleConfirmSwitch = (e: React.FormEvent) => {
    e.preventDefault();
    setSwitchError('');
    if (!targetSwitchUser) return;

    const trimmed = switchPassword.trim();
    const isValid = Boolean(trimmed) && targetSwitchUser.password === trimmed;

    if (!isValid) {
      setSwitchError('كلمة المرور غير صحيحة! لا يمكن فتح هذا الحساب إلا بعد إدخال كلمة المرور الخاصة به.');
      return;
    }

    if (targetSwitchUser.role === 'admin') {
      switchToAdminAccount(targetSwitchUser);
    }

    setTargetSwitchUser(null);
    setSwitchPassword('');
  };

  return (
    <>
      <header className="sticky top-0 z-40 bg-[#FAF7F2]/95 border-b border-[#E0D5C7] backdrop-blur-md px-4 lg:px-8 py-3.5 transition-all text-[#2C1D11]">
        <div className="max-w-7xl mx-auto flex items-center justify-between gap-4">
          {/* Zone 1: Brand title & Emblem */}
          <div className="flex items-center gap-3 shrink-0">
            <Logo
              size="sm"
              showText={false}
              onClick={() => setActiveDepartmentId(null)}
            />
            <div className="cursor-pointer" onClick={() => setActiveDepartmentId(null)}>
              <div className="text-sm font-bold text-[#2B180D] tracking-wide flex items-center gap-1.5">
                <span>بيئة الاختبارات الرقمية الذكية</span>
              </div>
              {/* Navy Blue title as requested */}
              <div className="text-[10px] text-[#0F2A4A] font-black">
                معهد أجا العالي للتدريب
              </div>
            </div>
          </div>

          {/* Zone 2: Navigation Links */}
          <nav className="hidden md:flex items-center gap-6 text-xs font-bold text-[#6D5545]">
            <button
              onClick={() => setActiveDepartmentId(null)}
              className={`flex items-center gap-1.5 transition-colors cursor-pointer ${
                activeDepartmentId === null ? 'text-[#8A5832] font-black' : 'hover:text-[#2B180D]'
              }`}
            >
              <Home className="w-3.5 h-3.5" />
              <span>الصفحة الرئيسية</span>
            </button>

            {/* Department links */}
            {departments.map(dept => {
              const isDeptAllowed =
                allowAllDepts ||
                (currentUser.role === 'trainer' && trainerAllowedDepts.includes(dept.id)) ||
                currentUser.departmentId === dept.id;
              if (!isDeptAllowed) {
                return null;
              }

              const isActive = activeDepartmentId === dept.id;
              return (
                <button
                  key={dept.id}
                  onClick={() => setActiveDepartmentId(dept.id)}
                  className={`transition-colors whitespace-nowrap cursor-pointer ${
                    isActive ? 'text-[#8A5832] font-black border-b-2 border-[#8A5832] pb-0.5' : 'hover:text-[#2B180D]'
                  }`}
                >
                  {dept.name}
                </button>
              );
            })}
          </nav>

          {/* Zone 3: Primary Actions */}
          <div className="flex items-center gap-2.5">
            {/* Staff Instant Meeting Notifications Bell */}
            {isStaff && (
              <div className="relative">
                <button
                  type="button"
                  onClick={() => {
                    setNotifDropdownOpen(prev => !prev);
                    setRoleDropdownOpen(false);
                  }}
                  className={`relative p-2 rounded-xl border transition-colors cursor-pointer ${
                    unreadCount > 0
                      ? 'bg-[#FAF0E4] border-[#8A5832] text-[#3E2718]'
                      : 'bg-white border-[#D8C7B5] hover:border-[#8A5832] text-[#6D5545]'
                  }`}
                  title="إشعارات وتنبيهات اجتماعات التقويم"
                >
                  <Bell className="w-4 h-4" />
                  {unreadCount > 0 && (
                    <span className="absolute -top-1.5 -left-1.5 min-w-[18px] h-[18px] px-1 rounded-full bg-[#A24838] text-white text-[10px] font-black flex items-center justify-center tabular-nums">
                      {unreadCount}
                    </span>
                  )}
                </button>

                {notifDropdownOpen && (
                  <div
                    className="absolute left-0 mt-2 w-80 bg-[#FAF7F2] border border-[#DDD0C0] rounded-2xl shadow-2xl py-2.5 z-50 text-xs"
                    dir="rtl"
                  >
                    <div className="px-3.5 py-2 border-b border-[#E6DACD] flex items-center justify-between gap-2">
                      <span className="font-black text-[#2B180D]">
                        إشعارات الاجتماعات ({unreadCount} غير مقروء)
                      </span>
                      {unreadCount > 0 && (
                        <button
                          type="button"
                          onClick={() => markAllMeetingNotificationsRead(currentUser.id)}
                          className="text-[11px] font-bold text-[#3A5A40] hover:underline inline-flex items-center gap-1 cursor-pointer"
                        >
                          <CheckCheck className="w-3.5 h-3.5" />
                          <span>قراءة الكل</span>
                        </button>
                      )}
                    </div>

                    <div className="max-h-72 overflow-y-auto divide-y divide-[#EFE6DC]">
                      {myMeetingNotifications.length === 0 ? (
                        <div className="px-4 py-6 text-center text-[#7A6354]">
                          لا توجد تنبيهات اجتماعات حالياً.
                        </div>
                      ) : (
                        myMeetingNotifications.slice(0, 8).map(notif => {
                          const isRead = notif.readByUserIds.includes(currentUser.id);
                          const mailHref = buildMailtoHref(
                            notif.recipientEmails,
                            notif.emailSubject,
                            notif.emailBody
                          );
                          return (
                            <div
                              key={notif.id}
                              className={`p-3 space-y-1.5 ${
                                isRead ? 'bg-transparent' : 'bg-[#FAF0E4]/70'
                              }`}
                            >
                              <div className="flex items-center justify-between gap-2 text-[10px] text-[#7A6354] tabular-nums">
                                <span className="font-black text-[#8A5832]">
                                  {notif.eventType === 'created'
                                    ? 'اجتماع جديد'
                                    : notif.eventType === 'rescheduled'
                                    ? 'تعديل موعد'
                                    : notif.eventType === 'reminder'
                                    ? 'تذكير فوري'
                                    : 'تحديث اجتماع'}
                                </span>
                                <span>{notif.meetingDate} · {notif.meetingTime}</span>
                              </div>
                              <div className="font-bold text-[#2B180D] leading-snug">
                                {notif.meetingTitle}
                              </div>
                              <p className="text-[11px] text-[#4B3425] line-clamp-2">
                                {notif.changeDetails || notif.summary}
                              </p>
                              <div className="flex items-center justify-between pt-1">
                                {notif.recipientEmails.length > 0 ? (
                                  <a
                                    href={mailHref}
                                    className="text-[11px] font-bold text-[#8A5832] hover:underline inline-flex items-center gap-1"
                                  >
                                    <Mail className="w-3 h-3" />
                                    <span>فتح بالبريد</span>
                                  </a>
                                ) : (
                                  <span />
                                )}
                                {!isRead && (
                                  <button
                                    type="button"
                                    onClick={() =>
                                      markMeetingNotificationRead(notif.id, currentUser.id)
                                    }
                                    className="text-[11px] font-bold text-[#3A5A40] hover:underline cursor-pointer"
                                  >
                                    تحديد كمقروء
                                  </button>
                                )}
                              </div>
                            </div>
                          );
                        })
                      )}
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* Profile Pill & Role Dropdown (Trainers/Trainees see ONLY their own profile, never other accounts) */}
            <div className="relative">
              <div className="flex items-center gap-1.5 px-2 py-1 rounded-xl bg-white border border-[#D8C7B5] hover:border-[#8A5832] text-xs text-[#2B180D] transition-all shadow-xs">
                {currentUser.role === 'trainer' ? (
                  <button
                    type="button"
                    onClick={openTrainerProfileModal}
                    className="relative group cursor-pointer shrink-0 rounded-full focus:outline-none"
                    title="اضغط لعرض وتعديل بيانات المدرب"
                  >
                    <img
                      src={currentUser.avatar || getDefaultSaudiAvatar(currentUser.traineeNumber ?? currentUser.id)}
                      alt={currentUser.name}
                      className="w-7 h-7 rounded-full object-cover border border-[#8A5832]/60 group-hover:ring-2 group-hover:ring-[#8A5832]/40 transition-all"
                    />
                    <span className="absolute -bottom-0.5 -left-0.5 w-3.5 h-3.5 rounded-full bg-[#3E2718] text-[#E2B77D] flex items-center justify-center border border-white">
                      <Edit2 className="w-2 h-2" />
                    </span>
                  </button>
                ) : (
                  <img
                    src={currentUser.avatar || getDefaultSaudiAvatar(currentUser.traineeNumber ?? currentUser.id)}
                    alt={currentUser.name}
                    className="w-6 h-6 rounded-full object-cover border border-[#D8C7B5] shrink-0"
                  />
                )}

                <button
                  type="button"
                  onClick={() => {
                    setRoleDropdownOpen(!roleDropdownOpen);
                    setNotifDropdownOpen(false);
                  }}
                  className="flex items-center gap-1.5 cursor-pointer py-0.5 pr-0.5 pl-1"
                  title={
                    isAdminSession
                      ? 'التنقل بين كافة الحسابات (مدربين ومتدربين)'
                      : currentUser.role === 'trainer'
                      ? 'بطاقة المدرب وخيارات الحساب'
                      : 'بيانات حساب المتدرب'
                  }
                >
                  <span className={`text-[10px] font-bold px-2 py-0.5 rounded-md border ${badge.color}`}>
                    {badge.text}
                  </span>
                  <span className="font-bold hidden sm:inline max-w-[130px] truncate">{currentUser.name}</span>
                  <ChevronDown className="w-3.5 h-3.5 text-[#8A7363]" />
                </button>
              </div>

              {roleDropdownOpen && (
                <div
                  className="absolute left-0 mt-2 w-80 sm:w-96 bg-[#FAF7F2] border border-[#DDD0C0] rounded-2xl shadow-2xl py-2.5 z-50 text-xs"
                  dir="rtl"
                >
                  <div className="px-3.5 py-2 border-b border-[#E6DACD] mb-1.5 flex items-center gap-2.5">
                    <img
                      src={currentUser.avatar || getDefaultSaudiAvatar(currentUser.traineeNumber ?? currentUser.id)}
                      alt={currentUser.name}
                      className="w-9 h-9 rounded-full object-cover border border-[#D8C7B5] shrink-0"
                    />
                    <div className="min-w-0">
                      <div className="font-bold text-[#2B180D] text-sm truncate">{currentUser.name}</div>
                      <div className="text-[11px] text-[#7A6354]">
                        {currentUser.role === 'admin'
                          ? 'صلاحيات الإشراف الإداري الكامل'
                          : currentUser.role === 'trainer'
                          ? isMohammedMorsyTrainer(currentUser)
                            ? 'مدرب برمجيات الحاسب + المواد العامة لكافة الأقسام'
                            : canSwitchDepartments(currentUser)
                            ? `${currentUser.specialization || 'مدرب متعدد الأقسام'} • ${trainerAllowedDepts.length} أقسام`
                            : `مدرب قسم ${currentDept?.name || ''}`
                          : `متدرب - ${currentDept?.name || ''} (المستوى ${currentUser.levelNumber || 1})`}
                      </div>
                    </div>
                  </div>

                  {/* Trainer self-only profile action */}
                  {currentUser.role === 'trainer' && (
                    <div className="px-3 py-1.5 space-y-2">
                      <div className="p-2.5 rounded-xl bg-white border border-[#E6DACD] text-[11px] space-y-1 text-[#5C4535]">
                        <div className="flex items-center justify-between">
                          <span className="text-[#8A7363]">اسم المستخدم:</span>
                          <span className="font-mono font-bold text-[#2B180D] truncate max-w-[140px]">
                            {currentUser.email}
                          </span>
                        </div>
                        <div className="flex items-center justify-between">
                          <span className="text-[#8A7363]">الجوال:</span>
                          <span className="font-bold text-[#2B180D]">{currentUser.phone || 'غير مسجل'}</span>
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={openTrainerProfileModal}
                        className="w-full py-2 px-3 rounded-xl bg-[#3E2718] hover:bg-[#2B1B10] text-[#FAF7F2] font-bold flex items-center justify-center gap-1.5 cursor-pointer shadow-xs transition-colors"
                      >
                        <Edit2 className="w-3.5 h-3.5 text-[#E2B77D]" />
                        <span>فتح بطاقة المدرب وتعديل البيانات</span>
                      </button>
                    </div>
                  )}

                  {/* Trainee self-only summary (no other trainers or trainees shown) */}
                  {currentUser.role === 'trainee' && (
                    <div className="px-3 py-1.5">
                      <div className="p-2.5 rounded-xl bg-white border border-[#E6DACD] text-[11px] space-y-1 text-[#5C4535]">
                        <div className="flex items-center justify-between">
                          <span className="text-[#8A7363]">رقم الهوية:</span>
                          <span className="font-bold text-[#2B180D]">{currentUser.nationalId || '—'}</span>
                        </div>
                        <div className="flex items-center justify-between">
                          <span className="text-[#8A7363]">البريد:</span>
                          <span className="font-mono font-bold text-[#2B180D] truncate max-w-[145px]">
                            {currentUser.email}
                          </span>
                        </div>
                        <div className="flex items-center justify-between">
                          <span className="text-[#8A7363]">الجوال:</span>
                          <span className="font-bold text-[#2B180D]">{currentUser.phone || '—'}</span>
                        </div>
                      </div>
                    </div>
                  )}

                  {/* Admin session quick account navigation (ALL trainers & trainees without passwords) */}
                  {isAdminSession && (
                    <div className="border-t border-[#E6DACD] mt-1.5 pt-2 px-2.5 space-y-2">
                      {isImpersonating && impersonatorAdmin && (
                        <button
                          type="button"
                          onClick={() => {
                            setRoleDropdownOpen(false);
                            returnToAdminAccount();
                          }}
                          className="w-full py-2 px-3 rounded-xl bg-[#3E2718] hover:bg-[#2B1B10] text-[#FAF7F2] font-bold flex items-center justify-center gap-1.5 cursor-pointer shadow-xs transition-colors"
                        >
                          <Undo2 className="w-3.5 h-3.5 text-[#E2B77D]" />
                          <span>العودة لحساب الإدارة ({impersonatorAdmin.name})</span>
                        </button>
                      )}

                      <div className="relative">
                        <Search className="w-3.5 h-3.5 text-[#8A7363] absolute right-2.5 top-2.5" />
                        <input
                          type="text"
                          value={switchSearchQuery}
                          onChange={e => setSwitchSearchQuery(e.target.value)}
                          placeholder="ابحث بالاسم، الرقم التدريبي، أو القسم..."
                          className="w-full pr-8 pl-2.5 py-1.5 bg-white border border-[#D8C7B5] rounded-xl text-[11px] text-[#2B180D] focus:outline-none focus:border-[#8A5832]"
                        />
                      </div>

                      <div className="grid grid-cols-4 gap-1 text-[10px] font-bold">
                        {(
                          [
                            { id: 'all', label: 'الكل' },
                            { id: 'admin', label: 'الإدارة' },
                            { id: 'trainer', label: 'المدربون' },
                            { id: 'trainee', label: 'المتدربون' }
                          ] as const
                        ).map(tab => (
                          <button
                            key={tab.id}
                            type="button"
                            onClick={() => setSwitchRoleFilter(tab.id)}
                            className={`py-1 rounded-lg border cursor-pointer transition-colors ${
                              switchRoleFilter === tab.id
                                ? 'bg-[#8A5832] text-white border-[#8A5832]'
                                : 'bg-white text-[#5C4535] border-[#E0D5C7] hover:bg-[#EFE4D6]'
                            }`}
                          >
                            {tab.label}
                          </button>
                        ))}
                      </div>

                      <div className="max-h-72 overflow-y-auto space-y-1 pl-0.5">
                        {(switchRoleFilter === 'all' || switchRoleFilter === 'admin') && adminUsers.length > 0 && (
                          <div>
                            <div className="px-1.5 py-1 text-[10px] text-[#8A7363] font-bold flex items-center justify-between">
                              <span>حسابات الإدارة ({adminUsers.length})</span>
                              <Lock className="w-3 h-3 text-[#8A5832]" />
                            </div>
                            {adminUsers.map(admin => {
                              const isCurrent = currentUser.id === admin.id;
                              const isOrigin = impersonatorAdmin?.id === admin.id;
                              return (
                                <button
                                  key={admin.id}
                                  type="button"
                                  onClick={() => handleSelectUserToSwitch(admin)}
                                  className={`w-full text-right px-2.5 py-1.5 rounded-xl hover:bg-[#EDE3D6] flex items-center justify-between cursor-pointer ${
                                    isCurrent ? 'font-bold text-[#8A5832] bg-[#EFE4D6]' : 'text-[#3E2718]'
                                  }`}
                                >
                                  <span className="flex items-center gap-1.5 truncate">
                                    <ShieldCheck className="w-3.5 h-3.5 text-[#8A5832] shrink-0" />
                                    <span className="truncate">{admin.name}</span>
                                  </span>
                                  {isCurrent ? (
                                    <span className="text-[10px] text-[#8A5832] font-bold shrink-0">نشط</span>
                                  ) : isOrigin ? (
                                    <span className="text-[10px] text-[#3A5A40] font-bold shrink-0">عودة سريعة</span>
                                  ) : (
                                    <Lock className="w-3 h-3 text-[#8A7363] shrink-0" />
                                  )}
                                </button>
                              );
                            })}
                          </div>
                        )}

                        {(switchRoleFilter === 'all' || switchRoleFilter === 'trainer') && trainerUsers.length > 0 && (
                          <div>
                            <div className="px-1.5 pt-2 pb-1 text-[10px] text-[#8A7363] font-bold border-t border-[#E6DACD] flex items-center justify-between">
                              <span>المدربون ({trainerUsers.length} • دخول فوري للإدارة)</span>
                              <ArrowLeftRight className="w-3 h-3 text-[#3A5A40]" />
                            </div>
                            {trainerUsers.map(trainer => {
                              const dept = departments.find(d => d.id === trainer.departmentId);
                              const isCurrent = currentUser.id === trainer.id;
                              return (
                                <button
                                  key={trainer.id}
                                  type="button"
                                  onClick={() => handleSelectUserToSwitch(trainer)}
                                  className={`w-full text-right px-2.5 py-1.5 rounded-xl hover:bg-[#EDE3D6] flex items-center justify-between cursor-pointer ${
                                    isCurrent ? 'font-bold text-[#3A5A40] bg-[#EBF3EC]' : 'text-[#3E2718]'
                                  }`}
                                >
                                  <span className="flex items-center gap-1.5 truncate">
                                    <UserCheck className="w-3.5 h-3.5 text-[#588157] shrink-0" />
                                    <span className="truncate">
                                      {trainer.name} ({trainer.canAccessAllDepartments ? 'كل الأقسام' : dept?.name || 'مدرب'})
                                    </span>
                                  </span>
                                  {isCurrent ? (
                                    <span className="text-[10px] text-[#3A5A40] font-bold shrink-0">نشط</span>
                                  ) : (
                                    <LogIn className="w-3.5 h-3.5 text-[#3A5A40] shrink-0" />
                                  )}
                                </button>
                              );
                            })}
                          </div>
                        )}

                        {(switchRoleFilter === 'all' || switchRoleFilter === 'trainee') && traineeUsers.length > 0 && (
                          <div>
                            <div className="px-1.5 pt-2 pb-1 text-[10px] text-[#8A7363] font-bold border-t border-[#E6DACD] flex items-center justify-between">
                              <span>المتدربون ({traineeUsers.length} • دخول فوري للإدارة)</span>
                              <ArrowLeftRight className="w-3 h-3 text-[#3E5C76]" />
                            </div>
                            {traineeUsers.map(tUser => {
                              const dept = departments.find(d => d.id === tUser.departmentId);
                              const isCurrent = currentUser.id === tUser.id;
                              return (
                                <button
                                  key={tUser.id}
                                  type="button"
                                  onClick={() => handleSelectUserToSwitch(tUser)}
                                  className={`w-full text-right px-2.5 py-1.5 rounded-xl hover:bg-[#EDE3D6] flex items-center justify-between gap-2 cursor-pointer ${
                                    isCurrent ? 'font-bold text-[#3E5C76] bg-[#E5EDF0]' : 'text-[#3E2718]'
                                  }`}
                                >
                                  <span className="flex items-center gap-1.5 truncate">
                                    <GraduationCap className="w-3.5 h-3.5 text-[#3E5C76] shrink-0" />
                                    <span className="truncate">
                                      {tUser.traineeNumber ? `#${tUser.traineeNumber} ` : ''}
                                      {tUser.name}
                                    </span>
                                  </span>
                                  <span className="flex items-center gap-1.5 shrink-0">
                                    {dept && (
                                      <span className="text-[9px] text-[#7A6354] hidden sm:inline">
                                        {dept.name}
                                      </span>
                                    )}
                                    {isCurrent ? (
                                      <span className="text-[10px] text-[#3E5C76] font-bold">نشط</span>
                                    ) : (
                                      <LogIn className="w-3.5 h-3.5 text-[#3E5C76]" />
                                    )}
                                  </span>
                                </button>
                              );
                            })}
                          </div>
                        )}

                        {adminUsers.length === 0 && trainerUsers.length === 0 && traineeUsers.length === 0 && (
                          <div className="py-5 text-center text-[11px] text-[#7A6354]">
                            لا توجد حسابات مطابقة لنتيجة البحث.
                          </div>
                        )}
                      </div>
                    </div>
                  )}

                  <div className="border-t border-[#E6DACD] mt-1.5 pt-1">
                    <button
                      onClick={() => {
                        setRoleDropdownOpen(false);
                        setActiveDepartmentId(null);
                        setCurrentScreen('splash');
                      }}
                      className="w-full text-right px-3.5 py-1.5 hover:bg-red-50 text-red-700 font-bold flex items-center gap-2 cursor-pointer"
                    >
                      <LogOut className="w-3.5 h-3.5" />
                      <span>تسجيل الخروج والعودة للبداية</span>
                    </button>
                  </div>
                </div>
              )}
            </div>

            <button
              onClick={() => {
                setActiveDepartmentId(null);
                setCurrentScreen('splash');
              }}
              className="p-2 rounded-xl text-[#7A6354] hover:text-[#2B180D] hover:bg-[#EAE0D4] transition-colors cursor-pointer"
              title="تسجيل الخروج"
            >
              <LogOut className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Persistent Admin Impersonation Navigation Bar */}
        {isImpersonating && impersonatorAdmin && (
          <div className="max-w-7xl mx-auto mt-2.5 px-3.5 py-2 rounded-2xl bg-[#3E2718] text-[#FAF7F2] flex flex-wrap items-center justify-between gap-2 text-xs shadow-sm">
            <div className="flex items-center gap-2">
              <ShieldCheck className="w-4 h-4 text-[#E2B77D] shrink-0" />
              <span>
                وضع التنقل الإداري: تتصفح حالياً بحساب{' '}
                <strong className="text-[#E2B77D]">{currentUser.name}</strong>
                {' · '}
                <span className="text-[#E5D7C7]">
                  {currentUser.role === 'trainer' ? 'مدرب' : 'متدرب'}
                  {currentDept ? ` (${currentDept.name})` : ''}
                </span>
              </span>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  setRoleDropdownOpen(true);
                  setNotifDropdownOpen(false);
                }}
                className="px-3 py-1 rounded-xl bg-white/10 hover:bg-white/20 text-[#FAF7F2] font-bold flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0 transition-colors"
              >
                <ArrowLeftRight className="w-3.5 h-3.5 text-[#E2B77D]" />
                <span>الانتقال لحساب آخر</span>
              </button>
              <button
                type="button"
                onClick={returnToAdminAccount}
                className="px-3 py-1 rounded-xl bg-[#E2B77D] hover:bg-[#D4A466] text-[#2B180D] font-black flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0 transition-colors"
              >
                <Undo2 className="w-3.5 h-3.5" />
                <span>العودة لحساب الإدارة</span>
              </button>
            </div>
          </div>
        )}
      </header>

      {/* Security Password Check Modal for Account Switching */}
      {targetSwitchUser && (
        <div className="fixed inset-0 z-50 bg-[#2B180D]/75 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-[#FAF7F2] border border-[#DDD0C0] rounded-3xl max-w-sm w-full p-6 shadow-2xl space-y-4" dir="rtl">
            <div className="flex items-center justify-between pb-3 border-b border-[#E6DACD]">
              <div className="flex items-center gap-2">
                <div className="p-2 rounded-xl bg-[#EFE4D6] text-[#8A5832]">
                  <Lock className="w-4 h-4" />
                </div>
                <div>
                  <h4 className="text-xs font-bold text-[#2B180D]">التحقق الأمني لفتح الحساب</h4>
                  <p className="text-[10px] text-[#7A6354]">
                    {targetSwitchUser.name} (
                    {targetSwitchUser.role === 'admin'
                      ? 'الإدارة العامة'
                      : targetSwitchUser.role === 'trainer'
                      ? 'مدرب تخصصي'
                      : 'متدرب هندسي'}
                    )
                  </p>
                </div>
              </div>
              <button
                onClick={() => setTargetSwitchUser(null)}
                className="text-[#8A7363] hover:text-[#2B180D] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <p className="text-xs text-[#5C4535] leading-relaxed">
              وفق السياسة الأمنية، لا يمكن فتح هذا الحساب إلا بعد إدخال كلمة المرور المعتمدة:
            </p>

            {switchError && (
              <div className="p-2.5 rounded-xl bg-red-50 border border-red-200 text-xs text-red-800 flex items-center gap-1.5">
                <ShieldAlert className="w-4 h-4 text-red-600 shrink-0" />
                <span>{switchError}</span>
              </div>
            )}

            <form onSubmit={handleConfirmSwitch} className="space-y-3">
              <div>
                <label className="block text-[11px] font-bold text-[#4B3425] mb-1">
                  كلمة المرور:
                </label>
                <input
                  type="password"
                  autoFocus
                  required
                  placeholder={
                    targetSwitchUser.role === 'admin'
                      ? 'أدخل كلمة مرور الإدارة المعتمدة'
                      : targetSwitchUser.role === 'trainer'
                      ? 'أدخل كلمة مرور المدرب المعتمدة'
                      : 'أدخل كلمة مرور المتدرب المعتمدة'
                  }
                  value={switchPassword}
                  onChange={e => setSwitchPassword(e.target.value)}
                  className="w-full px-3 py-2 bg-white border border-[#D8C7B5] rounded-xl text-xs text-[#2B180D] focus:outline-none focus:border-[#8A5832]"
                />
                <div className="text-[10px] text-[#8A7363] mt-1">
                  {targetSwitchUser.role === 'admin'
                    ? 'يرجى إدخال كلمة المرور الخاصة بهذا الحساب الإداري'
                    : targetSwitchUser.role === 'trainer'
                    ? 'يرجى إدخال كلمة المرور الخاصة بهذا المدرب'
                    : 'يرجى إدخال كلمة المرور الخاصة بهذا المتدرب'}
                </div>
              </div>

              <div className="flex items-center gap-2 pt-2">
                <button
                  type="submit"
                  className="flex-1 py-2.5 rounded-xl bg-[#3E2718] hover:bg-[#2B180D] text-[#FAF7F2] font-bold text-xs cursor-pointer shadow-sm"
                >
                  تأكيد وفتح الحساب
                </button>
                <button
                  type="button"
                  onClick={() => setTargetSwitchUser(null)}
                  className="px-4 py-2.5 rounded-xl bg-[#EDE3D6] text-[#4A3222] font-bold text-xs cursor-pointer"
                >
                  إلغاء
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
      {/* Trainer Profile Card & Edit Modal */}
      {isTrainerProfileOpen && currentUser.role === 'trainer' && (
        <div
          className="fixed inset-0 z-50 bg-[#2B180D]/75 backdrop-blur-sm flex items-center justify-center p-3 sm:p-5 overflow-y-auto"
          dir="rtl"
        >
          <div className="bg-[#FAF7F2] border border-[#DDD0C0] rounded-3xl max-w-xl w-full p-5 sm:p-6 shadow-2xl space-y-4 my-6 text-xs text-[#2C1D11] max-h-[92vh] overflow-y-auto">
            <div className="flex items-start justify-between gap-3 pb-3 border-b border-[#E6DACD]">
              <div className="flex items-center gap-2.5">
                <div className="p-2.5 rounded-2xl bg-[#EBF3EC] text-[#3A5A40] border border-[#C5DEC9]">
                  <IdCard className="w-5 h-5" />
                </div>
                <div>
                  <h4 className="text-base font-black text-[#2B180D]">
                    بطاقة بيانات المدرب الشخصية
                  </h4>
                  <p className="text-[11px] text-[#7A6354] mt-0.5">
                    عرض وتعديل كافة البيانات الشخصية والأكاديمية وبيانات الدخول الخاصة بك
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setIsTrainerProfileOpen(false)}
                className="p-1.5 rounded-xl text-[#8A7363] hover:text-[#2B180D] hover:bg-[#ECE1D4] cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Trainer Summary Card Strip */}
            <div className="p-3.5 rounded-2xl bg-[#EFE4D6]/65 border border-[#D8C7B5] flex flex-wrap items-center justify-between gap-2">
              <div>
                <div className="text-[10px] font-bold text-[#7A6354]">القسم والصلاحية</div>
                <div className="font-black text-[#2B180D] text-xs mt-0.5">
                  {currentUser.canAccessAllDepartments
                    ? 'مدرب عام — صلاحيات كافة الأقسام والتخصصات'
                    : `مدرب قسم ${currentDept?.name || currentUser.departmentId || ''}`}
                </div>
              </div>
              <div className="flex items-center gap-2 text-[10px]">
                <span className="px-2.5 py-1 rounded-lg bg-white border border-[#D8C7B5] font-mono font-bold text-[#8A5832]">
                  ID: {currentUser.id}
                </span>
                {currentUser.createdAt && (
                  <span className="px-2.5 py-1 rounded-lg bg-white border border-[#D8C7B5] font-bold text-[#5C4535]">
                    تاريخ القيد: {currentUser.createdAt}
                  </span>
                )}
              </div>
            </div>

            {trainerSaveMsg && (
              <div className="p-3 rounded-xl bg-[#EBF3EC] border border-[#C5DEC9] text-[#2C4A32] font-bold flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 text-[#3A5A40] shrink-0" />
                <span>{trainerSaveMsg}</span>
              </div>
            )}
            {trainerSaveErr && (
              <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-red-800 font-bold flex items-center gap-2">
                <ShieldAlert className="w-4 h-4 text-red-600 shrink-0" />
                <span>{trainerSaveErr}</span>
              </div>
            )}

            <form onSubmit={handleSaveTrainerProfile} className="space-y-4">
              {/* Avatar Section */}
              <div className="p-3.5 rounded-2xl bg-white border border-[#DDD0C0] space-y-3">
                <label className="block font-bold text-[#4B3425]">الصورة الشخصية للمدرب</label>
                <div className="flex items-center gap-3">
                  <div className="w-16 h-16 rounded-2xl overflow-hidden border-2 border-[#8A5832] bg-[#FAF7F2] shrink-0">
                    <img
                      src={trainerAvatar || getDefaultSaudiAvatar(currentUser.id)}
                      alt={trainerName}
                      className="w-full h-full object-cover"
                    />
                  </div>
                  <div className="space-y-1.5 flex-1">
                    <label
                      htmlFor="trainer-avatar-upload"
                      className="px-3 py-1.5 rounded-xl bg-[#3E2718] hover:bg-[#2B1B10] text-white font-bold text-xs inline-flex items-center gap-1.5 cursor-pointer shadow-xs"
                    >
                      <Camera className="w-3.5 h-3.5 text-[#E2B77D]" />
                      <span>رفع صورة من جهازك</span>
                      <input
                        type="file"
                        id="trainer-avatar-upload"
                        accept="image/*"
                        onChange={handleTrainerAvatarUpload}
                        className="hidden"
                      />
                    </label>
                    <input
                      type="text"
                      placeholder="أو ضع رابط صورة مباشر..."
                      value={trainerAvatar}
                      onChange={e => setTrainerAvatar(e.target.value)}
                      className="w-full px-3 py-1.5 bg-[#FAF7F2] border border-[#D8C7B5] rounded-xl text-xs text-[#2B180D] focus:outline-none focus:border-[#8A5832]"
                    />
                  </div>
                </div>

                <div className="space-y-1.5">
                  <span className="text-[10px] text-[#7A6354] font-bold block">
                    أو اختر شخصية جاهزة:
                  </span>
                  <div className="flex flex-wrap items-center gap-2">
                    {SAUDI_CARTOON_AVATARS.map(preset => (
                      <button
                        key={preset.id}
                        type="button"
                        onClick={() => setTrainerAvatar(preset.url)}
                        title={preset.label}
                        className={`w-10 h-10 rounded-xl overflow-hidden border transition-all cursor-pointer bg-[#FAF7F2] ${
                          trainerAvatar === preset.url
                            ? 'ring-2 ring-[#8A5832] border-[#8A5832] scale-105'
                            : 'border-[#D8C7B5] hover:border-[#8A5832]'
                        }`}
                      >
                        <img src={preset.url} alt={preset.label} className="w-full h-full object-cover" />
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              {/* Name & Specialization */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-[#4B3425] mb-1">الاسم الكامل *</label>
                  <div className="relative">
                    <UserIcon className="w-3.5 h-3.5 text-[#8A7363] absolute right-3 top-2.5" />
                    <input
                      type="text"
                      required
                      value={trainerName}
                      onChange={e => setTrainerName(e.target.value)}
                      className="w-full pl-3 pr-8 py-2 bg-white border border-[#D8C7B5] rounded-xl text-xs text-[#2B180D] focus:outline-none focus:border-[#8A5832]"
                    />
                  </div>
                </div>

                <div>
                  <label className="block font-bold text-[#4B3425] mb-1">التخصص / المسمى التدريبي</label>
                  <input
                    type="text"
                    value={trainerSpecialization}
                    onChange={e => setTrainerSpecialization(e.target.value)}
                    className="w-full px-3 py-2 bg-white border border-[#D8C7B5] rounded-xl text-xs text-[#2B180D] focus:outline-none focus:border-[#8A5832]"
                  />
                </div>
              </div>

              {/* Username/Email & Password */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-[#4B3425] mb-1">
                    اسم المستخدم / البريد الإلكتروني *
                  </label>
                  <div className="relative">
                    <Mail className="w-3.5 h-3.5 text-[#8A7363] absolute right-3 top-2.5" />
                    <input
                      type="text"
                      required
                      value={trainerEmail}
                      onChange={e => setTrainerEmail(e.target.value)}
                      className="w-full pl-3 pr-8 py-2 bg-white border border-[#D8C7B5] rounded-xl text-xs font-mono text-[#2B180D] focus:outline-none focus:border-[#8A5832]"
                    />
                  </div>
                </div>

                <div>
                  <label className="block font-bold text-[#4B3425] mb-1">كلمة المرور</label>
                  <div className="relative">
                    <Lock className="w-3.5 h-3.5 text-[#8A7363] absolute right-3 top-2.5" />
                    <input
                      type={showTrainerPassword ? 'text' : 'password'}
                      value={trainerPassword}
                      onChange={e => setTrainerPassword(e.target.value)}
                      placeholder="كلمة المرور"
                      className="w-full pl-9 pr-8 py-2 bg-white border border-[#D8C7B5] rounded-xl text-xs font-mono text-[#2B180D] focus:outline-none focus:border-[#8A5832]"
                    />
                    <button
                      type="button"
                      onClick={() => setShowTrainerPassword(prev => !prev)}
                      className="absolute left-2.5 top-2 text-[#8A7363] hover:text-[#2B180D] cursor-pointer"
                    >
                      {showTrainerPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                </div>
              </div>

              {/* National ID, Phone, Nationality, Term */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-[#4B3425] mb-1">رقم الهوية الوطنية</label>
                  <input
                    type="text"
                    value={trainerNationalId}
                    onChange={e => setTrainerNationalId(e.target.value)}
                    className="w-full px-3 py-2 bg-white border border-[#D8C7B5] rounded-xl text-xs text-[#2B180D] focus:outline-none focus:border-[#8A5832]"
                  />
                </div>
                <div>
                  <label className="block font-bold text-[#4B3425] mb-1">رقم الجوال</label>
                  <div className="relative">
                    <Phone className="w-3.5 h-3.5 text-[#8A7363] absolute right-3 top-2.5" />
                    <input
                      type="text"
                      value={trainerPhone}
                      onChange={e => setTrainerPhone(e.target.value)}
                      className="w-full pl-3 pr-8 py-2 bg-white border border-[#D8C7B5] rounded-xl text-xs text-[#2B180D] focus:outline-none focus:border-[#8A5832]"
                    />
                  </div>
                </div>
                <div>
                  <label className="block font-bold text-[#4B3425] mb-1">الجنسية</label>
                  <input
                    type="text"
                    value={trainerNationality}
                    onChange={e => setTrainerNationality(e.target.value)}
                    className="w-full px-3 py-2 bg-white border border-[#D8C7B5] rounded-xl text-xs text-[#2B180D] focus:outline-none focus:border-[#8A5832]"
                  />
                </div>
                <div>
                  <label className="block font-bold text-[#4B3425] mb-1">الفصل التدريبي</label>
                  <input
                    type="text"
                    value={trainerTerm}
                    onChange={e => setTrainerTerm(e.target.value)}
                    className="w-full px-3 py-2 bg-white border border-[#D8C7B5] rounded-xl text-xs text-[#2B180D] focus:outline-none focus:border-[#8A5832]"
                  />
                </div>
              </div>

              <div className="flex items-center gap-2 pt-2">
                <button
                  type="submit"
                  className="flex-1 py-2.5 rounded-xl bg-[#3E2718] hover:bg-[#2B1B10] text-[#FAF7F2] font-bold text-xs flex items-center justify-center gap-1.5 cursor-pointer shadow-sm transition-colors"
                >
                  <Save className="w-4 h-4 text-[#E2B77D]" />
                  <span>حفظ وتحديث كافة بيانات المدرب</span>
                </button>
                <button
                  type="button"
                  onClick={() => setIsTrainerProfileOpen(false)}
                  className="px-4 py-2.5 rounded-xl bg-[#EDE3D6] text-[#4A3222] font-bold text-xs cursor-pointer"
                >
                  إغلاق
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </>
  );
};
