/**
 * @file README.md - Centralized Styles and Localization System
 * 
 * This file documents the new style and localization architecture
 */

# Centralized Styles & Localization System

## Overview

This project uses a **centralized design system** for styles and **multi-language localization** for text content. This ensures consistency, maintainability, and makes it easy to support multiple languages.

## Architecture

### 1. Styles System (`/src/styles/`)

The styles are organized into four layers:

#### Layer 1: Design Tokens
- **Colors** (`colors/palette.ts`) - All colors used in the app
- **Typography** (`typography/types.ts`) - Font sizes, weights, line heights
- **Spacing** (`spacing/dimensions.ts`) - Margins, padding, border radius, shadows

#### Layer 2: Component Styles
- Pre-built, reusable styles for major components
- Located in `styles/components/`
- Examples: `exercise.ts`, `emotionGauge.ts`, `fwiHeb.ts`, `login.ts`

### 2. Localization System (`/src/localization/`)

Text strings are organized by language and module:

```
localization/
├── he/          # Hebrew (עברית)
│   ├── login.ts
│   ├── exercise.ts
│   ├── emotionGauge.ts
│   ├── fwiHeb.ts
│   ├── dashboard.ts
│   └── index.ts
├── en/          # English
│   ├── login.ts
│   ├── exercise.ts
│   ├── emotionGauge.ts
│   ├── fwiHeb.ts
│   ├── dashboard.ts
│   └── index.ts
└── index.ts     # Main entry point
```

## Quick Start

### Using Colors

```typescript
import { ColorPalette } from '../styles';

// FWI Cube colors
ColorPalette.fwi.green      // '#06A54F'
ColorPalette.fwi.yellow     // '#DDBE00'
ColorPalette.fwi.blue       // '#0A85EF'
ColorPalette.fwi.red        // '#D70808'

// Neutral colors
ColorPalette.neutral.white   // '#ffffff'
ColorPalette.neutral.charcoal // '#0f172a'

// Status colors
ColorPalette.status.success  // '#00C853'
ColorPalette.status.error    // '#FF8A80'

// Accent colors
ColorPalette.accent.purple1  // '#7e22ce'
ColorPalette.accent.teal     // '#009f9a'
```

### Using Typography

```typescript
import { FontSizes, FontWeights, Typography } from '../styles';

// Font sizes
FontSizes.xs       // 12
FontSizes.sm       // 14
FontSizes.base     // 16
FontSizes.lg       // 18
FontSizes.xl       // 20
FontSizes['2xl']   // 22
FontSizes['3xl']   // 28
FontSizes['4xl']   // 36

// Font weights
FontWeights.normal       // '400'
FontWeights.semibold     // '600'
FontWeights.bold         // '700'

// Pre-defined typography styles
Typography.heading1      // { fontSize: 36, fontWeight: '700' }
Typography.body          // { fontSize: 16, fontWeight: '400' }
Typography.caption       // { fontSize: 12, fontWeight: '400' }
```

### Using Spacing

```typescript
import { Spacing, BorderRadius, Shadows } from '../styles';

// Spacing values
Spacing.xs      // 2
Spacing.sm      // 4
Spacing.md      // 8
Spacing.lg      // 12
Spacing.xl      // 16
Spacing['2xl']  // 20
Spacing['3xl']  // 24

// Border radius
BorderRadius.sm     // 4
BorderRadius.md     // 8
BorderRadius.lg     // 12
BorderRadius.full   // 9999

// Shadows (pre-defined with elevation)
Shadows.sm
Shadows.md
Shadows.lg
```

### Using Component Styles

```typescript
import { emotionGaugeStyles } from '../styles/components/emotionGauge';
import { fwiHebStyles } from '../styles/components/fwiHeb';
import { loginStyles } from '../styles/components/login';

// In component:
const styles = emotionGaugeStyles;

<View style={styles.card}>
  <Text style={styles.question}>Your question here</Text>
</View>
```

### Using Localized Text (Hebrew)

```typescript
import { loginHe, emotionGaugeHe, fwiHebHe } from '../localization';

// Simple text
<Text>{loginHe.title}</Text>           // 'מחקר CogniMentor'
<Text>{emotionGaugeHe.introTitle}</Text> // 'מד הרגשות'

// Gender-specific text
const { Gender } = require('../../packages/types');

const greeting = user.gender === Gender.Female
  ? emotionGaugeHe.feelingsFemale.sad    // 'עצובה'
  : emotionGaugeHe.feelingsMale.sad;     // 'עצוב'

// Accessing nested properties
<Text>{emotionGaugeHe.questions['1'].female}</Text>
```

### Using Localized Text (English)

