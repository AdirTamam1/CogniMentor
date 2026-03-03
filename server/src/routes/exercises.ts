import { Router } from "express";
import { Exercise } from "../models/Exercise";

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

  return {
    id,
    session,
    step,
    rules,
    boards: Array.isArray(body?.boards) ? body.boards : [],
    targetBoard:
      body?.targetBoard && typeof body.targetBoard === "object"
        ? body.targetBoard
        : {},
  };
};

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

export default router;
