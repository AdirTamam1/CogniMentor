import { Router } from "express";
import Groq from "groq-sdk";
import { Exercise } from "../models/Exercise";
import { FWIExercise } from "../models/FWIExercise";
import { getExerciseFingerprint } from "../utils/exerciseFingerprint";
import {
    applyOperations,
    BoardLike,
    validateSequenceFromPattern,
} from "../utils/exerciseSequenceValidation";

const router = Router();

const buildSessionStepFilter = (session: number, step: number) => ({
  $or: [
    { session, step },
    { session: String(session), step: String(step) },
    { Session: session, Step: step },
    { Session: String(session), Step: String(step) },
  ],
});

const toCanonicalExercise = (raw: any) => {
  const session = Number(raw?.session ?? raw?.Session);
  const step = Number(raw?.step ?? raw?.Step);

  let rules = "";
  if (typeof raw?.rules === "string") {
    rules = raw.rules;
  } else if (Array.isArray(raw?.rules)) {
    rules = raw.rules
      .filter((item: unknown) => typeof item === "string")
      .join("\n");
  }

  return {
    id: typeof raw?.id === "string" ? raw.id : "",
    session: Number.isInteger(session) ? session : undefined,
    step: Number.isInteger(step) ? step : undefined,
    rules,
    boards: Array.isArray(raw?.boards) ? raw.boards : [],
    targetBoard:
      raw?.targetBoard && typeof raw.targetBoard === "object"
        ? raw.targetBoard
        : {},
    patternLogic:
      raw?.patternLogic && typeof raw.patternLogic === "object"
        ? raw.patternLogic
        : undefined,
    fingerprint: Number.isFinite(Number(raw?.fingerprint))
      ? Number(raw.fingerprint)
      : undefined,
  };
};

const normalizeExercisePayload = (body: any, session: number, step: number) => {
  const id =
    typeof body?.id === "string" && body.id.trim().length > 0
      ? body.id.trim()
      : `s${session}-st${step}`;

  const rules =
    typeof body?.rules === "string"
      ? body.rules
      : Array.isArray(body?.rules)
        ? body.rules
            .filter((item: unknown) => typeof item === "string")
            .join("\n")
        : "";

  const boards = Array.isArray(body?.boards) ? body.boards : [];
  const targetBoard =
    body?.targetBoard && typeof body.targetBoard === "object"
      ? body.targetBoard
      : {};

  return {
    id,
    session,
    step,
    rules,
    boards,
    targetBoard,
    patternLogic:
      body?.patternLogic && typeof body.patternLogic === "object"
        ? body.patternLogic
        : undefined,
    fingerprint: getExerciseFingerprint({ boards, targetBoard }),
  };
};

const getDomainCellIds = (board: BoardLike): number[] =>
  Object.keys(board || {})
    .map((cellId) => Number(cellId))
    .filter((cellId) => Number.isFinite(cellId))
    .sort((a, b) => a - b);

const getBoardSnapshot = (board: BoardLike) => {
  const snapshot: Array<{
    cellId: number;
    slotId: number;
    color: string;
    size: number;
    shape: string;
  }> = [];

  const cellIds = Object.keys(board || {})
    .map((cellId) => Number(cellId))
    .filter((cellId) => Number.isFinite(cellId))
    .sort((a, b) => a - b);

  for (const cellId of cellIds) {
    const slots = board[String(cellId)]?.slots;
    if (!slots || typeof slots !== "object") {
      continue;
    }

    const slotIds = Object.keys(slots)
      .map((slotId) => Number(slotId))
      .filter((slotId) => Number.isFinite(slotId))
      .sort((a, b) => a - b);

    for (const slotId of slotIds) {
      const cube = slots[String(slotId)];
      if (!cube) {
        continue;
      }

      snapshot.push({
        cellId,
        slotId,
        color: String(cube.color ?? ""),
        size: Number(cube.size ?? 0),
        shape: String(cube.shape ?? ""),
      });
    }
  }

  return snapshot;
};

