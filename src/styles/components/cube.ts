/**
 * Cube component styles
 */
import { StyleSheet } from 'react-native';

export const cubeStyles = StyleSheet.create({
  base: {
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 4,
    shadowColor: '#000',
    shadowOpacity: 0.2,
    shadowOffset: { width: 0, height: 1 },
    shadowRadius: 2,
    elevation: 2,
  },
  label: {
    color: '#fff',
    fontWeight: '700',
  },
});
