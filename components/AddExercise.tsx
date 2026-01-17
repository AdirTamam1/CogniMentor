import React, { useMemo, useRef, useState } from 'react';
import { StyleSheet, Text, TextInput, TouchableOpacity, View } from 'react-native';
import { BoardState, CubeColor, Exercise, SlotId } from '../types';
import { Board } from './Board';

// helper types
interface PiecePlacement {
  slotKey: string | null;
  color: CubeColor;
  size: 1 | 2 | 3 | 4;
}

const colorMap: Record<CubeColor, string> = {
  [CubeColor.Red]: '#D32F2F',
  [CubeColor.Blue]: '#1976D2',
  [CubeColor.Yellow]: '#FBC02D',
  [CubeColor.Green]: '#388E3C',
};

const bankOrder: CubeColor[] = [CubeColor.Red, CubeColor.Blue, CubeColor.Yellow, CubeColor.Green];
const bankSizes: (1 | 2 | 3 | 4)[] = [1, 2, 3, 4];
const slotSize = 44;

const buildBoardStateFromPlacements = (placements: Record<string, PiecePlacement>): BoardState => {
  const state: BoardState = {};
  Object.entries(placements).forEach(([pieceId, placement]) => {
    if (!placement.slotKey) return;
    const [cellIdStr, slotIdStr] = placement.slotKey.split('-');
    const cellId = Number(cellIdStr);
    const slotId = Number(slotIdStr) as SlotId;
    state[cellId] = state[cellId] || { slots: {} };
    state[cellId].slots[slotId] = { id: pieceId, color: placement.color, size: placement.size };
  });
  return state;
};

interface AddExerciseProps {
  onSave: (exercise: Exercise) => void;
  onCancel: () => void;
}

