export type StudioTabId =
  | 'overview'
  | 'editor'
  | 'screens'
  | 'design-system'
  | 'navigation'
  | 'content'
  | 'rules'
  | 'qa'
  | 'releases'
  | 'insights'
  | 'team';

export interface StudioBlock {
  id: string;
  type: string;
  label: string;
  locked?: boolean;
  protectedReason?: string;
  visible?: boolean;
  content: Record<string, any>;
  layout: Record<string, any>;
  style: Record<string, any>;
  data: Record<string, any>;
  actions: Record<string, any>;
  visibility: Record<string, any>;
  states: Record<string, any>;
  tracking: {
    blockId: string;
    trackImpression: boolean;
    trackTap: boolean;
    trackCompletion?: boolean;
  };
}

export interface StudioBackgroundConfig {
  type: 'inherit' | 'solid' | 'gradient' | 'image' | 'gif';
  color?: string;
  gradientStart?: string;
  gradientEnd?: string;
  gradientAngle?: number;
  imageUrl?: string;
  fit?: 'cover' | 'contain' | 'fill';
  overlayColor?: string;
  overlayOpacity?: number;
}

export interface StudioCardStyleConfig {
  bgType?: 'solid' | 'gradient' | 'image' | 'gif';
  bgColor?: string;
  gradientStart?: string;
  gradientEnd?: string;
  bgImageUrl?: string;
  borderColor?: string;
  borderWidth?: number;
  radius?: number;
  padding?: number;
  elevation?: number;
  titleColor?: string;
  subtitleColor?: string;
  buttonColor?: string;
  buttonTextColor?: string;
  buttonRadius?: number;
  badgeBg?: string;
  badgeText?: string;
}

export type StudioStudentState = 'all' | 'guest' | 'new' | 'enrolled' | 'paid' | 'expired';

export interface StudioCardItemOverride extends StudioCardStyleConfig {
  visible?: boolean;
  audience?: StudioStudentState;
  title?: string;
  subtitle?: string;
  zeroLabel?: string;
  route?: string;
  iconName?: string;
  iconColor?: string;
  iconBgColor?: string;
  gradientAngle?: number;
  overlayOpacity?: number;
  badgeTextColor?: string;
  centerMediaUrl?: string;
  hideDefaultSvg?: boolean;
  useCustomHtml?: boolean;
  customHtml?: string;
  customCss?: string;
  customCodeTree?: Record<string, any>;
}

export interface StudioScreenConfig {
  id: string;
  groupId: string;
  groupTitle: string;
  title: string;
  route: string;
  supportStatus: 'editable' | 'constrained' | 'native';
  enabled: boolean;
  description: string;
  background?: StudioBackgroundConfig;
  cardStyle?: StudioCardStyleConfig;
  itemOverrides?: Record<string, StudioCardItemOverride>;
  blocks: StudioBlock[];
  overrides: Record<string, any>;
}

export interface StudioLiveState {
  fetchedAt: string;
  counts: {
    users: number;
    courses: number;
    batches: number;
    tests: number;
    premiumTests: number;
    liveClasses: number;
    banners: number;
    notifications: number;
    doubts: number;
    purchases: number;
    examGoals: number;
  };
  banners: Array<{ id: string; title: string; imageUrl: string; routeName: string }>;
  batches: Array<{ id: string; title: string; examGoal: string; price: number; duration: string; thumbnail: string }>;
  courses: Array<{ id: string; title: string; examGoal: string; price: number; originalPrice: number; thumbnail: string }>;
  tests: Array<{ id: string; title: string; description: string; duration: number; totalQuestions: number; totalMarks: number }>;
  premiumTests: Array<{
    id: string;
    title: string;
    description: string;
    price: number;
    originalPrice: number;
    discount: string;
    duration: number;
    totalQuestions: number;
    totalMarks: number;
    examGoal: string;
  }>;
  liveClasses: Array<{ id: string; title: string; instructor: string; status: string }>;
  notifications: Array<{ id: string; title: string; body: string; type: string }>;
  examGoals: Array<{ id: string; title: string; subtitle: string }>;
  activeIcon?: { iconKey: string; labelEn: string; previewPath?: string; isOffer?: boolean };
  appUpdate?: { latestBuildNumber: number; minRequiredBuildNumber: number; forceUpdate: boolean };
}

