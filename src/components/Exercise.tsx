import React, {
    useCallback,
    useEffect,
    useMemo,
    useRef,
    useState,
} from "react";
import {
    Alert,
    Dimensions,
    Modal,
    ScrollView,
    StyleSheet,
    Text,
    TouchableOpacity,
    View,
} from "react-native";
import { responsiveWidth } from "react-native-responsive-dimensions";
import {
    BoardState,
    CubeColor,
    ErrorFlags,
    ExerciseMetrics,
    Exercise as ExerciseType,
    SlotId,
    User,
} from "../../packages/types";
import { Board } from "./Board";

// Helper for vw units
const vw = (percentage: number) => responsiveWidth(percentage);
const { width: screenWidth } = Dimensions.get("window");

interface ExerciseProps {
  exercise: ExerciseType;
  mode: "demo" | "training" | "mediated";
  user: User;
  onRequestHint: (
    exercise: ExerciseType,
    currentBoard: BoardState,
  ) => Promise<string>;
  onComplete: (metrics: ExerciseMetrics) => void;
  onExit: () => void;
}

type SlotKey = `${number}-${number}`; // cell-slot

type PiecePlacement =
  | { slotKey: SlotKey | null; color: CubeColor; size: 1 | 2 | 3 | 4 }
  | { slotKey: null };

type BankPiece = {
  id: string;
  color: CubeColor;
  size: 1 | 2 | 3 | 4;
};

const colorMap: Record<CubeColor, string> = {
  [CubeColor.Green]: "#06A54F",
  [CubeColor.Yellow]: "#DDBE00",
  [CubeColor.Blue]: "#0A85EF",
  [CubeColor.Red]: "#D70808",
};

// RTL order: Red, Blue, Yellow, Green (displayed right to left)
const bankOrder = [
  CubeColor.Red,
  CubeColor.Blue,
  CubeColor.Yellow,
  CubeColor.Green,
];
// RTL sizes: 4, 3, 2, 1 (large to small, right to left)
const bankSizes: Array<1 | 2 | 3 | 4> = [4, 3, 2, 1];
const copiesPerType = 1;

const buildBoardStateFromPlacements = (
  placements: Record<string, PiecePlacement>,
): BoardState => {
  const state: BoardState = {};
  Object.entries(placements).forEach(([pieceId, placement]) => {
    if (!placement.slotKey) return;
    const [cellIdStr, slotIdStr] = placement.slotKey.split("-");
    const cellId = Number(cellIdStr);
    const slotId = Number(slotIdStr) as SlotId;
    state[cellId] = state[cellId] || { slots: {} };
    state[cellId].slots[slotId] = {
      id: pieceId,
      color: placement.color,
      size: placement.size,
    };
  });
  return state;
};

const normalizeCell = (
  slots: Record<number, { color: CubeColor; size: number }>,
) =>
  Object.values(slots)
    .map((c) => `${c.color}-${c.size}`)
    .sort();

