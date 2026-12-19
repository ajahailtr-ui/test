import { DepartmentId } from '../types';
import { formatFullLevelLabel, formatLevelLabel } from './levels';

interface ExamBannerParams {
  title: string;
  courseName: string;
  departmentId: DepartmentId;
  levelNumber?: number;
}

export function generateExamIdentityBanner({
  title,
  courseName,
  departmentId,
  levelNumber = 1
}: ExamBannerParams): string {
  const deptConfigs: Record<
    DepartmentId,
    {
      themeName: string;
      color1: string;
      color2: string;
      color3: string;
      badgeBg: string;
      pattern: string;
      iconPath: string;
    }
  > = {
    civil: {
      themeName: 'الإنشاءات المدنية',
      color1: '#26150B',
      color2: '#4A2A15',
      color3: '#8A5832',
      badgeBg: '#C89D66',
      // Blueprint grid & structural columns
      pattern: `
        <defs>
          <pattern id="grid" width="40" height="40" patternUnits="userSpaceOnUse">
            <path d="M 40 0 L 0 0 0 40" fill="none" stroke="rgba(200,157,102,0.12)" stroke-width="1"/>
            <path d="M 0 20 L 40 20 M 20 0 L 20 40" fill="none" stroke="rgba(200,157,102,0.06)" stroke-width="0.5"/>
          </pattern>
        </defs>
        <rect width="100%" height="100%" fill="url(#grid)" />
        <path d="M 650 40 L 780 180 L 680 260 L 550 120 Z" fill="none" stroke="rgba(200,157,102,0.18)" stroke-width="2" />
        <path d="M 680 70 L 750 150 M 610 100 L 710 210" fill="none" stroke="rgba(200,157,102,0.1)" stroke-width="1.5" />
      `,
      iconPath: 'M 19 21 V 5 a 2 2 0 0 0 -2 -2 H 7 a 2 2 0 0 0 -2 2 v 16 M 9 9 h 1 M 9 13 h 1 M 9 17 h 1 M 14 9 h 1 M 14 13 h 1 M 14 17 h 1'
    },
    surveying: {
      themeName: 'المساحة والجيوديسيا',
      color1: '#0F2618',
      color2: '#1C3D27',
      color3: '#3A5A40',
      badgeBg: '#588157',
      // Topographic contour curves and crosshairs
      pattern: `
        <defs>
          <radialGradient id="radar" cx="80%" cy="50%" r="60%">
            <stop offset="0%" stop-color="rgba(88,129,87,0.3)" />
            <stop offset="100%" stop-color="rgba(0,0,0,0)" />
          </radialGradient>
        </defs>
        <circle cx="680" cy="130" r="110" fill="none" stroke="rgba(88,129,87,0.22)" stroke-width="1.5" stroke-dasharray="4 4" />
        <circle cx="680" cy="130" r="70" fill="none" stroke="rgba(88,129,87,0.3)" stroke-width="1.5" />
        <circle cx="680" cy="130" r="30" fill="none" stroke="rgba(88,129,87,0.45)" stroke-width="2" />
        <line x1="540" y1="130" x2="820" y2="130" stroke="rgba(88,129,87,0.25)" stroke-width="1" />
        <line x1="680" y1="10" x2="680" y2="250" stroke="rgba(88,129,87,0.25)" stroke-width="1" />
      `,
      iconPath: 'M 12 2 L 12 22 M 2 12 L 22 12 M 19 12 A 7 7 0 0 1 12 19 A 7 7 0 0 1 5 12 A 7 7 0 0 1 19 12'
    },
    software: {
      themeName: 'برمجيات الحاسب والويب',
      color1: '#0B1D33',
      color2: '#132F52',
      color3: '#1E497D',
      badgeBg: '#2A6F97',
      // Code matrix, brackets and nodes
      pattern: `
        <defs>
          <pattern id="dotNet" width="30" height="30" patternUnits="userSpaceOnUse">
            <circle cx="3" cy="3" r="1.5" fill="rgba(66,133,244,0.15)" />
          </pattern>
        </defs>
        <rect width="100%" height="100%" fill="url(#dotNet)" />
        <path d="M 640 60 L 590 130 L 640 200" fill="none" stroke="rgba(66,133,244,0.3)" stroke-width="4" stroke-linecap="round" stroke-linejoin="round" />
        <path d="M 720 60 L 770 130 L 720 200" fill="none" stroke="rgba(66,133,244,0.3)" stroke-width="4" stroke-linecap="round" stroke-linejoin="round" />
        <line x1="690" y1="50" x2="670" y2="210" stroke="rgba(66,133,244,0.4)" stroke-width="3" stroke-linecap="round" />
      `,
      iconPath: 'M 16 18 L 22 12 L 16 6 M 8 6 L 2 12 L 8 18'
    },
    medical: {
      themeName: 'الأجهزة الطبية الحيوية',
      color1: '#260B12',
      color2: '#471421',
      color3: '#782338',
      badgeBg: '#A63446',
      // ECG heartbeat waveform & calibration grid
      pattern: `
        <path d="M 500 130 L 580 130 L 600 70 L 620 190 L 640 100 L 655 140 L 670 130 L 800 130" fill="none" stroke="rgba(226,149,120,0.4)" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" />
        <circle cx="600" cy="70" r="4" fill="rgba(226,149,120,0.7)" />
        <circle cx="620" cy="190" r="4" fill="rgba(226,149,120,0.7)" />
      `,
      iconPath: 'M 22 12 h -4 l -3 9 L 9 3 l -3 9 H 2'
    },
    bridging: {
      themeName: 'القسم التجسيري (المستوى التكميلي)',
      color1: '#23160E',
      color2: '#462C1A',
      color3: '#7B512D',
      badgeBg: '#C89D66',
      pattern: `
        <defs>
          <pattern id="bridgeGrid" width="36" height="36" patternUnits="userSpaceOnUse">
            <path d="M 36 0 L 0 0 0 36" fill="none" stroke="rgba(226,183,125,0.12)" stroke-width="1"/>
          </pattern>
        </defs>
        <rect width="100%" height="100%" fill="url(#bridgeGrid)" />
        <path d="M 540 175 Q 680 70 820 175" fill="none" stroke="rgba(226,183,125,0.35)" stroke-width="3" />
        <line x1="540" y1="175" x2="820" y2="175" stroke="rgba(226,183,125,0.28)" stroke-width="2" />
      `,
      iconPath: 'M 22 10 v 6 M 2 10 l 10 -5 l 10 5 l -10 5 Z M 6 12 v 5 c 3 3 9 3 12 0 v -5'
    }
  };

  const config = deptConfigs[departmentId] || deptConfigs.civil;
  const cleanTitle = (title || 'اختبار تقييم الكفاءة الهندسية').replace(/["'<>]/g, '');
  const cleanCourse = (courseName || 'المقرر التخصصي').replace(/["'<>]/g, '');

  const svg = `
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 900 260" width="100%" height="100%">
  <defs>
    <linearGradient id="bgGrad" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="${config.color1}" />
      <stop offset="60%" stop-color="${config.color2}" />
      <stop offset="100%" stop-color="${config.color3}" />
    </linearGradient>
    <linearGradient id="badgeGrad" x1="0%" y1="0%" x2="100%" y2="0%">
      <stop offset="0%" stop-color="${config.badgeBg}" />
      <stop offset="100%" stop-color="${config.color3}" />
    </linearGradient>
  </defs>

  <!-- Background base -->
  <rect width="900" height="260" rx="20" fill="url(#bgGrad)" />

  <!-- Thematic Pattern Layer -->
  ${config.pattern}

  <!-- Subtle Vignette / Shading Overlay -->
  <rect width="900" height="260" rx="20" fill="none" stroke="rgba(255,255,255,0.12)" stroke-width="2" />
  <rect width="900" height="6" rx="3" fill="${config.badgeBg}" />

  <!-- Right: Decorative Institute & Department Badge -->
  <g transform="translate(40, 30)">
    <!-- Small Category Pill -->
    <rect x="0" y="0" width="260" height="28" rx="14" fill="rgba(255,255,255,0.1)" stroke="rgba(255,255,255,0.2)" stroke-width="1" />
    <text x="245" y="19" font-family="'Cairo', 'IBM Plex Sans Arabic', sans-serif" font-size="11" font-weight="700" fill="#EAE0D5" text-anchor="end">
      معهد أجا العالي للتدريب • ${config.themeName}
    </text>

    <!-- Exam Title -->
    <text x="820" y="75" font-family="'Cairo', 'IBM Plex Sans Arabic', sans-serif" font-size="24" font-weight="900" fill="#FFFFFF" text-anchor="end">
      ${cleanTitle}
    </text>

    <!-- Course & Level Badge -->
    <g transform="translate(560, 98)">
      <rect x="0" y="0" width="260" height="32" rx="16" fill="url(#badgeGrad)" />
      <text x="245" y="21" font-family="'Cairo', 'IBM Plex Sans Arabic', sans-serif" font-size="13" font-weight="800" fill="#FFFFFF" text-anchor="end">
        مقرر: ${cleanCourse}
      </text>
    </g>

    <!-- Additional Level Indicator & Academic Year -->
    <g transform="translate(380, 98)">
      <rect x="0" y="0" width="165" height="32" rx="16" fill="rgba(0,0,0,0.3)" stroke="rgba(255,255,255,0.15)" stroke-width="1" />
      <text x="150" y="21" font-family="'Cairo', 'IBM Plex Sans Arabic', sans-serif" font-size="12" font-weight="700" fill="#F0E6D8" text-anchor="end">
        ${formatFullLevelLabel(levelNumber)}
      </text>
    </g>

    <!-- Footer Security & Authentication Text -->
    <text x="820" y="165" font-family="'Cairo', 'IBM Plex Sans Arabic', sans-serif" font-size="11" font-weight="500" fill="rgba(255,255,255,0.7)" text-anchor="end">
      اختبار رسمي مؤتمت • بيئة الاختبارات الرقمية الذكية المعتمدة • تقييم الكفاءة والتحصيل
    </text>
  </g>
</svg>
`.trim();

  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
}

interface CourseBannerParams {
  code: string;
  nameAr: string;
  nameEn?: string;
  departmentId: DepartmentId;
  level?: number;
}

export function generateCourseBanner({
  code,
  nameAr,
  nameEn = '',
  departmentId,
  level = 1
}: CourseBannerParams): string {
  const deptStyles: Record<
    DepartmentId,
    {
      deptLabel: string;
      bgStart: string;
      bgMid: string;
      bgEnd: string;
      accent: string;
      motif: string;
    }
  > = {
    civil: {
      deptLabel: 'قسم الإنشاءات المدنية',
      bgStart: '#2A180D',
      bgMid: '#4E2D18',
      bgEnd: '#7C4B28',
      accent: '#E2B77D',
      motif: `
        <defs>
          <pattern id="civilGrid" width="32" height="32" patternUnits="userSpaceOnUse">
            <path d="M 32 0 L 0 0 0 32" fill="none" stroke="rgba(226,183,125,0.14)" stroke-width="1"/>
          </pattern>
        </defs>
        <rect width="100%" height="100%" fill="url(#civilGrid)" />
        <polygon points="80,190 150,70 220,190" fill="none" stroke="rgba(226,183,125,0.28)" stroke-width="2.5"/>
        <line x1="115" y1="130" x2="185" y2="130" stroke="rgba(226,183,125,0.25)" stroke-width="2"/>
        <rect x="65" y="190" width="170" height="10" rx="4" fill="rgba(226,183,125,0.22)"/>
      `
    },
    surveying: {
      deptLabel: 'قسم المساحة',
      bgStart: '#12291B',
      bgMid: '#21472E',
      bgEnd: '#3A5A40',
      accent: '#A3C9A8',
      motif: `
        <circle cx="150" cy="120" r="78" fill="none" stroke="rgba(163,201,168,0.22)" stroke-width="1.5" stroke-dasharray="5 5"/>
        <circle cx="150" cy="120" r="48" fill="none" stroke="rgba(163,201,168,0.32)" stroke-width="1.5"/>
        <circle cx="150" cy="120" r="18" fill="none" stroke="rgba(163,201,168,0.45)" stroke-width="2"/>
        <line x1="50" y1="120" x2="250" y2="120" stroke="rgba(163,201,168,0.25)" stroke-width="1"/>
        <line x1="150" y1="30" x2="150" y2="210" stroke="rgba(163,201,168,0.25)" stroke-width="1"/>
      `
    },
    software: {
      deptLabel: 'قسم برمجيات الحاسب',
      bgStart: '#0D2137',
      bgMid: '#163659',
      bgEnd: '#235284',
      accent: '#8ECAE6',
      motif: `
        <defs>
          <pattern id="softDots" width="24" height="24" patternUnits="userSpaceOnUse">
            <circle cx="4" cy="4" r="1.4" fill="rgba(142,202,230,0.16)" />
          </pattern>
        </defs>
        <rect width="100%" height="100%" fill="url(#softDots)" />
        <path d="M 125 75 L 85 120 L 125 165" fill="none" stroke="rgba(142,202,230,0.35)" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/>
        <path d="M 185 75 L 225 120 L 185 165" fill="none" stroke="rgba(142,202,230,0.35)" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/>
        <line x1="168" y1="68" x2="142" y2="172" stroke="rgba(142,202,230,0.45)" stroke-width="3" stroke-linecap="round"/>
      `
    },
    medical: {
      deptLabel: 'قسم الأجهزة الطبية',
      bgStart: '#2B0D14',
      bgMid: '#4E1826',
      bgEnd: '#7B283C',
      accent: '#F4A29E',
      motif: `
        <path d="M 40 125 L 95 125 L 115 72 L 135 178 L 155 95 L 170 135 L 185 125 L 260 125" fill="none" stroke="rgba(244,162,158,0.42)" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/>
        <circle cx="115" cy="72" r="4" fill="rgba(244,162,158,0.75)"/>
        <circle cx="135" cy="178" r="4" fill="rgba(244,162,158,0.75)"/>
      `
    },
    bridging: {
      deptLabel: 'قسم تجسيري (المستوى التكميلي)',
      bgStart: '#23160E',
      bgMid: '#462C1A',
      bgEnd: '#7B512D',
      accent: '#E2B77D',
      motif: `
        <path d="M 45 165 Q 150 65 255 165" fill="none" stroke="rgba(226,183,125,0.38)" stroke-width="3"/>
        <line x1="45" y1="165" x2="255" y2="165" stroke="rgba(226,183,125,0.3)" stroke-width="2"/>
        <line x1="150" y1="115" x2="150" y2="165" stroke="rgba(226,183,125,0.28)" stroke-width="1.5"/>
      `
    }
  };

  const style = deptStyles[departmentId] || deptStyles.civil;
  const safeNameAr = (nameAr || 'مقرر تدريبي معتمد').replace(/["'<>]/g, '');
  const safeNameEn = (nameEn || '').replace(/["'<>]/g, '');
  const safeCode = (code || 'CRS-100').replace(/["'<>]/g, '');

  const svg = `
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 800 220" width="100%" height="100%">
  <defs>
    <linearGradient id="courseBg" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="${style.bgStart}" />
      <stop offset="55%" stop-color="${style.bgMid}" />
      <stop offset="100%" stop-color="${style.bgEnd}" />
    </linearGradient>
  </defs>
  <rect width="800" height="220" fill="url(#courseBg)" />
  ${style.motif}
  <rect width="800" height="5" fill="${style.accent}" />

  <g transform="translate(0, 0)">
    <rect x="520" y="24" width="245" height="26" rx="13" fill="rgba(255,255,255,0.12)" stroke="rgba(255,255,255,0.22)" stroke-width="1"/>
    <text x="752" y="41" font-family="'Cairo', 'IBM Plex Sans Arabic', sans-serif" font-size="11" font-weight="700" fill="#F6F1EA" text-anchor="end">
      معهد أجا العالي • ${style.deptLabel}
    </text>

    <text x="765" y="95" font-family="'Cairo', 'IBM Plex Sans Arabic', sans-serif" font-size="25" font-weight="900" fill="#FFFFFF" text-anchor="end">
      ${safeNameAr}
    </text>

    ${safeNameEn ? `<text x="765" y="124" font-family="'IBM Plex Sans Arabic', sans-serif" font-size="13" font-weight="600" fill="${style.accent}" text-anchor="end">${safeNameEn}</text>` : ''}

    <g transform="translate(615, 148)">
      <rect x="0" y="0" width="150" height="30" rx="15" fill="${style.accent}" />
      <text x="75" y="20" font-family="monospace" font-size="13" font-weight="900" fill="#1E120A" text-anchor="middle">
        ${safeCode}
      </text>
    </g>

    <g transform="translate(450, 148)">
      <rect x="0" y="0" width="150" height="30" rx="15" fill="rgba(0,0,0,0.35)" stroke="rgba(255,255,255,0.2)" stroke-width="1" />
      <text x="75" y="20" font-family="'Cairo', 'IBM Plex Sans Arabic', sans-serif" font-size="12" font-weight="700" fill="#FFFFFF" text-anchor="middle">
        ${formatLevelLabel(level)}
      </text>
    </g>
  </g>
</svg>
`.trim();

  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
}