export interface StudioBundle {
  schemaVersion: number;
  minAppBuild: number;
  designSystem: {
    activePreset: string;
    themeMode: 'light' | 'dark' | 'system';
    brandKit: {
      appName: string;
      wordmark: string;
      logoUrl: string;
      compactMarkUrl: string;
      fallbackImageUrl: string;
    };
    colors: Record<string, string>;
    typography: Record<string, any>;
    spacing: Record<string, number>;
    componentPresets: Record<string, any>;
    background?: StudioBackgroundConfig;
  };
  navigation: {
    defaultTab: string;
    tabs: Array<{
      id: string;
      label: string;
      icon: string;
      route: string;
      order: number;
      visible: boolean;
      badgeSource?: string;
    }>;
    topBar: {
      showAvatar: boolean;
      showExamSelector: boolean;
      showTestShortcut: boolean;
      testShortcutLabel: string;
      testShortcutRoute: string;
      showNotificationBell: boolean;
      showSupportIcon: boolean;
    };
    drawerEnabled: boolean;
    drawerItems: Array<{ id: string; label: string; icon: string; route: string; visible: boolean }>;
    confirmExitOn: string[];
  };
  screens: Record<string, StudioScreenConfig>;
  content: {
    placements: {
      home: any[];
      batches: any[];
      test_series: any[];
    };
    popups: any[];
    strings: {
      en: Record<string, string>;
      hi: Record<string, string>;
    };
  };
  rules: {
    maintenance: {
      enabled: boolean;
      fullScreen: boolean;
      title: string;
      message: string;
      expectedReturn: string;
      supportLabel: string;
      excludeRoutes: string[];
    };
    updatePolicy: {
      latestBuild: number;
      minSupportedBuild: number;
      forceUpdate: boolean;
      title: string;
      releaseNotes: string;
      storeUrl: string;
      laterLabel: string;
    };
    segments: any[];
    experiments: any[];
  };
}

export const THEME_PRESETS: Record<string, { label: string; themeMode: 'light' | 'dark'; colors: Record<string, string> }> = {
  ios_glossy_vibrant: {
    label: 'iOS Glossy Vibrant (Liquid Glass)',
    themeMode: 'light',
    colors: {
      canvas: '#F2F4F9',
      surface: '#FFFFFF',
      primary: '#007AFF',
      accent: '#FF6B00',
      textPrimary: '#1D2738',
      textSecondary: '#667085',
      outline: '#E2E8F0',
      success: '#34C759',
      warning: '#FF9500',
      error: '#FF3B30',
      lavenderTile: '#EEE9FF',
      mintTile: '#E3FAED',
      amberTile: '#FFF4D9',
      peachTile: '#FFE9E3',
    },
  },
  nsc_default_light: {
    label: 'NSC Default Light',
    themeMode: 'light',
    colors: {
      canvas: '#F4F6FA',
      surface: '#FFFFFF',
      primary: '#176CAB',
      accent: '#FA7A19',
      textPrimary: '#1D2738',
      textSecondary: '#667085',
      outline: '#E2E8F0',
      success: '#19A65B',
      warning: '#F59E0B',
      error: '#DC2626',
      lavenderTile: '#ECE9FE',
      mintTile: '#E6F7EC',
      amberTile: '#FEF3C7',
      peachTile: '#FFEAD5',
    },
  },
  nsc_dark_focus: {
    label: 'NSC Dark Focus',
    themeMode: 'dark',
    colors: {
      canvas: '#0F172A',
      surface: '#1E293B',
      primary: '#38BDF8',
      accent: '#FB923C',
      textPrimary: '#F8FAFC',
      textSecondary: '#94A3B8',
      outline: '#334155',
      success: '#22C55E',
      warning: '#FBBF24',
      error: '#F87171',
      lavenderTile: '#312E81',
      mintTile: '#064E3B',
      amberTile: '#78350F',
      peachTile: '#7C2D12',
    },
  },
  nsc_saffron_classic: {
    label: 'Saffron & Navy',
    themeMode: 'light',
    colors: {
      canvas: '#FFFBF5',
      surface: '#FFFFFF',
      primary: '#1E3A8A',
      accent: '#EA580C',
      textPrimary: '#1E293B',
      textSecondary: '#64748B',
      outline: '#FED7AA',
      success: '#16A34A',
      warning: '#D97706',
      error: '#DC2626',
      lavenderTile: '#EDE9FE',
      mintTile: '#DCFCE7',
      amberTile: '#FEF3C7',
      peachTile: '#FFEDD5',
    },
  },
};

