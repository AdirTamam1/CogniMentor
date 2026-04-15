import {
  createEmotionGaugeStatistic,
  createFidelityInterventionStatistic,
  createFwiHebSessionSummary,
  createFwiHebStatistic,
} from "../services/statisticsService";
import { AppScreen, FWIHebQuestionStatistic, FWIHebSessionStatistic, User } from "../../packages/types";

type Params = {
  currentUser: User | null;
  setScreen: React.Dispatch<React.SetStateAction<AppScreen>>;
  getAuthToken: () => Promise<string | null>;
  clearTeacherLastSubgroup: () => Promise<void>;
};

export const useAssessmentController = ({
  currentUser,
  setScreen,
  getAuthToken,
  clearTeacherLastSubgroup,
}: Params) => {
  const saveFwiQuestion = async (metric: FWIHebQuestionStatistic) => {
    const participantId = String(currentUser?.participantId ?? "").trim();
    const currentSession = Number(currentUser?.currentSession ?? 1);
    if (!participantId || !Number.isInteger(currentSession) || currentSession < 1) {
      return;
    }
    try {
      await createFwiHebStatistic(participantId, currentSession, metric);
    } catch (error) {
      console.warn("FWIHeb statistic save error", error);
    }
  };

  const saveFwiSummary = async (summary: FWIHebSessionStatistic) => {
    const participantId = String(currentUser?.participantId ?? "").trim();
    const currentSession = Number(currentUser?.currentSession ?? 1);
    if (!participantId || !Number.isInteger(currentSession) || currentSession < 1) {
      return;
    }
    try {
      await createFwiHebSessionSummary(participantId, currentSession, summary);
    } catch (error) {
      console.warn("FWIHeb summary save error", error);
    }
  };

  const saveEmotionGauge = async (answers: Record<number, number>) => {
    const participantId = String(currentUser?.participantId ?? "").trim();
    if (!participantId) return;
    try {
      await createEmotionGaugeStatistic(participantId, answers);
      setScreen(AppScreen.Dashboard);
    } catch (error) {
      console.warn("Emotion gauge save error", error);
    }
  };

  const saveFidelityIntervention = async (answers: Record<number, number>) => {
    try {
      const token = await getAuthToken();
      if (!token) throw new Error("missing auth token");
      await createFidelityInterventionStatistic(token, answers);
      await clearTeacherLastSubgroup();
      setScreen(AppScreen.ParticipantEntry);
    } catch (error) {
      console.warn("Fidelity intervention save error", error);
    }
  };

  return {
    saveEmotionGauge,
    saveFidelityIntervention,
    saveFwiQuestion,
    saveFwiSummary,
  };
};

export default useAssessmentController;
