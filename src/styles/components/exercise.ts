/**
 * Exercise component styles - migrated from Exercise.tsx
 */
import { StyleSheet, Dimensions } from 'react-native';
import { ColorPalette } from '../colors/palette';
import { Spacing, BorderRadius } from '../spacing/dimensions';
import { FontSizes, FontWeights } from '../typography/types';

const { width: screenWidth } = Dimensions.get('window');

export const exerciseStyles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: ColorPalette.background.primary,
  },
  exerciseInfo: {
    paddingVertical: Spacing.xs,
    paddingHorizontal: Spacing.lg,
    backgroundColor: ColorPalette.neutral.gray50,
    alignItems: 'flex-end',
  },
  exerciseInfoText: {
    fontSize: FontSizes.sm,
    color: ColorPalette.neutral.gray500,
    fontWeight: FontWeights.medium,
  },
  middleSection: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  boardsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
  },
  arrow: {
    width: 0,
    height: 0,
    borderTopWidth: 16,
    borderBottomWidth: 16,
    borderRightWidth: 12,
    borderColor: 'transparent',
    borderRightColor: ColorPalette.status.error,
    marginHorizontal: Spacing.xs,
    alignSelf: 'center',
  },
  bottomSection: {
    paddingHorizontal: Spacing.lg,
    paddingBottom: Spacing.lg,
  },
  bankHeader: {
    alignItems: 'flex-end',
    marginBottom: Spacing.md,
  },
  bankTitle: {
    fontSize: FontSizes['2xl'],
    fontWeight: FontWeights.bold,
    color: ColorPalette.neutral.black,
  },
  bankContainer: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    justifyContent: 'space-between',
    paddingVertical: Spacing.md,
  },
  leftActionsColumn: {
    alignItems: 'flex-start',
    justifyContent: 'center',
    gap: Spacing.md,
  },
  bankRow: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    justifyContent: 'flex-end',
    gap: screenWidth * 0.02,
  },
  colorGroup: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: screenWidth * 0.008,
  },
  bankItem: {
    alignItems: 'center',
    justifyContent: 'flex-end',
  },
  cube: {
    width: '100%',
    height: '100%',
    borderRadius: BorderRadius.sm,
    shadowColor: ColorPalette.neutral.black,
    shadowOpacity: 0.15,
    shadowOffset: { width: 0, height: 2 },
    shadowRadius: 3,
    elevation: 3,
    alignItems: 'center',
    justifyContent: 'center',
  },
  cubeLabel: {
    color: ColorPalette.neutral.white,
    fontWeight: FontWeights.bold,
  },
  completeButton: {
    backgroundColor: ColorPalette.status.success,
    paddingHorizontal: Spacing['2xl'],
    paddingVertical: Spacing.lg,
    borderRadius: BorderRadius.md,
    shadowColor: ColorPalette.neutral.black,
    shadowOpacity: 0.2,
    shadowOffset: { width: 0, height: 2 },
    shadowRadius: 4,
    elevation: 4,
  },
  hintButton: {
    backgroundColor: ColorPalette.accent.purple1,
  },
  completeButtonText: {
    color: ColorPalette.neutral.white,
    fontWeight: FontWeights.bold,
    fontSize: FontSizes.lg,
  },
  feedbackModal: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: 'rgba(0, 0, 0, 0.6)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  feedbackModalContent: {
    backgroundColor: ColorPalette.neutral.white,
    padding: Spacing['2xl'],
    borderRadius: BorderRadius.xl,
    alignItems: 'center',
    maxWidth: 400,
    shadowColor: ColorPalette.neutral.black,
    shadowOpacity: 0.3,
    shadowOffset: { width: 0, height: 4 },
    shadowRadius: 16,
    elevation: 8,
  },
  feedbackModalTitle: {
    fontSize: FontSizes['3xl'],
    fontWeight: FontWeights.bold,
    color: ColorPalette.neutral.gray800,
    marginBottom: Spacing.md,
    textAlign: 'center',
  },
  feedbackModalTitleError: {
    color: ColorPalette.status.error,
  },
  feedbackModalText: {
    fontSize: FontSizes.lg,
    color: ColorPalette.neutral.gray500,
    marginBottom: Spacing['2xl'],
    textAlign: 'center',
  },
  // Hint Modal Styles
  hintModalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.7)',
    justifyContent: 'flex-end',
  },
  hintModalContent: {
    backgroundColor: ColorPalette.neutral.white,
    borderTopLeftRadius: BorderRadius.xl,
    borderTopRightRadius: BorderRadius.xl,
    padding: Spacing.xl,
    paddingBottom: Spacing['2xl'],
    maxHeight: '80%',
    width: '100%',
  },
  hintModalTitle: {
    fontSize: FontSizes.xl,
    fontWeight: FontWeights.bold,
    color: ColorPalette.neutral.gray800,
    marginBottom: Spacing.lg,
    textAlign: 'center',
  },
  hintModalTextContainer: {
    maxHeight: 300,
    marginBottom: Spacing.lg,
  },
  hintModalText: {
    fontSize: FontSizes.base,
    color: ColorPalette.neutral.gray700,
    lineHeight: 24,
    textAlign: 'right',
  },
  hintModalCloseButton: {
    backgroundColor: ColorPalette.accent.purple1,
    paddingVertical: Spacing.md,
    paddingHorizontal: Spacing.xl,
    borderRadius: BorderRadius.md,
    alignItems: 'center',
  },
  disabledBG_Color: {
    backgroundColor: ColorPalette.neutral.gray200,
  },
  hintModalCloseButtonText: {
    color: ColorPalette.neutral.white,
    fontSize: FontSizes.base,
    fontWeight: FontWeights.semibold,
  },
});
