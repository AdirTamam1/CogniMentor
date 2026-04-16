/**
 * Board component styles
 */
import { StyleSheet } from 'react-native';

export const boardStyles = StyleSheet.create({
  root: {
    alignItems: 'center',
    marginHorizontal: 2,
  },
  title: {
    fontWeight: '700',
    fontSize: 18,
    color: '#000',
    marginBottom: 6,
  },
  frame: {
    padding: 6,
    borderRadius: 16,
    borderWidth: 0,
    shadowColor: '#000',
    shadowOpacity: 0.2,
    shadowOffset: { width: 0, height: 2 },
    shadowRadius: 4,
    elevation: 4,
    overflow: 'hidden',
  },
  bgImage: {
    flex: 1,
    width: '100%',
    height: '100%',
  },
  bgImageStyle: {
    borderRadius: 12,
  },
  grid: {
    flex: 1,
    padding: 6,
    justifyContent: 'space-between',
  },
  gridRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  centerCell: {
    // Empty center - shows wood background
  },
  cell: {
    backgroundColor: 'transparent',
    borderRadius: 8,
    overflow: 'hidden',
    padding: 2,
  },
  slotsGrid: {
    flex: 1,
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    alignContent: 'space-between',
  },
  slot: {
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
    borderColor: '#9CA3AF',
  },
  vDivider: {
    position: 'absolute',
    top: 0,
    bottom: 0,
    right: 0,
    backgroundColor: '#9CA3AF',
    zIndex: 5,
  },
  hDivider: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: '#9CA3AF',
    zIndex: 5,
  },
  cubeInSlot: {
    borderRadius: 4,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#000',
    shadowOpacity: 0.25,
    shadowOffset: { width: 0, height: 4 },
    shadowRadius: 4,
    elevation: 3,
  },
  cubeLabel: {
    color: '#fff',
    fontWeight: '700',
  },
});
