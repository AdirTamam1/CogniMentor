import React from "react";
import { ScrollView, StyleSheet, Text, TouchableOpacity, View } from "react-native";
import { ExerciseMetrics, User } from "../types";

type AnalysisSummary = {
  generatedAt?: string;
  variableMapping?: {
    requestedVariable?: string;
    mappedField?: string;
    source?: string;
    status?: string;
  }[];
  tests?: {
    name?: string;
    status?: string;
    note?: string;
  }[];
};

interface ResearcherStatisticsDashboardProps {
  participants: User[];
  metricsByParticipant: Record<string, ExerciseMetrics[]>;
  analysisSummary?: AnalysisSummary;
  onViewParticipantJson: (participantId: string) => void;
}

const avg = (values: number[]) =>
  values.length ? values.reduce((a, b) => a + b, 0) / values.length : 0;

export const ResearcherStatisticsDashboard: React.FC<
  ResearcherStatisticsDashboardProps
> = ({ participants, metricsByParticipant, analysisSummary, onViewParticipantJson }) => {
  const allMetrics = Object.values(metricsByParticipant).flat();
  const avgResponse = avg(
    allMetrics
      .map((metric) => metric.responseTimeMs)
      .filter((value): value is number => value !== null),
  );
  const avgDuration = avg(allMetrics.map((metric) => metric.taskDurationMs));
  const avgSuccess = avg(allMetrics.map((metric) => metric.successRate));

  return (
    <ScrollView style={styles.container}>
      <Text style={styles.title}>מחקר: מבט כללי</Text>
      <Text style={styles.subtitle}>
        עודכן: {analysisSummary?.generatedAt ?? "טרם הופק דוח סטטיסטי"}
      </Text>

      <View style={styles.card}>
        <Text style={styles.cardTitle}>מדדי שימוש כלליים</Text>
        <Text style={styles.line}>משתתפים: {participants.length}</Text>
        <Text style={styles.line}>רשומות ביצוע: {allMetrics.length}</Text>
        <Text style={styles.line}>
          זמן תגובה ממוצע: {avgResponse ? avgResponse.toFixed(0) : "-"} מ״ש
        </Text>
        <Text style={styles.line}>
          משך תרגיל ממוצע: {avgDuration ? (avgDuration / 1000).toFixed(1) : "-"} שנ׳
        </Text>
        <Text style={styles.line}>
          הצלחה ממוצעת: {avgSuccess ? avgSuccess.toFixed(1) : "-"}%
        </Text>
      </View>

      <View style={styles.card}>
        <Text style={styles.cardTitle}>מיפוי משתנים</Text>
        {(analysisSummary?.variableMapping ?? []).slice(0, 8).map((item, index) => (
          <Text key={`${item.requestedVariable}-${index}`} style={styles.line}>
            • {item.requestedVariable}: {item.mappedField ?? "—"} ({item.status ?? "unknown"})
          </Text>
        ))}
      </View>

      <View style={styles.card}>
        <Text style={styles.cardTitle}>מצב מבחנים סטטיסטיים</Text>
        {(analysisSummary?.tests ?? []).map((test, index) => (
          <Text key={`${test.name}-${index}`} style={styles.line}>
            • {test.name}: {test.status} {test.note ? `(${test.note})` : ""}
          </Text>
        ))}
      </View>

      <View style={styles.card}>
        <Text style={styles.cardTitle}>נתונים לפי משתתף</Text>
        {participants.map((participant) => {
          const participantMetrics = metricsByParticipant[participant.id] ?? [];
          return (
            <View key={participant.id} style={styles.row}>
              <Text style={styles.line}>
                {participant.firstName} {participant.lastName} ({participant.id}) —{" "}
                {participantMetrics.length} רשומות
              </Text>
              <TouchableOpacity
                style={styles.button}
                onPress={() => onViewParticipantJson(participant.id)}
              >
                <Text style={styles.buttonText}>JSON</Text>
              </TouchableOpacity>
            </View>
          );
        })}
      </View>
    </ScrollView>
  );
};

const styles = StyleSheet.create({
  container: { maxHeight: 520 },
  title: { fontSize: 22, fontWeight: "800", color: "#111827", textAlign: "center" },
  subtitle: { marginTop: 4, marginBottom: 10, textAlign: "center", color: "#4b5563" },
  card: {
    borderWidth: 1,
    borderColor: "#e5e7eb",
    borderRadius: 12,
    padding: 12,
    marginBottom: 10,
  },
  cardTitle: { fontSize: 16, fontWeight: "700", marginBottom: 6, color: "#1f2937" },
  line: { fontSize: 14, color: "#374151", marginBottom: 4 },
  row: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", gap: 8 },
  button: {
    backgroundColor: "#2563EB",
    borderRadius: 8,
    paddingHorizontal: 10,
    paddingVertical: 6,
  },
  buttonText: { color: "#fff", fontWeight: "700", fontSize: 12 },
});
