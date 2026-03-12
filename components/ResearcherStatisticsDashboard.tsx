import React, { useMemo, useState } from "react";
import {
  Alert,
  Animated,
  Image,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import Constants from "expo-constants";
import { RESEARCH_PROGRESS_TARGETS } from "../constants";
import { ExerciseMetrics, User } from "../types";
import { AppHeader } from "./DashboardLayout";

const stepsIcon = require("../assets/images/steps.png");

const getApiBaseUrl = () => {
  const envBase = process.env.EXPO_PUBLIC_API_BASE_URL;
  if (envBase) return envBase;
  const hostUri = Constants.expoConfig?.hostUri;
  const host = hostUri?.split(":")[0];
  if (host) return `http://${host}:4000`;
  return Platform.OS === "android"
    ? "http://10.0.2.2:4000"
    : "http://localhost:4000";
};

const API_BASE_URL = getApiBaseUrl();

const MONGO_UPLOAD_COLLECTIONS = [
  "FWI-exercises",
  "FWI-statistics",
  "avatars",
  "exercises",
  "experiment-progress",
  "mediationSessions",
  "participantMediationLinks",
  "participants",
  "sessions",
  "statistics",
  "systemUsers",
  "users",
] as const;

const MONGO_EXPORT_COLLECTIONS = [
  "FWI-exercises",
  "FWI-statistics",
  "avatars",
  "exercises",
  "mediationSessions",
  "participantMediationLinks",
  "participants",
  "sessions",
  "statistics",
  "systemUsers",
  "users",
] as const;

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

type PipelineReport = {
  generatedAt?: string;
  counts?: {
    participantsTotal?: number;
    statisticsDocuments?: number;
    participantsWithStatistics?: number;
  };
  stageProgress?: {
    recruitmentParticipants?: {
      current?: number;
      target?: number;
      progressPct?: number;
      hasIssue?: boolean;
      mediatorsCount?: number;
    };
    preFwiCollection?: {
      current?: number;
      target?: number;
      progressPct?: number;
      hasIssue?: boolean;
    };
    interventionSessionProgress?: {
      current?: number;
      target?: number;
      progressPct?: number;
      hasIssue?: boolean;
    };
    postFwiCollection?: {
      current?: number;
      target?: number;
      progressPct?: number;
      hasIssue?: boolean;
    };
    analysisCollected?: {
      current?: number;
      target?: number;
      progressPct?: number;
      hasIssue?: boolean;
    };
  };
  cards?: StatisticalCard[];
  chiSquareConfig?: {
    alpha?: number;
  };
  chiSquareTests?: {
    id: string;
    title: string;
    hypothesis: string;
    alpha: number;
    status: "ok" | "error";
    errorMessage?: string | null;
    statistic?: number | null;
    criticalValue?: number | null;
    df?: number | null;
    pValue?: number | null;
  }[];
  pretests?: {
    genderByGroup?: Array<{ group: number | string; category: number | string; count: number }>;
    neuroByGroup?: Array<{ group: number | string; category: number | string; count: number }>;
    sesByGroup?: Array<{ group: number | string; category: number | string; count: number }>;
  };
  laggingSessionParticipants?: Array<{
    participantId?: string;
    fullName?: string;
    subgroup?: number;
    currentSession?: number;
    maxSessionInGroup?: number;
  }>;
  fidelityIntervention?: {
    sampleSize?: number;
    completeSampleSize?: number;
    itemCount?: number;
    overallMean?: number | null;
    cronbachAlpha?: number | null;
    meanByQuestion?: Array<{
      questionIndex?: number;
      mean?: number;
      stdDev?: number;
      count?: number;
      distribution?: Array<{
        score?: number;
        count?: number;
        pct?: number;
      }>;
    }>;
    pca?: {
      status?: "ok" | "error";
      note?: string;
      sampleSize?: number;
      itemCount?: number;
      componentCount?: number;
      eigenValues?: number[];
      explainedVariancePct?: number[];
      cumulativeVariancePct?: number[];
      rotatedLoadings?: Array<{
        questionIndex?: number;
        loadings?: number[];
        communality?: number;
        uniqueness?: number;
      }>;
    };
    anova?: {
      status?: "ok" | "error";
      note?: string;
      subjects?: number;
      componentCount?: number;
      timeLabels?: [string, string];
      cellMeans?: Array<{
        timeLabel?: string;
        factorMeans?: number[];
      }>;
      effects?: {
        time?: {
          df1?: number;
          df2?: number;
          fValue?: number;
          partialEtaSquared?: number;
        };
        factor?: {
          df1?: number;
          df2?: number;
          fValue?: number;
          partialEtaSquared?: number;
        };
        interaction?: {
          df1?: number;
          df2?: number;
          fValue?: number;
          partialEtaSquared?: number;
        };
      };
    };
  };
};

type DashboardRefreshPayload = {
  pipelineReport?: PipelineReport | null;
  analysisSummary?: AnalysisSummary | null;
};

interface ResearcherStatisticsDashboardProps {
  user: User;
  participants: User[];
  metricsByParticipant: Record<string, ExerciseMetrics[]>;
  onExecuteSqlQuery: (
    sql: string,
  ) => Promise<{ rowCount?: number; rows?: Array<Record<string, unknown>> }>;
  onExportCollection: (
    collectionName: string,
  ) => Promise<{
    collectionName: string;
    rowCount?: number;
    rows?: Array<Record<string, unknown>>;
  }>;
  onUploadJsonToCollection: (
    collectionName: string,
    payload: Record<string, unknown> | Record<string, unknown>[],
  ) => Promise<{ insertedCount?: number }>;
  analysisSummary?: AnalysisSummary;
  pipelineReport?: PipelineReport | null;
  onRefreshDashboardData?: () => Promise<DashboardRefreshPayload>;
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

const clampPct = (value: number) => {
  if (!Number.isFinite(value)) return 0;
  return Math.max(0, Math.min(100, Math.round(value)));
};

const formatNum = (value: number | null | undefined, digits = 2) => {
  if (!Number.isFinite(Number(value))) return "-";
  return Number(value).toFixed(digits);
};

const loadingCellColor = (value: number) => {
  const intensity = Math.min(1, Math.abs(value));
  if (value >= 0) {
    return `rgba(37, 99, 235, ${0.1 + intensity * 0.5})`;
  }
  return `rgba(239, 68, 68, ${0.1 + intensity * 0.5})`;
};

const formatProgressHint = (
  parameterName: string,
  current: number,
  target: number,
  isComplete: boolean,
) => {
  const cta = isComplete ? "לחץ להמשך" : "לחץ לדילוג";
  return `${parameterName}: ${current}/${target} (${cta})`;
};

const formatGeneratedAt = (isoDate?: string) => {
  if (!isoDate) return "טרם הופק דוח סטטיסטי";

  const parsed = new Date(isoDate);
  if (Number.isNaN(parsed.getTime())) return "טרם הופק דוח סטטיסטי";

  const pad = (value: number) => String(value).padStart(2, "0");
  return `${pad(parsed.getHours())}:${pad(parsed.getMinutes())} ${pad(parsed.getDate())}/${pad(parsed.getMonth() + 1)}/${parsed.getFullYear()}`;
};

type ChiSquareTestResult = {
  id: string;
  title: string;
  hypothesis: string;
  alpha: number;
  status: "ok" | "error";
  errorMessage?: string | null;
  statistic?: number | null;
  criticalValue?: number | null;
  df?: number | null;
  pValue?: number | null;
  plotUrl?: string | null;
};

type StackedBarSegment = {
  value: number;
  color: string;
};

type StackedBarColumn = {
  label: string;
  segments: StackedBarSegment[];
};

const SES_STACK_SEGMENTS = 4;
const SES_STACK_COLORS = ["#22c55e", "#3b82f6", "#f59e0b", "#ef4444"];

const clampStackPercent = (value: number) => {
  if (!Number.isFinite(value)) return 0;
  return Math.max(0, Math.min(100, value));
};

const normalizeParts = (parts: number[]) => {
  const safe = parts.map((value) => (Number.isFinite(value) ? Math.max(0, value) : 0));
  const total = safe.reduce((sum, value) => sum + value, 0);
  if (total <= 0) {
    if (!safe.length) return [];
    const even = 100 / safe.length;
    return safe.map(() => even);
  }
  return safe.map((value) => (value / total) * 100);
};

const flattenGroupCategoryRows = (
  rows?: Array<{ group: number | string; category: number | string; count: number }>,
) => {
  const out: Record<string, Record<string, number>> = {};
  (rows ?? []).forEach((row) => {
    const groupKey = String(row.group);
    const categoryKey = String(row.category);
    if (!out[groupKey]) out[groupKey] = {};
    out[groupKey][categoryKey] = Number(row.count ?? 0);
  });
  return out;
};

const TopMatrixStackedChart: React.FC<{ title: string; columns: StackedBarColumn[] }> = ({
  title,
  columns,
}) => {
  return (
    <View style={styles.topMatrixChartWrap}>
      <Text style={styles.topMatrixChartTitle}>{title}</Text>
      <View style={styles.topMatrixBarsRow}>
        {columns.map((column) => (
          <View key={column.label} style={styles.topMatrixColumnWrap}>
            <View style={styles.topMatrixBarTrack}>
              {column.segments.map((segment, idx) => (
                <View
                  key={`${column.label}-${idx}`}
                  style={[
                    styles.topMatrixBarSegment,
                    {
                      height: `${clampStackPercent(segment.value)}%`,
                      backgroundColor: segment.color,
                    },
                  ]}
                />
              ))}
            </View>
            <Text style={styles.topMatrixColumnLabel}>{column.label}</Text>
          </View>
        ))}
      </View>
    </View>
  );
};

const ChiSquarePlotCard: React.FC<{ test: ChiSquareTestResult }> = ({ test }) => {

  if (test.status !== "ok") {
    return (
      <View style={styles.chiCard}>
        <Text style={styles.chiTitle}>{test.title}</Text>
        <Text style={styles.chiHypothesis}>{test.hypothesis}</Text>
        <Text style={styles.chiErrorText}>{test.errorMessage ?? "אין מספיק נתונים להרצת המבחן"}</Text>
      </View>
    );
  }

  const statistic = Number(test.statistic ?? 0);
  const criticalValue = Number(test.criticalValue ?? 0);
  const df = Number(test.df ?? 1);
  const pValue = Number(test.pValue ?? 1);
  const alpha = Number(test.alpha ?? 0.05);
  const shouldReject = statistic >= criticalValue || pValue <= alpha;
  const conclusion = shouldReject
    ? "מסקנה: דוחים את H0 - קיימים הבדלים מובהקים בין הקבוצות"
    : "מסקנה: לא דוחים את H0 - לא נמצא הבדל מובהק בין הקבוצות";

  return (
    <View style={styles.chiCard}>
      {test.plotUrl ? (
        <Image
          source={{ uri: `${API_BASE_URL}${test.plotUrl}` }}
          style={{ width: "100%", height: 300 }}
          resizeMode="contain"
        />
      ) : (
        <View style={styles.chiPlotWrap}>
          <Text style={{ textAlign: "center", color: "#64748b", marginTop: 40 }}>הגרף אינו זמין כעת</Text>
        </View>
      )}
      <Text style={styles.chiMetaText}>{test.title}</Text>
      <Text style={styles.chiMetaText}>{test.hypothesis}</Text>
      <Text style={styles.chiMetaText}>
        α={alpha.toFixed(2)} | χ²={statistic.toFixed(4)} | critical={criticalValue.toFixed(4)} | df={df} | p={pValue.toFixed(6)}
      </Text>
      <Text style={styles.chiConclusionText}>{conclusion}</Text>
    </View>
  );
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
> = ({
  user,
  participants,
  onExecuteSqlQuery,
  onExportCollection,
  onUploadJsonToCollection,
  analysisSummary,
  pipelineReport,
  onRefreshDashboardData,
  onBackToResearcherHome,
}) => {
  const researchStages = useMemo(
    () => [
      "גיוס משתתפים",
      "איסוף מבחני FWI מקדימים",
      "מספר מפגש ביישום המחקר",
      "איסוף מבחני FWI מסכמים",
      // "מפגשי מעקב", TODO
      // "ניתוח הנתונים שנאספו", TODO
    ],
    [],
  );
  const [currentStageIndex, setCurrentStageIndex] = useState(0);
  const [isStagesOpen, setIsStagesOpen] = useState(false);
  const [stageProgressPct, setStageProgressPct] = useState(0);
  const [queryInput, setQueryInput] = useState("");
  const [queryOutput, setQueryOutput] = useState("");
  const [queryMode, setQueryMode] = useState<"sql" | "natural" | null>(null);
  const [hasQueryInteraction, setHasQueryInteraction] = useState(false);
  const [isCollectionsOpen, setIsCollectionsOpen] = useState(false);
  const [isExportCollectionsOpen, setIsExportCollectionsOpen] = useState(false);
  const [isExportingCollection, setIsExportingCollection] = useState(false);
  const [exportStatusText, setExportStatusText] = useState("");
  const [isUploadingJson, setIsUploadingJson] = useState(false);
  const [uploadStatusText, setUploadStatusText] = useState("");
  const [isRefreshingDashboard, setIsRefreshingDashboard] = useState(false);
  const [refreshStatusText, setRefreshStatusText] = useState("");
  const [livePipelineReport, setLivePipelineReport] = useState<
    PipelineReport | null | undefined
  >(undefined);
  const [liveAnalysisSummary, setLiveAnalysisSummary] = useState<
    AnalysisSummary | null | undefined
  >(undefined);
  const [naturalButtonShake] = useState(new Animated.Value(0));

  const activePipelineReport =
    livePipelineReport === undefined ? pipelineReport : livePipelineReport;
  const activeAnalysisSummary =
    liveAnalysisSummary === undefined ? analysisSummary : (liveAnalysisSummary ?? undefined);
  const formattedGeneratedAt = formatGeneratedAt(
    activePipelineReport?.generatedAt ?? activeAnalysisSummary?.generatedAt,
  );

  const completedStageIndex = Math.max(currentStageIndex - 1, -1);

  const stageProgressMeta = useMemo(() => {
    const recruitmentCurrent = Number(
      activePipelineReport?.stageProgress?.recruitmentParticipants?.current ??
        activePipelineReport?.counts?.participantsTotal ??
        participants.length,
    );
    const recruitmentTarget = Number(
      activePipelineReport?.stageProgress?.recruitmentParticipants?.target ??
        RESEARCH_PROGRESS_TARGETS.recruitmentParticipants,
    );
    const recruitmentPctFromServer = Number(
      activePipelineReport?.stageProgress?.recruitmentParticipants?.progressPct,
    );
    const recruitmentPct = Number.isFinite(recruitmentPctFromServer)
      ? clampPct(recruitmentPctFromServer)
      : clampPct((recruitmentCurrent / Math.max(recruitmentTarget, 1)) * 100);
    const recruitmentIssue = Boolean(
      activePipelineReport?.stageProgress?.recruitmentParticipants?.hasIssue,
    );
    const preFwiCurrent = Number(
      activePipelineReport?.stageProgress?.preFwiCollection?.current ?? 0,
    );
    const preFwiTarget = Number(
      activePipelineReport?.stageProgress?.preFwiCollection?.target ?? recruitmentCurrent,
    );
    const preFwiPct = clampPct(
      Number.isFinite(Number(activePipelineReport?.stageProgress?.preFwiCollection?.progressPct))
        ? Number(activePipelineReport?.stageProgress?.preFwiCollection?.progressPct)
        : (preFwiCurrent / Math.max(preFwiTarget, 1)) * 100,
    );
    const preFwiIssue = Boolean(
      activePipelineReport?.stageProgress?.preFwiCollection?.hasIssue,
    );

    const sessionCurrent = Number(
      activePipelineReport?.stageProgress?.interventionSessionProgress?.current ?? 0,
    );
    const sessionTarget = Number(
      activePipelineReport?.stageProgress?.interventionSessionProgress?.target ??
        RESEARCH_PROGRESS_TARGETS.interventionSessionMax,
    );
    const sessionPct = clampPct(
      Number.isFinite(
        Number(activePipelineReport?.stageProgress?.interventionSessionProgress?.progressPct),
      )
        ? Number(activePipelineReport?.stageProgress?.interventionSessionProgress?.progressPct)
        : (sessionCurrent / Math.max(sessionTarget, 1)) * 100,
    );
    const sessionIssue = Boolean(
      activePipelineReport?.stageProgress?.interventionSessionProgress?.hasIssue,
    );

    const postFwiCurrent = Number(
      activePipelineReport?.stageProgress?.postFwiCollection?.current ?? 0,
    );
    const postFwiTarget = Number(
      activePipelineReport?.stageProgress?.postFwiCollection?.target ?? recruitmentCurrent,
    );
    const postFwiPct = clampPct(
      Number.isFinite(Number(activePipelineReport?.stageProgress?.postFwiCollection?.progressPct))
        ? Number(activePipelineReport?.stageProgress?.postFwiCollection?.progressPct)
        : (postFwiCurrent / Math.max(postFwiTarget, 1)) * 100,
    );
    const postFwiIssue = Boolean(
      activePipelineReport?.stageProgress?.postFwiCollection?.hasIssue,
    );

    if (currentStageIndex === 0) {
      return {
        usesDynamicProgress: true,
        isFinalStage: false,
        progressPct: recruitmentPct,
        hasIssue: recruitmentIssue,
        hintText: formatProgressHint(
          "מספר משתתפים",
          recruitmentCurrent,
          recruitmentTarget,
          recruitmentPct >= 100,
        ),
      };
    }

    if (currentStageIndex === 1) {
      return {
        usesDynamicProgress: true,
        isFinalStage: false,
        progressPct: preFwiPct,
        hasIssue: preFwiIssue,
        hintText: formatProgressHint(
          "מבחני FWI מקדימים",
          preFwiCurrent,
          preFwiTarget,
          preFwiPct >= 100,
        ),
      };
    }

    if (currentStageIndex === 2) {
      return {
        usesDynamicProgress: true,
        isFinalStage: false,
        progressPct: sessionPct,
        hasIssue: sessionIssue,
        hintText: formatProgressHint(
          "מספר מפגש מקסימלי",
          sessionCurrent,
          sessionTarget,
          sessionPct >= 100,
        ),
      };
    }

    if (currentStageIndex === 3) {
      return {
        usesDynamicProgress: true,
        isFinalStage: false,
        progressPct: postFwiPct,
        hasIssue: postFwiIssue,
        hintText: formatProgressHint(
          "מבחני FWI מסכמים",
          postFwiCurrent,
          postFwiTarget,
          postFwiPct >= 100,
        ),
      };
    }

    if (currentStageIndex === researchStages.length - 1) {
      return {
        usesDynamicProgress: true,
        isFinalStage: true,
        progressPct: 100,
        hasIssue: false,
        hintText: "כל הדרישות הושלמו",
      };
    }

    return {
      usesDynamicProgress: false,
      isFinalStage: false,
      progressPct: stageProgressPct,
      hasIssue: false,
      hintText: formatProgressHint(
        "התקדמות שלב",
        clampPct(stageProgressPct),
        100,
        stageProgressPct >= 100,
      ),
    };
  }, [
    currentStageIndex,
    researchStages.length,
    participants.length,
    activePipelineReport?.counts?.participantsTotal,
    activePipelineReport?.stageProgress?.analysisCollected?.current,
    activePipelineReport?.stageProgress?.analysisCollected?.hasIssue,
    activePipelineReport?.stageProgress?.analysisCollected?.progressPct,
    activePipelineReport?.stageProgress?.analysisCollected?.target,
    activePipelineReport?.stageProgress?.interventionSessionProgress?.current,
    activePipelineReport?.stageProgress?.interventionSessionProgress?.hasIssue,
    activePipelineReport?.stageProgress?.interventionSessionProgress?.progressPct,
    activePipelineReport?.stageProgress?.interventionSessionProgress?.target,
    activePipelineReport?.stageProgress?.postFwiCollection?.current,
    activePipelineReport?.stageProgress?.postFwiCollection?.hasIssue,
    activePipelineReport?.stageProgress?.postFwiCollection?.progressPct,
    activePipelineReport?.stageProgress?.postFwiCollection?.target,
    activePipelineReport?.stageProgress?.preFwiCollection?.current,
    activePipelineReport?.stageProgress?.preFwiCollection?.hasIssue,
    activePipelineReport?.stageProgress?.preFwiCollection?.progressPct,
    activePipelineReport?.stageProgress?.preFwiCollection?.target,
    activePipelineReport?.stageProgress?.recruitmentParticipants?.current,
    activePipelineReport?.stageProgress?.recruitmentParticipants?.hasIssue,
    activePipelineReport?.stageProgress?.recruitmentParticipants?.progressPct,
    activePipelineReport?.stageProgress?.recruitmentParticipants?.target,
    stageProgressPct,
  ]);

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
    const incoming = Array.isArray(activePipelineReport?.cards)
      ? activePipelineReport?.cards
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
  }, [fallbackStatisticalCards, activePipelineReport?.cards]);

  const visibleCards = statisticalCards
    .filter((card) => completedStageIndex >= card.unlockStage)
    .sort((a, b) => a.unlockStage - b.unlockStage);
  const visibleCardsWithoutChi = visibleCards.filter(
    (card) => card.id !== "chi-gender" && card.id !== "chi-neuro" && card.id !== "chi-ses",
  );

  const chiSquareAlpha = Number(activePipelineReport?.chiSquareConfig?.alpha ?? 0.05);
  const chiSquareTests = Array.isArray(activePipelineReport?.chiSquareTests)
    ? activePipelineReport.chiSquareTests
    : [];

  const chiGenderCard = statisticalCards.find((card) => card.id === "chi-gender");
  const chiNeuroCard = statisticalCards.find((card) => card.id === "chi-neuro");
  const chiSesCard = statisticalCards.find((card) => card.id === "chi-ses");

  const topRowCharts = useMemo(() => {
    const genderMap = flattenGroupCategoryRows(activePipelineReport?.pretests?.genderByGroup);
    const neuroMap = flattenGroupCategoryRows(activePipelineReport?.pretests?.neuroByGroup);
    const sesMap = flattenGroupCategoryRows(activePipelineReport?.pretests?.sesByGroup);

    const g0MaleRaw = Number(genderMap["0"]?.["1"] ?? 0);
    const g0FemaleRaw = Number(genderMap["0"]?.["2"] ?? 0);
    const g1MaleRaw = Number(genderMap["1"]?.["1"] ?? 0);
    const g1FemaleRaw = Number(genderMap["1"]?.["2"] ?? 0);

    const genderFromCard = chiGenderCard?.values ?? [];
    const g0MaleFallback = Number(genderFromCard[0] ?? 0);
    const g0FemaleFallback = Number(genderFromCard[1] ?? 0);
    const g1MaleFallback = Number(genderFromCard[2] ?? 0);
    const g1FemaleFallback = Number(genderFromCard[3] ?? 0);

    const [g0MalePct, g0FemalePct] = normalizeParts([
      g0MaleRaw + g0FemaleRaw > 0 ? g0MaleRaw : g0MaleFallback,
      g0MaleRaw + g0FemaleRaw > 0 ? g0FemaleRaw : g0FemaleFallback,
    ]);
    const [g1MalePct, g1FemalePct] = normalizeParts([
      g1MaleRaw + g1FemaleRaw > 0 ? g1MaleRaw : g1MaleFallback,
      g1MaleRaw + g1FemaleRaw > 0 ? g1FemaleRaw : g1FemaleFallback,
    ]);

    const n0AdhdOnlyRaw = Number(neuroMap["0"]?.ADHD_ONLY ?? 0);
    const n0AdditionalRaw = Number(neuroMap["0"]?.HAS_NON_ADHD ?? 0);
    const n1AdhdOnlyRaw = Number(neuroMap["1"]?.ADHD_ONLY ?? 0);
    const n1AdditionalRaw = Number(neuroMap["1"]?.HAS_NON_ADHD ?? 0);

    const neuroFromCard = chiNeuroCard?.values ?? [];
    const n0AdhdOnlyFallback = Number(neuroFromCard[0] ?? 0);
    const n0AdditionalFallback = Number(neuroFromCard[1] ?? 0);
    const n1AdhdOnlyFallback = Number(neuroFromCard[2] ?? 0);
    const n1AdditionalFallback = Number(neuroFromCard[3] ?? 0);

    const [n0AdditionalPct, n0AdhdOnlyPct] = normalizeParts([
      n0AdhdOnlyRaw + n0AdditionalRaw > 0 ? n0AdditionalRaw : n0AdditionalFallback,
      n0AdhdOnlyRaw + n0AdditionalRaw > 0 ? n0AdhdOnlyRaw : n0AdhdOnlyFallback,
    ]);
    const [n1AdditionalPct, n1AdhdOnlyPct] = normalizeParts([
      n1AdhdOnlyRaw + n1AdditionalRaw > 0 ? n1AdditionalRaw : n1AdditionalFallback,
      n1AdhdOnlyRaw + n1AdditionalRaw > 0 ? n1AdhdOnlyRaw : n1AdhdOnlyFallback,
    ]);

    const sesCategories = Object.keys({
      ...(sesMap["0"] ?? {}),
      ...(sesMap["1"] ?? {}),
    })
      .filter((key) => key !== "MISSING")
      .sort((a, b) => Number(a) - Number(b));

    const sesCategoryKeys =
      sesCategories.length > 0
        ? sesCategories.slice(0, SES_STACK_SEGMENTS)
        : Array.from({ length: SES_STACK_SEGMENTS }, (_, idx) => String(idx + 1));

    const sesGroupParts = (groupKey: "0" | "1") => {
      const fromRows = sesCategoryKeys.map((category) => Number(sesMap[groupKey]?.[category] ?? 0));
      const rowsTotal = fromRows.reduce((sum, value) => sum + value, 0);
      if (rowsTotal > 0) {
        return normalizeParts(fromRows);
      }

      const fromCard = (chiSesCard?.values ?? []).slice(0, SES_STACK_SEGMENTS);
      const padded = [...fromCard];
      while (padded.length < SES_STACK_SEGMENTS) padded.push(0);
      return normalizeParts(padded);
    };

    const sesControl = sesGroupParts("0");
    const sesResearch = sesGroupParts("1");

    return [
      {
        key: "gender",
        title: "התפלגות מגדר לפי קבוצה",
        columns: [
          {
            label: "קבוצת המחקר",
            // bottom = boys (blue-green), top = girls (red-orange)
            segments: [
              { value: g1MalePct, color: "#14b8a6" },
              { value: g1FemalePct, color: "#f97316" },
            ],
          },
          {
            label: "קבוצת הביקורת",
            segments: [
              { value: g0MalePct, color: "#14b8a6" },
              { value: g0FemalePct, color: "#f97316" },
            ],
          },
        ],
      },
      {
        key: "neuro",
        title: "אבחנות נוירו-התפתחותיות",
        columns: [
          {
            label: "קבוצת המחקר",
            // bottom = additional diagnoses (purple), top = ADHD only (yellow)
            segments: [
              { value: n1AdditionalPct, color: "#7c3aed" },
              { value: n1AdhdOnlyPct, color: "#eab308" },
            ],
          },
          {
            label: "קבוצת הביקורת",
            segments: [
              { value: n0AdditionalPct, color: "#7c3aed" },
              { value: n0AdhdOnlyPct, color: "#eab308" },
            ],
          },
        ],
      },
      {
        key: "ses",
        title: "מצב סוציואקונומי",
        columns: [
          {
            label: "קבוצת המחקר",
            segments: sesResearch.map((value, idx) => ({
              value,
              color: SES_STACK_COLORS[idx % SES_STACK_COLORS.length],
            })),
          },
          {
            label: "קבוצת הביקורת",
            segments: sesControl.map((value, idx) => ({
              value,
              color: SES_STACK_COLORS[idx % SES_STACK_COLORS.length],
            })),
          },
        ],
      },
    ];
  }, [
    activePipelineReport?.pretests?.genderByGroup,
    activePipelineReport?.pretests?.neuroByGroup,
    activePipelineReport?.pretests?.sesByGroup,
    chiGenderCard?.values,
    chiNeuroCard?.values,
    chiSesCard?.values,
  ]);

  const laggingSessionParticipants = useMemo(
    () =>
      Array.isArray(activePipelineReport?.laggingSessionParticipants)
        ? activePipelineReport.laggingSessionParticipants
        : [],
    [activePipelineReport?.laggingSessionParticipants],
  );

  const fidelityIntervention = activePipelineReport?.fidelityIntervention;
  const fidelityQuestionMeans = useMemo(
    () =>
      Array.isArray(fidelityIntervention?.meanByQuestion)
        ? fidelityIntervention.meanByQuestion
        : [],
    [fidelityIntervention?.meanByQuestion],
  );
  const fidelityPca = fidelityIntervention?.pca;
  const fidelityAnova = fidelityIntervention?.anova;
  const fidelityPcaComponentCount = Math.max(
    0,
    Number(fidelityPca?.componentCount ?? 0),
  );
  const fidelityTopStdQuestions = [...fidelityQuestionMeans]
    .sort((a, b) => Number(b.stdDev ?? 0) - Number(a.stdDev ?? 0))
    .slice(0, 3);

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
  ]
    .filter((item) => completedStageIndex < item.unlockStage)
    .sort((a, b) => a.unlockStage - b.unlockStage);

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

  const showPopupError = (message: string) => {
    if (Platform.OS === "web" && typeof window !== "undefined") {
      window.alert(message);
      return;
    }
    Alert.alert("שגיאה", message);
  };

  const shakeNaturalButton = () => {
    Animated.sequence([
      Animated.timing(naturalButtonShake, {
        toValue: 1,
        duration: 55,
        useNativeDriver: true,
      }),
      Animated.timing(naturalButtonShake, {
        toValue: -1,
        duration: 55,
        useNativeDriver: true,
      }),
      Animated.timing(naturalButtonShake, {
        toValue: 1,
        duration: 55,
        useNativeDriver: true,
      }),
      Animated.timing(naturalButtonShake, {
        toValue: -1,
        duration: 55,
        useNativeDriver: true,
      }),
      Animated.timing(naturalButtonShake, {
        toValue: 0,
        duration: 55,
        useNativeDriver: true,
      }),
    ]).start();
  };

  const validateSingleSqlQuery = (sql: string) => {
    const trimmed = sql.trim();
    if (!trimmed) {
      return "יש להזין שאילתת SQL";
    }

    const semicolonCount = (trimmed.match(/;/g) || []).length;
    if (semicolonCount > 1 || (semicolonCount === 1 && !trimmed.endsWith(";"))) {
      return "מותרת שאילתת SQL אחת בלבד";
    }

    const normalized = trimmed.endsWith(";")
      ? trimmed.slice(0, -1).trim()
      : trimmed;
    const sqlRegex =
      /^select\s+.+\s+from\s+[a-zA-Z0-9_.-]+(?:\s+where\s+.+)?(?:\s+limit\s+\d+)?$/i;

    if (!sqlRegex.test(normalized)) {
      return "תחביר SQL לא תקין. יש להשתמש בפורמט SELECT ... FROM ...";
    }

    return null;
  };

  const submitSqlQuery = async () => {
    const userText = queryInput.trim() || "SELECT * FROM participants LIMIT 25";
    const validationError = validateSingleSqlQuery(userText);
    if (validationError) {
      showPopupError(validationError);
      shakeNaturalButton();
      return;
    }

    setQueryMode("sql");
    setHasQueryInteraction(true);
    setQueryOutput("מריץ שאילתה...");

    try {
      const startedAt = Date.now();
      const result = await onExecuteSqlQuery(userText);
      const elapsed = ((Date.now() - startedAt) / 1000).toFixed(2);
      const rows = Array.isArray(result?.rows) ? result.rows : [];
      const firstRow = rows[0] && typeof rows[0] === "object" ? rows[0] : null;
      const columns = firstRow ? Object.keys(firstRow).join(", ") : "-";

      setQueryOutput(
        `פלט SQL\n-------------------------\nשאילתה: ${userText}\nסטטוס: התקבל בהצלחה\nזמן עיבוד: ${elapsed}s\nשורות שהוחזרו: ${Number(result?.rowCount ?? rows.length)}\nעמודות: ${columns}`,
      );
    } catch (error) {
      const message = error instanceof Error ? error.message : "הרצת SQL נכשלה";
      setQueryOutput(`שגיאה בהרצת SQL: ${message}`);
      showPopupError(message);
    }
  };

  const submitNaturalLanguageRequest = () => {
    const userText = queryInput.trim() || "הצג סיכום משתתפים לפי קבוצת מחקר";
    setQueryMode("natural");
    setHasQueryInteraction(true);
    setQueryOutput(
      `פלט דמה (שפה טבעית)\n-------------------------\nבקשה: ${userText}\nהבנה: זוהתה בקשת סיכום DB\nפירוש SQL פנימי: SELECT group_name, COUNT(*) ...\nתוצאה: סיכום נתונים מוכן להצגה\nהערה: כעת זהו מוד עיצוב בלבד`,
    );
  };

  const openCollectionMenu = () => {
    if (isCollectionsOpen) {
      setIsCollectionsOpen(false);
      return;
    }
    setUploadStatusText("");
    setIsCollectionsOpen(true);
  };

  const openExportCollectionMenu = () => {
    if (isExportCollectionsOpen) {
      setIsExportCollectionsOpen(false);
      return;
    }
    setExportStatusText("");
    setIsExportCollectionsOpen(true);
  };

  const exportMongoCollection = async (collectionName: string) => {
    if (isExportingCollection) {
      return;
    }

    setIsExportingCollection(true);
    setExportStatusText(`מייצא את ${collectionName}...`);
    setIsExportCollectionsOpen(false);

    try {
      const result = await onExportCollection(collectionName);
      const rows = Array.isArray(result?.rows) ? result.rows : [];
      const rowCount = Number(result?.rowCount ?? rows.length);
      const now = new Date();
      const pad = (value: number) => String(value).padStart(2, "0");
      const timestamp = `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}_${pad(now.getHours())}-${pad(now.getMinutes())}-${pad(now.getSeconds())}`;
      const fileName = `${collectionName}-${timestamp}.json`;

      if (Platform.OS === "web" && typeof window !== "undefined") {
        const payload = JSON.stringify(rows, null, 2);
        const blob = new Blob([payload], { type: "application/json;charset=utf-8" });
        const objectUrl = window.URL.createObjectURL(blob);
        const anchor = document.createElement("a");
        anchor.href = objectUrl;
        anchor.download = fileName;
        document.body.appendChild(anchor);
        anchor.click();
        document.body.removeChild(anchor);
        window.URL.revokeObjectURL(objectUrl);
      } else {
        setExportStatusText("ייצוא קובץ ישיר נתמך כרגע רק ב-Web");
        return;
      }

      setExportStatusText(`הייצוא הושלם: ${rowCount} רשומות ירדו מתוך ${collectionName}`);
    } catch (error) {
      setExportStatusText(
        `ייצוא נכשל: ${error instanceof Error ? error.message : "תקלה לא ידועה"}`,
      );
    } finally {
      setIsExportingCollection(false);
    }
  };

  const chooseJsonAndUpload = (collectionName: string) => {
    if (Platform.OS !== "web" || typeof document === "undefined") {
      setUploadStatusText("העלאת קובץ נתמכת כרגע רק ב-Web");
      return;
    }

    const input = document.createElement("input");
    input.type = "file";
    input.accept = ".json,application/json";

    input.onchange = async () => {
      const file = input.files?.[0];
      if (!file) return;

      if (!file.name.toLowerCase().endsWith(".json")) {
        setUploadStatusText("ניתן להעלות רק קובץ JSON");
        return;
      }

      setIsUploadingJson(true);
      setUploadStatusText(`מעלה ל-${collectionName}...`);
      setIsCollectionsOpen(false);

      try {
        const rawText = await file.text();
        const parsed = JSON.parse(rawText) as
          | Record<string, unknown>
          | Record<string, unknown>[];

        const uploadResult = await onUploadJsonToCollection(collectionName, parsed);
        const insertedCount = Number(uploadResult?.insertedCount ?? 0);
        setUploadStatusText(
          `העלאה הושלמה: ${insertedCount} מסמכים נוספו ל-${collectionName}`,
        );
      } catch (error) {
        setUploadStatusText(
          `העלאה נכשלה: ${error instanceof Error ? error.message : "תקלה לא ידועה"}`,
        );
      } finally {
        setIsUploadingJson(false);
      }
    };

    input.click();
  };

  const refreshDashboardNow = async () => {
    if (!onRefreshDashboardData || isRefreshingDashboard) {
      return;
    }

    setIsRefreshingDashboard(true);
    setRefreshStatusText("");

    try {
      const refreshed = await onRefreshDashboardData();
      if (Object.prototype.hasOwnProperty.call(refreshed, "pipelineReport")) {
        setLivePipelineReport(refreshed.pipelineReport ?? null);
      }
      if (Object.prototype.hasOwnProperty.call(refreshed, "analysisSummary")) {
        setLiveAnalysisSummary(refreshed.analysisSummary ?? null);
      }
      setRefreshStatusText("הנתונים עודכנו מהשרת");
    } catch (error) {
      const message =
        error instanceof Error ? error.message : "רענון הנתונים נכשל";
      setRefreshStatusText(`שגיאה ברענון: ${message}`);
      showPopupError(message);
    } finally {
      setIsRefreshingDashboard(false);
    }
  };

  return (
    <View style={styles.pageContainer}>
      <AppHeader
        title="מחקר: מבט כללי"
        user={user}
        roleLabel="חוקר"
        roleIcon={stepsIcon}
        backgroundColor="#2563EB"
        onHome={onBackToResearcherHome}
        onBack={onBackToResearcherHome}
      />
      <ScrollView style={styles.container} contentContainerStyle={styles.scrollContent}>

      <View style={styles.stageCard}>
        <View style={styles.progressHeaderRow}>
          <Text style={styles.progressCardTitle}>סטטוס התקדמות בשלבי המחקר</Text>
          <View style={styles.updatedRow}>
            <Text style={styles.subtitle}>עודכן: {formattedGeneratedAt}</Text>
            <TouchableOpacity
              activeOpacity={0.9}
              onPress={refreshDashboardNow}
              disabled={!onRefreshDashboardData || isRefreshingDashboard}
              style={[
                styles.refreshNowButton,
                (!onRefreshDashboardData || isRefreshingDashboard) &&
                  styles.refreshNowButtonDisabled,
              ]}
            >
              <Text style={styles.refreshNowButtonText}>
                {isRefreshingDashboard ? "מעדכן..." : "עדכן כעת"}
              </Text>
            </TouchableOpacity>
          </View>
        </View>
        {refreshStatusText ? (
          <Text style={styles.refreshStatusText}>{refreshStatusText}</Text>
        ) : null}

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
          onPress={stageProgressMeta.isFinalStage ? undefined : handleAdvanceStage}
          disabled={stageProgressMeta.isFinalStage}
          style={[
            styles.progressTrack,
            stageProgressMeta.usesDynamicProgress && styles.progressTrackDynamic,
            stageProgressMeta.isFinalStage && styles.progressTrackFinal,
            stageProgressMeta.hasIssue && styles.progressTrackIssue,
          ]}
        >
          {stageProgressMeta.usesDynamicProgress &&
          !stageProgressMeta.hasIssue &&
          !stageProgressMeta.isFinalStage ? (
            <View
              style={[
                styles.progressFillDynamic,
                { width: `${stageProgressMeta.progressPct}%` },
              ]}
            />
          ) : (
            <View style={[styles.progressFill, { width: `${stageProgressMeta.progressPct}%` }]} />
          )}
          <Text
            style={[
              styles.progressHint,
              stageProgressMeta.hasIssue && styles.progressHintIssue,
            ]}
          >
            {stageProgressMeta.hasIssue
              ? "זוהתה תקלה בהתקדמות השלב"
              : stageProgressMeta.hintText}
          </Text>
        </TouchableOpacity>

        {/* {currentStageIndex === 0 ? ( 
          <Text style={styles.mediatorsCountText}>
            מספר המתווכים: {Number(activePipelineReport?.stageProgress?.recruitmentParticipants?.mediatorsCount ?? 0)}
          </Text>
        ) : null} */}
      </View>

      {currentStageIndex === 0 ? (
          <View style={styles.mediatorsInfoCard}>
            <Text style={styles.sectionSubtitle}>
            - מספר המתווכים במערכת: {Number(activePipelineReport?.stageProgress?.recruitmentParticipants?.mediatorsCount ?? 0)}
          </Text>
            <Text style={styles.sectionSubtitle}>- טרם נאספו נתונים לנתח</Text>
        </View>
      ) : null}

      {currentStageIndex !== 0 ? (
      currentStageIndex === 1 ? (
      <>
      <View style={styles.sectionHeaderWrap}>
        <Text style={styles.sectionTitle}>ניתוחי נתונים מגיוס המשתתפים - מבחני χ² לאיזון מאפייני בסיס</Text>
        <Text style={styles.sectionSubtitle}>
          שלב איסוף מבחני FWI מקדימים | רמת מובהקות α={chiSquareAlpha.toFixed(2)}
        </Text>
      </View>

      {chiSquareTests.length ? (
        <View style={styles.chiMatrixCard}>
          <View style={styles.chiMatrixRow}>
            {topRowCharts.map((chart) => (
              <View key={`chi-top-${chart.key}`} style={styles.chiMatrixCellTop}>
                <TopMatrixStackedChart title={chart.title} columns={chart.columns} />
              </View>
            ))}
          </View>

          <View style={styles.chiMatrixRow}>
            {chiSquareTests.slice(0, 3).map((test) => (
              <View key={`chi-bottom-${test.id}`} style={styles.chiMatrixCellBottom}>
                <ChiSquarePlotCard test={test} />
              </View>
            ))}
          </View>
        </View>
      ) : (
        <View style={styles.emptyWrap}>
          <Text style={styles.emptyTitle}>אין תוצאות זמינות למבחני χ²</Text>
          <Text style={styles.emptySubtitle}>נדרש להריץ את צינור הניתוח לפני הצגה</Text>
        </View>
      )}
      </>
      ) : (
      currentStageIndex === 2 ? (
      stageProgressMeta.hasIssue ? (
      <View style={styles.laggingParticipantsCard}>
        <Text style={styles.laggingParticipantsTitle}>
          רשימת משתתפים שטרם השלימו מפגש בקבוצה שלהם:
        </Text>
        {laggingSessionParticipants.length ? (
          laggingSessionParticipants.map((participant, index) => (
            <Text
              key={`${participant.participantId ?? participant.fullName ?? "lag"}-${index}`}
              style={styles.laggingParticipantsLine}
            >
              {`${participant.fullName ?? "ללא שם"} מקבוצה ${participant.subgroup ?? "-"}`}
            </Text>
          ))
        ) : (
          <Text style={styles.laggingParticipantsEmptyText}>
            לא נמצאו משתתפים בפיגור ביחס לקבוצה
          </Text>
        )}
      </View>
      ) : (
      <View style={styles.sessionStageMessageCard}>
        <Text style={styles.sessionStageMessageText}>
          אין ניתוחים סטטיסטים לבצע על מבחני FWI המקדימים
        </Text>
      </View>
      )
      ) : (
      currentStageIndex === 3 ? (
      <>
      <View style={styles.sectionHeaderWrap}>
        <Text style={styles.sectionTitle}>ניתוחי יישום המחקר</Text>
        <Text style={styles.sectionSubtitle}>
          שלב איסוף מבחני FWI מסכמים | מקור: collection statistics (statisticType=fidelity-intervention)
        </Text>
      </View>

      <View style={styles.analysisCard}>
        <Text style={styles.analysisDescription}>
          כל שאלה מוצגת בסקאלה 1-5 לפי ממוצע התשובות בפועל.
        </Text>
        {fidelityQuestionMeans.length ? (
          fidelityQuestionMeans.map((item) => {
            const mean = Number(item.mean ?? 0);
            const widthPct = Math.max(0, Math.min(100, (mean / 5) * 100));
            return (
              <View key={`fidelity-mean-${item.questionIndex}`} style={styles.fidelityMeanRow}>
                <Text style={styles.fidelityMeanValue}>{formatNum(mean, 2)}</Text>
                <View style={styles.fidelityMeanTrack}>
                  <View style={[styles.fidelityMeanFill, { width: `${widthPct}%` }]} />
                </View>
                <Text style={styles.fidelityMeanLabel}>שאלה {item.questionIndex ?? "-"}</Text>
              </View>
            );
          })
        ) : (
          <Text style={styles.emptySubtitle}>אין נתוני Fidelity להצגת ממוצעים</Text>
        )}
      </View>

      <View style={styles.analysisCard}>
        <View style={styles.analysisCardHeader}>
          <Text style={styles.analysisTitle}>PCA עם רוטציה אורתוגונלית (Varimax)</Text>
        </View>
        <Text style={styles.analysisDescription}>Heatmap של מקדמי טעינה מסובבים (Rotated Loadings)</Text>
        {fidelityPca?.status === "ok" && Array.isArray(fidelityPca.rotatedLoadings) ? (
          <View style={styles.fidelityPcaWrap}>
            <Text style={styles.fidelityMetaLine}>
              n={Number(fidelityPca.sampleSize ?? 0)} | פריטים={Number(fidelityPca.itemCount ?? 0)} | גורמים={fidelityPcaComponentCount}
            </Text>
            <View style={styles.fidelityHeatHeaderRow}>
              <Text style={styles.fidelityHeatLabelCell}>פריט</Text>
              {Array.from({ length: fidelityPcaComponentCount }, (_, idx) => (
                <Text key={`fidelity-comp-head-${idx}`} style={styles.fidelityHeatComponentCell}>
                  F{idx + 1}
                </Text>
              ))}
            </View>
            {fidelityPca.rotatedLoadings.map((row) => (
              <View key={`fidelity-loading-${row.questionIndex}`} style={styles.fidelityHeatDataRow}>
                <Text style={styles.fidelityHeatLabelCell}>ש{row.questionIndex ?? "-"}</Text>
                {(row.loadings ?? []).slice(0, fidelityPcaComponentCount).map((value, idx) => (
                  <View
                    key={`fidelity-loading-cell-${row.questionIndex}-${idx}`}
                    style={[
                      styles.fidelityHeatValueCell,
                      { backgroundColor: loadingCellColor(Number(value ?? 0)) },
                    ]}
                  >
                    <Text style={styles.fidelityHeatValueText}>{formatNum(Number(value ?? 0), 2)}</Text>
                  </View>
                ))}
              </View>
            ))}
          </View>
        ) : (
          <Text style={styles.emptySubtitle}>{fidelityPca?.note ?? "אין מספיק נתונים להרצת PCA"}</Text>
        )}
        </View>
          <View style={styles.analysisCard}>
            <View style={styles.analysisCardHeader}>
              <Text style={styles.analysisTitle}>מהימנות ויציבות מענה (Cronbach's Alpha)</Text>
            </View>
            <Text style={styles.analysisDescription}>
              מדד מהימנות פנימית לשאלון, לצד איתור פריטים עם שונות גבוהה בין משיבים.
            </Text>
            <Text style={styles.fidelityMetaLine}>
              α={formatNum(fidelityIntervention?.cronbachAlpha, 3)} | ממוצע כללי={formatNum(fidelityIntervention?.overallMean, 2)} / 5
            </Text>
            <Text style={styles.fidelityMetaLine}>
              טפסים תקינים: {Number(fidelityIntervention?.sampleSize ?? 0)} | טפסים מלאים ל-PCA: {Number(fidelityIntervention?.completeSampleSize ?? 0)}
            </Text>
            {fidelityTopStdQuestions.length ? (
              <View style={styles.fidelityTopVarWrap}>
                {fidelityTopStdQuestions.map((item) => (
                  <Text
                    key={`fidelity-var-${item.questionIndex}`}
                    style={styles.fidelityTopVarLine}
                  >
                    שאלה {item.questionIndex ?? "-"}: סטיית תקן {formatNum(item.stdDev, 2)}
                  </Text>
                ))}
              </View>
            ) : null}

            <View style={styles.fidelityAnovaWrap}>
                          <Text style={styles.analysisTitle}>ANOVA מדידות חוזרות: גורם × זמן</Text>
              {fidelityAnova?.status === "ok" ? (
                <>
                  <Text style={styles.fidelityMetaLine}>
                    נבדקים: {Number(fidelityAnova.subjects ?? 0)} | גורמים: {Number(fidelityAnova.componentCount ?? 0)}
                  </Text>

                  {Array.isArray(fidelityAnova.cellMeans)
                    ? fidelityAnova.cellMeans.map((row) => (
                        <View key={`anova-time-${row.timeLabel ?? "t"}`} style={styles.fidelityAnovaRow}>
                          <Text style={styles.fidelityAnovaTimeLabel}>{row.timeLabel ?? "זמן"}</Text>
                          <View style={styles.fidelityAnovaFactorsRow}>
                            {(row.factorMeans ?? []).map((mean, idx) => {
                              const scaled = Math.max(0, Math.min(100, ((Number(mean) + 2.5) / 5) * 100));
                              return (
                                <View key={`anova-factor-${row.timeLabel ?? "t"}-${idx}`} style={styles.fidelityAnovaFactorItem}>
                                  <Text style={styles.fidelityAnovaFactorLabel}>F{idx + 1}</Text>
                                  <View style={styles.fidelityAnovaFactorTrack}>
                                    <View style={[styles.fidelityAnovaFactorFill, { width: `${scaled}%` }]} />
                                  </View>
                                  <Text style={styles.fidelityAnovaFactorValue}>{formatNum(mean, 2)}</Text>
                                </View>
                              );
                            })}
                          </View>
                        </View>
                      ))
                    : null}

                  <Text style={styles.fidelityAnovaEffectLine}>
                    זמן: F({Number(fidelityAnova.effects?.time?.df1 ?? 0)}, {Number(fidelityAnova.effects?.time?.df2 ?? 0)})={formatNum(fidelityAnova.effects?.time?.fValue, 3)}, ηp²={formatNum(fidelityAnova.effects?.time?.partialEtaSquared, 3)}
                  </Text>
                  <Text style={styles.fidelityAnovaEffectLine}>
                    גורם: F({Number(fidelityAnova.effects?.factor?.df1 ?? 0)}, {Number(fidelityAnova.effects?.factor?.df2 ?? 0)})={formatNum(fidelityAnova.effects?.factor?.fValue, 3)}, ηp²={formatNum(fidelityAnova.effects?.factor?.partialEtaSquared, 3)}
                  </Text>
                  <Text style={styles.fidelityAnovaEffectLine}>
                    אינטראקציה זמן×גורם: F({Number(fidelityAnova.effects?.interaction?.df1 ?? 0)}, {Number(fidelityAnova.effects?.interaction?.df2 ?? 0)})={formatNum(fidelityAnova.effects?.interaction?.fValue, 3)}, ηp²={formatNum(fidelityAnova.effects?.interaction?.partialEtaSquared, 3)}
                  </Text>
                </>
              ) : (
                <Text style={styles.emptySubtitle}>{fidelityAnova?.note ?? "אין מספיק נתונים להרצת ANOVA"}</Text>
              )}
            </View>
          </View>
      </>
      ) : (
      <>
      <View style={styles.sectionHeaderWrap}>
        <Text style={styles.sectionTitle}>כרטיסי ניתוח סטטיסטי</Text>
        <Text style={styles.sectionSubtitle}>
          מוצגים רק המבחנים עבורם שלב הניסוי הושלם
        </Text>
      </View>

      {/* <View style={styles.sesNoteCard}>
        <Text style={styles.sesNoteTitle}>הערה: תלות במצב סוציו-אקונומי (SES)</Text>
        {sesDependentNotes.map((item, index) => (
          <Text key={`ses-note-${index}`} style={styles.sesNoteLine}>
            {index + 1}. {item}
          </Text>
        ))}
      </View> */}

      {visibleCardsWithoutChi.map((card) => (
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

      </>
      )
      )
      )
      ) : null}

        <View style={styles.querySectionCard}>
          <Text style={styles.querySectionTitle}>גישה לבסיס הנתונים</Text>

          {/* <View style={styles.queryTopRow}>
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

            <Animated.View
              style={{
                transform: [
                  {
                    translateX: naturalButtonShake.interpolate({
                      inputRange: [-1, 1],
                      outputRange: [-8, 8],
                    }),
                  },
                ],
              }}
            >
              <TouchableOpacity
                activeOpacity={0.9}
                style={styles.queryActionButtonNatural}
                onPress={submitNaturalLanguageRequest}
              >
                <Text style={styles.queryActionButtonText}>ניסוח בקשת מידע בשפה טבעית</Text>
              </TouchableOpacity>
            </Animated.View>
          </View> */}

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
            {/* <TouchableOpacity activeOpacity={0.9} style={styles.exportPrimaryButton}>
              <Text style={styles.exportPrimaryButtonText}>ייצוא הפלט המוצג</Text>
            </TouchableOpacity> */}
            <TouchableOpacity
              activeOpacity={0.9}
              style={styles.exportSecondaryButton}
              onPress={openExportCollectionMenu}
              disabled={isExportingCollection}
            >
              <Text style={styles.exportSecondaryButtonText}>
                {isExportingCollection
                  ? "מייצא..."
                  : "ייצא טבלה מבסיס הנתונים"}
              </Text>
            </TouchableOpacity>
          </View>

          {isExportCollectionsOpen ? (
            <View style={styles.mongoCollectionsPanel}>
              {MONGO_EXPORT_COLLECTIONS.map((collectionName) => (
                <TouchableOpacity
                  key={`export-${collectionName}`}
                  activeOpacity={0.85}
                  onPress={() => {
                    void exportMongoCollection(collectionName);
                  }}
                  style={styles.mongoCollectionItem}
                >
                  <Text style={styles.mongoCollectionItemText}>{collectionName}</Text>
                </TouchableOpacity>
              ))}
            </View>
          ) : null}

          {exportStatusText ? (
            <Text style={styles.mongoUploadStatusText}>{exportStatusText}</Text>
          ) : null}

          <View style={styles.mongoUploadWrap}>
            <TouchableOpacity
              activeOpacity={0.9}
              onPress={openCollectionMenu}
              style={styles.mongoUploadButton}
              disabled={isUploadingJson}
            >
              <Text style={styles.mongoUploadButtonText}>
                {isUploadingJson
                  ? "מעלה JSON..."
                  : "העלאת מידע לבסיס הנתונים (בפורמט JSON)"}
              </Text>
            </TouchableOpacity>

            {isCollectionsOpen ? (
              <View style={styles.mongoCollectionsPanel}>
                {MONGO_UPLOAD_COLLECTIONS.length ? (
                  MONGO_UPLOAD_COLLECTIONS.map((collectionName) => (
                    <TouchableOpacity
                      key={collectionName}
                      activeOpacity={0.85}
                      onPress={() => chooseJsonAndUpload(collectionName)}
                      style={styles.mongoCollectionItem}
                    >
                      <Text style={styles.mongoCollectionItemText}>{collectionName}</Text>
                    </TouchableOpacity>
                  ))
                ) : (
                  <Text style={styles.mongoEmptyCollectionsText}>
                    לא נמצאו collections במסד הנתונים
                  </Text>
                )}
              </View>
            ) : null}

            {uploadStatusText ? (
              <Text style={styles.mongoUploadStatusText}>{uploadStatusText}</Text>
            ) : null}
          </View>
        </View>

      {hasQueryInteraction ? (
      <View style={styles.footerCard}>
        <Text style={styles.footerTitle}>סטטוס צינור נתונים</Text>
        <Text style={styles.footerLine}>
          {activePipelineReport
            ? "הדשבורד מחובר ל-Atlas דרך endpoint אגרגציה ומציג נתונים חיים לפי מצב מסד הנתונים."
            : "הערכים בכרטיסים זמניים להמחשה בלבד עד סיום חיבור מלא לשרת."}
        </Text>
      </View>
      ) : null}

      </ScrollView>
      {/* <TouchableOpacity
        activeOpacity={0.9}
        onPress={onBackToResearcherHome}
        style={styles.backHomeBottomFixed}
      >
        <Text style={styles.backHomeBottomButtonText}>חזרה למסך הבית</Text>
      </TouchableOpacity> */}
    </View>
  );
};

const styles = StyleSheet.create({
  pageContainer: { flex: 1 },
  container: { flex: 1 },
  scrollContent: { paddingHorizontal: 8, paddingBottom: 80 },


  stageCard: {
    borderWidth: 1,
    borderColor: "#bfdbfe",
    borderRadius: 16,
    padding: 14,
    marginBottom: 10,
    backgroundColor: "#eff6ff",
  },
  progressHeaderRow: {
    flexDirection: "row-reverse",
    justifyContent: "space-between",
    alignItems: "center",
    gap: 10,
    marginBottom: 8,
  },
  updatedRow: {
    flexDirection: "row-reverse",
    justifyContent: "flex-start",
    alignItems: "center",
    gap: 10,
  },
  subtitle: { marginTop: 0, marginBottom: 0, textAlign: "left", color: "#4b5563" },
  refreshNowButton: {
    borderRadius: 10,
    minHeight: 34,
    paddingHorizontal: 12,
    justifyContent: "center",
    alignItems: "center",
    backgroundColor: "#1d4ed8",
  },
  refreshNowButtonDisabled: {
    backgroundColor: "#93c5fd",
  },
  refreshNowButtonText: {
    color: "#ffffff",
    fontSize: 12,
    fontWeight: "800",
  },
  refreshStatusText: {
    marginTop: 2,
    marginBottom: 6,
    textAlign: "right",
    color: "#334155",
    fontSize: 12,
  },
  progressCardTitle: {
    fontSize: 16,
    fontWeight: "700",
    color: "#1e3a8a",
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
  progressTrackDynamic: {
    backgroundColor: "#eaf7ec",
  },
  progressTrackIssue: {
    backgroundColor: "#ef4444",
  },
  progressTrackFinal: {
    backgroundColor: "#d1d5db",
  },
  progressFill: {
    position: "absolute",
    top: 0,
    left: 0,
    bottom: 0,
    backgroundColor: "#2563eb",
  },
  progressFillDynamic: {
    position: "absolute",
    top: 0,
    right: 0,
    bottom: 0,
    backgroundColor: "#16a34a",
  },
  progressHint: {
    textAlign: "center",
    writingDirection: "rtl",
    color: "#0f172a",
    fontWeight: "700",
    fontSize: 12,
  },
  progressHintIssue: {
    color: "#ffffff",
  },
  laggingParticipantsCard: {
    marginTop: 0,
    marginBottom: 10,
    borderWidth: 1,
    borderColor: "#fecaca",
    borderRadius: 12,
    backgroundColor: "#fff1f2",
    padding: 10,
  },
  laggingParticipantsTitle: {
    textAlign: "right",
    color: "#991b1b",
    fontWeight: "800",
    marginBottom: 6,
  },
  laggingParticipantsLine: {
    textAlign: "right",
    color: "#7f1d1d",
    fontSize: 13,
    lineHeight: 18,
    marginBottom: 4,
  },
  laggingParticipantsEmptyText: {
    textAlign: "right",
    color: "#7f1d1d",
    fontSize: 12,
  },
  mediatorsInfoCard: {
    marginTop: 0,
    marginBottom: 10,
    borderWidth: 1,
    borderColor: "#bfdbfe",
    borderRadius: 14,
    backgroundColor: "#f8fbff",
    paddingVertical: 14,
    paddingHorizontal: 12,
  },
  sessionStageMessageCard: {
    borderWidth: 1,
    borderColor: "#dbeafe",
    borderRadius: 14,
    backgroundColor: "#f8fafc",
    paddingVertical: 18,
    paddingHorizontal: 14,
    marginBottom: 10,
  },
  sessionStageMessageText: {
    textAlign: "center",
    color: "#1e3a8a",
    fontWeight: "700",
    fontSize: 15,
  },
  chiCard: {
    borderWidth: 0,
    borderRadius: 0,
    padding: 0,
    marginBottom: 0,
    backgroundColor: "transparent",
  },
  chiTitle: {
    textAlign: "right",
    color: "#0f172a",
    fontWeight: "800",
    fontSize: 15,
    marginBottom: 6,
  },
  chiHypothesis: {
    textAlign: "right",
    color: "#334155",
    fontSize: 12,
    lineHeight: 18,
    marginBottom: 6,
  },
  chiMetaText: {
    textAlign: "right",
    alignSelf: "stretch",
    color: "#0f172a",
    fontSize: 12,
    fontWeight: "400",
    marginTop: 6,
  },
  chiConclusionText: {
    textAlign: "right",
    alignSelf: "stretch",
    color: "#0f172a",
    fontSize: 13,
    fontWeight: "800",
    marginTop: 8,
  },
  chiMatrixCard: {
    borderWidth: 1,
    borderColor: "#dbeafe",
    borderRadius: 16,
    backgroundColor: "#ffffff",
    padding: 12,
    marginBottom: 10,
  },
  chiMatrixRow: {
    flexDirection: "row-reverse",
    gap: 12,
  },
  chiMatrixCellTop: {
    flex: 1,
    minHeight: 220,
    justifyContent: "flex-start",
    alignItems: "stretch",
    backgroundColor: "transparent",
  },
  chiMatrixCellBottom: {
    flex: 1,
    backgroundColor: "transparent",
  },
  chiMatrixPlaceholderText: {
    textAlign: "center",
    color: "#64748b",
    fontSize: 12,
  },
  topMatrixChartWrap: {
    borderWidth: 0,
    backgroundColor: "transparent",
    alignItems: "stretch",
  },
  topMatrixChartTitle: {
    textAlign: "right",
    color: "#0f172a",
    fontSize: 12,
    fontWeight: "700",
    marginBottom: 8,
  },
  topMatrixBarsRow: {
    flexDirection: "row-reverse",
    justifyContent: "space-around",
    alignItems: "flex-end",
    minHeight: 176,
    paddingHorizontal: 4,
  },
  topMatrixColumnWrap: {
    alignItems: "center",
    width: "42%",
  },
  topMatrixBarTrack: {
    width: 42,
    height: 140,
    borderRadius: 8,
    backgroundColor: "#f1f5f9",
    overflow: "hidden",
    justifyContent: "flex-end",
    borderWidth: 1,
    borderColor: "#dbeafe",
  },
  topMatrixBarSegment: {
    width: "100%",
  },
  topMatrixColumnLabel: {
    marginTop: 6,
    textAlign: "center",
    color: "#334155",
    fontSize: 11,
    lineHeight: 14,
  },
  chiPlotWrap: {
    height: 160,
    borderWidth: 1,
    borderColor: "#cbd5e1",
    borderRadius: 10,
    backgroundColor: "#f8fafc",
    paddingHorizontal: 6,
    paddingTop: 6,
    paddingBottom: 2,
    position: "relative",
    overflow: "hidden",
  },
  chiBarsRow: {
    flex: 1,
    flexDirection: "row",
    alignItems: "flex-end",
  },
  chiBar: {
    flex: 1,
    marginHorizontal: 0,
    backgroundColor: "rgba(105, 179, 162, 0.8)",
    borderTopWidth: 1.5,
    borderTopColor: "#e9ecef",
  },
  chiRefLine: {
    position: "absolute",
    top: 6,
    bottom: 2,
    borderLeftWidth: 2,
  },
  chiCriticalLine: {
    borderLeftColor: "#ef4444",
    borderStyle: "dashed",
  },
  chiStatisticLine: {
    borderLeftColor: "#64748b",
    borderStyle: "dashed",
  },
  chiLegendRow: {
    marginTop: 8,
    gap: 2,
  },
  chiLegendItem: {
    textAlign: "right",
    color: "#475569",
    fontSize: 11,
  },
  chiErrorText: {
    textAlign: "right",
    color: "#b91c1c",
    fontWeight: "700",
    fontSize: 13,
  },
  mediatorsCountText: {
    marginTop: 8,
    textAlign: "right",
    writingDirection: "rtl",
    color: "#1f2937",
    fontSize: 13,
    fontWeight: "700",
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
  fidelityMeanRow: {
    flexDirection: "row-reverse",
    alignItems: "center",
    gap: 8,
    marginBottom: 6,
  },
  fidelityMeanLabel: {
    width: 62,
    textAlign: "right",
    color: "#1f2937",
    fontSize: 12,
    fontWeight: "700",
  },
  fidelityMeanTrack: {
    flex: 1,
    height: 12,
    borderRadius: 999,
    backgroundColor: "#e2e8f0",
    overflow: "hidden",
  },
  fidelityMeanFill: {
    height: "100%",
    backgroundColor: "#2563eb",
    borderRadius: 999,
  },
  fidelityMeanValue: {
    width: 46,
    textAlign: "left",
    color: "#0f172a",
    fontSize: 12,
    fontWeight: "700",
  },
  fidelityPcaWrap: {
    borderWidth: 1,
    borderColor: "#dbeafe",
    borderRadius: 10,
    padding: 8,
    backgroundColor: "#f8fbff",
  },
  fidelityMetaLine: {
    textAlign: "right",
    color: "#334155",
    fontSize: 12,
    marginBottom: 6,
  },
  fidelityHeatHeaderRow: {
    flexDirection: "row-reverse",
    alignItems: "center",
    marginBottom: 4,
    gap: 4,
  },
  fidelityHeatDataRow: {
    flexDirection: "row-reverse",
    alignItems: "center",
    marginBottom: 4,
    gap: 4,
  },
  fidelityHeatLabelCell: {
    width: 46,
    textAlign: "center",
    color: "#1e293b",
    fontSize: 11,
    fontWeight: "800",
  },
  fidelityHeatComponentCell: {
    flex: 1,
    textAlign: "center",
    color: "#1e3a8a",
    fontSize: 11,
    fontWeight: "800",
  },
  fidelityHeatValueCell: {
    flex: 1,
    minHeight: 24,
    borderRadius: 6,
    justifyContent: "center",
    alignItems: "center",
    borderWidth: 1,
    borderColor: "#dbeafe",
  },
  fidelityHeatValueText: {
    color: "#0f172a",
    fontSize: 11,
    fontWeight: "700",
  },
  fidelityTopVarWrap: {
    marginTop: 4,
    borderTopWidth: 1,
    borderTopColor: "#dbeafe",
    paddingTop: 8,
  },
  fidelityTopVarLine: {
    textAlign: "right",
    color: "#1e293b",
    fontSize: 12,
    marginBottom: 3,
  },
  fidelityAnovaWrap: {
    marginTop: 10,
    borderTopWidth: 1,
    borderTopColor: "#dbeafe",
    paddingTop: 8,
  },
  fidelityAnovaTitle: {
    textAlign: "right",
    color: "#1e3a8a",
    fontSize: 14,
    fontWeight: "800",
    marginBottom: 6,
  },
  fidelityAnovaRow: {
    marginBottom: 8,
  },
  fidelityAnovaTimeLabel: {
    textAlign: "right",
    color: "#334155",
    fontWeight: "700",
    marginBottom: 4,
  },
  fidelityAnovaFactorsRow: {
    gap: 6,
  },
  fidelityAnovaFactorItem: {
    flexDirection: "row-reverse",
    alignItems: "center",
    gap: 8,
  },
  fidelityAnovaFactorLabel: {
    width: 32,
    textAlign: "right",
    color: "#0f172a",
    fontSize: 12,
    fontWeight: "700",
  },
  fidelityAnovaFactorTrack: {
    flex: 1,
    height: 10,
    borderRadius: 999,
    backgroundColor: "#e2e8f0",
    overflow: "hidden",
  },
  fidelityAnovaFactorFill: {
    height: "100%",
    backgroundColor: "#0ea5e9",
    borderRadius: 999,
  },
  fidelityAnovaFactorValue: {
    width: 48,
    textAlign: "left",
    color: "#0f172a",
    fontSize: 12,
    fontWeight: "700",
  },
  fidelityAnovaEffectLine: {
    textAlign: "right",
    color: "#1e293b",
    fontSize: 12,
    marginBottom: 3,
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
    writingDirection: "rtl",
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
    alignItems: "center",
    minHeight: 40,
    backgroundColor: "#2563eb",
  },
  queryActionButtonNatural: {
    borderRadius: 12,
    paddingHorizontal: 10,
    justifyContent: "center",
    alignItems: "center",
    minHeight: 45,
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
  mongoUploadWrap: {
    marginTop: 10,
  },
  mongoUploadButton: {
    borderRadius: 12,
    borderWidth: 1,
    borderColor: "#0f766e",
    backgroundColor: "#ecfeff",
    minHeight: 42,
    justifyContent: "center",
    alignItems: "center",
    paddingHorizontal: 12,
  },
  mongoUploadButtonText: {
    color: "#000000",
    fontWeight: "800",
    fontSize: 13,
  },
  mongoCollectionsPanel: {
    marginTop: 8,
    borderWidth: 1,
    borderColor: "#bae6fd",
    borderRadius: 12,
    backgroundColor: "#ffffff",
    overflow: "hidden",
  },
  mongoCollectionItem: {
    paddingVertical: 10,
    paddingHorizontal: 12,
    borderBottomWidth: 1,
    borderBottomColor: "#e0f2fe",
  },
  mongoCollectionItemText: {
    textAlign: "right",
    color: "#0f172a",
    fontSize: 13,
    fontWeight: "700",
  },
  mongoEmptyCollectionsText: {
    textAlign: "center",
    color: "#64748b",
    paddingVertical: 12,
    paddingHorizontal: 10,
  },
  mongoUploadStatusText: {
    marginTop: 8,
    textAlign: "right",
    color: "#334155",
    fontSize: 12,
    lineHeight: 18,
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
  }
});
