/**
 * Centralized color palette for the entire application
 * All colors used across components should be defined here
 */

export const ColorPalette = {
  // Primary Colors - FWI Cube colors
  fwi: {
    green: '#06A54F',
    yellow: '#DDBE00',
    blue: '#0A85EF',
    red: '#D70808',
  },

  // Neutral Colors
  neutral: {
    white: '#ffffff',
    offWhite: '#f3f4f6',
    lightGray: '#f0f9ff',
    gray50: '#e5e7eb',
    gray100: '#f9fafb',
    gray200: '#e5e7eb',
    gray300: '#d5d9df',
    gray400: '#9ca3af',
    gray500: '#6b7280',
    gray600: '#4b5563',
    gray700: '#374151',
    gray800: '#1f2937',
    gray900: '#111827',
    charcoal: '#0f172a',
    black: '#000000',
    blackTransparent55: 'rgba(0,0,0,0.55)',
  },

  // Status Colors
  status: {
    success: '#00C853',
    successGreen: '#16a34a',
    error: '#FF8A80',
    errorRed: '#c62828',
    warning: '#f59e0b',
    disabled: '#d1d5db',
  },

  // Accent Colors - for legends and special UI
  accent: {
    purple1: '#7e22ce',
    purple2: '#8e24aa',
    teal: '#009f9a',
    magenta: '#d946ef',
    blue: '#1d4ed8',
    orange: '#e67e22',
  },

  // Shadow Colors
  shadow: {
    dark: '#000',
  },

  // Text Colors
  text: {
    primary: '#111827',
    secondary: '#4b5563',
    tertiary: '#6b7280',
    light: '#94a3b8',
    inverse: '#ffffff',
  },

  // Background Colors
  background: {
    primary: '#ffffff',
    secondary: '#f3f4f6',
    tertiary: '#f0f9ff',
    dark: '#151718',
    darkText: '#ECEDEE',
  },

  // Theme Colors (from theme.ts)
  theme: {
    light: {
      text: '#11181C',
      background: '#fff',
      tint: '#0a7ea4',
      icon: '#687076',
      tabIconDefault: '#687076',
      tabIconSelected: '#0a7ea4',
    },
    dark: {
      text: '#ECEDEE',
      background: '#151718',
      tint: '#fff',
      icon: '#9BA1A6',
      tabIconDefault: '#9BA1A6',
      tabIconSelected: '#fff',
    },
  },
};

export type ColorPaletteKey = keyof typeof ColorPalette;