export const SCREEN_GROUP_CHECKLISTS: Array<{
  id: string;
  title: string;
  screenId: string;
  items: Array<{ key: string; label: string; group: string }>;
}> = [
  {
    id: '01_splash',
    title: '01. Splash, startup and welcome',
    screenId: 'splash_onboarding',
    items: [
      { key: '01_1', group: 'Launch & recovery', label: 'Native launch screen' },
      { key: '01_2', group: 'Launch & recovery', label: 'In-app splash' },
      { key: '01_3', group: 'Launch & recovery', label: 'Session check' },
      { key: '01_4', group: 'Launch & recovery', label: 'Offline startup' },
      { key: '01_5', group: 'Conditional notices', label: 'Maintenance notice' },
      { key: '01_6', group: 'Conditional notices', label: 'Update available' },
      { key: '01_7', group: 'Conditional notices', label: 'Update required' },
      { key: '01_8', group: 'Conditional notices', label: 'Startup error fallback' },
      { key: '01_9', group: 'First visit', label: 'Choose language' },
      { key: '01_10', group: 'First visit', label: 'Welcome slides' },
      { key: '01_11', group: 'First visit', label: 'Get started' },
      { key: '01_12', group: 'First visit', label: 'Permission explainer' },
    ],
  },
  {
    id: '02_auth',
    title: '02. Sign-in, OTP and setup',
    screenId: 'auth_login',
    items: [
      { key: '02_1', group: 'Sign in', label: 'Mobile login' },
      { key: '02_2', group: 'Sign in', label: 'Login alternatives' },
      { key: '02_3', group: 'Sign in', label: 'Terms and privacy consent' },
      { key: '02_4', group: 'Sign in', label: 'Request in progress' },
      { key: '02_5', group: 'Verification', label: 'Enter OTP' },
      { key: '02_6', group: 'Verification', label: 'Resend code countdown' },
      { key: '02_7', group: 'Verification', label: 'Incorrect or expired OTP' },
      { key: '02_8', group: 'Verification', label: 'Account recovery' },
      { key: '02_9', group: 'After verification', label: 'Create profile' },
      { key: '02_10', group: 'After verification', label: 'Select exam goal' },
      { key: '02_11', group: 'After verification', label: 'Session expired' },
      { key: '02_12', group: 'After verification', label: 'Success and redirect' },
    ],
  },
  {
    id: '03_home',
    title: '03. Home and goal picker',
    screenId: 'home',
    items: [
      { key: '03_1', group: 'Header & banner', label: 'Top bar icons & TEST shortcut' },
      { key: '03_2', group: 'Header & banner', label: 'Exam selector' },
      { key: '03_3', group: 'Header & banner', label: 'Greeting' },
      { key: '03_4', group: 'Header & banner', label: 'Hero carousel' },
      { key: '03_5', group: 'Start Learning', label: 'Section heading' },
      { key: '03_6', group: 'Start Learning', label: 'My Courses tile' },
      { key: '03_7', group: 'Start Learning', label: 'My Doubts tile' },
      { key: '03_8', group: 'Start Learning', label: 'View History tile' },
      { key: '03_9', group: 'Shortcuts & variants', label: 'Downloads tile' },
      { key: '03_10', group: 'Shortcuts & variants', label: 'Quick Access grid' },
      { key: '03_11', group: 'Shortcuts & variants', label: 'Optional rows' },
      { key: '03_12', group: 'Shortcuts & variants', label: 'Home variants (guest/new/enrolled)' },
    ],
  },
  {
    id: '04_batches',
    title: '04. Batches and course details',
    screenId: 'batches',
    items: [
      { key: '04_1', group: 'Discovery', label: 'Batches landing' },
      { key: '04_2', group: 'Discovery', label: 'Batch search' },
      { key: '04_3', group: 'Discovery', label: 'Selected goal strip' },
      { key: '04_4', group: 'Discovery', label: 'Goal picker' },
      { key: '04_5', group: 'Batch card', label: 'Cover and overlay' },
      { key: '04_6', group: 'Batch card', label: 'Title and course chips' },
      { key: '04_7', group: 'Batch card', label: 'View all courses' },
      { key: '04_8', group: 'Batch card', label: 'View Batch CTA' },
      { key: '04_9', group: 'Detail pages', label: 'Batch details' },
      { key: '04_10', group: 'Detail pages', label: 'Course details' },
      { key: '04_11', group: 'Detail pages', label: 'Faculty and schedule' },
      { key: '04_12', group: 'Detail pages', label: 'Enrollment states' },
    ],
  },
  {
    id: '05_courses',
    title: '05. My Courses and lessons',
    screenId: 'my_courses',
    items: [
      { key: '05_1', group: 'Student library', label: 'My Courses list' },
      { key: '05_2', group: 'Student library', label: 'Continue Learning' },
      { key: '05_3', group: 'Student library', label: 'Course dashboard' },
      { key: '05_4', group: 'Student library', label: 'Subject and chapter accordions' },
      { key: '05_5', group: 'Lesson screens', label: 'Lesson details' },
      { key: '05_6', group: 'Lesson screens', label: 'Recorded player' },
      { key: '05_7', group: 'Lesson screens', label: 'Notes and PDF viewer' },
      { key: '05_8', group: 'Lesson screens', label: 'Attachments' },
      { key: '05_9', group: 'Progress', label: 'Notes and bookmarks' },
      { key: '05_10', group: 'Progress', label: 'Practice and assignments' },
      { key: '05_11', group: 'Progress', label: 'Learning progress' },
      { key: '05_12', group: 'Progress', label: 'Course completion & certificate' },
    ],
  },
  {
    id: '06_live_downloads',
    title: '06. Live Classes and Downloads',
    screenId: 'live_downloads',
    items: [
      { key: '06_1', group: 'Live schedule', label: 'Live Classes groups' },
      { key: '06_2', group: 'Live schedule', label: 'Class details' },
      { key: '06_3', group: 'Live schedule', label: 'Waiting room' },
      { key: '06_4', group: 'Live schedule', label: 'Reminder setup' },
      { key: '06_5', group: 'During & after', label: 'Live player' },
      { key: '06_6', group: 'During & after', label: 'Class interaction' },
      { key: '06_7', group: 'During & after', label: 'Class ended / replay' },
      { key: '06_8', group: 'During & after', label: 'Reconnect or leave' },
      { key: '06_9', group: 'Offline', label: 'Downloads library' },
      { key: '06_10', group: 'Offline', label: 'Download queue' },
      { key: '06_11', group: 'Offline', label: 'Offline player' },
      { key: '06_12', group: 'Offline', label: 'Storage and expiry' },
    ],
  },
  {
    id: '07_tests',
    title: '07. Tests and mock exams',
    screenId: 'tests_home',
    items: [
      { key: '07_1', group: 'Discovery', label: 'Tests Home cards' },
      { key: '07_2', group: 'Discovery', label: 'Test details' },
      { key: '07_3', group: 'Discovery', label: 'Instructions' },
      { key: '07_4', group: 'Discovery', label: 'Attempt availability' },
      { key: '07_5', group: 'Attempt', label: 'Question screen' },
      { key: '07_6', group: 'Attempt', label: 'Timer and progress (Protected)' },
      { key: '07_7', group: 'Attempt', label: 'Question palette' },
      { key: '07_8', group: 'Attempt', label: 'Answer controls' },
      { key: '07_9', group: 'Submission', label: 'Interrupted attempt recovery' },
      { key: '07_10', group: 'Submission', label: 'Submit review' },
      { key: '07_11', group: 'Submission', label: 'Result and scorecard' },
      { key: '07_12', group: 'Submission', label: 'Solutions and analysis' },
    ],
  },
  {
    id: '08_paid_series',
    title: '08. Paid Test Series and Toppers',
    screenId: 'paid_test_series',
    items: [
      { key: '08_1', group: 'Discovery', label: 'Series header & TOPPERS' },
      { key: '08_2', group: 'Discovery', label: 'Series banners' },
      { key: '08_3', group: 'Discovery', label: 'Category tabs' },
      { key: '08_4', group: 'Discovery', label: 'Section heading' },
      { key: '08_5', group: 'Package card', label: 'Labels and title' },
      { key: '08_6', group: 'Package card', label: 'Exam facts' },
      { key: '08_7', group: 'Package card', label: 'Price strip' },
      { key: '08_8', group: 'Package card', label: 'Free Demo and Unlock' },
      { key: '08_9', group: 'Post-tap', label: 'Package details' },
      { key: '08_10', group: 'Post-tap', label: 'Demo landing' },
      { key: '08_11', group: 'Post-tap', label: 'My Test Series' },
      { key: '08_12', group: 'Post-tap', label: 'Toppers and ranking' },
    ],
  },
  {
    id: '09_checkout',
    title: '09. Checkout and payments',
    screenId: 'checkout',
    items: [
      { key: '09_1', group: 'Before payment', label: 'Order summary' },
      { key: '09_2', group: 'Before payment', label: 'Offer or coupon' },
      { key: '09_3', group: 'Before payment', label: 'Billing details' },
      { key: '09_4', group: 'Before payment', label: 'Payment handoff (Protected)' },
      { key: '09_5', group: 'Outcomes', label: 'Processing' },
      { key: '09_6', group: 'Outcomes', label: 'Success and access' },
      { key: '09_7', group: 'Outcomes', label: 'Failed or cancelled' },
      { key: '09_8', group: 'Outcomes', label: 'Pending or interrupted' },
      { key: '09_9', group: 'Aftercare', label: 'Payment History' },
      { key: '09_10', group: 'Aftercare', label: 'Order details' },
      { key: '09_11', group: 'Aftercare', label: 'Invoice and receipt' },
      { key: '09_12', group: 'Aftercare', label: 'Refund and renewal' },
    ],
  },
  {
    id: '10_doubts_alerts',
    title: '10. Doubts, alerts and help',
    screenId: 'doubts_alerts',
    items: [
      { key: '10_1', group: 'Academic doubts', label: 'My Doubts tabs' },
      { key: '10_2', group: 'Academic doubts', label: 'Ask a Doubt' },
      { key: '10_3', group: 'Academic doubts', label: 'Question thread' },
      { key: '10_4', group: 'Academic doubts', label: 'Attachment preview' },
      { key: '10_5', group: 'Notifications', label: 'Notification centre' },
      { key: '10_6', group: 'Notifications', label: 'Notification details' },
      { key: '10_7', group: 'Notifications', label: 'In-app announcement' },
      { key: '10_8', group: 'Notifications', label: 'Alert preferences' },
      { key: '10_9', group: 'Help & support', label: 'Help centre' },
      { key: '10_10', group: 'Help & support', label: 'Contact support' },
      { key: '10_11', group: 'Help & support', label: 'Create ticket' },
      { key: '10_12', group: 'Help & support', label: 'Ticket details' },
    ],
  },
  {
    id: '11_profile',
    title: '11. Profile and settings',
    screenId: 'profile',
    items: [
      { key: '11_1', group: 'Identity', label: 'Profile header' },
      { key: '11_2', group: 'Identity', label: 'Edit profile' },
      { key: '11_3', group: 'Identity', label: 'Statistics strip' },
      { key: '11_4', group: 'Identity', label: 'Profile menu' },
      { key: '11_5', group: 'Preferences', label: 'Settings home' },
      { key: '11_6', group: 'Preferences', label: 'Language and theme' },
      { key: '11_7', group: 'Preferences', label: 'Playback preferences' },
      { key: '11_8', group: 'Preferences', label: 'Account and devices' },
      { key: '11_9', group: 'Trust & sign-out', label: 'Privacy and consent' },
      { key: '11_10', group: 'Trust & sign-out', label: 'About the app' },
      { key: '11_11', group: 'Trust & sign-out', label: 'Delete account' },
      { key: '11_12', group: 'Trust & sign-out', label: 'Logout & private data wipe' },
    ],
  },
  {
    id: '12_search_states',
    title: '12. Search, saved items and states',
    screenId: 'search_states',
    items: [
      { key: '12_1', group: 'Finding & saving', label: 'Global search' },
      { key: '12_2', group: 'Finding & saving', label: 'Results and filters' },
      { key: '12_3', group: 'Finding & saving', label: 'Wishlist' },
      { key: '12_4', group: 'Finding & saving', label: 'View History' },
      { key: '12_5', group: 'Reusable states', label: 'Loading and refresh skeletons' },
      { key: '12_6', group: 'Reusable states', label: 'Empty and no results' },
      { key: '12_7', group: 'Reusable states', label: 'Offline and stale data' },
      { key: '12_8', group: 'Reusable states', label: 'Errors and missing links' },
      { key: '12_9', group: 'Overlays & access', label: 'Locked or expired' },
      { key: '12_10', group: 'Overlays & access', label: 'Permission denied' },
      { key: '12_11', group: 'Overlays & access', label: 'Dialogs and sheets' },
      { key: '12_12', group: 'Overlays & access', label: 'Shared success views' },
    ],
  },
];

