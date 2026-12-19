import katex from 'katex';

export interface MathSegment {
  type: 'text' | 'inline' | 'block';
  content: string;
}

const MATH_TOKEN_REGEX = /(\$\$[\s\S]+?\$\$|\\\[[\s\S]+?\\\]|\\\([\s\S]+?\\\)|\$(?:\\.|[^$\n])+?\$)/g;

/**
 * Checks whether a string contains LaTeX math delimiters ($...$, $$...$$, \(...\), \[...\]).
 */
export function containsMathDelimiters(text: string | undefined | null): boolean {
  if (!text) return false;
  MATH_TOKEN_REGEX.lastIndex = 0;
  return MATH_TOKEN_REGEX.test(text);
}

/**
 * Splits mixed Arabic/English text and LaTeX math segments cleanly.
 */
export function parseMathSegments(input: string): MathSegment[] {
  if (!input) return [];

  const segments: MathSegment[] = [];
  let lastIndex = 0;
  MATH_TOKEN_REGEX.lastIndex = 0;

  let match: RegExpExecArray | null;
  while ((match = MATH_TOKEN_REGEX.exec(input)) !== null) {
    if (match.index > lastIndex) {
      segments.push({
        type: 'text',
        content: input.slice(lastIndex, match.index)
      });
    }

    const token = match[0];
    if (token.startsWith('$$') && token.endsWith('$$')) {
      segments.push({
        type: 'block',
        content: token.slice(2, -2).trim()
      });
    } else if (token.startsWith('\\[') && token.endsWith('\\]')) {
      segments.push({
        type: 'block',
        content: token.slice(2, -2).trim()
      });
    } else if (token.startsWith('\\(') && token.endsWith('\\)')) {
      segments.push({
        type: 'inline',
        content: token.slice(2, -2).trim()
      });
    } else if (token.startsWith('$') && token.endsWith('$')) {
      segments.push({
        type: 'inline',
        content: token.slice(1, -1).trim()
      });
    }

    lastIndex = match.index + token.length;
  }

  if (lastIndex < input.length) {
    segments.push({
      type: 'text',
      content: input.slice(lastIndex)
    });
  }

  return segments;
}

/**
 * Safely renders a LaTeX expression to HTML using KaTeX.
 */
export function renderKatexToHtml(
  latex: string,
  displayMode = false
): { html: string; isValid: boolean } {
  const trimmed = latex.trim();
  if (!trimmed) {
    return { html: '', isValid: true };
  }

  try {
    const html = katex.renderToString(trimmed, {
      displayMode,
      throwOnError: true,
      strict: false,
      trust: false
    });
    return { html, isValid: true };
  } catch {
    const fallbackHtml = katex.renderToString(trimmed, {
      displayMode,
      throwOnError: false,
      strict: false,
      trust: false,
      errorColor: '#9f1239'
    });
    return { html: fallbackHtml, isValid: false };
  }
}

export interface ArithmeticEvalResult {
  ok: boolean;
  formattedValue?: string;
  latexExpression?: string;
  latexWithResult?: string;
  error?: string;
}

/**
 * Safe recursive-descent arithmetic evaluator (no eval / Function).
 * Supports +, -, *, ×, /, ÷, ^, %, parentheses, and decimals.
 */
