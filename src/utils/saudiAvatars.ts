export interface SaudiAvatarPreset {
  id: string;
  label: string;
  url: string;
}

interface AvatarVariantConfig {
  id: string;
  label: string;
  bgStart: string;
  bgEnd: string;
  skinLight: string;
  skinBase: string;
  skinShadow: string;
  headgear: 'shemagh' | 'ghutra';
  beard: 'full' | 'goatee' | 'stubble' | 'clean';
  glasses?: boolean;
  smile: 'warm' | 'confident' | 'calm';
}

function buildSaudiCartoonSvgDataUrl(v: AvatarVariantConfig): string {
  const isShemagh = v.headgear === 'shemagh';
  const patternId = `shm-${v.id}`;
  const skinGradId = `skin-${v.id}`;
  const bgGradId = `bg-${v.id}`;
  const thobeGradId = `thobe-${v.id}`;

  const shemaghPattern = isShemagh
    ? `<pattern id="${patternId}" width="8" height="8" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
        <rect width="8" height="8" fill="#FAF7F4"/>
        <path d="M0 0 L8 0 M0 4 L8 4" stroke="#B91C1C" stroke-width="1.4" opacity="0.88"/>
        <path d="M0 0 L0 8 M4 0 L4 8" stroke="#991B1B" stroke-width="0.9" opacity="0.55"/>
        <circle cx="2" cy="2" r="0.7" fill="#DC2626" opacity="0.65"/>
      </pattern>`
    : '';

  const clothFill = isShemagh ? `url(#${patternId})` : '#FBF9F6';

  const beardSvg =
    v.beard === 'full'
      ? `<path d="M35 55 C35 67 43 74 50 74 C57 74 65 67 65 55 C63 59 58 63 50 63 C42 63 37 59 35 55 Z" fill="#1F1612"/>
         <path d="M43 57 Q50 55.5 57 57" stroke="#1F1612" stroke-width="2.1" stroke-linecap="round" fill="none"/>`
      : v.beard === 'goatee'
      ? `<path d="M42 57 Q50 55.5 58 57" stroke="#241914" stroke-width="2" stroke-linecap="round" fill="none"/>
         <path d="M43 61 C44 68 47 71 50 71 C53 71 56 68 57 61 C54 63 46 63 43 61 Z" fill="#241914"/>`
      : v.beard === 'stubble'
      ? `<path d="M37 56 C38 66 44 71 50 71 C56 71 62 66 63 56 C60 61 55 64 50 64 C45 64 40 61 37 56 Z" fill="#2C1E18" opacity="0.28"/>
         <path d="M43 57 Q50 55.8 57 57" stroke="#2C1E18" stroke-width="1.6" stroke-linecap="round" opacity="0.7" fill="none"/>`
      : '';

  const mouthPath =
    v.smile === 'warm'
      ? `<path d="M44 60 Q50 64.5 56 60" stroke="#FFF8F0" stroke-width="1.8" stroke-linecap="round" fill="none"/>`
      : v.smile === 'confident'
      ? `<path d="M45 60 Q50 63.5 56 59" stroke="#F8E7D8" stroke-width="1.6" stroke-linecap="round" fill="none"/>`
      : `<path d="M45.5 60.5 Q50 62.5 54.5 60.5" stroke="#8C583E" stroke-width="1.5" stroke-linecap="round" fill="none"/>`;

  const glassesSvg = v.glasses
    ? `<g stroke="#2B1C12" stroke-width="1.4" fill="rgba(255,255,255,0.16)">
        <rect x="37.5" y="42.5" width="10.5" height="7" rx="2.5"/>
        <rect x="52" y="42.5" width="10.5" height="7" rx="2.5"/>
        <line x1="48" y1="45.5" x2="52" y2="45.5"/>
      </g>`
    : '';

  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100" width="160" height="160">
    <defs>
      <linearGradient id="${bgGradId}" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0%" stop-color="${v.bgStart}"/>
        <stop offset="100%" stop-color="${v.bgEnd}"/>
      </linearGradient>
      <radialGradient id="${skinGradId}" cx="45%" cy="38%" r="60%">
        <stop offset="0%" stop-color="${v.skinLight}"/>
        <stop offset="65%" stop-color="${v.skinBase}"/>
        <stop offset="100%" stop-color="${v.skinShadow}"/>
      </radialGradient>
      <linearGradient id="${thobeGradId}" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0%" stop-color="#FFFFFF"/>
        <stop offset="100%" stop-color="#ECE3D8"/>
      </linearGradient>
      ${shemaghPattern}
    </defs>
    <rect width="100" height="100" rx="50" fill="url(#${bgGradId})"/>
    <circle cx="50" cy="48" r="42" fill="#FFFFFF" opacity="0.1"/>
    <!-- Saudi Thobe & Collar -->
    <path d="M16 100 C18 79 31 73 50 73 C69 73 82 79 84 100 Z" fill="url(#${thobeGradId})"/>
    <path d="M41 73 L50 86 L59 73 Z" fill="#EFE7DC"/>
    <rect x="44" y="68" width="12" height="8" rx="3" fill="url(#${skinGradId})"/>
    <path d="M42 73 L50 79 L58 73" stroke="#D5C7B6" stroke-width="1.3" fill="none"/>
    <line x1="50" y1="79" x2="50" y2="95" stroke="#DDD0C0" stroke-width="1.2"/>
    <circle cx="50" cy="84" r="1.1" fill="#8A5832"/>
    <circle cx="50" cy="90" r="1.1" fill="#8A5832"/>
    <!-- Back & Shoulder Shemagh/Ghutra Drape -->
    <path d="M22 86 C20 55 24 27 50 24 C76 27 80 55 78 86 C71 80 68 74 67 60 L33 60 C32 74 29 80 22 86 Z" fill="${clothFill}" stroke="#D8C9BC" stroke-width="0.8"/>
    <!-- Ears -->
    <ellipse cx="33" cy="49" rx="2.8" ry="4.6" fill="${v.skinShadow}"/>
    <ellipse cx="67" cy="49" rx="2.8" ry="4.6" fill="${v.skinShadow}"/>
    <!-- 3D Shaded Face -->
    <path d="M34 40 C34 31 66 31 66 40 L65 55 C65 65 57 71 50 71 C43 71 35 65 35 55 Z" fill="url(#${skinGradId})"/>
    <!-- Top Shemagh/Ghutra Fold & Taqiyah -->
    <path d="M31 38 C32 23 68 23 69 38 C63 32 57 30 50 30 C43 30 37 32 31 38 Z" fill="${clothFill}" stroke="#D5C5B5" stroke-width="0.7"/>
    <!-- Black Saudi Iqal (3D Double Band) -->
    <path d="M32 32.5 Q50 27.5 68 32.5" stroke="#18120F" stroke-width="4.2" stroke-linecap="round" fill="none"/>
    <path d="M33 31.2 Q50 26.5 67 31.2" stroke="#3F322B" stroke-width="1.2" stroke-linecap="round" fill="none"/>
    <path d="M32 35 Q50 30.2 68 35" stroke="#120D0B" stroke-width="2.6" stroke-linecap="round" fill="none"/>
    <!-- Eyebrows -->
    <path d="M39 41.5 Q43 39.8 46.5 41.5" stroke="#241812" stroke-width="1.7" stroke-linecap="round" fill="none"/>
    <path d="M53.5 41.5 Q57 39.8 61 41.5" stroke="#241812" stroke-width="1.7" stroke-linecap="round" fill="none"/>
    <!-- Eyes with 3D Catchlight -->
    <ellipse cx="43" cy="45.8" rx="2.3" ry="2.5" fill="#1E1410"/>
    <ellipse cx="57" cy="45.8" rx="2.3" ry="2.5" fill="#1E1410"/>
    <circle cx="43.8" cy="44.9" r="0.85" fill="#FFFFFF"/>
    <circle cx="57.8" cy="44.9" r="0.85" fill="#FFFFFF"/>
    <!-- Nose Shading -->
    <path d="M50 45 L48.5 52.5 Q50 53.8 52 52.5" stroke="${v.skinShadow}" stroke-width="1.4" stroke-linecap="round" fill="none"/>
    <!-- Beard & Smile -->
    ${beardSvg}
    ${mouthPath}
    ${glassesSvg}
  </svg>`;

  return `data:image/svg+xml;utf8,${encodeURIComponent(svg)}`;
}

const AVATAR_VARIANTS: AvatarVariantConfig[] = [
  {
    id: 'saudi-1',
    label: 'شماغ أحمر - لحية خفيفة',
    bgStart: '#F2E5D5',
    bgEnd: '#D8B998',
    skinLight: '#F3C7A3',
    skinBase: '#E2AC82',
    skinShadow: '#C78C61',
    headgear: 'shemagh',
    beard: 'full',
    smile: 'warm'
  },
  {
    id: 'saudi-2',
    label: 'غترة بيضاء - نظارة طبية',
    bgStart: '#E8F0E8',
    bgEnd: '#B8D0BA',
    skinLight: '#F7D0AF',
    skinBase: '#E7B48C',
    skinShadow: '#CA936B',
    headgear: 'ghutra',
    beard: 'goatee',
    glasses: true,
    smile: 'confident'
  },
  {
    id: 'saudi-3',
    label: 'شماغ أحمر - سكسوكة أنيقة',
    bgStart: '#F5EAE0',
    bgEnd: '#DFC5AA',
    skinLight: '#ECC09B',
    skinBase: '#D9A177',
    skinShadow: '#BA8055',
    headgear: 'shemagh',
    beard: 'goatee',
    smile: 'warm'
  },
  {
    id: 'saudi-4',
    label: 'غترة بيضاء - شبابي',
    bgStart: '#EAF0F6',
    bgEnd: '#C1D1E2',
    skinLight: '#F5CCA9',
    skinBase: '#E3AF86',
    skinShadow: '#C48D64',
    headgear: 'ghutra',
    beard: 'stubble',
    smile: 'warm'
  },
  {
    id: 'saudi-5',
    label: 'شماغ أحمر - نظارة ولحية',
    bgStart: '#EFE4D6',
    bgEnd: '#C9A989',
    skinLight: '#F1C49E',
    skinBase: '#DEA67B',
    skinShadow: '#BF845A',
    headgear: 'shemagh',
    beard: 'full',
    glasses: true,
    smile: 'confident'
  },
  {
    id: 'saudi-6',
    label: 'غترة بيضاء - لحية كاملة',
    bgStart: '#F3EDE2',
    bgEnd: '#D6C4AD',
    skinLight: '#ECC19D',
    skinBase: '#D79E74',
    skinShadow: '#B87D54',
    headgear: 'ghutra',
    beard: 'full',
    smile: 'calm'
  },
  {
    id: 'saudi-7',
    label: 'شماغ أحمر - شبابي',
    bgStart: '#F7ECE1',
    bgEnd: '#E2C5A8',
    skinLight: '#F6CFAF',
    skinBase: '#E5B28B',
    skinShadow: '#C68F66',
    headgear: 'shemagh',
    beard: 'clean',
    smile: 'warm'
  },
  {
    id: 'saudi-8',
    label: 'غترة بيضاء - لحية خفيفة',
    bgStart: '#EDF2EC',
    bgEnd: '#C5D6C3',
    skinLight: '#F2C5A1',
    skinBase: '#DFA87F',
    skinShadow: '#C0865C',
    headgear: 'ghutra',
    beard: 'stubble',
    smile: 'confident'
  }
];

export const SAUDI_CARTOON_AVATARS: SaudiAvatarPreset[] = AVATAR_VARIANTS.map(v => ({
  id: v.id,
  label: v.label,
  url: buildSaudiCartoonSvgDataUrl(v)
}));

export function getDefaultSaudiAvatar(seed: string | number = 0): string {
  const str = String(seed);
  let hash = 0;
  for (let i = 0; i < str.length; i++) {
    hash = (hash * 31 + str.charCodeAt(i)) >>> 0;
  }
  const index = hash % SAUDI_CARTOON_AVATARS.length;
  return SAUDI_CARTOON_AVATARS[index].url;
}
