/**
 * Guide: How to Use Centralized Styles and Text Localization
 * 
 * This document explains how to use the new centralized styles and localization system.
 */

// ============================================
// USING CENTRALIZED STYLES
// ============================================

// Import color palette:
import { ColorPalette } from '../styles/colors/palette';

// Use in components:
// Instead of: backgroundColor: '#06A54F'
// Use: backgroundColor: ColorPalette.fwi.green

// Import typography settings:
import { FontSizes, FontWeights, Typography } from '../styles/typography/types';

// Use in components:
// Instead of: fontSize: 36, fontWeight: '700'
// Use: fontSize: FontSizes['4xl'], fontWeight: FontWeights.bold

// Import spacing system:
import { Spacing, BorderRadius, Shadows } from '../styles/spacing/dimensions';

// Use in components:
// Instead of: padding: 16, marginBottom: 8, borderRadius: 12
// Use: padding: Spacing.xl, marginBottom: Spacing.md, borderRadius: BorderRadius.lg

// Import component-specific styles:
import { emotionGaugeStyles } from '../styles/components/emotionGauge';

// Use in components:
// const styles = emotionGaugeStyles;
// <View style={styles.card}>

// ============================================
// USING LOCALIZED TEXT
// ============================================

// Import localization:
import { getLocale, loginHe, emotionGaugeHe } from '../localization';

// Access Hebrew text:
// const title = loginHe.title; // 'מחקר CogniMentor'
// const intro = emotionGaugeHe.introTitle; // 'מד הרגשות'

// For gender-specific text:
// const greeting = user.gender === Gender.Female 
//   ? emotionGaugeHe.feelingsFemale.sad 
//   : emotionGaugeHe.feelingsMale.sad;

// ============================================
// EXAMPLE: Converting Exercise.tsx
// ============================================

/*
OLD CODE:
const colorMap: Record<CubeColor, string> = {
  [CubeColor.Green]: "#06A54F",
  [CubeColor.Yellow]: "#DDBE00",
  [CubeColor.Blue]: "#0A85EF",
  [CubeColor.Red]: "#D70808",
};

const styles = StyleSheet.create({
  colorMap: { ... }
});

NEW CODE:
import { ColorPalette } from '../styles/colors/palette';
import { exerciseStyles } from '../styles/components/exercise';

const colorMap: Record<CubeColor, string> = {
  [CubeColor.Green]: ColorPalette.fwi.green,
  [CubeColor.Yellow]: ColorPalette.fwi.yellow,
  [CubeColor.Blue]: ColorPalette.fwi.blue,
  [CubeColor.Red]: ColorPalette.fwi.red,
};

// Use exerciseStyles instead of creating new StyleSheet
const styles = exerciseStyles;
*/

// ============================================
// EXAMPLE: Converting EmotionGauge Text
// ============================================

/*
OLD CODE:
const readVerb = gender === Gender.Female ? 'קראי' : 'קרא';
const QUESTIONS = [
  {
    id: 1,
    maleText: 'בזמן המפגש אני מרגיש שאני נהנה',
    femaleText: 'בזמן המפגש אני מרגישה שאני נהנית',
  },
];

NEW CODE:
import { emotionGaugeHe } from '../localization/he/emotionGauge';
import { Gender } from '../../packages/types';

const readVerb = gender === Gender.Female 
  ? emotionGaugeHe.read.female 
  : emotionGaugeHe.read.male;

const QUESTIONS = [
  {
    id: 1,
    maleText: emotionGaugeHe.questions['1'].male,
    femaleText: emotionGaugeHe.questions['1'].female,
  },
];
*/

// ============================================
// MIGRATION CHECKLIST
// ============================================

/*
For each component, follow these steps:

1. [ ] Replace all color hex codes with ColorPalette imports
   - Search for: #06A54F, #DDBE00, #0A85EF, #D70808, etc.
   - Replace with: ColorPalette.fwi.green, ColorPalette.fwi.yellow, etc.

2. [ ] Replace all font sizes with FontSizes constants
   - Search for: fontSize: [number]
   - Replace with: fontSize: FontSizes.[size]

3. [ ] Replace all font weights with FontWeights constants
   - Search for: fontWeight: '[number]'
   - Replace with: fontWeight: FontWeights.bold

4. [ ] Replace all spacing values with Spacing constants
   - Search for: padding/margin: [number]
   - Replace with: Spacing.[size]

5. [ ] Move component styles to /styles/components/[component].ts
   - Create new file if needed
   - Keep component-specific styles organized

6. [ ] Replace all hard-coded text with localization imports
   - Search for: "ברוכה הבאה", "סמן", etc.
   - Replace with: emotionGaugeHe.[key], fwiHebHe.[key]

7. [ ] Test component rendering with new styles
   - Verify colors match
   - Verify spacing/layout matches
   - Verify text displays correctly
*/

export {};
