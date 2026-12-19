import React from 'react';
import { ChevronLeft, LogIn, UserPlus } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { Logo } from '../common/Logo';

export const SplashScreen: React.FC = () => {
  const { setCurrentScreen, setAuthMode } = useApp();

  const handleStartAuth = (mode: 'login' | 'register') => {
    setAuthMode(mode);
    setCurrentScreen('auth');
  };

  return (
    <div className="min-h-screen bg-[#F6F1EA] text-[#2C1D11] flex flex-col justify-between relative overflow-hidden selection:bg-[#C89D66] selection:text-white" dir="rtl">
      {/* Subtle warm ambient glows */}
      <div className="absolute top-0 right-1/4 w-96 h-96 bg-[#E2D2BE]/40 rounded-full blur-3xl pointer-events-none" />
      <div className="absolute bottom-10 left-1/4 w-96 h-96 bg-[#D8C2AA]/30 rounded-full blur-3xl pointer-events-none" />

      {/* Top subtle bar */}
      <header className="px-6 py-5 flex items-center justify-between z-10 border-b border-[#E5D9CC] max-w-7xl mx-auto w-full">
        <div className="flex items-center gap-3">
          <Logo size="sm" showText={false} />
          <span className="text-xs text-[#6B5344] font-semibold">
            <strong className="text-[#0F2A4A] font-black">معهد أجا العالي للتدريب</strong> | الإدارة العامة للمناهج والاختبارات
          </span>
        </div>
        <div className="flex items-center gap-2">
          <button
            onClick={() => handleStartAuth('login')}
            className="text-xs font-bold px-4 py-2 rounded-xl text-[#4A3222] hover:text-[#2A180D] hover:bg-[#ECE2D5] transition-colors cursor-pointer"
          >
            تسجيل الدخول
          </button>
          <button
            onClick={() => handleStartAuth('register')}
            className="text-xs font-bold px-4 py-2 rounded-xl bg-[#3E2718] text-[#F9F6F0] hover:bg-[#2B1B10] transition-colors cursor-pointer shadow-sm"
          >
            إنشاء حساب جديد
          </button>
        </div>
      </header>

      {/* Main hero splash content */}
      <main className="flex-1 flex flex-col items-center justify-center px-4 py-16 text-center max-w-2xl mx-auto z-10">
        {/* Institute Logo as requested in prompt */}
        <div className="mb-6 transform hover:scale-105 transition-transform duration-300">
          <Logo size="xl" showText={true} />
        </div>

        {/* Application Name directly underneath logo */}
        <h1 className="text-3xl md:text-5xl lg:text-6xl font-black tracking-tight text-[#2B180D] mb-10 leading-tight">
          بيئة الاختبارات الرقمية الذكية
        </h1>

        {/* Action buttons */}
        <div className="flex flex-col sm:flex-row items-center gap-4 w-full max-w-md">
          <button
            onClick={() => handleStartAuth('login')}
            className="w-full sm:flex-1 py-3.5 px-6 rounded-xl bg-[#3E2718] hover:bg-[#2B1B10] text-[#FDFBF7] font-bold text-sm shadow-md flex items-center justify-center gap-2 transition-all cursor-pointer"
          >
            <LogIn className="w-4 h-4 text-[#E2B77D]" />
            <span>تسجيل الدخول</span>
            <ChevronLeft className="w-4 h-4" />
          </button>

          <button
            onClick={() => handleStartAuth('register')}
            className="w-full sm:flex-1 py-3.5 px-6 rounded-xl bg-[#FAF6F0] hover:bg-[#EDE3D4] border border-[#D8C7B5] text-[#3E2718] font-bold text-sm flex items-center justify-center gap-2 transition-all cursor-pointer shadow-xs"
          >
            <UserPlus className="w-4 h-4 text-[#8A5832]" />
            <span>إنشاء حساب جديد</span>
          </button>
        </div>
      </main>

      {/* Footer */}
      <footer className="px-6 py-4 border-t border-[#E5D9CC] text-center text-xs text-[#7B6353] z-10">
        <p>جميع الحقوق محفوظة © {new Date().getFullYear()} معهد أجا العالي للتدريب - بيئة الاختبارات الرقمية الذكية</p>
      </footer>
    </div>
  );
};
