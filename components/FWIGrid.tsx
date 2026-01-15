import React from 'react';
import { Image, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { CubeColor, FWIGridCell, FWIShapeType, FWISize } from '../types';

interface FWIGridProps {
  cells: FWIGridCell[];
  selectedIds: string[];
  onCellPress: (cellId: string) => void;
  disabled?: boolean;
}

// Map shape properties to PNG file
const getShapeImage = (shape: FWIShapeType, color: CubeColor, size: FWISize) => {
  const colorName = color === CubeColor.Red ? 'red' : color === CubeColor.Blue ? 'blue' : 'yellow';
  
  // Static require mapping for all shape combinations
  const images: Record<string, any> = {
    'big-red-triangle': require('../assets/images/FWI-big-red-triangle.png'),
    'big-red-square': require('../assets/images/FWI-big-red-square.png'),
    'big-red-circle': require('../assets/images/FWI-big-red-circle.png'),
    'big-blue-triangle': require('../assets/images/FWI-big-blue-triangle.png'),
    'big-blue-square': require('../assets/images/FWI-big-blue-square.png'),
    'big-blue-circle': require('../assets/images/FWI-big-blue-circle.png'),
    'big-yellow-triangle': require('../assets/images/FWI-big-yellow-triangle.png'),
    'big-yellow-square': require('../assets/images/FWI-big-yellow-square.png'),
    'big-yellow-circle': require('../assets/images/FWI-big-yellow-circle.png'),
    'small-red-triangle': require('../assets/images/FWI-small-red-triangle.png'),
    'small-red-square': require('../assets/images/FWI-small-red-square.png'),
    'small-red-circle': require('../assets/images/FWI-small-red-circle.png'),
    'small-blue-triangle': require('../assets/images/FWI-small-blue-triangle.png'),
    'small-blue-square': require('../assets/images/FWI-small-blue-square.png'),
    'small-blue-circle': require('../assets/images/FWI-small-blue-circle.png'),
    'small-yellow-triangle': require('../assets/images/FWI-small-yellow-triangle.png'),
    'small-yellow-square': require('../assets/images/FWI-small-yellow-square.png'),
    'small-yellow-circle': require('../assets/images/FWI-small-yellow-circle.png'),
  };
  
  const key = `${size}-${colorName}-${shape}`;
  return images[key];
};

export const FWIGrid: React.FC<FWIGridProps> = ({ cells, selectedIds, onCellPress, disabled = false }) => {
  const cols = ['A', 'B', 'C', 'D', 'E', 'F'];
  const rows = [1, 2, 3];

  const getCellByPosition = (col: string, row: number): FWIGridCell | undefined => {
    return cells.find(c => c.id === `${col}${row}`);
  };

  return (
    <View style={styles.gridContainer}>
      {/* Grid rows */}
      {rows.map(row => (
        <View key={row} style={styles.gridRow}>
          {cols.map(col => {
            const cell = getCellByPosition(col, row);
            if (!cell) return <View key={`${col}${row}`} style={styles.emptyCell} />;
            
            const isSelected = selectedIds.includes(cell.id);
            const shapeImage = getShapeImage(cell.shape, cell.color, cell.size);
            
            return (
              <TouchableOpacity
                key={cell.id}
                style={[styles.cell, isSelected && styles.cellSelected]}
                onPress={() => !disabled && onCellPress(cell.id)}
                activeOpacity={0.7}
                disabled={disabled}
              >
                <Image source={shapeImage} style={styles.shapeImage} resizeMode="contain" />
                <Text style={styles.cellLabel}>{cell.id}</Text>
              </TouchableOpacity>
            );
          })}
        </View>
      ))}
    </View>
  );
};

const styles = StyleSheet.create({
  gridContainer: {
    backgroundColor: '#f8f9fa',
    borderRadius: 16,
    padding: 12,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
  },
  gridRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
  },
  cell: {
    width: 90,
    height: 90,
    backgroundColor: '#fff',
    borderRadius: 8,
    margin: 4,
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
    width: 90,
    height: 90,
    margin: 4,
  },
  shapeImage: {
    width: 65,
    height: 65,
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
