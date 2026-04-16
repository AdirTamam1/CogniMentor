/**
 * FWIGrid component styles
 */
import { StyleSheet } from 'react-native';

export const fwiGridStyles = StyleSheet.create({
  gridContainer: {
    backgroundColor: '#f8f9fa',
    borderRadius: 16,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
    justifyContent: 'center',
    alignItems: 'center',
  },
  gridRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    flex: 1,
  },
  cell: {
    backgroundColor: '#fff',
    borderRadius: 8,
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 2,
    borderColor: '#e5e7eb',
    position: 'relative',
  },
  cellSelected: {
    borderColor: '#FFEB3B',
    borderWidth: 4,
    backgroundColor: '#FFFDE7',
  },
  emptyCell: {
    width: 1,
    height: 1,
  },
  shapeImage: {
    width: '84%',
    height: '84%',
  },
  smallShapeImage: {
    width: '58%',
    height: '58%',
  },
  cellLabel: {
    position: 'absolute',
    bottom: 2,
    right: 4,
    fontSize: 10,
    color: '#9ca3af',
    fontWeight: '600',
  },
});