const getBoardStats = (board: BoardLike) => {
  const snapshot = getBoardSnapshot(board);
  const uniqueCells = new Set<number>();
  for (const cube of snapshot) {
    uniqueCells.add(cube.cellId);
  }

  return {
    cubeCount: snapshot.length,
    uniqueCellCount: uniqueCells.size,
  };
};

const boardEquals = (a: BoardLike, b: BoardLike) =>
  JSON.stringify(getBoardSnapshot(a)) === JSON.stringify(getBoardSnapshot(b));

const LEGAL_COLORS = ["ad", "ka", "tz", "ya"] as const;
const SLOT_ORDERS = [
  [0, 2, 1, 3],
  [1, 3, 2, 0],
] as const;
const COLOR_ORDERS = [
  ["ad", "ka", "tz", "ya"],
  ["ya", "tz", "ad", "ka"],
  ["ya", "ad", "ka", "tz"],
  ["ad", "ya", "ka", "tz"],
  ["ad", "tz", "ka", "ya"],
  ["tz", "ka", "ya", "ad"],
] as const;

const randomFrom = <T>(items: readonly T[]): T =>
  items[Math.floor(Math.random() * items.length)];

const generateFallbackBoard1 = (ruleIds: number[]): BoardLike => {
  const useTwoCells =
    ruleIds.includes(1) || ruleIds.includes(4) ? true : Math.random() > 0.5;
  const cellIds = useTwoCells ? [1, 2] : [1];
  const board: BoardLike = {};

  let remaining = 8;
  for (const cellId of cellIds) {
    const slots: Record<string, any> = {};
    const maxForCell = Math.min(4, remaining);
    const minForCell = ruleIds.includes(7) ? 2 : 1;
    const maxDynamicCount = ruleIds.includes(6)
      ? Math.min(maxForCell, 3)
      : maxForCell;
    const cubeCount = Math.max(
      minForCell,
      Math.min(maxDynamicCount, Math.floor(Math.random() * 3) + 1),
    );
    remaining -= cubeCount;

    const availableSlots = [0, 1, 2, 3];
    for (let i = 0; i < cubeCount; i += 1) {
      const index = Math.floor(Math.random() * availableSlots.length);
      const slotId = availableSlots.splice(index, 1)[0];
      slots[String(slotId)] = {
        color: randomFrom(LEGAL_COLORS),
        size:
          ruleIds.includes(3) || ruleIds.includes(7)
            ? 4
            : Math.floor(Math.random() * 4) + 1,
      };
    }

    board[String(cellId)] = { slots };
  }

  return board;
};

const sampleTwoDistinct = (source: number[]) => {
  const items = [...source];
  const firstIndex = Math.floor(Math.random() * items.length);
  const first = items.splice(firstIndex, 1)[0];
  const secondIndex = Math.floor(Math.random() * items.length);
  const second = items[secondIndex];
  return [first, second] as [number, number];
};

const generateRandomRuleIds = (): number[] => {
  const [a, b] = sampleTwoDistinct([1, 2, 3, 4, 5, 6, 7, 8]);
  return [a, b];
};

const chooseRandomSlots = (count: number) => {
  const pool = [0, 1, 2, 3];
  const result: number[] = [];
  for (let i = 0; i < count && pool.length > 0; i += 1) {
    const index = Math.floor(Math.random() * pool.length);
    result.push(pool.splice(index, 1)[0]);
  }
  return result;
};

const generateRandomBoard1 = (ruleIds: number[]): BoardLike => {
  const [cellA, cellB] = sampleTwoDistinct([1, 2, 3, 4, 5, 6, 7, 8]);
  const board: BoardLike = {};

  const minCount = ruleIds.includes(7) ? 2 : 1;
  const maxCount = ruleIds.includes(6) ? 3 : 4;
  const countA = Math.max(
    minCount,
    Math.min(maxCount, Math.floor(Math.random() * 4) + 1),
  );
  const countB = Math.max(
    minCount,
    Math.min(maxCount, Math.floor(Math.random() * 4) + 1),
  );

  const slotsA = chooseRandomSlots(countA);
  const slotsB = chooseRandomSlots(countB);

  board[String(cellA)] = { slots: {} };
  board[String(cellB)] = { slots: {} };

  for (const slotId of slotsA) {
    board[String(cellA)]!.slots![String(slotId)] = {
      color: randomFrom(LEGAL_COLORS),
      size:
        ruleIds.includes(3) || ruleIds.includes(7)
          ? 4
          : Math.floor(Math.random() * 4) + 1,
    } as any;
  }

  for (const slotId of slotsB) {
    board[String(cellB)]!.slots![String(slotId)] = {
      color: randomFrom(LEGAL_COLORS),
      size:
        ruleIds.includes(3) || ruleIds.includes(7)
          ? 4
          : Math.floor(Math.random() * 4) + 1,
    } as any;
  }

  return board;
};

