/**
 * FWIHeb component styles
 */
import { StyleSheet } from 'react-native';
import { ColorPalette } from '../colors/palette';
import { Spacing, BorderRadius, Shadows } from '../spacing/dimensions';
import { FontSizes, FontWeights } from '../typography/types';

export const fwiHebStyles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: ColorPalette.background.primary,
  },

  centeredContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: Spacing['2xl'],
  },

  greetingText: {
    fontSize: FontSizes['3xl'],
    fontWeight: FontWeights.bold,
    color: ColorPalette.neutral.gray800,
    textAlign: 'center',
    lineHeight: 42,
  },

  titleText: {
    fontSize: FontSizes['4xl'],
    fontWeight: FontWeights.bold,
    color: ColorPalette.neutral.gray800,
    marginBottom: Spacing['2xl'],
  },

  subtitleText: {
    fontSize: FontSizes.lg,
    color: ColorPalette.text.secondary,
    marginBottom: Spacing['2xl'],
    textAlign: 'center',
  },

  stepsContainer: {
    alignItems: 'flex-end',
    marginBottom: Spacing['2xl'],
  },

  stepText: {
    fontSize: FontSizes['2xl'],
    color: ColorPalette.neutral.gray700,
    marginVertical: Spacing.lg,
    textAlign: 'right',
  },

  continueButton: {
    backgroundColor: ColorPalette.status.successGreen,
    paddingHorizontal: Spacing['5xl'],
    paddingVertical: Spacing.xl,
    borderRadius: BorderRadius.lg,
  },

  continueButtonText: {
    color: ColorPalette.neutral.white,
    fontSize: FontSizes.xl,
    fontWeight: FontWeights.bold,
  },

  videoContainer: {
    width: '100%',
    backgroundColor: ColorPalette.neutral.black,
    borderRadius: BorderRadius.lg,
    overflow: 'hidden',
    marginBottom: Spacing['2xl'],
    alignItems: 'center',
    justifyContent: 'center',
  },

  video: {
    maxWidth: '100%',
    maxHeight: '100%',
  },

  skipButton: {
    paddingHorizontal: Spacing.xl,
    paddingVertical: Spacing.md,
  },

  skipButtonText: {
    color: ColorPalette.neutral.gray500,
    fontSize: FontSizes.base,
  },

  startButton: {
    backgroundColor: ColorPalette.status.successGreen,
    paddingHorizontal: Spacing['5xl'],
    paddingVertical: Spacing['2xl'],
    borderRadius: BorderRadius.lg,
  },

  startButtonText: {
    color: ColorPalette.neutral.white,
    fontSize: FontSizes['2xl'],
    fontWeight: FontWeights.bold,
  },

  fixationText: {
    fontSize: 72,
    fontWeight: FontWeights.bold,
    color: ColorPalette.neutral.gray800,
  },

  questionContainer: {
    flex: 1,
  },

  instructionContainer: {
    minHeight: 80,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: Spacing.lg,
    paddingVertical: Spacing.md,
    backgroundColor: '#E3F2FD',
  },

  instructionText: {
    fontSize: FontSizes['2xl'],
    fontWeight: FontWeights.bold,
    color: '#1565C0',
    textAlign: 'center',
  },

  instructionHiddenText: {
    fontSize: FontSizes.lg,
    color: ColorPalette.neutral.gray500,
    textAlign: 'center',
  },

  gridWrapper: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: Spacing.xs,
    width: '100%',
  },

  bottomPanel: {
    flexDirection: 'row',
    justifyContent: 'flex-start',
    alignItems: 'center',
    padding: Spacing.xl,
    backgroundColor: ColorPalette.neutral.offWhite,
  },

  submitButton: {
    backgroundColor: ColorPalette.status.successGreen,
    paddingHorizontal: Spacing['5xl'],
    paddingVertical: Spacing.xl,
    borderRadius: BorderRadius.lg,
  },

  submitButtonDisabled: {
    backgroundColor: ColorPalette.neutral.gray400,
  },

  submitButtonText: {
    color: ColorPalette.neutral.white,
    fontSize: FontSizes.xl,
    fontWeight: FontWeights.bold,
  },

  secondChanceText: {
    fontSize: FontSizes['2xl'],
    color: ColorPalette.status.error,
    textAlign: 'center',
    marginBottom: Spacing['2xl'],
    lineHeight: 36,
  },

  retryButton: {
    backgroundColor: '#3b82f6',
    paddingHorizontal: Spacing['2xl'],
    paddingVertical: Spacing.xl,
    borderRadius: BorderRadius.lg,
  },

  retryButtonText: {
    color: ColorPalette.neutral.white,
    fontSize: FontSizes.lg,
    fontWeight: FontWeights.bold,
  },

  completionTitle: {
    fontSize: 48,
    fontWeight: FontWeights.bold,
    color: ColorPalette.status.successGreen,
    marginBottom: Spacing.lg,
  },

  completionText: {
    fontSize: FontSizes['2xl'],
    color: ColorPalette.neutral.gray700,
    marginVertical: Spacing.lg,
  },

  navButtons: {
    position: 'absolute',
    bottom: Spacing['2xl'],
    left: Spacing.xl,
    flexDirection: 'row',
  },

  backButton: {
    backgroundColor: ColorPalette.status.error,
    paddingHorizontal: Spacing.xl,
    paddingVertical: Spacing.md,
    borderRadius: BorderRadius.md,
  },

  backButtonText: {
    color: ColorPalette.neutral.white,
    fontSize: FontSizes.base,
    fontWeight: FontWeights.semibold,
  },

  howToPlayContainer: {
    flex: 1,
    backgroundColor: ColorPalette.background.primary,
    justifyContent: 'space-between',
    paddingBottom: Spacing['5xl'],
  },

  howToPlayContent: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: Spacing['2xl'],
  },

  arrowButton: {
    backgroundColor: ColorPalette.status.successGreen,
    paddingHorizontal: Spacing['2xl'],
    paddingVertical: Spacing.md,
    borderRadius: BorderRadius.md,
    marginLeft: Spacing.xl,
    alignSelf: 'flex-start',
  },

  arrowButtonText: {
    color: ColorPalette.neutral.white,
    fontSize: FontSizes.lg,
    fontWeight: FontWeights.bold,
  },

  openingContainer: {
    flex: 1,
    backgroundColor: ColorPalette.background.primary,
  },

  header: {
    height: 64,
    backgroundColor: '#9b59b6',
    alignItems: 'center',
    justifyContent: 'center',
    flexDirection: 'row',
    paddingHorizontal: Spacing.md,
  },

  headerSide: {
    width: 48,
  },

  headerTitle: {
    color: ColorPalette.neutral.white,
    fontSize: FontSizes.xl,
    fontWeight: '800',
  },

  openingContent: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: Spacing['2xl'],
  },

  participantName: {
    fontSize: 26,
    fontWeight: '800',
    color: ColorPalette.neutral.gray900,
    marginBottom: Spacing.md,
  },

  welcomeLarge: {
    fontSize: 28,
    fontWeight: '900',
    color: ColorPalette.neutral.gray900,
    textAlign: 'center',
    marginBottom: Spacing.lg,
  },

  openingSubtitle: {
    fontSize: FontSizes.xl,
    color: ColorPalette.neutral.gray700,
    textAlign: 'center',
  },

  openingFooter: {
    height: 80,
    borderTopWidth: 1,
    borderTopColor: ColorPalette.neutral.gray200,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: Spacing.xl,
  },

  footerLogoText: {
    fontSize: FontSizes.sm,
    color: ColorPalette.neutral.gray500,
    fontWeight: FontWeights.bold,
  },

  footerCopyright: {
    fontSize: 12,
    color: ColorPalette.neutral.gray400,
  },

  dynamicImage: {
    width: 100,
    height: 100,
    resizeMode: 'contain',
    alignSelf: 'center',
    marginBottom: Spacing.md,
  },

  dynamicAssessmentText: {
    fontSize: FontSizes.xl,
    fontWeight: FontWeights.bold,
    color: '#ef4444',
    textAlign: 'center',
    marginTop: Spacing.md,
  },

  professorText: {
    fontSize: FontSizes.base,
    color: ColorPalette.text.secondary,
    textAlign: 'center',
    marginTop: Spacing.xs,
  },

  footerLeft: {
    flexDirection: 'row',
    alignItems: 'center',
  },

  footerLogo: {
    width: 46,
    height: 46,
    resizeMode: 'contain',
    marginRight: Spacing.md,
  },

  footerBrand: {
    flexDirection: 'column',
  },

  footerBrandName: {
    fontSize: FontSizes.sm,
    fontWeight: FontWeights.bold,
    color: ColorPalette.neutral.gray900,
  },

  footerBrandSub: {
    fontSize: 12,
    color: ColorPalette.neutral.gray500,
  },

  footerRight: {
    alignItems: 'center',
    justifyContent: 'center',
  },

  demoVideoPlaceholder: {
    width: '100%',
    height: 300,
    backgroundColor: ColorPalette.neutral.black,
    justifyContent: 'center',
    alignItems: 'center',
  },
});
