import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  Award,
  BookOpen,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Download,
  ExternalLink,
  FileText,
  GraduationCap,
  HeartHandshake,
  Image as ImageIcon,
  Info,
  Mail,
  Maximize2,
  Phone,
  Printer,
  Scale,
  Search,
  ShieldCheck,
  Sparkles,
  X
} from 'lucide-react';
import {
  COMPREHENSIVE_GRADE_SCALE,
  PERIOD_GRADE_SCALE,
  TRAINEE_GUIDE_META,
  TRAINEE_GUIDE_PAGES,
  TRAINEE_GUIDE_SECTIONS,
  TRAINEE_OBLIGATIONS_LIST,
  TRAINEE_RIGHTS_LIST,
  TRAINEE_SERVICES_LIST
} from '../../data/traineeGuideData';

type GuideViewMode = 'structured' | 'pages_gallery';

export const TraineeGuideTab: React.FC = () => {
  const [viewMode, setViewMode] = useState<GuideViewMode>('structured');
  const [searchTerm, setSearchTerm] = useState('');
  const [activeSectionId, setActiveSectionId] = useState<string>('all');
  const [currentSlideIndex, setCurrentSlideIndex] = useState<number>(0);
  const [lightboxPageIndex, setLightboxPageIndex] = useState<number | null>(null);

  const filteredSections = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    return TRAINEE_GUIDE_SECTIONS.filter(sec => {
      if (activeSectionId !== 'all' && sec.id !== activeSectionId) return false;
      if (!q) return true;
      return (
        sec.title.toLowerCase().includes(q) ||
        sec.subtitle.toLowerCase().includes(q) ||
        (sec.highlights || []).some(h => h.toLowerCase().includes(q)) ||
        (sec.paragraphs || []).some(p => p.toLowerCase().includes(q)) ||
        (sec.bullets || []).some(b => b.toLowerCase().includes(q))
      );
    });
  }, [searchTerm, activeSectionId]);

  const currentSlide = TRAINEE_GUIDE_PAGES[currentSlideIndex] || TRAINEE_GUIDE_PAGES[0];

  const handlePrintGuide = () => {
    const cleanup = () => {
      document.body.classList.remove('printing-course-report');
      window.removeEventListener('afterprint', cleanup);
    };
    document.body.classList.add('printing-course-report');
    window.addEventListener('afterprint', cleanup);
    setTimeout(() => {
      window.print();
      setTimeout(cleanup, 1200);
    }, 60);
  };

  return (
    <div className="space-y-6 text-[#2C1D11]" dir="rtl">
      {/* Official Cover Banner & Actions */}
      <div className="relative rounded-3xl overflow-hidden border border-[#D8C7B5] bg-gradient-to-l from-[#2B180D] via-[#3E2718] to-[#52341F] text-[#FAF7F2] p-6 shadow-md">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-5">
          <div className="space-y-2 max-w-3xl">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[#FAF7F2]/15 border border-[#E2B77D]/40 text-[#E2B77D] text-xs font-bold">
              <GraduationCap className="w-4 h-4" />
              <span>المرجع النظامي والأكاديمي الكامل للمتدرب · 21 صفحة</span>
            </div>
            <h2 className="text-2xl sm:text-3xl font-black">
              دليل المتدرب — {TRAINEE_GUIDE_META.instituteName}
            </h2>
            <p className="text-xs sm:text-sm text-[#EAE0D5] leading-relaxed">
              {TRAINEE_GUIDE_META.yearsExperience} · يمنحك{' '}
              <strong className="text-[#E2B77D]">{TRAINEE_GUIDE_META.qualificationTitle}</strong>{' '}
              واعتماد{' '}
              <strong className="text-white">{TRAINEE_GUIDE_META.professionalClassification}</strong>
            </p>
            <div className="flex flex-wrap items-center gap-3 text-[11px] text-[#E2B77D] pt-1 font-bold">
              <span>«{TRAINEE_GUIDE_META.visionSlogan}»</span>
              <span>·</span>
              <span>مدير المعهد: {TRAINEE_GUIDE_META.directorName}</span>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            <a
              href={TRAINEE_GUIDE_META.pdfLocalUrl}
              download="دليل المتدرب - معهد أجا العالي للتدريب.pdf"
              className="px-4 py-2.5 rounded-xl bg-[#E2B77D] hover:bg-[#D5A362] text-[#2B180D] font-black text-xs inline-flex items-center gap-1.5 shadow-sm whitespace-nowrap"
            >
              <Download className="w-4 h-4" />
              <span>تحميل الدليل PDF</span>
            </a>

            <a
              href={TRAINEE_GUIDE_META.pdfDriveUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="px-3.5 py-2.5 rounded-xl bg-white/10 hover:bg-white/20 border border-white/25 text-white font-bold text-xs inline-flex items-center gap-1.5 whitespace-nowrap"
            >
              <ExternalLink className="w-3.5 h-3.5 text-[#E2B77D]" />
              <span>فتح في Drive</span>
            </a>

            <button
              type="button"
              onClick={handlePrintGuide}
              className="px-3.5 py-2.5 rounded-xl bg-white/10 hover:bg-white/20 border border-white/25 text-white font-bold text-xs inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
            >
              <Printer className="w-3.5 h-3.5 text-[#E2B77D]" />
              <span>طباعة الدليل</span>
            </button>
          </div>
        </div>
      </div>

      {/* 4 Critical Rules Quick Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="p-4 rounded-2xl bg-[#FDF0EE] border border-[#F2C4BE] space-y-1">
          <div className="flex items-center justify-between text-xs font-black text-[#A24838]">
            <span>الانتظام والغياب</span>
            <AlertTriangle className="w-4 h-4" />
          </div>
          <div className="text-lg font-black text-[#2B180D]">10% إشعار · 25% حرمان</div>
          <p className="text-[11px] text-[#6B3A32]">
            تجاوز 25% غياب يؤدي للحرمان من اختبار الفترة ورصد تقدير راسب (هـ).
          </p>
        </div>

        <div className="p-4 rounded-2xl bg-[#FAF7F2] border border-[#DDD0C0] space-y-1">
          <div className="flex items-center justify-between text-xs font-black text-[#8A5832]">
            <span>الإنذار الأكاديمي</span>
            <Scale className="w-4 h-4" />
          </div>
          <div className="text-lg font-black text-[#2B180D]">أقل من 2.00 / 5.00</div>
          <p className="text-[11px] text-[#6B5344]">
            يُوجّه إنذار أكاديمي عند انخفاض المعدل التراكمي عن 2.00 في أي فترة.
          </p>
        </div>

        <div className="p-4 rounded-2xl bg-[#EBF3EC] border border-[#C5DEC9] space-y-1">
          <div className="flex items-center justify-between text-xs font-black text-[#3A5A40]">
            <span>توزيع درجات المقرر</span>
            <Award className="w-4 h-4" />
          </div>
          <div className="text-lg font-black text-[#2B180D]">40% فترة + 60% اختبار</div>
          <p className="text-[11px] text-[#2C4A32]">
            درجة النجاح المطلوبة لاجتياز أي مقرر تدريبي هي 60% فأعلى.
          </p>
        </div>

        <div className="p-4 rounded-2xl bg-[#E8F1F5] border border-[#C4DBE6] space-y-1">
          <div className="flex items-center justify-between text-xs font-black text-[#2C4F6B]">
            <span>الاختبار الشامل والتخرج</span>
            <ShieldCheck className="w-4 h-4" />
          </div>
          <div className="text-lg font-black text-[#2B180D]">70% شامل + 30% تراكمي</div>
          <p className="text-[11px] text-[#2C4F6B]">
            يُشترط 60% بالاختبار الشامل ومعدل ≥ 2.00 مع سقف معادلة 30%.
          </p>
        </div>
      </div>

      {/* Mode Switcher + Search */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 bg-[#FAF7F2] border border-[#DDD0C0] rounded-2xl p-3">
        <div className="flex p-1 bg-[#EDE3D6] rounded-xl gap-1">
          <button
            type="button"
            onClick={() => setViewMode('structured')}
            className={`px-4 py-2 rounded-lg text-xs font-black inline-flex items-center gap-1.5 cursor-pointer transition-all ${
              viewMode === 'structured'
                ? 'bg-[#3E2718] text-[#FAF7F2] shadow-xs'
                : 'text-[#4B3425] hover:bg-white/70'
            }`}
          >
            <BookOpen className="w-3.5 h-3.5 text-[#E2B77D]" />
            <span>العرض التفاعلي والأبواب (8 أبواب)</span>
          </button>

          <button
            type="button"
            onClick={() => setViewMode('pages_gallery')}
            className={`px-4 py-2 rounded-lg text-xs font-black inline-flex items-center gap-1.5 cursor-pointer transition-all ${
              viewMode === 'pages_gallery'
                ? 'bg-[#3E2718] text-[#FAF7F2] shadow-xs'
                : 'text-[#4B3425] hover:bg-white/70'
            }`}
          >
            <ImageIcon className="w-3.5 h-3.5 text-[#E2B77D]" />
            <span>استعراض النسخة المصورة (21 صفحة)</span>
          </button>
        </div>

        {viewMode === 'structured' && (
          <div className="relative flex-1 max-w-md">
            <Search className="w-4 h-4 text-[#8A7363] absolute right-3 top-2.5" />
            <input
              type="text"
              value={searchTerm}
              onChange={e => setSearchTerm(e.target.value)}
              placeholder="ابحث داخل دليل المتدرب (الغياب، المعادلة، الاختبار الشامل، الحقوق...)"
              className="w-full pl-3 pr-9 py-2 bg-white border border-[#D8C7B5] rounded-xl text-xs text-[#2B180D] focus:outline-none focus:border-[#8A5832]"
            />
          </div>
        )}
      </div>

      {/* ================= VIEW 1: STRUCTURED INTERACTIVE GUIDE ================= */}
      {viewMode === 'structured' && (
        <div className="print-course-report-sheet space-y-6">
          {/* Chapter Pill Filter Strip */}
          <div className="flex flex-wrap gap-1.5 print:hidden">
            <button
              type="button"
              onClick={() => setActiveSectionId('all')}
              className={`px-3 py-1.5 rounded-xl text-xs font-bold cursor-pointer border ${
                activeSectionId === 'all'
                  ? 'bg-[#3E2718] border-[#3E2718] text-[#FAF7F2]'
                  : 'bg-white border-[#DDD0C0] text-[#4B3425] hover:border-[#8A5832]'
              }`}
            >
              جميع الأبواب (8)
            </button>
            {TRAINEE_GUIDE_SECTIONS.map(sec => (
              <button
                key={sec.id}
                type="button"
                onClick={() => setActiveSectionId(sec.id)}
                className={`px-3 py-1.5 rounded-xl text-xs font-bold cursor-pointer border ${
                  activeSectionId === sec.id
                    ? 'bg-[#8A5832] border-[#8A5832] text-white'
                    : 'bg-white border-[#DDD0C0] text-[#4B3425] hover:border-[#8A5832]'
                }`}
              >
                {sec.number}. {sec.title.split('·')[0].trim()}
              </button>
            ))}
          </div>

          {filteredSections.length === 0 ? (
            <div className="py-12 text-center bg-white border border-[#DDD0C0] rounded-3xl text-xs text-[#7A6354]">
              <BookOpen className="w-10 h-10 mx-auto mb-2 text-[#C4B19F]" />
              <p className="font-bold text-sm text-[#2B180D]">لم يتم العثور على نتائج مطابقة لبحثك</p>
            </div>
          ) : (
            <div className="space-y-5">
              {filteredSections.map(sec => (
                <article
                  key={sec.id}
                  className="bg-white border border-[#DDD0C0] rounded-3xl p-5 sm:p-6 shadow-xs space-y-4 print-avoid-break"
                >
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-3 border-b border-[#EFE6DC]">
                    <div className="flex items-start gap-3">
                      <span className="w-9 h-9 rounded-xl bg-[#3E2718] text-[#E2B77D] font-black text-sm flex items-center justify-center shrink-0">
                        {sec.number}
                      </span>
                      <div>
                        <h3 className="text-base sm:text-lg font-black text-[#2B180D]">
                          {sec.title}
                        </h3>
                        <p className="text-xs text-[#6B5344]">{sec.subtitle}</p>
                      </div>
                    </div>
                    <span className="text-[11px] font-bold px-3 py-1 rounded-full bg-[#FAF0E4] text-[#8A5832] border border-[#E0CEBA] shrink-0 self-start sm:self-center">
                      {sec.pageRefs}
                    </span>
                  </div>

                  {sec.paragraphs && sec.paragraphs.length > 0 && (
                    <div className="space-y-2.5 text-xs sm:text-sm text-[#3E2718] leading-relaxed">
                      {sec.paragraphs.map((p, idx) => (
                        <p key={idx} className="p-3.5 rounded-2xl bg-[#FAF7F2] border border-[#EFE6DC]">
                          {p}
                        </p>
                      ))}
                    </div>
                  )}

                  {sec.highlights && sec.highlights.length > 0 && (
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
                      {sec.highlights.map((hl, idx) => (
                        <div
                          key={idx}
                          className="p-3 rounded-xl bg-[#EBF3EC]/70 border border-[#C5DEC9] text-xs font-bold text-[#2C4A32] flex items-start gap-2"
                        >
                          <CheckCircle2 className="w-4 h-4 text-[#3A5A40] shrink-0 mt-0.5" />
                          <span>{hl}</span>
                        </div>
                      ))}
                    </div>
                  )}

                  {sec.bullets && sec.bullets.length > 0 && (
                    <ul className="space-y-2 text-xs sm:text-sm text-[#2B180D]">
                      {sec.bullets.map((b, idx) => (
                        <li
                          key={idx}
                          className="p-3 rounded-xl bg-[#FAF7F2]/80 border border-[#E6DACD] flex items-start gap-2 leading-relaxed"
                        >
                          <span className="w-1.5 h-1.5 rounded-full bg-[#8A5832] shrink-0 mt-2" />
                          <span>{b}</span>
                        </li>
                      ))}
                    </ul>
                  )}

                  {/* Special Visual Breakdown for Services, Rights & Obligations (Section 03) */}
                  {sec.id === 'services-rights-duties' && (
                    <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 pt-2">
                      <div className="p-4 rounded-2xl bg-[#FAF7F2] border border-[#E0D5C7] space-y-2.5">
                        <h4 className="font-black text-xs text-[#8A5832] flex items-center gap-1.5">
                          <Sparkles className="w-4 h-4" />
                          <span>الخدمات المقدمة للمتدرب (8 خدمات)</span>
                        </h4>
                        <ul className="space-y-1.5 text-xs text-[#2B180D]">
                          {TRAINEE_SERVICES_LIST.map((srv, i) => (
                            <li key={i} className="flex items-start gap-1.5">
                              <span className="font-mono font-bold text-[#8A5832]">0{i + 1}.</span>
                              <span>{srv}</span>
                            </li>
                          ))}
                        </ul>
                      </div>

                      <div className="p-4 rounded-2xl bg-[#EBF3EC]/60 border border-[#C5DEC9] space-y-2.5">
                        <h4 className="font-black text-xs text-[#3A5A40] flex items-center gap-1.5">
                          <HeartHandshake className="w-4 h-4" />
                          <span>حقوق المتدرب المكفولة (9 حقوق)</span>
                        </h4>
                        <ul className="space-y-1.5 text-xs text-[#2C4A32]">
                          {TRAINEE_RIGHTS_LIST.map((r, i) => (
                            <li key={i} className="flex items-start gap-1.5">
                              <CheckCircle2 className="w-3.5 h-3.5 text-[#3A5A40] shrink-0 mt-0.5" />
                              <span>{r}</span>
                            </li>
                          ))}
                        </ul>
                      </div>

                      <div className="p-4 rounded-2xl bg-[#FAF0E4]/70 border border-[#E0CEBA] space-y-2.5">
                        <h4 className="font-black text-xs text-[#3E2718] flex items-center gap-1.5">
                          <FileText className="w-4 h-4 text-[#8A5832]" />
                          <span>واجبات المتدرب النظامية (7 واجبات)</span>
                        </h4>
                        <ul className="space-y-1.5 text-xs text-[#3E2718]">
                          {TRAINEE_OBLIGATIONS_LIST.map((ob, i) => (
                            <li key={i} className="flex items-start gap-1.5">
                              <span className="font-mono font-bold text-[#8A5832]">•</span>
                              <span>{ob}</span>
                            </li>
                          ))}
                        </ul>
                      </div>
                    </div>
                  )}

                  {/* Special Visual Grading Scales Table (Section 07) */}
                  {sec.id === 'period-exams-and-grading' && (
                    <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 pt-2">
                      <div className="lg:col-span-2 overflow-x-auto border border-[#E0D5C7] rounded-2xl">
                        <div className="bg-[#FAF7F2] px-4 py-2.5 border-b border-[#E0D5C7] font-black text-xs text-[#2B180D]">
                          جدول التقديرات والأوزان لاختبارات الفترة التدريبية (من 5.00)
                        </div>
                        <table className="w-full text-right border-collapse text-xs">
                          <thead>
                            <tr className="bg-[#FAF7F2]/60 border-b border-[#E6DACD] text-[11px] font-bold text-[#6D5545]">
                              <th className="py-2 px-3">الدرجة المئوية</th>
                              <th className="py-2 px-3">التقدير بالعربي</th>
                              <th className="py-2 px-3">التقدير بالإنجليزي</th>
                              <th className="py-2 px-2 text-center">الرمز</th>
                              <th className="py-2 px-2 text-center">Weight</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-[#EFE6DC]">
                            {PERIOD_GRADE_SCALE.map((row, idx) => (
                              <tr key={idx} className="hover:bg-[#FAF7F2]/60">
                                <td className="py-1.5 px-3 font-bold tabular-nums">{row.range}</td>
                                <td className="py-1.5 px-3 font-bold text-[#2B180D]">{row.arLabel}</td>
                                <td className="py-1.5 px-3 text-[#6B5344]">{row.enLabel}</td>
                                <td className="py-1.5 px-2 text-center font-black text-[#8A5832]">
                                  {row.arSymbol} / {row.enSymbol}
                                </td>
                                <td className="py-1.5 px-2 text-center font-mono font-bold text-[#3A5A40]">
                                  {row.weight}
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>

                      <div className="border border-[#E0D5C7] rounded-2xl overflow-hidden flex flex-col justify-between">
                        <div>
                          <div className="bg-[#3E2718] text-[#FAF7F2] px-4 py-2.5 font-black text-xs">
                            التقدير العام للاختبار الشامل
                          </div>
                          <div className="divide-y divide-[#EFE6DC] text-xs">
                            {COMPREHENSIVE_GRADE_SCALE.map((row, idx) => (
                              <div key={idx} className="p-3 flex items-center justify-between gap-2">
                                <div>
                                  <div className="font-bold text-[#2B180D]">{row.arLabel}</div>
                                  <div className="text-[11px] text-[#7A6354]">{row.enLabel}</div>
                                </div>
                                <span className="font-bold text-[#8A5832] tabular-nums">{row.range}</span>
                              </div>
                            ))}
                          </div>
                        </div>
                        <div className="p-3 bg-[#FAF7F2] border-t border-[#E6DACD] text-[11px] text-[#4B3425]">
                          <strong>المجموع الكلي:</strong> 70% الاختبار الشامل + 30% المعدل التراكمي.
                        </div>
                      </div>
                    </div>
                  )}

                  {sec.warningNote && (
                    <div className="p-3.5 rounded-2xl bg-[#FDF0EE] border border-[#F2C4BE] text-xs font-bold text-[#8E3528] flex items-center gap-2">
                      <Info className="w-4 h-4 text-[#A24838] shrink-0" />
                      <span>{sec.warningNote}</span>
                    </div>
                  )}
                </article>
              ))}
            </div>
          )}

          {/* Official Institute Contact Card */}
          <div className="p-5 rounded-3xl bg-[#FAF7F2] border border-[#DDD0C0] flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="space-y-1">
              <div className="font-black text-sm text-[#2B180D]">
                التواصل مع الإرشاد التدريبي وشؤون المتدربين — {TRAINEE_GUIDE_META.instituteName}
              </div>
              <p className="text-xs text-[#6B5344]">
                للاستفسار عن الجداول، المعادلات، الأعذار الطبية، أو الشكاوى والمقترحات عبر القنوات الرسمية:
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-3 text-xs font-bold">
              <span className="px-3.5 py-2 rounded-xl bg-white border border-[#D8C7B5] inline-flex items-center gap-1.5 text-[#3E2718]">
                <Phone className="w-3.5 h-3.5 text-[#8A5832]" />
                <span dir="ltr">{TRAINEE_GUIDE_META.phone}</span>
              </span>
              <span className="px-3.5 py-2 rounded-xl bg-white border border-[#D8C7B5] inline-flex items-center gap-1.5 text-[#3E2718]">
                <Mail className="w-3.5 h-3.5 text-[#3A5A40]" />
                <span>{TRAINEE_GUIDE_META.email}</span>
              </span>
            </div>
          </div>
        </div>
      )}

      {/* ================= VIEW 2: 21-PAGE VISUAL PDF SLIDE GALLERY ================= */}
      {viewMode === 'pages_gallery' && (
        <div className="bg-white border border-[#DDD0C0] rounded-3xl p-5 space-y-5 shadow-xs">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-[#EFE6DC]">
            <div>
              <h3 className="font-black text-base text-[#2B180D]">
                صفحات دليل المتدرب المصورة ({currentSlide.pageNumber} من {TRAINEE_GUIDE_PAGES.length})
              </h3>
              <p className="text-xs text-[#6B5344]">{currentSlide.caption}</p>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={currentSlideIndex <= 0}
                onClick={() => setCurrentSlideIndex(i => Math.max(0, i - 1))}
                className="px-3 py-1.5 rounded-xl bg-[#FAF7F2] border border-[#D8C7B5] font-bold text-xs inline-flex items-center gap-1 disabled:opacity-40 cursor-pointer"
              >
                <ChevronRight className="w-4 h-4" />
                <span>السابقة</span>
              </button>
              <button
                type="button"
                disabled={currentSlideIndex >= TRAINEE_GUIDE_PAGES.length - 1}
                onClick={() =>
                  setCurrentSlideIndex(i => Math.min(TRAINEE_GUIDE_PAGES.length - 1, i + 1))
                }
                className="px-3 py-1.5 rounded-xl bg-[#3E2718] text-[#FAF7F2] font-bold text-xs inline-flex items-center gap-1 disabled:opacity-40 cursor-pointer"
              >
                <span>التالية</span>
                <ChevronLeft className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => setLightboxPageIndex(currentSlideIndex)}
                className="p-2 rounded-xl bg-[#FAF0E4] border border-[#E0CEBA] text-[#8A5832] cursor-pointer"
                title="تكبير الصفحة"
              >
                <Maximize2 className="w-4 h-4" />
              </button>
            </div>
          </div>

          <div className="bg-[#FAF7F2] border border-[#E6DACD] rounded-2xl p-3 flex justify-center">
            <img
              src={currentSlide.imageUrl}
              alt={currentSlide.caption}
              onClick={() => setLightboxPageIndex(currentSlideIndex)}
              className="max-h-[620px] w-auto rounded-xl border border-[#DDD0C0] shadow-sm cursor-zoom-in"
            />
          </div>

          {/* 21 Pages Thumbnail Grid */}
          <div className="space-y-2">
            <div className="text-xs font-black text-[#4B3425]">الانتقال السريع بين صفحات الدليل (1 – 21)</div>
            <div className="grid grid-cols-3 sm:grid-cols-7 lg:grid-cols-11 gap-2">
              {TRAINEE_GUIDE_PAGES.map((page, idx) => (
                <button
                  key={page.pageNumber}
                  type="button"
                  onClick={() => setCurrentSlideIndex(idx)}
                  className={`p-1.5 rounded-xl border text-center cursor-pointer transition-all ${
                    idx === currentSlideIndex
                      ? 'bg-[#3E2718] border-[#8A5832] text-[#E2B77D] shadow-xs'
                      : 'bg-[#FAF7F2] border-[#E0D5C7] hover:border-[#8A5832] text-[#4B3425]'
                  }`}
                >
                  <img
                    src={page.imageUrl}
                    alt={page.caption}
                    className="w-full h-14 object-cover rounded-lg mb-1"
                    loading="lazy"
                  />
                  <div className="text-[10px] font-black tabular-nums">ص {page.pageNumber}</div>
                </button>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Fullscreen Lightbox Modal */}
      {lightboxPageIndex !== null && TRAINEE_GUIDE_PAGES[lightboxPageIndex] && (
        <div
          className="fixed inset-0 z-50 bg-black/85 backdrop-blur-xs flex flex-col items-center justify-center p-4"
          dir="rtl"
        >
          <div className="max-w-4xl w-full flex items-center justify-between text-white mb-3 text-xs">
            <div className="font-bold">
              صفحة {TRAINEE_GUIDE_PAGES[lightboxPageIndex].pageNumber} / {TRAINEE_GUIDE_PAGES.length} —{' '}
              {TRAINEE_GUIDE_PAGES[lightboxPageIndex].caption}
            </div>
            <button
              type="button"
              onClick={() => setLightboxPageIndex(null)}
              className="p-2 rounded-xl bg-white/15 hover:bg-white/25 cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
          <img
            src={TRAINEE_GUIDE_PAGES[lightboxPageIndex].imageUrl}
            alt={TRAINEE_GUIDE_PAGES[lightboxPageIndex].caption}
            className="max-h-[82vh] w-auto rounded-2xl shadow-2xl border border-white/20"
          />
          <div className="flex items-center gap-3 mt-3">
            <button
              type="button"
              disabled={lightboxPageIndex <= 0}
              onClick={() => setLightboxPageIndex(i => (i !== null ? Math.max(0, i - 1) : 0))}
              className="px-4 py-2 rounded-xl bg-white/15 hover:bg-white/25 text-white text-xs font-bold disabled:opacity-40 cursor-pointer"
            >
              الصفحة السابقة
            </button>
            <button
              type="button"
              disabled={lightboxPageIndex >= TRAINEE_GUIDE_PAGES.length - 1}
              onClick={() =>
                setLightboxPageIndex(i =>
                  i !== null ? Math.min(TRAINEE_GUIDE_PAGES.length - 1, i + 1) : 0
                )
              }
              className="px-4 py-2 rounded-xl bg-[#E2B77D] text-[#2B180D] text-xs font-black disabled:opacity-40 cursor-pointer"
            >
              الصفحة التالية
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
