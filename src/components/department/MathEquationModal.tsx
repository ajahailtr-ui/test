import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Calculator,
  Check,
  Divide,
  Eraser,
  FunctionSquare,
  Plus,
  Sigma,
  X
} from 'lucide-react';
import {
  renderKatexToHtml,
  safeEvaluateArithmetic
} from '../../utils/mathRenderer';

interface MathEquationModalProps {
  isOpen: boolean;
  targetLabel: string;
  initialLatex?: string;
  defaultDisplayMode?: 'inline' | 'block';
  onClose: () => void;
  onInsert: (formattedLatex: string) => void;
}

interface SymbolItem {
  label: string;
  latex: string;
  previewLatex: string;
  cursorOffsetBack?: number;
}

const ARITHMETIC_SYMBOLS: SymbolItem[] = [
  { label: 'جمع', latex: ' + ', previewLatex: '+' },
  { label: 'طرح', latex: ' - ', previewLatex: '-' },
  { label: 'ضرب', latex: ' \\times ', previewLatex: '\\times' },
  { label: 'قسمة', latex: ' \\div ', previewLatex: '\\div' },
  { label: 'يساوي', latex: ' = ', previewLatex: '=' },
  { label: 'لا يساوي', latex: ' \\neq ', previewLatex: '\\neq' },
  { label: 'يساوي تقريباً', latex: ' \\approx ', previewLatex: '\\approx' },
  { label: 'موجب/سالب', latex: ' \\pm ', previewLatex: '\\pm' },
  { label: 'نقطة ضرب', latex: ' \\cdot ', previewLatex: 'a \\cdot b' },
  { label: 'أصغر أو يساوي', latex: ' \\le ', previewLatex: '\\le' },
  { label: 'أكبر أو يساوي', latex: ' \\ge ', previewLatex: '\\ge' },
  { label: 'أصغر من', latex: ' < ', previewLatex: '<' },
  { label: 'أكبر من', latex: ' > ', previewLatex: '>' },
  { label: 'نسبة مئوية', latex: '\\%', previewLatex: '\\%' },
  { label: 'أقواس دائرية', latex: '\\left(  \\right)', previewLatex: '(x)', cursorOffsetBack: 8 },
  { label: 'أقواس مربعة', latex: '\\left[  \\right]', previewLatex: '[x]', cursorOffsetBack: 8 }
];

const STRUCTURE_SYMBOLS: SymbolItem[] = [
  { label: 'كسر اعتيادي', latex: '\\frac{a}{b}', previewLatex: '\\frac{a}{b}' },
  { label: 'تربيع', latex: '^{2}', previewLatex: 'x^{2}' },
  { label: 'أس مرفوع', latex: '^{n}', previewLatex: 'x^{n}' },
  { label: 'دليل سفلي', latex: '_{1}', previewLatex: 'x_{1}' },
  { label: 'جذر تربيعي', latex: '\\sqrt{x}', previewLatex: '\\sqrt{x}' },
  { label: 'جذر نوني', latex: '\\sqrt[n]{x}', previewLatex: '\\sqrt[n]{x}' },
  { label: 'قيمة مطلقة', latex: '\\left| x \\right|', previewLatex: '|x|' },
  { label: 'لوغاريتم عشري', latex: '\\log_{10}(x)', previewLatex: '\\log_{10}(x)' },
  { label: 'لوغاريتم طبيعي', latex: '\\ln(x)', previewLatex: '\\ln(x)' }
];

