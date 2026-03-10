import React, { useMemo, useState } from "react";
import {
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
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

type PipelineTestCoverage = {
  id: string;
  name: string;
  requiredData: string[];
  missingInDb: string[];
  recommendedAggregations: string[];
};

type PipelineReport = {
  generatedAt?: string;
  cards?: StatisticalCard[];
  tests?: PipelineTestCoverage[];
};

interface ResearcherStatisticsDashboardProps {
  participants: User[];
  metricsByParticipant: Record<string, ExerciseMetrics[]>;
  analysisSummary?: AnalysisSummary;
  pipelineReport?: PipelineReport | null;
  onViewParticipantJson: (participantId: string) => void;
  onBackToResearcherHome?: () => void;
}

type VisualizationKind = "splitBars" | "twoStateBars" | "radial" | "trend" | "matrix";

type StatisticalCard = {
  id: string;
  title: string;
  description: string;
  phaseLabel: string;
  unlockStage: number;
  visualization: VisualizationKind;
  values: number[];
};

const StatisticalMiniViz: React.FC<{ card: StatisticalCard }> = ({ card }) => {
  if (card.visualization === "splitBars") {
    return (
      <View style={styles.vizBarRow}>
        {card.values.map((value, idx) => (
          <View key={`${card.id}-${idx}`} style={styles.vizBarTrack}>
            <View style={[styles.vizBarFillBlue, { width: `${value}%` }]} />
          </View>
        ))}
      </View>
    );
  }

  if (card.visualization === "twoStateBars") {
    return (
      <View style={styles.vizDualWrap}>
        <View style={styles.vizBarTrackTall}>
          <View style={[styles.vizBarFillDark, { height: `${card.values[0] ?? 0}%` }]} />
        </View>
        <View style={styles.vizBarTrackTall}>
          <View style={[styles.vizBarFillBlue, { height: `${card.values[1] ?? 0}%` }]} />
        </View>
      </View>
    );
  }

  if (card.visualization === "radial") {
    return (
      <View style={styles.vizRadialWrap}>
        <View style={styles.vizRadialOuter}>
          <View style={[styles.vizRadialInner, { borderTopColor: "#3b82f6" }]} />
        </View>
        <Text style={styles.vizRadialText}>{card.values[0] ?? 0}%</Text>
      </View>
    );
  }

  if (card.visualization === "trend") {
    return (
      <View style={styles.vizTrendWrap}>
        {card.values.map((value, idx) => (
          <View key={`${card.id}-${idx}`} style={styles.vizTrendPointWrap}>
            <View style={[styles.vizTrendPoint, { bottom: value }]} />
            {idx < card.values.length - 1 ? <View style={styles.vizTrendLine} /> : null}
          </View>
        ))}
      </View>
    );
  }

  return (
    <View style={styles.vizMatrixWrap}>
      {card.values.map((value, idx) => (
        <View
          key={`${card.id}-${idx}`}
          style={[
            styles.vizMatrixCell,
            value > 70 && styles.vizMatrixCellStrong,
            value > 45 && value <= 70 && styles.vizMatrixCellMedium,
          ]}
        />
      ))}
    </View>
  );
};

export const ResearcherStatisticsDashboard: React.FC<
  ResearcherStatisticsDashboardProps
> = ({ analysisSummary, pipelineReport, onBackToResearcherHome }) => {
  const researchStages = useMemo(
    () => [
      "גיוס משתתפים",
      "איסוף מבחני הערכה מקדימים",
      "מספר שבוע (מפגש) ביישום המחקר",
      "איסוף מבחני הערכה מסכמים",
      "מפגשי מעקב",
      "איסוף הנתונים הושלם",
    ],
    [],
  );
  const [currentStageIndex, setCurrentStageIndex] = useState(0);
  const [isStagesOpen, setIsStagesOpen] = useState(false);
  const [stageProgressPct, setStageProgressPct] = useState(0);
  const [queryInput, setQueryInput] = useState("");
  const [queryOutput, setQueryOutput] = useState("");
  const [queryMode, setQueryMode] = useState<"sql" | "natural" | null>(null);

  const completedStageIndex = Math.max(currentStageIndex - 1, -1);

  const fallbackStatisticalCards = useMemo<StatisticalCard[]>(
    () => [
      {
        id: "chi-gender",
        title: "חי בריבוע χ2: מגדר",
        description: "התפלגות בנים ובנות בין קבוצת הניסוי והביקורת.",
        phaseLabel: "מבחנים מקדימים",
        unlockStage: 1,
        visualization: "splitBars",
        values: [62, 58, 65, 54],
      },
      {
        id: "chi-neuro",
        title: "חי בריבוע χ2: הפרעות נוירו-התפתחותיות",
        description: "ADHD בלבד לעומת ADHD עם הפרעת למידה ספציפית.",
        phaseLabel: "מבחנים מקדימים",
        unlockStage: 1,
        visualization: "matrix",
        values: [78, 44, 69, 52, 81, 40],
      },
      {
        id: "chi-ses",
        title: "חי בריבוע χ2: מצב סוציו-אקונומי",
        description: "התפלגות משתתפים לפי מצב סוציו-אקונומי בקבוצות המחקר.",
        phaseLabel: "מבחנים מקדימים",
        unlockStage: 1,
        visualization: "splitBars",
        values: [48, 66, 59],
      },
      {
        id: "fidelity-mean",
        title: "נאמנות יישום: ציון ממוצע שאלונים",
        description: "מיצוע טפסי Fidelity of Intervention Scale שמולאו על ידי מתווכים.",
        phaseLabel: "ממצאי יישום ההתערבות",
        unlockStage: 3,
        visualization: "radial",
        values: [84],
      },
      {
        id: "fidelity-pca",
        title: "Principal Component Factor Analysis",
        description: "ניתוח גורמים מרכיבים ראשיים עם רוטציות אורתוגונליות.",
        phaseLabel: "ממצאי יישום ההתערבות",
        unlockStage: 3,
        visualization: "matrix",
        values: [72, 61, 57, 80, 49, 67],
      },
      {
        id: "fidelity-cronbach",
        title: "Cronbach's Alpha",
        description: "בדיקת מהימנות פנימית של פריטי שאלון הנאמנות.",
        phaseLabel: "ממצאי יישום ההתערבות",
        unlockStage: 3,
        visualization: "trend",
        values: [18, 26, 29, 34, 39],
      },
      {
        id: "fidelity-anova",
        title: "ANOVA מדידות חוזרות (Factor x Time)",
        description: "ניתוח אינטראקציה בין גורם לזמן בתהליך היישום.",
        phaseLabel: "ממצאי יישום ההתערבות",
        unlockStage: 3,
        visualization: "twoStateBars",
        values: [63, 76],
      },
      {
        id: "ancova-eeg",
        title: "Two-Ways ANCOVA: מדדי EEG כמותי",
        description:
          "השפעת התערבות על תטא, אלפא, בטא וגמא במנוחה עיניים פקוחות/עצומות, תוך פיקוח על משתני רקע.",
        phaseLabel: "ממצאי המחקר המסכמים",
        unlockStage: 4,
        visualization: "twoStateBars",
        values: [71, 64],
      },
      {
        id: "ancova-behavior",
        title: "Two-Ways ANCOVA: מדדי תפקוד והתנהגות",
        description:
          "זיכרון עבודה חזותי-מרחבי, ויסות עצמי, תסמיני ADHD, מילוי הוראות כתובות ומדדי רגשות.",
        phaseLabel: "ממצאי המחקר המסכמים",
        unlockStage: 4,
        visualization: "splitBars",
        values: [75, 69, 61, 80],
      },
      {
        id: "regression",
        title: "רגרסיה ליניארית",
        description:
          "תרומה דיפרנציאלית של זיכרון עבודה, ויסות עצמי ומדדי EEG לניבוי מילוי הוראות כתובות.",
        phaseLabel: "ממצאי המחקר המסכמים",
        unlockStage: 5,
        visualization: "trend",
        values: [11, 21, 17, 32, 40],
      },
    ],
    [],
  );

  const statisticalCards = useMemo<StatisticalCard[]>(() => {
    const incoming = Array.isArray(pipelineReport?.cards)
      ? pipelineReport?.cards
      : [];

    if (!incoming.length) {
      return fallbackStatisticalCards;
    }

    const allowedViz: VisualizationKind[] = [
      "splitBars",
      "twoStateBars",
      "radial",
      "trend",
      "matrix",
    ];

    return incoming.map((card) => {
      const viz = allowedViz.includes(card.visualization)
        ? card.visualization
        : "splitBars";
      const values = Array.isArray(card.values)
        ? card.values.map((value) => Number(value) || 0)
        : [0];

      return {
        ...card,
        visualization: viz,
        values,
      };
    });
  }, [fallbackStatisticalCards, pipelineReport?.cards]);

  const visibleCards = statisticalCards.filter(
    (card) => completedStageIndex >= card.unlockStage,
  );

  const sesDependentNotes = [
    "מבחן חי בריבוע χ2: מצב סוציו-אקונומי (התפלגות SES בין קבוצת הניסוי לקבוצת הביקורת).",
    "Two-Ways ANCOVA למדדי EEG: מצב סוציו-אקונומי משמש משתנה פיקוח (covariate).",
    "Two-Ways ANCOVA למדדי תפקוד והתנהגות: מצב סוציו-אקונומי משמש משתנה פיקוח (covariate).",
    "רגרסיה ליניארית מסכמת: מצב סוציו-אקונומי נכלל כמשתנה פיקוח במודל הניבוי.",
    "בתיבת חיפוש DB וייצוא: שדה SES מהווה שדה תלוי-ניתוח עבור פילוחים ובקרות סטטיסטיות.",
  ];

  const lockedHints = [
    {
      unlockStage: 1,
      label: "מבחנים סטטיסטיים מקדימים",
      hint: "ייפתח לאחר השלמת שלב איסוף מבחני הערכה מקדימים",
    },
    {
      unlockStage: 3,
      label: "מבחני נאמנות וניתוח יישום ההתערבות",
      hint: "ייפתח לאחר השלמת שלב איסוף מבחני הערכה מסכמים",
    },
    {
      unlockStage: 4,
      label: "מבחני ANCOVA לממצאי המחקר",
      hint: "ייפתח לאחר השלמת שלב מפגשי המעקב",
    },
    {
      unlockStage: 5,
      label: "רגרסיה ליניארית מסכמת",
      hint: "ייפתח לאחר השלמת שלב איסוף הנתונים הושלם",
    },
  ].filter((item) => completedStageIndex < item.unlockStage);

  const handleAdvanceStage = () => {
    if (currentStageIndex >= researchStages.length - 1) {
      setStageProgressPct(100);
      return;
    }

    setStageProgressPct(100);
    setTimeout(() => {
      setCurrentStageIndex((prev) => Math.min(prev + 1, researchStages.length - 1));
      setStageProgressPct(0);
    }, 250);
  };

  const submitSqlQuery = () => {
    const userText = queryInput.trim() || "SELECT * FROM participants LIMIT 25";
    setQueryMode("sql");
    setQueryOutput(
      `פלט דמה (SQL)\n-------------------------\nשאילתה: ${userText}\nסטטוס: התקבל בהצלחה\nזמן עיבוד: 0.41s\nשורות שהוחזרו: 25\nעמודות: participant_id, group, gender, ses, adhd_profile`,
    );
  };

  const submitNaturalLanguageRequest = () => {
    const userText = queryInput.trim() || "הצג סיכום משתתפים לפי קבוצת מחקר";
    setQueryMode("natural");
    setQueryOutput(
      `פלט דמה (שפה טבעית)\n-------------------------\nבקשה: ${userText}\nהבנה: זוהתה בקשת סיכום DB\nפירוש SQL פנימי: SELECT group_name, COUNT(*) ...\nתוצאה: סיכום נתונים מוכן להצגה\nהערה: כעת זהו מוד עיצוב בלבד`,
    );
  };

  return (
    <View style={styles.pageContainer}>
      <ScrollView style={styles.container} contentContainerStyle={styles.scrollContent}>

      <View style={styles.stageCard}>
        <Text style={styles.title}>מחקר: מבט כללי</Text>
        <Text style={styles.subtitle}>
          עודכן: {pipelineReport?.generatedAt ?? analysisSummary?.generatedAt ?? "טרם הופק דוח סטטיסטי"}
        </Text>

        <Text style={styles.progressCardTitle}>סטטוס התקדמות בשלבי המחקר</Text>

        <TouchableOpacity
          activeOpacity={0.85}
          onPress={() => setIsStagesOpen((prev) => !prev)}
          style={styles.stageHeaderButton}
        >
          <Text style={styles.stageHeaderText}>{researchStages[currentStageIndex]}</Text>
          <Text style={styles.stageChevron}>{isStagesOpen ? "▲" : "▼"}</Text>
        </TouchableOpacity>

        {isStagesOpen ? (
          <View style={styles.stageListWrap}>
            {researchStages.map((stage, index) => (
              <TouchableOpacity
                key={stage}
                activeOpacity={0.85}
                onPress={() => {
                  setCurrentStageIndex(index);
                  setStageProgressPct(index === researchStages.length - 1 ? 100 : 0);
                  setIsStagesOpen(false);
                }}
                style={[
                  styles.stageListItem,
                  index === currentStageIndex && styles.stageListItemActive,
                ]}
              >
                <Text
                  style={[
                    styles.stageListItemText,
                    index === currentStageIndex && styles.stageListItemTextActive,
                  ]}
                >
                  {index + 1}. {stage}
                </Text>
              </TouchableOpacity>
            ))}
          </View>
        ) : null}

        <TouchableOpacity
          activeOpacity={0.9}
          onPress={handleAdvanceStage}
          style={styles.progressTrack}
        >
          <View style={[styles.progressFill, { width: `${stageProgressPct}%` }]} />
          <Text style={styles.progressHint}>לחץ על המד כדי לקדם שלב</Text>
        </TouchableOpacity>
      </View>

      <View style={styles.sectionHeaderWrap}>
        <Text style={styles.sectionTitle}>כרטיסי ניתוח סטטיסטי</Text>
        <Text style={styles.sectionSubtitle}>
          מוצגים רק המבחנים עבורם שלב הניסוי הושלם
        </Text>
      </View>

      <View style={styles.sesNoteCard}>
        <Text style={styles.sesNoteTitle}>הערה: תלות במצב סוציו-אקונומי (SES)</Text>
        {sesDependentNotes.map((item, index) => (
          <Text key={`ses-note-${index}`} style={styles.sesNoteLine}>
            {index + 1}. {item}
          </Text>
        ))}
      </View>

      {visibleCards.map((card) => (
        <View key={card.id} style={styles.analysisCard}>
          <View style={styles.analysisCardHeader}>
            <Text style={styles.analysisChip}>{card.phaseLabel}</Text>
            <Text style={styles.analysisTitle}>{card.title}</Text>
          </View>
          <Text style={styles.analysisDescription}>{card.description}</Text>
          <StatisticalMiniViz card={card} />
        </View>
      ))}

      {lockedHints.map((item) => (
        <View key={item.label} style={styles.lockedCard}>
          <Text style={styles.lockedTitle}>{item.label}</Text>
          <Text style={styles.lockedHint}>{item.hint}</Text>
        </View>
      ))}

      {!visibleCards.length ? (
        <View style={styles.emptyWrap}>
          <Text style={styles.emptyTitle}>עדיין אין כרטיסים פתוחים להצגה</Text>
          <Text style={styles.emptySubtitle}>
            קדם שלב במחקר כדי לחשוף ויזואליזציות ניתוח סטטיסטי
          </Text>
        </View>
      ) : null}

      {Array.isArray(pipelineReport?.tests) && pipelineReport.tests.length > 0 ? (
        <View style={styles.coverageSectionCard}>
          <Text style={styles.coverageSectionTitle}>כיסוי נתונים למבחנים סטטיסטיים</Text>
          {pipelineReport.tests.map((test) => (
            <View key={test.id} style={styles.coverageCard}>
              <Text style={styles.coverageTitle}>{test.name}</Text>
              <Text style={styles.coverageLabel}>מידע דרוש:</Text>
              <Text style={styles.coverageLine}>{test.requiredData.join(" | ")}</Text>
              <Text style={styles.coverageLabel}>מידע חסר ב-DB:</Text>
              <Text style={styles.coverageLine}>
                {test.missingInDb.length ? test.missingInDb.join(" | ") : "לא זוהו שדות חסרים למבחן זה"}
              </Text>
              <Text style={styles.coverageLabel}>איסוף יעיל ב-Aggregation Framework:</Text>
              <Text style={styles.coverageLine}>{test.recommendedAggregations.join(" | ")}</Text>
            </View>
          ))}
        </View>
      ) : null}

      <View style={styles.querySectionCard}>
        <Text style={styles.querySectionTitle}>חיפוש מידע מה-DB</Text>

        <View style={styles.queryTopRow}>
          <TextInput
            value={queryInput}
            onChangeText={setQueryInput}
            placeholder="הקלד שאילתה או בקשה..."
            placeholderTextColor="#94a3b8"
            style={styles.queryInput}
            textAlign="right"
          />

          <TouchableOpacity
            activeOpacity={0.9}
            style={styles.queryActionButtonSql}
            onPress={submitSqlQuery}
          >
            <Text style={styles.queryActionButtonText}>שליחת שאילתת SQL</Text>
          </TouchableOpacity>

          <TouchableOpacity
            activeOpacity={0.9}
            style={styles.queryActionButtonNatural}
            onPress={submitNaturalLanguageRequest}
          >
            <Text style={styles.queryActionButtonText}>שליחת בקשה מידע בשפה טבעית</Text>
          </TouchableOpacity>
        </View>

        {queryOutput ? (
          <View style={styles.outputPanel}>
            <View style={styles.outputPanelHeader}>
              <Text style={styles.outputModeChip}>
                {queryMode === "sql" ? "SQL" : "שפה טבעית"}
              </Text>
              <Text style={styles.outputPanelTitle}>חלון פלט</Text>
            </View>
            <Text style={styles.outputPanelText}>{queryOutput}</Text>
          </View>
        ) : null}

        <View style={styles.exportButtonsRow}>
          <TouchableOpacity activeOpacity={0.9} style={styles.exportPrimaryButton}>
            <Text style={styles.exportPrimaryButtonText}>ייצוא הפלט המוצג</Text>
          </TouchableOpacity>
          <TouchableOpacity activeOpacity={0.9} style={styles.exportSecondaryButton}>
            <Text style={styles.exportSecondaryButtonText}>ייצא כל הנתונים</Text>
          </TouchableOpacity>
        </View>
      </View>

      <View style={styles.footerCard}>
        <Text style={styles.footerTitle}>סטטוס צינור נתונים</Text>
        <Text style={styles.footerLine}>
          {pipelineReport
            ? "הדשבורד מחובר ל-Atlas דרך endpoint אגרגציה ומציג נתונים חיים לפי מצב מסד הנתונים."
            : "הערכים בכרטיסים זמניים להמחשה בלבד עד סיום חיבור מלא לשרת."}
        </Text>
      </View>

      </ScrollView>
      <TouchableOpacity
        activeOpacity={0.9}
        onPress={onBackToResearcherHome}
        style={styles.backHomeBottomFixed}
      >
        <Text style={styles.backHomeBottomButtonText}>חזרה למסך הבית של החוקר</Text>
      </TouchableOpacity>
    </View>
  );
};

const styles = StyleSheet.create({
  pageContainer: { flex: 1, paddingBottom: 60 },
  container: { flex: 1, paddingHorizontal: 2 },
  scrollContent: { paddingBottom: 80 },


  stageCard: {
    borderWidth: 1,
    borderColor: "#bfdbfe",
    borderRadius: 16,
    padding: 14,
    marginBottom: 10,
    backgroundColor: "#eff6ff",
  },
  title: { fontSize: 22, fontWeight: "800", color: "#111827", textAlign: "center" },
  subtitle: { marginTop: 4, marginBottom: 12, textAlign: "center", color: "#4b5563" },
  progressCardTitle: {
    fontSize: 16,
    fontWeight: "700",
    color: "#1e3a8a",
    marginBottom: 8,
    textAlign: "right",
  },
  stageHeaderButton: {
    borderWidth: 1,
    borderColor: "#93c5fd",
    borderRadius: 12,
    paddingVertical: 10,
    paddingHorizontal: 12,
    backgroundColor: "#fff",
    flexDirection: "row-reverse",
    alignItems: "center",
    justifyContent: "space-between",
  },
  stageHeaderText: {
    flex: 1,
    textAlign: "right",
    fontWeight: "700",
    color: "#1f2937",
    fontSize: 14,
  },
  stageChevron: {
    fontSize: 12,
    fontWeight: "800",
    color: "#1e40af",
    marginRight: 10,
  },
  stageListWrap: {
    marginTop: 8,
    borderWidth: 1,
    borderColor: "#dbeafe",
    borderRadius: 12,
    backgroundColor: "#fff",
    overflow: "hidden",
  },
  stageListItem: {
    paddingVertical: 10,
    paddingHorizontal: 12,
    borderBottomWidth: 1,
    borderBottomColor: "#eff6ff",
  },
  stageListItemActive: {
    backgroundColor: "#dbeafe",
  },
  stageListItemText: {
    textAlign: "right",
    color: "#374151",
    fontSize: 14,
  },
  stageListItemTextActive: {
    color: "#1e3a8a",
    fontWeight: "800",
  },
  progressTrack: {
    marginTop: 12,
    borderRadius: 999,
    height: 28,
    backgroundColor: "#e5edff",
    position: "relative",
    justifyContent: "center",
    overflow: "hidden",
  },
  progressFill: {
    position: "absolute",
    top: 0,
    left: 0,
    bottom: 0,
    backgroundColor: "#2563eb",
  },
  progressHint: {
    textAlign: "center",
    color: "#0f172a",
    fontWeight: "700",
    fontSize: 12,
  },
  sectionHeaderWrap: {
    marginTop: 2,
    marginBottom: 10,
    alignItems: "flex-end",
  },
  sectionTitle: {
    fontSize: 20,
    fontWeight: "800",
    color: "#0f172a",
  },
  sectionSubtitle: {
    marginTop: 4,
    fontSize: 13,
    color: "#475569",
  },
  sesNoteCard: {
    borderWidth: 1,
    borderColor: "#fcd34d",
    borderRadius: 14,
    backgroundColor: "#fffbeb",
    padding: 12,
    marginBottom: 10,
  },
  sesNoteTitle: {
    textAlign: "right",
    color: "#92400e",
    fontWeight: "800",
    fontSize: 15,
    marginBottom: 6,
  },
  sesNoteLine: {
    textAlign: "right",
    color: "#78350f",
    fontSize: 12,
    lineHeight: 18,
    marginBottom: 3,
  },
  analysisCard: {
    borderWidth: 1,
    borderColor: "#dbeafe",
    borderRadius: 16,
    padding: 12,
    marginBottom: 10,
    backgroundColor: "#ffffff",
  },
  analysisCardHeader: {
    flexDirection: "row-reverse",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 8,
    gap: 8,
  },
  analysisChip: {
    backgroundColor: "#e0ecff",
    color: "#1e3a8a",
    fontSize: 11,
    fontWeight: "700",
    paddingHorizontal: 8,
    paddingVertical: 5,
    borderRadius: 999,
    overflow: "hidden",
  },
  analysisTitle: {
    flex: 1,
    textAlign: "right",
    fontSize: 15,
    fontWeight: "800",
    color: "#1e293b",
  },
  analysisDescription: {
    textAlign: "right",
    color: "#334155",
    fontSize: 13,
    lineHeight: 18,
    marginBottom: 10,
  },
  vizBarRow: {
    gap: 8,
  },
  vizBarTrack: {
    height: 11,
    borderRadius: 999,
    backgroundColor: "#e8efff",
    overflow: "hidden",
  },
  vizBarFillBlue: {
    height: "100%",
    backgroundColor: "#3b82f6",
    borderRadius: 999,
  },
  vizDualWrap: {
    flexDirection: "row-reverse",
    justifyContent: "space-evenly",
    alignItems: "flex-end",
    height: 82,
  },
  vizBarTrackTall: {
    width: 24,
    height: 76,
    borderRadius: 10,
    backgroundColor: "#e8efff",
    justifyContent: "flex-end",
    overflow: "hidden",
  },
  vizBarFillDark: {
    backgroundColor: "#1d4ed8",
    width: "100%",
    borderRadius: 10,
  },
  vizRadialWrap: {
    flexDirection: "row-reverse",
    alignItems: "center",
    justifyContent: "flex-start",
    gap: 10,
  },
  vizRadialOuter: {
    width: 52,
    height: 52,
    borderRadius: 26,
    borderWidth: 6,
    borderColor: "#dbeafe",
    alignItems: "center",
    justifyContent: "center",
  },
  vizRadialInner: {
    width: 38,
    height: 38,
    borderRadius: 19,
    borderWidth: 6,
    borderColor: "transparent",
  },
  vizRadialText: {
    fontSize: 16,
    fontWeight: "800",
    color: "#1e3a8a",
  },
  vizTrendWrap: {
    flexDirection: "row-reverse",
    alignItems: "flex-end",
    height: 56,
  },
  vizTrendPointWrap: {
    flexDirection: "row-reverse",
    alignItems: "center",
  },
  vizTrendPoint: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: "#2563eb",
    position: "relative",
  },
  vizTrendLine: {
    width: 24,
    height: 2,
    backgroundColor: "#93c5fd",
    marginHorizontal: 2,
  },
  vizMatrixWrap: {
    flexDirection: "row-reverse",
    flexWrap: "wrap",
    gap: 8,
  },
  vizMatrixCell: {
    width: 22,
    height: 22,
    borderRadius: 6,
    backgroundColor: "#dbeafe",
  },
  vizMatrixCellMedium: {
    backgroundColor: "#93c5fd",
  },
  vizMatrixCellStrong: {
    backgroundColor: "#2563eb",
  },
  lockedCard: {
    borderWidth: 1,
    borderColor: "#e2e8f0",
    borderRadius: 14,
    borderStyle: "dashed",
    padding: 12,
    marginBottom: 10,
    backgroundColor: "#f8fafc",
  },
  lockedTitle: {
    textAlign: "right",
    color: "#334155",
    fontWeight: "700",
    marginBottom: 4,
  },
  lockedHint: {
    textAlign: "right",
    color: "#64748b",
    fontSize: 12,
  },
  coverageSectionCard: {
    borderWidth: 1,
    borderColor: "#bfdbfe",
    borderRadius: 16,
    backgroundColor: "#f8fbff",
    padding: 12,
    marginBottom: 10,
  },
  coverageSectionTitle: {
    textAlign: "right",
    color: "#1e3a8a",
    fontSize: 18,
    fontWeight: "800",
    marginBottom: 10,
  },
  coverageCard: {
    borderWidth: 1,
    borderColor: "#dbeafe",
    borderRadius: 12,
    backgroundColor: "#ffffff",
    padding: 10,
    marginBottom: 8,
  },
  coverageTitle: {
    textAlign: "right",
    color: "#0f172a",
    fontWeight: "800",
    marginBottom: 6,
  },
  coverageLabel: {
    textAlign: "right",
    color: "#1e3a8a",
    fontWeight: "700",
    fontSize: 12,
    marginBottom: 2,
  },
  coverageLine: {
    textAlign: "right",
    color: "#334155",
    fontSize: 12,
    lineHeight: 18,
    marginBottom: 6,
  },
  emptyWrap: {
    borderRadius: 14,
    backgroundColor: "#eff6ff",
    paddingVertical: 16,
    paddingHorizontal: 12,
    marginBottom: 10,
  },
  emptyTitle: {
    textAlign: "center",
    color: "#1e3a8a",
    fontWeight: "800",
    fontSize: 15,
    marginBottom: 4,
  },
  emptySubtitle: {
    textAlign: "center",
    color: "#334155",
    fontSize: 13,
  },
  querySectionCard: {
    borderWidth: 1,
    borderColor: "#c7d2fe",
    borderRadius: 16,
    backgroundColor: "#f8faff",
    padding: 12,
    marginBottom: 10,
  },
  querySectionTitle: {
    textAlign: "right",
    color: "#1e3a8a",
    fontWeight: "800",
    fontSize: 18,
    marginBottom: 10,
  },
  queryTopRow: {
    flexDirection: "row-reverse",
    alignItems: "stretch",
    gap: 8,
  },
  queryInput: {
    flex: 1,
    minHeight: 44,
    borderWidth: 1,
    borderColor: "#cbd5e1",
    borderRadius: 12,
    paddingHorizontal: 12,
    color: "#0f172a",
    backgroundColor: "#ffffff",
    fontSize: 13,
  },
  queryActionButtonSql: {
    borderRadius: 12,
    paddingHorizontal: 10,
    justifyContent: "center",
    backgroundColor: "#2563eb",
  },
  queryActionButtonNatural: {
    borderRadius: 12,
    paddingHorizontal: 10,
    justifyContent: "center",
    backgroundColor: "#0f766e",
  },
  queryActionButtonText: {
    color: "#ffffff",
    fontSize: 12,
    fontWeight: "800",
    textAlign: "center",
  },
  outputPanel: {
    marginTop: 10,
    borderWidth: 1,
    borderColor: "#dbeafe",
    borderRadius: 12,
    backgroundColor: "#ffffff",
    padding: 10,
  },
  outputPanelHeader: {
    flexDirection: "row-reverse",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 6,
  },
  outputModeChip: {
    backgroundColor: "#dbeafe",
    color: "#1e3a8a",
    fontSize: 11,
    fontWeight: "800",
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 999,
    overflow: "hidden",
  },
  outputPanelTitle: {
    color: "#1f2937",
    fontWeight: "700",
    fontSize: 14,
    textAlign: "right",
  },
  outputPanelText: {
    fontSize: 12,
    lineHeight: 18,
    color: "#334155",
    textAlign: "left",
  },
  exportButtonsRow: {
    marginTop: 10,
    flexDirection: "row-reverse",
    gap: 8,
  },
  exportPrimaryButton: {
    flex: 1,
    backgroundColor: "#1d4ed8",
    borderRadius: 12,
    minHeight: 40,
    justifyContent: "center",
    alignItems: "center",
  },
  exportPrimaryButtonText: {
    color: "#ffffff",
    fontWeight: "800",
    fontSize: 13,
  },
  exportSecondaryButton: {
    flex: 1,
    backgroundColor: "#e2e8f0",
    borderRadius: 12,
    minHeight: 40,
    justifyContent: "center",
    alignItems: "center",
  },
  exportSecondaryButtonText: {
    color: "#1e293b",
    fontWeight: "800",
    fontSize: 13,
  },
  footerCard: {
    borderWidth: 1,
    borderColor: "#dbeafe",
    borderRadius: 14,
    backgroundColor: "#f8fbff",
    padding: 12,
    marginBottom: 10,
  },
  footerTitle: {
    textAlign: "right",
    color: "#1e3a8a",
    fontWeight: "800",
    marginBottom: 6,
  },
  footerLine: {
    textAlign: "right",
    color: "#334155",
    fontSize: 13,
    lineHeight: 18,
  },
  backHomeBottomButton: {
    borderRadius: 14,
    borderWidth: 1,
    borderColor: "#1d4ed8",
    backgroundColor: "#eef4ff",
    minHeight: 42,
    justifyContent: "center",
    alignItems: "center",
  },
  backHomeBottomFixed: {
    position: "absolute",
    bottom: 10,
    left: 0,
    right: 0,
    marginHorizontal: 16,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: "#1d4ed8",
    backgroundColor: "#eef4ff",
    minHeight: 42,
    justifyContent: "center",
    alignItems: "center",
  },
  backHomeBottomButtonText: {
    color: "#1e3a8a",
    fontSize: 14,
    fontWeight: "800",
  },
});
