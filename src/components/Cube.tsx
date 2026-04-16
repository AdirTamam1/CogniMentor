import React from 'react';
import { View, Text } from 'react-native';
import { Cube as CubeType, CubeColor } from '../../packages/types';
import { cubeStyles } from '../styles/components/cube';

interface CubeProps {
  cube: CubeType;
  style?: any;
}

const colorMap: Record<CubeColor, string> = {
  [CubeColor.Red]: '#D32F2F',
  [CubeColor.Blue]: '#1976D2',
  [CubeColor.Yellow]: '#FBC02D',
  [CubeColor.Green]: '#388E3C',
};

const sizeMap: Record<number, any> = {
  1: { width: '60%', height: '60%', fontSize: 10 },
  2: { width: '75%', height: '75%', fontSize: 12 },
  3: { width: '90%', height: '90%', fontSize: 13 },
  4: { width: '100%', height: '100%', fontSize: 14 },
};

export const Cube: React.FC<CubeProps> = ({ cube, style }) => {
  const sizeStyle = sizeMap[cube.size] || sizeMap[4];
  return (
    <View style={[styles.base, { backgroundColor: colorMap[cube.color] }, sizeStyle, style]}>
      <Text style={[styles.label, { fontSize: sizeStyle.fontSize }]}>{cube.size}</Text>
    </View>
  );
};

const styles = cubeStyles;
