import type { IconDesignSpec } from './IconDesignStudio';

export interface AutoIconMetadata {
  iconKey: string;
  labelEn: string;
  labelHi: string;
  description: string;
}

const PHRASE_TRANSLATIONS: Array<[RegExp, string]> = [
  [/\brepublic\s*day\b/gi, 'गणतंत्र दिवस'],
  [/\bindependence\s*day\b/gi, 'स्वतंत्रता दिवस'],
  [/\bnew\s*year\b/gi, 'नव वर्ष'],
  [/\bteachers?\s*day\b/gi, 'शिक्षक दिवस'],
  [/\bchildrens?\s*day\b/gi, 'बाल दिवस'],
  [/\braksha\s*bandhan\b/gi, 'रक्षाबंधन'],
  [/\bmakar\s*sankranti\b/gi, 'मकर संक्रांति'],
  [/\bmaha\s*shivratri\b/gi, 'महाशिवरात्रि'],
  [/\bganesh\s*chaturthi\b/gi, 'गणेश चतुर्थी'],
  [/\bexam\s*week\b/gi, 'परीक्षा सप्ताह'],
  [/\bmock\s*test\b/gi, 'मॉक टेस्ट'],
  [/\btest\s*series\b/gi, 'टेस्ट सीरीज़'],
  [/\bnsc\s*classes\b/gi, 'एनएससी क्लासेस'],
];

const WORD_TRANSLATIONS: Record<string, string> = {
  diwali: 'दिवाली',
  deepavali: 'दीपावली',
  holi: 'होली',
  gulal: 'गुलाल',
  navratri: 'नवरात्रि',
  dussehra: 'दशहरा',
  eid: 'ईद',
  christmas: 'क्रिसमस',
  rakhi: 'राखी',
  janmashtami: 'जन्माष्टमी',
  pongal: 'पोंगल',
  basant: 'वसंत',
  shivratri: 'शिवरात्रि',
  festival: 'उत्सव',
  fest: 'उत्सव',
  celebration: 'उत्सव',
  special: 'विशेष',
  gold: 'गोल्ड',
  golden: 'सुनहरा',
  royal: 'रॉयल',
  night: 'नाइट',
  dark: 'डार्क',
  classic: 'क्लासिक',
  modern: 'मॉडर्न',
  midnight: 'मिडनाइट',
  exam: 'परीक्षा',
  exams: 'परीक्षा',
  toppers: 'टॉपर्स',
  topper: 'टॉपर',
  trophy: 'ट्रॉफी',
  scholarship: 'छात्रवृत्ति',
  batch: 'बैच',
  results: 'परिणाम',
  result: 'परिणाम',
  icon: 'आइकन',
  theme: 'थीम',
  offer: 'ऑफर',
  custom: 'कस्टम',
  smart: 'स्मार्ट',
  classes: 'क्लासेस',
  app: 'ऐप',
  student: 'छात्र',
  students: 'छात्र',
  study: 'अध्ययन',
  revision: 'रिवीज़न',
  winter: 'शीतकालीन',
  summer: 'ग्रीष्मकालीन',
  monsoon: 'मानसून',
  freedom: 'आज़ादी',
  tricolor: 'तिरंगा',
  tiranga: 'तिरंगा',
  nsc: 'एनएससी',
  day: 'दिवस',
  week: 'सप्ताह',
  edition: 'संस्करण',
};

export function toSanitizedIconKey(raw: string, existingKeys: string[] = []): string {
  let base = (raw || '')
    .toLowerCase()
    .replace(/\.[a-z0-9]+$/i, '')
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '')
    .slice(0, 36);

  if (!base || !/^[a-z]/.test(base)) {
    base = `icon_${base || 'custom'}`;
  }
  if (base === 'default') {
    base = 'nsc_custom';
  }

  const taken = new Set(existingKeys.map((k) => String(k).toLowerCase()));
  if (!taken.has(base)) return base;

  let suffix = 2;
  while (taken.has(`${base}_${suffix}`) && suffix < 999) {
    suffix += 1;
  }
  return `${base}_${suffix}`;
}

