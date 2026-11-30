/**
 * Built-in Educational SVG Illustrations & Theme Presets for Live Classes
 * Used in Admin Panel to preview and select waiting-screen illustrations with 1-click.
 * Rendered in Flutter Student App dynamically.
 */

export interface SvgPreset {
  id: string;
  title: string;
  category: string;
  description: string;
  svgContent: string;
}

export interface ThemePalette {
  id: string;
  name: string;
  themeColor: string; // Accent color
  gradientStart: string; // Top player background
  gradientEnd: string; // Bottom player background
  badgeColor: string;
}

export const THEME_PALETTES: ThemePalette[] = [
  {
    id: 'navy-orange',
    name: 'NSC Classic (Navy & Electric Orange)',
    themeColor: '#FF7A1A',
    gradientStart: '#0B192C',
    gradientEnd: '#1E3E62',
    badgeColor: '#FF7A1A',
  },
  {
    id: 'royal-purple',
    name: 'Royal Galaxy (Deep Indigo & Violet)',
    themeColor: '#A855F7',
    gradientStart: '#0F0C20',
    gradientEnd: '#2D1B69',
    badgeColor: '#9333EA',
  },
  {
    id: 'cyber-cyan',
    name: 'Cyber Studio (Obsidian & Neon Cyan)',
    themeColor: '#06B6D4',
    gradientStart: '#090D16',
    gradientEnd: '#152238',
    badgeColor: '#0EA5E9',
  },
  {
    id: 'emerald-science',
    name: 'Emerald Academy (Forest & Mint)',
    themeColor: '#10B981',
    gradientStart: '#041F1A',
    gradientEnd: '#0B3B32',
    badgeColor: '#059669',
  },
  {
    id: 'ruby-crimson',
    name: 'Ruby Masterclass (Crimson & Rose)',
    themeColor: '#F43F5E',
    gradientStart: '#1F080C',
    gradientEnd: '#4C1D24',
    badgeColor: '#E11D48',
  },
  {
    id: 'gold-amber',
    name: 'Gold Excellence (Charcoal & Amber)',
    themeColor: '#F59E0B',
    gradientStart: '#141414',
    gradientEnd: '#2A2518',
    badgeColor: '#D97706',
  },
];