```typescript
import { loginEn, emotionGaugeEn, fwiHebEn } from '../localization/en';

<Text>{loginEn.title}</Text>           // 'CogniMentor Study'
<Text>{emotionGaugeEn.introTitle}</Text> // 'Emotion Gauge'
```

## File Structure Examples

### Color Palette Structure
```typescript
ColorPalette = {
  fwi: { green, yellow, blue, red },
  neutral: { white, gray50, gray100, ... },
  status: { success, error, warning, disabled },
  accent: { purple1, purple2, teal, magenta, blue, orange },
  text: { primary, secondary, tertiary, light, inverse },
  background: { primary, secondary, tertiary, dark },
  theme: { light, dark },
}
```

### Typography Structure
```typescript
FontSizes = {
  xs: 12, sm: 14, base: 16, lg: 18, xl: 20, 
  '2xl': 22, '3xl': 28, '4xl': 36
}

FontWeights = {
  normal: '400', medium: '500', semibold: '600', bold: '700'
}

Typography = {
  heading1, heading2, heading3, heading4,
  body, bodyBold,
  caption, captionBold
}
```

### Localization Structure (Hebrew)
```typescript
loginHe = {
  title, greeting, subtitle, userIdLabel, userIdPlaceholder,
  passwordLabel, passwordPlaceholder, loginButton, betaNote, ...
}

emotionGaugeHe = {
  greetingMale, greetingFemale, introTitle, introSubtitle,
  feelingsMale, feelingsFemale,
  read, mark, attention,
  legend1, legend2, legend3, legend4, legend5,
  questions: {
    1: { male, female },
    2: { male, female },
    3: { male, female }
  },
  ...
}
```

## Adding New Styles

### Add New Color
1. Open `src/styles/colors/palette.ts`
2. Add color to appropriate category under `ColorPalette`
3. Use in components: `ColorPalette.[category].[colorName]`

### Add New Spacing Value
1. Open `src/styles/spacing/dimensions.ts`
2. Add value to `Spacing` object
3. Use: `Spacing.newSize`

### Add New Component Style File
1. Create `src/styles/components/[ComponentName].ts`
2. Import color, typography, and spacing constants
3. Create StyleSheet with component-specific styles
4. Export from `src/styles/index.ts`

### Add New Localization Text
1. Determine if Hebrew (he/) or English (en/)
2. Add to appropriate file (login.ts, exercise.ts, etc.)
3. Use in component with import

## Adding a New Language

Example: Adding Arabic (ar)

1. Create directory: `src/localization/ar/`
2. Create files: `login.ts`, `exercise.ts`, `emotionGauge.ts`, etc.
3. Add translations to each file
4. Create `src/localization/ar/index.ts` with exports
5. Update `src/localization/index.ts`:
   ```typescript
   import * as ArabicLocales from './ar';
   
   export const locales = {
     he: HebrewLocales,
     en: EnglishLocales,
     ar: ArabicLocales,
   };
   ```
6. Use in app with language switcher

## Best Practices

✅ **DO**
- Use ColorPalette for all colors
- Use Spacing/FontSizes/FontWeights for all dimensions
- Keep related text in same localization file
- Add comments for non-obvious style choices
- Test components after using new styles

❌ **DON'T**
- Hardcode colors (e.g., `#06A54F`)
- Hardcode font sizes (e.g., `fontSize: 16`)
- Hardcode text strings (e.g., `"כניסה"`)
- Mix inline styles with centralized styles
- Create duplicate color definitions

## Common Tasks

### Changing a Color Globally
1. Update value in `src/styles/colors/palette.ts`
2. All components using that color automatically update

### Adding Support for a New Language
1. Create language files in `src/localization/[lang]/`
2. Translate all text from Hebrew/English templates
3. Update language switcher in app

### Updating Typography
1. Modify `src/styles/typography/types.ts`
2. Update corresponding component styles if needed
3. Components auto-update

### Creating a New Component Style Set
1. Create new file in `src/styles/components/`
2. Extract styles using centralized constants
3. Export from `src/styles/index.ts`
4. Import in component

## Resources

- **Detailed Usage**: See `src/styles/USAGE_GUIDE.ts`
- **Migration Guide**: See `src/MIGRATION_GUIDE.md`
- **Design Tokens**: See `src/styles/colors/palette.ts`
- **Example Component**: Check `src/components/Login.tsx`

## Troubleshooting

### Color not matching?
→ Check hex value in `src/styles/colors/palette.ts`

### Text not showing?
→ Verify key exists in localization file, check spelling

### Spacing off?
→ Use Spacing constants, verify values match design

### Component styles not applying?
→ Check import path, ensure StyleSheet is being used

## Questions or Issues?

Refer to the MIGRATION_GUIDE.md or USAGE_GUIDE.ts for detailed examples and explanations.
