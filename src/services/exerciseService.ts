import { API_BASE_URL, FWIExerciseApiRecord, ParsedStageUploadPayload, UploadImageInput, extractParsedBoards } from "../router/appShared";
import { Exercise as ExerciseType } from "../../packages/types";
import { parseJsonText, sendJsonRequest, shouldRetryOnLocalhost } from "./apiClient";

const PARSE_STAGE_TIMEOUT_MS = 30_000;

const normalizeFwiExerciseFromApi = (raw: any): FWIExerciseApiRecord => ({
  id: String(raw?.id ?? "").trim(),
  instruction: String(raw?.instruction ?? "").trim(),
  instructionMale: String(raw?.instructionMale ?? raw?.instruction ?? "").trim(),
  instructionFemale: String(raw?.instructionFemale ?? raw?.instruction ?? "").trim(),
  instructionOther: String(raw?.instructionOther ?? raw?.instruction ?? "").trim(),
  requiresOrder: Boolean(raw?.requiresOrder),
});

export const fetchFwiExercises = async () => {
  const result = await sendJsonRequest("/exercises/fwi", { method: "GET" });
  if (!result.response.ok) {
    throw new Error(
      result.payload?.error ||
        `fwi exercises fetch failed (${result.response.status})`,
    );
  }

  const list: any[] = Array.isArray(result.payload?.exercises)
    ? result.payload.exercises
    : [];

  return list
    .map(normalizeFwiExerciseFromApi)
    .filter(
      (item: FWIExerciseApiRecord) =>
        item.id.length > 0 && item.instruction.length > 0,
    )
    .sort((a: FWIExerciseApiRecord, b: FWIExerciseApiRecord) =>
      a.id.localeCompare(b.id, undefined, {
        numeric: true,
        sensitivity: "base",
      }),
    );
};

export const createExercise = async (exercise: ExerciseType) => {
  const result = await sendJsonRequest("/exercises", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(exercise),
  });
  if (!result.response.ok) {
    throw new Error(
      result.payload?.error ||
        `exercise create failed (${result.response.status})`,
    );
  }
  if (!result.payload?.exercise) {
    throw new Error("missing exercise in create response");
  }
  return result.payload.exercise as ExerciseType;
};

export const updateExercise = async (exercise: ExerciseType) => {
  const session = Number(exercise.session ?? 0);
  const step = Number(exercise.step ?? 0);
  if (!Number.isInteger(session) || !Number.isInteger(step)) {
    throw new Error("session and step are required for update");
  }

  const result = await sendJsonRequest(
    `/exercises/session/${session}/step/${step}`,
    {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(exercise),
    },
  );
  if (!result.response.ok) {
    throw new Error(
      result.payload?.error ||
        `exercise update failed (${result.response.status})`,
    );
  }
  if (!result.payload?.exercise) {
    throw new Error("missing exercise in update response");
  }
  return result.payload.exercise as ExerciseType;
};

export const fetchExerciseSessionStepPairs = async () => {
  const result = await sendJsonRequest("/exercises/session-step-pairs", {
    method: "GET",
  });
  if (!result.response.ok) {
    throw new Error(
      result.payload?.error ||
        `exercise pairs fetch failed (${result.response.status})`,
    );
  }
  const pairs = Array.isArray(result.payload?.pairs) ? result.payload.pairs : [];
  return pairs
    .map((pair: any) => ({
      session: Number(pair?.session),
      step: Number(pair?.step),
    }))
    .filter(
      (pair: { session: number; step: number }) =>
        Number.isInteger(pair.session) && Number.isInteger(pair.step),
    )
    .sort(
      (
        a: { session: number; step: number },
        b: { session: number; step: number },
      ) => (a.session !== b.session ? a.session - b.session : a.step - b.step),
    );
};