export const AddExercise: React.FC<AddExerciseProps> = ({ onSave }) => {
  const [exerciseId] = useState('new');
  const [sessionNumber, setSessionNumber] = useState('1');
  const [selectedTemplate, setSelectedTemplate] = useState<{ color: CubeColor; size: 1 | 2 | 3 | 4 } | null>(null);
  const [placements, setPlacements] = useState<Record<number, Record<string, PiecePlacement>>>({});
  const idCounter = useRef(0);

  // memoized states for rendering
  const board1 = useMemo(() => buildBoardStateFromPlacements(placements[1] || {}), [placements]);
  const board2 = useMemo(() => buildBoardStateFromPlacements(placements[2] || {}), [placements]);
  const board3 = useMemo(() => buildBoardStateFromPlacements(placements[3] || {}), [placements]);
  const board4 = useMemo(() => buildBoardStateFromPlacements(placements[4] || {}), [placements]);

  const handleBankPress = (color: CubeColor, size: 1 | 2 | 3 | 4) => {
    setSelectedTemplate({ color, size });
  };

  const findPieceBySlot = (boardId: number, slotKey: string) =>
    Object.entries(placements[boardId] || {}).find(([, placement]) => placement.slotKey === slotKey);

  const handleSlotPress = (boardId: 1 | 2 | 3 | 4, slotKey: string) => {
    const hit = findPieceBySlot(boardId, slotKey);
    if (hit) {
      const [pieceId] = hit;
      setPlacements((prev) => {
        const board = { ...(prev[boardId] || {}) } as Record<string, PiecePlacement>;
        delete board[pieceId];
        return { ...prev, [boardId]: board };
      });
      return;
    }

    if (selectedTemplate) {
      const { color, size } = selectedTemplate;
      setPlacements((prev) => {
        const board = { ...(prev[boardId] || {}) } as Record<string, PiecePlacement>;
        const newId = `inst-${boardId}-${color}-${size}-${idCounter.current++}`;
        board[newId] = { slotKey, color, size };
        return { ...prev, [boardId]: board };
      });
    }
  };

  const handleSave = () => {
    const session = Number(sessionNumber) || 1;
    const newExercise: Exercise = {
      id: exerciseId.trim(),
      sequence: exerciseId.trim(),
      boards: [board1, board2, board3],
      targetBoard: board4,
      rules: [],
      session,
    };
    onSave(newExercise);
  };

  return (
    <View style={styles.root}>
      <View style={styles.sequenceRowContainer}>
        <Board
          id={4}
          state={board4}
          title="לוח 4"
          isTarget
          onSlotPress={(cellId, slotId) => handleSlotPress(4, `${cellId}-${slotId}`)}
        />
        <View style={styles.arrowLeft} />
        <Board id={3} state={board3} title="לוח 3" onSlotPress={(cellId, slotId) => handleSlotPress(3, `${cellId}-${slotId}`)} />
        <View style={styles.arrowLeft} />
        <Board id={2} state={board2} title="לוח 2" onSlotPress={(cellId, slotId) => handleSlotPress(2, `${cellId}-${slotId}`)} />
        <View style={styles.arrowLeft} />
        <Board id={1} state={board1} title="לוח 1" onSlotPress={(cellId, slotId) => handleSlotPress(1, `${cellId}-${slotId}`)} />
      </View>

      <View style={styles.gameArea}>
        <View style={styles.bankHeaderRow}>
          <Text style={styles.bankTitle}>בנק צורות</Text>
        </View>

        <View style={styles.bankRow}>
          <View style={styles.inlineControls}>
            <TouchableOpacity style={[styles.completeButton, styles.completeButtonRaised]} onPress={handleSave} activeOpacity={0.85}>
              <Text style={styles.completeButtonText}>הוסף</Text>
            </TouchableOpacity>
            <TextInput
              value={sessionNumber}
              onChangeText={setSessionNumber}
              keyboardType="number-pad"
              style={styles.sessionInput}
              placeholder="מפגש"
              placeholderTextColor="#9ca3af"
            />
          </View>
          {bankOrder.map((color) =>
            [...bankSizes].reverse().map((size) => {
              const sizePx = slotSize - (4 - size) * 6;
              const isSelected = selectedTemplate?.color === color && selectedTemplate?.size === size;
              return (
                <TouchableOpacity
                  key={`${color}-${size}`}
                  onPress={() => handleBankPress(color, size)}
                  style={styles.bankItemWrapper}
                  activeOpacity={0.8}
                >
                  <View
                    style={[
                      styles.draggable,
                      {
                        width: sizePx,
                        height: sizePx,
                        backgroundColor: colorMap[color],
                        borderWidth: isSelected ? 3 : 0,
                        borderColor: isSelected ? '#111827' : 'transparent',
                      },
                    ]}
                  >
                    <Text style={styles.draggableLabel}>{size}</Text>
                  </View>
                </TouchableOpacity>
              );
            })
          )}
        </View>

        <View style={[styles.feedbackRow, styles.feedbackInfo]}>
          <Text style={styles.feedbackText}>בחר קוביה מהבנק ואז לחץ על תא בלוח כדי להציב. לחיצה על קוביה בתא מסירה אותה.</Text>
        </View>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: '#fff', padding: 12 },
  sequenceRowContainer: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', flexWrap: 'wrap', marginBottom: 8 },
  arrowLeft: {
    width: 22,
    height: 22,
    borderTopWidth: 11,
    borderBottomWidth: 11,
    borderRightWidth: 18,
    borderColor: 'transparent',
    borderRightColor: '#B51818',
    marginHorizontal: 4,
  },
  gameArea: {
    position: 'relative',
    borderWidth: 1,
    borderColor: '#e5e7eb',
    borderRadius: 12,
    padding: 12,
    minHeight: 420,
    overflow: 'visible',
  },
  bankHeaderRow: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    justifyContent: 'flex-end',
    paddingLeft: 12,
    paddingRight: 32,
    marginBottom: 2,
  },
  bankTitle: { fontWeight: '700', color: '#111827', fontSize: 15 },
  bankRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'flex-end',
    paddingVertical: 8,
    paddingLeft: 12,
    paddingRight: 32,
    alignItems: 'flex-end',
    position: 'relative',
  },
  bankItemWrapper: {
    height: slotSize,
    alignItems: 'center',
    justifyContent: 'flex-end',
    marginHorizontal: 6,
    marginVertical: 6,
  },
  inlineControls: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: 8,
    marginRight: 12,
    marginBottom: 4,
  },
  sessionInput: {
    width: 72,
    height: 40,
    borderWidth: 1,
    borderColor: '#d1d5db',
    borderRadius: 10,
    paddingHorizontal: 10,
    textAlign: 'center',
    fontWeight: '700',
  },
  completeButton: {
    backgroundColor: '#2E7D32',
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 12,
  },
  completeButtonRaised: {
    transform: [{ translateY: -2 }],
  },
  completeButtonText: { color: '#fff', fontWeight: '700', fontSize: 16 },
  draggable: {
    position: 'relative',
    borderRadius: 8,
    shadowColor: '#000',
    shadowOpacity: 0.1,
    shadowOffset: { width: 0, height: 2 },
    shadowRadius: 4,
    elevation: 3,
    alignItems: 'center',
    justifyContent: 'center',
  },
  draggableLabel: { color: '#fff', fontWeight: '700' },
  feedbackRow: {
    marginTop: 10,
    padding: 10,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: 'transparent',
    alignSelf: 'stretch',
    minHeight: 38,
    justifyContent: 'center',
  },
  feedbackInfo: { backgroundColor: '#f8fafc', borderColor: '#e5e7eb' },
  feedbackText: { color: '#111827', fontWeight: '600' },
});
