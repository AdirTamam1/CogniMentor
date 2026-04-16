/**
 * Centralized typography system for the application
 * Defines font sizes, weights, and line heights
 */

export const FontSizes = {
  xs: 12,
  sm: 14,
  base: 16,
  lg: 18,
  xl: 20,
  '2xl': 22,
  '3xl': 28,
  '4xl': 36,
};

export const FontWeights = {
  normal: '400' as const,
  medium: '500' as const,
  semibold: '600' as const,
  bold: '700' as const,
};

export const LineHeights = {
  tight: 1.2,
  normal: 1.5,
  relaxed: 1.75,
  loose: 2,
};

// Predefined text style combinations
export const Typography = {
  heading1: {
    fontSize: FontSizes['4xl'],
    fontWeight: FontWeights.bold,
    lineHeight: LineHeights.tight,
  },
  heading2: {
    fontSize: FontSizes['3xl'],
    fontWeight: FontWeights.bold,
    lineHeight: LineHeights.tight,
  },
  heading3: {
    fontSize: FontSizes['2xl'],
    fontWeight: FontWeights.bold,
    lineHeight: LineHeights.normal,
  },
  heading4: {
    fontSize: FontSizes.xl,
    fontWeight: FontWeights.bold,
    lineHeight: LineHeights.normal,
  },
  body: {
    fontSize: FontSizes.base,
    fontWeight: FontWeights.normal,
    lineHeight: LineHeights.normal,
  },
  bodyBold: {
    fontSize: FontSizes.base,
    fontWeight: FontWeights.bold,
    lineHeight: LineHeights.normal,
  },
  caption: {
    fontSize: FontSizes.sm,
    fontWeight: FontWeights.normal,
    lineHeight: LineHeights.normal,
  },
  captionBold: {
    fontSize: FontSizes.sm,
    fontWeight: FontWeights.bold,
    lineHeight: LineHeights.normal,
  },
};
