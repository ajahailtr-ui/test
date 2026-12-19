import React from 'react';

interface LogoProps {
  size?: 'sm' | 'md' | 'lg' | 'xl';
  showText?: boolean;
  className?: string;
  onClick?: () => void;
}

export const Logo: React.FC<LogoProps> = ({
  size = 'md',
  showText = true,
  className = '',
  onClick
}) => {
  const sizeMap = {
    sm: { symbol: 'w-8 h-8', textTitle: 'text-sm', textSub: 'text-[9px]' },
    md: { symbol: 'w-12 h-12', textTitle: 'text-base font-bold', textSub: 'text-[11px]' },
    lg: { symbol: 'w-20 h-20', textTitle: 'text-2xl font-bold', textSub: 'text-xs' },
    xl: { symbol: 'w-32 h-32', textTitle: 'text-3xl font-extrabold', textSub: 'text-sm' }
  };

  const currentSize = sizeMap[size];

  return (
    <div
      onClick={onClick}
      className={`inline-flex flex-col items-center select-none ${onClick ? 'cursor-pointer hover:opacity-95' : ''} ${className}`}
      dir="rtl"
    >
      {/* Precision Emblem in Warm Orange-Brown (برتقالي بني) */}
      <div className={`relative ${currentSize.symbol} shrink-0 flex items-center justify-center`}>
        <svg
          viewBox="0 0 160 120"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
          className="w-full h-full drop-shadow-[0_4px_16px_rgba(195,89,25,0.35)]"
        >
          <defs>
            <linearGradient id="orangeBrownTop" x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="#F28538" />
              <stop offset="45%" stopColor="#C85A17" />
              <stop offset="100%" stopColor="#8A3705" />
            </linearGradient>
            <linearGradient id="orangeBrownBottom" x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="#FFA654" />
              <stop offset="55%" stopColor="#BA4F11" />
              <stop offset="100%" stopColor="#752C03" />
            </linearGradient>
            <linearGradient id="orangeBrownArrow" x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="#F5ECE5" />
              <stop offset="50%" stopColor="#D4A77D" />
              <stop offset="100%" stopColor="#875629" />
            </linearGradient>
          </defs>

          {/* Upper Slanted Wing / Book Top */}
          <path
            d="M25 15 L105 15 L125 50 L45 50 Z"
            fill="url(#orangeBrownTop)"
            rx="4"
          />

          {/* Middle Connecting Contour & Lower Spine */}
          <path
            d="M45 54 L110 54 C122 54 128 62 124 72 C120 81 112 85 102 85 L50 85 C42 85 36 91 36 98 C36 104 42 108 50 108 L115 108 L115 116 L45 116 C30 116 22 105 22 95 C22 84 30 76 42 74 C36 70 34 62 38 56 Z"
            fill="url(#orangeBrownBottom)"
          />

          {/* Forward Compass Arrowhead */}
          <polygon
            points="128,45 152,70 128,95"
            fill="url(#orangeBrownArrow)"
            className="drop-shadow-sm"
          />
        </svg>
      </div>

      {showText && (
        <div className="text-center mt-2.5">
          {/* Wordmark in Rich Navy Blue (كحلي) as requested */}
          <div className={`${currentSize.textTitle} text-[#0F2A4A] tracking-wide font-black`}>
            معهد أجا العالي للتدريب
          </div>
          <div className={`${currentSize.textSub} text-[#526D82] font-semibold tracking-wider uppercase font-sans mt-0.5`}>
            Aja High Institute For Training
          </div>
        </div>
      )}
    </div>
  );
};
