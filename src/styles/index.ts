/**
 * @file INDEX.ts - Central export file for all styles
 * 
 * This file provides a single entry point for importing all style definitions
 * and makes it easy to update the style system globally.
 */

// Color System
export { ColorPalette } from './colors/palette';

// Typography System
export { FontSizes, FontWeights, LineHeights, Typography } from './typography/types';

// Spacing & Dimensions
export { Spacing, BorderRadius, Shadows } from './spacing/dimensions';

// Component-Specific Styles
export { exerciseStyles } from './components/exercise';
export { cubeStyles } from './components/cube';
export { boardStyles } from './components/board';
export { emotionGaugeStyles } from './components/emotionGauge';
export { fwiHebStyles } from './components/fwiHeb';
export { loginStyles } from './components/login';
export { dashboardLayoutStyles, appHeaderStyles } from './components/dashboardLayout';

// Re-export for convenience
export * from './colors/palette';
export * from './typography/types';
export * from './spacing/dimensions';
