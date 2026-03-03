import { Router } from "express";
import { AuthRequest, requireAuth } from "../middleware/auth";
import { MediationSession } from "../models/MediationSession";
import { Participant } from "../models/Participant";
import { ParticipantMediationLink } from "../models/ParticipantMediationLink";

const router = Router();

const getCurrentDateOnly = () => new Date().toISOString().slice(0, 10);

const normalizeParticipantId = (value: unknown) => String(value ?? "").trim();

const isMediatedAndActiveParticipant = async (participantId: string) => {
  const participant = await Participant.findOne({ participantId }).lean();
  if (!participant) {
    return { ok: false as const, reason: "participant not found" };
  }

  const group = Number((participant as any)?.group);
  const status = String((participant as any)?.status ?? "Active").trim();

  if (group !== 1) {
    return {
      ok: false as const,
      reason: "participant is not in mediated group",
    };
  }

  if (status !== "Active") {
    return {
      ok: false as const,
      reason: "participant is not active",
    };
  }

  return { ok: true as const };
};

const toNumber = (value: unknown) => {
  const n = Number(value);
  return Number.isFinite(n) ? n : undefined;
};

const computeOverlapMs = (
  intervalStart: number,
  intervalEnd: number,
  rangeStart: number,
  rangeEnd: number,
) => {
  const start = Math.max(intervalStart, rangeStart);
  const end = Math.min(intervalEnd, rangeEnd);
  return Math.max(0, end - start);
};

const getTeacherIdOrFail = (req: AuthRequest, res: any) => {
  const teacherId = String(req.user?.id ?? "").trim();
  if (!teacherId) {
    res.status(401).json({ error: "invalid user" });
    return null;
  }
  return teacherId;
};

// GET /mediations/status-mine
// Requires: Authorization: Bearer <token>
router.get("/status-mine", requireAuth, async (req: AuthRequest, res) => {
  try {
    const teacherId = getTeacherIdOrFail(req, res);
    if (!teacherId) return;

    const activeCount = await MediationSession.countDocuments({
      startedBy: teacherId,
      isActive: true,
    });

    return res.json({
      isActive: activeCount > 0,
      activeCount,
    });
  } catch (err) {
    console.error("mediation status-mine error", err);
    return res.status(500).json({ error: "server error" });
  }
});

// POST /mediations/start-all
// Requires: Authorization: Bearer <token>
// Starts mediation for all currently linked participants of this teacher,
// only for participants in mediated group and Active status.
router.post("/start-all", requireAuth, async (req: AuthRequest, res) => {
  try {
    const teacherId = getTeacherIdOrFail(req, res);
    if (!teacherId) return;

    const links = await ParticipantMediationLink.find({
      teacherId,
      isActive: true,
    })
      .select({ participantId: 1 })
      .lean();

    const participantIds = Array.from(
      new Set(links.map((item) => normalizeParticipantId(item.participantId))),
    ).filter(Boolean);

    let startedCount = 0;
    let alreadyActiveCount = 0;
    let skippedCount = 0;
    const nowMs = Date.now();
    const today = getCurrentDateOnly();

    for (const participantId of participantIds) {
      const eligibility = await isMediatedAndActiveParticipant(participantId);
      if (!eligibility.ok) {
        skippedCount += 1;
        continue;
      }

      const existingActive = await MediationSession.findOne({
        participantId,
        isActive: true,
      }).lean();

      if (existingActive) {
        alreadyActiveCount += 1;
        continue;
      }

      await MediationSession.create({
        participantId,
        startedAtMs: nowMs,
        isActive: true,
        startedBy: teacherId,
        createdAt: today,
        updatedAt: today,
      });
      startedCount += 1;
    }

    return res.json({
      ok: true,
      linkedCount: participantIds.length,
      startedCount,
      alreadyActiveCount,
      skippedCount,
    });
  } catch (err) {
    console.error("mediation start-all error", err);
    return res.status(500).json({ error: "server error" });
  }
});