const ENGINEERING_SYMBOLS: SymbolItem[] = [
  { label: 'باي', latex: '\\pi', previewLatex: '\\pi' },
  { label: 'ثيتا', latex: '\\theta', previewLatex: '\\theta' },
  { label: 'ألفا', latex: '\\alpha', previewLatex: '\\alpha' },
  { label: 'بيتا', latex: '\\beta', previewLatex: '\\beta' },
  { label: 'دلتا', latex: '\\Delta', previewLatex: '\\Delta' },
  { label: 'سيجما (إجهاد)', latex: '\\sigma', previewLatex: '\\sigma' },
  { label: 'أوم', latex: '\\Omega', previewLatex: '\\Omega' },
  { label: 'مايكرو', latex: '\\mu', previewLatex: '\\mu' },
  { label: 'درجة زاوية', latex: '^{\\circ}', previewLatex: '90^{\\circ}' },
  { label: 'جيب الزاوية', latex: '\\sin(\\theta)', previewLatex: '\\sin\\theta' },
  { label: 'جيب التمام', latex: '\\cos(\\theta)', previewLatex: '\\cos\\theta' },
  { label: 'ظل الزاوية', latex: '\\tan(\\theta)', previewLatex: '\\tan\\theta' },
  { label: 'مجموع', latex: '\\sum_{i=1}^{n} x_i', previewLatex: '\\sum_{i=1}^{n}' },
  { label: 'تكامل محدد', latex: '\\int_{a}^{b} f(x)\\,dx', previewLatex: '\\int_{a}^{b}' },
  { label: 'نهاية', latex: '\\lim_{x \\to 0} ', previewLatex: '\\lim_{x\\to 0}' },
  { label: 'متجه', latex: '\\vec{F}', previewLatex: '\\vec{F}' },
  {
    label: 'مصفوفة 2×2',
    latex: '\\begin{pmatrix} a & b \\\\ c & d \\end{pmatrix}',
    previewLatex: '\\begin{pmatrix} a & b \\\\ c & d \\end{pmatrix}'
  }
];

const READY_TEMPLATES: Array<{ title: string; category: string; latex: string }> = [
  {
    title: 'عملية كسور حسابية',
    category: 'حساب',
    latex: '\\frac{3}{4} + \\frac{1}{2} = \\frac{5}{4}'
  },
  {
    title: 'القانون العام للمعادلة التربيعية',
    category: 'جبر',
    latex: 'x = \\frac{-b \\pm \\sqrt{b^2 - 4ac}}{2a}'
  },
  {
    title: 'نظرية فيثاغورس',
    category: 'هندسة',
    latex: 'c = \\sqrt{a^2 + b^2}'
  },
  {
    title: 'إجهاد الانحناء الإنشائي',
    category: 'مدني',
    latex: '\\sigma = \\frac{M \\cdot y}{I}'
  },
  {
    title: 'أقصى عزم انحناء لكمرة بسيطة',
    category: 'مدني',
    latex: 'M_{\\max} = \\frac{w \\cdot L^2}{8}'
  },
  {
    title: 'المسافة الأفقية بالتوتال ستيشن',
    category: 'مساحة',
    latex: 'D = K \\cdot S \\cdot \\cos^2(\\alpha)'
  },
  {
    title: 'قانون أوم للجهد والتيار',
    category: 'أجهزة طبية',
    latex: 'V = I \\times R'
  },
  {
    title: 'المقاومة المكافئة على التوازي',
    category: 'أجهزة طبية',
    latex: '\\frac{1}{R_{eq}} = \\frac{1}{R_1} + \\frac{1}{R_2}'
  },
  {
    title: 'مساحة الدائرة',
    category: 'هندسة',
    latex: 'A = \\pi r^2'
  },
  {
    title: 'المتوسط الحسابي',
    category: 'إحصاء',
    latex: '\\bar{x} = \\frac{\\sum_{i=1}^{n} x_i}{n}'
  }
];

