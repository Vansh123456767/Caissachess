import type { LanguageCode } from '../types/chess';

export interface LanguageOption {
  code: LanguageCode;
  name: string;
  nativeName: string;
  dir: 'ltr' | 'rtl';
}

export const LANGUAGES: LanguageOption[] = [
  { code: 'en', name: 'English', nativeName: 'English', dir: 'ltr' },
  { code: 'es', name: 'Spanish', nativeName: 'Español', dir: 'ltr' },
  { code: 'fr', name: 'French', nativeName: 'Français', dir: 'ltr' },
  { code: 'de', name: 'German', nativeName: 'Deutsch', dir: 'ltr' },
  { code: 'pt', name: 'Portuguese', nativeName: 'Português', dir: 'ltr' },
  { code: 'it', name: 'Italian', nativeName: 'Italiano', dir: 'ltr' },
  { code: 'ru', name: 'Russian', nativeName: 'Русский', dir: 'ltr' },
  { code: 'ja', name: 'Japanese', nativeName: '日本語', dir: 'ltr' },
  { code: 'zh', name: 'Chinese', nativeName: '中文', dir: 'ltr' },
  { code: 'hi', name: 'Hindi', nativeName: 'हिन्दी', dir: 'ltr' },
  { code: 'ar', name: 'Arabic', nativeName: 'العربية', dir: 'rtl' },
  { code: 'pl', name: 'Polish', nativeName: 'Polski', dir: 'ltr' },
  { code: 'nl', name: 'Dutch', nativeName: 'Nederlands', dir: 'ltr' },
  { code: 'tr', name: 'Turkish', nativeName: 'Türkçe', dir: 'ltr' },
  { code: 'ko', name: 'Korean', nativeName: '한국어', dir: 'ltr' },
  { code: 'sv', name: 'Swedish', nativeName: 'Svenska', dir: 'ltr' },
  { code: 'no', name: 'Norwegian', nativeName: 'Norsk', dir: 'ltr' },
  { code: 'cs', name: 'Czech', nativeName: 'Čeština', dir: 'ltr' },
  { code: 'uk', name: 'Ukrainian', nativeName: 'Українська', dir: 'ltr' },
  { code: 'el', name: 'Greek', nativeName: 'Ελληνικά', dir: 'ltr' },
];

const EN_STRINGS: Record<string, string> = {
  navPlay: 'Play',
  navAnalysis: 'Analysis',
  navPuzzles: 'Puzzles',
  navTournaments: 'Tournaments',
  navCommunity: 'Community',
  navTasks: 'Tasks',
  navGuide: 'Guide',
  preferences: 'Settings',
  analysisBoard: 'Analysis Board',
  studies: 'Studies',
  insights: 'Insights',
  zeroAds: 'Zero ads · Pure chess',
};

const TRANSLATIONS: Partial<Record<LanguageCode, Record<string, string>>> = {
  en: EN_STRINGS,
  es: {
    navPlay: 'Jugar',
    navAnalysis: 'Análisis',
    navPuzzles: 'Problemas',
    navTournaments: 'Torneos',
    navCommunity: 'Comunidad',
    navTasks: 'Tareas',
    navGuide: 'Guía',
    preferences: 'Ajustes',
    analysisBoard: 'Tablero de análisis',
    studies: 'Estudios',
    insights: 'Estadísticas',
    zeroAds: 'Sin anuncios · Ajedrez puro',
  },
  fr: {
    navPlay: 'Jouer',
    navAnalysis: 'Analyse',
    navPuzzles: 'Problèmes',
    navTournaments: 'Tournois',
    navCommunity: 'Communauté',
    navTasks: 'Tâches',
    navGuide: 'Guide',
    preferences: 'Paramètres',
    analysisBoard: "Échiquier d'analyse",
    studies: 'Études',
    insights: 'Statistiques',
    zeroAds: 'Zéro publicité · Échecs purs',
  },
  de: {
    navPlay: 'Spielen',
    navAnalysis: 'Analyse',
    navPuzzles: 'Aufgaben',
    navTournaments: 'Turniere',
    navCommunity: 'Gemeinschaft',
    navTasks: 'Aufgaben',
    navGuide: 'Anleitung',
    preferences: 'Einstellungen',
    analysisBoard: 'Analysebrett',
    studies: 'Studien',
    insights: 'Einblicke',
    zeroAds: 'Keine Werbung · Pures Schach',
  },
  hi: {
    navPlay: 'खेलें',
    navAnalysis: 'विश्लेषण',
    navPuzzles: 'पहेलियाँ',
    navTournaments: 'टूर्नामेंट',
    navCommunity: 'समुदाय',
    navTasks: 'कार्य',
    navGuide: 'गाइड',
    preferences: 'सेटिंग्स',
    analysisBoard: 'विश्लेषण बोर्ड',
    studies: 'अध्ययन',
    insights: 'आँकड़े',
    zeroAds: 'शून्य विज्ञापन · शुद्ध शतरंज',
  },
  ar: {
    navPlay: 'العب',
    navAnalysis: 'تحليل',
    navPuzzles: 'ألغاز',
    navTournaments: 'بطولات',
    navCommunity: 'مجتمع',
    navTasks: 'المهام',
    navGuide: 'الدليل',
    preferences: 'الإعدادات',
    analysisBoard: 'لوحة التحليل',
    studies: 'دراسات',
    insights: 'إحصائيات',
    zeroAds: 'بدون إعلانات · شطرنج خالص',
  },
};

export function translate(lang: LanguageCode, key: string): string {
  return TRANSLATIONS[lang]?.[key] || EN_STRINGS[key] || key;
}
