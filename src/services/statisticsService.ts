import {
  ExerciseMetrics,
  FWIHebQuestionStatistic,
  FWIHebSessionStatistic,
} from "../../packages/types";
import {
  MongoCollectionExportResult,
  MongoSqlResult,
  MongoUploadResult,
  ResearchDashboardPayload,
} from "../router/appShared";
import { sendJsonRequest } from "./apiClient";

export const createStatistic = async (metrics: ExerciseMetrics) => {
  const result = await sendJsonRequest("/statistics", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(metrics),
  });
  if (!result.response.ok) {
    throw new Error(
      result.payload?.error ||
        `statistics create failed (${result.response.status})`,
    );
  }
};

export const createEmotionGaugeStatistic = async (
  participantId: string,
  answers: Record<number, number>,
) => {
  const ratings = Array.from({ length: 12 }, (_, index) => {
    const answer = Number(answers[index + 1]);
    return Number.isInteger(answer) ? answer : 0;
  });
  if (ratings.some((rating) => rating < 1 || rating > 5)) {
    throw new Error("emotion gauge answers must include 12 ratings (1-5)");
  }

  const result = await sendJsonRequest("/statistics/emotion-gauge", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ participantId, ratings }),
  });
  if (!result.response.ok) {
    throw new Error(
      result.payload?.error ||
        `emotion gauge save failed (${result.response.status})`,
    );
  }
};

export const createFidelityInterventionStatistic = async (
  token: string,
  answers: Record<number, number>,
) => {
  const normalizedAnswers = Array.from({ length: 13 }, (_, index) => {
    const answer = Number(answers[index + 1]);
    return Number.isInteger(answer) ? answer : 0;
  });
  if (normalizedAnswers.some((rating) => rating < 1 || rating > 5)) {
    throw new Error(
      "fidelity intervention answers must include 13 ratings (1-5)",
    );
  }

  const result = await sendJsonRequest("/statistics/fidelity-intervention", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${token}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ answers: normalizedAnswers }),
  });
  if (!result.response.ok) {
    throw new Error(
      result.payload?.error ||
        `fidelity intervention save failed (${result.response.status})`,
    );
  }
};

export const createFwiHebStatistic = async (
  participantId: string,
  currentSession: number,
  metric: FWIHebQuestionStatistic,
) => {
  const result = await sendJsonRequest("/statistics/fwiheb", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      participantId,
      currentSession,
      "FWI-step": metric.fwiStep,
      responseTimeMs: metric.responseTimeMs,
      exerciseDurationMs: metric.exerciseDurationMs,
      score: metric.score,
      succeededOnAttempt: metric.succeededOnAttempt,
    }),
  });
  if (!result.response.ok) {
    throw new Error(
      result.payload?.error ||
        `fwiheb statistics save failed (${result.response.status})`,
    );
  }
};

export const createFwiHebSessionSummary = async (
  participantId: string,
  currentSession: number,
  summary: FWIHebSessionStatistic,
) => {
  const result = await sendJsonRequest("/statistics/fwiheb/session-summary", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      participantId,
      currentSession,
      totalScore: summary.totalScore,
      questionCount: summary.questionCount,
      personalAverageAccuracy: summary.personalAverageAccuracy,
      averageStepDurationMs: summary.averageStepDurationMs,
    }),
  });
  if (!result.response.ok) {
    throw new Error(
      result.payload?.error ||
        `fwiheb session summary save failed (${result.response.status})`,
    );
  }
};

export const fetchResearcherDashboardWithToken = async (
  token: string,
  options?: { refresh?: boolean },
) => {
  const refreshSuffix = options?.refresh ? "?refresh=true" : "";
  const result = await sendJsonRequest(
    `/statistics/researcher-dashboard${refreshSuffix}`,
    {
      method: "GET",
      headers: {
        Authorization: `Bearer ${token}`,
        "Content-Type": "application/json",
      },
    },
  );
  if (!result.response.ok) {
    throw new Error(
      result.payload?.error ||
        `researcher dashboard fetch failed (${result.response.status})`,
    );
  }
  return (result.payload || null) as ResearchDashboardPayload | null;
};

export const uploadJsonToMongoCollectionWithToken = async (
  token: string,
  collectionName: string,
  payload: Record<string, unknown> | Record<string, unknown>[],
) => {
  const result = await sendJsonRequest("/statistics/mongo/upload-json", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${token}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ collectionName, payload }),
  });
  if (!result.response.ok) {
    throw new Error(
      result.payload?.error || `json upload failed (${result.response.status})`,
    );
  }
  return result.payload as MongoUploadResult;
};

export const executeMongoSqlWithToken = async (token: string, sql: string) => {
  const result = await sendJsonRequest("/statistics/mongo/sql", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${token}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ sql }),
  });
  if (!result.response.ok) {
    throw new Error(
      result.payload?.error ||
        `sql execution failed (${result.response.status})`,
    );
  }
  return result.payload as MongoSqlResult;
};

export const exportMongoCollectionWithToken = async (
  token: string,
  collectionName: string,
) => {
  const result = await sendJsonRequest(
    `/statistics/mongo/export/${encodeURIComponent(collectionName)}`,
    {
      method: "GET",
      headers: { Authorization: `Bearer ${token}` },
    },
  );
  if (!result.response.ok) {
    throw new Error(
      result.payload?.error ||
        `collection export failed (${result.response.status})`,
    );
  }
  return result.payload as MongoCollectionExportResult;
};
