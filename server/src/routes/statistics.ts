import { Router } from "express";
import { Statistic } from "../models/Statistic";

const router = Router();

const getCurrentDateOnly = () => new Date().toISOString().slice(0, 10);

const toNumber = (value: unknown) => {
  const n = Number(value);
  return Number.isFinite(n) ? n : undefined;
};

const normalizePayload = (body: any) => {
  const participantId = String(body?.participantId ?? "").trim();
  const exerciseId = String(body?.exerciseId ?? "").trim();
  const session = toNumber(body?.session);
  const step = toNumber(body?.step);

  return {
    participantId,
    exerciseId,
    session,
    step,
    mode: body?.mode,
    userId: body?.userId,
    timestamp: toNumber(body?.timestamp),
    responseTimeMs:
      body?.responseTimeMs === null ? null : toNumber(body?.responseTimeMs),
    taskDurationMs: toNumber(body?.taskDurationMs),
    moveCount: toNumber(body?.moveCount),
    moveStats: {
      placed: toNumber(body?.moveStats?.placed) ?? 0,
      removed: toNumber(body?.moveStats?.removed) ?? 0,
      total: toNumber(body?.moveStats?.total) ?? 0,
    },
    scoringAccuracy: Array.isArray(body?.scoringAccuracy)
      ? body.scoringAccuracy
      : undefined,
    matchedPlaced: toNumber(body?.matchedPlaced),
    targetTotal: toNumber(body?.targetTotal),
    errorTypes: Array.isArray(body?.errorTypes) ? body.errorTypes : undefined,
    numberOfMediations: toNumber(body?.numberOfMediations),
    mediationDurationMs: toNumber(body?.mediationDurationMs),
    absoluteScore: toNumber(body?.absoluteScore),
    successRate: toNumber(body?.successRate),
    dimensionScores:
      body?.dimensionScores && typeof body.dimensionScores === "object"
        ? body.dimensionScores
        : undefined,
    errorFlags:
      body?.errorFlags && typeof body.errorFlags === "object"
        ? body.errorFlags
        : undefined,
    userBoard:
      body?.userBoard && typeof body.userBoard === "object"
        ? body.userBoard
        : undefined,
    targetBoard:
      body?.targetBoard && typeof body.targetBoard === "object"
        ? body.targetBoard
        : undefined,
  };
};

// POST /statistics
// No token required
router.post("/", async (req, res) => {
  try {
    const payload = normalizePayload(req.body);

    if (!payload.participantId) {
      return res.status(400).json({ error: "participantId is required" });
    }

    if (!payload.exerciseId) {
      return res.status(400).json({ error: "exerciseId is required" });
    }

    if (!Number.isInteger(payload.session) || !Number.isInteger(payload.step)) {
      return res
        .status(400)
        .json({ error: "session and step must be integer numbers" });
    }

    const now = getCurrentDateOnly();

    const statistic = await Statistic.findOneAndUpdate(
      {
        participantId: payload.participantId,
        session: payload.session,
        step: payload.step,
      },
      {
        $set: {
          ...payload,
          updatedAt: now,
        },
        $setOnInsert: {
          createdAt: now,
        },
      },
      {
        new: true,
        upsert: true,
      },
    ).lean();

    return res.status(201).json({ statistic });
  } catch (err) {
    console.error("statistics upsert error", err);
    return res.status(500).json({ error: "server error" });
  }
});

export default router;