const buildRulesTextFromRuleIds = (ruleIds: number[]) => {
  const labels = ruleIds.map((ruleId) => {
    if (ruleId === 1) return "Cell rotation";
    if (ruleId === 2) return "Slot rotation";
    if (ruleId === 3) return "Decrease size by 1";
    if (ruleId === 4) return "Move between cells";
    if (ruleId === 5) return "Cycle colors";
    if (ruleId === 6) return "Add block in cell";
    if (ruleId === 7) return "Remove block in cell";
    return "Increase size by 1";
  });

  return `Rules: ${labels.join(" + ")}`;
};

const pickClockwiseSteps = (cellCount: number) => {
  const candidates = [1, 2, 3].filter(
    (steps) => cellCount <= 0 || steps % cellCount !== 0,
  );
  if (candidates.length === 0) {
    return 1;
  }

  const index = Math.floor(Math.random() * candidates.length);
  return candidates[index];
};

const buildOperationsFromRuleIds = (ruleIds: number[], board1: BoardLike) => {
  const domainCellIds = getDomainCellIds(board1);
  const operations: any[] = [];

  for (const ruleId of ruleIds) {
    if (ruleId === 1) {
      operations.push({
        type: "rotate_clockwise",
        steps: pickClockwiseSteps(domainCellIds.length),
      });
      continue;
    }

    if (ruleId === 2) {
      operations.push({
        type: "rotate_slots_clockwise",
        steps: Math.floor(Math.random() * 3) + 1,
      });
      continue;
    }

    if (ruleId === 3) {
      operations.push({
        type: "size_delta",
        delta: -1,
        min: 1,
        max: 4,
        wrap: false,
      });
      continue;
    }

    if (ruleId === 4) {
      operations.push({
        type: "move_cells",
        delta: randomFrom([-3, -2, -1, 1, 2, 3] as const),
      });
      continue;
    }

    if (ruleId === 5) {
      operations.push({
        type: "color_cycle",
        steps: randomFrom([-1, 1] as const),
        order: randomFrom(COLOR_ORDERS),
      });
      continue;
    }

    if (ruleId === 6) {
      operations.push({
        type: "slot_progression",
        mode: "add",
        order: randomFrom(SLOT_ORDERS),
      });
      continue;
    }

    if (ruleId === 7) {
      operations.push({
        type: "slot_progression",
        mode: "remove",
        order: randomFrom(SLOT_ORDERS),
      });
      continue;
    }

    if (ruleId === 8) {
      operations.push({
        type: "size_delta",
        delta: 1,
        min: 1,
        max: 4,
        wrap: false,
      });
    }
  }

  return operations;
};

const buildPatternLogicFromRuleIds = (ruleIds: number[], board1: BoardLike) => {
  const operations = buildOperationsFromRuleIds(ruleIds, board1);

  const ruleType =
    operations.length > 1
      ? "combined"
      : ["size_delta", "color_cycle", "slot_progression"].includes(
            String(operations[0]?.type ?? ""),
          )
        ? "transformation"
        : "rotation";

  return {
    ruleType,
    ruleDescription: `rules: ${ruleIds.join(",")}`,
    operations,
  };
};