const boardsEqual = (a: BoardState, b: BoardState) => {
  const cellIds = new Set<number>([
    ...Object.keys(a).map(Number),
    ...Object.keys(b).map(Number),
  ]);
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

const computeDimensionScores = (
  userBoard: BoardState,
  targetBoard: BoardState,
) => {
  const cellIds = new Set<number>([
    ...Object.keys(userBoard).map(Number),
    ...Object.keys(targetBoard).map(Number),
  ]);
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

    const keys = new Set<string>([
      ...Object.keys(userCounts),
      ...Object.keys(targetCounts),
    ]);
    keys.forEach((k) => {
      if ((userCounts[k] || 0) !== (targetCounts[k] || 0)) {
        colorOk = false;
        sizeOk = false;
        numberOk = false;
      }
    });

    // מיקום: אם יש קוביות של התא שנמצאות בתא אחר (חוסר/עודף), זה פוגע במיקום
    if (
      normUser.length !== normTarget.length ||
      Object.keys(userCounts).length !== Object.keys(targetCounts).length
    ) {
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

const buildCountMap = (values: string[]) => {
  const counts: Record<string, number> = {};
  values.forEach((value) => {
    counts[value] = (counts[value] || 0) + 1;
  });
  return counts;
};

const getBoardCellIds = (a: BoardState, b: BoardState) =>
  new Set<number>([
    ...Object.keys(a).map(Number),
    ...Object.keys(b).map(Number),
  ]);

const computeAccuracyMatchCounts = (
  userBoard: BoardState,
  targetBoard: BoardState,
) => {
  const cellIds = getBoardCellIds(userBoard, targetBoard);
  let matchedPlaced = 0;
  let targetTotal = 0;

  cellIds.forEach((cellId) => {
    const userSlots = Object.values(userBoard[cellId]?.slots || {});
    const targetSlots = Object.values(targetBoard[cellId]?.slots || {});
    const userPairs = userSlots.map((cube) => `${cube.color}-${cube.size}`);
    const targetPairs = targetSlots.map((cube) => `${cube.color}-${cube.size}`);
    const userCounts = buildCountMap(userPairs);
    const targetCounts = buildCountMap(targetPairs);

    targetTotal += targetPairs.length;

    Object.keys(targetCounts).forEach((key) => {
      matchedPlaced += Math.min(targetCounts[key] || 0, userCounts[key] || 0);
    });
  });

  return { matchedPlaced, targetTotal };
};

const computeErrorTypes = (
  userBoard: BoardState,
  targetBoard: BoardState,
): [number, number] => {
  const cellIds = getBoardCellIds(userBoard, targetBoard);
  let sizeErrors = 0;
  let colorErrors = 0;

  cellIds.forEach((cellId) => {
    const userSlots = Object.values(userBoard[cellId]?.slots || {});
    const targetSlots = Object.values(targetBoard[cellId]?.slots || {});

    const userSizes = userSlots.map((cube) => String(cube.size));
    const targetSizes = targetSlots.map((cube) => String(cube.size));
    const userColors = userSlots.map((cube) => cube.color);
    const targetColors = targetSlots.map((cube) => cube.color);

    const userSizeCounts = buildCountMap(userSizes);
    const targetSizeCounts = buildCountMap(targetSizes);
    const userColorCounts = buildCountMap(userColors);
    const targetColorCounts = buildCountMap(targetColors);

    Object.keys(userSizeCounts).forEach((sizeKey) => {
      const overflow =
        (userSizeCounts[sizeKey] || 0) - (targetSizeCounts[sizeKey] || 0);
      if (overflow > 0) {
        sizeErrors += overflow;
      }
    });

    Object.keys(userColorCounts).forEach((colorKey) => {
      const overflow =
        (userColorCounts[colorKey] || 0) - (targetColorCounts[colorKey] || 0);
      if (overflow > 0) {
        colorErrors += overflow;
      }
    });
  });

  return [sizeErrors, colorErrors];
};

export const Exercise: React.FC<ExerciseProps> = ({
  exercise,
  mode,
  user,
  onRequestHint,
  onComplete,
  onExit,
}) => {
  const bankPieces = useMemo<BankPiece[]>(() => {
    const arr: BankPiece[] = [];
    bankOrder.forEach((color) => {
      bankSizes.forEach((size) => {
        for (let i = 0; i < copiesPerType; i++) {
          arr.push({ id: `${color}-${size}-${i}`, color, size });
        }
      });
    });
    return arr;
  }, []);

  const [placements, setPlacements] = useState<Record<string, PiecePlacement>>(
    {},
  );
  const [moveStats, setMoveStats] = useState({
    placed: 0,
    removed: 0,
    total: 0,
  });

  const [selectedTemplate, setSelectedTemplate] = useState<{
    color: CubeColor;
    size: 1 | 2 | 3 | 4;
  } | null>(null);
  const [requestingHint, setRequestingHint] = useState(false);
  const [hintText, setHintText] = useState<string | null>(null);
  const [hintVisible, setHintVisible] = useState(false);
  const idCounter = useRef(0);
  const startTime = useRef(Date.now());
  const firstActionRef = useRef<number | null>(null);

  // Reset board and feedback whenever a new exercise is loaded
  useEffect(() => {
    setPlacements({});
    setSelectedTemplate(null);
    setMoveStats({ placed: 0, removed: 0, total: 0 });
    startTime.current = Date.now();
    firstActionRef.current = null;
    idCounter.current = 0;
  }, [exercise]);

  const board4State = useMemo(
    () => buildBoardStateFromPlacements(placements),
    [placements],
  );

  const usedCubes = useMemo(() => {
    const counts: Record<string, number> = {};
    Object.values(board4State).forEach((cell) => {
      if (!cell || !cell.slots) return;
      Object.values(cell.slots).forEach((cube) => {
        if (cube) {
          const key = `${cube.color}-${cube.size}`;
          counts[key] = (counts[key] || 0) + 1;
        }
      });
    });
    return counts;
  }, [board4State]);

  const findPieceBySlot = useCallback(
    (slotKey: SlotKey) =>
      Object.entries(placements).find(
        ([, placement]) => placement.slotKey === slotKey,
      ),
    [placements],
  );

  const handleBankPress = useCallback(
    (pieceId: string) => {
      const template = bankPieces.find((p) => p.id === pieceId);
      if (!template) return;
      setSelectedTemplate({ color: template.color, size: template.size });
    },
    [bankPieces],
  );

  const handleSlotPress = useCallback(
    (slotKey: SlotKey) => {
      if (firstActionRef.current === null) {
        firstActionRef.current = Date.now();
      }

      const hit = findPieceBySlot(slotKey);
      if (hit) {
        const [pieceId] = hit;
        setPlacements((prev) => {
          const next = { ...prev } as Record<string, PiecePlacement>;
          delete next[pieceId];
          return next;
        });
        setMoveStats((prev) => ({
          placed: prev.placed,
          removed: prev.removed + 1,
          total: prev.total + 1,
        }));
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
        setMoveStats((prev) => ({
          placed: prev.placed + 1,
          removed: prev.removed,
          total: prev.total + 1,
        }));
      }
    },
    [findPieceBySlot, selectedTemplate],
  );

  const completeExercise = () => {
    const now = Date.now();
    const isExactMatch = boardsEqual(board4State, exercise.targetBoard);

    if (mode === "demo" && !isExactMatch) {
      Alert.alert("נסה שוב", "התשובה לא נכונה. נסה שוב.");
      return;
    }

    const dimensionScores = computeDimensionScores(
      board4State,
      exercise.targetBoard,
    );
    const { matchedPlaced, targetTotal } = computeAccuracyMatchCounts(
      board4State,
      exercise.targetBoard,
    );
    const errorTypes = computeErrorTypes(board4State, exercise.targetBoard);
    const errorFlags: ErrorFlags = {
      color: dimensionScores.color === 0,
      size: dimensionScores.size === 0,
      number: dimensionScores.number === 0,
      location: dimensionScores.location === 0,
    };
    const responseTimeMs =
      firstActionRef.current !== null
        ? firstActionRef.current - startTime.current
        : null;

    const metrics: ExerciseMetrics = {
      exerciseId: exercise.id,
      mode,
      userId: user.id,
      participantId: user.participantId,
      timestamp: now,
      responseTimeMs,
      taskDurationMs: now - startTime.current,
      moveCount: moveStats.total,
      moveStats,
      absoluteScore: isExactMatch ? 1 : 0,
      scoringAccuracy: [
        isExactMatch ? 1 : 0,
        `${matchedPlaced}/${targetTotal}`,
      ],
      matchedPlaced,
      targetTotal,
      dimensionScores,
      successRate: isExactMatch ? 1 : 0,
      errorFlags,
      errorTypes,
      userBoard: board4State,
      targetBoard: exercise.targetBoard,
    };
    onComplete(metrics);
  };

  const requestHint = async () => {
    if (requestingHint) {
      console.warn("🔄 בקשה כבר בתהליך...");
      return;
    }

    console.log("🎯 התחלת בקשת רמז עבור תרגיל:", {
      exerciseId: exercise.id,
      boardId: exercise.id,
      rulesLength: exercise.rules?.length,
      boardsCount: exercise.boards?.length,
      board4StateKeys: Object.keys(board4State),
      onRequestHintType: typeof onRequestHint,
    });

    setRequestingHint(true);
    try {
      console.log("📤 שולח בקשה ל-API עם ה-payload המלא...");

      // Verify onRequestHint exists
      if (typeof onRequestHint !== "function") {
        throw new Error(
          "onRequestHint is not a function: " + typeof onRequestHint,
        );
      }

      const hint = await onRequestHint(exercise, board4State);

      console.log("✅ קיבלנו הודעת רמז בחזרה, אורך:", hint?.length || 0);
      console.log(
        "📝 התוכן הראשון של הרמז:",
        hint?.substring(0, 100) || "(ריק)",
      );

      console.log("🔔 מציג Modal עם הרמז...");
      setHintText(hint);
      setHintVisible(true);
      console.log("✔️ Modal הופיע בהצלחה");
    } catch (error: any) {
      console.error("❌ שגיאה בבקשת רמז:", {
        message: error?.message,
        name: error?.name,
        stack: error?.stack,
      });
      const errorMessage =
        error?.name === "AbortError"
          ? "זמן ההמתנה פג (פחות מ-60 שניות), אנא נסה שוב"
          : "לא הצלחתי להביא רמז כרגע, נסה שוב בעוד רגע";
      console.log("🔔 מציג Alert עם שגיאה...");
      Alert.alert("עזרה מ-AI", errorMessage);
      console.log("✔️ Error Alert הופיע בהצלחה");
    } finally {
      console.log("🏁 סיום בקשת רמז, reset requestingHint");
      setRequestingHint(false);
    }
  };

  return (
    <View style={styles.root}>
      {/* Exercise Info Bar */}
      <View style={styles.exerciseInfo}>
        <Text style={styles.exerciseInfoText}>
          מספר תרגיל: {exercise.session}-{exercise.step || "01"}
        </Text>
      </View>

      {/* Middle Section: Boards - RTL order: Board 1 on right, Board 4 on left */}
      <View style={styles.middleSection}>
        <View style={styles.boardsRow}>
          {/* Reversed order per Figma: Board 4 (target) on left, Board 1 on right */}
          <Board
            id={4}
            state={board4State}
            readOnly={false}
            isTarget
            title="לוח 4"
            onSlotPress={(cellId, slotId) =>
              handleSlotPress(`${cellId}-${slotId}` as SlotKey)
            }
          />
          <View style={styles.arrow} />
          <Board id={3} state={exercise.boards[2]} readOnly title="לוח 3" />
          <View style={styles.arrow} />
          <Board id={2} state={exercise.boards[1]} readOnly title="לוח 2" />
          <View style={styles.arrow} />
          <Board id={1} state={exercise.boards[0]} readOnly title="לוח 1" />
        </View>
      </View>

      {/* Bottom Section: Bank + Button */}
      <View style={styles.bottomSection}>
        {/* Bank Header */}
        <View style={styles.bankHeader}>
          <Text style={styles.bankTitle}>בנק צורות</Text>
        </View>

        {/* Bank Container - no border */}
        <View style={styles.bankContainer}>
          {/* Action Buttons - aligned left */}
          <View style={styles.leftActionsColumn}>
            <TouchableOpacity
              onPress={() => void requestHint()}
              style={[styles.completeButton, styles.hintButton]}
              activeOpacity={0.85}
              disabled={requestingHint}
            >
              <Text style={styles.completeButtonText}>
                {requestingHint ? "חושב..." : "עזרה מ-AI"}
              </Text>
            </TouchableOpacity>
            <TouchableOpacity
              onPress={completeExercise}
              style={styles.completeButton}
              activeOpacity={0.85}
            >
              <Text style={styles.completeButtonText}>סיימתי</Text>
            </TouchableOpacity>
          </View>

          {/* Bank Row - aligned right */}
          <View style={styles.bankRow}>
            {bankOrder.map((color) => (
              <View key={color} style={styles.colorGroup}>
                {bankSizes.map((size) => {
                  const key = `${color}-${size}`;
                  const count = usedCubes[key] || 0;
                  const isExhausted = count >= 4;
                  const piece = bankPieces.find(
                    (p) => p.color === color && p.size === size,
                  );
                  if (!piece) return null;

                  // Size mapping: 4vw, 3.4vw, 2.8vw, 2.2vw
                  const sizeMap: Record<number, number> = {
                    4: 4,
                    3: 3.4,
                    2: 2.8,
                    1: 2.2,
                  };
                  const sizePx = vw(sizeMap[size]);

                  const isSelected =
                    selectedTemplate?.color === color &&
                    selectedTemplate?.size === size;

                  return (
                    <TouchableOpacity
                      key={size}
                      onPress={() => !isExhausted && handleBankPress(piece.id)}
                      style={[
                        styles.bankItem,
                        { width: sizePx, height: sizePx },
                      ]}
                      activeOpacity={isExhausted ? 1 : 0.7}
                      disabled={isExhausted}
                    >
                      <View
                        style={[
                          styles.cube,
                          {
                            backgroundColor: colorMap[color],
                            borderWidth: isSelected ? 2 : 0,
                            borderColor: isSelected ? "#111827" : "transparent",
                            opacity: isExhausted ? 0.2 : 1,
                          },
                        ]}
                      >
                        <Text
                          style={[styles.cubeLabel, { fontSize: sizePx * 0.4 }]}
                        >
                          {size}
                        </Text>
                      </View>
                    </TouchableOpacity>
                  );
                })}
              </View>
            ))}
          </View>
        </View>
      </View>

      {/* Hint Modal */}
      <Modal
        visible={hintVisible}
        transparent
        animationType="slide"
        onRequestClose={() => setHintVisible(false)}
      >
        <View style={styles.hintModalOverlay}>
          <View style={styles.hintModalContent}>
            <Text style={styles.hintModalTitle}>עזרה מ-AI</Text>

            <ScrollView style={styles.hintModalTextContainer}>
              <Text style={styles.hintModalText}>{hintText}</Text>
            </ScrollView>

            <TouchableOpacity
              style={styles.hintModalCloseButton}
              onPress={() => setHintVisible(false)}
              activeOpacity={0.85}
            >
              <Text style={styles.hintModalCloseButtonText}>סגור</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>
    </View>
  );
};

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: "#fff",
  },
  exerciseInfo: {
    paddingVertical: 4,
    paddingHorizontal: 16,
    backgroundColor: "#f9fafb",
    alignItems: "flex-end",
  },
  exerciseInfoText: {
    fontSize: 14,
    color: "#6b7280",
    fontWeight: "500",
  },
  middleSection: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
  },
  boardsRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
  },
  arrow: {
    width: 0,
    height: 0,
    borderTopWidth: 16,
    borderBottomWidth: 16,
    borderRightWidth: 12,
    borderColor: "transparent",
    borderRightColor: "#B51818",
    marginHorizontal: 4,
    alignSelf: "center",
  },
  bottomSection: {
    paddingHorizontal: 16,
    paddingBottom: 16,
  },
  bankHeader: {
    alignItems: "flex-end",
    marginBottom: 8,
  },
  bankTitle: {
    fontSize: 24,
    fontWeight: "700",
    color: "#000",
  },
  bankContainer: {
    flexDirection: "row",
    alignItems: "flex-end",
    justifyContent: "space-between",
    paddingVertical: 8,
  },
  leftActionsColumn: {
    alignItems: "flex-start",
    justifyContent: "center",
    gap: 8,
  },
  bankRow: {
    flexDirection: "row",
    alignItems: "flex-end",
    justifyContent: "flex-end",
    gap: screenWidth * 0.02,
  },
  colorGroup: {
    flexDirection: "row",
    alignItems: "flex-end",
    gap: screenWidth * 0.008,
  },
  bankItem: {
    alignItems: "center",
    justifyContent: "flex-end",
  },
  cube: {
    width: "100%",
    height: "100%",
    borderRadius: 4,
    shadowColor: "#000",
    shadowOpacity: 0.15,
    shadowOffset: { width: 0, height: 2 },
    shadowRadius: 3,
    elevation: 3,
    alignItems: "center",
    justifyContent: "center",
  },
  cubeLabel: {
    color: "#fff",
    fontWeight: "700",
  },
  completeButton: {
    backgroundColor: "#2E7D32",
    paddingHorizontal: 28,
    paddingVertical: 14,
    borderRadius: 8,
    shadowColor: "#000",
    shadowOpacity: 0.2,
    shadowOffset: { width: 0, height: 2 },
    shadowRadius: 4,
    elevation: 4,
  },
  hintButton: {
    backgroundColor: "#7c3aed",
  },
  completeButtonText: {
    color: "#fff",
    fontWeight: "700",
    fontSize: 18,
  },
  feedbackModal: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: "rgba(0, 0, 0, 0.6)",
    alignItems: "center",
    justifyContent: "center",
  },
  feedbackModalContent: {
    backgroundColor: "#fff",
    padding: 32,
    borderRadius: 24,
    alignItems: "center",
    maxWidth: 400,
    shadowColor: "#000",
    shadowOpacity: 0.3,
    shadowOffset: { width: 0, height: 4 },
    shadowRadius: 16,
    elevation: 8,
  },
  feedbackModalTitle: {
    fontSize: 32,
    fontWeight: "700",
    color: "#1f2937",
    marginBottom: 12,
    textAlign: "center",
  },
  feedbackModalTitleError: {
    color: "#dc2626",
  },
  feedbackModalText: {
    fontSize: 18,
    color: "#6b7280",
    marginBottom: 24,
    textAlign: "center",
  },
  // Hint Modal Styles
  hintModalOverlay: {
    flex: 1,
    backgroundColor: "rgba(0, 0, 0, 0.7)",
    justifyContent: "flex-end",
  },
  hintModalContent: {
    backgroundColor: "#ffffff",
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    padding: 24,
    paddingBottom: 32,
    maxHeight: "80%",
    width: "100%",
  },
  hintModalTitle: {
    fontSize: 22,
    fontWeight: "700",
    color: "#1f2937",
    marginBottom: 16,
    textAlign: "center",
  },
  hintModalTextContainer: {
    maxHeight: 300,
    marginBottom: 20,
  },
  hintModalText: {
    fontSize: 16,
    color: "#374151",
    lineHeight: 24,
    textAlign: "right",
  },
  hintModalCloseButton: {
    backgroundColor: "#7c3aed",
    paddingVertical: 12,
    paddingHorizontal: 24,
    borderRadius: 8,
    alignItems: "center",
  },
  hintModalCloseButtonText: {
    color: "#ffffff",
    fontSize: 16,
    fontWeight: "600",
  },
});
