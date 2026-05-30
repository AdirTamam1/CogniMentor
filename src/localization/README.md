/**
 * @file README.md - Localization System Documentation
 */

# Localization System

## Overview

The localization system provides **multi-language support** for the entire application. All text strings are centralized and organized by language and module.

## Supported Languages

- **Hebrew (עברית)** - Primary language (`he`)
- **English** - Secondary language (`en`)
- **Extensible** - Easy to add more languages

## Directory Structure

```
src/localization/
├── index.ts           # Main entry point & language switcher
├── he/                # Hebrew translations
│   ├── index.ts
│   ├── login.ts      # Login screen text
│   ├── exercise.ts   # Exercise component text
│   ├── emotionGauge.ts # Emotion gauge text
│   ├── fwiHeb.ts     # FWI challenge text
│   └── dashboard.ts  # Dashboard navigation text
└── en/               # English translations
    ├── index.ts
    ├── login.ts
    ├── exercise.ts
    ├── emotionGauge.ts
    ├── fwiHeb.ts
    └── dashboard.ts
```

## Usage Examples

### Basic Text

```typescript
import { loginHe } from '../localization/he';

<Text>{loginHe.title}</Text>
<Text>{loginHe.greeting}</Text>
<Text>{loginHe.subtitle}</Text>
```

### Gender-Specific Text

```typescript
import { emotionGaugeHe } from '../localization/he';
import { Gender } from '../../packages/types';

const sadFeeling = user.gender === Gender.Female
  ? emotionGaugeHe.feelingsFemale.sad      // 'עצובה'
  : emotionGaugeHe.feelingsMale.sad;       // 'עצוב'

const readVerb = user.gender === Gender.Female
  ? emotionGaugeHe.read.female             // 'קראי'
  : emotionGaugeHe.read.male;              // 'קרא'
```

### Nested/Indexed Text

```typescript
import { emotionGaugeHe } from '../localization/he';

// Accessing question by ID
const question1 = emotionGaugeHe.questions['1'].male;
const question2 = emotionGaugeHe.questions['2'].female;

// Accessing legend entries
const legend = [
  emotionGaugeHe.legend1,
  emotionGaugeHe.legend2,
  emotionGaugeHe.legend3,
];
```

### Switching Languages

```typescript
import { getLocale } from '../localization';

// Get all strings for Hebrew
const hebrewStrings = getLocale('he');

// Get all strings for English
const englishStrings = getLocale('en');

// Get specific string
const loginTitle = hebrewStrings.loginHe.title;
```

## File Organization

Each module exports a `LanguageCodeModuleName` object:

### Example: login.ts (Hebrew)

```typescript
export const loginHe = {
  title: 'מחקר CogniMentor',
  greeting: 'מורה יקר\\ה, ברוך\\כה הבא\\ה למחקר CogniMentor.',
  subtitle: 'לכניסה למערכת יש להזין מזהה משתמש וסיסמה:',
  userIdLabel: 'מזהה משתמש',
  userIdPlaceholder: 'הקלידו מזהה',
  passwordLabel: 'סיסמה',
  passwordPlaceholder: 'הקלידו סיסמה',
  loginButton: 'כניסה',
  betaNote: 'המחקר לקבוצה סגורה. לקבלת משתמש יש לפנות למנהלי הניסוי.',
};
```

### Example: emotionGauge.ts (Hebrew)

```typescript
export const emotionGaugeHe = {
  // Simple strings
  introTitle: 'מד הרגשות',
  introSubtitle: 'אנו רוצים לדעת איך הרגשת במפגש',

  // Gender-specific options
  feelingsMale: {
    sad: 'עצוב',
    scared: 'פוחד',
    frustrated: 'מתוסכל',
  },
  feelingsFemale: {
    sad: 'עצובה',
    scared: 'פוחדת',
    frustrated: 'מתוסכלת',
  },

  // Verb conjugations
  read: {
    male: 'קרא',
    female: 'קראי',
  },

  // Indexed items
  questions: {
    1: {
      male: 'בזמן המפגש אני מרגיש שאני נהנה',
      female: 'בזמן המפגש אני מרגישה שאני נהנית',
    },
    2: { ... },
    3: { ... },
  },
};
```

## Text Categories

### 1. Login Module
- Titles and greetings
- Form labels and placeholders
- Button labels
- Error messages
- Beta note

### 2. Exercise Module
- Exercise instructions
- Button labels (submit, hint, exit)
- Status messages