// POST /exercises/hint
// No token required
router.post("/hint", async (req, res) => {
  try {
    console.log("📥 [Hint] Received request");
    const apiKey = process.env.GROQ_API_KEY;
    if (!apiKey) {
      console.error("❌ [Hint] GROQ_API_KEY is not configured");
      return res.status(503).json({ error: "GROQ_API_KEY is not configured" });
    }

    const exercise = req.body?.exercise;
    const currentBoard =
      req.body?.currentBoard && typeof req.body.currentBoard === "object"
        ? req.body.currentBoard
        : {};
    const userQuestionRaw =
      typeof req.body?.userQuestion === "string" ? req.body.userQuestion : "";
    const userQuestion = userQuestionRaw.trim();

    console.log("📋 [Hint] Payload details:", {
      hasExercise: !!exercise,
      exerciseId: exercise?.id,
      rulesLength: exercise?.rules?.length,
      boardsCount: exercise?.boards?.length,
      hasTargetBoard: !!exercise?.targetBoard,
      currentBoardKeys: Object.keys(currentBoard || {}),
    });

    if (!exercise || typeof exercise !== "object") {
      console.error("❌ [Hint] Missing exercise object");
      return res.status(400).json({ error: "missing exercise object" });
    }

    const boards = Array.isArray(exercise.boards) ? exercise.boards : [];
    const targetBoard =
      exercise.targetBoard && typeof exercise.targetBoard === "object"
        ? exercise.targetBoard
        : null;

    if (boards.length < 3 || !targetBoard) {
      console.error("❌ [Hint] Invalid exercise structure", {
        boardsLength: boards.length,
        hasTarget: !!targetBoard,
      });
      return res
        .status(400)
        .json({ error: "exercise must include boards[0..2] and targetBoard" });
    }

    const rules =
      typeof exercise.rules === "string" && exercise.rules.trim().length > 0
        ? exercise.rules.trim()
        : "";

    console.log("🤖 [Hint] Calling Groq API...");
    const groq = new Groq({ apiKey });
    const model =
      process.env.GROQ_HINT_MODEL ||
      process.env.GROQ_MODEL ||
      "llama-3.3-70b-versatile";

    const completion = await groq.chat.completions.create({
      model,
      temperature: 0.4,
      max_tokens: 100,
      messages: [
        {
          role: "system",
          content: [
            "אתה מדריך בתרגיל בתצורה מרחבית.",
            "",
            "⚠️ חובה מטלטלת: רק עברית! אפילו אחת! ",
            "🚫 אף מילה באנגלית!",
            "🚫 אין צבעים בשם לטיני (color, size, slot וכו')",
            "",
            "תן רמז קצר - עד 30 מילים בלבד.",
            "הצעה קצרה איך למצוא את הדפוס.",
            "בלי לגלות את הפתרון המדויק.",
          ].join("\n"),
        },
        {
          role: "user",
          content: [
            "תן רמז קצר - עד 30 מילים בלבד, רק עברית טהורה!",
            "",
            "תחל את התשובה עם: 'רמז: ' ואז מיד הרמז.",
            "",
            "כללים:",
            rules || "(אין כללים)",
            "",
            "הלוחות:",
            JSON.stringify(boards, null, 1),
            "",
            "יעד:",
            JSON.stringify(targetBoard, null, 1),
          ].join("\n"),
        },
      ],
    });

    const hint = completion.choices?.[0]?.message?.content?.trim();
    console.log("✅ [Hint] Groq returned, hint length:", hint?.length || 0);

    if (!hint) {
      console.error("❌ [Hint] Empty hint response from Groq");
      return res.status(502).json({ error: "empty hint response from model" });
    }

    console.log("📤 [Hint] Sending response to client");
    return res.json({ hint, meta: { model } });
  } catch (err) {
    console.error("❌ [Hint] Error:", err instanceof Error ? err.message : err);
    return res.status(500).json({ error: "server error" });
  }
});