export const SCREEN_DEFAULT_CARDS: Record<
  string,
  Array<{ key: string; label: string; defaultTitle: string; defaultBg?: string }>
> = {
  splash_onboarding: [
    { key: 'splash_logo_card', label: 'Splash Logo Card', defaultTitle: 'NSC Classes', defaultBg: '#156FB2' },
    { key: 'splash_update_banner', label: 'Play Store Update Prompt', defaultTitle: 'Play Store Update Available', defaultBg: '#FFFFFF' },
    { key: 'splash_festival_pill', label: 'Festival Badge Pill', defaultTitle: 'Festival Edition', defaultBg: '#FA7A19' },
  ],
  auth_login: [
    { key: 'auth_header_wave', label: 'Top Brand Header Wave', defaultTitle: 'NSC Classes', defaultBg: '#176CAB' },
    { key: 'auth_mobile_card', label: 'Mobile Number Card', defaultTitle: 'Please Enter Your Mobile Number', defaultBg: '#FFFFFF' },
    { key: 'auth_continue_btn', label: 'Continue CTA Button', defaultTitle: 'Continue', defaultBg: '#176CAB' },
  ],
  home: [
    { key: 'home_top_bar', label: 'Top Bar Header', defaultTitle: 'MPPSC 2026', defaultBg: '#FFFFFF' },
    { key: 'home_greeting', label: 'Greeting Card', defaultTitle: 'Good Morning', defaultBg: 'transparent' },
    { key: 'home_hero_banner', label: 'Hero Banner Card', defaultTitle: 'Featured Batch', defaultBg: '#176CAB' },
    { key: 'learning_my_courses', label: 'My Courses Tile', defaultTitle: 'My Courses', defaultBg: '#ECE9FE' },
    { key: 'learning_my_doubts', label: 'My Doubts Tile', defaultTitle: 'My Doubts', defaultBg: '#E6F7EC' },
    { key: 'learning_view_history', label: 'View History Tile', defaultTitle: 'View History', defaultBg: '#FEF3C7' },
    { key: 'learning_downloads', label: 'Downloads Tile', defaultTitle: 'Downloads', defaultBg: '#FFEAD5' },
    { key: 'quick_live_class', label: 'Quick: Live Class', defaultTitle: 'Live Class', defaultBg: '#FFFFFF' },
    { key: 'quick_tests', label: 'Quick: Tests', defaultTitle: 'Tests', defaultBg: '#FFFFFF' },
    { key: 'quick_batches', label: 'Quick: Batches', defaultTitle: 'Batches', defaultBg: '#FFFFFF' },
    { key: 'quick_profile', label: 'Quick: Profile', defaultTitle: 'Profile', defaultBg: '#FFFFFF' },
  ],
  batches: [
    { key: 'batches_search_bar', label: 'Search Bar', defaultTitle: 'Search batches, exams...', defaultBg: '#FFFFFF' },
    { key: 'batches_goal_strip', label: 'Selected Goal Strip', defaultTitle: 'Selected Exam Goal', defaultBg: '#EFF6FF' },
    { key: 'batches_featured_card', label: 'Batch Listing Card', defaultTitle: 'Batch Card', defaultBg: '#FFFFFF' },
  ],
  my_courses: [
    { key: 'courses_continue_card', label: 'Continue Learning Card', defaultTitle: 'Continue Watching', defaultBg: '#1E3A8A' },
    { key: 'courses_item_card', label: 'Course Progress Card', defaultTitle: 'Course Module', defaultBg: '#FFFFFF' },
  ],
  live_downloads: [
    { key: 'live_class_card', label: 'Live Class Card', defaultTitle: 'Live Class Session', defaultBg: '#FFFFFF' },
    { key: 'downloads_item_card', label: 'Offline Video Card', defaultTitle: 'Saved Lecture', defaultBg: '#FFFFFF' },
  ],
  tests_home: [
    { key: 'tests_header_card', label: 'Tests Header', defaultTitle: 'Tests Home', defaultBg: '#FFFFFF' },
    { key: 'tests_item_card', label: 'Mock Test Card', defaultTitle: 'Mock Test', defaultBg: '#FFFFFF' },
  ],
  paid_test_series: [
    { key: 'pts_toppers_bar', label: 'Toppers Header Strip', defaultTitle: 'Paid Test Series', defaultBg: '#FFFFFF' },
    { key: 'pts_package_card', label: 'Paid Series Package Card', defaultTitle: 'Premium Test Series', defaultBg: '#FFFFFF' },
  ],
  checkout: [
    { key: 'checkout_summary_card', label: 'Order Summary Card', defaultTitle: 'Order Summary', defaultBg: '#FFFFFF' },
    { key: 'checkout_coupon_card', label: 'Coupon Code Card', defaultTitle: 'Apply Coupon', defaultBg: '#FFFBEB' },
    { key: 'checkout_pay_btn', label: 'Pay Now Button', defaultTitle: 'Proceed to Pay', defaultBg: '#176CAB' },
  ],
  doubts_alerts: [
    { key: 'doubts_ask_card', label: 'Ask a Doubt Banner', defaultTitle: 'Ask a Doubt', defaultBg: '#EFF6FF' },
    { key: 'alerts_notification_card', label: 'Notification Item Card', defaultTitle: 'Latest Alert', defaultBg: '#FFFFFF' },
  ],
  profile: [
    { key: 'profile_header_card', label: 'Student Profile Card', defaultTitle: 'Student Profile', defaultBg: '#FFFFFF' },
    { key: 'profile_menu_courses', label: 'Menu: My Courses', defaultTitle: 'My Courses', defaultBg: '#FFFFFF' },
    { key: 'profile_menu_payments', label: 'Menu: Payment History', defaultTitle: 'Payment History', defaultBg: '#FFFFFF' },
    { key: 'profile_menu_settings', label: 'Menu: Settings', defaultTitle: 'Settings', defaultBg: '#FFFFFF' },
  ],
  search_states: [
    { key: 'search_input_card', label: 'Global Search Input', defaultTitle: 'Search anything...', defaultBg: '#FFFFFF' },
    { key: 'search_wishlist_card', label: 'Saved / History Card', defaultTitle: 'Recent Activity', defaultBg: '#FFFFFF' },
  ],
};

