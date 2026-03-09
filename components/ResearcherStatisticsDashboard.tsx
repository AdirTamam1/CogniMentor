import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
  ActivityIndicator,
  SafeAreaView,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import { User } from "../types";
import { AppHeader } from "./DashboardLayout";

const stepsIcon = require("../assets/images/steps.png");

type ChiSquareSection = {
  labels?: { rows?: string[]; columns?: string[] };
  observed?: number[][];
  test?: {
    chiSquare?: number | null;
    degreesOfFreedom?: number | null;
    pValue?: number | null;
  };
};

type SummaryResponse = {
  generatedAt?: string;
  totals?: { participants?: number; statistics?: number };
  preliminaryTests?: {
    genderByGroup?: ChiSquareSection;
    diagnosisByGroup?: ChiSquareSection;
    sesByGroup?: ChiSquareSection;
  };
  interventionFindings?: {
    groupSummaries?: Array<{
      group?: number | null;
      meanSuccessRate?: number | null;
      meanCompletionRate?: number | null;
      participants?: number;
    }>;
    linearRegression?: {
      slope?: number | null;
      intercept?: number | null;
      rSquared?: number | null;
      sampleSize?: number;
    };
  };
  missingVariables?: string[];
};

interface ResearcherStatisticsDashboardProps {
  user: User;
  apiBaseUrl: string;
  onBack: () => void;
}

export const ResearcherStatisticsDashboard: React.FC<
  ResearcherStatisticsDashboardProps