// POST /exercises/generate
// No token required
router.post("/generate", async (req, res) => {
  try {
    const session = Number(req.body?.session);
    const step = Number(req.body?.step);
    const difficulty = String(req.body?.difficulty ?? "medium");
    const focus = String(req.body?.focus ?? "rotation,size,color,position");

    if (!Number.isInteger(session) || !Number.isInteger(step)) {
      return res
        .status(400)
        .json({ error: "session and step must be numbers" });
    }

    const model = "server-random-seed";

    const requestedMaxAttempts = Number(req.body?.maxAttempts ?? 1);
    const maxAttempts =
      Number.isInteger(requestedMaxAttempts) && requestedMaxAttempts > 0
        ? Math.min(requestedMaxAttempts, 3)
        : 1;
    const failures: string[] = [];

    for (let attempt = 1; attempt <= maxAttempts; attempt += 1) {
      const normalizedRuleIds = generateRandomRuleIds();
      let board1 = generateRandomBoard1(normalizedRuleIds);

      let finalPatternLogic = buildPatternLogicFromRuleIds(
        normalizedRuleIds,
        board1,
      );

      if (
        !finalPatternLogic ||
        !Array.isArray((finalPatternLogic as any).operations)
      ) {
        failures.push("invalid patternLogic.operations");
        continue;
      }

      let domainCellIds = getDomainCellIds(board1);
      if (domainCellIds.length === 0) {
        failures.push("board1 must contain numeric cell keys");
        continue;
      }

      if (normalizedRuleIds.includes(3)) {
        const hasNon4Size = getBoardSnapshot(board1).some(
          (cube) => cube.size !== 4,
        );
        if (hasNon4Size) {
          failures.push(
            "for size_delta, all board1 cubes must start at size 4",
          );
          continue;
        }
      }

      let boards: BoardLike[];
      let targetBoard: BoardLike;
      try {
        let board2 = applyOperations(
          board1,
          (finalPatternLogic as any).operations,
          domainCellIds,
        );

        if (boardEquals(board1, board2)) {
          board1 = generateFallbackBoard1(normalizedRuleIds);
          finalPatternLogic = buildPatternLogicFromRuleIds(
            normalizedRuleIds,
            board1,
          );
          domainCellIds = getDomainCellIds(board1);
          board2 = applyOperations(
            board1,
            (finalPatternLogic as any).operations,
            domainCellIds,
          );
        }

        if (boardEquals(board1, board2)) {
          failures.push("board2 must differ from board1");
          continue;
        }

        const board3 = applyOperations(
          board2,
          (finalPatternLogic as any).operations,
          domainCellIds,
        );
        const target = applyOperations(
          board3,
          (finalPatternLogic as any).operations,
          domainCellIds,
        );

        boards = [board1, board2, board3];
        targetBoard = target;
      } catch (error) {
        failures.push(
          `failed to apply operations (${error instanceof Error ? error.message : "unknown"})`,
        );
        continue;
      }

      const sequenceValidation = validateSequenceFromPattern({
        boards,
        targetBoard,
        patternLogic: finalPatternLogic,
      });

      if (!sequenceValidation.ok) {
        failures.push(sequenceValidation.reason);
        continue;
      }

      const payload = normalizeExercisePayload(
        {
          id: `ai-s${session}-st${step}-${Date.now()}`,
          session,
          step,
          boards,
          targetBoard,
          rules: buildRulesTextFromRuleIds(normalizedRuleIds),
          ruleIds: normalizedRuleIds,
          patternLogic: finalPatternLogic,
        },
        session,
        step,
      );

      return res.status(201).json({
        exercise: toCanonicalExercise(payload),
        meta: { model, attempt, persisted: false },
      });
    }

    return res.status(422).json({
      error: "Failed to generate a logically valid exercise",
      failures,
    });
  } catch (err) {
    console.error("exercise generate error", err);
    return res.status(500).json({ error: "server error" });
  }
});

// POST /exercises
// No token required
router.post("/", async (req, res) => {
  try {
    const session = Number(req.body?.session);
    const step = Number(req.body?.step);

    if (!Number.isInteger(session) || !Number.isInteger(step)) {
      return res
        .status(400)
        .json({ error: "session and step must be numbers" });
    }

    const existing = await Exercise.findOne(
      buildSessionStepFilter(session, step),
    ).lean();

    if (existing) {
      return res
        .status(409)
        .json({ error: "exercise already exists for this session and step" });
    }

    const payload = normalizeExercisePayload(req.body, session, step);
    const created = await Exercise.create(payload);

    return res
      .status(201)
      .json({ exercise: toCanonicalExercise(created.toObject()) });
  } catch (err) {
    const mongoError = err as { code?: number };
    if (mongoError?.code === 11000) {
      return res.status(409).json({ error: "duplicate exercise fingerprint" });
    }
    console.error("exercise create error", err);
    return res.status(500).json({ error: "server error" });
  }
});

