import React from 'react';
import { Dimensions, ImageBackground, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { responsiveWidth } from 'react-native-responsive-dimensions';
import { BoardState, CubeColor, SlotId } from '../types';

// Helper for vw units
const vw = (percentage: number) => responsiveWidth(percentage);

const lightWood = require('../assets/images/light-wood.png');
const darkWood = require('../assets/images/dark-wood.png');

const screenHeight = Dimensions.get('window').height;
// Board size: min(22vw, calc(100vh - 18rem))
const boardSize = Math.min(vw(22), screenHeight - 288);
const cellSize = (boardSize - 16) / 3; // board padding + gaps
const slotSize = (cellSize - 4) / 2; // cell padding + gap

const colorMap: Record<CubeColor, string> = {
  [CubeColor.Red]: '#D32F2F',
  [CubeColor.Blue]: '#1976D2',
  [CubeColor.Yellow]: '#FBC02D',
  [CubeColor.Green]: '#388E3C',
};

interface BoardProps {
  id: number;
  state: BoardState;
  readOnly?: boolean;
  isTarget?: boolean;
  onSlotPress?: (cellId: number, slotId: SlotId) => void;
  title?: string;
}

// Grid layout (3x3 with center empty):
// Row 0: cells 1, 2, 3 (left to right)
// Row 1: cells 8, X, 4
// Row 2: cells 7, 6, 5
const gridLayout = [
  [1, 2, 3],
  [8, -1, 4],
  [7, 6, 5],
];

const slotIds: SlotId[] = [0, 1, 2, 3];

export const Board: React.FC<BoardProps> = ({
  id,
  state,
  readOnly = true,
  isTarget = false,
  onSlotPress,
  title,
}) => {
  const bgImage = isTarget ? darkWood : lightWood;

  const renderSlot = (cellId: number, slotId: SlotId) => {
    const cube = state[cellId]?.slots?.[slotId];
    const SlotWrapper = onSlotPress && !readOnly ? TouchableOpacity : View;
    
    // Size mapping for cubes: 4=100%, 3=85%, 2=70%, 1=55%
    const sizePercent = cube ? { 4: 1, 3: 0.85, 2: 0.7, 1: 0.55 }[cube.size] || 1 : 0;
    const cubeDisplaySize = slotSize * sizePercent * 0.85;
    
    return (
      <SlotWrapper
        key={`${cellId}-${slotId}`}
        style={[styles.slot, { width: slotSize, height: slotSize }]}
        onPress={onSlotPress && !readOnly ? () => onSlotPress(cellId, slotId) : undefined}
        activeOpacity={0.7}
      >
        {cube && (
          <View
            style={[
              styles.cubeInSlot,
              {
                width: cubeDisplaySize,
                height: cubeDisplaySize,
                backgroundColor: colorMap[cube.color],
              },
            ]}
          >
            <Text style={[styles.cubeLabel, { fontSize: Math.max(cubeDisplaySize * 0.4, 8) }]}>{cube.size}</Text>
          </View>
        )}
      </SlotWrapper>
    );
  };

  const renderCell = (cellId: number) => {
    if (cellId === -1) {
      // Center cell - show wood background
      return <View key="center" style={[styles.centerCell, { width: cellSize, height: cellSize }]} />;
    }

    return (
      <View key={cellId} style={[styles.cell, { width: cellSize, height: cellSize }]}>
        <View style={styles.slotsGrid}>
          {slotIds.map((slotId) => renderSlot(cellId, slotId))}
        </View>
      </View>
    );
  };

  return (
    <View style={styles.root}>
      <Text style={styles.title}>{title ?? `לוח ${id}`}</Text>
      <View style={[styles.frame, { width: boardSize, height: boardSize }]}>
        <ImageBackground source={bgImage} style={styles.bgImage} imageStyle={styles.bgImageStyle}>
          <View style={styles.grid}>
            {gridLayout.map((row, rowIndex) => (
              <View key={rowIndex} style={styles.gridRow}>
                {row.map((cellId) => renderCell(cellId))}
              </View>
            ))}
          </View>
        </ImageBackground>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  root: { 
    alignItems: 'center', 
    marginHorizontal: 2,
  },
  title: { 
    fontWeight: '700', 
    fontSize: 14, 
    color: '#374151', 
    marginBottom: 4,
  },
  frame: {
    padding: 4,
    borderRadius: 10,
    borderWidth: 2,
    borderColor: '#8B7355',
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
    borderRadius: 6,
  },
  grid: {
    flex: 1,
    padding: 4,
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
    borderRadius: 4,
    overflow: 'hidden',
  },
  slotsGrid: {
    flex: 1,
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    alignContent: 'space-between',
  },
  slot: {
    backgroundColor: '#FFF8E7',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 0.5,
    borderColor: '#C4A484',
  },
  cubeInSlot: {
    borderRadius: 3,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#000',
    shadowOpacity: 0.2,
    shadowOffset: { width: 0, height: 1 },
    shadowRadius: 2,
    elevation: 2,
  },
  cubeLabel: {
    color: '#fff',
    fontWeight: '700',
  },
});

export default Board;
