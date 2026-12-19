import React from 'react';
import { parseMathSegments, renderKatexToHtml } from '../../utils/mathRenderer';

interface MathTextProps {
  text: string | number | undefined | null;
  className?: string;
}

/**
 * Renders mixed Arabic RTL text and LaTeX mathematical equations / arithmetic
 * formulas ($...$, $$...$$, \(...\), \[...\]) using KaTeX with proper LTR isolation.
 */
export const MathText: React.FC<MathTextProps> = ({ text, className = '' }) => {
  if (text === undefined || text === null) return null;
  const raw = String(text);
  if (!raw) return null;

  const segments = parseMathSegments(raw);

  if (segments.length === 0) {
    return <span className={className}>{raw}</span>;
  }

  return (
    <span className={`leading-relaxed ${className}`}>
      {segments.map((seg, idx) => {
        if (seg.type === 'text') {
          return (
            <span key={idx} className="whitespace-pre-line">
              {seg.content}
            </span>
          );
        }

        const isBlock = seg.type === 'block';
        const { html } = renderKatexToHtml(seg.content, isBlock);

        if (isBlock) {
          return (
            <span
              key={idx}
              dir="ltr"
              className="math-block block my-2 py-2 px-3 rounded-xl bg-[#FAF7F2] border border-[#E6DACD] overflow-x-auto text-center text-[#2B180D]"
              dangerouslySetInnerHTML={{ __html: html }}
            />
          );
        }

        return (
          <span
            key={idx}
            dir="ltr"
            className="math-inline inline-block align-middle mx-1 px-1 rounded bg-[#FAF7F2]/80 text-[#2B180D]"
            dangerouslySetInnerHTML={{ __html: html }}
          />
        );
      })}
    </span>
  );
};