export const HTML_BLOCK_TEMPLATES: Array<{ id: string; name: string; html: string; css: string; height: number }> = [
  {
    id: 'promo_offer',
    name: 'Animated Scholarship Banner',
    height: 130,
    css: `.nsc-card{font-family:system-ui,sans-serif;background:linear-gradient(135deg,#176CAB,#FA7A19);color:#fff;padding:14px 16px;border-radius:14px;display:flex;align-items:center;justify-content:space-between;box-shadow:0 6px 18px rgba(23,108,171,.25)}.nsc-badge{display:inline-block;background:rgba(255,255,255,.22);padding:3px 8px;border-radius:99px;font-size:10px;font-weight:800;letter-spacing:.5px}.nsc-title{font-size:15px;font-weight:800;margin:6px 0 2px}.nsc-sub{font-size:11px;opacity:.9}.nsc-btn{background:#fff;color:#176CAB;border:none;padding:8px 12px;border-radius:10px;font-weight:800;font-size:11px;white-space:nowrap}`,
    html: `<div class="nsc-card"><div><span class="nsc-badge">LIMITED OFFER</span><div class="nsc-title">MPPSC & Vyapam 2026</div><div class="nsc-sub">Flat 40% OFF on All Batches</div></div><button class="nsc-btn">Explore →</button></div>`,
  },
  {
    id: 'live_pulse',
    name: 'Live Now Pulse Strip',
    height: 78,
    css: `.strip{font-family:system-ui,sans-serif;background:#0F172A;color:#F8FAFC;padding:12px 14px;border-radius:12px;display:flex;align-items:center;gap:10px}.dot{width:10px;height:10px;border-radius:50%;background:#EF4444;box-shadow:0 0 0 4px rgba(239,68,68,.3)}.title{font-size:13px;font-weight:700}.sub{font-size:11px;color:#94A3B8}`,
    html: `<div class="strip"><div class="dot"></div><div><div class="title">Daily Live Revision Class</div><div class="sub">Join mentors live right now</div></div></div>`,
  },
];

