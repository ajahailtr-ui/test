import React, { useState } from 'react';
import {
  CheckCircle2,
  Download,
  ExternalLink,
  FileText,
  FolderOpen,
  HelpCircle,
  X
} from 'lucide-react';
import {
  EVALUATION_ATTACHMENTS,
  EVALUATION_DRIVE_FOLDER_URL
} from '../../../data/evaluationSeedData';
import {
  DRIVE_PACK_FILES,
  DRIVE_PACK_FOLDER_URL,
  TRAINER_PORTFOLIO_SUBFOLDER_URL
} from '../../../data/evaluationDrivePackData';

interface EvaluationAttachmentsModalProps {
  isOpen: boolean;
  onClose: () => void;
  onOpenFormsTab?: () => void;
}

export const EvaluationAttachmentsModal: React.FC<EvaluationAttachmentsModalProps> = ({
  isOpen,
  onClose,
  onOpenFormsTab
}) => {
  const [activeDocId, setActiveDocId] = useState<string>(EVALUATION_ATTACHMENTS[0].id);

  if (!isOpen) return null;

  const activeDoc =
    EVALUATION_ATTACHMENTS.find(d => d.id === activeDocId) || EVALUATION_ATTACHMENTS[0];

  return (
    <div
      className="fixed inset-0 z-50 bg-[#2B180D]/80 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto"
      dir="rtl"
    >
      <div className="bg-[#FAF7F2] border border-[#DDD0C0] rounded-3xl max-w-5xl w-full p-6 shadow-2xl space-y-5 my-6 max-h-[92vh] overflow-y-auto text-xs">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-[#E6DACD]">
          <div className="flex items-center gap-2.5">
            <div className="p-2.5 rounded-xl bg-[#EFE6DC] text-[#8A5832]">
              <FolderOpen className="w-5 h-5" />
            </div>
            <div>
              <h4 className="font-black text-sm text-[#2B180D]">
                ملفات ومرفقات تصميم التقويم ومراجعته (الترميز 5.3.1 و 5.3.2)
              </h4>
              <p className="text-[11px] text-[#7A6354]">
                الملفات الرسمية المرفقة في التطبيق مع إمكانية التحميل المباشر أو الفتح عبر Google Drive
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {onOpenFormsTab && (
              <button
                type="button"
                onClick={onOpenFormsTab}
                className="px-3.5 py-2 rounded-xl bg-[#3E2718] hover:bg-[#2B1B10] text-[#FAF7F2] font-bold text-xs inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
              >
                <FileText className="w-3.5 h-3.5 text-[#E2B77D]" />
                <span>فتح النماذج التفاعلية (10 قوالب)</span>
              </button>
            )}
            <a
              href={EVALUATION_DRIVE_FOLDER_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="px-3.5 py-2 rounded-xl bg-white border border-[#D8C7B5] hover:border-[#8A5832] text-[#3E2718] font-bold text-xs inline-flex items-center gap-1.5 whitespace-nowrap"
            >
              <ExternalLink className="w-3.5 h-3.5 text-[#8A5832]" />
              <span>فتح مجلد Google Drive</span>
            </a>
            <button
              type="button"
              onClick={onClose}
              className="p-2 rounded-xl bg-[#EDE3D6] text-[#4A3222] hover:text-[#2B180D] cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Document Selector Cards */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
          {EVALUATION_ATTACHMENTS.map(docItem => {
            const isSelected = docItem.id === activeDoc.id;
            return (
              <div
                key={docItem.id}
                className={`p-4 rounded-2xl border transition-all flex flex-col justify-between gap-3 ${
                  isSelected
                    ? 'bg-white border-[#8A5832] shadow-xs'
                    : 'bg-white/70 border-[#E0D5C7] hover:border-[#B89D82]'
                }`}
              >
                <div className="space-y-1">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono font-bold text-[11px] text-[#8A5832]">
                      مؤشر {docItem.code}
                    </span>
                    <span className="text-[10px] text-[#7A6354] tabular-nums">
                      {docItem.fileSizeLabel}
                    </span>
                  </div>
                  <h5 className="font-black text-sm text-[#2B180D]">{docItem.title}</h5>
                  <p className="text-[11px] text-[#6B5344] leading-relaxed">{docItem.subtitle}</p>
                </div>

                <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-[#EFE6DC]">
                  <button
                    type="button"
                    onClick={() => setActiveDocId(docItem.id)}
                    className={`flex-1 py-1.5 px-2.5 rounded-lg font-bold text-[11px] cursor-pointer whitespace-nowrap ${
                      isSelected
                        ? 'bg-[#3E2718] text-[#FAF7F2]'
                        : 'bg-[#FAF0E4] text-[#8A5832] hover:bg-[#F2E0CE]'
                    }`}
                  >
                    استعراض المحتوى
                  </button>
                  <a
                    href={docItem.localFileUrl}
                    download={docItem.title}
                    className="py-1.5 px-2.5 rounded-lg bg-[#EBF3EC] hover:bg-[#D8EAD9] text-[#3A5A40] border border-[#C5DEC9] font-bold text-[11px] inline-flex items-center gap-1 whitespace-nowrap"
                  >
                    <Download className="w-3.5 h-3.5" />
                    <span>تحميل الملف</span>
                  </a>
                </div>
              </div>
            );
          })}
        </div>

        {/* Active Document Extracted Content */}
        <div className="bg-white border border-[#DDD0C0] rounded-2xl p-5 space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-3 border-b border-[#EFE6DC]">
            <div>
              <div className="text-[11px] font-bold text-[#8A5832]">
                معاينة الوثيقة المرفقة · مؤشر {activeDoc.code}
              </div>
              <h5 className="text-base font-black text-[#2B180D]">{activeDoc.title}</h5>
              <p className="text-xs text-[#4B3425] mt-1 leading-relaxed">{activeDoc.indicatorSummary}</p>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <a
                href={activeDoc.localFileUrl}
                download={activeDoc.title}
                className="px-3.5 py-2 rounded-xl bg-[#3E2718] text-[#FAF7F2] font-bold text-xs inline-flex items-center gap-1.5 whitespace-nowrap"
              >
                <Download className="w-3.5 h-3.5 text-[#E2B77D]" />
                <span>تحميل (.docx)</span>
              </a>
              <a
                href={activeDoc.driveFileUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="px-3 py-2 rounded-xl bg-[#FAF7F2] border border-[#D8C7B5] text-[#4B3425] font-bold text-xs inline-flex items-center gap-1 whitespace-nowrap"
              >
                <ExternalLink className="w-3.5 h-3.5 text-[#8A5832]" />
                <span>Drive</span>
              </a>
            </div>
          </div>

          {/* Evidence Table */}
          <div className="space-y-2">
            <h6 className="font-black text-[#2B180D] flex items-center gap-1.5">
              <CheckCircle2 className="w-4 h-4 text-[#3A5A40]" />
              <span>الشواهد والأدلة المعتمدة في الملف</span>
            </h6>
            <div className="overflow-x-auto border border-[#E6DACD] rounded-xl">
              <table className="w-full text-right border-collapse">
                <thead>
                  <tr className="bg-[#FAF7F2] text-[11px] font-bold text-[#6D5545] border-b border-[#E6DACD]">
                    <th className="py-2 px-3 w-12 text-center">م</th>
                    <th className="py-2 px-3">الشاهد</th>
                    <th className="py-2 px-3">الأدلة والنماذج المقدمة</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#EFE6DC]">
                  {activeDoc.keyEvidence.map(ev => (
                    <tr key={ev.number}>
                      <td className="py-2 px-3 text-center font-bold tabular-nums">{ev.number}</td>
                      <td className="py-2 px-3 font-bold text-[#2B180D]">{ev.title}</td>
                      <td className="py-2 px-3 text-[#4B3425]">{ev.proof}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {/* External Reviewer Q&A + Featured Models */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            <div className="space-y-2.5">
              <h6 className="font-black text-[#2B180D] flex items-center gap-1.5">
                <HelpCircle className="w-4 h-4 text-[#8A5832]" />
                <span>الأسئلة التوجيهية وإجابات المقيم الخارجي</span>
              </h6>
              <div className="space-y-2">
                {activeDoc.externalReviewerQA.map((qa, idx) => (
                  <div
                    key={idx}
                    className="p-3 rounded-xl bg-[#FAF7F2] border border-[#EFE6DC] space-y-1"
                  >
                    <div className="font-bold text-[#2B180D]">{qa.question}</div>
                    <p className="text-[#4B3425] leading-relaxed">{qa.answer}</p>
                  </div>
                ))}
              </div>
            </div>

            <div className="space-y-2.5">
              <h6 className="font-black text-[#2B180D] flex items-center gap-1.5">
                <FileText className="w-4 h-4 text-[#3A5A40]" />
                <span>النماذج والأدلة العملية المضمنة</span>
              </h6>
              <ul className="space-y-2">
                {activeDoc.featuredModels.map((model, idx) => (
                  <li
                    key={idx}
                    className="p-3 rounded-xl bg-[#FAF7F2] border border-[#EFE6DC] font-medium text-[#2B180D] flex items-start gap-2"
                  >
                    <span className="font-mono font-bold text-[#8A5832] tabular-nums">
                      0{idx + 1}.
                    </span>
                    <span>{model}</span>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </div>

        {/* Drive Pack Documents (ملف مدرب كامل + ملاحظات المتدربين + مسارات الخريجين + دليل المتدرب) */}
        <div className="bg-white border border-[#DDD0C0] rounded-2xl p-5 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-3 border-b border-[#EFE6DC]">
            <div>
              <div className="text-[11px] font-bold text-[#8A5832]">
                حقيبة ملفات عمليات التقويم ودليل المتدرب المحدثة
              </div>
              <h5 className="text-sm font-black text-[#2B180D]">
                ملف المدرب الكامل (4 ملفات) · ملاحظات المتدربين · مسارات الخريجين · دليل المتدرب
              </h5>
            </div>
            <div className="flex flex-wrap items-center gap-2 shrink-0">
              <a
                href={DRIVE_PACK_FOLDER_URL}
                target="_blank"
                rel="noopener noreferrer"
                className="px-3 py-1.5 rounded-xl bg-[#FAF7F2] border border-[#D8C7B5] text-[#3E2718] font-bold text-[11px] inline-flex items-center gap-1"
              >
                <ExternalLink className="w-3.5 h-3.5 text-[#8A5832]" />
                <span>المجلد الرئيسي</span>
              </a>
              <a
                href={TRAINER_PORTFOLIO_SUBFOLDER_URL}
                target="_blank"
                rel="noopener noreferrer"
                className="px-3 py-1.5 rounded-xl bg-[#FAF0E4] border border-[#E0CEBA] text-[#8A5832] font-bold text-[11px] inline-flex items-center gap-1"
              >
                <ExternalLink className="w-3.5 h-3.5" />
                <span>مجلد ملف المدرب</span>
              </a>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
            {DRIVE_PACK_FILES.map(file => (
              <div
                key={file.id}
                className="p-3.5 rounded-2xl bg-[#FAF7F2] border border-[#E6DACD] flex flex-col justify-between gap-2.5"
              >
                <div>
                  <div className="flex items-center justify-between gap-2 mb-1">
                    <span className="text-[10px] font-bold text-[#8A5832]">{file.category}</span>
                    <span className="text-[10px] font-mono font-bold px-1.5 py-0.5 rounded bg-white border border-[#DDD0C0]">
                      {file.fileType}
                    </span>
                  </div>
                  <div className="font-bold text-[#2B180D] leading-snug">{file.title}</div>
                  <p className="text-[11px] text-[#6B5344] mt-1 leading-relaxed">{file.description}</p>
                </div>
                <div className="flex items-center gap-2 pt-2 border-t border-[#E6DACD]">
                  <a
                    href={file.localUrl}
                    download={file.title}
                    className="flex-1 py-1.5 px-2.5 rounded-lg bg-[#EBF3EC] hover:bg-[#DCEBDD] text-[#3A5A40] border border-[#C5DEC9] font-bold text-[11px] inline-flex items-center justify-center gap-1"
                  >
                    <Download className="w-3.5 h-3.5" />
                    <span>تحميل</span>
                  </a>
                  <a
                    href={file.driveUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="py-1.5 px-2.5 rounded-lg bg-white border border-[#D8C7B5] text-[#4B3425] font-bold text-[11px] inline-flex items-center gap-1"
                  >
                    <ExternalLink className="w-3 h-3 text-[#8A5832]" />
                    <span>Drive</span>
                  </a>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};
