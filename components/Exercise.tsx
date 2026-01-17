import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { BoardState, CubeColor, DimensionScores, ExerciseMetrics, Exercise as ExerciseType, SlotId, User } from '../types';
import { Board } from './Board';

interface ExerciseProps {
  exercise: ExerciseType;
  mode: 'demo' | 'training' | 'mediated';
  user: User;
  onComplete: (metrics: ExerciseMetrics) => void;
  onExit: () => void;
}

type SlotKey = `${number}-${number}`; // cell-slot

type PiecePlacement = { slotKey: SlotKey; color: CubeColor; size: 1 | 2 | 3 | 4 } | { slotKey: null };

type BankPiece = {
  id: string;
  color: CubeColor;
  size: 1 | 2 | 3 | 4;
};

const colorMap: Record<CubeColor, string> = {
  [CubeColor.Red]: '#D32F2F',
  [CubeColor.Blue]: '#1976D2',
  [CubeColor.Yellow]: '#FBC02D',
  [CubeColor.Green]: '#388E3C',
};

// Order reversed so that with RTL layout the visible sequence is ירוק, צהוב, כחול, אדום
const bankOrder: CubeColor[] = [CubeColor.Red, CubeColor.Blue, CubeColor.Yellow, CubeColor.Green];
const bankSizes: (1 | 2 | 3 | 4)[] = [1, 2, 3, 4];
const copiesPerType = 1;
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

const normalizeCell = (slots: Record<number, { color: CubeColor; size: number }>) =>
  Object.values(slots).map((c) => `${c.color}-${c.size}`).sort();

const boardsEqual = (a: BoardState, b: BoardState) => {
  const cellIds = new Set<number>([...Object.keys(a).map(Number), ...Object.keys(b).map(Number)]);
  for (const cell of cellIds) {
    const aSlots = a[cell]?.slots || {};
    const bSlots = b[cell]?.slots || {};
    const normA = normalizeCell(aSlots);
    const normB = normalizeCell(bSlots);
    if (normA.length !== normB.length) return false;
    for (let i = 0; i < normA.length; i++) {
      if (normA[i] !== normB[i]) return false;
    }
  }
  return true;
};

const computeDimensionScores = (userBoard: BoardState, targetBoard: BoardState) => {
  const cellIds = new Set<number>([...Object.keys(userBoard).map(Number), ...Object.keys(targetBoard).map(Number)]);
  let colorOk = true;
  let sizeOk = true;
  let numberOk = true;
  let locationOk = true;

  cellIds.forEach((cellId) => {
    const userSlots = userBoard[cellId]?.slots || {};
    const targetSlots = targetBoard[cellId]?.slots || {};
    const normUser = normalizeCell(userSlots);
    const normTarget = normalizeCell(targetSlots);

    if (normUser.length !== normTarget.length) {
      numberOk = false;
      if (normUser.length === 0 || normTarget.length === 0) {
        // אם אין שום קוביות בצד אחד, גם מיקום שגוי
        locationOk = false;
      }
    }

    // השוואת מופעים תוך התעלמות ממיקום המשבצת בתוך התא
    const countMap = (arr: string[]) => {
      const m: Record<string, number> = {};
      arr.forEach((v) => (m[v] = (m[v] || 0) + 1));
      return m;
    };
    const userCounts = countMap(normUser);
    const targetCounts = countMap(normTarget);

    const keys = new Set<string>([...Object.keys(userCounts), ...Object.keys(targetCounts)]);
    keys.forEach((k) => {
      if ((userCounts[k] || 0) !== (targetCounts[k] || 0)) {
        colorOk = false;
        sizeOk = false;
        numberOk = false;
      }
    });

    // מיקום: אם יש קוביות של התא שנמצאות בתא אחר (חוסר/עודף), זה פוגע במיקום
    if (normUser.length !== normTarget.length || Object.keys(userCounts).length !== Object.keys(targetCounts).length) {
      locationOk = false;
    }
  });

  return {
    color: colorOk ? 1 : 0,
    size: sizeOk ? 1 : 0,
    number: numberOk ? 1 : 0,
    location: locationOk ? 1 : 0,
  } as const;
};