export const CODE_WIDGET_TEMPLATES: Array<{ id: string; name: string; tree: any }> = [
  {
    id: 'gradient_promo_card',
    name: 'Gradient Promo Card (Native)',
    tree: {
      type: 'card',
      bgType: 'gradient',
      gradientStart: '#176CAB',
      gradientEnd: '#0F172A',
      radius: 16,
      padding: 16,
      children: [
        { type: 'badge', text: 'FEATURED', bg: '#FA7A19', color: '#FFFFFF' },
        { type: 'spacer', height: 8 },
        { type: 'text', text: 'MPPSC Prelims Master Plan', size: 16, bold: true, color: '#FFFFFF' },
        { type: 'spacer', height: 4 },
        { type: 'text', text: 'Full Syllabus • 100+ Mock Tests • PDF Notes', size: 12, color: '#E2E8F0' },
        { type: 'spacer', height: 12 },
        { type: 'button', label: 'Unlock Now', bg: '#FA7A19', color: '#FFFFFF', radius: 10, route: '/premium-test-series' },
      ],
    },
  },
  {
    id: 'dual_highlight_row',
    name: 'Two-Column Highlight Row (Native)',
    tree: {
      type: 'row',
      gap: 10,
      children: [
        {
          type: 'card',
          bgType: 'solid',
          bgColor: '#ECE9FE',
          radius: 12,
          padding: 12,
          route: '/tests-home',
          children: [
            { type: 'text', text: 'Free Mocks', size: 13, bold: true, color: '#1D2738' },
            { type: 'text', text: 'Practice daily', size: 11, color: '#667085' },
          ],
        },
        {
          type: 'card',
          bgType: 'solid',
          bgColor: '#FFEAD5',
          radius: 12,
          padding: 12,
          route: '/batch-home',
          children: [
            { type: 'text', text: 'New Batches', size: 13, bold: true, color: '#1D2738' },
            { type: 'text', text: 'Live + Recorded', size: 11, color: '#667085' },
          ],
        },
      ],
    },
  },
];

