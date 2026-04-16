/**
 * FWIShape component styles
 */
import { StyleSheet } from 'react-native';

export const fwiShapeStyles = StyleSheet.create({
  shapeContainer: {
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#000',
    shadowOffset: {
      width: 0,
      height: 2,
    },
    shadowOpacity: 0.25,
    shadowRadius: 3.84,
    elevation: 5,
  },
  square: {
    borderRadius: 4,
  },
  circle: {
    // borderRadius set dynamically
  },
});
