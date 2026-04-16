/**
 * Localization system - Main entry point
 * Supports Hebrew (he) and English (en)
 */

import * as HebrewLocales from './he';
import * as EnglishLocales from './en';

export type Language = 'he' | 'en';

export const locales = {
  he: HebrewLocales,
  en: EnglishLocales,
};

/**
 * Get text for a specific language
 * @param language - 'he' for Hebrew, 'en' for English
 * @returns All localized strings for that language
 */
export const getLocale = (language: Language = 'he') => {
  return locales[language];
};

/**
 * Get a specific text string from the locale
 * @param language - 'he' for Hebrew, 'en' for English
 * @param module - The module name (e.g., 'loginHe', 'emotionGaugeHe')
 * @param key - The text key
 */
export const getText = (
  module: keyof typeof locales['he'],
  key: string,
  language: Language = 'he'
): string => {
  try {
    const locale = getLocale(language);
    // @ts-ignore - Dynamic key access
    return locale[module]?.[key] ?? '';
  } catch (e) {
    console.warn(`Missing translation: ${module}.${key} for language: ${language}`);
    return '';
  }
};

export * from './he';
export * from './en';