// PUT /exercises/session/:session/step/:step
// No token required
router.put("/session/:session/step/:step", async (req, res) => {
  try {
    const session = Number(req.params.session);
    const step = Number(req.params.step);

    if (!Number.isInteger(session) || !Number.isInteger(step)) {
      return res
        .status(400)
        .json({ error: "session and step must be numbers" });
    }

    const payload = normalizeExercisePayload(req.body, session, step);
    const exercise = await Exercise.findOneAndUpdate(
      buildSessionStepFilter(session, step),
      {
        $set: payload,
        $unset: {
          sequence: "",
          Session: "",
          Step: "",
        },
      },
      { new: true },
    ).lean();

    if (!exercise) {
      return res.status(404).json({ error: "exercise not found" });
    }

    return res.json({ exercise: toCanonicalExercise(exercise) });
  } catch (err) {
    const mongoError = err as { code?: number };
    if (mongoError?.code === 11000) {
      return res.status(409).json({ error: "duplicate exercise fingerprint" });
    }
    console.error("exercise update error", err);
    return res.status(500).json({ error: "server error" });
  }
});

// GET /exercises/session-step-pairs
// No token required
router.get("/session-step-pairs", async (_req, res) => {
  try {
    const exercises = await Exercise.find(
      {},
      { session: 1, step: 1, Session: 1, Step: 1, _id: 0 },
    ).lean();

    const uniquePairs = new Map<string, { session: number; step: number }>();

    for (const exercise of exercises) {
      const legacy = exercise as any;
      const rawSession = exercise.session ?? legacy.Session;
      const rawStep = exercise.step ?? legacy.Step;

      const session = Number(rawSession);
      const step = Number(rawStep);

      if (!Number.isInteger(session) || !Number.isInteger(step)) {
        continue;
      }

      const key = `${session}-${step}`;
      if (!uniquePairs.has(key)) {
        uniquePairs.set(key, { session, step });
      }
    }

    const pairs = Array.from(uniquePairs.values()).sort((a, b) => {
      if (a.session !== b.session) {
        return a.session - b.session;
      }
      return a.step - b.step;
    });

    return res.json({ pairs });
  } catch (err) {
    console.error("exercise pairs fetch error", err);
    return res.status(500).json({ error: "server error" });
  }
});

// GET /exercises/session/:session/step/:step
// No token required
router.get("/session/:session/step/:step", async (req, res) => {
  try {
    const session = Number(req.params.session);
    const step = Number(req.params.step);

    if (!Number.isInteger(session) || !Number.isInteger(step)) {
      return res
        .status(400)
        .json({ error: "session and step must be numbers" });
    }

    const exercise = await Exercise.findOne(
      buildSessionStepFilter(session, step),
    ).lean();

    if (!exercise) {
      return res.status(404).json({ error: "exercise not found" });
    }

    return res.json({ exercise: toCanonicalExercise(exercise) });
  } catch (err) {
    console.error("exercise fetch error", err);
    return res.status(500).json({ error: "server error" });
  }
});

// GET /exercises/fwi
// Optional query: ?id=fwi-2
// No token required
router.get("/fwi", async (req, res) => {
  try {
    const idQuery = String(req.query?.id ?? "").trim();

    if (idQuery) {
      const exercise = await FWIExercise.findOne({ id: idQuery }).lean();
      if (!exercise) {
        return res.status(404).json({ error: "FWI exercise not found" });
      }
      return res.json({ exercise });
    }

    const exercises = await FWIExercise.find({}).sort({ id: 1 }).lean();
    return res.json({ exercises, count: exercises.length });
  } catch (err) {
    console.error("fwi exercises fetch error", err);
    return res.status(500).json({ error: "server error" });
  }
});

export default router;