// POST /mediations/stop-all
// Requires: Authorization: Bearer <token>
// Stops all currently active mediations started by this teacher.
router.post("/stop-all", requireAuth, async (req: AuthRequest, res) => {
  try {
    const teacherId = getTeacherIdOrFail(req, res);
    if (!teacherId) return;

    const activeSessions = await MediationSession.find({
      startedBy: teacherId,
      isActive: true,
    });

    const nowMs = Date.now();
    const today = getCurrentDateOnly();

    for (const session of activeSessions) {
      session.isActive = false;
      session.endedAtMs = nowMs;
      session.durationMs = Math.max(
        0,
        nowMs - Number(session.startedAtMs || nowMs),
      );
      session.endedBy = teacherId;
      session.updatedAt = today;
      await session.save();
    }

    return res.json({
      ok: true,
      stoppedCount: activeSessions.length,
    });
  } catch (err) {
    console.error("mediation stop-all error", err);
    return res.status(500).json({ error: "server error" });
  }
});

// POST /mediations/entry
// Requires: Authorization: Bearer <token>
// body: { participantId }
router.post("/entry", requireAuth, async (req: AuthRequest, res) => {
  try {
    const participantId = normalizeParticipantId(req.body?.participantId);
    if (!participantId) {
      return res.status(400).json({ error: "participantId is required" });
    }

    const teacherId = String(req.user?.id ?? "").trim();
    if (!teacherId) {
      return res.status(401).json({ error: "invalid user" });
    }

    const nowMs = Date.now();
    const today = getCurrentDateOnly();

    const link = await ParticipantMediationLink.findOneAndUpdate(
      { participantId, teacherId, isActive: true },
      {
        $set: {
          participantId,
          teacherId,
          isActive: true,
          enteredAtMs: nowMs,
          leftAtMs: undefined,
          updatedAt: today,
        },
        $setOnInsert: {
          createdAt: today,
        },
      },
      { new: true, upsert: true },
    ).lean();

    return res.status(201).json({ link });
  } catch (err) {
    console.error("mediation entry error", err);
    return res.status(500).json({ error: "server error" });
  }
});

// POST /mediations/leave
// Requires: Authorization: Bearer <token>
// body: { participantId }
router.post("/leave", requireAuth, async (req: AuthRequest, res) => {
  try {
    const participantId = normalizeParticipantId(req.body?.participantId);
    if (!participantId) {
      return res.status(400).json({ error: "participantId is required" });
    }

    const teacherId = String(req.user?.id ?? "").trim();
    if (!teacherId) {
      return res.status(401).json({ error: "invalid user" });
    }

    const nowMs = Date.now();
    const link = await ParticipantMediationLink.findOneAndUpdate(
      { participantId, teacherId, isActive: true },
      {
        $set: {
          isActive: false,
          leftAtMs: nowMs,
          updatedAt: getCurrentDateOnly(),
        },
      },
      { new: true },
    ).lean();

    if (!link) {
      return res.status(404).json({ error: "no active participant entry" });
    }

    return res.json({ link });
  } catch (err) {
    console.error("mediation leave error", err);
    return res.status(500).json({ error: "server error" });
  }
});

// POST /mediations/unlink
// Requires: Authorization: Bearer <token>
// body: { participantId }
// Deletes link records between current user and participant.
router.post("/unlink", requireAuth, async (req: AuthRequest, res) => {
  try {
    const participantId = normalizeParticipantId(req.body?.participantId);
    if (!participantId) {
      return res.status(400).json({ error: "participantId is required" });
    }

    const teacherId = String(req.user?.id ?? "").trim();
    if (!teacherId) {
      return res.status(401).json({ error: "invalid user" });
    }

    const deletion = await ParticipantMediationLink.deleteMany({
      participantId,
      teacherId,
    });

    return res.json({ ok: true, deletedCount: deletion.deletedCount || 0 });
  } catch (err) {
    console.error("mediation unlink error", err);
    return res.status(500).json({ error: "server error" });
  }
});

