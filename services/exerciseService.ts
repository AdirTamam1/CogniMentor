import { API_BASE_URL, FWIExerciseApiRecord, ParsedStageUploadPayload, UploadImageInput, extractParsedBoards } from "../app/appShared";
import { CubeColor, Exercise as ExerciseType } from "../types";
import { parseJsonText, sendJsonRequest, shouldRetryOnLocalhost } from "./apiClient";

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
  const sendUploadRequest = async (baseUrl: string) => {
    const formData = new FormData();
    if (typeof file === "object" && file !== null && "uri" in file) {
      formData.append("image", file as any);
    } else {
      formData.append("image", file as any, fileName || "stage.png");
    }

    const response = await fetch(`${baseUrl}/exercises/upload-from-image`, {
      method: "POST",
      body: formData,
    });

    const rawText = await response.text();
    const payload = parseJsonText(rawText) as ParsedStageUploadPayload | null;
    return { response, payload };
  };

  let result = await sendUploadRequest(API_BASE_URL);
  if (shouldRetryOnLocalhost(result.response, result.payload)) {
    result = await sendUploadRequest("http://localhost:4000");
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
  const randomInt = (min: number, max: number) =>
    Math.floor(Math.random() * (max - min + 1)) + min;
  const pickOne = <T,>(arr: T[]) => arr[randomInt(0, arr.length - 1)];
  const pickDistinct = (arr: number[], count: number) => {
    const pool = [...arr];
    const out: number[] = [];
    while (out.length < count && pool.length > 0) {
      out.push(pool.splice(randomInt(0, pool.length - 1), 1)[0]);
    }
    return out;
  };
  const cloneBoard = (board: any) => JSON.parse(JSON.stringify(board)) as any;
  const allCells = [1, 2, 3, 4, 5, 6, 7, 8];
  const allSlots = [0, 1, 2, 3];
  const allColors = [CubeColor.Red, CubeColor.Blue, CubeColor.Yellow, CubeColor.Green];
  let cubeCounter = 0;

  const generateBoard1 = () => {
    const board: any = {};
    const selectedCells = pickDistinct(allCells, 2);
    for (const [idx, cellId] of selectedCells.entries()) {
      const fillCount = idx === 1 ? randomInt(0, 4) : randomInt(1, 4);
      if (fillCount === 0) continue;
      const slots: Record<number, any> = {};
      pickDistinct(allSlots, fillCount).forEach((slotId) => {
        slots[slotId] = {
          id: `rnd-${session}-${step}-${cubeCounter++}`,
          color: pickOne(allColors),
          size: randomInt(1, 4),
        };
      });
      board[cellId] = { slots };
    }
    return board;
  };

  const applyRotateCells = (board: any, steps: number) => {
    const rotated: any = {};
    Object.entries(board).forEach(([cellKey, cellValue]) => {
      const cellId = Number(cellKey);
      const index = allCells.indexOf(cellId);
      const targetCell =
        index < 0
          ? cellId
          : allCells[(((index - steps) % allCells.length) + allCells.length) % allCells.length];
      rotated[targetCell] = { slots: { ...((cellValue as any)?.slots || {}) } };
    });
    return rotated;
  };

  const applyRotateInsideCell = (board: any, steps: number) => {
    const next = cloneBoard(board);
    Object.entries(next).forEach(([cellKey, cellValue]) => {
      if (!(cellValue as any)?.slots) return;
      const rotatedSlots: Record<number, any> = {};
      Object.entries((cellValue as any).slots).forEach(([slotKey, cube]) => {
        if (!cube) return;
        const targetSlot = (((Number(slotKey) - steps) % 4) + 4) % 4;
        rotatedSlots[targetSlot] = cube;
      });
      next[Number(cellKey)] = { slots: rotatedSlots };
    });
    return next;
  };

  const selectedRuleIds = Math.random() < 0.5 ? [pickOne([1, 2])] : pickDistinct([1, 2], 2);
  const operations = selectedRuleIds.map((ruleId) =>
    ruleId === 1
      ? { type: "rotate_clockwise" as const, steps: randomInt(1, 3) }
      : { type: "rotate_slots_clockwise" as const, steps: randomInt(1, 3) },
  );
  const applyRules = (board: any) =>
    operations.reduce(
      (next, op) =>
        op.type === "rotate_clockwise"
          ? applyRotateCells(next, op.steps)
          : applyRotateInsideCell(next, op.steps),
      cloneBoard(board),
    );

  const board1 = generateBoard1();
  const board2 = applyRules(board1);
  const board3 = applyRules(board2);
  const targetBoard = applyRules(board3);
  const rulesLabel = operations
    .map((operation) =>
      operation.type === "rotate_clockwise"
        ? `סיבוב בין תאים ב-${operation.steps}`
        : `סיבוב בתוך התא ב-${operation.steps}`,
    )
    .join(" + ");

  return {
    id: `rnd-s${session}-st${step}-${Date.now()}`,
    session,
    step,
    rules: `חוקים: ${rulesLabel}`,
    boards: [board1, board2, board3],
    targetBoard,
  } as ExerciseType;
};