> = ({ user, apiBaseUrl, onBack }) => {
  const [summary, setSummary] = useState<SummaryResponse | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const loadSummary = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const response = await fetch(`${apiBaseUrl}/statistics/summary`);
      const data = await response.json();
      if (!response.ok) {
        throw new Error(String(data?.error ?? "Request failed"));
      }
      setSummary(data as SummaryResponse);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unknown error");
    } finally {
      setLoading(false);
    }
  }, [apiBaseUrl]);

  useEffect(() => {
    void loadSummary();
  }, [loadSummary]);

  const groupBars = useMemo(
    () => summary?.interventionFindings?.groupSummaries ?? [],
    [summary],
  );

  const renderChiSquareCard = (title: string, section?: ChiSquareSection) => (
    <View style={styles.card}>
      <Text style={styles.cardTitle}>{title}</Text>
      <Text style={styles.cardLine}>
        χ²: {section?.test?.chiSquare ?? "N/A"} | df:{" "}
        {section?.test?.degreesOfFreedom ?? "N/A"} | p:{" "}
        {section?.test?.pValue ?? "N/A"}
      </Text>
      {(section?.labels?.rows ?? []).map((rowLabel, rowIndex) => (
        <Text key={`${title}-${rowLabel}`} style={styles.cardLine}>
          {rowLabel}: {(section?.observed?.[rowIndex] ?? []).join(" | ")}
        </Text>
      ))}
    </View>
  );

  return (
    <SafeAreaView style={styles.root}>
      <AppHeader
        title="דשבורד סטטיסטי"
        user={user}
        roleLabel="חוקר"
        roleIcon={stepsIcon}
        backgroundColor="#2563EB"
        onHome={onBack}
      />
      <ScrollView contentContainerStyle={styles.content}>
        <View style={styles.row}>
          <TouchableOpacity
            onPress={onBack}
            style={[styles.button, styles.buttonSecondary]}
          >
            <Text style={[styles.buttonText, styles.buttonTextDark]}>חזרה</Text>
          </TouchableOpacity>
          <TouchableOpacity onPress={() => void loadSummary()} style={styles.button}>
            <Text style={styles.buttonText}>רענון</Text>
          </TouchableOpacity>
        </View>

        {loading && <ActivityIndicator size="large" color="#2563EB" />}
        {error ? <Text style={styles.errorText}>שגיאה: {error}</Text> : null}

        {summary && (
          <>
            <View style={styles.card}>
              <Text style={styles.cardTitle}>סיכום נתונים</Text>
              <Text style={styles.cardLine}>
                משתתפים: {summary.totals?.participants ?? 0}
              </Text>
              <Text style={styles.cardLine}>
                רשומות סטטיסטיקה: {summary.totals?.statistics ?? 0}
              </Text>
              <Text style={styles.cardLine}>
                הופק בתאריך: {summary.generatedAt ?? "-"}
              </Text>
            </View>

            {renderChiSquareCard(
              "מגדר לפי קבוצה",
              summary.preliminaryTests?.genderByGroup,
            )}
            {renderChiSquareCard(
              "אבחנות לפי קבוצה",
              summary.preliminaryTests?.diagnosisByGroup,
            )}
            {renderChiSquareCard(
              "SES לפי קבוצה",
              summary.preliminaryTests?.sesByGroup,
            )}

            <View style={styles.card}>
              <Text style={styles.cardTitle}>השוואת קבוצות</Text>
              {groupBars.map((groupRow) => {
                const success = Number(groupRow.meanSuccessRate ?? 0);
                const completion = Number(groupRow.meanCompletionRate ?? 0);
                return (
                  <View key={`group-${groupRow.group ?? "na"}`} style={styles.groupRow}>
                    <Text style={styles.cardLine}>
                      קבוצה {groupRow.group ?? "לא ידוע"} | n=
                      {groupRow.participants ?? 0}
                    </Text>
                    <View style={styles.barWrap}>
                      <View style={[styles.bar, { width: `${success * 100}%` }]} />
                    </View>
                    <Text style={styles.cardLine}>הצלחה ממוצעת: {success.toFixed(3)}</Text>
                    <View style={styles.barWrap}>
                      <View
                        style={[
                          styles.bar,
                          styles.barAlt,
                          { width: `${completion * 100}%` },
                        ]}
                      />
                    </View>
                    <Text style={styles.cardLine}>
                      השלמה ממוצעת: {completion.toFixed(3)}
                    </Text>
                  </View>
                );
              })}
            </View>

            <View style={styles.card}>
              <Text style={styles.cardTitle}>רגרסיה ליניארית (Proxy)</Text>
              <Text style={styles.cardLine}>
                Slope: {summary.interventionFindings?.linearRegression?.slope ?? "N/A"}
              </Text>
              <Text style={styles.cardLine}>
                Intercept:{" "}
                {summary.interventionFindings?.linearRegression?.intercept ?? "N/A"}
              </Text>
              <Text style={styles.cardLine}>
                R²: {summary.interventionFindings?.linearRegression?.rSquared ?? "N/A"}
              </Text>
            </View>

            <View style={styles.card}>
              <Text style={styles.cardTitle}>משתנים חסרים</Text>
              {(summary.missingVariables ?? []).map((line) => (
                <Text key={line} style={styles.cardLine}>
                  • {line}
                </Text>
              ))}
            </View>
          </>
        )}
      </ScrollView>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: "#f8fafc" },
  content: { padding: 12, gap: 10 },
  row: { flexDirection: "row-reverse", gap: 8, marginBottom: 8 },
  button: {
    backgroundColor: "#2563EB",
    paddingVertical: 8,
    paddingHorizontal: 12,
    borderRadius: 8,
  },
  buttonSecondary: { backgroundColor: "#e5e7eb" },
  buttonText: { color: "#fff", fontWeight: "700" },
  buttonTextDark: { color: "#1f2937" },
  errorText: { color: "#b91c1c", fontWeight: "700", textAlign: "right" },
  card: {
    backgroundColor: "#fff",
    borderRadius: 10,
    borderWidth: 1,
    borderColor: "#e5e7eb",
    padding: 12,
  },
  cardTitle: {
    fontSize: 16,
    fontWeight: "800",
    color: "#111827",
    marginBottom: 6,
    textAlign: "right",
  },
  cardLine: { color: "#374151", marginBottom: 2, textAlign: "right" },
  groupRow: { marginTop: 6, marginBottom: 8 },
  barWrap: {
    height: 8,
    backgroundColor: "#dbeafe",
    borderRadius: 6,
    overflow: "hidden",
    marginVertical: 4,
  },
  bar: { height: "100%", backgroundColor: "#2563EB" },
  barAlt: { backgroundColor: "#0EA5E9" },
});
