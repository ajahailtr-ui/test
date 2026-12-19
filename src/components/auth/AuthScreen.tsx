import React, { useState } from 'react';
import {
  ArrowRight,
  BookOpen,
  CheckCircle,
  Eye,
  EyeOff,
  GraduationCap,
  KeyRound,
  Lock,
  Mail,
  Phone,
  ShieldAlert,
  ShieldCheck,
  User,
  UserCheck,
  X
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { DepartmentId, User as UserType, UserRole } from '../../types';
import {
  ALL_LEVELS,
  COMPLEMENTARY_LEVEL,
  formatFullLevelLabel,
  formatShortLevelLabel
} from '../../utils/levels';
import { canSwitchDepartments } from '../../utils/permissions';
import { Logo } from '../common/Logo';

export const AuthScreen: React.FC = () => {
  const {
    setCurrentScreen,
    authMode,
    setAuthMode,
    selectedRoleForAuth,
    setSelectedRoleForAuth,
    users,
    setCurrentUser,
    addTrainee,
    registerUser,
    departments,
    setActiveDepartmentId
  } = useApp();

  // Form states
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [adminMasterKey, setAdminMasterKey] = useState('');
  const [trainerMasterKey, setTrainerMasterKey] = useState('');
  const [nationalId, setNationalId] = useState('');
  const [phone, setPhone] = useState('');
  const [departmentId, setDepartmentId] = useState<DepartmentId>('civil');
  const [levelNumber, setLevelNumber] = useState<number>(4);
  const [errorMsg, setErrorMsg] = useState('');
  const [successMsg, setSuccessMsg] = useState('');

  // Password prompt modal for selecting user
  const [modalUser, setModalUser] = useState<UserType | null>(null);
  const [modalPassword, setModalPassword] = useState('');
  const [modalError, setModalError] = useState('');

  const handleLogin = (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');

    const identifier = email.trim().toLowerCase();
    // Find matching user by email, nationalId, phone, or traineeNumber and role
    const matched = users.find(
      u =>
        u.role === selectedRoleForAuth &&
        (u.email.toLowerCase() === identifier ||
          (u.nationalId && u.nationalId.trim() === email.trim()) ||
          (u.phone && u.phone.trim() === email.trim()) ||
          (u.traineeNumber !== undefined && String(u.traineeNumber) === email.trim()))
    );

    if (!matched) {
      setErrorMsg(`لم يتم العثور على حساب مسجل بهذه البيانات في فئة (${rolesList.find(r => r.role === selectedRoleForAuth)?.title}). يرجى التحقق أو اختيار حساب من القائمة المعتمدة.`);
      return;
    }

    // STRICT INDIVIDUAL PASSWORD CHECK
    const trimmedPass = password.trim();
    const isValid = Boolean(trimmedPass) && matched.password === trimmedPass;

    if (!isValid) {
      setErrorMsg(
        matched.role === 'admin'
          ? 'كلمة المرور غير صحيحة! يرجى إدخال كلمة المرور الخاصة بهذا الحساب الإداري.'
          : matched.role === 'trainer'
          ? 'كلمة المرور غير صحيحة! يرجى إدخال كلمة المرور الخاصة بحساب المدرب.'
          : 'كلمة المرور غير صحيحة! يرجى إدخال كلمة المرور الخاصة بحساب المتدرب.'
      );
      return;
    }

    // Successful login
    setCurrentUser(matched);
    if (matched.role === 'admin' || canSwitchDepartments(matched)) {
      setActiveDepartmentId(null);
    } else if (matched.departmentId) {
      setActiveDepartmentId(matched.departmentId);
    } else {
      setActiveDepartmentId(null);
    }
    setCurrentScreen('app');
  };

  const handleRegister = (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');

    if (!name.trim() || !email.trim()) {
      setErrorMsg('يرجى ملء جميع الحقول الإلزامية.');
      return;
    }

    if (selectedRoleForAuth === 'trainee') {
      const newTrainee = addTrainee({
        name: name.trim(),
        email: email.trim(),
        password: password.trim() || `Aj@${String(Date.now()).slice(-6)}`,
        departmentId,
        levelNumber: Number(levelNumber),
        nationalId: nationalId || `${Math.floor(1000000000 + Math.random() * 9000000000)}`,
        phone: phone || '500000000',
        nationality: 'سعودي',
        term: 'الجزء الثاني من الفصل الأول 1448/1449هـ'
      });
      setCurrentUser(newTrainee);
      setActiveDepartmentId(departmentId);
      setSuccessMsg('تم إنشاء حساب المتدرب وحفظه في قاعدة البيانات بنجاح! جاري تحويلك للمنصة...');
      setTimeout(() => setCurrentScreen('app'), 700);
    } else if (selectedRoleForAuth === 'trainer') {
      // TRAINER REGISTRATION: Strictly requires unified trainer password Mmb123
      const trainerKey = trainerMasterKey.trim() || password.trim();
      if (trainerKey !== 'Mmb123') {
        setErrorMsg('عفواً، لا يمكن إنشاء وتسجيل حساب مدرب جديد إلا بعد إدخال كلمة مرور تسجيل المدربين المعتمدة.');
        return;
      }

      const trainerPassword = password.trim() || 'Mmb123456#';
      const newTrainer: UserType = {
        id: `trainer-${Date.now()}`,
        name: name.trim(),
        email: email.trim(),
        password: trainerPassword,
        role: 'trainer',
        departmentId,
        nationalId: nationalId || '1099887766',
        phone: phone || '0555000000',
        createdAt: new Date().toISOString().split('T')[0]
      };
      registerUser(newTrainer);
      setCurrentUser(newTrainer);
      setActiveDepartmentId(departmentId);
      setSuccessMsg('تم التحقق بنجاح وتسجيل حساب المدرب في قاعدة البيانات! جاري تحويلك للمنصة...');
      setTimeout(() => setCurrentScreen('app'), 700);
    } else {
      // ADMIN REGISTRATION: Strictly requires unified admin password Mmb123456#
      if (adminMasterKey.trim() !== 'Mmb123456#') {
        setErrorMsg('عفواً، لا يمكن إنشاء حساب الإدارة إلا بعد إدخال رمز التفويض الإداري المعتمد.');
        return;
      }

      const adminPassword = password.trim() || 'Mmb123456#';
      const newAdmin: UserType = {
        id: `admin-${Date.now()}`,
        name: name.trim(),
        email: email.trim(),
        password: adminPassword,
        role: 'admin',
        nationalId: nationalId || '1011223344',
        phone: phone || '0500000000',
        createdAt: new Date().toISOString().split('T')[0]
      };
      registerUser(newAdmin);
      setCurrentUser(newAdmin);
      setActiveDepartmentId(null);
      setSuccessMsg('تم التحقق بنجاح من رمز تفويض الإدارة وحفظ الحساب في قاعدة البيانات! جاري تحويلك للمنصة...');
      setTimeout(() => setCurrentScreen('app'), 700);
    }
  };

  const handleModalPasswordSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setModalError('');
    if (!modalUser) return;

    const trimmed = modalPassword.trim();
    const isValid = Boolean(trimmed) && modalUser.password === trimmed;

    if (!isValid) {
      setModalError(
        modalUser.role === 'admin'
          ? 'كلمة المرور غير صحيحة! يرجى إدخال كلمة المرور الخاصة بهذا الحساب الإداري.'
          : modalUser.role === 'trainer'
          ? 'كلمة المرور غير صحيحة! يرجى إدخال كلمة المرور الخاصة بهذا المدرب.'
          : 'كلمة المرور غير صحيحة! يرجى إدخال كلمة المرور الخاصة بهذا المتدرب.'
      );
      return;
    }

    // Success
    setCurrentUser(modalUser);
    if (modalUser.role === 'admin' || canSwitchDepartments(modalUser)) {
      setActiveDepartmentId(null);
    } else if (modalUser.departmentId) {
      setActiveDepartmentId(modalUser.departmentId);
    } else {
      setActiveDepartmentId(null);
    }
    setModalUser(null);
    setModalPassword('');
    setCurrentScreen('app');
  };

  const rolesList: { role: UserRole; title: string; icon: React.ReactNode; desc: string }[] = [
    {
      role: 'trainee',
      title: 'المتدربين',
      icon: <GraduationCap className="w-5 h-5" />,
      desc: 'الوصول للمقررات والمستوى التدريبي والاختبارات'
    },
    {
      role: 'trainer',
      title: 'المدربين',
      icon: <UserCheck className="w-5 h-5" />,
      desc: 'إدارة الاختبارات والأسئلة والنتائج للقسم المحدد'
    },
    {
      role: 'admin',
      title: 'الإدارة',
      icon: <ShieldCheck className="w-5 h-5" />,
      desc: 'صلاحيات الإشراف الشامل والرسوم والتقارير المجمعة'
    }
  ];

  // Specific users
  const adminUsers = users.filter(u => u.role === 'admin');
  const trainerUsers = users.filter(u => u.role === 'trainer');

  return (
    <div className="min-h-screen bg-[#F6F1EA] text-[#2C1D11] flex flex-col justify-between p-4 sm:p-6 relative overflow-hidden" dir="rtl">
      {/* Background glow */}
      <div className="absolute top-1/4 left-1/3 w-80 h-80 bg-[#E3D1BE]/40 rounded-full blur-3xl pointer-events-none" />

      {/* Top Header */}
      <div className="max-w-4xl mx-auto w-full flex items-center justify-between py-2 mb-4">
        <button
          onClick={() => setCurrentScreen('splash')}
          className="flex items-center gap-2 text-xs font-bold text-[#6D5545] hover:text-[#2B1B10] transition-colors cursor-pointer"
        >
          <ArrowRight className="w-4 h-4" />
          <span>العودة للصفحة الافتتاحية</span>
        </button>

        <div className="flex items-center gap-2">
          <Logo size="sm" showText={false} />
          {/* Navy Blue title */}
          <span className="text-xs font-black text-[#0F2A4A]">معهد أجا العالي للتدريب</span>
        </div>
      </div>

      {/* Center Auth Card */}
      <div className="max-w-xl mx-auto w-full bg-[#FAF7F2] border border-[#DDD0C0] rounded-3xl p-6 sm:p-8 shadow-xl backdrop-blur-md">
        {/* Main Tab: تسجيل الدخول vs إنشاء حساب */}
        <div className="flex p-1 bg-[#EDE3D6] rounded-2xl mb-6 border border-[#DDD0C0]">
          <button
            type="button"
            onClick={() => {
              setAuthMode('login');
              setErrorMsg('');
              setSuccessMsg('');
            }}
            className={`flex-1 py-2.5 text-xs font-bold rounded-xl transition-all cursor-pointer ${
              authMode === 'login'
                ? 'bg-[#3E2718] text-[#FAF7F2] shadow-sm'
                : 'text-[#6D5545] hover:text-[#2B1B10]'
            }`}
          >
            تسجيل الدخول
          </button>
          <button
            type="button"
            onClick={() => {
              setAuthMode('register');
              setErrorMsg('');
              setSuccessMsg('');
            }}
            className={`flex-1 py-2.5 text-xs font-bold rounded-xl transition-all cursor-pointer ${
              authMode === 'register'
                ? 'bg-[#3E2718] text-[#FAF7F2] shadow-sm'
                : 'text-[#6D5545] hover:text-[#2B1B10]'
            }`}
          >
            إنشاء حساب جديد
          </button>
        </div>

        {/* 3 Categories / Roles Tab (المتدربين، المدربين، الإدارة) */}
        <div className="mb-6">
          <label className="block text-xs font-bold text-[#4B3425] mb-2">
            اختر الفئة:
          </label>
          <div className="grid grid-cols-3 gap-2">
            {rolesList.map(item => {
              const isSelected = selectedRoleForAuth === item.role;
              return (
                <button
                  key={item.role}
                  type="button"
                  onClick={() => {
                    setSelectedRoleForAuth(item.role);
                    setErrorMsg('');
                  }}
                  className={`flex flex-col items-center justify-center p-3 rounded-2xl border text-center transition-all cursor-pointer ${
                    isSelected
                      ? 'bg-[#FFFFFF] border-[#8A5832] text-[#2B1B10] shadow-sm ring-1 ring-[#8A5832]/30'
                      : 'bg-[#F2ECE3] border-[#E0D4C5] text-[#7A6354] hover:border-[#CBBBA8] hover:text-[#3C281B]'
                  }`}
                >
                  <div className={`mb-1.5 ${isSelected ? 'text-[#8A5832]' : 'text-[#7A6354]'}`}>
                    {item.icon}
                  </div>
                  <span className="text-xs font-bold leading-tight">{item.title}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Success / Error alerts */}
        {errorMsg && (
          <div className="mb-4 p-3.5 rounded-xl bg-red-50 border border-red-200 text-xs text-red-800 flex items-start gap-2">
            <ShieldAlert className="w-4 h-4 text-red-600 shrink-0 mt-0.5" />
            <span className="leading-relaxed">{errorMsg}</span>
          </div>
        )}
        {successMsg && (
          <div className="mb-4 p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-xs text-emerald-800 flex items-center gap-2">
            <CheckCircle className="w-4 h-4 text-emerald-600 shrink-0" />
            <span>{successMsg}</span>
          </div>
        )}

        {/* Form */}
        <form onSubmit={authMode === 'login' ? handleLogin : handleRegister} className="space-y-4 text-xs">
          {authMode === 'register' && (
            <div>
              <label className="block text-[#4B3425] font-bold mb-1.5">
                الاسم الثلاثي / الرباعي <span className="text-amber-600">*</span>
              </label>
              <div className="relative">
                <User className="w-4 h-4 text-[#8A7363] absolute right-3 top-3" />
                <input
                  type="text"
                  required
                  placeholder={
                    selectedRoleForAuth === 'trainee'
                      ? 'مثال: فهد عبد الله الحربي'
                      : selectedRoleForAuth === 'trainer'
                      ? 'مثال: م. يوسف عادل'
                      : 'مثال: عبدالله القبلان'
                  }
                  value={name}
                  onChange={e => setName(e.target.value)}
                  className="w-full pl-3 pr-10 py-2.5 bg-white border border-[#D8C7B5] rounded-xl text-[#2B1B10] focus:outline-none focus:border-[#8A5832]"
                />
              </div>
            </div>
          )}

          <div>
            <label className="block text-[#4B3425] font-bold mb-1.5">
              {authMode === 'login' ? 'البريد الإلكتروني أو رقم الهوية أو الجوال' : 'البريد الإلكتروني الأكاديمي'} <span className="text-amber-600">*</span>
            </label>
            <div className="relative">
              <Mail className="w-4 h-4 text-[#8A7363] absolute right-3 top-3" />
              <input
                type="text"
                required
                placeholder={
                  selectedRoleForAuth === 'trainee'
                    ? 't54@aja.edu.sa أو 1082263508 أو 557836687'
                    : selectedRoleForAuth === 'trainer'
                    ? 'trn.alanazi@aja-inst.edu.sa أو trn.youssef@aja-inst.edu.sa'
                    : 'abdullah.alqublan@aja.edu.sa'
                }
                value={email}
                onChange={e => setEmail(e.target.value)}
                className="w-full pl-3 pr-10 py-2.5 bg-white border border-[#D8C7B5] rounded-xl text-[#2B1B10] focus:outline-none focus:border-[#8A5832]"
              />
            </div>
          </div>

          {/* Password field */}
          <div>
            <div className="flex items-center justify-between mb-1.5">
              <label className="block text-[#4B3425] font-bold">
                كلمة المرور <span className="text-amber-600">*</span>
              </label>
              {(selectedRoleForAuth === 'admin' || selectedRoleForAuth === 'trainer') && authMode === 'login' && (
                <span className="text-[10px] text-[#8A5832] font-semibold">
                  (محمية بكلمة مرور خاصة - غير مسموح بالدخول بدونها)
                </span>
              )}
            </div>
            <div className="relative">
              <Lock className="w-4 h-4 text-[#8A7363] absolute right-3 top-3" />
              <input
                type={showPassword ? 'text' : 'password'}
                required
                placeholder={
                  selectedRoleForAuth === 'admin'
                    ? 'أدخل كلمة مرور الإدارة المعتمدة'
                    : selectedRoleForAuth === 'trainer'
                    ? 'أدخل كلمة مرور المدرب المعتمدة'
                    : '••••••••'
                }
                value={password}
                onChange={e => setPassword(e.target.value)}
                className="w-full pl-10 pr-10 py-2.5 bg-white border border-[#D8C7B5] rounded-xl text-[#2B1B10] focus:outline-none focus:border-[#8A5832]"
              />
              <button
                type="button"
                onClick={() => setShowPassword(!showPassword)}
                className="absolute left-3 top-3 text-[#8A7363] hover:text-[#2B1B10] cursor-pointer"
              >
                {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>
          </div>

          {/* CRITICAL: Admin Authorization Code required for Admin Registration */}
          {authMode === 'register' && selectedRoleForAuth === 'admin' && (
            <div className="p-3.5 rounded-2xl bg-[#FFF7ED] border border-[#FDBA74] space-y-2">
              <div className="flex items-center gap-2 text-amber-900 font-bold">
                <KeyRound className="w-4 h-4 text-amber-600" />
                <span>رمز تفويض وتأسيس حساب الإدارة (مطلوب) *</span>
              </div>
              <p className="text-[11px] text-amber-800 leading-relaxed">
                لا يمكن إنشاء حساب إدارة جديد إلا بعد إدخال رمز التفويض الإداري السري المعتمد للمنظومة.
              </p>
              <input
                type="password"
                required
                placeholder="أدخل رمز تفويض الإدارة السري للتحقق"
                value={adminMasterKey}
                onChange={e => setAdminMasterKey(e.target.value)}
                className="w-full px-3.5 py-2.5 bg-white border border-amber-300 rounded-xl text-[#2B1B10] text-xs font-mono font-bold focus:outline-none focus:border-amber-600"
              />
            </div>
          )}

          {/* CRITICAL: Trainer Registration Password required for Trainer Registration */}
          {authMode === 'register' && selectedRoleForAuth === 'trainer' && (
            <div className="p-3.5 rounded-2xl bg-[#F0FDF4] border border-[#86EFAC] space-y-2">
              <div className="flex items-center gap-2 text-emerald-900 font-bold">
                <KeyRound className="w-4 h-4 text-emerald-600" />
                <span>كلمة مرور تفويض وتسجيل المدربين (مطلوب) *</span>
              </div>
              <p className="text-[11px] text-emerald-800 leading-relaxed">
                لا يمكن إنشاء وقيد حساب مدرب جديد في أي قسم هندسي إلا بعد إدخال كلمة مرور تسجيل المدربين المعتمدة.
              </p>
              <input
                type="password"
                required
                placeholder="أدخل كلمة مرور تسجيل المدربين المعتمدة"
                value={trainerMasterKey}
                onChange={e => setTrainerMasterKey(e.target.value)}
                className="w-full px-3.5 py-2.5 bg-white border border-emerald-300 rounded-xl text-[#2B1B10] text-xs font-mono font-bold focus:outline-none focus:border-emerald-600"
              />
            </div>
          )}

          {/* Registration fields */}
          {authMode === 'register' && (
            <>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-[#4B3425] font-bold mb-1.5">
                    رقم الهوية الوطنية / الإقامة
                  </label>
                  <input
                    type="text"
                    placeholder="10XXXXXXXX"
                    value={nationalId}
                    onChange={e => setNationalId(e.target.value)}
                    className="w-full px-3 py-2.5 bg-white border border-[#D8C7B5] rounded-xl text-[#2B1B10] focus:outline-none focus:border-[#8A5832]"
                  />
                </div>

                <div>
                  <label className="block text-[#4B3425] font-bold mb-1.5">
                    رقم الجوال
                  </label>
                  <div className="relative">
                    <Phone className="w-3.5 h-3.5 text-[#8A7363] absolute right-3 top-3.5" />
                    <input
                      type="text"
                      placeholder="05XXXXXXXX"
                      value={phone}
                      onChange={e => setPhone(e.target.value)}
                      className="w-full pl-3 pr-9 py-2.5 bg-white border border-[#D8C7B5] rounded-xl text-[#2B1B10] focus:outline-none focus:border-[#8A5832]"
                    />
                  </div>
                </div>
              </div>

              {(selectedRoleForAuth === 'trainee' || selectedRoleForAuth === 'trainer') && (
                <div>
                  <label className="block text-[#4B3425] font-bold mb-1.5">
                    التخصص / القسم الرئيسي <span className="text-amber-600">*</span>
                  </label>
                  <select
                    value={departmentId}
                    onChange={e => {
                      const nextDept = e.target.value as DepartmentId;
                      setDepartmentId(nextDept);
                      if (nextDept === 'bridging') {
                        setLevelNumber(COMPLEMENTARY_LEVEL);
                      } else if (levelNumber === COMPLEMENTARY_LEVEL) {
                        setLevelNumber(4);
                      }
                    }}
                    className="w-full px-3 py-2.5 bg-white border border-[#D8C7B5] rounded-xl text-[#2B1B10] focus:outline-none focus:border-[#8A5832]"
                  >
                    {departments.map(d => (
                      <option key={d.id} value={d.id}>
                        {d.name} ({d.nameEn})
                      </option>
                    ))}
                  </select>
                </div>
              )}

              {selectedRoleForAuth === 'trainee' && (
                <div>
                  <label className="block text-[#4B3425] font-bold mb-1.5">
                    المستوى التدريبي المقيد به (1 إلى 8 + التكميلي) <span className="text-amber-600">*</span>
                  </label>
                  <select
                    value={levelNumber}
                    onChange={e => setLevelNumber(Number(e.target.value))}
                    className="w-full px-3 py-2.5 bg-white border border-[#D8C7B5] rounded-xl text-[#2B1B10] focus:outline-none focus:border-[#8A5832]"
                  >
                    {ALL_LEVELS.map(lvl => (
                      <option key={lvl} value={lvl}>
                        {formatFullLevelLabel(lvl)}
                      </option>
                    ))}
                  </select>
                </div>
              )}
            </>
          )}

          <button
            type="submit"
            className="w-full py-3 px-4 rounded-xl bg-[#3E2718] hover:bg-[#2B1B10] text-[#FAF7F2] font-bold text-xs shadow-md transition-all cursor-pointer mt-4"
          >
            {authMode === 'login'
              ? `تسجيل الدخول كـ (${rolesList.find(r => r.role === selectedRoleForAuth)?.title})`
              : `إتمام إنشاء الحساب والدخول`}
          </button>
        </form>

        {/* Quick Demo Access with Required Password Verification */}
        <div className="mt-6 pt-5 border-t border-[#DDD0C0]">
          <div className="text-[11px] font-bold text-[#6D5545] mb-2 text-center">
            اختيار حساب محدد (يتطلب إدخال كلمة المرور لفتحه):
          </div>

          {/* Admin accounts */}
          <div className="mb-2.5">
            <span className="text-[10px] text-[#8A7363] font-bold block mb-1">مسؤولو الإدارة:</span>
            <div className="flex flex-wrap items-center justify-center gap-1.5">
              {adminUsers.map(admin => (
                <button
                  key={admin.id}
                  type="button"
                  onClick={() => {
                    setModalUser(admin);
                    setModalPassword('');
                    setModalError('');
                  }}
                  className="text-[11px] font-bold px-3 py-1.5 rounded-lg bg-[#EFE4D6] hover:bg-[#E3D1BE] border border-[#D3C1AD] text-[#3E2718] transition-colors cursor-pointer flex items-center gap-1"
                >
                  <Lock className="w-3 h-3 text-[#8A5832]" />
                  <span>{admin.name} (إدارة)</span>
                </button>
              ))}
            </div>
          </div>

          {/* Trainer accounts */}
          <div className="mb-2.5">
            <span className="text-[10px] text-[#8A7363] font-bold block mb-1">المدربون المعتمدون:</span>
            <div className="flex flex-wrap items-center justify-center gap-1.5">
              {trainerUsers.map(trainer => {
                const dept = departments.find(d => d.id === trainer.departmentId);
                const roleLabel = trainer.canAccessAllDepartments
                  ? 'اللغة الإنجليزية - كافة الأقسام'
                  : dept?.name || 'مدرب';
                return (
                  <button
                    key={trainer.id}
                    type="button"
                    onClick={() => {
                      setModalUser(trainer);
                      setModalPassword('');
                      setModalError('');
                    }}
                    className={`text-[11px] font-bold px-2.5 py-1.5 rounded-lg border transition-colors cursor-pointer flex items-center gap-1 ${
                      trainer.canAccessAllDepartments
                        ? 'bg-[#EBF3EC] hover:bg-[#DCEBDD] border-[#B6D4BA] text-[#26462B]'
                        : 'bg-[#F2EDE5] hover:bg-[#E6DEC6] border-[#D8C7B5] text-[#4A3222]'
                    }`}
                  >
                    <Lock className="w-3 h-3 text-[#588157]" />
                    <span>{trainer.name} ({roleLabel})</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Registered Trainees Sample (from 54 - 88) */}
          <div>
            <span className="text-[10px] text-[#8A7363] font-bold block mb-1">
              نماذج من المتدربين المقيدين بالفصل 1448/1449هـ (يتطلب كلمة المرور الخاصة بكل متدرب):
            </span>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 max-h-40 overflow-y-auto pr-1">
              {users
                .filter(u => u.role === 'trainee')
                .slice(0, 8)
                .map(traineeUser => {
                  const dept = departments.find(d => d.id === traineeUser.departmentId);
                  return (
                    <button
                      key={traineeUser.id}
                      type="button"
                      onClick={() => {
                        setModalUser(traineeUser);
                        setModalPassword('');
                        setModalError('');
                      }}
                      className="text-[10px] font-bold py-1.5 px-2.5 rounded-lg bg-[#FAF0E4] hover:bg-[#F2E0CE] border border-[#E0CEBA] text-[#7A4E2B] transition-colors cursor-pointer flex items-center justify-between gap-1.5 text-right"
                    >
                      <span className="flex items-center gap-1 min-w-0">
                        <Lock className="w-2.5 h-2.5 shrink-0 text-[#8A5832]" />
                        <span className="truncate">
                          {traineeUser.traineeNumber ? `#${traineeUser.traineeNumber} ` : ''}
                          {traineeUser.name}
                        </span>
                      </span>
                      <span className="shrink-0 text-[9px] px-1.5 py-0.5 rounded bg-white/80 text-[#5C4535]">
                        {dept?.name} · {formatShortLevelLabel(traineeUser.levelNumber)}
                      </span>
                    </button>
                  );
                })}
            </div>
          </div>
        </div>
      </div>

      {/* Password Verification Modal when clicking any Account */}
      {modalUser && (
        <div className="fixed inset-0 z-50 bg-[#2B180D]/75 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-[#FAF7F2] border border-[#DDD0C0] rounded-3xl max-w-sm w-full p-6 shadow-2xl space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-[#E6DACD]">
              <div className="flex items-center gap-2">
                <div className="p-2 rounded-xl bg-[#EFE4D6] text-[#8A5832]">
                  <Lock className="w-4 h-4" />
                </div>
                <div>
                  <h4 className="text-xs font-bold text-[#2B180D]">التحقق الأمني من كلمة المرور</h4>
                  <p className="text-[10px] text-[#7A6354]">
                    حساب: {modalUser.name} (
                    {modalUser.role === 'admin'
                      ? 'إدارة'
                      : modalUser.role === 'trainer'
                      ? 'مدرب'
                      : 'متدرب تجريبي'}
                    )
                  </p>
                </div>
              </div>
              <button
                onClick={() => setModalUser(null)}
                className="text-[#8A7363] hover:text-[#2B180D] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <p className="text-xs text-[#5C4535] leading-relaxed">
              وفق السياسة الأمنية للمنظومة، لا يمكن فتح هذا الحساب إلا بعد كتابة كلمة المرور المعتمدة:
            </p>

            {modalError && (
              <div className="p-2.5 rounded-xl bg-red-50 border border-red-200 text-xs text-red-800">
                {modalError}
              </div>
            )}

            <form onSubmit={handleModalPasswordSubmit} className="space-y-3">
              <div>
                <label className="block text-[11px] font-bold text-[#4B3425] mb-1">
                  كلمة المرور الخاصة بـ ({modalUser.name}):
                </label>
                <input
                  type="password"
                  autoFocus
                  required
                  placeholder="أدخل كلمة المرور المعتمدة"
                  value={modalPassword}
                  onChange={e => setModalPassword(e.target.value)}
                  className="w-full px-3 py-2 bg-white border border-[#D8C7B5] rounded-xl text-xs text-[#2B180D] focus:outline-none focus:border-[#8A5832]"
                />
                <div className="text-[10px] text-[#8A7363] mt-1">
                  {modalUser.role === 'admin'
                    ? 'أدخل كلمة المرور الخاصة بهذا الحساب الإداري'
                    : modalUser.role === 'trainer'
                    ? 'أدخل كلمة المرور الخاصة بهذا المدرب'
                    : 'أدخل كلمة المرور الخاصة بهذا المتدرب'}
                </div>
              </div>

              <div className="flex items-center gap-2 pt-2">
                <button
                  type="submit"
                  className="flex-1 py-2 rounded-xl bg-[#3E2718] hover:bg-[#2B180D] text-[#FAF7F2] font-bold text-xs cursor-pointer shadow-sm"
                >
                  تأكيد وفتح الحساب
                </button>
                <button
                  type="button"
                  onClick={() => setModalUser(null)}
                  className="px-4 py-2 rounded-xl bg-[#EDE3D6] text-[#4A3222] font-bold text-xs cursor-pointer"
                >
                  إلغاء
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      <div className="text-center py-2 text-[11px] text-[#7B6353]">
        {/* Navy Blue title */}
        <span className="text-[#0F2A4A] font-black ml-1">معهد أجا العالي للتدريب</span> • الإدارة العامة للمناهج والاختبارات
      </div>
    </div>
  );
};