// POST /mediations/start
// Requires: Authorization: Bearer <token>
// body: { participantId }
router.post("/start", requireAuth, async (req: AuthRequest, res) => {
  try {
    const participantId = normalizeParticipantId(req.body?.participantId);
    if (!participantId) {
      return res.status(400).json({ error: "participantId is required" });
    }

    const teacherId = String(req.user?.id ?? "").trim();
    if (!teacherId) {
      return res.status(401).json({ error: "invalid user" });
    }

    const eligibility = await isMediatedAndActiveParticipant(participantId);
    if (!eligibility.ok) {
      return res.status(409).json({ error: eligibility.reason });
    }

    const activeLink = await ParticipantMediationLink.findOne({
      participantId,
      teacherId,
      isActive: true,
    }).lean();

    if (!activeLink) {
      return res.status(409).json({
        error: "participant is not currently entered by this user",
      });
    }

    const existingActive = await MediationSession.findOne({
      participantId,
      isActive: true,
    }).lean();

    if (existingActive) {
      return res.json({ mediation: existingActive });
    }

    const nowMs = Date.now();
    const today = getCurrentDateOnly();

    const created = await MediationSession.create({
      participantId,
      startedAtMs: nowMs,
      isActive: true,
      startedBy: teacherId,
      createdAt: today,
      updatedAt: today,
    });

    return res.status(201).json({ mediation: created.toObject() });
  } catch (err) {
    console.error("mediation start error", err);
    return res.status(500).json({ error: "server error" });
  }
});

// POST /mediations/stop
// Requires: Authorization: Bearer <token>
// body: { participantId }
router.post("/stop", requireAuth, async (req: AuthRequest, res) => {
  try {
    const participantId = normalizeParticipantId(req.body?.participantId);
    if (!participantId) {
      return res.status(400).json({ error: "participantId is required" });
    }

    const active = await MediationSession.findOne({
      participantId,
      isActive: true,
    });

    if (!active) {
      return res.status(404).json({ error: "no active mediation" });
    }

    const nowMs = Date.now();
    active.isActive = false;
    active.endedAtMs = nowMs;
    active.durationMs = Math.max(
      0,
      nowMs - Number(active.startedAtMs || nowMs),
    );
    active.endedBy = String(req.user?.id ?? "");
    active.updatedAt = getCurrentDateOnly();
    await active.save();

    return res.json({ mediation: active.toObject() });
  } catch (err) {
    console.error("mediation stop error", err);
    return res.status(500).json({ error: "server error" });
  }
});

// GET /mediations/status/:participantId
// Requires: Authorization: Bearer <token>
router.get("/status/:participantId", requireAuth, async (req, res) => {
  try {
    const participantId = normalizeParticipantId(req.params.participantId);
    if (!participantId) {
      return res.status(400).json({ error: "participantId is required" });
    }

    const eligibility = await isMediatedAndActiveParticipant(participantId);
    if (!eligibility.ok) {
      return res.json({
        participantId,
        isActive: false,
        activeMediation: null,
        applies: false,
      });
    }

    const active = await MediationSession.findOne({
      participantId,
      isActive: true,
    }).lean();

    return res.json({
      participantId,
      isActive: Boolean(active),
      activeMediation: active || null,
      applies: true,
    });
  } catch (err) {
    console.error("mediation status error", err);
    return res.status(500).json({ error: "server error" });
  }
});

// GET /mediations/participant/:participantId
// Requires: Authorization: Bearer <token>
// Optional query: fromMs, toMs
router.get("/participant/:participantId", requireAuth, async (req, res) => {
  try {
    const participantId = normalizeParticipantId(req.params.participantId);
    if (!participantId) {
      return res.status(400).json({ error: "participantId is required" });
    }

    const fromMs = toNumber(req.query.fromMs);
    const toMs = toNumber(req.query.toMs);

    const sessions = await MediationSession.find({ participantId })
      .sort({ startedAtMs: 1 })
      .lean();

    if (fromMs === undefined || toMs === undefined) {
      return res.json({
        participantId,
        sessions,
      });
    }

    const rangeStart = Math.min(fromMs, toMs);
    const rangeEnd = Math.max(fromMs, toMs);

    const overlappingSessions = sessions
      .map((session) => {
        const start = Number(session.startedAtMs ?? 0);
        const end = Number(session.endedAtMs ?? Date.now());
        const overlapMs = computeOverlapMs(start, end, rangeStart, rangeEnd);
        return {
          ...session,
          overlapMs,
        };
      })
      .filter((session) => session.overlapMs > 0);

    const mediationCount = overlappingSessions.length;
    const mediationDurationMs = overlappingSessions.reduce(
      (sum, session) => sum + session.overlapMs,
      0,
    );

    return res.json({
      participantId,
      fromMs: rangeStart,
      toMs: rangeEnd,
      mediationCount,
      mediationDurationMs,
      sessions: overlappingSessions,
    });
  } catch (err) {
    console.error("mediation participant fetch error", err);
    return res.status(500).json({ error: "server error" });
  }
});

export default router;