export function humanizeLabelFromFilename(fileName: string): string {
  const withoutExt = (fileName || '')
    .replace(/\.[a-z0-9]+$/i, '')
    .replace(/^(ic_launcher_|launcher_icon_|icon_|img_|image_)/i, '')
    .replace(/[-_]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

  if (!withoutExt) return 'Festival Special Icon';

  return withoutExt
    .split(' ')
    .map((word) => {
      if (/^(nsc|ai|gk|gs|mp|up)$/i.test(word)) return word.toUpperCase();
      return word.charAt(0).toUpperCase() + word.slice(1).toLowerCase();
    })
    .join(' ');
}

export function translateEnglishLabelToHindi(labelEn: string): string {
  let text = (labelEn || '').trim();
  if (!text) return 'कस्टम आइकन';

  // Apply multi-word phrases first
  for (const [pattern, replacement] of PHRASE_TRANSLATIONS) {
    text = text.replace(pattern, replacement);
  }

  // Translate remaining ASCII words individually
  const tokens = text.split(/\s+/).map((tok) => {
    const clean = tok.toLowerCase().replace(/[^a-z0-9]/g, '');
    if (clean && WORD_TRANSLATIONS[clean]) {
      return WORD_TRANSLATIONS[clean];
    }
    return tok;
  });

  const joined = tokens.join(' ').trim();
  if (!/आइकन|उत्सव|दिवस|विशेष|परीक्षा/.test(joined)) {
    return `${joined} आइकन`.trim();
  }
  return joined;
}

export function autoGenerateIconMetadata(input: {
  fileName?: string;
  englishName?: string;
  existingKeys?: string[];
  preserveUniqueCheck?: boolean;
}): AutoIconMetadata {
  const rawName = (input.englishName || '').trim() || humanizeLabelFromFilename(input.fileName || '');
  const labelEn = rawName || 'Festival Special Icon';
  const iconKey = toSanitizedIconKey(labelEn, input.preserveUniqueCheck === false ? [] : input.existingKeys);
  const labelHi = translateEnglishLabelToHindi(labelEn);
  const description = `Auto-generated asset metadata for ${labelEn} (${iconKey}).`;
  return { iconKey, labelEn, labelHi, description };
}

export const AUTO_OCCASION_TEMPLATES: Array<{
  id: string;
  name: string;
  spec: Partial<IconDesignSpec>;
}> = [
  {
    id: 'diwali',
    name: 'Diwali Gold',
    spec: {
      iconKey: 'diwali_gold',
      labelEn: 'Diwali Gold',
      labelHi: 'दिवाली गोल्ड',
      bgType: 'radial',
      bgColor1: '#FDE047',
      bgColor2: '#F59E0B',
      bgColor3: '#9A3412',
      bgAngle: 135,
      fgMode: 'nsc_logo',
      overlayStyle: 'diyas',
      badgeText: '',
      insetPct: 16,
      fgScale: 1.0,
    },
  },
  {
    id: 'holi',
    name: 'Holi Gulal',
    spec: {
      iconKey: 'holi_gulal',
      labelEn: 'Holi Celebration',
      labelHi: 'होली उत्सव',
      bgType: 'linear',
      bgColor1: '#EC4899',
      bgColor2: '#8B5CF6',
      bgColor3: '#06B6D4',
      bgAngle: 135,
      fgMode: 'nsc_logo',
      overlayStyle: 'confetti',
      badgeText: '',
      insetPct: 16,
      fgScale: 1.0,
    },
  },
  {
    id: 'republic_day',
    name: 'Republic Day',
    spec: {
      iconKey: 'republic_day',
      labelEn: 'Republic Day',
      labelHi: 'गणतंत्र दिवस',
      bgType: 'linear',
      bgColor1: '#FF9933',
      bgColor2: '#1E3A8A',
      bgColor3: '#138808',
      bgAngle: 180,
      fgMode: 'nsc_logo',
      overlayStyle: 'glow_ring',
      badgeText: '26 JAN',
      badgeBg: '#FFFFFF',
      badgeTextColor: '#1E3A8A',
      badgePosition: 'top-right',
    },
  },
  {
    id: 'independence_day',
    name: 'Independence Day',
    spec: {
      iconKey: 'independence_day',
      labelEn: 'Independence Day',
      labelHi: 'स्वतंत्रता दिवस',
      bgType: 'linear',
      bgColor1: '#FF9933',
      bgColor2: '#0F172A',
      bgColor3: '#138808',
      bgAngle: 155,
      fgMode: 'nsc_logo',
      overlayStyle: 'sparkles',
      badgeText: '15 AUG',
      badgeBg: '#FFFFFF',
      badgeTextColor: '#0F172A',
      badgePosition: 'top-right',
    },
  },
  {
    id: 'new_year',
    name: 'New Year',
    spec: {
      iconKey: 'new_year_2027',
      labelEn: 'New Year 2027',
      labelHi: 'नव वर्ष 2027',
      bgType: 'linear',
      bgColor1: '#0F172A',
      bgColor2: '#1E3A8A',
      bgColor3: '#176CAB',
      bgAngle: 135,
      fgMode: 'nsc_logo',
      overlayStyle: 'sparkles',
      badgeText: '2027',
      badgeBg: '#F59E0B',
      badgeTextColor: '#0F172A',
      badgePosition: 'top-right',
    },
  },
  {
    id: 'exam_week',
    name: 'Exam Week',
    spec: {
      iconKey: 'exam_week',
      labelEn: 'Exam Week Special',
      labelHi: 'परीक्षा सप्ताह विशेष',
      bgType: 'linear',
      bgColor1: '#064E3B',
      bgColor2: '#047857',
      bgColor3: '#10B981',
      bgAngle: 145,
      fgMode: 'nsc_logo',
      overlayStyle: 'glow_ring',
      badgeText: 'EXAM',
      badgeBg: '#FACC15',
      badgeTextColor: '#0F172A',
      badgePosition: 'top-right',
    },
  },
  {
    id: 'teachers_day',
    name: 'Teachers Day',
    spec: {
      iconKey: 'teachers_day',
      labelEn: 'Teachers Day',
      labelHi: 'शिक्षक दिवस',
      bgType: 'radial',
      bgColor1: '#FEF08A',
      bgColor2: '#EA580C',
      bgColor3: '#7C2D12',
      fgMode: 'nsc_logo',
      overlayStyle: 'sparkles',
      badgeText: 'GURU',
      badgeBg: '#FFFFFF',
      badgeTextColor: '#9A3412',
      badgePosition: 'bottom-right',
    },
  },
  {
    id: 'navratri',
    name: 'Navratri Glow',
    spec: {
      iconKey: 'navratri_special',
      labelEn: 'Navratri Special',
      labelHi: 'नवरात्रि विशेष',
      bgType: 'linear',
      bgColor1: '#9D174D',
      bgColor2: '#DB2777',
      bgColor3: '#F59E0B',
      bgAngle: 120,
      fgMode: 'nsc_logo',
      overlayStyle: 'diyas',
      badgeText: '',
    },
  },
  {
    id: 'toppers_gold',
    name: 'Toppers Trophy',
    spec: {
      iconKey: 'toppers_gold',
      labelEn: 'Toppers Edition',
      labelHi: 'टॉपर्स संस्करण',
      bgType: 'linear',
      bgColor1: '#1E1B4B',
      bgColor2: '#4338CA',
      bgColor3: '#F59E0B',
      bgAngle: 135,
      fgMode: 'nsc_logo',
      overlayStyle: 'sparkles',
      badgeText: 'PRO',
      badgeBg: '#FACC15',
      badgeTextColor: '#0F172A',
      badgePosition: 'top-right',
    },
  },
];

function rgbToHex(r: number, g: number, b: number): string {
  const clamp = (n: number) => Math.max(0, Math.min(255, Math.round(n)));
  return (
    '#' +
    [clamp(r), clamp(g), clamp(b)]
      .map((v) => v.toString(16).padStart(2, '0'))
      .join('')
      .toUpperCase()
  );
}

/**
 * Samples pixels from an uploaded image Data URL in the browser to suggest
 * a matching 3-stop background palette automatically.
 */
export async function extractPaletteFromImageDataUrl(dataUrl: string): Promise<{
  bgColor1: string;
  bgColor2: string;
  bgColor3: string;
} | null> {
  if (typeof window === 'undefined' || !dataUrl) return null;
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.crossOrigin = 'anonymous';
      el.onload = () => resolve(el);
      el.onerror = reject;
      el.src = dataUrl;
    });
    const canvas = document.createElement('canvas');
    canvas.width = 24;
    canvas.height = 24;
    const ctx = canvas.getContext('2d');
    if (!ctx) return null;
    ctx.drawImage(img, 0, 0, 24, 24);
    const { data } = ctx.getImageData(0, 0, 24, 24);

    let r1 = 0, g1 = 0, b1 = 0, c1 = 0;
    let r2 = 0, g2 = 0, b2 = 0, c2 = 0;

    for (let i = 0; i < data.length; i += 4) {
      const alpha = data[i + 3];
      if (alpha < 40) continue;
      const r = data[i], g = data[i + 1], b = data[i + 2];
      const max = Math.max(r, g, b);
      const min = Math.min(r, g, b);
      if (max - min > 25 && max > 40) {
        r1 += r; g1 += g; b1 += b; c1 += 1;
      } else {
        r2 += r; g2 += g; b2 += b; c2 += 1;
      }
    }

    const baseR = c1 > 0 ? r1 / c1 : c2 > 0 ? r2 / c2 : 23;
    const baseG = c1 > 0 ? g1 / c1 : c2 > 0 ? g2 / c2 : 108;
    const baseB = c1 > 0 ? b1 / c1 : c2 > 0 ? b2 / c2 : 171;

    return {
      bgColor1: rgbToHex(baseR * 1.15 + 15, baseG * 1.15 + 15, baseB * 1.15 + 15),
      bgColor2: rgbToHex(baseR, baseG, baseB),
      bgColor3: rgbToHex(baseR * 0.45, baseG * 0.45, baseB * 0.45),
    };
  } catch {
    return null;
  }
}

export function generateRandomizedDesignSpec(existingKeys: string[] = []): Partial<IconDesignSpec> {
  const pick = AUTO_OCCASION_TEMPLATES[Math.floor(Math.random() * AUTO_OCCASION_TEMPLATES.length)];
  const meta = autoGenerateIconMetadata({
    englishName: pick.spec.labelEn || pick.name,
    existingKeys,
  });
  return {
    ...pick.spec,
    iconKey: meta.iconKey,
    labelEn: meta.labelEn,
    labelHi: meta.labelHi,
  };
}