export const MathEquationModal: React.FC<MathEquationModalProps> = ({
  isOpen,
  targetLabel,
  initialLatex = '',
  defaultDisplayMode = 'inline',
  onClose,
  onInsert
}) => {
  const [activeTab, setActiveTab] = useState<'symbols' | 'calculator' | 'templates'>('symbols');
  const [latex, setLatex] = useState(initialLatex);
  const [displayMode, setDisplayMode] = useState<'inline' | 'block'>(defaultDisplayMode);

  // Quick arithmetic & fraction builder states
  const [arithExpr, setArithExpr] = useState('');
  const [fracNum, setFracNum] = useState('');
  const [fracDen, setFracDen] = useState('');

  const inputRef = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    if (isOpen) {
      setLatex(initialLatex);
      setDisplayMode(defaultDisplayMode);
      setActiveTab('symbols');
      setArithExpr('');
      setFracNum('');
      setFracDen('');
    }
  }, [isOpen, initialLatex, defaultDisplayMode, targetLabel]);

  const preview = useMemo(
    () => renderKatexToHtml(latex, displayMode === 'block'),
    [latex, displayMode]
  );

  const arithResult = useMemo(
    () => (arithExpr.trim() ? safeEvaluateArithmetic(arithExpr) : null),
    [arithExpr]
  );

  if (!isOpen) return null;

  const insertSnippetAtCursor = (snippet: string, cursorOffsetBack = 0) => {
    const el = inputRef.current;
    if (!el) {
      setLatex(prev => prev + snippet);
      return;
    }

    const start = el.selectionStart ?? latex.length;
    const end = el.selectionEnd ?? latex.length;
    const nextValue = latex.slice(0, start) + snippet + latex.slice(end);
    setLatex(nextValue);

    requestAnimationFrame(() => {
      el.focus();
      const targetPos = Math.max(0, start + snippet.length - cursorOffsetBack);
      el.setSelectionRange(targetPos, targetPos);
    });
  };

  const handleInsertFraction = () => {
    const num = fracNum.trim() || '1';
    const den = fracDen.trim() || '2';
    insertSnippetAtCursor(`\\frac{${num}}{${den}}`);
    setFracNum('');
    setFracDen('');
  };

  const handleApplyArithmetic = (includeResult: boolean) => {
    if (!arithResult?.ok) return;
    const snippet = includeResult
      ? arithResult.latexWithResult || ''
      : arithResult.latexExpression || '';
    if (snippet) {
      insertSnippetAtCursor(snippet);
      setActiveTab('symbols');
    }
  };

  const handleConfirmInsert = () => {
    const cleaned = latex.trim();
    if (!cleaned) return;
    const wrapped = displayMode === 'block' ? `$$${cleaned}$$` : `$${cleaned}$`;
    onInsert(wrapped);
  };

  const renderSymbolGrid = (items: SymbolItem[]) => (
    <div className="grid grid-cols-3 sm:grid-cols-4 md:grid-cols-6 gap-2">
      {items.map(item => {
        const { html } = renderKatexToHtml(item.previewLatex, false);
        return (
          <button
            key={item.label + item.latex}
            type="button"
            onClick={() => insertSnippetAtCursor(item.latex, item.cursorOffsetBack || 0)}
            className="p-2 rounded-xl bg-white hover:bg-[#EFE4D6] border border-[#DDD0C0] hover:border-[#8A5832] flex flex-col items-center justify-center gap-1 transition-colors cursor-pointer min-h-[56px]"
            title={item.label}
          >
            <span
              dir="ltr"
              className="text-sm text-[#2B180D] math-inline"
              dangerouslySetInnerHTML={{ __html: html }}
            />
            <span className="text-[10px] text-[#7A6354] font-semibold truncate max-w-full">
              {item.label}
            </span>
          </button>
        );
      })}
    </div>
  );

  return (
    <div
      className="fixed inset-0 z-[65] bg-[#2B180D]/75 backdrop-blur-sm flex items-center justify-center p-3 sm:p-5 overflow-y-auto"
      dir="rtl"
      onClick={onClose}
    >
      <div
        className="bg-[#FAF7F2] border border-[#DDD0C0] rounded-3xl max-w-3xl w-full p-5 sm:p-6 shadow-2xl my-4 space-y-4 text-[#2C1D11]"
        onClick={e => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between pb-3 border-b border-[#E6DACD]">
          <div className="flex items-center gap-2.5">
            <div className="p-2 rounded-xl bg-[#EFE4D6] text-[#8A5832]">
              <Sigma className="w-5 h-5" />
            </div>
            <div>
              <h4 className="text-sm sm:text-base font-bold text-[#2B180D]">
                مصمم المعادلات الرياضية والعمليات الحسابية
              </h4>
              <p className="text-[11px] text-[#7A6354]">
                سيتم الإدراج في: <strong className="text-[#8A5832]">{targetLabel}</strong>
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

        {/* Live Visual Preview Box */}
        <div className="p-4 rounded-2xl bg-white border border-[#D8C7B5] space-y-2">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-[11px] font-bold text-[#5C4535]">
              المعاينة المباشرة للمعادلة كما ستظهر للمتدرب:
            </span>

            <div className="flex items-center gap-1 p-0.5 bg-[#EFE4D6] rounded-lg border border-[#D8C7B5]">
              <button
                type="button"
                onClick={() => setDisplayMode('inline')}
                className={`px-2.5 py-1 rounded-md text-[10px] font-bold cursor-pointer transition-colors ${
                  displayMode === 'inline'
                    ? 'bg-[#3E2718] text-white'
                    : 'text-[#6D5545] hover:text-[#2B180D]'
                }`}
              >
                داخل السطر ($...$)
              </button>
              <button
                type="button"
                onClick={() => setDisplayMode('block')}
                className={`px-2.5 py-1 rounded-md text-[10px] font-bold cursor-pointer transition-colors ${
                  displayMode === 'block'
                    ? 'bg-[#3E2718] text-white'
                    : 'text-[#6D5545] hover:text-[#2B180D]'
                }`}
              >
                سطر مستقل ($$...$$)
              </button>
            </div>
          </div>

          <div
            dir="ltr"
            className="min-h-[64px] rounded-xl bg-[#FAF7F2] border border-[#E6DACD] px-4 py-3 flex items-center justify-center overflow-x-auto"
          >
            {latex.trim() ? (
              <div
                className="text-lg text-[#2B180D]"
                dangerouslySetInnerHTML={{ __html: preview.html }}
              />
            ) : (
              <span dir="rtl" className="text-xs text-[#9C8A7C]">
                اختر رموزاً أو قالباً من الأسفل أو اكتب الصيغة الرياضية للمعاينة الفورية...
              </span>
            )}
          </div>

          {!preview.isValid && latex.trim() && (
            <div className="text-[11px] text-rose-700 font-semibold">
              تحقق من إغلاق الأقواس أو صيغة الرمز الرياضي (تأكد من توازن &#123; &#125;).
            </div>
          )}
        </div>

        {/* Editable LaTeX Source Bar */}
        <div className="space-y-1.5">
          <div className="flex items-center justify-between">
            <label className="text-xs font-bold text-[#4B3425]">
              صيغة المعادلة أو العملية (يمكنك التعديل والكتابة مباشرة بالأرقام والمتغيرات):
            </label>
            {latex && (
              <button
                type="button"
                onClick={() => setLatex('')}
                className="text-[11px] text-rose-700 hover:text-rose-900 font-bold flex items-center gap-1 cursor-pointer"
              >
                <Eraser className="w-3.5 h-3.5" />
                <span>مسح</span>
              </button>
            )}
          </div>
          <textarea
            ref={inputRef}
            dir="ltr"
            rows={2}
            value={latex}
            onChange={e => setLatex(e.target.value)}
            placeholder="مثال: \frac{3x + 5}{2} = 10  أو  12 \times 5 \div 3 = 20"
            className="w-full px-3.5 py-2.5 bg-white border border-[#D8C7B5] rounded-xl text-sm font-mono text-[#2B180D] focus:outline-none focus:border-[#8A5832]"
          />
        </div>

        {/* Tool Tabs */}
        <div className="flex p-1 bg-[#EDE3D6] rounded-xl border border-[#DDD0C0] text-xs font-bold">
          <button
            type="button"
            onClick={() => setActiveTab('symbols')}
            className={`flex-1 py-2 rounded-lg flex items-center justify-center gap-1.5 cursor-pointer transition-colors ${
              activeTab === 'symbols'
                ? 'bg-[#3E2718] text-white'
                : 'text-[#6D5545] hover:text-[#2B180D]'
            }`}
          >
            <FunctionSquare className="w-3.5 h-3.5" />
            <span>لوحة الرموز والعمليات</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('calculator')}
            className={`flex-1 py-2 rounded-lg flex items-center justify-center gap-1.5 cursor-pointer transition-colors ${
              activeTab === 'calculator'
                ? 'bg-[#3E2718] text-white'
                : 'text-[#6D5545] hover:text-[#2B180D]'
            }`}
          >
            <Calculator className="w-3.5 h-3.5" />
            <span>حاسبة العمليات والكسور</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('templates')}
            className={`flex-1 py-2 rounded-lg flex items-center justify-center gap-1.5 cursor-pointer transition-colors ${
              activeTab === 'templates'
                ? 'bg-[#3E2718] text-white'
                : 'text-[#6D5545] hover:text-[#2B180D]'
            }`}
          >
            <Sigma className="w-3.5 h-3.5" />
            <span>قوالب هندسية جاهزة</span>
          </button>
        </div>

        {/* Tab Contents */}
        <div className="max-h-64 overflow-y-auto pr-1 space-y-4">
          {activeTab === 'symbols' && (
            <div className="space-y-4">
              <div>
                <div className="text-[11px] font-bold text-[#5C4535] mb-2">
                  العمليات الحسابية والمقارنات الأساسية:
                </div>
                {renderSymbolGrid(ARITHMETIC_SYMBOLS)}
              </div>

              <div>
                <div className="text-[11px] font-bold text-[#5C4535] mb-2">
                  الكسور والأسس والجذور واللوغاريتمات:
                </div>
                {renderSymbolGrid(STRUCTURE_SYMBOLS)}
              </div>

              <div>
                <div className="text-[11px] font-bold text-[#5C4535] mb-2">
                  الرموز الهندسية والمثلثات والتفاضل والمصفوفات:
                </div>
                {renderSymbolGrid(ENGINEERING_SYMBOLS)}
              </div>
            </div>
          )}

          {activeTab === 'calculator' && (
            <div className="space-y-4">
              {/* Arithmetic Calculator */}
              <div className="p-4 rounded-2xl bg-white border border-[#DDD0C0] space-y-3">
                <div className="font-bold text-xs text-[#2B180D] flex items-center gap-2">
                  <Calculator className="w-4 h-4 text-[#8A5832]" />
                  <span>حاسبة العمليات الحسابية المباشرة (لحساب الناتج وإدراجه بصيغة رياضية)</span>
                </div>
                <input
                  type="text"
                  dir="ltr"
                  value={arithExpr}
                  onChange={e => setArithExpr(e.target.value)}
                  placeholder="مثال: (25 + 15) * 3 / 4  أو  120 * 15%"
                  className="w-full px-3 py-2 bg-[#FAF7F2] border border-[#D8C7B5] rounded-xl text-sm font-mono text-[#2B180D] focus:outline-none focus:border-[#8A5832]"
                />
                {arithResult && (
                  <div
                    className={`p-3 rounded-xl border text-xs ${
                      arithResult.ok
                        ? 'bg-[#EBF3EC] border-[#C5DEC9] text-[#2C4A32]'
                        : 'bg-rose-50 border-rose-200 text-rose-800'
                    }`}
                  >
                    {arithResult.ok ? (
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div>
                          الناتج المحسوب:{' '}
                          <strong className="font-mono text-sm" dir="ltr">
                            {arithResult.formattedValue}
                          </strong>
                        </div>
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => handleApplyArithmetic(false)}
                            className="px-3 py-1.5 rounded-lg bg-white border border-[#588157] text-[#2C4A32] font-bold text-[11px] cursor-pointer hover:bg-[#FAF7F2]"
                          >
                            إدراج العملية فقط
                          </button>
                          <button
                            type="button"
                            onClick={() => handleApplyArithmetic(true)}
                            className="px-3 py-1.5 rounded-lg bg-[#3A5A40] text-white font-bold text-[11px] cursor-pointer hover:bg-[#2D4632]"
                          >
                            إدراج العملية + الناتج (= {arithResult.formattedValue})
                          </button>
                        </div>
                      </div>
                    ) : (
                      <span>{arithResult.error}</span>
                    )}
                  </div>
                )}
              </div>

              {/* Visual Fraction Builder */}
              <div className="p-4 rounded-2xl bg-white border border-[#DDD0C0] space-y-3">
                <div className="font-bold text-xs text-[#2B180D] flex items-center gap-2">
                  <Divide className="w-4 h-4 text-[#8A5832]" />
                  <span>بناء كسر اعتيادي أو جبري سريع (البسط على المقام)</span>
                </div>
                <div className="flex flex-wrap items-center gap-3">
                  <div className="flex-1 min-w-[140px]">
                    <label className="block text-[10px] font-bold text-[#7A6354] mb-1">
                      البسط (أعلى الكسر)
                    </label>
                    <input
                      type="text"
                      dir="ltr"
                      value={fracNum}
                      onChange={e => setFracNum(e.target.value)}
                      placeholder="مثال: 3x + 5"
                      className="w-full px-3 py-1.5 bg-[#FAF7F2] border border-[#D8C7B5] rounded-xl text-xs font-mono text-[#2B180D]"
                    />
                  </div>
                  <div className="flex-1 min-w-[140px]">
                    <label className="block text-[10px] font-bold text-[#7A6354] mb-1">
                      المقام (أسفل الكسر)
                    </label>
                    <input
                      type="text"
                      dir="ltr"
                      value={fracDen}
                      onChange={e => setFracDen(e.target.value)}
                      placeholder="مثال: 2y"
                      className="w-full px-3 py-1.5 bg-[#FAF7F2] border border-[#D8C7B5] rounded-xl text-xs font-mono text-[#2B180D]"
                    />
                  </div>
                  <button
                    type="button"
                    onClick={handleInsertFraction}
                    className="self-end px-4 py-2 rounded-xl bg-[#3E2718] hover:bg-[#2B1B10] text-white font-bold text-xs flex items-center gap-1.5 cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5 text-[#E2B77D]" />
                    <span>إضافة الكسر للمعادلة</span>
                  </button>
                </div>
              </div>
            </div>
          )}

          {activeTab === 'templates' && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {READY_TEMPLATES.map(tpl => {
                const { html } = renderKatexToHtml(tpl.latex, false);
                return (
                  <button
                    key={tpl.title}
                    type="button"
                    onClick={() => {
                      setLatex(tpl.latex);
                      setActiveTab('symbols');
                    }}
                    className="p-3 rounded-2xl bg-white hover:bg-[#EFE4D6]/60 border border-[#DDD0C0] hover:border-[#8A5832] text-right transition-colors cursor-pointer space-y-1.5"
                  >
                    <div className="flex items-center justify-between text-[11px]">
                      <span className="font-bold text-[#2B180D]">{tpl.title}</span>
                      <span className="text-[10px] font-semibold text-[#8A5832]">
                        {tpl.category}
                      </span>
                    </div>
                    <div
                      dir="ltr"
                      className="py-1.5 px-2.5 rounded-lg bg-[#FAF7F2] text-sm text-[#2B180D] overflow-x-auto text-center math-inline"
                      dangerouslySetInnerHTML={{ __html: html }}
                    />
                  </button>
                );
              })}
            </div>
          )}
        </div>

        {/* Footer Actions */}
        <div className="pt-3 border-t border-[#E6DACD] flex items-center justify-between gap-3">
          <span className="text-[11px] text-[#7A6354] hidden sm:inline">
            تلميح: يمكنك أيضاً كتابة أي معادلة بين علامتي <code dir="ltr">$...$</code> مباشرة في نص السؤال أو الإجابات.
          </span>

          <div className="flex items-center gap-2 mr-auto">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-xl bg-[#EDE3D6] hover:bg-[#E0D4C5] text-[#3E2718] font-bold text-xs cursor-pointer"
            >
              إلغاء
            </button>
            <button
              type="button"
              disabled={!latex.trim()}
              onClick={handleConfirmInsert}
              className="px-5 py-2 rounded-xl bg-[#3E2718] hover:bg-[#2B1B10] disabled:opacity-45 text-[#FAF7F2] font-bold text-xs flex items-center gap-1.5 cursor-pointer shadow-sm"
            >
              <Check className="w-4 h-4 text-[#E2B77D]" />
              <span>إدراج المعادلة في {targetLabel}</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
