import React from 'react';
import { View, Text, StyleSheet, TouchableOpacity } from 'react-native';
import { BoardState, SlotId } from '../types';
import { Cube } from './Cube';

interface BoardProps {
  id: number;
  state: BoardState;
  readOnly?: boolean;
  isTarget?: boolean;
  onSlotPress?: (cellId: number, slotId: SlotId) => void;
  title?: string;
}

// 1 2 3
// 8 X 4
// 7 6 5
// Layout is row-major; IDs follow clockwise starting at top-right.
// Positions: (row 0) 1=top-right, 2=top-middle, 3=top-left
//            (row 1) 8=middle-right, center=gap, 4=middle-left
//            (row 2) 7=bottom-right, 6=bottom-middle, 5=bottom-left
const gridMapping = [
  { cellId: 3 },
  { cellId: 2 },
  { cellId: 1 },
  { cellId: 4 },
  { cellId: -1 },
  { cellId: 8 },
  { cellId: 5 },
  { cellId: 6 },
  { cellId: 7 },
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
  return (
    <View style={styles.root}>
      <Text style={styles.title}>{title ?? `לוח ${id}`}</Text>
      <View style={[styles.frame, isTarget && styles.frameTarget]}>
        <View style={styles.grid}>
          {gridMapping.map(({ cellId }) => {
            if (cellId === -1) {
              return <View key="center" style={styles.centerCell} />;
            }
            const cell = state[cellId];
            return (
              <View key={cellId} style={styles.cell}>
                {slotIds.map((slotId) => {
                  const cube = cell?.slots?.[slotId];
                  const SlotWrapper = onSlotPress ? TouchableOpacity : View;
                  return (
                    <SlotWrapper
                      key={`${cellId}-${slotId}`}
                      style={styles.slot}
                      disabled={!onSlotPress}
                      onPress={onSlotPress ? () => onSlotPress(cellId, slotId) : undefined}
                    >
                      {cube && <Cube cube={cube} />}
                    </SlotWrapper>
                  );
                })}
              </View>
            );
          })}
        </View>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  root: { alignItems: 'center' },
  title: { fontWeight: '700', fontSize: 16, color: '#111827', marginBottom: 6 },
  frame: {
    width: 340,
    height: 340,
    padding: 6,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#5D4037',
    backgroundColor: '#C19A6B',
    shadowColor: '#000',
    shadowOpacity: 0.2,
    shadowOffset: { width: 0, height: 2 },
    shadowRadius: 6,
    elevation: 4,
  },
  frameTarget: { backgroundColor: '#8D6E63' },
  grid: {
    flex: 1,
    width: '100%',
    height: '100%',
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    alignContent: 'space-between',
    backgroundColor: '#C19A6B',
  },
  centerCell: { width: '32%', aspectRatio: 1 },
  cell: {
    width: '32%',
    aspectRatio: 1,
    backgroundColor: 'transparent',
    borderRadius: 8,
    overflow: 'hidden',
    flexDirection: 'row',
    flexWrap: 'wrap',
  },
  slot: {
    width: '50%',
    height: '50%',
    backgroundColor: '#FCFCFC',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 0.65,
    borderColor: '#c5c9ce',
  },
});

export default Board;