export const generateExerciseFromImage = async (
  file: UploadImageInput,
  fileName: string,
  session: number,
  step: number,
) => {
  const sendUploadRequest = async (baseUrl: string, timeoutMs: number) => {
    const formData = new FormData();
    if (typeof file === "object" && file !== null && "uri" in file) {
      formData.append("image", file as any);
    } else {
      formData.append("image", file as any, fileName || "stage.png");
    }

    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), timeoutMs);

    try {
      const response = await fetch(`${baseUrl}/exercises/upload-from-image`, {
        method: "POST",
        body: formData,
        signal: controller.signal,
      });

      const rawText = await response.text();
      const payload = parseJsonText(rawText) as ParsedStageUploadPayload | null;
      return { response, payload };
    } catch (error) {
      if (
        error instanceof Error &&
        (error.name === "AbortError" || error.message.toLowerCase().includes("aborted"))
      ) {
        throw new Error("Parse stage request timed out after 30000ms.");
      }
      throw error;
    } finally {
      clearTimeout(timeoutId);
    }
  };

  const deadline = Date.now() + PARSE_STAGE_TIMEOUT_MS;
  const remainingBeforeFirstAttempt = deadline - Date.now();
  if (remainingBeforeFirstAttempt <= 0) {
    throw new Error("Parse stage request timed out after 30000ms.");
  }

  let result = await sendUploadRequest(API_BASE_URL, remainingBeforeFirstAttempt);
  const remainingBeforeRetry = deadline - Date.now();
  if (
    shouldRetryOnLocalhost(result.response, result.payload) &&
    remainingBeforeRetry > 0
  ) {
    result = await sendUploadRequest("http://localhost:4000", remainingBeforeRetry);
  }
  if (!result.response.ok || !result.payload) {
    throw new Error(
      result.payload?.error ||
        `upload-from-image failed (${result.response.status})`,
    );
  }

  const normalizedBoards = extractParsedBoards(result.payload);
  return {
    exercise: {
      id: `s${session}-st${step}`,
      boards: normalizedBoards.boards,
      targetBoard: normalizedBoards.targetBoard,
      rules: "",
      session,
      step,
    } as ExerciseType,
    lowConfidence: Boolean(
      result.payload.uncertain ||
        result.payload.error ||
        (Array.isArray(result.payload.warnings) &&
          result.payload.warnings.length > 0),
    ),
    uncertain: Boolean(result.payload.uncertain),
    error: result.payload.error ?? null,
    warnings: Array.isArray(result.payload.warnings)
      ? result.payload.warnings
      : [],
  };
};

export const requestExerciseAiHint = async (
  exercise: ExerciseType,
  currentBoard: any,
  userQuestion?: string,
) => {
  const payload = { exercise, currentBoard, userQuestion };

  const sendHintRequest = async (baseUrl: string) => {
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 60000);
    try {
      const response = await fetch(`${baseUrl}/exercises/hint`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
        signal: controller.signal,
      });
      const rawText = await response.text();
      return { response, parsed: parseJsonText(rawText) };
    } finally {
      clearTimeout(timeoutId);
    }
  };

  let result = await sendHintRequest(API_BASE_URL);
  if (shouldRetryOnLocalhost(result.response, result.parsed)) {
    result = await sendHintRequest("http://localhost:4000");
  }
  if (!result.response.ok) {
    throw new Error(
      result.parsed?.error ||
        `exercise AI hint failed (${result.response.status})`,
    );
  }
  const hint =
    typeof result.parsed?.hint === "string" ? result.parsed.hint.trim() : "";
  if (!hint) throw new Error("empty hint response");
  return hint;
};

export const generateExerciseWithAI = async (session: number, step: number) => {
  const sendGenerateRequest = async (baseUrl: string) => {
    const response = await fetch(`${baseUrl}/exercises/generate`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ session, step, maxAttempts: 3 }),
    });
    const payload = await parseJsonText(await response.text());
    return { response, payload };
  };

  let result = await sendGenerateRequest(API_BASE_URL);
  if (shouldRetryOnLocalhost(result.response, result.payload)) {
    result = await sendGenerateRequest("http://localhost:4000");
  }

  if (!result.response.ok) {
    throw new Error(
      result.payload?.error ||
        `exercise generate failed (${result.response.status})`,
    );
  }

  if (!result.payload?.exercise) {
    throw new Error("missing exercise in generate response");
  }

  return result.payload.exercise as ExerciseType;
};

