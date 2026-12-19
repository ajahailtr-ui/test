export interface AutoEssayGradeResult {
  score: number;
  ratio: number;
  matchedPoints: number;
  totalPoints: number;
}

const ARABIC_DIACRITICS_REGEX = /[\u064B-\u065F\u0670\u0640]/g;

const ARABIC_STOPWORDS = new Set([
  'من',
  'في',
  'على',
  'الى',
  'إلى',
  'عن',
  'مع',
  'او',
  'أو',
  'و',
  'ثم',
  'التي',
  'الذي',
  'الذين',
  'هذا',
  'هذه',
  'ذلك',
  'تلك',
  'هو',
  'هي',
  'هم',
  'ان',
  'أن',
  'إن',
  'ما',
  'لا',
  'لم',
  'لن',
  'قد',
  'كل',
  'عند',
  'بين',
  'بعد',
  'قبل',
  'حيث',
  'كما',
  'بها',
  'به',
  'لها',
  'له',
  'منها',
  'منه',
  'خلال',
  'عبر',
  'بواسطة',
  'the',
  'and',
  'or',
  'of',
  'to',
  'in',
  'for',
  'is',
  'are',
  'with',
  'by'
]);

/**
 * Normalizes Arabic & math expressions for resilient computer-assisted essay comparison.
 */
export function normalizeAnswerText(raw: string): string {
  return raw
    .replace(/\$\$?/g, ' ')
    .replace(/\\frac\{([^}]*)\}\{([^}]*)\}/g, '$1/$2')
    .replace(/\\times/g, '*')
    .replace(/\\cdot/g, '*')
    .replace(/\\div/g, '/')
    .replace(/\\[a-zA-Z]+/g, ' ')
    .replace(/[{}()[\]]/g, ' ')
    .replace(ARABIC_DIACRITICS_REGEX, '')
    .replace(/[أإآٱ]/g, 'ا')
    .replace(/ى/g, 'ي')
    .replace(/ة/g, 'ه')
    .replace(/ؤ/g, 'و')
    .replace(/ئ/g, 'ي')
    .toLowerCase()
    .replace(/[^\p{L}\p{N}.+\-/*=<>%]/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function compactMathString(raw: string): string {
  return normalizeAnswerText(raw).replace(/\s+/g, '');
}

function extractSignificantTokens(raw: string): string[] {
  const norm = normalizeAnswerText(raw);
  if (!norm) return [];
  const rawTokens = norm.split(' ').filter(Boolean);
  const significant = rawTokens.filter(
    t => !ARABIC_STOPWORDS.has(t) && (t.length >= 2 || /\d/.test(t))
  );
  return significant.length > 0 ? significant : rawTokens;
}

function splitKeyPoints(modelAnswer: string): string[] {
  const segments = modelAnswer
    .split(/[،,؛;\n]+/)
    .map(s => s.trim())
    .filter(Boolean);
  return segments;
}

function roundToHalf(value: number): number {
  return Math.round(value * 2) / 2;
}

/**
 * Grades an essay answer automatically against a model answer.
 * Supports exact normalized matches, mathematical/numeric equivalence,
 * and proportional scoring across comma/newline-separated key concepts.
 */
export function gradeEssayAnswer(
  userAnswer: string,
  modelAnswer: string,
  maxScore: number
): AutoEssayGradeResult {
  const cleanMax = Math.max(0, Number(maxScore) || 0);
  if (cleanMax === 0) {
    return { score: 0, ratio: 0, matchedPoints: 0, totalPoints: 0 };
  }

  const normUser = normalizeAnswerText(userAnswer || '');
  const normModel = normalizeAnswerText(modelAnswer || '');

  if (!normUser || !normModel) {
    return { score: 0, ratio: 0, matchedPoints: 0, totalPoints: 1 };
  }

  // 1. Direct normalized or compact mathematical equivalence
  if (
    normUser === normModel ||
    compactMathString(userAnswer) === compactMathString(modelAnswer) ||
    normUser.includes(normModel)
  ) {
    return { score: cleanMax, ratio: 1, matchedPoints: 1, totalPoints: 1 };
  }

  // 2. Numeric exact comparison when model answer is a pure number or simple equation
  const modelNum = Number(normModel.replace(/\s+/g, ''));
  const userNum = Number(normUser.replace(/\s+/g, ''));
  if (!Number.isNaN(modelNum) && !Number.isNaN(userNum) && normModel.length <= 16) {
    const isMatch = Math.abs(modelNum - userNum) < 1e-6;
    return {
      score: isMatch ? cleanMax : 0,
      ratio: isMatch ? 1 : 0,
      matchedPoints: isMatch ? 1 : 0,
      totalPoints: 1
    };
  }

  // 3. Multi-point rubric matching (split by Arabic/English commas, semicolons, newlines)
  const keyPoints = splitKeyPoints(modelAnswer);
  if (keyPoints.length > 1) {
    const userTokenSet = new Set(extractSignificantTokens(userAnswer));
    let matchedCount = 0;

    keyPoints.forEach(point => {
      const normPoint = normalizeAnswerText(point);
      if (!normPoint) return;

      if (normUser.includes(normPoint)) {
        matchedCount += 1;
        return;
      }

      const pointTokens = extractSignificantTokens(point);
      if (pointTokens.length === 0) return;

      const hits = pointTokens.filter(
        t => userTokenSet.has(t) || normUser.includes(t)
      ).length;

      if (hits / pointTokens.length >= 0.55) {
        matchedCount += 1;
      }
    });

    const ratio = Math.min(1, matchedCount / keyPoints.length);
    const awarded = Math.min(cleanMax, roundToHalf(ratio * cleanMax));
    return {
      score: awarded,
      ratio,
      matchedPoints: matchedCount,
      totalPoints: keyPoints.length
    };
  }

  // 4. Single-concept keyword overlap
  const modelTokens = Array.from(new Set(extractSignificantTokens(modelAnswer)));
  const userTokenSet = new Set(extractSignificantTokens(userAnswer));
  if (modelTokens.length === 0) {
    return { score: 0, ratio: 0, matchedPoints: 0, totalPoints: 1 };
  }

  const tokenHits = modelTokens.filter(
    t => userTokenSet.has(t) || normUser.includes(t)
  ).length;
  const rawRatio = tokenHits / modelTokens.length;

  let effectiveRatio = 0;
  if (rawRatio >= 0.78) {
    effectiveRatio = 1;
  } else if (rawRatio >= 0.35) {
    effectiveRatio = rawRatio;
  }

  const awarded = Math.min(cleanMax, roundToHalf(effectiveRatio * cleanMax));
  return {
    score: awarded,
    ratio: effectiveRatio,
    matchedPoints: tokenHits,
    totalPoints: modelTokens.length
  };
}
