import { Exam, ExamSubmission, Question } from '../types';
import { gradeEssayAnswer } from './essayAutoGrader';

function roundHalf(value: number): number {
  return Math.round(value * 2) / 2;
}

/**
 * Scales an array of exam questions proportionally so their summed score equals `targetTotal`.
 * Preserves whole integer points cleanly whenever `targetTotal` is an integer >= questions.length.
 */
export function scaleExamQuestionsToTotal(
  questions: Question[],
  targetTotal: number
): Question[] {
  if (questions.length === 0) return [];
  const cleanTarget = Math.max(1, Number(targetTotal) || questions.length);
  const currentTotal = questions.reduce((sum, q) => sum + Math.max(0, Number(q.score) || 0), 0);

  // Use clean integer distribution whenever target is an integer >= question count
  if (Number.isInteger(cleanTarget) && cleanTarget >= questions.length) {
    const ideals = questions.map(q =>
      currentTotal > 0
        ? (Math.max(0, Number(q.score) || 0) / currentTotal) * cleanTarget
        : cleanTarget / questions.length
    );

    const assigned = ideals.map(val => Math.max(1, Math.floor(val)));
    let diff = cleanTarget - assigned.reduce((sum, val) => sum + val, 0);

    if (diff > 0) {
      const order = ideals
        .map((val, idx) => ({ idx, frac: val - assigned[idx] }))
        .sort((a, b) => b.frac - a.frac);
      let cursor = 0;
      while (diff > 0 && order.length > 0) {
        assigned[order[cursor % order.length].idx] += 1;
        diff -= 1;
        cursor += 1;
      }
    } else if (diff < 0) {
      const order = ideals
        .map((val, idx) => ({ idx, frac: val - assigned[idx] }))
        .sort((a, b) => a.frac - b.frac);
      let guard = 0;
      while (diff < 0 && guard < assigned.length * 10) {
        for (const item of order) {
          if (diff === 0) break;
          if (assigned[item.idx] > 1) {
            assigned[item.idx] -= 1;
            diff += 1;
          }
        }
        guard += 1;
      }
    }

    return questions.map((q, idx) => ({
      ...q,
      score: assigned[idx]
    }));
  }

  // Fallback for fractional or small totals (e.g. target < questions.length) using 0.5-point steps
  const totalHalves = Math.max(1, Math.round(cleanTarget * 2));
  const idealsHalves = questions.map(q =>
    currentTotal > 0
      ? (Math.max(0, Number(q.score) || 0) / currentTotal) * totalHalves
      : totalHalves / questions.length
  );
  const assignedHalves = idealsHalves.map(val => Math.floor(val));
  let diffHalves = totalHalves - assignedHalves.reduce((sum, v) => sum + v, 0);
  if (diffHalves > 0) {
    const order = idealsHalves
      .map((val, idx) => ({ idx, frac: val - assignedHalves[idx] }))
      .sort((a, b) => b.frac - a.frac);
    let cursor = 0;
    while (diffHalves > 0 && order.length > 0) {
      assignedHalves[order[cursor % order.length].idx] += 1;
      diffHalves -= 1;
      cursor += 1;
    }
  }

  return questions.map((q, idx) => ({
    ...q,
    score: Math.max(0.5, assignedHalves[idx] / 2)
  }));
}

/**
 * Recalculates an ExamSubmission when its parent Exam's question scores, totalScore,
 * correct answers, or metadata are modified so trainee responses stay proportional
 * and aligned with the updated exam scoring structure.
 */
