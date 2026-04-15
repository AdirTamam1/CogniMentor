import React from "react";
import {
  Modal,
  ScrollView,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import { appStyles as styles } from "../App.styles";
import { ExerciseMetrics } from "../../packages/types";

type StatsModalProps = {
  visible: boolean;
  onClose: () => void;
  metrics: ExerciseMetrics[];
};

export const StatsModal: React.FC<StatsModalProps> = ({
  visible,
  onClose,
  metrics,
}) => {
  const avg = (arr: number[]) =>
    arr.length ? arr.reduce((a, b) => a + b, 0) / arr.length : 0;

  const responseTimes = metrics
    .map((metric) => metric.responseTimeMs)
    .filter((value): value is number => value !== null);
  const taskDurations = metrics.map((metric) => metric.taskDurationMs);
  const moves = metrics.map((metric) => metric.moveCount);

  const formatBoard = (board: ExerciseMetrics["userBoard"]) =>
    Object.entries(board)
      .map(([cellId, cell]) => {
        const items = Object.values(cell.slots || {})
          .map((cube) => `${cube.color}${cube.size}`)
          .join(",");
        return `${cellId}:${items || "-"}`;
      })
      .join(" | ");

  return (
    <Modal visible={visible} transparent animationType="fade">
      <View style={styles.modalOverlay}>
        <View style={styles.statsCard}>
          <Text style={styles.modalTitle}>סטטיסטיקה</Text>
          {metrics.length === 0 ? (
            <Text style={styles.modalLine}>אין נתונים עדיין.</Text>
          ) : (
            <View style={{ maxHeight: 360 }}>
              <Text style={styles.modalLine}>מספר תרגילים: {metrics.length}</Text>
              <Text style={styles.modalLine}>
                ממוצע זמן תגובה: {avg(responseTimes).toFixed(0)} מ"ש
              </Text>
              <Text style={styles.modalLine}>
                ממוצע משך תרגיל: {(avg(taskDurations) / 1000).toFixed(1)} שניות
              </Text>
              <Text style={styles.modalLine}>
                ממוצע תנועות: {avg(moves).toFixed(1)}
              </Text>
              <View style={styles.statsList}>
                <ScrollView>
                  {metrics
                    .slice()
                    .reverse()
                    .map((metric, index) => (
                      <View key={index} style={styles.statsRow}>
                        <Text style={styles.statsRowTitle}>
                          {metric.exerciseId} ({metric.mode})
                        </Text>
                        <Text style={styles.statsRowText}>
                          RT: {metric.responseTimeMs ?? "-"} ms | Dur:{" "}
                          {(metric.taskDurationMs / 1000).toFixed(1)}s | Moves:{" "}
                          {metric.moveCount}
                        </Text>
                        <Text style={styles.statsRowText}>
                          Abs: {metric.absoluteScore} | Dim: C
                          {metric.dimensionScores.color} S
                          {metric.dimensionScores.size} N
                          {metric.dimensionScores.number} L
                          {metric.dimensionScores.location} | Success:{" "}
                          {metric.successRate.toFixed(0)}%
                        </Text>
                        <Text style={styles.statsRowText}>
                          Board4: {formatBoard(metric.userBoard)}
                        </Text>
                        <Text style={styles.statsRowText}>
                          Target: {formatBoard(metric.targetBoard)}
                        </Text>
                      </View>
                    ))}
                </ScrollView>
              </View>
            </View>
          )}
          <TouchableOpacity
            onPress={onClose}
            style={[
              styles.completeButton,
              styles.completeButtonRaised,
              { marginTop: 12 },
            ]}
          >
            <Text style={styles.completeButtonText}>סגור</Text>
          </TouchableOpacity>
        </View>
      </View>
    </Modal>
  );
};

export default StatsModal;