export const SVG_PRESETS: SvgPreset[] = [
  {
    id: 'studio-broadcast',
    title: 'Live Broadcast Studio',
    category: 'Broadcast & Media',
    description: 'Professional ON-AIR camera, studio light & live soundwaves',
    svgContent: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 320 220" width="100%" height="100%" fill="none">
  <defs>
    <linearGradient id="sb_g1" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="#FF7A1A"/>
      <stop offset="100%" stop-color="#E11D48"/>
    </linearGradient>
    <linearGradient id="sb_g2" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="#38BDF8"/>
      <stop offset="100%" stop-color="#818CF8"/>
    </linearGradient>
    <filter id="sb_glow" x="-20%" y="-20%" width="140%" height="140%">
      <feGaussianBlur stdDeviation="8" result="blur"/>
      <feComposite in="SourceGraphic" in2="blur" operator="over"/>
    </filter>
  </defs>
  <rect x="20" y="20" width="280" height="180" rx="20" fill="#0B132B" stroke="#1E293B" stroke-width="2"/>
  <!-- Broadcast Ring Waves -->
  <circle cx="160" cy="100" r="65" stroke="url(#sb_g1)" stroke-width="2" opacity="0.25" stroke-dasharray="6 6"/>
  <circle cx="160" cy="100" r="50" stroke="url(#sb_g1)" stroke-width="2.5" opacity="0.45"/>
  <circle cx="160" cy="100" r="35" stroke="url(#sb_g1)" stroke-width="3" opacity="0.75"/>
  <!-- Central Studio Camera Icon -->
  <rect x="135" y="80" width="50" height="38" rx="8" fill="url(#sb_g1)" filter="url(#sb_glow)"/>
  <path d="M185 91 L205 78 V120 L185 107 Z" fill="url(#sb_g1)"/>
  <circle cx="155" cy="99" r="8" fill="#FFFFFF" opacity="0.9"/>
  <!-- ON AIR Indicator -->
  <rect x="125" y="142" width="70" height="22" rx="11" fill="#E11D48"/>
  <circle cx="138" cy="153" r="4" fill="#FFFFFF"/>
  <text x="147" y="157" fill="#FFFFFF" font-size="10" font-weight="900" font-family="sans-serif" letter-spacing="1">LIVE</text>
  <!-- Sound Wave Bars -->
  <rect x="75" y="95" width="4" height="16" rx="2" fill="#38BDF8" opacity="0.6"/>
  <rect x="85" y="88" width="4" height="30" rx="2" fill="#38BDF8" opacity="0.8"/>
  <rect x="95" y="92" width="4" height="22" rx="2" fill="#38BDF8" opacity="0.5"/>
  <rect x="221" y="92" width="4" height="22" rx="2" fill="#38BDF8" opacity="0.5"/>
  <rect x="231" y="88" width="4" height="30" rx="2" fill="#38BDF8" opacity="0.8"/>
  <rect x="241" y="95" width="4" height="16" rx="2" fill="#38BDF8" opacity="0.6"/>
</svg>`,
  },
  {
    id: 'digital-classroom',
    title: 'Smart Digital Classroom',
    category: 'Interactive Learning',
    description: 'Teacher podium, interactive smartboard & educational formulas',
    svgContent: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 320 220" width="100%" height="100%" fill="none">
  <defs>
    <linearGradient id="dc_g1" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="#10B981"/>
      <stop offset="100%" stop-color="#06B6D4"/>
    </linearGradient>
    <linearGradient id="dc_board" x1="0%" y1="0%" x2="0%" y2="100%">
      <stop offset="0%" stop-color="#064E3B"/>
      <stop offset="100%" stop-color="#022C22"/>
    </linearGradient>
  </defs>
  <rect x="20" y="20" width="280" height="180" rx="20" fill="#0F172A" stroke="#1E293B" stroke-width="2"/>
  <!-- Smart Board -->
  <rect x="50" y="45" width="220" height="110" rx="12" fill="url(#dc_board)" stroke="#34D399" stroke-width="2"/>
  <rect x="60" y="55" width="200" height="90" rx="6" fill="#042F2E" opacity="0.85"/>
  <!-- Math & Physics Icons on Board -->
  <text x="75" y="80" fill="#34D399" font-size="14" font-weight="bold" font-family="monospace">E = mc²</text>
  <text x="175" y="80" fill="#38BDF8" font-size="13" font-weight="bold" font-family="monospace">F = ma</text>
  <!-- Graph Wave Line -->
  <path d="M75 115 Q115 85 155 115 T235 115" stroke="#FBBF24" stroke-width="2.5" fill="none" stroke-linecap="round"/>
  <!-- Glowing Pointer / Chalk -->
  <rect x="135" y="165" width="50" height="6" rx="3" fill="#FBBF24"/>
  <!-- Smart Badge -->
  <rect x="110" y="180" width="100" height="18" rx="9" fill="url(#dc_g1)"/>
  <text x="122" y="193" fill="#FFFFFF" font-size="9" font-weight="bold" font-family="sans-serif">SMART CLASS</text>
</svg>`,
  },
  {
    id: 'science-lab',
    title: 'Science & Research Lab',
    category: 'STEM & Physics',
    description: 'Glowing chemistry beakers, atomic orbits & DNA helix',
    svgContent: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 320 220" width="100%" height="100%" fill="none">
  <defs>
    <linearGradient id="sl_g1" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="#8B5CF6"/>
      <stop offset="100%" stop-color="#EC4899"/>
    </linearGradient>
    <filter id="sl_glow" x="-20%" y="-20%" width="140%" height="140%">
      <feGaussianBlur stdDeviation="6" result="blur"/>
      <feComposite in="SourceGraphic" in2="blur" operator="over"/>
    </filter>
  </defs>
  <rect x="20" y="20" width="280" height="180" rx="20" fill="#0D1117" stroke="#1F2937" stroke-width="2"/>
  <!-- Atom Rings -->
  <ellipse cx="160" cy="105" rx="60" ry="24" stroke="#818CF8" stroke-width="2" stroke-dasharray="4 4" transform="rotate(30 160 105)"/>
  <ellipse cx="160" cy="105" rx="60" ry="24" stroke="#F472B6" stroke-width="2" stroke-dasharray="4 4" transform="rotate(-30 160 105)"/>
  <ellipse cx="160" cy="105" rx="60" ry="24" stroke="#34D399" stroke-width="2" stroke-dasharray="4 4" transform="rotate(90 160 105)"/>
  <!-- Glowing Nucleus / Beaker -->
  <circle cx="160" cy="105" r="14" fill="url(#sl_g1)" filter="url(#sl_glow)"/>
  <circle cx="160" cy="105" r="8" fill="#FFFFFF"/>
  <!-- Orbiting Electrons -->
  <circle cx="210" cy="80" r="5" fill="#38BDF8"/>
  <circle cx="110" cy="130" r="5" fill="#FBBF24"/>
  <circle cx="160" cy="45" r="5" fill="#EC4899"/>
  <!-- Bottom Lab Badge -->
  <rect x="105" y="160" width="110" height="24" rx="12" fill="#1F2937" stroke="#818CF8" stroke-width="1.5"/>
  <text x="122" y="176" fill="#A5B4FC" font-size="10" font-weight="bold" font-family="sans-serif">SCIENCE LAB</text>
</svg>`,
  },
  {
    id: 'math-mastery',
    title: 'Mathematics & Formulas',
    category: 'Mathematics',
    description: 'Coordinate grids, 3D geometric polyhedra & calculus symbols',
    svgContent: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 320 220" width="100%" height="100%" fill="none">
  <defs>
    <linearGradient id="mm_g1" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="#3B82F6"/>
      <stop offset="100%" stop-color="#1D4ED8"/>
    </linearGradient>
  </defs>
  <rect x="20" y="20" width="280" height="180" rx="20" fill="#0B1528" stroke="#1E3A8A" stroke-width="2"/>
  <!-- Grid Matrix -->
  <path d="M60 60 H260 M60 90 H260 M60 120 H260 M60 150 H260" stroke="#1E293B" stroke-width="1"/>
  <path d="M100 40 V170 M160 40 V170 M220 40 V170" stroke="#1E293B" stroke-width="1"/>
  <!-- Central Math Symbols -->
  <text x="75" y="95" fill="#60A5FA" font-size="28" font-weight="900" font-family="serif">∑</text>
  <text x="145" y="95" fill="#F59E0B" font-size="28" font-weight="900" font-family="serif">π</text>
  <text x="215" y="95" fill="#34D399" font-size="28" font-weight="900" font-family="serif">∫</text>
  <!-- Geometric Cube Line Drawing -->
  <path d="M140 120 L160 105 L180 120 L180 145 L160 160 L140 145 Z" stroke="#38BDF8" stroke-width="2" fill="none"/>
  <path d="M160 105 V160 M140 120 L160 135 L180 120" stroke="#38BDF8" stroke-width="1.5" fill="none"/>
  <!-- Badge -->
  <rect x="110" y="172" width="100" height="20" rx="10" fill="url(#mm_g1)"/>
  <text x="122" y="186" fill="#FFFFFF" font-size="9" font-weight="bold" font-family="sans-serif">MATH MASTER</text>
</svg>`,
  },
  {
    id: 'starting-soon',
    title: 'Class Countdown & Energy',
    category: 'Broadcast Timing',
    description: 'Precision digital timer, orbiting glowing particles & alert pulses',
    svgContent: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 320 220" width="100%" height="100%" fill="none">
  <defs>
    <linearGradient id="ss_g1" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="#F59E0B"/>
      <stop offset="100%" stop-color="#EF4444"/>
    </linearGradient>
    <filter id="ss_glow" x="-20%" y="-20%" width="140%" height="140%">
      <feGaussianBlur stdDeviation="7" result="blur"/>
      <feComposite in="SourceGraphic" in2="blur" operator="over"/>
    </filter>
  </defs>
  <rect x="20" y="20" width="280" height="180" rx="20" fill="#18181B" stroke="#27272A" stroke-width="2"/>
  <!-- Clock Outer Ring -->
  <circle cx="160" cy="100" r="50" stroke="url(#ss_g1)" stroke-width="4" stroke-dasharray="12 4" filter="url(#ss_glow)"/>
  <circle cx="160" cy="100" r="42" fill="#27272A"/>
  <!-- Clock Hands -->
  <path d="M160 100 L160 74" stroke="#F59E0B" stroke-width="3.5" stroke-linecap="round"/>
  <path d="M160 100 L180 100" stroke="#EF4444" stroke-width="3" stroke-linecap="round"/>
  <circle cx="160" cy="100" r="5" fill="#FFFFFF"/>
  <!-- Orbiting Dots -->
  <circle cx="160" cy="40" r="3" fill="#FBBF24"/>
  <circle cx="220" cy="100" r="3" fill="#F87171"/>
  <circle cx="100" cy="100" r="3" fill="#F87171"/>
  <!-- Bottom Starting Soon Pill -->
  <rect x="95" y="165" width="130" height="24" rx="12" fill="url(#ss_g1)"/>
  <text x="108" y="181" fill="#FFFFFF" font-size="10" font-weight="900" font-family="sans-serif" letter-spacing="1">STARTING SOON</text>
</svg>`,
  },
  {
    id: 'smart-whiteboard',
    title: 'Interactive Notes & Tablet',
    category: 'Study & Notes',
    description: 'Digital stylus, study notepad & illuminated knowledge bulb',
    svgContent: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 320 220" width="100%" height="100%" fill="none">
  <defs>
    <linearGradient id="sw_g1" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="#3B82F6"/>
      <stop offset="100%" stop-color="#8B5CF6"/>
    </linearGradient>
  </defs>
  <rect x="20" y="20" width="280" height="180" rx="20" fill="#0E1726" stroke="#1E293B" stroke-width="2"/>
  <!-- Digital Tablet -->
  <rect x="70" y="48" width="180" height="114" rx="10" fill="#1E293B" stroke="#334155" stroke-width="2"/>
  <rect x="80" y="58" width="160" height="94" rx="6" fill="#0F172A"/>
  <!-- Notes lines -->
  <rect x="95" y="75" width="80" height="4" rx="2" fill="#60A5FA"/>
  <rect x="95" y="90" width="130" height="4" rx="2" fill="#94A3B8" opacity="0.6"/>
  <rect x="95" y="105" width="110" height="4" rx="2" fill="#94A3B8" opacity="0.6"/>
  <rect x="95" y="120" width="70" height="4" rx="2" fill="#94A3B8" opacity="0.6"/>
  <!-- Stylus Pen angled -->
  <path d="M195 65 L215 85 L180 120 L170 122 L172 112 Z" fill="#F59E0B"/>
  <path d="M170 122 L172 112 L165 125 Z" fill="#E2E8F0"/>
  <!-- Bottom Pill -->
  <rect x="110" y="174" width="100" height="20" rx="10" fill="url(#sw_g1)"/>
  <text x="123" y="188" fill="#FFFFFF" font-size="9" font-weight="bold" font-family="sans-serif">DIGITAL NOTES</text>
</svg>`,
  },
  {
    id: 'discussion-doubts',
    title: 'Live Q&A & Doubt Solving',
    category: 'Interaction',
    description: 'Dynamic chat bubbles, faculty microphone & instant doubt clarity',
    svgContent: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 320 220" width="100%" height="100%" fill="none">
  <defs>
    <linearGradient id="dd_g1" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="#06B6D4"/>
      <stop offset="100%" stop-color="#3B82F6"/>
    </linearGradient>
  </defs>
  <rect x="20" y="20" width="280" height="180" rx="20" fill="#0B132B" stroke="#1C2541" stroke-width="2"/>
  <!-- Student Chat Bubble -->
  <path d="M60 60 H150 C156 60 160 64 160 70 V100 C160 106 156 110 150 110 H90 L70 125 V110 H60 C54 110 50 106 50 100 V70 C50 64 54 60 60 60 Z" fill="#1E293B" stroke="#334155" stroke-width="1.5"/>
  <text x="68" y="82" fill="#E2E8F0" font-size="11" font-weight="600" font-family="sans-serif">Any doubts, Sir?</text>
  <text x="68" y="98" fill="#94A3B8" font-size="9" font-family="sans-serif">Concept clarity</text>
  <!-- Faculty Reply Bubble -->
  <path d="M170 85 H260 C266 85 270 89 270 95 V125 C270 131 266 135 260 135 H245 V150 L225 135 H170 C164 135 160 131 160 125 V95 C160 89 164 85 170 85 Z" fill="url(#dd_g1)"/>
  <text x="178" y="107" fill="#FFFFFF" font-size="11" font-weight="bold" font-family="sans-serif">Live in Chat! 👍</text>
  <text x="178" y="123" fill="#E0F2FE" font-size="9" font-family="sans-serif">1-on-1 discussion</text>
  <!-- Bottom Pill -->
  <rect x="105" y="170" width="110" height="22" rx="11" fill="#1C2541" stroke="#06B6D4" stroke-width="1.5"/>
  <text x="119" y="185" fill="#38BDF8" font-size="10" font-weight="bold" font-family="sans-serif">LIVE DOUBTS</text>
</svg>`,
  },
  {
    id: 'target-topper',
    title: 'Exam Target & Topper Mindset',
    category: 'Motivation',
    description: 'Target bullseye, golden achievement laurel & rank focus',
    svgContent: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 320 220" width="100%" height="100%" fill="none">
  <defs>
    <linearGradient id="tt_g1" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="#EAB308"/>
      <stop offset="100%" stop-color="#CA8A04"/>
    </linearGradient>
  </defs>
  <rect x="20" y="20" width="280" height="180" rx="20" fill="#141416" stroke="#26262B" stroke-width="2"/>
  <!-- Target Rings -->
  <circle cx="160" cy="95" r="50" stroke="#3F3F46" stroke-width="2" fill="none"/>
  <circle cx="160" cy="95" r="35" stroke="#EAB308" stroke-width="2.5" fill="none" opacity="0.7"/>
  <circle cx="160" cy="95" r="20" stroke="#EAB308" stroke-width="3" fill="#CA8A04" opacity="0.3"/>
  <circle cx="160" cy="95" r="8" fill="#FACC15"/>
  <!-- Star on Bullseye -->
  <polygon points="160,86 163,93 170,93 165,97 167,104 160,100 153,104 155,97 150,93 157,93" fill="#FFFFFF"/>
  <!-- Bottom Pill -->
  <rect x="95" y="165" width="130" height="24" rx="12" fill="url(#tt_g1)"/>
  <text x="110" y="181" fill="#000000" font-size="10" font-weight="900" font-family="sans-serif" letter-spacing="0.5">TARGET RANK 1</text>
</svg>`,
  },
];
