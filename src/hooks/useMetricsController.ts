import AsyncStorage from "@react-native-async-storage/async-storage";
import { isMediationEligibleParticipant } from "../router/appShared";
import { MOCK_EXERCISES, participants } from "../../packages/constants";
import { createExercise, updateExercise } from "../services/exerciseService";
import { fetchMediationWindowWithToken } from "../services/mediationService";
import {
  createStatistic,
  fetchResearcherDashboardWithToken,
} from "../services/statisticsService";
import { AppScreen, Exercise as ExerciseType, ExerciseMetrics, User } from "../../packages/types";

type Params = {
  currentUser: User | null;
  extraExercises: ExerciseType[];
  userMetrics: Record<string, ExerciseMetrics[]>;
  setUserMetrics: React.Dispatch<
    React.SetStateAction<Record<string, ExerciseMetrics[]>>
  >;
  setExtraExercises: React.Dispatch<React.SetStateAction<ExerciseType[]>>;
  setResearcherMetrics: React.Dispatch<
    React.SetStateAction<Record<string, ExerciseMetrics[]>>
  >;
  setResearchDashboardPayload: React.Dispatch<React.SetStateAction<any>>;
  setResearcherMetricsVisible: React.Dispatch<React.SetStateAction<boolean>>;
  setScreen: React.Dispatch<React.SetStateAction<AppScreen>>;
  getAuthToken: () => Promise<string | null>;
};

export const metricsKey = (userId: string) => `metrics:${userId}`;
const progressKey = (userId: string) => `progress:${userId}`;

export const useMetricsController = ({
  currentUser,
  extraExercises,
  userMetrics,
  setUserMetrics,
  setExtraExercises,
  setResearcherMetrics,
  setResearchDashboardPayload,
  setResearcherMetricsVisible,
  setScreen,
  getAuthToken,
}: Params) => {
  const persistMetricToStorage = async (metrics: ExerciseMetrics) => {
    try {
      const existing = await AsyncStorage.getItem(metricsKey(metrics.userId));
      const arr: ExerciseMetrics[] = existing ? JSON.parse(existing) : [];
      arr.push(metrics);
      await AsyncStorage.setItem(metricsKey(metrics.userId), JSON.stringify(arr));
    } catch (error) {
      console.warn("Failed to persist metric", error);
    }
  };

  const enrichMetricsWithMediation = async (metrics: ExerciseMetrics) => {
    if (!isMediationEligibleParticipant(currentUser)) return metrics;

    const participantId = String(metrics.participantId ?? "").trim();
    if (!participantId) return metrics;

    const token = await getAuthToken();
    if (!token) return metrics;

    const toMs = Number(metrics.timestamp ?? Date.now());
    const fromMs = Math.max(0, toMs - Number(metrics.taskDurationMs ?? 0));

    try {
      const summary = await fetchMediationWindowWithToken(
        token,
        participantId,
        fromMs,
        toMs,
      );
      return {
        ...metrics,
        numberOfMediations: Number(summary.mediationCount ?? 0),
        mediationDurationMs: Number(summary.mediationDurationMs ?? 0),
      };
    } catch (error) {
      console.warn("Failed to load mediation summary", error);
      return metrics;
    }
  };

  const recordMetrics = async (metrics: ExerciseMetrics) => {
    const metricsWithMediation = await enrichMetricsWithMediation(metrics);
    setUserMetrics((prev) => {
      const nextForUser = [
        ...(prev[metricsWithMediation.userId] || []),
        metricsWithMediation,
      ];
      return { ...prev, [metricsWithMediation.userId]: nextForUser };
    });
    void persistMetricToStorage(metricsWithMediation);
    void createStatistic(metricsWithMediation);
  };

  const addNewExercise = async (
    exercise: ExerciseType,
    action: "create" | "update",
  ) => {
    const session = exercise.session ?? 1;
    const providedStep = typeof exercise.step === "number" ? exercise.step : null;
    const all = [...MOCK_EXERCISES, ...extraExercises];
    const maxStep = all
      .filter((ex) => (ex.session ?? 1) === session)
      .reduce((acc, ex) => Math.max(acc, ex.step ?? 0), 0);
    const nextStep = providedStep ?? maxStep + 1;
    const withStep = { ...exercise, step: nextStep, session };

    try {
      const persistedExercise =
        action === "update"
          ? await updateExercise(withStep)
          : await createExercise(withStep);

      setExtraExercises((prev) => {
        const persistedSession = Number(persistedExercise.session ?? session);
        const persistedStep = Number(persistedExercise.step ?? nextStep);
        const withoutSamePair = prev.filter(
          (ex) =>
            !(
              (ex.session ?? 1) === persistedSession &&
              (ex.step ?? 0) === persistedStep
            ),
        );
        return [...withoutSamePair, { ...persistedExercise }];
      });

      setScreen(AppScreen.ResearcherDashboard);
    } catch (error) {
      console.warn("Failed to save exercise", error);
    }
  };

  const loadUserProgress = async (userId: string) => {
    try {
      const raw = await AsyncStorage.getItem(progressKey(userId));
      if (!raw) return null;
      return JSON.parse(raw) as { sessionCount: number; stepIndex: number };
    } catch (error) {
      console.warn("Failed to load user progress", error);
      return null;
    }
  };

  const loadAllParticipantMetricsAndShow = async () => {
    const result: Record<string, ExerciseMetrics[]> = {};
    try {
      for (const participant of participants) {
        try {
          const raw = await AsyncStorage.getItem(metricsKey(participant.id));
          result[participant.id] = raw ? JSON.parse(raw) : [];
        } catch (error) {
          console.warn("Failed to load metrics for", participant.id, error);
          result[participant.id] = [];
        }
      }
    } catch (error) {
      console.warn("Failed to load participant metrics", error);
    }

    Object.entries(userMetrics).forEach(([uid, arr]) => {
      if (!result[uid]) result[uid] = [];
      const existing = new Set(
        result[uid].map((metric) => `${metric.exerciseId}-${metric.timestamp}`),
      );
      arr.forEach((metric) => {
        const key = `${metric.exerciseId}-${metric.timestamp}`;
        if (!existing.has(key)) {
          result[uid].push(metric);
        }
      });
    });

    setResearcherMetrics(result);
    try {
      const token = await getAuthToken();
      if (token) {
        const payload = await fetchResearcherDashboardWithToken(token);
        setResearchDashboardPayload(payload);
      }
    } catch (error) {
      console.warn("Failed to fetch researcher dashboard pipeline", error);
      setResearchDashboardPayload(null);
    }
    setResearcherMetricsVisible(true);
  };

  return {
    addNewExercise,
    loadAllParticipantMetricsAndShow,
    loadUserProgress,
    recordMetrics,
  };
};

export default useMetricsController;