export const DRAGGABLE_PALETTE: Array<{
  type: string;
  label: string;
  description: string;
  createBlock: () => StudioBlock;
}> = [
  {
    type: 'image_gif',
    label: 'Image / GIF',
    description: 'Static image or animated GIF banner',
    createBlock: () => ({
      id: `img_gif_${Date.now()}`,
      type: 'image_gif',
      label: 'Image / GIF Banner',
      visible: true,
      content: {
        imageUrl: '',
        caption: '',
        badge: '',
        fit: 'cover',
      },
      layout: { height: 150, borderRadius: 14, padding: 0 },
      style: { overlayColor: '#000000', overlayOpacity: 0, borderColor: '#E2E8F0', borderWidth: 0 },
      data: { source: 'static' },
      actions: { tapRoute: '/batch-home' },
      visibility: { segment: 'all', minBuild: 1 },
      states: {},
      tracking: { blockId: `img_gif_${Date.now()}`, trackImpression: true, trackTap: true },
    }),
  },
  {
    type: 'html_block',
    label: 'HTML / CSS Block',
    description: 'Custom HTML, CSS & JS card',
    createBlock: () => ({
      id: `html_${Date.now()}`,
      type: 'html_block',
      label: 'Custom HTML Block',
      visible: true,
      content: {
        html: HTML_BLOCK_TEMPLATES[0].html,
        css: HTML_BLOCK_TEMPLATES[0].css,
        transparentBg: true,
      },
      layout: { height: HTML_BLOCK_TEMPLATES[0].height, borderRadius: 14 },
      style: {},
      data: { source: 'static' },
      actions: { tapRoute: '/premium-test-series' },
      visibility: { segment: 'all', minBuild: 1 },
      states: {},
      tracking: { blockId: `html_${Date.now()}`, trackImpression: true, trackTap: true },
    }),
  },
  {
    type: 'code_widget',
    label: 'Custom Code UI',
    description: 'Native JSON UI tree designer',
    createBlock: () => ({
      id: `code_${Date.now()}`,
      type: 'code_widget',
      label: 'Custom Code Widget',
      visible: true,
      content: {
        codeTree: CODE_WIDGET_TEMPLATES[0].tree,
      },
      layout: { padding: 0 },
      style: {},
      data: { source: 'static' },
      actions: { tapRoute: '' },
      visibility: { segment: 'all', minBuild: 1 },
      states: {},
      tracking: { blockId: `code_${Date.now()}`, trackImpression: true, trackTap: true },
    }),
  },
  {
    type: 'custom_card',
    label: 'Custom Card',
    description: 'Card with image/GIF/gradient bg & CTA',
    createBlock: () => ({
      id: `card_${Date.now()}`,
      type: 'custom_card',
      label: 'Custom Promo Card',
      visible: true,
      content: {
        badge: 'NEW',
        title: 'Target MPPSC 2026',
        subtitle: 'Complete syllabus with live classes & notes',
        buttonLabel: 'Explore Batch',
      },
      layout: { borderRadius: 14, padding: 14 },
      style: {
        bgType: 'gradient',
        bgColor: '#FFFFFF',
        gradientStart: '#176CAB',
        gradientEnd: '#1E3A8A',
        bgImageUrl: '',
        titleColor: '#FFFFFF',
        subtitleColor: '#E2E8F0',
        badgeBg: '#FA7A19',
        badgeText: '#FFFFFF',
        buttonColor: '#FA7A19',
        buttonTextColor: '#FFFFFF',
        buttonRadius: 10,
        borderColor: '#E2E8F0',
        borderWidth: 0,
      },
      data: { source: 'static' },
      actions: { tapRoute: '/batch-home' },
      visibility: { segment: 'all', minBuild: 1 },
      states: {},
      tracking: { blockId: `card_${Date.now()}`, trackImpression: true, trackTap: true },
    }),
  },
  {
    type: 'action_button',
    label: 'Action Button',
    description: 'Full-width CTA button',
    createBlock: () => ({
      id: `btn_${Date.now()}`,
      type: 'action_button',
      label: 'CTA Button',
      visible: true,
      content: { label: 'Open Paid Test Series' },
      layout: { height: 46, borderRadius: 10 },
      style: { backgroundColor: '#176CAB', textColor: '#FFFFFF' },
      data: { source: 'static' },
      actions: { tapRoute: '/premium-test-series' },
      visibility: { segment: 'all', minBuild: 1 },
      states: {},
      tracking: { blockId: `btn_${Date.now()}`, trackImpression: true, trackTap: true },
    }),
  },
  {
    type: 'spacer',
    label: 'Spacer',
    description: 'Vertical spacing block',
    createBlock: () => ({
      id: `sp_${Date.now()}`,
      type: 'spacer',
      label: 'Spacer',
      visible: true,
      content: {},
      layout: { height: 16 },
      style: {},
      data: { source: 'static' },
      actions: {},
      visibility: { segment: 'all', minBuild: 1 },
      states: {},
      tracking: { blockId: `sp_${Date.now()}`, trackImpression: false, trackTap: false },
    }),
  },
];
