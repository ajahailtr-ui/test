import React, { useRef, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Clock,
  FileDown,
  FileText,
  Printer,
  X,
  XCircle
} from 'lucide-react';
import { Course, Exam, ExamSubmission } from '../../types';
import { getQuestionImages } from '../../utils/imageUpload';
import { formatLevelLabel } from '../../utils/levels';
import { downloadElementAsPdf, triggerCourseReportPrint } from '../../utils/pdfExport';
import { MathText } from '../common/MathText';

interface AttemptResponsesModalProps {
  submission: ExamSubmission;
  exam?: Exam;
  course?: Course | null;
  departmentName: string;
  onClose: () => void;
}

export const AttemptResponsesModal: React.FC<AttemptResponsesModalProps> = ({
  submission,
  exam,
  course,
  departmentName,
  onClose
}) => {
  const sheetRef = useRef<HTMLDivElement>(null);
  const [isExportingPdf, setIsExportingPdf] = useState(false);

  const rawMaxScore =
    exam && exam.questions.length > 0
      ? exam.questions.reduce((sum, q) => sum + (Number(q.score) || 0), 0) ||
        exam.totalScore ||
        submission.totalScore ||
        60
      : exam?.totalScore || submission.totalScore || 60;

  const examScore60 =
    submission.examScore !== undefined
      ? submission.examScore
      : rawMaxScore > 0
      ? Math.min(60, Math.round((submission.score / rawMaxScore) * 60))
      : 0;
  const courseworkScore40 =
    submission.courseworkScore !== undefined ? submission.courseworkScore : 35;
  const finalTotal100 = Math.min(100, examScore60 + courseworkScore40);

  const submittedDateFormatted = (submission.submittedAt || '')
    .replace('T', ' · ')
    .slice(0, 19);

  const handlePrint = () => {
    triggerCourseReportPrint();
  };

  const handleDownloadPdf = async () => {
    if (!sheetRef.current || isExportingPdf) return;
    setIsExportingPdf(true);
    try {
      const safeName = (submission.traineeName || 'trainee').replace(/\s+/g, '_');
      await downloadElementAsPdf({
        element: sheetRef.current,
        fileName: `استجابات_${safeName}_${submission.courseCode}_محاولة_${
          submission.attemptNumber || 1
        }.pdf`,
        backgroundColor: '#ffffff'
      });
    } finally {
      setIsExportingPdf(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-[#2B180D]/80 backdrop-blur-sm flex items-center justify-center p-3 sm:p-5 overflow-y-auto"
      dir="rtl"
    >
      <div className="bg-[#FAF7F2] border border-[#DDD0C0] rounded-3xl max-w-5xl w-full p-5 sm:p-6 shadow-2xl my-4 max-h-[94vh] flex flex-col justify-between overflow-hidden">
        {/* Top Modal Header */}
        <div className="no-print flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-[#E6DACD] shrink-0">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="p-2 rounded-xl bg-[#3E2718] text-[#E2B77D] shrink-0">
              <FileText className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <h4 className="font-black text-sm text-[#2B180D] truncate">
                استعراض وطباعة استجابات المتدرب في المحاولة
              </h4>
              <p className="text-[11px] text-[#7A6354] truncate">
                {submission.traineeName} · {submission.courseCode} · محاولة #
                {submission.attemptNumber || 1}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              disabled={isExportingPdf}
              onClick={handleDownloadPdf}
              className="px-3.5 py-2 rounded-xl bg-white hover:bg-[#FAF0E4] disabled:opacity-45 border border-[#D8C7B5] text-[#3E2718] font-bold text-xs flex items-center gap-1.5 cursor-pointer"
            >
              <FileDown className="w-3.5 h-3.5 text-[#8A5832]" />
              <span>{isExportingPdf ? 'جاري التصدير...' : 'تحميل PDF'}</span>
            </button>
            <button
              type="button"
              onClick={handlePrint}
              className="px-4 py-2 rounded-xl bg-[#3E2718] hover:bg-[#2B1B10] text-[#FAF7F2] font-bold text-xs flex items-center gap-1.5 cursor-pointer shadow-xs"
            >
              <Printer className="w-3.5 h-3.5 text-[#E2B77D]" />
              <span>طباعة الاستجابات</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="إغلاق"
              className="p-1.5 rounded-xl text-[#8A7363] hover:text-[#2B180D] hover:bg-[#EFE4D6] cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Scrollable Printable Sheet Body */}
        <div className="flex-1 overflow-y-auto py-4 pr-1">
          <div
            ref={sheetRef}
            className="print-course-report-sheet p-6 rounded-2xl bg-white border border-[#D8C7B5] space-y-5 text-[#2C1D11]"
          >
            {/* Official Attempt Header */}
            <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4 pb-4 border-b-2 border-[#3E2718]">
              <div className="space-y-1">
                <div className="text-xs font-black text-[#0F2A4A]">
                  معهد أجا العالي للتدريب · كشف تفريغ واستجابات المتدرب
                </div>
                <h3 className="text-lg font-black text-[#2B180D]">
                  {submission.examTitle}
                </h3>
                <div className="flex flex-wrap items-center gap-2 text-[11px] text-[#5C4535]">
                  <span>
                    القسم: <strong className="text-[#2B180D]">{departmentName}</strong>
                  </span>
                  <span>·</span>
                  <span>
                    المقرر:{' '}
                    <strong className="text-[#8A5832]">
                      {course ? `${course.nameAr} (${submission.courseCode})` : submission.courseCode}
                    </strong>
                  </span>
                  {course && (
                    <>
                      <span>·</span>
                      <span>
                        المستوى:{' '}
                        <strong className="text-[#2B180D]">
                          {formatLevelLabel(course.level)}
                        </strong>
                      </span>
                    </>
                  )}
                </div>
              </div>

              <div className="text-[11px] text-[#5C4535] sm:text-left space-y-1 shrink-0 bg-[#FAF7F2] px-3.5 py-2.5 rounded-xl border border-[#E6DACD]">
                <div>
                  المتدرب:{' '}
                  <strong className="text-[#2B180D]">{submission.traineeName}</strong>
                </div>
                <div>
                  الهوية:{' '}
                  <strong className="font-mono text-[#2B180D]">
                    {submission.traineeNationalId || '—'}
                  </strong>
                </div>
                <div>
                  رقم المحاولة:{' '}
                  <strong className="text-[#8A5832] tabular-nums">
                    #{submission.attemptNumber || 1}
                  </strong>
                  {submission.traineeExamRole && (
                    <span className="text-[#5C4535]"> · {submission.traineeExamRole}</span>
                  )}
                </div>
                <div>
                  تاريخ التقديم:{' '}
                  <strong className="font-mono text-[#2B180D] tabular-nums" dir="ltr">
                    {submittedDateFormatted || '—'}
                  </strong>
                </div>
              </div>
            </div>

            {/* 4-Column Score Breakdown */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-center">
              <div className="p-3 rounded-xl bg-[#FAF7F2] border border-[#E0D5C7]">
                <div className="text-[10px] font-bold text-[#7A6354] mb-0.5">
                  الدرجة الخام للاختبار
                </div>
                <div className="text-lg font-black text-[#2B180D] tabular-nums">
                  {submission.score} <span className="text-xs text-[#7A6354]">/ {rawMaxScore}</span>
                </div>
              </div>

              <div className="p-3 rounded-xl bg-[#FAF7F2] border border-[#E0D5C7]">
                <div className="text-[10px] font-bold text-[#7A6354] mb-0.5">
                  درجة الاختبار الموزونة
                </div>
                <div className="text-lg font-black text-[#8A5832] tabular-nums">
                  {submission.pendingManualGrading ? '—' : examScore60}{' '}
                  <span className="text-xs text-[#7A6354]">/ 60</span>
                </div>
              </div>

              <div className="p-3 rounded-xl bg-[#FAF7F2] border border-[#E0D5C7]">
                <div className="text-[10px] font-bold text-[#7A6354] mb-0.5">
                  درجة أعمال السنة
                </div>
                <div className="text-lg font-black text-[#3A5A40] tabular-nums">
                  {courseworkScore40} <span className="text-xs text-[#7A6354]">/ 40</span>
                </div>
              </div>

              <div className="p-3 rounded-xl bg-[#FAF7F2] border border-[#E0D5C7]">
                <div className="text-[10px] font-bold text-[#7A6354] mb-0.5">
                  المجموع والحالة النهائية
                </div>
                <div className="text-lg font-black text-[#2B180D] tabular-nums">
                  {submission.pendingManualGrading ? 'قيد التصحيح' : `${finalTotal100} / 100`}
                </div>
                <div
                  className={`text-[10px] font-bold mt-0.5 ${
                    submission.pendingManualGrading
                      ? 'text-amber-700'
                      : finalTotal100 >= 60
                      ? 'text-[#3A5A40]'
                      : 'text-[#A24838]'
                  }`}
                >
                  {submission.pendingManualGrading
                    ? 'بانتظار تصحيح المقالي'
                    : finalTotal100 >= 60
                    ? 'ناجح'
                    : 'راسب'}
                </div>
              </div>
            </div>

            {submission.trainerFeedback && (
              <div className="p-3.5 rounded-xl bg-[#FAF0E4]/70 border border-[#E0CEBA] text-xs">
                <div className="font-bold text-[#8A5832] mb-1">ملاحظات المدرب المعتمدة:</div>
                <p className="text-[#2B180D] leading-relaxed whitespace-pre-wrap">
                  {submission.trainerFeedback}
                </p>
              </div>
            )}

            {/* Question-by-Question Detailed Responses */}
            <div className="space-y-3">
              <div className="flex items-center justify-between border-b border-[#EFE6DC] pb-2">
                <h4 className="text-xs font-black text-[#2B180D]">
                  تفاصيل استجابات المتدرب على الأسئلة (
                  {exam ? exam.questions.length : Object.keys(submission.answers || {}).length} فقرة)
                </h4>
                <span className="text-[11px] text-[#7A6354]">
                  تُعرض إجابة المتدرب مقارنةً بالإجابة المعتمدة والدرجة المستحقة
                </span>
              </div>

              {exam && exam.questions.length > 0 ? (
                <div className="space-y-3">
                  {exam.questions.map((q, idx) => {
                    const traineeAns = submission.answers?.[q.id];
                    const isUnanswered =
                      traineeAns === undefined || traineeAns === null || String(traineeAns).trim() === '';
                    const qImages = getQuestionImages(q);

                    if (q.type === 'mcq' || q.type === 'true_false') {
                      const options =
                        q.options && q.options.length > 0
                          ? q.options
                          : q.type === 'true_false'
                          ? ['صواب', 'خطأ']
                          : [];
                      const isCorrect = !isUnanswered && traineeAns === q.correctAnswer;
                      const earned = isCorrect ? q.score : 0;

                      return (
                        <div
                          key={q.id}
                          className="print-avoid-break p-4 rounded-xl border border-[#DDD0C0] bg-[#FAF7F2]/55 space-y-3 text-xs"
                        >
                          <div className="flex flex-wrap items-start justify-between gap-2">
                            <div className="flex items-start gap-2 min-w-0 flex-1">
                              <span className="px-2 py-0.5 rounded bg-[#3E2718] text-[#FAF7F2] font-bold text-[11px] tabular-nums shrink-0">
                                س{idx + 1}
                              </span>
                              <div className="font-bold text-[#2B180D] leading-relaxed">
                                <MathText text={q.text} />
                              </div>
                            </div>

                            <div className="flex items-center gap-2 shrink-0 text-[11px] font-bold tabular-nums">
                              <span
                                className={`inline-flex items-center gap-1 px-2 py-0.5 rounded border ${
                                  isUnanswered
                                    ? 'bg-[#FAF7F2] text-[#7A6354] border-[#DDD0C0]'
                                    : isCorrect
                                    ? 'bg-[#EBF3EC] text-[#3A5A40] border-[#C5DEC9]'
                                    : 'bg-[#FDF0EE] text-[#A24838] border-[#F2C4BE]'
                                }`}
                              >
                                {isUnanswered ? (
                                  <>
                                    <AlertCircle className="w-3 h-3" />
                                    <span>لم تتم الإجابة</span>
                                  </>
                                ) : isCorrect ? (
                                  <>
                                    <CheckCircle2 className="w-3 h-3" />
                                    <span>إجابة صحيحة</span>
                                  </>
                                ) : (
                                  <>
                                    <XCircle className="w-3 h-3" />
                                    <span>إجابة خاطئة</span>
                                  </>
                                )}
                              </span>
                              <span className="px-2 py-0.5 rounded bg-white border border-[#D8C7B5] text-[#2B180D]">
                                {earned} / {q.score}
                              </span>
                            </div>
                          </div>

                          {qImages.length > 0 && (
                            <div className="flex flex-wrap gap-2">
                              {qImages.map(img => (
                                <img
                                  key={img.id}
                                  src={img.url}
                                  alt={img.caption || `صورة السؤال ${idx + 1}`}
                                  className="max-h-36 rounded-lg border border-[#D8C7B5] bg-white p-1 object-contain"
                                />
                              ))}
                            </div>
                          )}

                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                            {options.map((opt, optIdx) => {
                              const isSelectedByTrainee = traineeAns === optIdx;
                              const isApprovedCorrect = q.correctAnswer === optIdx;
                              const optImg = q.optionImages?.[optIdx];

                              let cardStyle = 'bg-white border-[#E0D5C7] text-[#4B3425]';
                              if (isSelectedByTrainee && isApprovedCorrect) {
                                cardStyle = 'bg-[#EBF3EC] border-[#588157] text-[#243E28] font-bold';
                              } else if (isSelectedByTrainee && !isApprovedCorrect) {
                                cardStyle = 'bg-[#FDF0EE] border-[#D98276] text-[#8E3527] font-bold';
                              } else if (isApprovedCorrect) {
                                cardStyle = 'bg-[#EBF3EC]/60 border-[#9CC2A0] text-[#2C4A32] font-semibold';
                              }

                              return (
                                <div
                                  key={optIdx}
                                  className={`p-2.5 rounded-lg border flex items-start justify-between gap-2 ${cardStyle}`}
                                >
                                  <div className="flex items-start gap-2 min-w-0">
                                    <span className="font-mono text-[10px] font-bold px-1.5 py-0.5 rounded bg-white/80 border border-black/10 shrink-0">
                                      {q.type === 'true_false'
                                        ? optIdx === 0
                                          ? 'ص'
                                          : 'خ'
                                        : String.fromCharCode(65 + optIdx)}
                                    </span>
                                    <div className="space-y-1 min-w-0">
                                      <div className="leading-snug">
                                        <MathText text={opt} />
                                      </div>
                                      {optImg && (
                                        <img
                                          src={optImg}
                                          alt={`خيار ${optIdx + 1}`}
                                          className="max-h-20 rounded border border-black/10 bg-white p-0.5 object-contain"
                                        />
                                      )}
                                    </div>
                                  </div>

                                  <div className="text-[10px] font-bold shrink-0 text-left space-y-0.5">
                                    {isSelectedByTrainee && (
                                      <div className="text-[#2B180D]">اختيار المتدرب</div>
                                    )}
                                    {isApprovedCorrect && (
                                      <div className="text-[#3A5A40]">الإجابة الصحيحة</div>
                                    )}
                                  </div>
                                </div>
                              );
                            })}
                          </div>

                          {q.explanation && (
                            <div className="p-2.5 rounded-lg bg-white border border-[#E6DACD] text-[11px] text-[#5C4535]">
                              <strong className="text-[#8A5832]">التوضيح العلمي: </strong>
                              <MathText text={q.explanation} />
                            </div>
                          )}
                        </div>
                      );
                    }

                    // Essay question
                    const awardedEssay = submission.essayGrades?.[q.id];
                    const hasAward = awardedEssay !== undefined;

                    return (
                      <div
                        key={q.id}
                        className="print-avoid-break p-4 rounded-xl border border-[#DDD0C0] bg-[#FAF7F2]/55 space-y-2.5 text-xs"
                      >
                        <div className="flex flex-wrap items-start justify-between gap-2">
                          <div className="flex items-start gap-2 min-w-0 flex-1">
                            <span className="px-2 py-0.5 rounded bg-[#3E2718] text-[#FAF7F2] font-bold text-[11px] tabular-nums shrink-0">
                              س{idx + 1} · مقالي
                            </span>
                            <div className="font-bold text-[#2B180D] leading-relaxed">
                              <MathText text={q.text} />
                            </div>
                          </div>

                          <div className="flex items-center gap-2 shrink-0 text-[11px] font-bold tabular-nums">
                            {hasAward ? (
                              <span className="px-2 py-0.5 rounded bg-white border border-[#D8C7B5] text-[#2B180D]">
                                {awardedEssay} / {q.score}
                              </span>
                            ) : (
                              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-amber-50 text-amber-800 border border-amber-200">
                                <Clock className="w-3 h-3" />
                                <span>بانتظار التصحيح (من {q.score})</span>
                              </span>
                            )}
                          </div>
                        </div>

                        {qImages.length > 0 && (
                          <div className="flex flex-wrap gap-2">
                            {qImages.map(img => (
                              <img
                                key={img.id}
                                src={img.url}
                                alt={img.caption || `صورة السؤال ${idx + 1}`}
                                className="max-h-36 rounded-lg border border-[#D8C7B5] bg-white p-1 object-contain"
                              />
                            ))}
                          </div>
                        )}

                        <div className="p-3 rounded-lg bg-white border border-[#E0D5C7]">
                          <div className="text-[10px] font-bold text-[#7A6354] mb-1">
                            إجابة المتدرب المكتوبة:
                          </div>
                          {!isUnanswered ? (
                            <div className="text-xs text-[#2B180D] leading-relaxed whitespace-pre-wrap">
                              <MathText text={String(traineeAns)} />
                            </div>
                          ) : (
                            <div className="text-xs text-[#A24838] italic">
                              لم يقم المتدرب بكتابة إجابة لهذا السؤال.
                            </div>
                          )}
                        </div>

                        {(q.correctAnswer || q.modelAnswerImage) && (
                          <div className="p-3 rounded-lg bg-[#EBF3EC]/65 border border-[#C5DEC9]">
                            <div className="text-[10px] font-bold text-[#3A5A40] mb-1">
                              الإجابة النموذجية المعتمدة:
                            </div>
                            {q.correctAnswer && (
                              <div className="text-xs text-[#2B180D] leading-relaxed whitespace-pre-wrap">
                                <MathText text={String(q.correctAnswer)} />
                              </div>
                            )}
                            {q.modelAnswerImage && (
                              <img
                                src={q.modelAnswerImage}
                                alt="صورة الإجابة النموذجية"
                                className="mt-2 max-h-32 rounded-lg border border-[#C5DEC9] bg-white p-1 object-contain"
                              />
                            )}
                          </div>
                        )}

                        {q.explanation && (
                          <div className="p-2.5 rounded-lg bg-white border border-[#E6DACD] text-[11px] text-[#5C4535]">
                            <strong className="text-[#8A5832]">التوضيح العلمي: </strong>
                            <MathText text={q.explanation} />
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              ) : (
                <div className="space-y-2">
                  {Object.keys(submission.answers || {}).length === 0 ? (
                    <div className="p-6 rounded-xl bg-[#FAF7F2] border border-dashed border-[#DDD0C0] text-center text-xs text-[#7A6354]">
                      لا تتوفر إجابات مسجلة تفصيلية لهذه المحاولة أو تم حذف بنود الاختبار المرتبطة.
                    </div>
                  ) : (
                    Object.entries(submission.answers).map(([qKey, ansVal], idx) => (
                      <div
                        key={qKey}
                        className="p-3 rounded-xl bg-[#FAF7F2] border border-[#E0D5C7] flex items-center justify-between gap-3 text-xs"
                      >
                        <div className="font-bold text-[#4B3425]">
                          السؤال #{idx + 1} <span className="text-[10px] font-mono text-[#7A6354]">({qKey})</span>
                        </div>
                        <div className="font-semibold text-[#2B180D]">
                          <MathText text={String(ansVal)} />
                        </div>
                      </div>
                    ))
                  )}
                </div>
              )}
            </div>

            {/* Official Print Footer */}
            <div className="pt-4 border-t border-[#E6DACD] grid grid-cols-2 gap-6 text-[11px] font-bold text-[#5C4535]">
              <div>مدرب المقرر التدريبي: _______________________</div>
              <div className="text-left">اعتماد شؤون المتدربين والتقويم: _______________________</div>
            </div>
          </div>
        </div>

        {/* Bottom Modal Footer */}
        <div className="no-print pt-3 border-t border-[#E6DACD] flex flex-wrap items-center justify-between gap-3 shrink-0">
          <span className="text-[11px] text-[#7A6354]">
            يمكنك طباعة استجابات هذه المحاولة مباشرة أو حفظها بصيغة PDF.
          </span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-xl bg-[#E2D5C7] text-[#4A3222] font-bold text-xs cursor-pointer"
            >
              إغلاق
            </button>
            <button
              type="button"
              disabled={isExportingPdf}
              onClick={handleDownloadPdf}
              className="px-4 py-2.5 rounded-xl bg-white hover:bg-[#FAF0E4] disabled:opacity-45 border border-[#D8C7B5] text-[#3E2718] font-black text-xs flex items-center gap-2 cursor-pointer shadow-xs"
            >
              <FileDown className="w-4 h-4 text-[#8A5832]" />
              <span>{isExportingPdf ? 'جاري التصدير...' : 'تحميل الاستجابات PDF'}</span>
            </button>
            <button
              type="button"
              onClick={handlePrint}
              className="px-5 py-2.5 rounded-xl bg-[#3E2718] hover:bg-[#2B1B10] text-[#FAF7F2] font-black text-xs flex items-center gap-2 cursor-pointer shadow-md"
            >
              <Printer className="w-4 h-4 text-[#E2B77D]" />
              <span>طباعة استجابات المحاولة</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
