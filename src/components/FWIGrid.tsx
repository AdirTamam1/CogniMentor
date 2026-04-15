import React from 'react';
import { Image, Platform, StyleSheet, Text, TouchableOpacity, View, useWindowDimensions } from 'react-native';
import { CubeColor, FWIGridCell, FWIShapeType, FWISize } from '../../packages/types';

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
  const { width: windowWidth, height: windowHeight } = useWindowDimensions();
  const cols = ['A', 'B', 'C', 'D', 'E', 'F'];
  const rows = [1, 2, 3];
  const gridPadding = 8;
  const cellGap = 4;
  const maxGridWidth = Platform.OS === 'web' ? 980 : 760;
  const maxGridHeight = Platform.OS === 'web' ? Math.max(220, windowHeight - 260) : Math.max(220, windowHeight - 300);

  const widthBound = Math.min(Math.max(300, windowWidth - 40), maxGridWidth);
  const heightBound = maxGridHeight;

  // Keep the board ratio at 6:3 (2:1) so cells remain square.
  let gridWidth = widthBound;
  let gridHeight = gridWidth / 2;
  if (gridHeight > heightBound) {
    gridHeight = heightBound;
    gridWidth = gridHeight * 2;
  }

  const usableWidth = gridWidth - gridPadding * 2 - cellGap * (cols.length - 1);
  const cellSize = Math.floor(usableWidth / cols.length);

  const getCellByPosition = (col: string, row: number): FWIGridCell | undefined => {
    return cells.find(c => c.id === `${col}${row}`);
  };

  return (
    <View style={[styles.gridContainer, { width: gridWidth, height: gridHeight, padding: gridPadding }]}> 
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
                style={[
                  styles.cell,
                  { width: cellSize, height: cellSize, margin: cellGap / 2 },
                  isSelected && styles.cellSelected,
                ]}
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