export function safeEvaluateArithmetic(rawInput: string): ArithmeticEvalResult {
  const normalized = rawInput
    .trim()
    .replace(/×/g, '*')
    .replace(/÷/g, '/')
    .replace(/−/g, '-')
    .replace(/،/g, '.')
    .replace(/٫/g, '.');

  if (!normalized) {
    return { ok: false, error: 'يرجى كتابة عملية حسابية أولاً.' };
  }

  // Only allow safe arithmetic tokens
  if (!/^[0-9+\-*/^().%\s]+$/.test(normalized)) {
    return {
      ok: false,
      error: 'تحتوي العملية على رموز غير حسابية. استخدم الأرقام والرموز (+, -, *, /, ^, %, الأقواس).'
    };
  }

  type Token =
    | { type: 'num'; value: number }
    | { type: 'op'; value: string }
    | { type: 'paren'; value: '(' | ')' };

  const tokens: Token[] = [];
  let i = 0;

  while (i < normalized.length) {
    const ch = normalized[i];
    if (/\s/.test(ch)) {
      i++;
      continue;
    }

    if (/[0-9.]/.test(ch)) {
      let numStr = '';
      let dotCount = 0;
      while (i < normalized.length && /[0-9.]/.test(normalized[i])) {
        if (normalized[i] === '.') dotCount++;
        if (dotCount > 1) {
          return { ok: false, error: 'صيغة رقم عشري غير صحيحة.' };
        }
        numStr += normalized[i];
        i++;
      }
      const val = Number(numStr);
      if (Number.isNaN(val)) {
        return { ok: false, error: 'رقم غير صالح في التعبير الحسابي.' };
      }
      tokens.push({ type: 'num', value: val });
      continue;
    }

    if (ch === '(' || ch === ')') {
      tokens.push({ type: 'paren', value: ch });
      i++;
      continue;
    }

    if ('+-*/^%'.includes(ch)) {
      tokens.push({ type: 'op', value: ch });
      i++;
      continue;
    }

    return { ok: false, error: `رمز غير متوقع: ${ch}` };
  }

  let pos = 0;

  const parseExpression = (): number => {
    let left = parseTerm();
    while (pos < tokens.length) {
      const tok = tokens[pos];
      if (tok.type === 'op' && (tok.value === '+' || tok.value === '-')) {
        pos++;
        const right = parseTerm();
        left = tok.value === '+' ? left + right : left - right;
      } else {
        break;
      }
    }
    return left;
  };

  const parseTerm = (): number => {
    let left = parsePower();
    while (pos < tokens.length) {
      const tok = tokens[pos];
      if (tok.type === 'op' && (tok.value === '*' || tok.value === '/')) {
        pos++;
        const right = parsePower();
        if (tok.value === '/') {
          if (right === 0) throw new Error('لا يمكن القسمة على صفر.');
          left = left / right;
        } else {
          left = left * right;
        }
      } else {
        break;
      }
    }
    return left;
  };

  const parsePower = (): number => {
    const base = parseUnary();
    if (pos < tokens.length) {
      const tok = tokens[pos];
      if (tok.type === 'op' && tok.value === '^') {
        pos++;
        const exp = parsePower();
        return Math.pow(base, exp);
      }
    }
    return base;
  };

  const parseUnary = (): number => {
    if (pos < tokens.length) {
      const tok = tokens[pos];
      if (tok.type === 'op' && (tok.value === '+' || tok.value === '-')) {
        pos++;
        const val = parseUnary();
        return tok.value === '-' ? -val : val;
      }
    }
    return parsePostfix();
  };

  const parsePostfix = (): number => {
    let val = parsePrimary();
    while (pos < tokens.length) {
      const tok = tokens[pos];
      if (tok.type === 'op' && tok.value === '%') {
        pos++;
        val = val / 100;
      } else {
        break;
      }
    }
    return val;
  };

  const parsePrimary = (): number => {
    const tok = tokens[pos];
    if (!tok) throw new Error('التعبير الحسابي غير مكتمل.');

    if (tok.type === 'num') {
      pos++;
      return tok.value;
    }

    if (tok.type === 'paren' && tok.value === '(') {
      pos++;
      const val = parseExpression();
      const closing = tokens[pos];
      if (!closing || closing.type !== 'paren' || closing.value !== ')') {
        throw new Error('يوجد قوس مفتوح غير مغلق.');
      }
      pos++;
      return val;
    }

    throw new Error('صيغة العملية الحسابية غير مكتملة.');
  };

  try {
    const result = parseExpression();
    if (pos < tokens.length) {
      return { ok: false, error: 'صيغة التعبير الحسابي تحتوي على رموز زائدة.' };
    }
    if (!Number.isFinite(result)) {
      return { ok: false, error: 'الناتج غير معرف رياضياً.' };
    }

    const rounded = Math.round(result * 1000000) / 1000000;
    const formattedValue = Number.isInteger(rounded)
      ? String(rounded)
      : String(rounded);

    const latexExpression = normalized
      .replace(/\*/g, ' \\times ')
      .replace(/\//g, ' \\div ')
      .replace(/%/g, '\\%')
      .replace(/\(/g, '\\left(')
      .replace(/\)/g, '\\right)')
      .replace(/\s+/g, ' ')
      .trim();

    return {
      ok: true,
      formattedValue,
      latexExpression,
      latexWithResult: `${latexExpression} = ${formattedValue}`
    };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : 'تعذر حساب العملية الحسابية.'
    };
  }
}
