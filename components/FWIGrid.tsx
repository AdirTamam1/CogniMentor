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
  
  // Define a more specific type for the image mapping
  type ImageKey = `${FWISize}-${'red' | 'blue' | 'yellow'}-${FWIShapeType}`;
  const images: Record<ImageKey, any> = {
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
  
  const key: ImageKey = `${size}-${colorName}-${shape}`;
  return images[key];
};

export const FWIGrid: React.FC<FWIGridProps> = ({ cells, selectedIds, onCellPress, disabled = false }) => {
  const cols = ['A', 'B', 'C', 'D', 'E', 'F'];
  const rows = [1, 2, 3];
  // Calculate responsive cell size: (container width - padding - margins) / 6 columns
  // Assuming container is 100% width - 24px padding = ~350px on most phones
  // With 6 columns and margins: (350 - 24 - 60) / 6 = ~44px per cell
  // But we want it as large as possible, so use a percentage-based approach
  const cellSize = 80; // Base size, will be scaled based on screen

  const getCellByPosition = (col: string, row: number): FWIGridCell | undefined => {
    return cells.find(c => c.id === `${col}${row}`);
  };

  return (
    <View style={[styles.gridContainer, { flex: 1 }]}>
      {/* Grid rows */}
      {rows.map(row => (
        <View key={row} style={styles.gridRow}>
          {cols.map(col => {
            const cell = getCellByPosition(col, row);
            if (!cell) return <View key={`${col}${row}`} style={styles.emptyCell} />;
            
            const isSelected = selectedIds.includes(cell.id);
            const shapeImage = getShapeImage(cell.shape, cell.color, cell.size);
            const shapeImageStyle = cell.size === 'small' ? [styles.shapeImage, styles.smallShapeImage] : styles.shapeImage;
            
            return (
              <TouchableOpacity
                key={cell.id}
                style={[styles.cell, isSelected && styles.cellSelected]}
                onPress={() => !disabled && onCellPress(cell.id)}
                activeOpacity={0.7}
                disabled={disabled}
              >
                <Image source={shapeImage} style={shapeImageStyle} resizeMode="contain" />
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
    flex: 1,
    backgroundColor: '#f8f9fa',
    borderRadius: 16,
    padding: 4,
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
    flex: 1,
    aspectRatio: 1,
    backgroundColor: '#fff',
    borderRadius: 8,
    margin: 1,
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 2,
    borderColor: '#e5e7eb',
    position: 'relative',
    maxHeight: '100%',
    maxWidth: '100%',
  },
  cellSelected: {
    borderColor: '#FFEB3B',
    borderWidth: 4,
    backgroundColor: '#FFFDE7',
  },
  emptyCell: {
    flex: 1,
    aspectRatio: 1,
    margin: 1,
  },
  shapeImage: {
      width: '75%',
    height: '75%',
  },
  smallShapeImage: {
    width: '35%',
    height: '35%',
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