export function recalculateSubmissionForExamChange(
  sub: ExamSubmission,
  oldExam: Exam,
  updatedExam: Exam
): ExamSubmission {
  const oldMaxRaw =
    oldExam.questions.length > 0
      ? oldExam.questions.reduce((sum, q) => sum + Math.max(0, Number(q.score) || 0), 0) ||
        oldExam.totalScore ||
        60
      : oldExam.totalScore || sub.totalScore || 60;

  const newMaxRaw =
    updatedExam.questions.length > 0
      ? updatedExam.questions.reduce((sum, q) => sum + Math.max(0, Number(q.score) || 0), 0) ||
        updatedExam.totalScore ||
        60
      : updatedExam.totalScore || 60;

  const oldQuestionMap = new Map(oldExam.questions.map(q => [q.id, q]));
  const answerKeys = new Set(Object.keys(sub.answers || {}));
  const hasMatchedAnswers =
    updatedExam.questions.length > 0 &&
    updatedExam.questions.some(q => answerKeys.has(q.id));

  let rawEarned = 0;
  let hasManualEssayPending = false;
  let hasAnyEssay = false;
  const nextEssayGrades: Record<string, number> = {};

  if (updatedExam.questions.length > 0 && hasMatchedAnswers) {
    for (const q of updatedExam.questions) {
      const qMax = Math.max(0, Number(q.score) || 0);
      if (q.type === 'mcq' || q.type === 'true_false') {
        if (sub.answers && sub.answers[q.id] === q.correctAnswer) {
          rawEarned += qMax;
        }
      } else {
        hasAnyEssay = true;
        const oldQ = oldQuestionMap.get(q.id);
        const traineeAnswerText = String(sub.answers?.[q.id] ?? '');
        const existingAward = sub.essayGrades?.[q.id];

        if (existingAward !== undefined) {
          if (
            q.essayGradingMode === 'auto' &&
            oldQ &&
            String(oldQ.correctAnswer ?? '') !== String(q.correctAnswer ?? '')
          ) {
            const regraded = gradeEssayAnswer(
              traineeAnswerText,
              String(q.correctAnswer ?? ''),
              qMax
            ).score;
            nextEssayGrades[q.id] = regraded;
            rawEarned += regraded;
          } else {
            const oldQMax = oldQ && oldQ.score > 0 ? oldQ.score : qMax;
            const scaledAward =
              oldQMax > 0
                ? Math.min(qMax, roundHalf((Math.max(0, Number(existingAward) || 0) / oldQMax) * qMax))
                : Math.min(qMax, Math.max(0, Number(existingAward) || 0));
            nextEssayGrades[q.id] = scaledAward;
            rawEarned += scaledAward;
          }
        } else if (q.essayGradingMode === 'auto') {
          const autoAward = gradeEssayAnswer(
            traineeAnswerText,
            String(q.correctAnswer ?? ''),
            qMax
          ).score;
          nextEssayGrades[q.id] = autoAward;
          rawEarned += autoAward;
        } else {
          if (sub.pendingManualGrading) {
            hasManualEssayPending = true;
          }
        }
      }
    }
  } else {
    // Fallback proportional scaling when submission answers don't map 1-to-1 to current question IDs
    const prevRawEarned = Math.max(0, Number(sub.score) || 0);
    const ratio = oldMaxRaw > 0 ? Math.min(1, prevRawEarned / oldMaxRaw) : 0;
    rawEarned = Math.min(newMaxRaw, roundHalf(ratio * newMaxRaw));

    if (sub.essayGrades) {
      const factor = oldMaxRaw > 0 ? newMaxRaw / oldMaxRaw : 1;
      for (const [qId, val] of Object.entries(sub.essayGrades)) {
        nextEssayGrades[qId] = roundHalf(Math.max(0, Number(val) || 0) * factor);
      }
    }
    hasAnyEssay = updatedExam.questions.some(q => q.type === 'essay');
    hasManualEssayPending = Boolean(sub.pendingManualGrading) && hasAnyEssay;
  }

  rawEarned = Math.min(newMaxRaw, Math.max(0, roundHalf(rawEarned)));

  const newExamScore =
    newMaxRaw > 0 ? Math.min(60, Math.max(0, Math.round((rawEarned / newMaxRaw) * 60))) : 0;
  const coursework = sub.courseworkScore !== undefined ? sub.courseworkScore : 35;
  const finalTotalScore = Math.min(100, Math.max(0, newExamScore + coursework));
  const rawPct =
    newMaxRaw > 0 ? Math.min(100, Math.max(0, Math.round((rawEarned / newMaxRaw) * 100))) : 0;

  const isPendingManual = hasAnyEssay ? Boolean(sub.pendingManualGrading) && hasManualEssayPending : false;
  const percentage = isPendingManual ? rawPct : finalTotalScore;
  const isPassed = isPendingManual ? false : finalTotalScore >= 60;

  return {
    ...sub,
    examTitle: updatedExam.title,
    courseCode: updatedExam.courseCode,
    departmentId: updatedExam.departmentId,
    score: rawEarned,
    totalScore: newMaxRaw,
    examScore: newExamScore,
    courseworkScore: coursework,
    finalTotalScore,
    percentage,
    isPassed,
    pendingManualGrading: isPendingManual,
    ...(Object.keys(nextEssayGrades).length > 0 || sub.essayGrades
      ? { essayGrades: nextEssayGrades }
      : {})
  };
}