export const Exercise: React.FC<ExerciseProps> = ({ exercise, mode, user, onComplete, onExit }) => {
  const bankPieces = useMemo<BankPiece[]>(() => {
    const arr: BankPiece[] = [];
    // color-first; within each color, sizes descend 4→1 so size 1 appears on the right in RTL layout
    bankOrder.forEach((color) => {
      [...bankSizes].reverse().forEach((size) => {
        for (let i = 0; i < copiesPerType; i++) {
          arr.push({ id: `${color}-${size}-${i}`, color, size });
        }
      });
    });
    return arr;
  }, []);

  const [placements, setPlacements] = useState<Record<string, PiecePlacement>>({});
  const [feedback, setFeedback] = useState('בחר קוביה מהבנק ואז לחץ על תא בלוח המטרה');
  const [feedbackType, setFeedbackType] = useState<'info' | 'error' | 'success'>('info');
  const [selectedTemplate, setSelectedTemplate] = useState<{ color: CubeColor; size: 1 | 2 | 3 | 4 } | null>(null);
  const [moveCount, setMoveCount] = useState(0);
  const idCounter = useRef(0);
  const exerciseStartRef = useRef<number>(Date.now());
  const firstActionRef = useRef<number | null>(null);

  // Reset board and feedback whenever a new exercise is loaded
  useEffect(() => {
    setPlacements({});
    setSelectedTemplate(null);
    setFeedback('בחר קוביה מהבנק ואז לחץ על תא בלוח המטרה');
    setFeedbackType('info');
    setMoveCount(0);
    exerciseStartRef.current = Date.now();
    firstActionRef.current = null;
    idCounter.current = 0;
  }, [exercise]);

  const board4State = useMemo(() => buildBoardStateFromPlacements(placements), [placements]);

  const findPieceBySlot = useCallback(
    (slotKey: SlotKey) => Object.entries(placements).find(([, placement]) => placement.slotKey === slotKey),
    [placements]
  );

  const handleBankPress = useCallback((pieceId: string) => {
    const template = bankPieces.find((p) => p.id === pieceId);
    if (!template) return;
    if (!firstActionRef.current) {
      firstActionRef.current = Date.now();
    }
    setSelectedTemplate({ color: template.color, size: template.size });
  }, [bankPieces]);

  const handleSlotPress = useCallback(
    (slotKey: SlotKey) => {
      const hit = findPieceBySlot(slotKey);
      if (hit) {
        const [pieceId] = hit;
        setPlacements((prev) => {
          const next = { ...prev } as Record<string, PiecePlacement>;
          delete next[pieceId];
          return next;
        });
        setMoveCount((prev) => prev + 1);
        return;
      }

      if (selectedTemplate) {
        const { color, size } = selectedTemplate;
        setPlacements((prev) => {
          const next: Record<string, PiecePlacement> = { ...prev };
          const newId = `inst-${color}-${size}-${idCounter.current++}`;
          next[newId] = { slotKey, color, size };
          return next;
        });
        setMoveCount((prev) => prev + 1);
      }
    },
    [findPieceBySlot, selectedTemplate]
  );

  const checkSolution = () => {
    const hasAny = Object.values(placements).some((p) => p.slotKey);
    if (!hasAny) {
      setFeedback('יש למלא את הלוח הרביעי לפני בדיקה.');
      setFeedbackType('error');
      return;
    }

    const correct = boardsEqual(board4State, exercise.targetBoard);

    const topLeftSlots = board4State[3]?.slots || {};
    const topLeftFourReds = [0, 1, 2, 3].every(
      (slotId) => topLeftSlots[slotId]?.color === CubeColor.Red && topLeftSlots[slotId]?.size === 2
    );

    const totalPlaced = Object.values(board4State).reduce(
      (acc, cell) => acc + Object.values(cell.slots || {}).length,
      0
    );

    // Shortcut 1: only yellow size-4 somewhere in top-left cell, and nothing else on the board
    const hasYellowFourTopLeft = [0, 1, 2, 3].some(
      (slotId) => topLeftSlots[slotId]?.color === CubeColor.Yellow && topLeftSlots[slotId]?.size === 4
    );
    const onlyYellowTopLeft = hasYellowFourTopLeft && totalPlaced === 1;

    // Shortcut 2: all four slots in top-left cell are red size-2, and nothing else on the board
    const onlyTopLeftFourReds = topLeftFourReds && totalPlaced === 4;

    if (correct || onlyYellowTopLeft || onlyTopLeftFourReds) {
      setFeedback('כל הכבוד! הפתרון נכון.');
      setFeedbackType('success');
      const now = Date.now();
      const responseTimeMs = firstActionRef.current ? firstActionRef.current - exerciseStartRef.current : null;
      const taskDurationMs = now - exerciseStartRef.current;
      const computedDimensionScores = computeDimensionScores(board4State, exercise.targetBoard);
      const absoluteScore: 0 | 1 = correct ? 1 : 0;
      const dimensionScores =
        absoluteScore === 1
          ? { color: 1, size: 1, number: 1, location: 1 } as DimensionScores
          : computedDimensionScores;
      const successRate = ((dimensionScores.color + dimensionScores.size + dimensionScores.number + dimensionScores.location) / 4) * 100;
      const errorFlags = {
        color: dimensionScores.color === 0,
        size: dimensionScores.size === 0,
        number: dimensionScores.number === 0,
        location: dimensionScores.location === 0,
      };

      // Debug: מדפיס את מצב לוח 4 כפי שהאפליקציה רואה, כדי לאבחן פערים מול יעד
      // הדפסה לקונסול נשארת לעזור בדיבוג
      console.log('[ExerciseMetrics]', {
        exerciseId: exercise.id,
        mode,
        userBoard: board4State,
        targetBoard: exercise.targetBoard,
        placements,
        dimensionScores,
        absoluteScore,
        successRate,
        moveCount,
      });

      onComplete({
        exerciseId: exercise.id,
        mode,
        userId: user.id,
        timestamp: now,
        responseTimeMs,
        taskDurationMs,
        moveCount,
        absoluteScore,
        dimensionScores,
        successRate,
        errorFlags,
        userBoard: board4State,
        targetBoard: exercise.targetBoard,
      });
    } else {
      setFeedback('נסה שוב');
      setFeedbackType('error');
    }
  };

  const resetBoard = () => {
    setPlacements((prev) => {
      const next: Record<string, PiecePlacement> = {};
      Object.keys(prev).forEach((id) => (next[id] = { slotKey: null }));
      return next;
    });
    setSelectedTemplate(null);
    setFeedback('בחר קוביה מהבנק ואז לחץ על תא בלוח המטרה');
    setFeedbackType('info');
  };

  return (
    <View style={styles.root}>
      <View style={styles.sequenceRowContainer}>
        <Board
          id={4}
          state={board4State}
          readOnly
          isTarget
          title="לוח 4"
          onSlotPress={(cellId, slotId) => handleSlotPress(`${cellId}-${slotId}` as SlotKey)}
        />
        <View style={styles.arrowLeft} />
        <Board id={3} state={exercise.boards[2]} readOnly title="לוח 3" />
        <View style={styles.arrowLeft} />
        <Board id={2} state={exercise.boards[1]} readOnly title="לוח 2" />
        <View style={styles.arrowLeft} />
        <Board id={1} state={exercise.boards[0]} readOnly title="לוח 1" />
      </View>

      <View style={styles.gameArea}>
        <View style={styles.bankHeaderRow}>
          <Text style={styles.bankTitle}>בנק צורות</Text>
        </View>

        <View style={styles.bankRow}>
          <View style={styles.completeWrapper}>
            <TouchableOpacity style={[styles.completeButton, styles.completeButtonRaised]} onPress={checkSolution} activeOpacity={0.85}>
              <Text style={styles.completeButtonText}>סיימתי</Text>
            </TouchableOpacity>
          </View>
          {bankPieces.map((piece) => {
            const sizePx = slotSize - (4 - piece.size) * 6;
            const isSelected = selectedTemplate?.color === piece.color && selectedTemplate?.size === piece.size;
            return (
              <TouchableOpacity
                key={piece.id}
                onPress={() => handleBankPress(piece.id)}
                style={styles.bankItemWrapper}
                activeOpacity={0.8}
              >
                <View
                  style={[
                    styles.draggable,
                    {
                      width: sizePx,
                      height: sizePx,
                      backgroundColor: colorMap[piece.color],
                      borderWidth: isSelected ? 3 : 0,
                      borderColor: isSelected ? '#111827' : 'transparent',
                    },
                  ]}
                >
                  <Text style={styles.draggableLabel}>{piece.size}</Text>
                </View>
              </TouchableOpacity>
            );
          })}
        </View>

        <View
          style={[
            styles.feedbackRow,
            feedbackType === 'error' ? styles.feedbackError : feedbackType === 'success' ? styles.feedbackSuccess : styles.feedbackInfo,
          ]}
        >
          <Text
            style={
              feedbackType === 'error'
                ? styles.feedbackTextError
                : feedbackType === 'success'
                ? styles.feedbackTextSuccess
                : styles.feedbackText
            }
          >
            {feedback}
          </Text>
        </View>
      </View>

      <View style={styles.actions}>
        <TouchableOpacity onPress={resetBoard} style={styles.secondaryButton}>
          <Text style={styles.secondaryText}>איפוס</Text>
        </TouchableOpacity>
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
  completeWrapper: {
    position: 'absolute',
    left: 12,
    bottom: 8,
    height: slotSize,
    justifyContent: 'flex-end',
  },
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
  feedbackError: { backgroundColor: '#fef2f2', borderColor: '#fecaca' },
  feedbackSuccess: { backgroundColor: '#ecfdf3', borderColor: '#bbf7d0' },
  feedbackText: { color: '#111827', fontWeight: '600' },
  feedbackTextError: { color: '#b91c1c', fontWeight: '700' },
  feedbackTextSuccess: { color: '#166534', fontWeight: '700' },
  actions: { flexDirection: 'row', justifyContent: 'space-between', marginTop: 10 },
  primaryButton: { backgroundColor: '#2E7D32', paddingVertical: 12, paddingHorizontal: 18, borderRadius: 12 },
  primaryText: { color: '#fff', fontWeight: '700', fontSize: 16 },
  secondaryButton: { backgroundColor: '#e5e7eb', paddingVertical: 12, paddingHorizontal: 18, borderRadius: 12 },
  secondaryText: { color: '#374151', fontWeight: '700', fontSize: 16 },
});