### 3. Emotion Gauge Module
- Questions (gender-specific)
- Scale information
- Button labels
- Modal messages
- Feeling descriptions
- Legend entries

### 4. FWI Challenge Module
- Greetings (gender-specific)
- Instructions and how-to text
- Button labels
- Question phase text
- Completion messages
- Footer information

### 5. Dashboard Module
- Screen titles
- Navigation labels
- Button labels
- Status messages
- Dialog text

## Adding New Text

### Step 1: Determine Category
- Decide which module this text belongs to
- Example: Login, Exercise, EmotionGauge, FWIHeb, Dashboard

### Step 2: Add to Hebrew File
Edit `src/localization/he/[module].ts`:

```typescript
export const [module]He = {
  // ... existing entries ...
  newKey: 'Hebrew text here',
};
```

### Step 3: Add to English File
Edit `src/localization/en/[module].ts`:

```typescript
export const [module]En = {
  // ... existing entries ...
  newKey: 'English text here',
};
```

### Step 4: Use in Component

```typescript
import { [module]He } from '../localization/he';

<Text>{[module]He.newKey}</Text>
```

## Gender-Specific Text Pattern

For text that varies by gender:

```typescript
// Hebrew structure
export const emotionGaugeHe = {
  feelingsMale: {
    sad: 'עצוב',
    scared: 'פוחד',
    frustrated: 'מתוסכל',
  },
  feelingsFemale: {
    sad: 'עצובה',
    scared: 'פוחדת',
    frustrated: 'מתוסכלת',
  },
};

// Usage
const feeling = user.gender === Gender.Female
  ? emotionGaugeHe.feelingsFemale.sad
  : emotionGaugeHe.feelingsMale.sad;
```

## Adding a New Language

### Step 1: Create Language Directory
```bash
mkdir src/localization/[languageCode]/
```

### Step 2: Create Translation Files
Copy existing modules (e.g., from `he/`) and translate:
- `login.ts`
- `exercise.ts`
- `emotionGauge.ts`
- `fwiHeb.ts`
- `dashboard.ts`

### Step 3: Create index.ts
```typescript
export { login[Lang] } from './login';
export { exercise[Lang] } from './exercise';
export { emotionGauge[Lang] } from './emotionGauge';
export { fwiHeb[Lang] } from './fwiHeb';
export { dashboard[Lang] } from './dashboard';
```

### Step 4: Update Main index.ts
Edit `src/localization/index.ts`:

```typescript
import * as [Language]Locales from './[languageCode]';

export const locales = {
  he: HebrewLocales,
  en: EnglishLocales,
  [languageCode]: [Language]Locales,  // Add this line
};
```

### Step 5: Update Language Type
```typescript
export type Language = 'he' | 'en' | '[languageCode]';
```

## Best Practices

✅ **DO**
- Keep related text together in same file
- Use descriptive key names
- Provide both male/female variants for Hebrew
- Add comments for complex nested structures
- Translate all languages at once
- Test text in actual component

❌ **DON'T**
- Split related text across files
- Use ambiguous key names
- Hardcode text directly in components
- Add formatting/markup to text strings
- Leave languages out of sync

## Common Patterns

### Simple Text
```typescript
title: 'Text here',
subtitle: 'More text',
```

### Gender-Specific
```typescript
feelingsMale: { sad: 'עצוב', scared: 'פוחד' },
feelingsFemale: { sad: 'עצובה', scared: 'פוחדת' },
```

### Indexed Items
```typescript
questions: {
  1: { male: 'Question 1', female: 'Question 1' },
  2: { male: 'Question 2', female: 'Question 2' },
}
```

### Verb Conjugations
```typescript
read: {
  male: 'קרא',
  female: 'קראי',
},
mark: {
  male: 'סמן',
  female: 'סמני',
},
```

## Debugging

### Missing Translation
If you see empty text or console warning:
1. Check key name spelling
2. Verify import path is correct
3. Ensure entry exists in localization file

### Text Not Displaying
1. Verify component is importing from correct locale
2. Check language is set correctly
3. Ensure text key exists in that language

### Inconsistent Translations
1. Compare Hebrew and English files
2. Ensure all keys match between languages
3. Keep key names consistent

## Resources

- **Style System**: See `src/styles/README.md`
- **Migration Guide**: See `src/MIGRATION_GUIDE.md`
- **Usage Examples**: See `src/styles/USAGE_GUIDE.ts`
